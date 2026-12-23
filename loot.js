/* Crawler HUD — loot boxes, enchanted gear, special item powers, and "every weapon skill has its weapon".
 *   Loot boxes: tiers, types, and contents (Atlas pp.20–27; Weapon Box C&C p.13).
 *   Randomized magic items: Atlas Tables 2–6 and X values (pp.26–27).
 *   Buffs: RfS pp.43–44. Scrolls and spellbooks: RfS p.49. Hunger: RfS p.28.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const E = root.Equipment;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg) => HUD.sheet.commit(ch, msg);
  const findById = (arr, id) => (arr || []).find((x) => x && x.id === id);
  const sameN = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const statName = (k) => (D.STATS.find((s) => s.k === k) || {}).name || k;
  const fmt = (n) => HUD.fmtNum(+n || 0);
  const HOUSE = 'House rule: every weapon skill comes with its weapon.';

  // =====================================================================
  // Weapons for weapon skills (house rule, chosen by the group)
  // =====================================================================
  /* Give the crawler a plain weapon for each weapon Skill they have but carry no weapon for.
   * Secondary weapons go in the Hotlist (C&C p.15), or Inventory if it's full. Returns what was added. */
  HUD.ensureWeapons = function (ch) {
    const added = [];
    R.weaponGaps(ch).forEach((skill) => {
      const it = E.plainWeapon(skill);
      if (!it) return;
      const free = (ch.hotlist || []).findIndex((h) => !h);
      let where;
      if (free >= 0) { ch.hotlist[free] = { n: it.n, qty: 1, notes: `Secondary weapon. ${it.note} ${HOUSE}`, eq: it.id, weaponSkill: skill }; where = `Hotlist ${free === 9 ? 0 : free + 1}`; }
      else { ch.inv.push({ id: R.uid(), n: it.n, qty: 1, notes: `${it.note} ${HOUSE}`, eq: it.id, weaponSkill: skill }); where = 'Inventory'; }
      if (!(ch.attacks || []).some((a) => a.skill === skill)) {
        const atk = R.attackFromCatalog(skill);
        if (atk) { if (it.ammo) atk.ammo = it.ammo; ch.attacks.push(atk); }
      }
      added.push(`${it.n} (${where})`);
    });
    if (added.length) R.log(ch, `Weapons added for weapon skills: ${added.join(', ')}.`);
    return added;
  };
  // One-time check for crawlers made before this rule existed (called by HUD.openCrawler)
  HUD.onOpenCrawler = function (ch) {
    // hud-v57: attacks saved before the Improvised Weapons limit was corrected (Str means the Mod, C&C p.23)
    const OLD_LIM = 'Object weighs 1 lb up to your Strength in lb.'; let fixed = false;
    (ch.attacks || []).forEach((a) => { if (a && String(a.notes || '').includes(OLD_LIM)) { a.notes = a.notes.replace(OLD_LIM, 'Object weighs at least 1 lb and no more than your Str Mod in lb.'); fixed = true; } });
    if (fixed) HUD.Store.save(ch);
    if (ch.wpnRule) return '';
    const added = HUD.ensureWeapons(ch);
    ch.wpnRule = 1;
    HUD.Store.save(ch);
    return added.length ? `Added ${esc(added.join(', '))} so every weapon skill has its weapon.` : '';
  };

  // =====================================================================
  // Loot boxes
  // =====================================================================
  const tierCls = (k) => String(k || '').toLowerCase();
  HUD.boxName = (tier, type, custom) => `${tier} ${type === 'Other' ? (String(custom || '').trim() || 'Mystery') : type} Box`;
  HUD.addBox = function (ch, tier, type, custom) {
    const n = HUD.boxName(tier, type, custom);
    ch.inv.push({ id: R.uid(), n, qty: 1, box: { tier, type, custom: custom || '' }, notes: 'Unopened loot box.' });
    return n;
  };
  HUD.boxes = (ch) => (ch.inv || []).filter((x) => x && x.box);

  HUD.boxReceive = function (pre) {
    HUD.state.boxNew = Object.assign({ tier: 'Bronze', type: 'Adventurer', custom: '', qty: 1 }, pre || {});
    renderReceive();
  };
  function renderReceive() {
    const st = HUD.state.boxNew; const bt = E.boxType(st.type) || {};
    const t = E.tier(st.tier);
    M.open({
      title: 'Got a loot box',
      body: `<div class="lbl">Tier</div>
        <div class="tier-pick" role="group" aria-label="Tier">${E.TIERS.map((x) => `<button class="tier-chip ${tierCls(x.k)}" data-act="bx-tier" data-v="${x.k}" aria-pressed="${st.tier === x.k}">${x.k}</button>`).join('')}</div>
        <p class="small muted" style="margin:6px 0 0">${esc(t.blurb)}</p>
        <label class="field"><span class="lbl">Type</span><select class="input" id="bx-type" data-act-input="bx-type">${E.BOX_TYPES.map((x) => `<option value="${esc(x.k)}" ${x.k === st.type ? 'selected' : ''}>${esc(x.k)}</option>`).join('')}</select></label>
        ${bt.custom ? `<label class="field"><span class="lbl">Box name</span><input class="input" id="bx-custom" data-act-input="bx-custom" value="${esc(st.custom)}" placeholder="e.g. Shoe"></label>` : ''}
        ${root.LootKit ? root.LootKit.typeInfo(st.type) : `<p class="small" style="margin:6px 0 0">${esc(bt.d || '')}</p>`}
        ${root.LootKit ? `<details class="bt-guide"><summary>All box types and tiers explained</summary>${root.LootKit.typeGuide()}</details>` : ''}
        <div class="field"><span class="lbl">How many</span><div class="step"><button data-act="bx-qty" data-d="-1" aria-label="Fewer">−</button><output>${st.qty}</output><button data-act="bx-qty" data-d="1" aria-label="More">+</button></div></div>
        <p class="hint">Loot boxes land straight in your Inventory. Open them in a saferoom and your GM tells you what’s inside (Atlas pp.20–23).</p>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="bx-receive">Add ${esc(HUD.boxName(st.tier, st.type, st.custom))}${st.qty > 1 ? ` ×${st.qty}` : ''}</button>`,
    });
  }

  HUD.boxOpen = function (id) {
    const prev = HUD.state.box;
    HUD.state.box = { id, got: prev && prev.id === id ? prev.got : [] };
    renderBox();
  };
  /* The GM sent a box: the Reward alert, in the novels' words. Open it now or later from Inventory. */
  HUD.boxAlert = function (chId, boxId) {
    const ch = HUD.Store.get(chId); const box = findById(ch && ch.inv, boxId); if (!box) return;
    const t = E.tier(box.box.tier) || E.TIERS[0];
    M.open({
      title: 'Reward',
      body: `<div class="box-hero ${tierCls(t.k)}"><span class="bh-tier">${esc(t.k)}</span><span class="bh-type">${esc(box.n)}</span></div>
        <p class="reward-line" style="font-size:19px;font-weight:700;margin:14px 0 0">Reward: You’ve received a ${esc(box.n)}.</p>
        <p class="small muted" style="margin:8px 0 0">It’s in your Inventory. Open it whenever you like, or wait until you’re in a saferoom.</p>`,
      foot: `<button class="btn" data-act="modal-close">Later</button><button class="btn primary" data-act="bx-open-sent" data-ch="${esc(chId)}" data-id="${esc(boxId)}" autofocus>Open it</button>`,
    });
  };
  /* Put one item from a GM-filled box where it belongs, by the same rules as adding it by hand.
   * The item is a loot kit spec (lootkit.js): a book item with the GM's choices, gear with its own
   * bonuses, a consumable with its own effect, a box, or a story item. Returns { n, where, lines, auto, wait }. */
  const CHOICE_KEYS = ['stat', 'spell', 'slot', 'variant', 'skill'];
  const missing = (it, o) => (root.LootKit ? root.LootKit.needs(it) : []).filter((k) => CHOICE_KEYS.includes(k) && !(o && o[k]));
  const findNamed = (ch, n) => R.gearItems(ch).find((x) => sameN(x.n, n)) || (ch.hotlist || []).find((h) => h && sameN(h.n, n)) || (ch.inv || []).slice().reverse().find((x) => sameN(x.n, n)) || null;
  HUD.materialize = function (ch, spec) {
    const K = root.LootKit;
    const s = K ? K.cleanItem(spec) : spec;
    if (!s) return null;
    const d = K ? K.describe(s) : { lines: [], auto: false };
    ch.inv = ch.inv || []; ch.hotlist = ch.hotlist || [];
    if (s.bx) {
      const b = s.bx; const box = { tier: b.tier, type: b.type, custom: b.custom || '' };
      if (b.items) { box.items = b.items; box.gold = b.gold || 0; }
      ch.inv.push({ id: R.uid(), n: s.n, qty: 1, box, notes: 'Unopened loot box.' });
      return { n: s.n, where: 'In your Loot boxes, unopened.', lines: d.lines, auto: true };
    }
    const it = s.eq ? E.byId(s.eq) : null;
    if (it) {
      const o = s.o || {};
      // A choice the GM left to the player: ask when they open it (kept on the sheet until then)
      const need = missing(it, o);
      if (need.length) {
        ch.lootPending = (ch.lootPending || []).concat({ id: R.uid(), eq: it.id, qty: s.qty, o, notes: s.notes || '' });
        return { n: it.n, where: `Waiting for you to choose its ${need.join(' and ').replace('stat', 'Stat').replace('spell', 'Spell').replace('slot', 'Gear Slot')}.`, lines: d.lines, auto: true, wait: true };
      }
      const item = it.pickSlot && o.slot ? Object.assign({}, it, { slot: o.slot }) : it;
      const where = HUD.addEquipment(ch, item, { dest: 'auto', qty: s.qty, stat: o.stat, spell: o.spell, rank: o.rank, variant: o.variant, skill: o.skill, label: o.label, learn: o.learn, rewrite: o.rewrite, upgrade: o.upgrade });
      const n = HUD.state.lastAdded || it.n;
      const entry = item.junk ? null : findNamed(ch, n);
      const extra = [s.notes && s.notes !== it.rule ? `From your GM: ${s.notes}` : '', it.cat === 'weapon' && o.drawback ? `Drawback: ${o.drawback}` : ''].filter(Boolean).join(' ');
      if (entry && extra && !String(entry.notes || '').includes(extra)) entry.notes = [entry.notes, extra].filter(Boolean).join(' ');
      if (it.cat === 'weapon' && o.drawback) { const atk = (ch.attacks || []).find((a) => sameN(a.n, n)); if (atk && !String(atk.notes || '').includes(o.drawback)) atk.notes = [atk.notes, `Drawback: ${o.drawback}`].filter(Boolean).join(' • '); }
      const many = s.qty > 1 && !item.slot;
      return { n: many ? `${n} ×${s.qty}` : n, where, lines: d.lines, auto: true };
    }
    if (s.g) {
      const g = s.g;
      const entry = { id: R.uid(), n: s.n, notes: '', b: Object.assign({}, g.b || {}), sk: (g.sk || []).map((x) => Object.assign({}, x)), eq: '' };
      ['res', 'imm', 'buffs'].forEach((k) => { if ((g[k] || []).length) entry[k] = g[k].slice(); });
      if ((g.spells || []).length) entry.spells = g.spells.map((x) => Object.assign({}, x));
      if ((g.ext || []).length) entry.ext = g.ext.map((x) => ({ k: x.k }));
      if (g.ench) entry.ench = g.ench;
      // Percentage Stat bonuses are worked out once, when you get the item, rounded down (Atlas p.27)
      const pctLines = Object.entries(g.pct || {}).map(([k, p]) => { const base = R.enhanced(ch, k); const v = Math.floor(base * p / 100); entry.b[k] = (+entry.b[k] || 0) + v; return `+${p}% ${statName(k)}: ${p}% of ${base} is +${v}, fixed now.`; });
      const mech = K ? K.describe({ g: Object.assign({}, g, { pct: null }) }).lines.slice(1) : [];
      entry.notes = [s.notes, ...pctLines, ...mech].filter(Boolean).join(' ');
      let slot = g.wpn ? 'hands' : (g.slot || 'acc');
      const def = D.GEAR_SLOTS.find((x) => x.k === slot) || D.GEAR_SLOTS[6]; slot = def.k;
      if (g.wpn) entry.weaponSkill = g.wpn;
      let where;
      if ((ch.gear[slot] || (ch.gear[slot] = [])).length < R.slotMax(ch, def)) { ch.gear[slot].push(entry); where = `Equipped in ${def.label}.`; }
      else { ch.inv.push(Object.assign({ qty: 1 }, entry)); where = `${def.label} is full, so it’s in your Inventory. Equip it from there.`; }
      if (g.wpn && !(ch.attacks || []).some((a) => sameN(a.n, s.n))) { const atk = R.attackFromCatalog(g.wpn, s.n); if (atk) { ch.attacks.push(atk); where += ` Added to Attacks (uses ${g.wpn}${R.findSkill(ch, g.wpn) ? '' : ', untrained until you have it'}).`; } }
      return { n: s.n, where, lines: pctLines.concat(d.lines.filter((l) => !/^\+\d+% /.test(l))), auto: true };
    }
    if (s.u) {
      const entry = { n: s.n, qty: s.qty, notes: [s.notes, ...(K ? K.describe(s).lines : [])].filter(Boolean).join('. '), use: Object.assign({}, s.u) };
      const same = (x) => x && sameN(x.n, entry.n) && JSON.stringify(x.use) === JSON.stringify(entry.use);
      const hi = ch.hotlist.findIndex(same);
      if (hi >= 0) { ch.hotlist[hi].qty = (+ch.hotlist[hi].qty || 1) + s.qty; return { n: `${s.n} ×${s.qty}`, where: `Added to Hotlist slot ${hi === 9 ? 0 : hi + 1}.`, lines: d.lines, auto: true }; }
      const free = ch.hotlist.findIndex((h) => !h);
      if (free >= 0) { ch.hotlist[free] = entry; return { n: s.qty > 1 ? `${s.n} ×${s.qty}` : s.n, where: `Put in Hotlist slot ${free === 9 ? 0 : free + 1}.`, lines: d.lines, auto: true }; }
      const inv = ch.inv.find(same);
      if (inv) { inv.qty = (+inv.qty || 1) + s.qty; return { n: `${s.n} ×${s.qty}`, where: 'Added to Inventory.', lines: d.lines, auto: true }; }
      ch.inv.push(Object.assign({ id: R.uid() }, entry));
      return { n: s.qty > 1 ? `${s.n} ×${s.qty}` : s.n, where: 'Hotlist is full, so it’s in your Inventory.', lines: d.lines, auto: true };
    }
    ch.inv.push({ id: R.uid(), n: s.n, qty: s.qty, notes: s.notes || '', story: true });
    return { n: s.qty > 1 ? `${s.n} ×${s.qty}` : s.n, where: 'Added to Inventory.', lines: s.notes ? [s.notes] : [], auto: false };
  };

  /* Open a box the GM filled: every item goes where it belongs and works as the rules say; gold goes in the purse. */
  HUD.openSentBox = function (chId, boxId) {
    const ch = HUD.Store.get(chId); const i = (ch && ch.inv || []).findIndex((x) => x && x.id === boxId);
    if (i < 0) { M.close(); return; }
    const box = ch.inv[i]; const b = box.box || {};
    if ((+box.qty || 1) > 1) { box.qty = (+box.qty || 1) - 1; } else ch.inv = ch.inv.filter((x) => x !== box);
    const got = [];
    (b.items || []).forEach((x) => { const r = HUD.materialize(ch, x); if (r) got.push(r); });
    if (b.gold) { ch.gold = Math.max(0, (+ch.gold || 0) + (+b.gold || 0)); got.push({ n: `${fmt(b.gold)} gold`, where: `You have ${fmt(ch.gold)} gold.`, lines: [], auto: true }); }
    if (HUD.ensureWeapons) HUD.ensureWeapons(ch);
    R.log(ch, `Opened ${box.n}: ${got.map((g) => g.n).join(', ') || 'nothing'}.`);
    HUD.Store.save(ch);
    if (ch.id === HUD.state.charId) HUD.render();
    const wait = got.filter((g) => g.wait).length;
    M.open({
      title: `Inside the ${box.n}`,
      body: `<p class="small" style="margin:0">Everything is where it belongs now. Gear you can wear went on if the slot was free; potions and scrolls went to your Hotlist.</p>
        <ul class="got-list got-full" style="margin-top:10px">${got.length ? got.map((g) => `<li class="${g.auto ? '' : 'story'}${g.wait ? ' wait' : ''}"><b>${esc(g.n)}</b><div class="got-where">${esc(g.where)}</div>${(g.lines || []).length ? `<div class="small muted">${esc(g.lines.join(' '))}</div>` : ''}${g.auto ? '' : '<div class="got-flag">No automatic effect: your GM rules on what it does.</div>'}</li>`).join('') : '<li class="muted">Nothing. Your GM will know why.</li>'}</ul>`,
      foot: wait ? `<button class="btn" data-act="modal-close">Later</button><button class="btn primary" data-act="lp-next">Choose for ${wait} item${wait === 1 ? '' : 's'}</button>` : '<button class="btn primary" data-act="modal-close">Done</button>',
    });
  };
  /* Items the GM left a choice on (which Stat, which Spell, which Gear Slot): the player chooses, then the app adds it. */
  HUD.lootPendingNext = function () {
    const ch = cur(); const p = (ch.lootPending || [])[0];
    if (!p) { M.close(); return; }
    const it = E.byId(p.eq);
    if (!it) { ch.lootPending.shift(); HUD.Store.save(ch); HUD.lootPendingNext(); return; }
    const shown = Object.assign({}, it, { qty: p.qty || it.qty || 1, askQty: false });
    HUD.confirmAdd(shown, (added, msg) => {
      if (!added) { M.close(); HUD.render(); return; }
      const c = cur(); c.lootPending = (c.lootPending || []).filter((x) => x.id !== p.id);
      HUD.Store.save(c); HUD.render();
      HUD.toast(esc(msg), { title: 'Added', ms: 5000 });
      if (c.lootPending.length) HUD.lootPendingNext(); else M.close();
    });
  };

  /* Enhanced Pet Biscuit (C&C p.5): an animal that eats it gains the ability to speak. */
  HUD.biscuitModal = function (ch, err) {
    ch = ch || cur();
    const me = ch.isAnimal && !ch.speaks;
    M.open({ title: 'Enhanced Pet Biscuit', body: `<p>An animal that eats it can speak and act as a crawler shortly after (C&C p.5).</p>
      ${ch.isAnimal ? (ch.speaks ? '<p class="small">You can already speak, so you could give this one to another animal.</p>' : '<p class="small"><b>You’re an animal crawler.</b> Eat it and you can talk from now on. It shows on your Stats tab.</p>') : '<p class="small">Feed it to your pet or to the animal crawler in your party.</p>'}
      <label class="field"><span class="lbl">${me ? 'Or feed it to' : 'Who eats it?'}</span><input class="input" id="bisc-who" maxlength="40" placeholder="${me ? 'Another animal (name)' : 'Pet or animal crawler (name)'}"></label>
      ${err ? `<p class="small" role="alert" style="color:var(--red-hi);margin:6px 0 0">${esc(err)}</p>` : ''}`,
      foot: `<button class="btn" data-act="bisc-feed">Feed it to them</button>${me ? '<button class="btn primary" data-act="bisc-self">Eat it myself</button>' : ''}` });
  };
  HUD.voiceModal = function () {
    const ch = cur(); const carried = R.carriedItems ? R.carriedItems(ch).find((c) => R.isBiscuit(c.it)) : null;
    const s = ch.speaks;
    M.open({ title: s ? 'You can speak' : 'You can’t speak yet', body: s
      ? `<p>You gained the ability to speak${s.how ? ` from ${esc(s.how)}` : ''}${s.floor ? ` on Floor ${s.floor}` : ''}. Talk to anyone, cast Spells that need words, and use social Skills out loud.</p>`
      : `<p>Animal crawlers gain the ability to speak by eating an <b>Enhanced Pet Biscuit</b> shortly after entering the World Dungeon (C&C p.5).</p>${carried ? '<p class="small">You have one. Eat it to talk.</p>' : '<p class="small">You don’t have one. Your GM can send one, or mark it if you already ate one in an earlier session.</p>'}`,
      foot: s ? '<button class="btn" data-act="voice-undo">I can’t speak after all</button><button class="btn primary" data-act="modal-close">Done</button>'
        : `<button class="btn" data-act="voice-mark">I already ate one</button>${carried ? '<button class="btn primary" data-act="bisc-eat-own">Eat my biscuit</button>' : '<button class="btn primary" data-act="modal-close">Done</button>'}` });
  };
  const biscuitEntry = (ch) => {
    const c = HUD.state.useCtx; const e = c ? ctxEntry(ch) : null;
    if (e && R.isBiscuit(e)) return { e, where: c.where, key: c.key };
    const hi = (ch.hotlist || []).findIndex((h) => R.isBiscuit(h)); if (hi >= 0) return { e: ch.hotlist[hi], where: 'hot', key: hi };
    const inv = (ch.inv || []).find((x) => R.isBiscuit(x)); return inv ? { e: inv, where: 'inv', key: inv.id } : null;
  };

  /* Box codes: the GM's console can write a box out as a code when there's no server. */
  HUD.redeemModal = function (err) {
    M.open({
      title: 'Open a box code',
      body: `<p class="small" style="margin:0">Your GM can give you a loot box as a code (it starts with DCCBOX1). Paste the whole thing here.</p>
        <label class="field"><span class="lbl">Box code</span><textarea class="input" id="bx-code" rows="4" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="DCCBOX1-…"></textarea></label>
        ${err ? `<p class="small" role="alert" style="color:var(--red-hi);margin:6px 0 0">${esc(err)}</p>` : ''}`,
      foot: '<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="bx-code-go">Get the box</button>',
    });
  };
  HUD.redeemCode = function (ch, code) {
    const K = root.LootKit; if (!K) throw new Error('This version of the app can’t read box codes.');
    const r = K.decode(code);
    ch.redeemed = ch.redeemed || [];
    if (r.id && ch.redeemed.includes(r.id)) throw new Error(`${ch.name || 'This crawler'} already got this box.`);
    const b = r.box; const n = K.boxName(b); const id = R.uid();
    ch.inv = ch.inv || [];
    ch.inv.push({ id, n, qty: 1, box: { tier: b.tier, type: b.type, custom: b.custom || '', items: b.items || [], gold: b.gold || 0 }, notes: 'Unopened loot box.' });
    if (r.id) ch.redeemed = [r.id].concat(ch.redeemed).slice(0, 200);
    R.log(ch, `Box code: received ${n}.`);
    return { id, n };
  };
  const shortRule = (it) => it.boom && it.boom.dice ? `${it.boom.dice} ${it.boom.type}` : it.use && it.use.heal ? `Heals ${it.use.heal} slots` : it.statRing ? `+${it.statRing} to a Stat` : it.statPct && typeof it.statPct === 'number' ? `+${it.statPct}% to a Stat` : it.b && it.b.dr && !it.rule ? `+${it.b.dr} DR` : (it.rule || it.note || '').split('. ')[0];
  const lootCard = (id) => { const it = E.byId(id); return it ? `<button class="loot-card" data-act="bx-add" data-id="${id}"><span class="lc-n">${esc(it.n)}</span><span class="lc-r">${esc(shortRule(it))}</span><span class="lc-plus" aria-hidden="true">+</span></button>` : ''; };
  function renderBox(notice) {
    const ch = cur(); const st = HUD.state.box; const box = findById(ch.inv, st.id);
    if (!box) { M.close(); return; }
    const t = E.tier(box.box.tier) || E.TIERS[0]; const bt = E.boxType(box.box.type) || {};
    const inSafe = HUD.state.mode === 'saferoom';
    const g = t.gold;
    const weapons = E.LIST.filter((x) => x.cat === 'weapon');
    M.open({
      title: box.n,
      wide: true,
      body: `<div class="box-hero ${tierCls(t.k)}"><span class="bh-tier">${esc(t.k)}</span><span class="bh-type">${esc(box.box.type === 'Other' ? box.box.custom || 'Mystery' : box.box.type)} Box</span><span class="bh-d">${esc(bt.d || t.blurb)}</span></div>
        ${root.LootKit && bt.earn ? `<details class="bt-guide"><summary>About ${esc(bt.k === 'Other' ? 'named' : bt.k)} Boxes</summary>${root.LootKit.typeInfo(bt.k)}</details>` : ''}
        ${notice ? `<div class="ai-note" role="status" style="margin-top:10px"><b>Added</b><div>${esc(notice)}</div></div>` : ''}
        ${inSafe ? '' : '<p class="hint" style="margin:10px 0 0">Crawlers open loot boxes in a saferoom (Atlas p.23). Check with your GM if you’re somewhere else.</p>'}
        <p class="small" style="margin:10px 0 0">Your GM tells you what’s inside. Tap each thing you got and the app puts it where it belongs.</p>
        ${g ? `<div class="group-head">Gold</div><div class="inline"><button class="btn dice" data-act="bx-gold-roll">Roll ${esc(g.dice)}${g.mult > 1 ? ' × ' + fmt(g.mult) : ''}</button><input class="input gold-in" type="number" inputmode="numeric" min="0" id="bx-gold" placeholder="Or type it" aria-label="Gold amount"><button class="btn" data-act="bx-gold-add">Add gold</button></div>` : '<p class="hint">Celestial boxes have no gold.</p>'}
        ${bt.weaponBox ? `<div class="group-head">The weapon you should have brought</div>
          <div class="field-row"><label class="field"><span class="lbl">Weapon</span><select class="input" id="bx-wpn">${E.WEAPON_SKILLS.map((sk) => `<optgroup label="${esc(sk)}">${weapons.filter((w) => w.skill === sk).map((w) => `<option value="${w.id}">${esc(w.n)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label class="field"><span class="lbl">Its drawback (from your GM)</span><input class="input" id="bx-drawback" placeholder="e.g. squeaks loudly on every swing"></label></div>
          <button class="btn primary" data-act="bx-weapon">Add the weapon</button>
          <p class="hint">You use it untrained (Disadvantage, no Ranks) until you have the skill (RfS p.12).</p>` : ''}
        ${(bt.suggest || []).length || bt.weapons ? `<div class="group-head">Usual for ${esc(bt.k)} Boxes</div><div class="loot-grid">${(bt.suggest || []).map(lootCard).join('')}${bt.weapons ? '<button class="loot-card" data-act="bx-pick" data-f="weapon"><span class="lc-n">A weapon</span><span class="lc-r">Pick from the weapon list</span><span class="lc-plus" aria-hidden="true">+</span></button>' : ''}</div>` : ''}
        <div class="group-head">${esc(t.k)} box contents (Atlas)</div><div class="loot-grid">${t.items.map(lootCard).join('')}</div>
        ${t.rolls || (t.gear || []).length ? `<div class="group-head">Magic gear</div><div class="loot-grid">${(t.gear || []).map(lootCard).join('')}
          ${t.rolls ? `<button class="loot-card build" data-act="bx-enchant"><span class="lc-n">Build enchanted gear</span><span class="lc-r">${t.rolls} roll${t.rolls > 1 ? 's' : ''} on the Atlas tables</span><span class="lc-plus" aria-hidden="true">+</span></button>` : ''}</div>` : ''}
        <div class="group-head">Something else</div>
        <div class="btn-row"><button class="btn" data-act="bx-pick" data-f="all">Equipment list…</button><button class="btn" data-act="bx-custom">Custom item…</button><button class="btn" data-act="bx-nested">A loot box</button></div>
        <div class="group-head">Inside so far</div>
        <ul class="got-list">${st.got.length ? st.got.map((x) => `<li>${esc(x)}</li>`).join('') : '<li class="muted">Nothing yet.</li>'}</ul>`,
      foot: `<div class="foot-pair"><button class="btn" data-act="modal-close">Later</button><button class="btn primary" data-act="bx-done">Box is empty</button></div>`,
    });
  }
  // after an item is added from inside the box
  const backToBox = (it, msg) => {
    if (it) {
      const q = +((HUD.$('#eq-qty') || {}).value || 0);
      const n = HUD.state.lastAdded || it.n;
      HUD.state.box.got.push(q > 1 ? `${n} ×${q}` : n);
    }
    renderBox(msg ? msg.replace(/^[^:]+:/, `${HUD.state.lastAdded || (it && it.n) || ''}:`) : '');
  };

  // =====================================================================
  // Enchanted gear builder (Atlas Tables 2–6)
  // =====================================================================
  HUD.enchantBuilder = function (tierK, ret) {
    const t = E.tier(tierK) || E.TIERS[1];
    HUD.state.ench = { tier: t.k, type: 'accessory', name: '', slot: 'acc', weapon: '', rows: Array.from({ length: Math.max(1, t.rolls) }, () => ({ k: '' })), ret: ret || null };
    renderEnch();
  };
  const xDefault = (t, kind) => {
    const x = t.x || {};
    if (kind === 'skill') return x.skill || 1;
    return x.stat || 0;
  };
  function rowFields(ch, t, r, i) {
    const id = (f) => `en-${i}-${f}`;
    const statSel = (v) => `<select class="input" id="${id('stat')}" data-act-input="en-field" data-i="${i}" data-f="stat">${D.STATS.map((s) => `<option value="${s.k}" ${v === s.k ? 'selected' : ''}>${s.name}</option>`).join('')}</select>`;
    const allSkills = D.SKILLS.filter((x) => !(x.animalOnly && !ch.isAnimal) && !x.core).map((x) => x.n);
    switch (r.k) {
      case 'stat': {
        const pct = (t.x || {}).statPct;
        const k = r.stat || 'str';
        const val = r.v != null ? r.v : pct ? Math.floor(R.enhanced(ch, k) * pct / 100) : xDefault(t, 'stat');
        return `<div class="field-row">${statSel(k)}<label class="field"><span class="lbl">+X ${pct ? `(${pct}% of ${R.enhanced(ch, k)}, rounded down)` : `(${t.x && t.x.statRange ? t.x.statRange : 'Atlas'})`}</span><input class="input num" type="number" id="${id('v')}" data-act-input="en-field" data-i="${i}" data-f="v" value="${val}"></label></div>`;
      }
      case 'skill': return `<div class="field-row"><select class="input" data-act-input="en-field" data-i="${i}" data-f="skill">${allSkills.map((n) => `<option ${r.skill === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><label class="field"><span class="lbl">+X Ranks ${t.x && t.x.skillRange ? `(${t.x.skillRange})` : ''}</span><input class="input num" type="number" data-act-input="en-field" data-i="${i}" data-f="v" value="${r.v != null ? r.v : xDefault(t, 'skill')}"></label></div>
        <p class="hint" style="margin:4px 0 0">A Skill you don’t have yet is gained at this Rank (Atlas p.27).</p>`;
      case 'passive': {
        const ps = D.SKILLS.filter((x) => (x.kind === 'passive' || x.kind === 'effect') && !(x.animalOnly && !ch.isAnimal) && !x.core).map((x) => x.n);
        return `<div class="field-row"><select class="input" data-act-input="en-field" data-i="${i}" data-f="skill">${ps.map((n) => `<option ${r.skill === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><span class="small">at Rank ${+ch.floor || 1} (your Floor)</span></div>`;
      }
      case 'buff': return `<select class="input" data-act-input="en-field" data-i="${i}" data-f="buff">${D.BUFFS.map((b) => `<option ${r.buff === b.n ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}<option value="custom" ${r.buff === 'custom' ? 'selected' : ''}>Something else (describe it)</option></select>
        ${r.buff === 'custom' ? `<input class="input" style="margin-top:6px" data-act-input="en-field" data-i="${i}" data-f="text" value="${esc(r.text || '')}" placeholder="What the Buff does">` : `<p class="hint" style="margin:4px 0 0">${esc((D.BUFFS.find((b) => b.n === (r.buff || D.BUFFS[0].n)) || {}).e || '')}</p>`}`;
      case 'spell': {
        const rank = r.rank != null ? r.rank : xDefault(t, 'skill');
        return `<div class="field-row"><select class="input" data-act-input="en-field" data-i="${i}" data-f="spell">${D.SPELLS.map((sp) => `<option ${r.spell === sp.n ? 'selected' : ''}>${esc(sp.n)}</option>`).join('')}</select>
          <label class="field"><span class="lbl">Fixed Rank</span><input class="input num" type="number" min="1" max="15" data-act-input="en-field" data-i="${i}" data-f="rank" value="${rank}"></label>
          <label class="field"><span class="lbl">Cooldown (hours)</span><input class="input num" type="number" min="0" data-act-input="en-field" data-i="${i}" data-f="cd" value="${r.cd != null ? r.cd : rank * 2}"></label></div>
          <p class="hint" style="margin:4px 0 0">No Mana to cast; cooldown is usually 2 hours per Spell Rank (Atlas p.27).</p>`;
      }
      case 'resist': return `<select class="input" data-act-input="en-field" data-i="${i}" data-f="type">${E.ENCHANT.resistTypes.map((x) => `<option ${r.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
      case 'dr': return '<p class="small" style="margin:0">+1 Damage Resistance.</p>';
      case 'extbuff': return `<select class="input" data-act-input="en-field" data-i="${i}" data-f="ext"><option ${r.ext !== 'Restore' ? 'selected' : ''}>Recovery</option><option ${r.ext === 'Restore' ? 'selected' : ''}>Restore</option></select><p class="hint" style="margin:4px 0 0">${r.ext === 'Restore' ? 'Full Mana' : 'Full Health'}, once per Floor.</p>`;
      case 'unique': return `<div class="field-row"><select class="input" data-act-input="en-field" data-i="${i}" data-f="u">${E.ENCHANT.unique.map((u, j) => `<option value="${j}" ${+r.u === j ? 'selected' : ''}>${j + 1}. ${esc(u)}</option>`).join('')}</select><button class="btn small dice" data-act="en-unique-roll" data-i="${i}">Roll 1d6</button></div>
        <input class="input" style="margin-top:6px" data-act-input="en-field" data-i="${i}" data-f="text" value="${esc(r.text || '')}" placeholder="What it does (your GM decides)">
        <p class="hint" style="margin:4px 0 0">Stop rolling here. It should be about ${t.rolls - i} times as strong as a last-roll unique (Atlas p.27).</p>`;
      default: return '';
    }
  }
  // Give a freshly chosen result sensible defaults so what you see is what you get
  function fillDefaults(ch, r) {
    const human = (x) => !(x.animalOnly && !ch.isAnimal) && !x.core;
    if (r.k === 'stat' && !r.stat) r.stat = 'str';
    if (r.k === 'skill' && !r.skill) r.skill = D.SKILLS.filter(human)[0].n;
    if (r.k === 'passive' && !r.skill) r.skill = D.SKILLS.filter((x) => (x.kind === 'passive' || x.kind === 'effect') && human(x))[0].n;
    if (r.k === 'buff' && !r.buff) r.buff = D.BUFFS[0].n;
    if (r.k === 'spell' && !r.spell) r.spell = D.SPELLS[0].n;
    if (r.k === 'resist' && !r.type) r.type = E.ENCHANT.resistTypes[0];
    if (r.k === 'extbuff' && !r.ext) r.ext = 'Recovery';
    if (r.k === 'unique' && r.u == null) r.u = 0;
  }
  function renderEnch() {
    const ch = cur(); const st = HUD.state.ench; const t = E.tier(st.tier);
    st.rows.forEach((r) => fillDefaults(ch, r));
    const table = E.ENCHANT[st.type];
    const stop = st.rows.findIndex((r) => r.k === 'unique');
    const slots = st.type === 'clothing' ? D.GEAR_SLOTS.filter((g) => g.k !== 'acc') : st.type === 'accessory' ? D.GEAR_SLOTS.filter((g) => g.k === 'acc') : D.GEAR_SLOTS.filter((g) => g.k === 'hands');
    M.open({
      title: `Enchanted gear: ${t.k}`,
      wide: true,
      body: `<p class="small" style="margin:0">Roll or pick each result with your GM. ${t.k} gear gets ${t.rolls} roll${t.rolls > 1 ? 's' : ''} (Atlas p.26).</p>
        <div class="group-head">What is it? (Table 2)</div>
        <div class="field-row"><div class="chips">${E.ENCHANT.type.map((x) => `<button class="chip ${st.type === x.k ? 'buff' : ''}" data-act="en-type" data-v="${x.k}" aria-pressed="${st.type === x.k}">${esc(x.label)}</button>`).join('')}</div><button class="btn small dice" data-act="en-type-roll">Roll 1d6</button></div>
        <div class="field-row" style="margin-top:10px"><label class="field"><span class="lbl">Name</span><input class="input" data-act-input="en-name" value="${esc(st.name)}" placeholder="e.g. Enchanted Socks of the Sulking Gnoll"></label>
          <label class="field"><span class="lbl">Gear Slot</span><select class="input" data-act-input="en-slot">${slots.map((g) => `<option value="${g.k}" ${st.slot === g.k ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}</select></label>
          ${st.type === 'item' ? `<label class="field"><span class="lbl">Weapon? (optional)</span><select class="input" data-act-input="en-weapon"><option value="">Not a weapon</option>${E.WEAPON_SKILLS.map((w) => `<option ${st.weapon === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>` : ''}</div>
        <p class="hint" style="margin:4px 0 0">Names usually go “Thing of the adjective creator”. Gold and better items often start with “Enchanted” (Atlas p.27).</p>
        ${st.rows.map((r, i) => {
          const off = stop >= 0 && i > stop;
          return `<div class="ench-row ${off ? 'off' : ''}"><div class="er-h"><b>Roll ${i + 1}</b>
            <select class="input" data-act-input="en-k" data-i="${i}" ${off ? 'disabled' : ''} aria-label="Roll ${i + 1} result"><option value="">Choose…</option>${table.map((k, j) => `<option value="${k}" ${r.k === k ? 'selected' : ''}>${j + 1}. ${esc(E.ENCHANT.short[k])}</option>`).join('')}</select>
            <button class="btn small dice" data-act="en-roll" data-i="${i}" ${off ? 'disabled' : ''}>Roll 1d6</button></div>
            ${off ? '<p class="small muted" style="margin:6px 0 0">Skipped: you rolled Something Unique.</p>' : `${r.k ? `<p class="er-d">${esc(E.ENCHANT.labels[r.k])}</p>` : ''}${rowFields(ch, t, r, i)}`}</div>`;
        }).join('')}`,
      foot: `<button class="btn" data-act="en-cancel">Cancel</button><button class="btn primary" data-act="en-save">Add it</button>`,
    });
  }
  function enchSave() {
    const ch = cur(); const st = HUD.state.ench; const t = E.tier(st.tier);
    const stop = st.rows.findIndex((r) => r.k === 'unique');
    const rows = st.rows.filter((r, i) => r.k && (stop < 0 || i <= stop));
    if (!rows.length) { HUD.toast('Pick or roll at least one result.', { title: 'Not yet', kind: 'bad' }); return null; }
    const name = st.name.trim() || `${t.k === 'Silver' ? '' : 'Enchanted '}${st.type === 'accessory' ? 'Trinket' : st.type === 'clothing' ? 'Garment' : st.weapon || 'Gadget'}`.trim();
    const entry = { id: R.uid(), n: name, notes: '', b: {}, sk: [], eq: '', ench: t.k };
    const lines = [];
    rows.forEach((r) => {
      if (r.k === 'stat') {
        const k = r.stat || 'str';
        const pct = (t.x || {}).statPct;
        const v = r.v != null ? +r.v : pct ? Math.floor(R.enhanced(ch, k) * pct / 100) : xDefault(t, 'stat');
        entry.b[k] = (+entry.b[k] || 0) + v; lines.push(`${sign(v)} ${statName(k)}${pct ? ` (${pct}% when found)` : ''}`);
      } else if (r.k === 'skill') {
        const n = r.skill || D.SKILLS[0].n; const v = r.v != null ? +r.v : xDefault(t, 'skill');
        entry.sk.push({ n, v }); lines.push(`${sign(v)} ${n} Ranks`);
      } else if (r.k === 'passive') {
        const n = r.skill || D.SKILLS.find((x) => x.kind === 'passive').n; const v = +ch.floor || 1;
        entry.sk.push({ n, v }); lines.push(`${n} at Rank ${v}`);
      } else if (r.k === 'buff') {
        const b = r.buff === 'custom' ? (r.text || 'Custom Buff') : (r.buff || D.BUFFS[0].n);
        entry.buffs = (entry.buffs || []).concat(b); lines.push(`Buff: ${b}`);
      } else if (r.k === 'spell') {
        const n = r.spell || D.SPELLS[0].n; const rank = r.rank != null ? +r.rank : xDefault(t, 'skill'); const cd = r.cd != null ? +r.cd : rank * 2;
        entry.spells = (entry.spells || []).concat({ n, rank, cd }); lines.push(`Inherent Spell: ${n} (Rank ${rank}, no Mana, ${cd}-hour cooldown)`);
      } else if (r.k === 'resist') {
        const ty = r.type || 'Acid'; entry.res = (entry.res || []).concat(ty); lines.push(`Resistance to ${ty}`);
      } else if (r.k === 'dr') {
        entry.b.dr = (+entry.b.dr || 0) + 1; lines.push('+1 DR');
      } else if (r.k === 'extbuff') {
        const k = r.ext === 'Restore' ? 'Restore' : 'Recovery'; entry.ext = (entry.ext || []).concat({ k }); lines.push(`${k}: ${k === 'Restore' ? 'full Mana' : 'full Health'} once per Floor`);
      } else if (r.k === 'unique') {
        const u = E.ENCHANT.unique[+r.u || 0]; lines.push(`Unique (${u})${r.text ? ': ' + r.text : ''}`);
      }
    });
    entry.notes = `${t.k} enchanted gear. ${lines.join('. ')}.`;
    let where;
    if (st.weapon) entry.weaponSkill = st.weapon;
    const def = D.GEAR_SLOTS.find((g) => g.k === st.slot) || D.GEAR_SLOTS[6];
    if ((ch.gear[def.k] || []).length < R.slotMax(ch, def)) { ch.gear[def.k].push(entry); where = `Equipped in ${def.label}`; }
    else { ch.inv.push(Object.assign({ qty: 1 }, entry)); where = `${def.label} is full, so it’s in your Inventory`; }
    if (st.weapon && !(ch.attacks || []).some((a) => sameN(a.n, name))) { const atk = R.attackFromCatalog(st.weapon, name); if (atk) ch.attacks.push(atk); }
    const more = HUD.ensureWeapons(ch);
    R.log(ch, `Got ${name}: ${lines.join(', ')}.`);
    HUD.Store.save(ch); HUD.render();
    return `${name}: ${where}. ${lines.join(', ')}.${more.length ? ` Added ${more.join(', ')}.` : ''}`;
  }

  // =====================================================================
  // Special item powers
  // =====================================================================
  /* Cooldowns run on the floor clock when it's set (RfS p.17); otherwise the player clears them. */
  const cdReady = (ch, cd) => {
    if (!cd || !cd.used) return true;
    if (cd.floor !== ch.floor) return true;
    if (ch.clock == null || cd.at == null) return false;
    return cd.at - ch.clock >= cd.h;
  };
  const cdLeft = (ch, cd) => (cd && cd.used && cd.floor === ch.floor && ch.clock != null && cd.at != null ? Math.max(0, cd.h - (cd.at - ch.clock)) : null);
  const startCd = (ch, h) => ({ used: true, floor: ch.floor, at: ch.clock != null ? ch.clock : null, h });

  /* Every power on equipped gear the crawler can activate. */
  HUD.gearPowers = function (ch) {
    const out = [];
    D.GEAR_SLOTS.forEach((g) => (ch.gear[g.k] || []).forEach((it) => {
      if (!it) return;
      (it.spells || []).forEach((sp, j) => {
        const ready = cdReady(ch, sp.cdState); const left = cdLeft(ch, sp.cdState);
        out.push({ it, slot: g.k, act: 'gp-spell', j, t: `Cast ${sp.n}`, s: ready ? `Rank ${sp.rank} • no Mana • ${sp.cd}h cooldown` : left != null ? `Cooling down: ${left}h left` : 'Cooling down', ready });
      });
      (it.ext || []).forEach((x, j) => {
        const ready = x.usedFloor !== ch.floor;
        out.push({ it, slot: g.k, act: 'gp-ext', j, t: x.k === 'Restore' ? 'Restore: full Mana' : 'Recovery: full Health', s: ready ? 'Once per Floor' : 'Used this Floor', ready });
      });
      (it.buffs || []).forEach((b, j) => {
        if (/^Recovery Buff$|^Restore Buff$/.test(b)) {
          const st = (it.buffCd || {})[b]; const ready = cdReady(ch, st); const left = cdLeft(ch, st);
          out.push({ it, slot: g.k, act: 'gp-buff', j, t: b === 'Recovery Buff' ? 'Recovery: full Health' : 'Restore: full Mana', s: ready ? 'Once per 5 hours' : left != null ? `Ready in ${left}h` : 'Cooling down', ready });
        }
      });
      if (it.fx && it.fx.drain) out.push({ it, slot: g.k, act: 'gp-drain', t: 'Leech a foe', s: 'Action • skin to skin: they lose 1 slot, you heal 1', ready: true });
      if (it.fx && it.fx.killHeal) out.push({ it, slot: g.k, act: 'gp-killheal', t: 'Killed a higher-level Mob', s: 'A party member heals 1d2 + 1d4 slots', ready: true });
      if (it.fx && it.fx.speck) out.push({ it, slot: g.k, act: 'gp-speck', t: 'Make a speck', s: 'Once per scene', ready: true });
    }));
    return out;
  };
  HUD.gearPowersHTML = function (ch, filterItem) {
    const list = HUD.gearPowers(ch).filter((p) => !filterItem || p.it === filterItem);
    if (!list.length) return '';
    return `<div class="power-list">${list.map((p) => `<button class="power" data-act="${p.act}" data-slot="${p.slot}" data-id="${p.it.id}" data-j="${p.j != null ? p.j : ''}" ${p.ready ? '' : 'disabled'}><b>${esc(p.t)}</b><small>${esc(filterItem ? p.s : `${p.it.n} • ${p.s}`)}</small></button>`).join('')}</div>`;
  };
  const gearItem = (ch, el) => findById(ch.gear[el.dataset.slot], el.dataset.id);
  const inCombat = (ch) => !!(ch.combat && ch.combat.on);

  /* Cast a Spell from a scroll or a piece of gear at a fixed Rank with no Mana (RfS p.49, Atlas p.27). */
  function castFixed(ch, spellName, rank, label, after) {
    if (R.hasDebuff(ch, 'Muted')) { HUD.toast('You’re Muted: no Spells, scrolls included.', { title: 'Can’t cast', kind: 'bad' }); return false; }
    const def = D.find(spellName);
    after();
    if (def && def.atk) {
      const atk = R.attackFromCatalog(def.n, label);
      atk.id = 'tmp-' + R.uid(); atk.fixedRank = rank; atk.mana = 0;
      HUD.state.tempAtk = atk;
      HUD.Store.save(ch); HUD.render();
      HUD.rollAttack(atk);
      return true;
    }
    let msg; let foot = '<button class="btn primary" data-act="modal-close">Done</button>';
    const healed = (r) => (r.blocked ? 'The Taint blocked the healing.' : `You heal ${r.healed} HB slot${r.healed === 1 ? '' : 's'}.`);
    if (def && def.n === 'Heal') msg = healed(R.healSlots(ch, 2));
    else if (def && def.n === 'Heal Self') { const v = R.rng(4); msg = `Rolled ${v} (1d4). ${healed(R.healSlots(ch, v))}`; }
    else if (def && def.n === 'Heal Others') { const v = R.rng(rank >= 5 ? 6 : 4); msg = `Your ally heals ${v} HB slot${v === 1 ? '' : 's'} (1d${rank >= 5 ? 6 : 4}).`; HUD.pushRoll(ch.id, `${label}: ally heals ${v}`); }
    else if (def && (def.n === 'Intimate Touches' || def.n === 'Nature’s Breath')) {
      // Either can target you or someone else (Core pp.208–209)
      let v; let how;
      if (def.n === 'Intimate Touches') { v = Math.max(0, R.mod(ch, 'cha')); how = `your CHA Mod (${v})`; }
      else { const rd = R.rankDie(rank); v = !rd ? 1 : rd.flat ? 1 : R.rng(rd.d); how = !rd || rd.flat ? 'Rank 1: 1' : `rolled ${v} on 1d${rd.d}`; }
      HUD.state.scrHeal = { v, label };
      msg = `${def.d} It heals ${v} HB slot${v === 1 ? '' : 's'} (${how}).`;
      foot = `<button class="btn" data-act="modal-close">Someone else (tell them +${v})</button><button class="btn heal" data-act="scr-heal-self">Heal myself +${v}</button>`;
    }
    else if (def && def.n === 'Heal Critter') msg = 'Your pet or minion heals to 100% Health Bar. Tell your GM.';
    else if (def) msg = `${def.d}${rank >= 5 && def.r5 && def.r5 !== 'None.' ? ' Rank 5: ' + def.r5 : ''}`;
    else msg = `You cast ${spellName}. Your GM resolves what it does.`;
    // A Spell that lasts goes on the sheet with its time (Buffs & Debuffs on the Stats tab)
    const fx = def ? R.spellEffect(ch, def, rank, label, !!(ch.combat && ch.combat.on)) : null;
    commit(ch, `${label}: cast ${spellName} at Rank ${rank}.${fx ? ` Active: ${fx.n}${fx.dr ? ` (+${fx.dr} DR)` : ''}.` : ''}`);
    M.open({ title: `${spellName} (Rank ${rank})`, body: `<p>${esc(msg)}</p>${def && def.dur ? `<p class="small muted">Duration: ${esc(def.dur)}</p>` : ''}${fx ? `<p class="small" style="color:var(--green)">It’s on your sheet under Buffs &amp; Debuffs${fx.dr ? ` (+${fx.dr} DR while it lasts)` : ''}, and comes off when it ends.</p>` : ''}<p class="hint">Cast with no Mana.</p>`, foot });
    return true;
  }

  // Remove one of an entry (Hotlist or Inventory)
  function useUp(ch, entry, where, key) {
    if (where === 'hot') { const h = ch.hotlist[+key]; if (h) { h.qty = (+h.qty || 1) - 1; if (h.qty <= 0) ch.hotlist[+key] = null; } }
    else { entry.qty = (+entry.qty || 1) - 1; if (entry.qty <= 0) ch.inv = ch.inv.filter((x) => x !== entry); }
  }
  HUD.useUp = useUp;

  /* Item types gear.js doesn't handle. Returns true if handled. */
  HUD.useSpecial = function (ch, it, entry, where, key) {
    HUD.state.useCtx = { where, key, id: entry.id };
    const scroll = entry.scroll || (it && it.scroll ? (() => { const m = String(entry.n).match(/Scroll of (.+?) \(Rank (\d+)\)/); return m ? { spell: m[1], rank: +m[2] } : it.scroll.spell ? { spell: it.scroll.spell, rank: 1 } : null; })() : null);
    if (entry.box) { M.close(); if (entry.box.items) HUD.openSentBox(ch.id, entry.id); else HUD.boxOpen(entry.id); return true; }
    if (it && it.scroll) {
      if (!scroll || !scroll.spell || scroll.spell === 'Spell') {
        M.open({ title: entry.n, body: `<p>Which Spell is on this scroll, and at what Rank?</p><label class="field"><span class="lbl">Spell</span><select class="input" id="sc-spell">${D.SPELLS.map((sp) => `<option>${esc(sp.n)}</option>`).join('')}</select></label><label class="field"><span class="lbl">Rank</span><input class="input num" type="number" id="sc-rank" min="1" max="15" value="1"></label>`, foot: '<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="sc-set">Save</button>' });
        return true;
      }
      M.close();
      castFixed(ch, scroll.spell, scroll.rank, entry.n, () => { useUp(ch, entry, where, key); R.log(ch, `Used ${entry.n}. It turned to dust.`); });
      return true;
    }
    if (!it) return false;
    const u = it.use || {};
    if (u.holy) {
      M.open({ title: it.n, body: `<p>${esc(it.rule)}</p>`, foot: `<button class="btn" data-act="use-holy">Use on an undead Mob (8d8 Holy)</button><button class="btn heal" data-act="use-drink">Drink it</button>` });
      return true;
    }
    if (u.food) {
      useUp(ch, entry, where, key); commit(ch, `Ate: ${it.n}.`);
      const fat = (ch.debuffs || []).find((d) => d.n === 'Fatigued');
      M.open({ title: 'You eat', body: `<p>Fed for the day. Each 30-hour day without food means a Survival check, and a Fail costs 3 HB slots and a stack of Fatigued that lasts until you eat (RfS p.28).</p>${fat ? `<p>You’re Fatigued${fat.count > 1 ? ` ×${fat.count}` : ''}. If any of it came from going hungry, eating ends it.</p>` : ''}`, foot: `${fat ? '<button class="btn" data-act="hunger-fatigue">End 1 stack of hunger Fatigued</button>' : ''}<button class="btn primary" data-act="modal-close">Done</button>` });
      return true;
    }
    if (u.light) {
      useUp(ch, entry, where, key);
      R.addEffect(ch, { n: 'Torch', src: 'item', note: 'Bright light for 20 ft and dim light 20 ft beyond. It burns out in about an hour.', until: 'minutes', minutes: 60, expiresAt: Date.now() + 60 * 60000 });
      commit(ch, 'Lit a torch (about an hour).'); M.close();
      HUD.toast('Bright light for 20 ft and dim light 20 ft beyond, for about an hour. It’s on your sheet under Buffs & Debuffs.', { title: 'Torch lit' }); return true;
    }
    if (u.rope) { M.close(); HUD.toast('Fifty feet of rope stays in your Inventory. Climbing without ropes can mean Disadvantage, so mention it to your GM (C&C p.28).', { title: it.n, ms: 6000 }); return true; }
    if (u.petHeal) {
      M.open({ title: it.n, body: `<p>${esc(it.rule)}</p>${ch.isAnimal ? '<p class="small">You’re an animal crawler. Whether a pet potion works on you is your GM’s call.</p>' : ''}`, foot: `${ch.isAnimal ? '<button class="btn heal" data-act="pet-self">Drink it myself</button>' : ''}<button class="btn primary" data-act="pet-give">Give it to my pet</button>` });
      return true;
    }
    if (u.petEnhance) { HUD.biscuitModal(ch); return true; }
    if (u.petFood) {
      useUp(ch, entry, where, key); commit(ch, 'Fed a pet biscuit to a pet.');
      M.close(); HUD.toast('Your pet ate it.', { title: it.n }); return true;
    }
    if (it.gamble) {
      useUp(ch, entry, where, key); commit(ch, `${it.gamble}: ${it.n}.`);
      M.open({ title: it.n, body: `<p>${esc(it.rule)}</p><p>What did you win?</p><div class="act-grid small">${cardBtn('x-gold', 'Gold')}${cardBtn('eq-open', 'An item')}${cardBtn('bx-new', 'A loot box')}</div>`, foot: '<button class="btn primary" data-act="modal-close">Nothing, or I’ll note it</button>' });
      return true;
    }
    if (it.upgradeScroll) {
      const atks = ch.attacks || []; const up = entry.upgrade || {};
      M.open({ title: entry.n, body: `<p>${esc(it.rule)}</p>${entry.upgrade ? '<p class="small">Your GM set what this upgrade does. Pick the weapon it goes on.</p>' : ''}${atks.length ? `<label class="field"><span class="lbl">Signature weapon</span><select class="input" id="up-atk">${atks.map((a) => `<option value="${a.id}">${esc(a.n)}</option>`).join('')}</select></label>
          <div class="field-row"><label class="field"><span class="lbl">+ To hit</span><input class="input num" type="number" id="up-hit" value="${+up.hit || 0}"></label><label class="field"><span class="lbl">+ Damage</span><input class="input num" type="number" id="up-dmg" value="${+up.dmg || 0}"></label></div>
          <label class="field"><span class="lbl">What else it does</span><input class="input" id="up-note" value="${esc(up.note || '')}" placeholder="As your GM describes it"></label>` : '<p>You have no attacks to upgrade yet.</p>'}`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button>${atks.length ? '<button class="btn primary" data-act="up-go">Upgrade it</button>' : ''}` });
      return true;
    }
    if (it.rewriteStat) {
      const rw = entry.rewrite || {};
      M.open({ title: entry.n, body: `<p>${esc(it.rule)}</p>${entry.rewrite ? '<p class="small">Your GM set the Stat and the new score.</p>' : ''}<div class="field-row"><label class="field"><span class="lbl">Stat</span><select class="input" id="rw-stat">${D.STATS.map((s) => `<option value="${s.k}" ${rw.stat === s.k ? 'selected' : ''}>${s.name} (now ${R.unenhanced(ch, s.k)})</option>`).join('')}</select></label><label class="field"><span class="lbl">New score</span><input class="input num" type="number" id="rw-v" min="1" value="${rw.v || ''}"></label></div>`,
        foot: '<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="rw-go">Rewrite it</button>' });
      return true;
    }
    if (it.furniture || it.paper || it.map != null) {
      const floorOk = (+ch.floor || 1) >= 4;
      M.open({ title: entry.n, body: `<p>${esc(it.rule)}</p>${it.map != null ? `<p class="small">${it.map ? `The Grind screen adds your +${it.map} bonus hour${it.map > 1 ? 's' : ''} automatically when you grind 5 or more hours.` : 'Show it to your GM to see what it reveals.'}</p>` : floorOk ? '<p class="small">You’re on Floor 4 or deeper. The full rules for personal spaces and crafting are in the Core Rulebook; work it out with your GM.</p>' : '<p class="small">Not usable on the Tutorial Floors. Keep it, trade it, or sell it to a merchant.</p>'}`,
        foot: `<button class="btn" data-act="item-sell" data-where="${where}" data-key="${key}">Sell or trade</button><button class="btn primary" data-act="modal-close">Done</button>` });
      return true;
    }
    return false;
  };
  /* Can this carried entry do something when you tap Use? */
  HUD.isUsable = (entry) => {
    if (!entry) return false;
    if (entry.box || entry.scroll || entry.learn || (entry.use && typeof entry.use === 'object')) return true;
    const e = entry.eq ? E.byId(entry.eq) : E.LIST.find((x) => sameN(x.n, entry.n));
    return !!(e && (e.use || e.boom || e.learnSpell || e.scroll || e.gamble || e.upgradeScroll || e.rewriteStat || e.furniture || e.paper || e.map != null));
  };
  HUD.useLabel = (entry) => {
    if (!entry) return 'Use';
    if (entry.box) return 'Open';
    if (entry.use && typeof entry.use === 'object') return entry.use.potion ? 'Drink' : 'Use';
    const e = entry.eq ? E.byId(entry.eq) : null;
    if (entry.scroll || (e && e.scroll)) return 'Cast';
    if (e && e.learnSpell) return 'Read';
    if (e && e.gamble) return e.gamble;
    if (e && e.use && e.use.food) return 'Eat';
    if (e && e.use && /potion|elixir|draught|tonic/i.test(e.n)) return 'Drink';
    if (e && e.use && e.use.light) return 'Light';
    if (e && (e.furniture || e.paper || e.map != null || (e.use && e.use.rope))) return 'Details';
    return 'Use';
  };
  const cardBtn = (act, t) => `<button class="act-card" data-act="${act}"><span class="ac-t">${t}</span></button>`;
  const ctxEntry = (ch) => { const c = HUD.state.useCtx || {}; return c.where === 'hot' ? ch.hotlist[+c.key] : findById(ch.inv, c.id); };

  // Selling: merchants buy loot for gold (Atlas p.22). The price is between you and the merchant.
  HUD.sellModal = function (where, key) {
    const ch = cur(); const entry = where === 'hot' ? ch.hotlist[+key] : findById(ch.inv, key) || findById(ch.inv, (HUD.state.useCtx || {}).id);
    if (!entry) return;
    HUD.state.sell = { where, key, id: entry.id };
    M.open({ title: `Sell ${entry.n}`, body: `<p class="small">Merchants all over the dungeon take loot for gold. Haggling uses Negotiation (C&amp;C p.32).</p>
      <div class="field-row"><label class="field"><span class="lbl">How many</span><input class="input num" type="number" id="sell-q" min="1" max="${entry.qty || 1}" value="1"></label><label class="field"><span class="lbl">Gold you got</span><input class="input num" type="number" id="sell-g" min="0" value="0"></label></div>`,
      foot: '<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="sell-go">Sell</button>' });
  };

  // =====================================================================
  // Actions
  // =====================================================================
  Object.assign(HUD.sheetActions, {
    // receiving boxes
    'bx-new': () => HUD.boxReceive(),
    'bx-tier': (el) => { HUD.state.boxNew.tier = el.dataset.v; renderReceive(); },
    'bx-qty': (el) => { const st = HUD.state.boxNew; st.qty = Math.max(1, Math.min(20, st.qty + +el.dataset.d)); renderReceive(); },
    'bx-receive': () => {
      const ch = cur(); const st = HUD.state.boxNew;
      let n = '';
      for (let i = 0; i < st.qty; i++) n = HUD.addBox(ch, st.tier, st.type, st.custom);
      M.close(); commit(ch, `Received ${n}${st.qty > 1 ? ` ×${st.qty}` : ''}.`);
      HUD.toast(`${esc(n)}${st.qty > 1 ? ` ×${st.qty}` : ''} is in your Inventory.`, { title: 'Loot box!', kind: 'achv' });
    },
    'bx-open': (el) => { const ch = cur(); const e = findById(ch.inv, el.dataset.id); if (e && e.box && e.box.items) HUD.openSentBox(ch.id, e.id); else HUD.boxOpen(el.dataset.id); },
    'bx-open-sent': (el) => HUD.openSentBox(el.dataset.ch, el.dataset.id),
    'lp-next': () => HUD.lootPendingNext(),
    'bisc-self': () => {
      const ch = cur(); const b = biscuitEntry(ch); if (!b) { M.close(); return; }
      useUp(ch, b.e, b.where, b.key); R.learnSpeech(ch, 'Enhanced Pet Biscuit');
      commit(ch, 'Ate the Enhanced Pet Biscuit: can speak now (C&C p.5).');
      M.open({ title: 'System message', body: `<div class="sys-msg"><p class="sys-big">You can talk.</p><p>The Enhanced Pet Biscuit worked. ${esc(ch.name || 'You')} can speak and act as a crawler from now on (C&C p.5).</p><p class="small">It shows on your Stats tab under Buffs &amp; Debuffs.</p></div>`, foot: '<button class="btn primary" data-act="modal-close">Nice</button>' });
    },
    'bisc-eat-own': () => { const ch = cur(); const b = biscuitEntry(ch); if (!b) return; HUD.state.useCtx = { where: b.where, key: b.key, id: b.e.id }; HUD.sheetActions['bisc-self'](); },
    'bisc-feed': () => {
      const ch = cur(); const who = ((HUD.$('#bisc-who') || {}).value || '').trim();
      if (!who) { HUD.biscuitModal(ch, 'Type who eats it.'); return; }
      const b = biscuitEntry(ch); if (!b) { M.close(); return; }
      useUp(ch, b.e, b.where, b.key);
      commit(ch, `Fed an Enhanced Pet Biscuit to ${who}: ${who} can speak and act as a crawler (C&C p.5).`);
      M.close(); HUD.toast(`${esc(who)} can speak shortly after eating it (C&C p.5).`, { title: 'Enhanced Pet Biscuit' });
    },
    'voice-info': () => HUD.voiceModal(),
    'voice-mark': () => { const ch = cur(); R.learnSpeech(ch, 'an Enhanced Pet Biscuit (earlier)'); commit(ch, 'Marked as able to speak.'); M.close(); },
    'voice-undo': () => { const ch = cur(); if (!confirm('Mark that you can’t speak?')) return; ch.speaks = null; commit(ch, 'Marked as unable to speak.'); M.close(); },
    'scr-heal-self': () => { const ch = cur(); const h = HUD.state.scrHeal; if (!h) return; const r = R.healSlots(ch, h.v); HUD.state.scrHeal = null; commit(ch, `${h.label}: healed myself ${r.healed}.`); M.close(); HUD.toast(r.blocked ? 'The Taint blocked the healing.' : `Healed ${r.healed} HB slot${r.healed === 1 ? '' : 's'}.`, { title: h.label }); },
    'bx-code': () => HUD.redeemModal(),
    'bx-code-go': () => {
      const ch = cur(); const code = (HUD.$('#bx-code') || {}).value || '';
      let r;
      try { r = HUD.redeemCode(ch, code); } catch (e) { HUD.redeemModal(e.message || String(e)); const t = HUD.$('#bx-code'); if (t) t.value = code; return; }
      HUD.Store.save(ch); HUD.render();
      HUD.boxAlert(ch.id, r.id);
    },
    // inside a box
    'bx-add': (el) => {
      const ch = cur(); const it = E.byId(el.dataset.id); if (!it) return;
      if (HUD.needsConfirm(it)) { HUD.confirmAdd(it, backToBox); return; }
      const msg = HUD.addEquipment(ch, it, {});
      const more = HUD.ensureWeapons(ch);
      R.log(ch, `Got ${it.n}.`); HUD.Store.save(ch); HUD.render();
      backToBox(it, `${HUD.state.lastAdded || it.n}: ${msg}${more.length ? ` Also added ${more.join(', ')}.` : ''}`);
    },
    'bx-pick': (el) => {
      HUD.state.eqRet = null;
      HUD.equipmentPicker({});
      HUD.state.eqPick.filter = el.dataset.f === 'weapon' ? 'weapon' : 'all';
      HUD.state.eqPick.fromBox = true;
      HUD.sheetActions['eq-filter']({ dataset: { v: HUD.state.eqPick.filter } });
    },
    'bx-custom': () => { HUD.state.boxCustom = true; HUD.itemModal('inv', null); },
    'bx-nested': () => {
      const ch = cur(); const box = findById(ch.inv, HUD.state.box.id);
      HUD.state.boxNew = { tier: box ? box.box.tier : 'Bronze', type: 'Adventurer', custom: '', qty: 1, fromBox: true };
      renderReceive();
    },
    'bx-gold-roll': () => {
      const ch = cur(); const box = findById(ch.inv, HUD.state.box.id); const g = E.tier(box.box.tier).gold;
      const d = R.parseDice(g.dice); const r = R.roll(d.n, d.d); const v = r.total * g.mult;
      ch.gold = (+ch.gold || 0) + v;
      HUD.pushRoll(ch.id, `${box.n} gold: ${g.dice}${g.mult > 1 ? '×' + g.mult : ''} = ${v}`);
      R.log(ch, `${box.n}: ${fmt(v)} gold.`); HUD.Store.save(ch); HUD.render();
      HUD.state.box.got.push(`${fmt(v)} gold`);
      renderBox(`Rolled ${r.rolls.join(' + ')}${g.mult > 1 ? ` × ${fmt(g.mult)}` : ''} = ${fmt(v)} gold. You have ${fmt(ch.gold)}.`);
    },
    'bx-gold-add': () => {
      const ch = cur(); const v = Math.max(0, Math.floor(+(HUD.$('#bx-gold') || {}).value || 0)); if (!v) return;
      ch.gold = (+ch.gold || 0) + v; R.log(ch, `Loot box gold: ${fmt(v)}.`); HUD.Store.save(ch); HUD.render();
      HUD.state.box.got.push(`${fmt(v)} gold`); renderBox(`${fmt(v)} gold added. You have ${fmt(ch.gold)}.`);
    },
    'bx-weapon': () => {
      const ch = cur(); const it = E.byId((HUD.$('#bx-wpn') || {}).value); if (!it) return;
      const drawback = ((HUD.$('#bx-drawback') || {}).value || '').trim();
      const msg = HUD.addEquipment(ch, it, {});
      const atk = (ch.attacks || []).find((a) => sameN(a.n, it.n));
      if (atk && drawback) atk.notes = [atk.notes, `Drawback: ${drawback}`].filter(Boolean).join(' • ');
      const g = R.gearItems(ch).find((x) => x.eq === it.id) || (ch.inv || []).find((x) => x.eq === it.id);
      if (g && drawback) g.notes = `${g.notes} Drawback: ${drawback}`;
      R.log(ch, `Weapon Box: ${it.n}${drawback ? ` (drawback: ${drawback})` : ''}.`); HUD.Store.save(ch); HUD.render();
      HUD.state.box.got.push(it.n); renderBox(`${it.n}: ${msg}`);
    },
    'bx-enchant': () => { const ch = cur(); const box = findById(ch.inv, HUD.state.box.id); HUD.enchantBuilder(box.box.tier, 'box'); },
    'bx-done': () => {
      const ch = cur(); const st = HUD.state.box; const box = findById(ch.inv, st.id); if (!box) { M.close(); return; }
      ch.inv = ch.inv.filter((x) => x !== box);
      ch.story.achievements = ch.story.achievements || '';
      M.close(); commit(ch, `Opened ${box.n}: ${st.got.join(', ') || 'nothing recorded'}.`);
      HUD.toast(st.got.length ? esc(st.got.join(', ')) : 'Box closed.', { title: `Opened ${esc(box.n)}`, kind: 'achv', ms: 5000 });
      HUD.state.box = null;
    },
    // enchanted builder
    'en-type': (el) => { const st = HUD.state.ench; st.type = el.dataset.v; st.slot = st.type === 'accessory' ? 'acc' : st.type === 'item' ? 'hands' : 'torso'; if (st.type !== 'item') st.weapon = ''; st.rows.forEach((r) => { r.k = ''; }); renderEnch(); },
    'en-type-roll': () => { const v = R.rng(6); const ty = E.ENCHANT.type.find((x) => x.rolls.includes(v)); HUD.toast(`Rolled ${v}: ${ty.label}.`, { title: 'Table 2' }); HUD.sheetActions['en-type']({ dataset: { v: ty.k } }); },
    'en-roll': (el) => { const st = HUD.state.ench; const i = +el.dataset.i; const v = R.rng(6); st.rows[i] = { k: E.ENCHANT[st.type][v - 1] }; HUD.toast(`Rolled ${v}: ${E.ENCHANT.labels[st.rows[i].k]}.`, { title: `Roll ${i + 1}` }); renderEnch(); },
    'en-unique-roll': (el) => { const st = HUD.state.ench; const i = +el.dataset.i; const v = R.rng(6); st.rows[i].u = v - 1; HUD.toast(`Rolled ${v}: ${E.ENCHANT.unique[v - 1]}.`, { title: 'Something Unique' }); renderEnch(); },
    'en-cancel': () => { const st = HUD.state.ench; if (st && st.ret === 'box') renderBox(); else M.close(); },
    'en-save': () => {
      const st = HUD.state.ench; const msg = enchSave(); if (!msg) return;
      if (st.ret === 'box') { HUD.state.box.got.push(msg.split(':')[0]); renderBox(msg); } else { M.close(); HUD.toast(esc(msg), { title: 'Enchanted gear', kind: 'achv', ms: 6000 }); }
    },
    'ench-new': () => {
      M.open({ title: 'Build enchanted gear', body: `<p class="small">Which tier of loot box did it come from? (Atlas p.26)</p><div class="tier-pick">${E.TIERS.filter((t) => t.rolls).map((t) => `<button class="tier-chip ${tierCls(t.k)}" data-act="ench-tier" data-v="${t.k}">${t.k} • ${t.rolls} roll${t.rolls > 1 ? 's' : ''}</button>`).join('')}</div>` });
    },
    'ench-tier': (el) => HUD.enchantBuilder(el.dataset.v, null),

    // special uses
    'sc-set': () => {
      const ch = cur(); const e = ctxEntry(ch); if (!e) return;
      const sp = (HUD.$('#sc-spell') || {}).value; const rk = Math.max(1, Math.min(15, +(HUD.$('#sc-rank') || {}).value || 1));
      e.scroll = { spell: sp, rank: rk }; e.n = `Scroll of ${sp} (Rank ${rk})`;
      M.close(); commit(ch);
    },
    'use-holy': () => {
      const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return;
      const r = R.roll(8, 8); useUp(ch, e, c.where, c.key);
      HUD.pushRoll(ch.id, `Supreme Healing Potion vs undead: ${r.total} Holy`);
      commit(ch, `Used a Supreme Healing Potion on an undead Mob: ${r.total} Holy damage.`);
      M.open({ title: 'Holy damage', body: `<div class="roll-hero"><div><div class="roll-total">${r.total}<small>8d8 Holy • ${r.rolls.join(', ')}</small></div></div></div><p class="hint">Tell your GM. Only undead Mobs take it.</p>`, foot: '<button class="btn primary" data-act="modal-close">Done</button>' });
    },
    'use-drink': () => {
      const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return;
      const saved = E.byId(e.eq) || {};
      HUD.useEntry(ch, e, c.where, c.key, Object.assign({}, saved.use, { holy: null }));
    },
    'hunger-fatigue': () => { const ch = cur(); const d = (ch.debuffs || []).find((x) => x.n === 'Fatigued'); if (!d) return; if ((d.count || 1) > 1) d.count -= 1; else R.removeDebuff(ch, 'Fatigued'); M.close(); commit(ch, 'Ate: hunger Fatigued ended.'); },
    'pet-give': () => { const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return; useUp(ch, e, c.where, c.key); M.close(); commit(ch, `Gave ${e.n} to a pet: it heals 5 HB slots.`); HUD.toast('Your pet heals 5 HB slots.', { title: e.n }); },
    'pet-self': () => { const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return; useUp(ch, e, c.where, c.key); const r = R.healSlots(ch, 5); M.close(); commit(ch, `Drank ${e.n}.`); HUD.toast(r.blocked ? 'The Taint blocked it.' : `Healed ${r.healed} slots.`, { title: e.n }); },
    'up-go': () => {
      const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return;
      const atk = findById(ch.attacks, (HUD.$('#up-atk') || {}).value); if (!atk) return;
      const h = Math.floor(+(HUD.$('#up-hit') || {}).value || 0); const d = Math.floor(+(HUD.$('#up-dmg') || {}).value || 0); const note = ((HUD.$('#up-note') || {}).value || '').trim();
      atk.hitBonus = (+atk.hitBonus || 0) + h; atk.dmgBonus = (+atk.dmgBonus || 0) + d;
      if (note) atk.notes = [atk.notes, `Upgraded: ${note}`].filter(Boolean).join(' • ');
      useUp(ch, e, c.where, c.key); M.close(); commit(ch, `Scroll of Upgrade on ${atk.n}${h ? `, ${sign(h)} to hit` : ''}${d ? `, ${sign(d)} damage` : ''}${note ? `, ${note}` : ''}.`);
      HUD.toast(`${esc(atk.n)} upgraded.`, { title: 'Scroll of Upgrade', kind: 'achv' });
    },
    'rw-go': () => {
      const ch = cur(); const e = ctxEntry(ch); const c = HUD.state.useCtx; if (!e) return;
      const k = (HUD.$('#rw-stat') || {}).value; const v = Math.floor(+(HUD.$('#rw-v') || {}).value || 0);
      if (!(v > 0)) { HUD.toast('Enter the new score your GM gave you.', { title: 'New score?', kind: 'bad' }); return; }
      const before = R.unenhanced(ch, k); ch.stats[k].un = v;
      useUp(ch, e, c.where, c.key); M.close(); commit(ch, `${e.n}: ${statName(k)} rewritten from ${before} to ${v}.`);
    },
    'item-sell': (el) => HUD.sellModal(el.dataset.where, el.dataset.key || el.dataset.id),
    'sell-go': () => {
      const ch = cur(); const s = HUD.state.sell || {};
      const entry = s.where === 'hot' ? ch.hotlist[+s.key] : findById(ch.inv, s.id) || findById(ch.inv, s.key);
      if (!entry) { M.close(); return; }
      const q = Math.max(1, Math.min(+entry.qty || 1, Math.floor(+(HUD.$('#sell-q') || {}).value || 1)));
      const g = Math.max(0, Math.floor(+(HUD.$('#sell-g') || {}).value || 0));
      entry.qty = (+entry.qty || 1) - q;
      if (entry.qty <= 0) { if (s.where === 'hot') ch.hotlist[+s.key] = null; else ch.inv = ch.inv.filter((x) => x !== entry); }
      ch.gold = (+ch.gold || 0) + g;
      M.close(); commit(ch, `Sold ${q > 1 ? q + ' × ' : ''}${entry.n} for ${fmt(g)} gold.`);
      HUD.toast(`+${fmt(g)} gold. You have ${fmt(ch.gold)}.`, { title: 'Sold' });
    },

    // gear powers
    'gp-spell': (el) => {
      const ch = cur(); const it = gearItem(ch, el); const sp = it && (it.spells || [])[+el.dataset.j]; if (!sp) return;
      M.close();
      castFixed(ch, sp.n, sp.rank, `${it.n}: ${sp.n}`, () => { sp.cdState = startCd(ch, sp.cd); R.log(ch, `${it.n}: cast ${sp.n} (Rank ${sp.rank}).`); });
    },
    'gp-ext': (el) => {
      const ch = cur(); const it = gearItem(ch, el); const x = it && (it.ext || [])[+el.dataset.j]; if (!x) return;
      x.usedFloor = ch.floor;
      if (x.k === 'Restore') ch.mana = R.maxMana(ch); else { if (R.hasDebuff(ch, 'The Taint')) { HUD.toast('The Taint blocks healing.', { title: 'Recovery', kind: 'bad' }); return; } ch.hbLost = 0; R.removeDebuff(ch, 'Dying'); }
      M.close(); commit(ch, `${it.n}: ${x.k} (once per Floor).`);
      HUD.toast(x.k === 'Restore' ? 'Mana full.' : 'Health full.', { title: x.k });
    },
    'gp-buff': (el) => {
      const ch = cur(); const it = gearItem(ch, el); const b = it && (it.buffs || [])[+el.dataset.j]; if (!b) return;
      it.buffCd = it.buffCd || {}; it.buffCd[b] = startCd(ch, 5);
      if (b === 'Restore Buff') ch.mana = R.maxMana(ch); else { if (R.hasDebuff(ch, 'The Taint')) { HUD.toast('The Taint blocks healing.', { title: 'Recovery', kind: 'bad' }); return; } ch.hbLost = 0; R.removeDebuff(ch, 'Dying'); }
      M.close(); commit(ch, `${it.n}: ${b}.`);
      HUD.toast(b === 'Restore Buff' ? 'Mana full. Ready again in 5 hours.' : 'Health full. Ready again in 5 hours.', { title: b });
    },
    'gp-drain': (el) => {
      const ch = cur(); const it = gearItem(ch, el); if (!it) return;
      const r = R.healSlots(ch, 1);
      M.close(); commit(ch, `${it.n}: leeched a foe.`);
      HUD.toast(`Your foe loses 1 HB slot. ${r.blocked ? 'The Taint blocked your healing.' : `You heal ${r.healed}.`}${inCombat(ch) ? '' : ''}`, { title: 'Leech' });
    },
    'gp-killheal': (el) => {
      const ch = cur(); const it = gearItem(ch, el); if (!it) return;
      const a = R.rng(2); const b = R.rng(4); const v = a + b;
      HUD.pushRoll(ch.id, `${it.n}: heal ${v} (1d2 ${a} + 1d4 ${b})`);
      HUD.state.killHeal = v;
      M.open({ title: it.n, body: `<div class="roll-hero"><div><div class="roll-total">${v}<small>1d2 + 1d4: ${a} + ${b}</small></div></div></div><p>Choose a party member to heal ${v} HB slots.</p>`, foot: `<button class="btn" data-act="modal-close">An ally (tell them)</button><button class="btn heal" data-act="gp-killheal-me">Heal me</button>` });
    },
    'gp-killheal-me': () => { const ch = cur(); const r = R.healSlots(ch, HUD.state.killHeal || 0); M.close(); commit(ch, `Healed ${r.healed} slots from a kill.`); },
    'gp-speck': (el) => { const ch = cur(); const it = gearItem(ch, el); if (!it) return; M.close(); HUD.toast('A mundane speck (sugar-cube size, up to 3 oz) appears where you choose in your line of sight. You can’t control it after that. Once per scene.', { title: it.n, ms: 6000 }); },
  });
  Object.assign(HUD.sheetInputActions, {
    'bx-type': (el) => { HUD.state.boxNew.type = el.value; renderReceive(); },
    'bx-custom': (el) => { HUD.state.boxNew.custom = el.value; const b = HUD.$('[data-act="bx-receive"]'); if (b) b.textContent = `Add ${HUD.boxName(HUD.state.boxNew.tier, HUD.state.boxNew.type, el.value)}`; },
    'en-name': (el) => { HUD.state.ench.name = el.value; },
    'en-slot': (el) => { HUD.state.ench.slot = el.value; },
    'en-weapon': (el) => { HUD.state.ench.weapon = el.value; },
    'en-k': (el) => { const st = HUD.state.ench; st.rows[+el.dataset.i] = { k: el.value }; renderEnch(); },
    'en-field': (el) => {
      const st = HUD.state.ench; const r = st.rows[+el.dataset.i]; const f = el.dataset.f;
      r[f] = ['v', 'rank', 'cd', 'u'].includes(f) ? (el.value === '' ? null : +el.value) : el.value;
      if (f === 'stat') { r.v = null; renderEnch(); }
      else if (f === 'buff' || f === 'ext' || f === 'rank' && el.tagName === 'SELECT') renderEnch();
    },
  });

  // A box nested inside a box goes to Inventory, then we return to the open box
  const receive = HUD.sheetActions['bx-receive'];
  HUD.sheetActions['bx-receive'] = (el) => {
    const st = HUD.state.boxNew;
    if (st && st.fromBox && HUD.state.box) {
      const ch = cur(); let n = '';
      for (let i = 0; i < st.qty; i++) n = HUD.addBox(ch, st.tier, st.type, st.custom);
      R.log(ch, `Found ${n} inside a box.`); HUD.Store.save(ch); HUD.render();
      HUD.state.box.got.push(n); renderBox(`${n} is in your Inventory.`);
      return;
    }
    receive(el);
  };
  // After a custom item is saved from inside a box, go back to the box
  const itemSave = HUD.itemSave;
  HUD.itemSave = function (slot, id) {
    const fromBox = HUD.state.boxCustom; HUD.state.boxCustom = false;
    const ch = cur(); const before = (ch.inv || []).length;
    itemSave(slot, id);
    const after = cur(); const added = (after.inv || []).length > before ? after.inv[after.inv.length - 1] : null;
    if (fromBox && HUD.state.box) { if (added) HUD.state.box.got.push(added.n); renderBox(added ? `${added.n} is in your Inventory.` : ''); }
  };
  // The equipment list opened from a box returns to the box after adding
  const eqConfirm = HUD.sheetActions['eq-confirm'];
  HUD.sheetActions['eq-confirm'] = (el) => {
    if (HUD.state.eqPick && HUD.state.eqPick.fromBox && !HUD.state.eqRet && HUD.state.box) HUD.state.eqRet = backToBox;
    eqConfirm(el);
  };
  const eqAdd = HUD.sheetActions['eq-add'];
  HUD.sheetActions['eq-add'] = (el) => {
    const fromBox = HUD.state.eqPick && HUD.state.eqPick.fromBox && HUD.state.box;
    eqAdd(el);
    if (fromBox) HUD.state.eqRet = backToBox;
  };
  const eqOpen = HUD.sheetActions['eq-open'];
  HUD.sheetActions['eq-open'] = (el) => { eqOpen(el); if (HUD.state.eqPick) HUD.state.eqPick.fromBox = false; };

  // Boss kills: a Boss Box and a map (Atlas pp.21–22)
  const levelAdd = HUD.sheetActions['level-add'];
  HUD.sheetActions['level-add'] = (el) => {
    levelAdd(el);
    const why = el.dataset.why || '';
    const bt = E.BOSS_TIERS.find((b) => why.startsWith(b.boss + ' Boss'));
    if (!bt) return;
    HUD.state.bossReward = bt;
    const map = E.byId(bt.map);
    M.open({ title: `${bt.boss} Boss down`, body: `<p>Every party member gets a <b>${bt.tier} Boss Box</b>, and the Boss always drops a map (Atlas pp.21–22). Whoever landed the killing blow often gets a better box; your GM will say.</p>`,
      foot: `<button class="btn" data-act="modal-close">Skip</button><button class="btn primary" data-act="boss-reward">Add ${bt.tier} Boss Box + ${esc(map.n)}</button>` });
  };
  HUD.sheetActions['boss-reward'] = () => {
    const ch = cur(); const bt = HUD.state.bossReward; if (!bt) return;
    const n = HUD.addBox(ch, bt.tier, 'Boss');
    const map = E.byId(bt.map); HUD.addEquipment(ch, map, { dest: 'inv' });
    M.close(); commit(ch, `${bt.boss} Boss rewards: ${n} and ${map.n}.`);
    HUD.toast(`${esc(n)} and ${esc(map.n)} are in your Inventory.`, { title: 'Boss loot', kind: 'achv' });
  };
})(window);
