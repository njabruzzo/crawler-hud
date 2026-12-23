/* Crawler HUD — storage & sync.
 * Every change saves to this device first (works offline), then syncs to Supabase
 * when config.js has a project URL + anon key. Players sign in anonymously; joining a
 * campaign with its code lets the party (and later the GM app) see each other's sheets.
 */
(function (root) {
  'use strict';
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const K = { chars: 'hud.chars', dirty: 'hud.dirty', campaign: 'hud.campaign', deleted: 'hud.deleted' };

  const Store = {
    LS,
    sb: null,
    user: null,
    cloud: false,
    status: 'local', // local | connecting | synced | syncing | offline | error
    error: '',
    chars: LS.get(K.chars, {}),
    dirty: new Set(LS.get(K.dirty, [])),
    deleted: new Set(LS.get(K.deleted, [])),
    campaign: LS.get(K.campaign, null), // { id, name, join_code, current_floor }
    party: {}, // id -> { id, owner_id, name, level, data, updated_at }
    gifts: [], // awards from the GM that the player hasn't closed yet (gifts.js)
    live: false, // the live line to the campaign (GM sends, party changes) is open
    listeners: new Set(),
    timers: {},
    channel: null,

    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    emit(evt, payload) { this.listeners.forEach((fn) => { try { fn(evt, payload); } catch (e) { console.error(e); } }); },
    setStatus(s, err) { this.status = s; this.error = err || ''; this.emit('status'); },
    persist() {
      const ok = LS.set(K.chars, this.chars);
      LS.set(K.dirty, [...this.dirty]);
      LS.set(K.deleted, [...this.deleted]);
      if (!ok) this.emit('quota');
    },

    list() { return Object.values(this.chars).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); },
    get(id) { return this.chars[id] || null; },

    save(ch, { immediate = false } = {}) {
      if (typeof Rules !== 'undefined' && Rules.syncLevel) Rules.syncLevel(ch);
      if (typeof Rules !== 'undefined' && Rules.syncFloor) Rules.syncFloor(ch);
      if (typeof RaceRules !== 'undefined' && RaceRules.sync) RaceRules.sync(ch);
      if (typeof Rules !== 'undefined' && Rules.syncStatPoints) Rules.syncStatPoints(ch);
      if (typeof Rules !== 'undefined' && Rules.giveStartBiscuit) Rules.giveStartBiscuit(ch);
      // Race and Class undo snapshots are only kept on the floor where they were chosen
      if (ch && ch.classUndo && ch.classFloor !== (+ch.floor || 1)) ch.classUndo = null;
      if (ch && ch.raceUndo && ch.raceFloor !== (+ch.floor || 1)) ch.raceUndo = null;
      ch.updatedAt = Date.now();
      this.chars[ch.id] = ch;
      this.dirty.add(ch.id);
      this.persist();
      if (!this.cloud) return;
      clearTimeout(this.timers[ch.id]);
      this.timers[ch.id] = setTimeout(() => this.push(ch.id), immediate ? 0 : 700);
    },
    remove(id) {
      delete this.chars[id];
      this.dirty.delete(id);
      if (this.cloud) this.deleted.add(id);
      this.persist();
      if (this.cloud) this.flush();
    },
    isPending(id) { return this.dirty.has(id) || !!this.timers[id]; },

    // ---------- cloud ----------
    configured() {
      const c = root.HUD_CONFIG || {};
      return !!(c.supabaseUrl && c.supabaseAnonKey && root.supabase && root.supabase.createClient);
    },
    async init() {
      if (!this.configured()) { this.setStatus('local'); return; }
      const c = root.HUD_CONFIG;
      this.cloud = true;
      this.sb = root.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'hud-auth' },
        realtime: { params: { eventsPerSecond: 5 } },
      });
      root.addEventListener('online', () => this.connect());
      root.addEventListener('offline', () => this.setStatus('offline'));
      // Back on the app (phone unlocked, tab switched back): catch up on what the GM sent and the party
      if (root.document) root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'visible') this.catchUp(); });
      // Live updates can drop (sleeping phones, flaky Wi-Fi), so check now and then too
      this.poll = setInterval(() => { if (!root.document || root.document.visibilityState === 'visible') this.catchUp(); }, 45000);
      await this.connect();
    },
    async connect() {
      if (!this.sb) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) { this.setStatus('offline'); return; }
      this.setStatus('connecting');
      try {
        let { data: { session } } = await this.sb.auth.getSession();
        if (!session) {
          const { data, error } = await this.sb.auth.signInAnonymously();
          if (error) throw new Error(/anonymous/i.test(error.message)
            ? 'Anonymous sign-ins are off. In Supabase, open Authentication → Sign In / Providers and turn on "Allow anonymous sign-ins".'
            : error.message);
          session = data.session;
        }
        this.user = session.user;
        await this.loadAccount();
        await this.refreshCampaign();
        await this.pull();
        await this.flush();
        this.subscribe();
        await this.pullInbox();
        this.setStatus('synced');
      } catch (e) {
        console.error(e);
        this.setStatus(navigator.onLine === false ? 'offline' : 'error', e.message || String(e));
      }
    },
    /* The player this device acts for: itself, or the player whose recovery code it used. */
    owner() { return this.account || (this.user && this.user.id); },
    async loadAccount() {
      this.account = null;
      const { data, error } = await this.sb.rpc('my_account');
      if (!error && data) this.account = data; // older servers without recovery codes: this device itself
    },
    /* This player's recovery code (made the first time it's asked for). */
    async recoveryCode() {
      if (!this.cloud) throw new Error('Recovery codes need your group’s server, which isn’t set up.');
      if (!this.user) await this.connect();
      if (!this.user) throw new Error('Can’t reach your group’s server right now. Check your connection and try again.');
      const { data, error } = await this.sb.rpc('get_recovery_code');
      if (error) throw new Error(/get_recovery_code/.test(error.message) ? 'Your GM needs to update the server for recovery codes (run supabase/schema.sql again).' : error.message);
      return data;
    },
    /* Link this device to the player whose code this is, then bring their crawlers here. */
    async useRecoveryCode(code) {
      if (!this.cloud) throw new Error('Recovery codes need your group’s server, which isn’t set up.');
      if (!this.user) await this.connect();
      if (!this.user) throw new Error('Can’t reach your group’s server right now. Check your connection and try again.');
      await this.flush(); // anything made here goes along with this device
      const { data, error } = await this.sb.rpc('use_recovery_code', { p_code: String(code || '') });
      if (error) throw new Error(/use_recovery_code/.test(error.message) ? 'Your GM needs to update the server for recovery codes (run supabase/schema.sql again).' : error.message);
      if (data === -1) throw new Error('That code doesn’t match any crawler. Check it and try again.');
      await this.loadAccount();
      await this.refreshCampaign();
      await this.pull();
      await this.flush();
      this.subscribe();
      await this.pullInbox();
      this.emit('chars');
      this.setStatus('synced');
      return data;
    },
    async refreshCampaign() {
      const { data, error } = await this.sb.from('campaign_members')
        .select('campaign_id, joined_at, campaigns(id, name, join_code, current_floor)')
        .eq('user_id', this.user.id).order('joined_at', { ascending: false });
      if (error) throw error;
      const rows = (data || []).map((r) => r.campaigns).filter(Boolean);
      const keep = this.campaign && rows.find((r) => r.id === this.campaign.id);
      this.campaign = keep || rows[0] || null;
      LS.set(K.campaign, this.campaign);
      this.emit('campaign');
    },
    async pull() {
      const { data, error } = await this.sb.from('characters')
        .select('id, owner_id, campaign_id, name, level, data, updated_at').eq('owner_id', this.owner());
      if (error) throw error;
      let changed = false;
      (data || []).forEach((row) => {
        if (this.deleted.has(row.id)) return;
        const remote = Object.assign({}, row.data, { id: row.id, campaignId: row.campaign_id });
        const local = this.chars[row.id];
        if (!local || (!this.dirty.has(row.id) && (remote.updatedAt || 0) >= (local.updatedAt || 0))
            || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
          this.chars[row.id] = remote;
          this.dirty.delete(row.id);
          changed = true;
        }
      });
      // anything local the server has never seen gets pushed on flush
      Object.keys(this.chars).forEach((id) => { if (!(data || []).some((r) => r.id === id)) this.dirty.add(id); });
      this.persist();
      if (changed) this.emit('chars');
      await this.pullParty();
    },
    async pullParty() {
      this.party = {};
      if (!this.campaign) { this.emit('party'); return; }
      const { data, error } = await this.sb.from('characters')
        .select('id, owner_id, name, level, data, updated_at').eq('campaign_id', this.campaign.id).neq('owner_id', this.owner());
      if (error) { console.warn(error); return; }
      (data || []).forEach((r) => { this.party[r.id] = r; });
      this.emit('party');
    },
    rowFor(ch) {
      const data = Object.assign({}, ch);
      delete data.campaignId;
      return { id: ch.id, owner_id: this.owner(), campaign_id: ch.campaignId || null, name: ch.name || 'Crawler', level: ch.level || 1, data };
    },
    async push(id) {
      delete this.timers[id];
      const ch = this.chars[id];
      if (!ch || !this.user) return;
      if (navigator.onLine === false) { this.setStatus('offline'); return; }
      this.setStatus('syncing');
      const { error } = await this.sb.from('characters').upsert(this.rowFor(ch), { onConflict: 'id' });
      if (error) { console.error(error); this.setStatus('error', error.message); return; }
      if ((this.chars[id] || {}).updatedAt === ch.updatedAt) this.dirty.delete(id);
      this.persist();
      this.setStatus(this.dirty.size ? 'syncing' : 'synced');
    },
    async flush() {
      if (!this.user) return;
      for (const id of [...this.deleted]) {
        const { error } = await this.sb.from('characters').delete().eq('id', id);
        if (!error) this.deleted.delete(id);
      }
      for (const id of [...this.dirty]) await this.push(id);
      this.persist();
    },
    subscribe() {
      clearTimeout(this.resubT);
      if (this.channel) { this.sb.removeChannel(this.channel); this.channel = null; }
      this.live = false;
      if (!this.campaign) { this.emit('live'); return; }
      const ch = this.channel = this.sb.channel('campaign-' + this.campaign.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: 'campaign_id=eq.' + this.campaign.id }, (p) => this.onRemote(p))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gm_events', filter: 'campaign_id=eq.' + this.campaign.id }, () => this.pullInbox())
        .subscribe((st) => {
          if (ch !== this.channel) return;
          const was = this.live; this.live = st === 'SUBSCRIBED';
          if (this.live && !was) this.pullInbox(); // anything sent while the line was down
          // A failed join is tried again; the check every 45 seconds covers the gap
          if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') this.resubT = setTimeout(() => { if (ch === this.channel) this.subscribe(); }, 15000);
          if (was !== this.live) this.emit('live');
        });
    },
    // Catch up after being away: the GM's events, the party, and the live line if it dropped
    async catchUp() {
      if (!this.sb || !this.user || !this.campaign || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
      if (!this.channel || (this.channel.state && this.channel.state !== 'joined' && this.channel.state !== 'joining')) this.subscribe();
      await this.pullInbox();
      await this.pullParty();
    },
    /* Things the GM app sent to my crawlers (Levels, loot boxes, Quests, damage…). Each is applied to the
     * sheet once, saved like any other change, then marked applied on the server. */
    async pullInbox() {
      if (!this.sb || !this.user || !this.campaign || !root.Inbox) return;
      if (this.inboxBusy) { this.inboxAgain = true; return; } // a send arrived mid-pull: pull again after
      const mine = Object.values(this.chars).filter((c) => c.campaignId === this.campaign.id).map((c) => c.id);
      if (!mine.length) return;
      this.inboxBusy = true;
      try {
        do {
          this.inboxAgain = false; const waiting = [];
          const { data, error } = await this.sb.from('gm_events').select('id, character_id, kind, payload, created_at')
            .in('character_id', mine).is('applied_at', null).order('created_at', { ascending: true });
          if (error) { if (!/gm_events/.test(error.message || '')) console.warn(error); return; } // table missing = schema not upgraded yet
          for (const ev of data || []) {
            const ch = this.chars[ev.character_id];
            if (!ch) continue;
            if (!root.Inbox.seen(ch, ev.id) && root.Inbox.waits(ev)) { waiting.push(ev); continue; } // until the player closes its alert
            if (!root.Inbox.seen(ch, ev.id)) {
              const out = root.Inbox.apply(ch, ev);
              this.save(ch, { immediate: true });
              this.emit('gm-event', { id: ch.id, out, kind: ev.kind });
            }
            await this.sb.from('gm_events').update({ applied_at: new Date().toISOString() }).eq('id', ev.id);
          }
          this.gifts = waiting; this.emit('gifts');
        } while (this.inboxAgain);
      } finally { this.inboxBusy = false; }
    },
    /* Awards waiting for the player, oldest first (gifts.js shows them one at a time) */
    waitingGifts() { return this.gifts.filter((ev) => this.chars[ev.character_id] && !root.Inbox.seen(this.chars[ev.character_id], ev.id)); },
    /* The player closed the alert: put the award on the sheet, once, and tell the GM it arrived. */
    async acceptGift(id, how) {
      const ev = this.gifts.find((g) => g.id === id); if (!ev) return null;
      // The GM can take a send back until it's accepted. Offline or slow: go ahead, it was given.
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        const look = Promise.resolve(this.sb.from('gm_events').select('id, applied_at').eq('id', id)).catch(() => null);
        const r = await Promise.race([look, new Promise((ok) => setTimeout(() => ok(null), 2500))]);
        const row = r && !r.error && r.data ? r.data[0] : undefined;
        if (r && !r.error && r.data && (!row || row.applied_at)) { this.gifts = this.gifts.filter((g) => g.id !== id); if (row) this.pull().catch(() => {}); return row ? null : { gone: true }; }
      }
      const ch = this.chars[ev.character_id]; if (!ch) return null;
      let out = null;
      if (!root.Inbox.seen(ch, id)) { out = how ? how(ch, ev) : root.Inbox.apply(ch, ev); this.save(ch, { immediate: true }); }
      this.gifts = this.gifts.filter((g) => g.id !== id);
      // If this doesn't get through, the next check sees the award is already on the sheet and marks it then
      Promise.resolve(this.sb.from('gm_events').update({ applied_at: new Date().toISOString() }).eq('id', id)).catch(() => {});
      return { out, id: ch.id, kind: ev.kind };
    },
    onRemote(p) {
      const row = p.new && p.new.id ? p.new : null;
      const oldId = p.old && p.old.id;
      if (p.eventType === 'DELETE') { delete this.party[oldId]; this.emit('party'); return; }
      if (!row) return;
      if (row.owner_id === this.owner()) {
        // A change to one of my crawlers from elsewhere (another device, or the GM app).
        if (this.isPending(row.id)) return; // my unsaved edits win; they'll overwrite on push
        const local = this.chars[row.id];
        const remote = Object.assign({}, row.data, { id: row.id, campaignId: row.campaign_id });
        // Only a newer sheet replaces mine. The echo of my own earlier save arrives after I've changed the
        // sheet again (two GM sends in a row), and taking it would undo the second change (hud-v54).
        if (!local || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
          this.chars[row.id] = remote;
          this.persist();
          this.emit('remote-update', row.id);
        }
      } else {
        this.party[row.id] = row;
        this.emit('party');
      }
    },
    async joinCampaign(code) {
      if (!this.cloud) throw new Error('Cloud sync isn’t set up yet. Add your Supabase details to config.js.');
      if (!this.user) await this.connect();
      if (!this.user) throw new Error(this.error || 'Can’t reach the server right now. Try again when you’re online.');
      const clean = String(code || '').trim().toUpperCase();
      const { data, error } = await this.sb.rpc('join_campaign', { p_code: clean });
      if (error) throw new Error(/no campaign/i.test(error.message) ? `No campaign uses the code ${clean}. Check it with your GM.` : error.message);
      const c = Array.isArray(data) ? data[0] : data;
      this.campaign = c;
      LS.set(K.campaign, c);
      // Bring crawlers that aren't in a campaign along
      Object.values(this.chars).forEach((ch) => { if (!ch.campaignId) { ch.campaignId = c.id; this.save(ch, { immediate: true }); } });
      await this.pullParty();
      this.subscribe();
      this.emit('campaign');
      this.pullInbox();
      return c;
    },
    async leaveCampaign() {
      if (!this.campaign) return;
      const id = this.campaign.id;
      if (this.user) {
        // Joining joins every phone this player has linked, so leaving takes them all out too (never a GM's seat on another device)
        const { data: ids } = await this.sb.rpc('my_ids');
        const others = (Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string' && x !== this.user.id);
        if (others.length) await this.sb.from('campaign_members').delete().eq('campaign_id', id).eq('role', 'player').in('user_id', others);
        await this.sb.from('campaign_members').delete().eq('campaign_id', id).eq('user_id', this.user.id);
      }
      Object.values(this.chars).forEach((ch) => { if (ch.campaignId === id) { ch.campaignId = null; this.save(ch, { immediate: true }); } });
      this.campaign = null;
      LS.set(K.campaign, null);
      this.party = {};
      clearTimeout(this.resubT);
      if (this.channel) { this.sb.removeChannel(this.channel); this.channel = null; }
      this.live = false;
      this.emit('campaign');
      this.emit('party');
    },
  };

  root.Store = Store;
})(window);
