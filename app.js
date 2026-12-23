/* Crawler HUD — boot, routing, the crawler list, and event wiring. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, icon } = HUD;
  const Store = HUD.Store = root.Store;
  const R = root.Rules;
  const M = HUD.modal;

  HUD.state = {
    view: 'home', mode: 'crawler', tab: 'status', charId: null,
    rolls: Store.LS.get('hud.rolls', []), lastRoll: null, grind: { hours: 5, map: 0, alloc: {} }, pickDone: null,
  };

  HUD.pushRoll = (cid, text) => {
    HUD.state.rolls.unshift({ cid, t: Date.now(), text });
    HUD.state.rolls = HUD.state.rolls.slice(0, 60);
    Store.LS.set('hud.rolls', HUD.state.rolls);
  };

  // ---------- routing ----------
  const clearToasts = () => { const t = HUD.$('#toasts'); if (t) t.innerHTML = ''; };
  HUD.go = (view) => {
    clearToasts();
    HUD.state.view = view;
    if (view === 'home') { HUD.state.charId = null; Store.LS.del('hud.open'); }
    HUD.render(true);
  };
  HUD.openCrawler = (id) => {
    clearToasts();
    HUD.state.view = 'sheet'; HUD.state.charId = id;
    const ch = Store.get(id);
    // Animal crawlers made before the starting biscuit get theirs once
    if (ch && Rules.giveStartBiscuit && Rules.giveStartBiscuit(ch)) Store.save(ch);
    // A Race portrait that was waiting for its art: an update brought it, so put it on (RaceRules.sync on save)
    if (ch && ch.racePortraitWait && ch.racePortraitWait === ch.raceId && root.Avatars && root.Avatars.raceArt(ch.raceId)) Store.save(ch);
    const note = ch && HUD.onOpenCrawler ? HUD.onOpenCrawler(ch) : '';
    // Opens on the Crawler sheet (Stats tab); a fight in progress reopens on Combat so it isn't lost
    HUD.state.mode = ch && ch.combat && ch.combat.on ? 'combat' : 'crawler'; HUD.state.tab = 'status';
    Store.LS.set('hud.open', id);
    HUD.render(true);
    if (note) HUD.toast(note, { title: 'Weapons', ms: 6000 });
  };
  // Background scene for the current crawler's Floor (Floors 1–8; deeper floors keep the last one)
  HUD.FLOOR_NAMES = ['First Training Floor', 'Second Training Floor', 'The Over City', 'The Iron Tangle', 'The Bubbles', 'The Hunting Grounds', 'The Great Race', 'The Ghosts of Earth'];
  function setFloorBg() {
    const el = HUD.$('#floor-bg'); if (!el) return;
    const ch = HUD.state.view === 'sheet' ? Store.get(HUD.state.charId) : null;
    const f = String(Math.max(1, Math.min(8, Math.floor(+(ch && ch.floor) || 1))));
    if (el.dataset.floor !== f) el.dataset.floor = f;
  }
  HUD.render = (scrollTop) => {
    if (HUD.tipHide) HUD.tipHide();
    setFloorBg();
    const app = HUD.$('#app');
    const y = root.scrollY;
    const mainEl = app.querySelector('.hud-main'); const my = mainEl ? mainEl.scrollTop : 0;
    const sideEl = app.querySelector('.hud-side'); const sy = sideEl ? sideEl.scrollTop : 0;
    if (HUD.state.view === 'sheet' && !Store.get(HUD.state.charId)) HUD.state.view = 'home';
    let html = '';
    if (HUD.state.view === 'wizard') { if (!HUD.wizard.d) HUD.wizard.start(); html = HUD.wizard.view(); }
    else if (HUD.state.view === 'sheet') html = HUD.sheet.view();
    else html = homeView();
    if (HUD.state.view === 'home') html = hudTop() + html;
    document.body.classList.toggle('on-hud', HUD.state.view === 'sheet');
    // keep focus on the same control across re-renders when possible
    const ae = document.activeElement;
    const key = ae && ae !== document.body ? focusKey(ae) : null;
    app.innerHTML = html;
    if (key) { const el = app.querySelector(key); if (el) el.focus({ preventScroll: true }); }
    root.scrollTo(0, scrollTop ? 0 : y);
    const m2 = app.querySelector('.hud-main'); if (m2) m2.scrollTop = scrollTop ? 0 : my;
    const s2 = app.querySelector('.hud-side'); if (s2) s2.scrollTop = sy;
    const vit = app.querySelector('.hud-vitals');
    if (vit) document.documentElement.style.setProperty('--vitals-h', vit.offsetHeight + 'px');
    const strip = app.querySelector('.steps'); const curStep = strip && strip.querySelector('[aria-current]');
    if (curStep) strip.scrollLeft = Math.max(0, curStep.offsetLeft - strip.offsetLeft - 40);
    if (HUD.checkLevelPop) HUD.checkLevelPop(); // a Level change gets its own announcement
  };
  function focusKey(el) {
    if (!HUD.$('#app').contains(el)) return null;
    const attrs = ['data-bind', 'data-wz'];
    for (const a of attrs) if (el.getAttribute(a)) return `[${a}="${el.getAttribute(a)}"]`;
    if (el.dataset.act) {
      const extra = ['id', 'i', 'k', 'n', 'step', 'stage', 'tab', 'mode', 'v', 'stat', 'skill', 'd'].filter((k) => el.dataset[k] != null)
        .map((k) => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
      return `[data-act="${el.dataset.act}"]${extra}`;
    }
    return null;
  }

  // ---------- Title plaque for the home screen and character creation ----------
  function hudTop() {
    const sub = Store.cloud ? (Store.campaign ? esc(Store.campaign.name) : 'No campaign joined') : 'Solo mode';
    return `<header class="appbar" role="banner"><div class="appbar-in">
      <span class="brand" aria-label="Crawler HUD"><b>Crawler</b><i>HUD</i></span>
      <span class="mode-chip">${sub}</span>
      <button class="icon-btn" data-act="settings" aria-label="Settings and help">${icon.cog}</button></div></header>`;
  }

  // ---------- home ----------
  function statusLine() {
    const s = Store.status;
    if (!Store.cloud) return `<span class="status-line"><span class="dot local"></span>Saved on this device</span>`;
    const map = {
      connecting: ['off', 'Connecting…'], synced: ['', 'Synced'], syncing: ['off', 'Syncing…'],
      offline: ['off', 'Offline: changes are saved here and sync later'], error: ['err', 'Sync problem'], local: ['local', 'Saved on this device'],
    };
    const [cls, txt] = map[s] || map.local;
    return `<span class="status-line"><span class="dot ${cls}"></span>${txt}</span>`;
  }
  function homeView() {
    const list = Store.list();
    const draft = HUD.wizard.hasDraft();
    const camp = Store.campaign;
    const cards = list.map((ch) => {
      const left = R.slotsLeft(ch);
      return `<button class="crawler-card" data-act="open" data-id="${ch.id}">
        <div class="pic">${HUD.portrait(ch.portrait, ch.isAnimal)}</div>
        <div><div class="cn">${esc(ch.name || 'Unnamed crawler')}</div>
          <div class="tag-row">${HUD.lvlTag(ch.level)}${HUD.floorTag(ch.floor)}</div><div class="cm">${esc(ch.race)}${ch.crawlerNo ? ' • #' + HUD.fmtNum(ch.crawlerNo) : ''}</div>
          <div class="mini-hb" style="--hpc:${HUD.sheet.hpColor(left * 10)}" aria-label="${left * 10}% health">${Array.from({ length: 10 }, (_, i) => `<i class="${i >= left ? 'lost' : ''}"></i>`).join('')}</div></div></button>`;
    }).join('');
    return `
      <main class="page no-tabs stack">
        <div class="page-head"><div><h1 class="head">Your crawlers</h1><p class="sub-line">${list.length ? `${list.length} on this device` : 'Pick up where you left off, or start fresh'}</p></div>${statusLine()}</div>
        ${Store.status === 'error' ? `<button class="btn small" data-act="sync-help">Sync problem: what’s wrong?</button>` : ''}
        ${cards ? `<div class="crawler-grid">${cards}</div>` : `<div class="empty-state stack"><p class="es-t">No crawlers yet</p><p class="small" style="margin:0">The dungeon is waiting. Build your first crawler step by step from Crawlers &amp; Customization.</p></div>`}
        <div class="btn-row home-acts">
          ${draft ? `<button class="btn primary" data-act="resume">Finish your draft crawler</button><button class="btn" data-act="new">Start over</button>`
            : `<button class="btn primary" data-act="new">${icon.plus} Create a crawler</button>`}
          <label class="btn" style="cursor:pointer">Import backup<input type="file" accept=".json,application/json" data-act-change="import" class="sr-only"></label>
        </div>
        ${safeView(list.length)}
        <section><div class="bar">Campaign</div><div class="box"><div class="inner">${camp
          ? `<div class="inline" style="justify-content:space-between"><div><div class="camp-n">${esc(camp.name)}</div><div class="muted small">Code ${esc(camp.join_code)} \u2022 ${Object.keys(Store.party).length} other crawler${Object.keys(Store.party).length === 1 ? '' : 's'}</div></div><button class="btn small" data-act="leave">Leave</button></div>`
          : Store.cloud
            ? `<p class="small">Join your GM’s campaign so your party can see each other’s sheets.</p><button class="btn" data-act="join">Join with a code</button>`
            : `<p class="small" style="margin:0">Playing solo on this device. Your GM can turn on shared campaigns with a free Supabase project (see the README).</p>`}</div></div></section>
        <p class="hint fineprint">A fan-made tool for the Dungeon Crawler Carl Roleplaying Game. Not affiliated with Renegade Game Studios or Matt Dinniman. Rules summaries point to page numbers in your books.</p>
      </main>`;
  }

  /* Recovery codes: one tap shows the code; typing it on a new phone brings the crawlers back. */
  const CODE_SAVED = 'hud.codeSaved';
  function safeView(n) {
    if (!Store.cloud) return '';
    const saved = Store.LS.get(CODE_SAVED, false);
    if (n && !saved) {
      return `<section><div class="bar">Keep your crawlers safe</div><div class="box"><div class="inner stack">
        <p class="small" style="margin:0">If you lose or replace this phone, your recovery code brings your crawlers back. Save it now: screenshot it or write it down.</p>
        <div class="btn-row"><button class="btn primary" data-act="code-show">Get my recovery code</button></div></div></div></section>`;
    }
    if (!n) {
      return `<section><div class="box"><div class="inner inline" style="justify-content:space-between;gap:10px;flex-wrap:wrap">
        <p class="small" style="margin:0">New phone? Already have crawlers?</p><button class="btn small" data-act="code-use">Use a recovery code</button></div></div></section>`;
    }
    return '';
  }
  async function showCode() {
    M.open({ title: 'Your recovery code', body: `<p class="small">Loading your code…</p>`, foot: `<button class="btn" data-act="modal-close">Close</button>` });
    try {
      const code = await Store.recoveryCode();
      M.open({
        title: 'Your recovery code',
        body: `<p class="small">Type this on any phone or computer to get your crawlers back. Keep it somewhere safe and don’t share it: anyone with it can change your crawlers.</p>
          <div class="box"><div class="inner" style="text-align:center"><div id="rc-code" style="font:800 30px var(--f-label);letter-spacing:.08em;user-select:all">${esc(code)}</div></div></div>
          <p class="hint">Take a screenshot now, or tap Copy and paste it into your notes.</p>`,
        foot: `<button class="btn" data-act="code-copy">Copy</button><button class="btn primary" data-act="code-saved">I’ve saved it</button>`,
      });
    } catch (e) {
      M.open({ title: 'Your recovery code', body: `<div class="warn">${esc(e.message)}</div>`, foot: `<button class="btn primary" data-act="modal-close">OK</button>` });
    }
  }
  const recoveryActions = {
    'code-show': () => showCode(),
    'code-copy': async (el) => {
      const t = (HUD.$('#rc-code') || {}).textContent || '';
      try { await navigator.clipboard.writeText(t); el.textContent = 'Copied'; } catch (e) { el.textContent = 'Select it and copy'; }
    },
    'code-saved': () => { Store.LS.set(CODE_SAVED, true); M.close(); HUD.render(); },
    'code-use': () => {
      M.open({
        title: 'Use a recovery code',
        body: `<p class="small">Enter the recovery code from your old phone. Your crawlers come here, and they keep working on your other devices too.</p>
          <label class="field"><span class="lbl">Recovery code</span><input class="input" id="rc-in" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX" style="text-transform:uppercase;font:700 22px var(--f-label)"></label>
          <div id="rc-err"></div>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="code-go">Get my crawlers</button>`,
      });
    },
    'code-go': async (el) => {
      const code = (HUD.$('#rc-in') || {}).value;
      if (!code || !code.trim()) return;
      el.disabled = true; el.textContent = 'Checking…';
      try {
        const n = await Store.useRecoveryCode(code);
        Store.LS.set(CODE_SAVED, true);
        M.close(); HUD.render();
        HUD.toast(`${n} crawler${n === 1 ? ' is' : 's are'} on this device now.`, { title: 'Welcome back', kind: 'achv' });
      } catch (e) {
        el.disabled = false; el.textContent = 'Get my crawlers';
        const box = HUD.$('#rc-err'); if (box) box.innerHTML = `<div class="warn">${esc(e.message)}</div>`;
      }
    },
  };

  const homeActions = {
    'open': (el) => HUD.openCrawler(el.dataset.id),
    'new': () => {
      if (HUD.wizard.hasDraft() && !confirm('Throw away your unfinished crawler and start fresh?')) return;
      HUD.wizard.start(true); HUD.go('wizard');
    },
    'resume': () => { HUD.wizard.start(false); HUD.go('wizard'); },
    'join': () => {
      M.open({
        title: 'Join a campaign',
        body: `<label class="field"><span class="lbl">Campaign code from your GM</span><input class="input" id="join-code" autocapitalize="characters" autocomplete="off" placeholder="e.g. BOGBRICKS" autofocus style="text-transform:uppercase;font:700 22px var(--f-label)"></label>
          <p class="hint">Any crawlers on this device that aren’t in a campaign come with you.</p><div id="join-err"></div>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="join-go">Join</button>`,
      });
    },
    'join-go': async (el) => {
      const code = (HUD.$('#join-code') || {}).value;
      if (!code || !code.trim()) return;
      el.disabled = true; el.textContent = 'Joining…';
      try {
        const c = await Store.joinCampaign(code);
        M.close(); HUD.render();
        HUD.toast(`You’re in <b>${esc(c.name)}</b>. Your party shows up on the Party tab.`, { title: 'Campaign joined', kind: 'achv' });
      } catch (e) {
        el.disabled = false; el.textContent = 'Join';
        const box = HUD.$('#join-err'); if (box) box.innerHTML = `<div class="warn">${esc(e.message)}</div>`;
      }
    },
    'leave': async () => {
      if (!confirm(`Leave ${Store.campaign.name}? Your crawlers stay on this device.`)) return;
      await Store.leaveCampaign(); HUD.render();
    },
    'sync-help': () => M.open({ title: 'Sync problem', body: `<p>${esc(Store.error || 'The server didn’t respond.')}</p><p class="hint">Your changes are safe on this device and will sync once this is fixed.</p>`, foot: `<button class="btn" data-act="retry-sync">Try again</button><button class="btn primary" data-act="modal-close">OK</button>` }),
    'retry-sync': () => { M.close(); Store.connect(); },
    'settings': () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      M.open({
        title: 'Settings & help',
        body: `<div class="group-head">Put it on your home screen</div>
          <p class="small">${ios ? 'In Safari, tap Share, then <b>Add to Home Screen</b>.' : 'In Chrome or Edge, open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.'} It then opens like an app and works without a connection.</p>
          ${HUD.state.installPrompt ? '<button class="btn" data-act="install">Install now</button>' : ''}
          <div class="group-head">Sync</div><p class="small">${Store.cloud ? `Connected to your group’s server. ${statusLine()}` : 'Not set up. Crawlers are saved in this browser only. Download backups from each crawler’s menu.'}</p>
          ${Store.cloud ? `<div class="group-head">Recovery code</div><p class="small">Your recovery code brings your crawlers to a new phone, or to a second device.</p>
          <div class="btn-row"><button class="btn" data-act="code-show">Show my recovery code</button><button class="btn" data-act="code-use">Use a recovery code</button></div>` : ''}
          <div class="group-head">Rules</div><p class="small">Built on Rules for Survival and Crawlers &amp; Customization (Tutorial Floors). Everything the app calculates can be changed by hand if your GM patches a rule.</p>
          <div class="group-head">About</div><p class="small">Crawler HUD is an unofficial fan tool. Dungeon Crawler Carl is © and ™ Matt Dinniman LLC; the RPG is © Renegade Game Studios. Portraits are original art made for this app.</p>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'install': async () => {
      const p = HUD.state.installPrompt; if (!p) return;
      p.prompt(); await p.userChoice; HUD.state.installPrompt = null; M.close();
    },
    'modal-close': () => M.close(),
  };
  const homeChange = {
    'import': async (el) => {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        const ch = j && j.crawler ? j.crawler : j;
        if (!ch || !ch.stats || !Array.isArray(ch.skills)) throw new Error('That file isn’t a Crawler HUD backup.');
        const fresh = Object.assign(R.blankCrawler(), ch, { id: R.uid(), campaignId: Store.campaign ? Store.campaign.id : null });
        Store.save(fresh, { immediate: true });
        HUD.toast(`${esc(fresh.name)} is back.`, { title: 'Imported' });
        HUD.render();
      } catch (e) { HUD.toast(esc(e.message || 'Couldn’t read that file.'), { title: 'Import failed', kind: 'bad' }); }
      el.value = '';
    },
  };

  // ---------- event wiring ----------
  function allActions() { return Object.assign({}, homeActions, recoveryActions, HUD.wizard.actions, HUD.sheetActions); }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.tagName === 'INPUT' && el.type === 'checkbox') return; // handled on change
    const fn = allActions()[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    if (HUD.flowAction) HUD.flowAction(el.dataset.act);
    fn(el, e);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
    if (e.key === 'Enter' && e.target.id === 'join-code') homeActions['join-go'](HUD.$('[data-act="join-go"]'));
    if (e.key === 'Enter' && e.target.id === 'rc-in') recoveryActions['code-go'](HUD.$('[data-act="code-go"]'));
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.act && el.type === 'checkbox') { const fn = allActions()[el.dataset.act]; if (fn) fn(el, e); return; }
    if (el.dataset.actChange) {
      const fn = Object.assign({}, homeChange, HUD.wizard.changeActions, HUD.sheetChangeActions)[el.dataset.actChange];
      if (fn) fn(el, e);
      return;
    }
    if (el.dataset.wz) { HUD.wizard.onInput(el, true); return; }
    if (el.dataset.bind) bindValue(el, true);
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.actInput) { const fn = HUD.sheetInputActions[el.dataset.actInput]; if (fn) fn(el, e); return; }
    if (el.dataset.wz) { HUD.wizard.onInput(el, false); return; }
    if (el.dataset.bind && el.type !== 'checkbox' && el.tagName !== 'SELECT') bindValue(el, false);
  });
  function bindValue(el, isChange) {
    const ch = Store.get(HUD.state.charId);
    if (!ch) return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.num) v = v === '' ? 0 : Math.floor(+v) || 0;
    if (el.dataset.bind.endsWith('.stat') && v === '') v = null;
    HUD.sheet.setPath(ch, el.dataset.bind, v);
    Store.save(ch);
    // Re-render on commit for anything that changes computed values; plain text just saves.
    if (isChange && (el.dataset.num || el.dataset.render || el.tagName === 'SELECT')) HUD.render();
  }
  // The close event arrives after M.close() returns; if a new screen opened in the meantime it isn't this screen's close
  HUD.$('#modal').addEventListener('close', () => { if (M.onClose && !HUD.$('#modal').open) { const cb = M.onClose; M.onClose = null; cb(); } });
  HUD.$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') M.close(); }); // backdrop
  HUD.$('#modal').addEventListener('cancel', (e) => { e.preventDefault(); M.close(); }); // Escape goes through the same close path

  // ---------- store events ----------
  Store.on((evt, id) => {
    if (evt === 'remote-update' && id === HUD.state.charId) {
      HUD.toast('This sheet was updated from another device or by your GM.', { title: 'Sheet updated' });
      if (!M.isOpen()) HUD.render(); else if (HUD.checkLevelPop) HUD.checkLevelPop();
    } else if (evt === 'gm-event') {
      const { out } = id; const here = id.id === HUD.state.charId;
      const who = here ? '' : `${esc((Store.get(id.id) || {}).name || 'Your crawler')}: `;
      // a Level for the open crawler gets the full-screen announcement instead of a toast
      if (!(here && (out.action === 'level' || out.action === 'floor'))) HUD.toast(who + esc(out.msg), { title: out.title, kind: out.bad ? 'bad' : '', ms: 9000 });
      if (here && out.action === 'combat') HUD.state.mode = 'combat';
      if (here && out.action === 'endcombat' && HUD.state.mode === 'combat') HUD.state.mode = 'explore';
      if (!M.isOpen()) {
        HUD.render();
        if (out.action === 'box' && HUD.boxAlert) HUD.boxAlert(id.id, out.boxId);
        if (here && out.action === 'block' && HUD.advancement) HUD.advancement('block');
        if (here && out.action === 'evade' && HUD.rollEvade) setTimeout(() => { if (!M.isOpen()) HUD.rollEvade(); }, 350);
      } else if (here && HUD.checkLevelPop) HUD.checkLevelPop();
    } else if (evt === 'quota') {
      HUD.toast('This device is out of storage space. Try a smaller portrait or delete old crawlers.', { title: 'Storage full', kind: 'bad', ms: 8000 });
    } else if (['status', 'party', 'campaign', 'chars', 'live'].includes(evt)) {
      const editing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && HUD.$('#app').contains(document.activeElement);
      // the connection only shows on the home screen and the Party screen
      const shows = HUD.state.view === 'home' || HUD.state.mode === 'party';
      if (!editing && !((evt === 'status' || evt === 'live') && !shows)) HUD.render();
    }
  });

  // ---------- PWA ----------
  root.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); HUD.state.installPrompt = e; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); }); // back to the app: look for an update
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            HUD.toast('A new version is ready. <button class="btn small" onclick="location.reload()">Reload</button>', { title: 'Update', ms: 15000 });
          }
        });
      });
    }).catch((e) => console.warn('Service worker not registered:', e.message));
  }

  root.addEventListener('resize', () => { const v = document.querySelector('.hud-vitals'); if (v) document.documentElement.style.setProperty('--vitals-h', v.offsetHeight + 'px'); });

  // ---------- boot ----------
  const open = Store.LS.get('hud.open', null);
  if (open && Store.get(open)) { HUD.state.view = 'sheet'; HUD.state.charId = open; }
  HUD.render(true);
  Store.init().then(() => HUD.render());
})(window);
