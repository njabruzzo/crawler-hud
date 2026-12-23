/* Crawler HUD — choosing equipment from the list, putting it where it belongs, and using it. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const E = root.Equipment;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const findById = (arr, id) => (arr || []).find((x) => x && x.id === id);
  const slotDef = (k) => D.GEAR_SLOTS.find((g) => g.k === k);

  // ---------- finding things you carry ----------
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  /* Take one of a named stack from the Hotlist first, then Inventory. Returns { left } or null. */
  HUD.takeOne = function (ch, name) {
    const hi = (ch.hotlist || []).findIndex((h) => h && sameName(h.n, name));
    if (hi >= 0) {
      const h = ch.hotlist[hi];
      h.qty = Math.max(0, (+h.qty || 1) - 1);
      const left = h.qty + countInv(ch, name);
      if (!h.qty) ch.hotlist[hi] = null;
      return { left };
    }
    const it = (ch.inv || []).find((x) => sameName(x.n, name));
    if (it) {
      it.qty = Math.max(0, (+it.qty || 1) - 1);
      if (!it.qty) ch.inv = ch.inv.filter((x) => x !== it);
      return { left: countInv(ch, name) };
    }
    return null;
  };
  function countInv(ch, name) { return (ch.inv || []).filter((x) => sameName(x.n, name)).reduce((a, x) => a + (+x.qty || 1), 0); }
  HUD.countCarried = (ch, name) => countInv(ch, name) + (ch.hotlist || []).filter((h) => h && sameName(h.n, name)).reduce((a, h) => a + (+h.qty || 1), 0);

  // ---------- placing an item ----------
  /* dest: 'auto' | 'hotlist' | 'inv' | 'equip'. Returns a short sentence saying where it went. */
  HUD.addEquipment = function (ch, item, { dest = 'auto', qty, stat, label, spell, rank, variant, skill, learn, rewrite, upgrade } = {}) {
    let n = label || variant || item.n;
    const q = Math.max(1, +qty || item.qty || 1);
    if (item.junk) { ch.junk = (+ch.junk || 0) + q; return `+${q} Misc. Junk.`; }
    // Scrolls carry their Spell and Rank (RfS p.49): "Scroll of Torch (Rank 2)"
    const extra = {};
    if (item.scroll) {
      const sp = item.scroll.spell || spell || 'Spell';
      const rk = Math.max(1, Math.min(D.RANK_CAP, +rank || 1));
      extra.scroll = { spell: sp, rank: rk };
      n = `Scroll of ${sp} (Rank ${rk})`;
    }
    // The GM can set what a book, a Stat rewrite, or an upgrade does when they give it (loot kit).
    const LK = root.LootKit;
    if (item.learnSpell && learn && learn.spell) { extra.learn = { spell: learn.spell, rank: Math.max(1, Math.min(D.RANK_CAP, +learn.rank || 1)) }; }
    if (item.rewriteStat && rewrite && rewrite.stat) extra.rewrite = { stat: rewrite.stat, v: Math.max(1, +rewrite.v || 1) };
    if (item.upgradeScroll && upgrade) extra.upgrade = { hit: +upgrade.hit || 0, dmg: +upgrade.dmg || 0, note: upgrade.note || '' };
    if (LK && (extra.learn || extra.rewrite || extra.upgrade)) n = LK.label({ eq: item.id, n: item.n, o: { learn: extra.learn, rewrite: extra.rewrite, upgrade: extra.upgrade } });
    const notes = [item.rule, item.note].filter(Boolean).join(' ');
    HUD.state.lastAdded = n;
    // wearable / holdable
    if (item.slot && dest !== 'inv' && dest !== 'hotlist') {
      const def = slotDef(item.slot);
      const entry = gearEntry(ch, item, { n, notes, stat, skill });
      HUD.state.lastAdded = entry.n;
      let where;
      if ((ch.gear[item.slot] || []).length < R.slotMax(ch, def)) { ch.gear[item.slot].push(entry); where = `Equipped in ${def.label}.`; }
      else { ch.inv.push(Object.assign({ qty: 1 }, entry)); where = `${def.label} is full, so it went to your Inventory.`; }
      if (item.cat === 'weapon') where += ' ' + addWeaponAttack(ch, item, entry.n);
      return where;
    }
    if (item.slot) {
      // a wearable going to the Hotlist or Inventory keeps everything it does for when it's equipped
      const entry = Object.assign(gearEntry(ch, item, { n, notes, stat, skill }), { qty: 1 });
      HUD.state.lastAdded = entry.n;
      if (dest === 'hotlist') {
        const free = ch.hotlist.findIndex((h) => !h);
        if (free >= 0) { ch.hotlist[free] = Object.assign({ qty: 1 }, entry); return `Put in Hotlist slot ${free === 9 ? 0 : free + 1}.` + (item.cat === 'weapon' ? ' ' + addWeaponAttack(ch, item, entry.n) : ''); }
      }
      ch.inv.push(entry);
      return 'Added to Inventory.' + (item.cat === 'weapon' ? ' ' + addWeaponAttack(ch, item, entry.n) : '');
    }
    // stackables merge with what you already carry
    const toHot = dest === 'hotlist' || (dest === 'auto' && item.hot);
    if (toHot) {
      const same = ch.hotlist.findIndex((h) => h && sameName(h.n, n));
      if (same >= 0) { ch.hotlist[same].qty = (+ch.hotlist[same].qty || 1) + q; return `Added to Hotlist slot ${same === 9 ? 0 : same + 1} (now ×${ch.hotlist[same].qty}).`; }
      const free = ch.hotlist.findIndex((h) => !h);
      if (free >= 0) { ch.hotlist[free] = Object.assign({ n, qty: q, notes, eq: item.id }, extra); return `Put in Hotlist slot ${free === 9 ? 0 : free + 1}.`; }
    }
    const inv = item.stack ? (ch.inv || []).find((x) => sameName(x.n, n)) : null;
    if (inv) { inv.qty = (+inv.qty || 1) + q; return `Added to Inventory (now ×${inv.qty}).`; }
    ch.inv.push(Object.assign({ id: R.uid(), n, qty: q, notes, eq: item.id }, extra));
    return toHot ? 'Hotlist is full, so it went to your Inventory.' : 'Added to Inventory.';
  };
  // Everything a piece of gear does while equipped: Stat, DR, Evade, Move, Skill bonuses, resistances, special effects
  function gearEntry(ch, item, { n, notes, stat, skill }) {
    const entry = { id: R.uid(), n, notes, b: Object.assign({}, item.b || {}), sk: (item.sk || []).map((x) => Object.assign({}, x)), eq: item.id };
    if (item.cat === 'weapon') entry.weaponSkill = item.skill;
    if (item.res) entry.res = item.res.slice();
    if (item.imm) entry.imm = item.imm.slice();
    if (item.fx) entry.fx = Object.assign({}, item.fx);
    const statName = (k) => D.STATS.find((s) => s.k === k).name;
    if (item.statRing && stat) { entry.b[stat] = (+entry.b[stat] || 0) + item.statRing; entry.n = `${n} of +${item.statRing} ${statName(stat)}`; }
    // Percentage Stat bonuses are worked out once, when you get the item, rounded down (Atlas p.27)
    const pct = typeof item.statPct === 'number' && stat ? { [stat]: item.statPct } : typeof item.statPct === 'object' ? item.statPct : null;
    if (pct) {
      Object.entries(pct).forEach(([k, p]) => {
        const v = Math.floor(R.enhanced(ch, k) * p / 100);
        entry.b[k] = (+entry.b[k] || 0) + v;
        entry.notes = `${entry.notes ? entry.notes + ' ' : ''}${p}% of your ${statName(k)} (${R.enhanced(ch, k)}) when you got it: +${v}.`;
      });
      if (typeof item.statPct === 'number') entry.n = `${n}: +${entry.b[stat]} ${statName(stat)}`;
    }
    if (item.fx && item.fx.maxSkill && skill) { entry.sk.push({ n: skill, v: 0, to: item.fx.maxSkill }); entry.n = `${n} (${skill})`; }
    return entry;
  }
  function addWeaponAttack(ch, item, name) {
    if ((ch.attacks || []).some((a) => sameName(a.n, name))) return '';
    const atk = R.attackFromCatalog(item.skill, name);
    if (!atk) return '';
    if (item.ammo) atk.ammo = item.ammo;
    ch.attacks.push(atk);
    const has = R.findSkill(ch, item.skill);
    return has ? `Added to Attacks (uses ${item.skill}).` : `Added to Attacks. You don’t have ${item.skill}, so it rolls untrained.`;
  }

  // ---------- the picker ----------
  HUD.equipmentPicker = function (opts = {}) {
    const ch = cur();
    HUD.state.eqPick = Object.assign({ filter: opts.slot ? 'slot' : (E.forCrawler(ch).length ? 'mine' : 'all'), q: '', slot: opts.slot || null, skill: opts.skill || null }, HUD.state.eqPick && opts.keep ? HUD.state.eqPick : {});
    if (opts.skill) HUD.state.eqPick.filter = 'skill';
    renderPicker();
  };
  function pickerItems() {
    const ch = cur(); const p = HUD.state.eqPick;
    let list = E.LIST;
    if (p.filter === 'mine') list = E.forCrawler(ch);
    else if (p.filter === 'skill') list = E.forSkill(p.skill);
    else if (p.filter === 'slot') list = E.LIST.filter((it) => it.slot === p.slot);
    else if (p.filter !== 'all') list = E.LIST.filter((it) => it.cat === p.filter);
    if (p.q) { const q = p.q.toLowerCase(); list = list.filter((it) => (it.n + ' ' + (it.skills || []).join(' ') + ' ' + (it.rule || '')).toLowerCase().includes(q)); }
    return list;
  }
  function itemCard(ch, it) {
    const have = new Set(ch.skills.map((s) => s.n));
    const sk = (it.skills || []).map((s) => `<span class="${have.has(s) ? 'mine' : ''}">${esc(s)}</span>`).join(', ');
    const atk = it.cat === 'weapon' ? D.find(it.skill).atk : null;
    const where = it.slot ? slotDef(it.slot).label : it.hot ? 'Hotlist' : 'Inventory';
    const bits = [
      atk ? `${atk.dice}${atk.dmg ? ' + ' + HUD.cap(atk.dmg) : ''} ${atk.type} • ${atk.range}${atk.twoHands ? ' • two hands' : ''}` : '',
      it.boom && it.boom.dice ? `${it.boom.dice} ${it.boom.type} • ${it.boom.area}` : '',
      it.b && it.b.dr ? `+${it.b.dr} DR` : '', it.statRing ? `+${it.statRing} to a Stat` : '',
      it.ammo ? `Uses ${it.ammo}` : '',
    ].filter(Boolean).join(' • ');
    return `<div class="eq-card">
      <div class="eq-main"><div class="eq-n">${esc(it.n)}${it.tier ? ` <span class="tier ${it.tier.toLowerCase()}">${esc(it.tier)}</span>` : ''}</div>
        ${bits ? `<div class="eq-stats">${esc(bits)}</div>` : ''}
        ${it.rule ? `<div class="eq-rule">${esc(it.rule)}${it.pg ? ` <span class="muted">(${esc(it.pg)})</span>` : ''}</div>` : it.note ? `<div class="eq-note">${esc(it.note)}</div>` : ''}
        ${sk && it.cat !== 'weapon' ? `<div class="eq-skills">For ${sk}</div>` : ''}</div>
      <button class="btn small" data-act="eq-add" data-id="${it.id}" aria-label="Add ${esc(it.n)}">Add<span class="eq-where">${esc(where)}</span></button>
    </div>`;
  }
  function renderPicker() {
    const ch = cur(); const p = HUD.state.eqPick;
    const items = pickerItems();
    const notice = p.notice; p.notice = '';
    const tabs = [['mine', 'My skills'], ...(p.skill ? [['skill', p.skill]] : []), ...(p.slot ? [['slot', slotDef(p.slot).label]] : []), ...E.CATS.map((c) => [c.k, c.label]), ['all', 'Everything']];
    const groups = E.CATS.map((c) => ({ c, list: items.filter((it) => it.cat === c.k) })).filter((g) => g.list.length);
    M.open({
      title: 'Equipment list',
      wide: true,
      body: `${notice ? `<div class="ai-note" role="status" style="margin-bottom:10px"><b>Added</b><div>${esc(notice)}</div></div>` : ''}<div class="chips scroll" role="group" aria-label="Show">${tabs.map(([k, l]) => `<button class="chip ${p.filter === k ? 'buff' : ''}" data-act="eq-filter" data-v="${esc(k)}" aria-pressed="${p.filter === k}">${esc(l)}</button>`).join('')}</div>
        <input class="input" style="margin-top:10px" placeholder="Search equipment" data-act-input="eq-search" value="${esc(p.q)}">
        <div id="eq-list">${listHTML(ch, groups, p)}</div>
        <div class="group-head">Not on the list?</div>
        <button class="btn small" data-act="eq-custom">Add your own item</button>`,
    });
  }
  function listHTML(ch, groups, p) {
    if (!groups.length) return `<div class="empty-state" style="margin-top:12px">${p.filter === 'mine' ? 'Nothing on the list matches your skills yet. Try a category.' : 'No matches.'}</div>`;
    return groups.map((g) => `<div class="group-head">${esc(g.c.label)}</div><div class="eq-list">${g.list.map((it) => itemCard(ch, it)).join('')}</div>`).join('');
  }
  HUD.sheetInputActions['eq-search'] = (el) => {
    const p = HUD.state.eqPick; p.q = el.value;
    const items = pickerItems();
    const groups = E.CATS.map((c) => ({ c, list: items.filter((it) => it.cat === c.k) })).filter((g) => g.list.length);
    const box = HUD.$('#eq-list'); if (box) box.innerHTML = listHTML(cur(), groups, p);
  };

  // Confirm step: quantity, where it goes, which Stat (rings), which Spell (scrolls)
  function confirmAdd(it) {
    const opts = [];
    if (it.slot) opts.push(['equip', `Wear / hold (${slotDef(it.slot).label})`]);
    if (it.hot || it.cat === 'potion' || it.cat === 'explosive' || it.cat === 'ammo' || it.cat === 'weapon' || it.scroll) opts.push(['hotlist', 'Hotlist']);
    opts.push(['inv', 'Inventory']);
    const stackable = it.stack || it.cat === 'ammo' || it.cat === 'potion' || it.cat === 'explosive';
    const stats = D.STATS.map((s) => `<option value="${s.k}">${s.name}</option>`).join('');
    const ch = cur();
    const allSkills = D.SKILLS.concat(D.SPELLS).filter((x) => !(x.animalOnly && !ch.isAnimal)).map((x) => x.n).sort();
    M.open({
      title: `Add ${it.n}`,
      body: `${it.rule ? `<p>${esc(it.rule)}${it.pg ? ` <span class="muted">(${esc(it.pg)})</span>` : ''}</p>` : it.note ? `<p class="small">${esc(it.note)}</p>` : ''}
        ${it.cat === 'weapon' ? `<label class="field"><span class="lbl">Call it (optional)</span><input class="input" id="eq-label" value="${esc(it.n)}"></label>` : ''}
        ${it.variants ? `<label class="field"><span class="lbl">Which one?</span><select class="input" id="eq-variant">${it.variants.map((v) => `<option>${esc(v)}</option>`).join('')}</select></label>` : ''}
        ${it.scroll && !it.scroll.spell ? `<label class="field"><span class="lbl">Which Spell is on it?</span><select class="input" id="eq-spell">${D.SPELLS.map((sp) => `<option value="${esc(sp.n)}">${esc(sp.n)}${sp.atk ? ' (attack)' : ''}</option>`).join('')}</select></label>` : ''}
        ${it.scroll ? `<label class="field"><span class="lbl">Scroll Rank (on the scroll)</span><input class="input num" type="number" min="1" max="${D.RANK_CAP}" id="eq-rank" value="1"></label>` : ''}
        ${it.statRing || typeof it.statPct === 'number' ? `<label class="field"><span class="lbl">Which Stat gets ${it.statRing ? '+' + it.statRing : '+' + it.statPct + '%'}?</span><select class="input" id="eq-stat">${stats}</select></label>${it.statPct ? '<p class="hint">Worked out from your current score and rounded down, then fixed (Atlas p.27).</p>' : ''}` : ''}
        ${it.fx && it.fx.maxSkill ? `<label class="field"><span class="lbl">Which Skill does it max out at Rank ${it.fx.maxSkill}?</span><select class="input" id="eq-skill">${allSkills.map((n) => `<option>${esc(n)}</option>`).join('')}</select></label>` : ''}
        ${it.pickSlot ? `<label class="field"><span class="lbl">Which Gear Slot does it fit?</span><select class="input" id="eq-slot">${D.GEAR_SLOTS.filter((g) => it.anySlot || g.k !== 'acc').map((g) => `<option value="${g.k}" ${g.k === it.slot ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}</select></label>` : ''}
        ${stackable ? `<label class="field"><span class="lbl">How many${it.askQty ? ' (what your GM gave you)' : ''}</span><span class="inline"><input class="input num" type="number" min="1" max="999" id="eq-qty" value="${it.askQty ? '' : it.qty || 1}" ${it.askQty ? 'placeholder="?"' : ''}>${it.qtyDice ? `<button class="btn small dice" data-act="eq-qty-roll" data-d="${esc(it.qtyDice)}">Roll ${esc(it.qtyDice)}</button>` : ''}</span></label>` : ''}
        ${it.junk ? '' : `<div class="field"><span class="lbl">Put it in</span><select class="input" id="eq-dest">${opts.map(([k, l], i) => `<option value="${k}" ${i === 0 ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`}
        <p class="hint">Make sure your GM agrees you have it, whether from your starting stuff or loot.</p>`,
      foot: `<button class="btn" data-act="eq-back">Back</button><button class="btn primary" data-act="eq-confirm" data-id="${it.id}">Add</button>`,
    });
  }
  /* Open the confirm step for an item. ret(item, message) runs after it's added instead of returning to the list. */
  HUD.confirmAdd = (it, ret) => { HUD.state.eqRet = ret || null; confirmAdd(it); };
  const needsConfirm = (it) => !!(it.slot || it.stack || it.scroll || it.variants || it.statRing || it.statPct || it.askQty || it.cat === 'ammo' || it.cat === 'potion' || it.cat === 'explosive' || it.cat === 'pet');
  HUD.needsConfirm = needsConfirm;

  Object.assign(HUD.sheetActions, {
    'eq-open': (el) => HUD.equipmentPicker({ slot: el.dataset.slot || null, skill: el.dataset.skill || null }),
    'eq-filter': (el) => { HUD.state.eqPick.filter = el.dataset.v; renderPicker(); },
    'eq-back': () => { const ret = HUD.state.eqRet; HUD.state.eqRet = null; if (ret) ret(null, ''); else renderPicker(); },
    'eq-add': (el) => { HUD.state.eqRet = null; confirmAdd(E.byId(el.dataset.id)); },
    'eq-qty-roll': (el) => { const d = R.parseDice(el.dataset.d); const v = R.roll(d.n, d.d).total; const q = HUD.$('#eq-qty'); if (q) q.value = v; HUD.toast(`Rolled ${v}.`, { title: el.dataset.d }); },
    'eq-confirm': (el) => {
      const ch = cur(); let it = E.byId(el.dataset.id);
      const dest = (HUD.$('#eq-dest') || {}).value || 'auto';
      const qEl = HUD.$('#eq-qty');
      if (it.askQty && qEl && !(+qEl.value > 0)) { qEl.focus(); HUD.toast('Enter how many your GM gave you.', { title: it.n, kind: 'bad' }); return; }
      const slotPick = (HUD.$('#eq-slot') || {}).value;
      if (slotPick) it = Object.assign({}, it, { slot: slotPick });
      const msg = HUD.addEquipment(ch, it, {
        dest: dest === 'equip' ? 'auto' : dest, qty: (HUD.$('#eq-qty') || {}).value, stat: (HUD.$('#eq-stat') || {}).value,
        label: ((HUD.$('#eq-label') || {}).value || '').trim() || null,
        spell: (HUD.$('#eq-spell') || {}).value, rank: (HUD.$('#eq-rank') || {}).value,
        variant: (HUD.$('#eq-variant') || {}).value, skill: (HUD.$('#eq-skill') || {}).value,
      });
      R.log(ch, `Got ${it.n}.`);
      const more = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
      HUD.Store.save(ch); HUD.render();
      const full = `${it.n}: ${msg}${more.length ? ` Also added ${more.join(', ')} for your weapon skill.` : ''}`;
      const ret = HUD.state.eqRet; HUD.state.eqRet = null;
      if (ret) { ret(it, full); return; }
      HUD.state.eqPick.notice = full;
      renderPicker();
    },
    'eq-custom': () => { const p = HUD.state.eqPick; M.close(); HUD.itemModal(p.slot || 'inv', null); },

    // using carried items
    'fx-info': (el) => HUD.effectModal(el.dataset.id),
    'fx-end': (el) => { const ch = cur(); const e = R.endEffect(ch, el.dataset.id); M.close(); if (e) HUD.sheet.commit(ch, `Ended ${e.n}.`); },
    'use-item': (el) => {
      const ch = cur(); const where = el.dataset.where; const key = el.dataset.key;
      const entry = where === 'hot' ? ch.hotlist[+key] : findById(ch.inv, key);
      if (entry) HUD.useEntry(ch, entry, where, key);
    },
    'boom-handle': (el) => HUD.rollHandling(E.byId(el.dataset.id)),
    'boom-throw': (el) => HUD.rollThrow(E.byId(el.dataset.id)),
    'boom-drop': (el) => {
      const ch = cur(); const it = E.byId(el.dataset.id);
      HUD.takeOne(ch, it.n); HUD.Store.save(ch); HUD.render(); M.close();
      HUD.toast(`${esc(it.boom.area)}. Attacks into or out of it have Disadvantage.`, { title: it.n });
    },
    'skill-potion': (el) => {
      const ch = cur(); const v = (HUD.$('#sp-skill') || {}).value || '';
      let sk = findById(ch.skills, v);
      if (!sk && v.startsWith('new:')) { sk = R.skillFromCatalog(v.slice(4), 0, undefined, 'Potion'); ch.skills.push(sk); }
      const it = E.byId(el.dataset.eq);
      if (!sk) return;
      const cap = R.rankCap(ch, sk.n);
      sk.rank = el.dataset.max ? cap : Math.min(cap, (+sk.rank || 0) + +el.dataset.n);
      HUD.takeOne(ch, it.n);
      const more = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
      M.close(); HUD.sheet.commit(ch, `${it.n}: ${sk.n} to Rank ${sk.rank}.`);
      HUD.toast(`${esc(sk.n)} is now Rank ${sk.rank}.${more.length ? ` Added ${esc(more.join(', '))}.` : ''}`, { title: 'Permanent upgrade', kind: 'achv' });
    },
  });

  // How a timed effect reads on the sheet and in the log
  function effectText(e, minutes) {
    const parts = [];
    if (e.doubleDR) parts.push('DR doubled');
    if (e.stat) parts.push(`${e.v >= 0 ? '+' : ''}${e.v} to ${e.stat === 'all' ? 'all Stats' : statLabel(e.stat)}`);
    if (e.evade) parts.push(`+${e.evade} Evade`);
    if (e.dr) parts.push(`+${e.dr} DR`);
    const when = e.until === 'minutes' ? `for ${minutes} minutes` : e.until === 'rounds' ? `for ${e.left} rounds` : e.until === 'hours' ? `for ${e.left} hours` : e.until === 'block' ? 'until the 2-hour block ends' : 'until combat ends';
    return `${parts.join(', ')} ${when}`;
  }
  const statLabel = (k) => ((D.STATS || []).find((s) => s.k === k) || {}).name || k;
  // How long a timed effect has left, for its chip
  HUD.effectLeft = (e, now) => {
    now = now || Date.now();
    if (e.until === 'minutes' && e.expiresAt) return ` · ${Math.max(1, Math.ceil((e.expiresAt - now) / 60000))} min`;
    if (e.until === 'rounds') return ` · ${e.left} round${e.left === 1 ? '' : 's'}`;
    if (e.until === 'hours') return ` · ${e.left} hours`;
    if (e.until === 'block') return ' · until block ends';
    if (e.until === 'saferoom') return ' · until a saferoom';
    if (e.until === 'floor') return ' · until a new Floor';
    if (e.until === 'manual') return e.durText ? ` · ${e.durText}` : '';
    return ' · until combat ends';
  };
  /* Your own consumables: tick "Used up when you use it" and give it an effect the sheet can apply (heal, Mana,
   * end a Debuff, a potion). Book items don't need this: they use the book's effect. Stored as entry.use. */
  HUD.isBookItem = (entry) => !!(entry && (entry.eq ? E.byId(entry.eq) : E.LIST.find((x) => sameName(x.n, entry.n))));
  HUD.consumeFields = function (entry) {
    if (entry && HUD.isBookItem(entry)) return '';
    const u = entry && entry.use && typeof entry.use === 'object' ? entry.use : null;
    const cure = u && (u.cure || [])[0];
    return `<div class="group-head">When you use it</div>
      <label class="toggle"><input type="checkbox" id="cu-on" ${u ? 'checked' : ''}><span><b>Used up when you use it</b><small>Gives it a Use button; each use counts one down</small></span></label>
      <div class="cu-fx">
        <div class="inline" style="gap:10px;flex-wrap:wrap">
          <label class="field" style="margin:0"><span class="lbl">Heals HB slots</span><input class="input num" type="number" min="0" max="10" id="cu-heal" value="${(u && u.heal) || 0}" style="width:90px"></label>
          <label class="field" style="margin:0"><span class="lbl">+ Mana</span><input class="input num" type="number" min="0" id="cu-mana" value="${(u && u.mana) || 0}" style="width:90px"></label>
          <label class="field" style="margin:0;flex:1 1 180px"><span class="lbl">Ends a Debuff</span><select class="input" id="cu-cure"><option value="">None</option>${(D.DEBUFFS || []).filter((d) => d.n !== 'Dying').map((d) => `<option ${cure === d.n ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></label>
        </div>
        <label class="toggle"><input type="checkbox" id="cu-full" ${u && u.manaFull ? 'checked' : ''}><span><b>Fills Mana</b></span></label>
        <label class="toggle"><input type="checkbox" id="cu-pot" ${u && u.potion ? 'checked' : ''}><span><b>It’s a potion</b><small>One every other round in combat, or Potion Sickness (RfS p.48)</small></span></label>
        <p class="hint" style="margin:0">Leave the effects empty for something with no automatic effect: Use just counts one down and logs it.</p>
      </div>`;
  };
  HUD.readConsume = function () {
    const on = HUD.$('#cu-on'); if (!on) return undefined;
    if (!on.checked) return null;
    const raw = { heal: +(HUD.$('#cu-heal') || {}).value || 0, mana: +(HUD.$('#cu-mana') || {}).value || 0, manaFull: !!(HUD.$('#cu-full') || {}).checked, potion: !!(HUD.$('#cu-pot') || {}).checked };
    const c = (HUD.$('#cu-cure') || {}).value; if (c) raw.cure = [c];
    const clean = root.LootKit ? root.LootKit.cleanU(raw) : raw;
    return Object.assign({ consume: true }, clean || {});
  };

  HUD.effectModal = function (id) {
    const ch = cur(); const e = (ch.effects || []).find((x) => x.id === id); if (!e) { M.close(); return; }
    const mech = [];
    if (e.doubleDR) mech.push('DR doubled'); if (e.dr) mech.push(`+${e.dr} DR`); if (e.evade) mech.push(`+${e.evade} Evade`);
    if (e.stat) mech.push(`${e.v >= 0 ? '+' : ''}${e.v} to ${e.stat === 'all' ? 'all Stats' : statLabel(e.stat)}`);
    M.open({ title: e.n, body: `${e.from ? `<p class="small muted" style="margin:0">From ${esc(e.from)}</p>` : ''}${e.note ? `<p>${esc(e.note)}</p>` : ''}
      ${mech.length ? `<p><b>On your sheet:</b> ${esc(mech.join(', '))}.</p>` : e.note ? '<p class="small muted">A reminder of what’s running: you and your GM apply what it does.</p>' : ''}
      <p class="small">Time left: <b>${esc(HUD.effectLeft(e).replace(/^ · /, '') || 'until you end it')}</b>${e.durText ? ` (the Spell lasts ${esc(e.durText)})` : ''}.</p>`,
      foot: `<button class="btn" data-act="fx-end" data-id="${esc(e.id)}">End it now</button><button class="btn primary" data-act="modal-close">Done</button>` });
  };

  /* Use a Hotlist or Inventory entry. Book items apply their effect; others just count down. */
  HUD.useEntry = function (ch, entry, where, key, useOverride) {
    const it = entry.eq ? E.byId(entry.eq) : (E.LIST.find((x) => sameName(x.n, entry.n)) || null);
    // legacy hotlist entries from character creation
    if (entry.use === 'heal-spell' || sameName(entry.n, 'Heal Spell')) { M.close(); HUD.sheetActions['heal-spell'](); return; }
    if (it && it.boom) { explosiveModal(it); return; }
    if (it && it.use && (it.use.skillRank || it.use.maxSkill)) {
      M.open({
        title: it.n,
        body: `<p>${esc(it.rule)}</p><label class="field"><span class="lbl">Which skill?</span><select class="input" id="sp-skill">${ch.skills.filter((s) => s.rank < R.rankCap(ch, s.n)).map((s) => `<option value="${s.id}">${esc(s.n)} (Rank ${s.rank})</option>`).join('')}
          <optgroup label="A skill you don’t have yet">${D.SKILLS.filter((x) => !(x.animalOnly && !ch.isAnimal) && !R.findSkill(ch, x.n)).map((x) => `<option value="new:${esc(x.n)}">${esc(x.n)} (Rank 0)</option>`).join('')}</optgroup></select></label>
          <p class="hint">Passive skills can’t be learned by trying them, so potions, scrolls, and gear are how you get them (C&amp;C p.20).</p>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="skill-potion" data-n="${it.use.skillRank || 0}" ${it.use.maxSkill ? 'data-max="1"' : ''} data-eq="${it.id}">Drink it</button>`,
      });
      return;
    }
    if (it && it.learnSpell) { learnSpellModal(it, entry, where, key); return; }
    if (!useOverride && HUD.useSpecial && HUD.useSpecial(ch, it, entry, where, key)) return;
    // A custom consumable from the GM carries its own effect (loot kit "u"); a book item uses the book's.
    const own = entry.use && typeof entry.use === 'object' ? entry.use : null;
    const u = useOverride || own || (it && it.use) || (entry.use === 'heal-potion' ? { heal: 5 } : entry.use === 'mana-potion' ? { manaFull: true } : null);
    const instant = (x) => !!(x && (x.heal || x.mana || x.manaFull || x.manaRefill || (x.cure || []).length || x.cureOne || x.cureAllInjuries));
    // Timed effects (RfS Buffs): they stay on the sheet until their time runs out
    if (u && u.timed && !instant(u)) {
      const t = u.timed; const minutes = +t.minutes || 0;
      R.addEffect(ch, { n: it && !own ? it.n : entry.n, src: 'item', doubleDR: !!t.doubleDR, stat: t.stat, v: t.v != null ? +t.v : undefined, evade: t.evade || 0, dr: t.dr || 0,
        until: minutes ? 'minutes' : (t.until || 'combat'), left: t.left, expiresAt: minutes ? Date.now() + minutes * 60000 : undefined });
      HUD.useUp(ch, entry, where, key);
      M.close();
      const what = effectText(ch.effects[ch.effects.length - 1], minutes);
      HUD.sheet.commit(ch, `Used ${entry.n}: ${what}.`);
      HUD.toast(`${esc(what[0].toUpperCase() + what.slice(1))}.`, { title: entry.n, ms: 6000 });
      return;
    }
    if (!u) { HUD.toast(`${esc(entry.n)} has no automatic effect. Tell your GM how you use it.`, { title: entry.n }); return; }
    const done = [];
    // RfS p.48: in combat, no more than one potion every other round, or Potion Sickness (Poisoned for 15 seconds)
    const cb = ch.combat;
    const isPotion = own ? !!own.potion : !!(it && it.cat === 'potion' && /potion/i.test(it.n));
    if (isPotion && cb && cb.on) {
      if (cb.potionRound != null && cb.round - cb.potionRound < 2) {
        if (!confirm(`You drank a potion ${cb.potionRound === cb.round ? 'this round' : 'last round'}. Another one now causes Potion Sickness: Poisoned for 15 seconds. Drink it anyway?`)) return;
        R.addDebuff(ch, 'Poisoned', 'Potion Sickness (15 seconds)');
        const d = (ch.debuffs || []).find((x) => x.n === 'Poisoned'); if (d) d.endsRound = cb.round + 1;
        done.push('Potion Sickness: Poisoned');
      }
      cb.potionRound = cb.round;
    }
    if (u.manaRefill) {
      if (cb && cb.on) { ch.manaRefill = { per: u.manaRefill.per, left: u.manaRefill.rounds }; done.push(`+${u.manaRefill.per} Mana at the end of each round for ${u.manaRefill.rounds} rounds`); }
      else { const before = R.mana(ch); R.gainMana(ch, u.manaRefill.per * u.manaRefill.rounds); done.push(`+${R.mana(ch) - before} Mana over the next ${u.manaRefill.rounds * 10} seconds`); }
    }
    if (u.heal) { const r = R.healSlots(ch, u.heal); done.push(r.blocked ? 'The Taint blocked the healing' : `healed ${r.healed} slot${r.healed === 1 ? '' : 's'}`); }
    if (u.manaFull) { ch.mana = R.maxMana(ch); done.push('Mana full'); }
    if (u.mana) { R.gainMana(ch, u.mana); done.push(`+${u.mana} Mana`); }
    (u.cure || []).forEach((n) => { if (R.hasDebuff(ch, n)) { R.removeDebuff(ch, n); done.push(`${n} ended`); } });
    if (u.cureOne) { const inj = ['Long-Term Major Injury', 'Major Injury', 'Long-Term Minor Injury', 'Minor Injury'].find((n) => R.hasDebuff(ch, n)); if (inj) { R.removeDebuff(ch, inj); done.push(`${inj} mended`); } }
    if (u.cureAllInjuries) ['Long-Term Major Injury', 'Major Injury', 'Long-Term Minor Injury', 'Minor Injury'].forEach((n) => { if (R.hasDebuff(ch, n)) { R.removeDebuff(ch, n); done.push(`${n} mended`); } });
    // A consumable that also grants a timed Buff
    if (u.timed) {
      const t = u.timed; const minutes = +t.minutes || 0;
      R.addEffect(ch, { n: entry.n, src: 'item', doubleDR: !!t.doubleDR, stat: t.stat, v: t.v != null ? +t.v : undefined, evade: t.evade || 0, dr: t.dr || 0,
        until: minutes ? 'minutes' : (t.until || 'combat'), left: t.left, expiresAt: minutes ? Date.now() + minutes * 60000 : undefined });
      done.push(effectText(ch.effects[ch.effects.length - 1], minutes));
    }
    // count it down
    if (where === 'hot') { const h = ch.hotlist[+key]; h.qty = (+h.qty || 1) - 1; if (h.qty <= 0) ch.hotlist[+key] = null; }
    else { entry.qty = (+entry.qty || 1) - 1; if (entry.qty <= 0) ch.inv = ch.inv.filter((x) => x !== entry); }
    M.close();
    const msg = done.length ? done.join(', ') + '.' : `Used one${own && !instant(own) && !own.timed ? '. It has no automatic effect, so tell your GM what happens' : ''}.`;
    HUD.sheet.commit(ch, `Used ${entry.n}: ${msg}`);
    HUD.toast(`${esc(msg[0].toUpperCase() + msg.slice(1))}${isPotion && !(cb && cb.on) ? ' In combat, only one potion every other round.' : ''}`, { title: entry.n });
  };

  // Spellbooks and Magic Tomes teach one Spell (RfS p.49, Atlas p.23)
  function learnSpellModal(it, entry, where, key) {
    const ch = cur();
    const known = new Set((ch.skills || []).map((x) => x.n));
    const spells = D.SPELLS.filter((sp) => !known.has(sp.n));
    HUD.state.learn = { eq: it.id, where, key, id: entry.id };
    // The GM set the Spell and Rank when they gave it: just read it
    if (entry.learn && entry.learn.spell) {
      const L = entry.learn; const def = D.find(L.spell);
      const has = known.has(L.spell);
      M.open({
        title: `Read ${entry.n}`,
        body: `<p>It teaches <b>${esc(L.spell)}</b> at Rank ${+L.rank || 1}, then it’s gone (RfS p.49).</p>${def ? `<p class="small">${esc(def.d || '')}${def.mana != null ? ` <span class="muted">${def.mana} Mana.</span>` : ''}</p>` : ''}
          ${has ? `<p class="small">You already know ${esc(L.spell)}. Reading it raises it to Rank ${+L.rank || 1} if that’s higher.</p>` : ''}
          <input type="hidden" id="ls-spell" value="${esc(L.spell)}"><input type="hidden" id="ls-rank" value="${+L.rank || 1}">`,
        foot: `<button class="btn" data-act="modal-close">Not now</button><button class="btn primary" data-act="ls-go">Learn it</button>`,
      });
      return;
    }
    M.open({
      title: `Read ${it.n}`,
      body: `<p>${esc(it.rule)}</p>
        <label class="field"><span class="lbl">Which Spell does it teach?</span><select class="input" id="ls-spell">${spells.map((sp) => `<option value="${esc(sp.n)}">${esc(sp.n)} (${sp.mana} Mana)</option>`).join('')}</select></label>
        <div class="field"><span class="lbl">At what Rank?</span><div class="inline"><input class="input num" type="number" min="1" max="5" id="ls-rank" value="1">
          ${it.id === 'm-spellbook' ? '<button class="btn small" data-act="ls-roll">Roll 1d6−1</button>' : ''}</div></div>
        <p class="hint">The book or your GM sets the Rank. Spells need to be in your Hotlist to cast in combat.</p>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="ls-go">Learn it</button>`,
    });
  }
  Object.assign(HUD.sheetActions, {
    'ls-roll': () => { const v = Math.max(1, R.rng(6) - 1); const el = HUD.$('#ls-rank'); if (el) el.value = v; HUD.toast(`Rank ${v}`, { title: 'Spellbook roll' }); },
    'ls-go': () => {
      const ch = cur(); const st = HUD.state.learn || {}; const it = E.byId(st.eq);
      const n = (HUD.$('#ls-spell') || {}).value; const rank = Math.max(1, Math.min(D.RANK_CAP, +(HUD.$('#ls-rank') || {}).value || 1));
      const def = D.find(n); if (!def) return;
      const have = R.findSkill(ch, n);
      if (have) have.rank = Math.max(+have.rank || 0, Math.min(rank, def.maxRank || D.RANK_CAP));
      else {
        ch.skills.push(R.skillFromCatalog(n, Math.min(rank, def.maxRank || D.RANK_CAP), undefined, it ? it.n : 'Learned'));
        if (def.atk && !(ch.attacks || []).some((a) => a.skill === n)) { const atk = R.attackFromCatalog(n); if (atk) ch.attacks.push(atk); }
      }
      const own = st.id ? findById(ch.inv, st.id) : null;
      if (st.where === 'hot') { const h = ch.hotlist[+st.key]; if (h) { h.qty = (+h.qty || 1) - 1; if (h.qty <= 0) ch.hotlist[+st.key] = null; } }
      else if (own) { own.qty = (+own.qty || 1) - 1; if (own.qty <= 0) ch.inv = ch.inv.filter((x) => x !== own); }
      else if (it) HUD.takeOne(ch, it.n);
      M.close(); HUD.sheet.commit(ch, `Learned ${n} at Rank ${rank}.`);
      HUD.toast(`${esc(n)}, Rank ${rank}. Put it in your Hotlist to cast it in combat.`, { title: 'New Spell!', kind: 'achv' });
    },
  });

  function explosiveModal(it) {
    const ch = cur(); const b = it.boom;
    const carried = HUD.countCarried(ch, it.n);
    M.open({
      title: it.n,
      body: `<p><b>${b.dice ? `${esc(b.dice)} ${esc(b.type)}, ` : ''}${esc(b.area)}.</b> ${esc(it.rule)} <span class="muted">(${esc(it.pg)})</span></p>
        <p class="small">You carry ${carried}.</p>
        <div class="stack">
          ${b.handle ? `<button class="btn block" data-act="boom-handle" data-id="${it.id}">1. Handling check (${esc(b.handle)}${R.findSkill(ch, b.handle) ? '' : ', untrained'})</button>` : ''}
          ${b.smoke ? `<button class="btn block" data-act="boom-drop" data-id="${it.id}">Drop it at your feet</button>` : ''}
          <button class="btn block attack" data-act="boom-throw" data-id="${it.id}">${b.handle ? '2. ' : ''}Throw it (Throwing${R.findSkill(ch, 'Throwing') ? '' : ', untrained'})</button>
        </div>
        <p class="hint">Throwing range: Strength × 10 ft (${R.enhanced(ch, 'str') * 10} ft). A miss lands as many feet away as you missed by, in a d8 direction.</p>`,
      foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
    });
  }

  // Skill-linked gear chips for a skill row
  HUD.gearChipsFor = function (skillName) {
    const list = E.forSkill(skillName).slice(0, 6);
    if (!list.length) return '';
    return `<div><span class="lbl">Gear for this skill</span><div class="chips" style="margin-top:6px">${list.map((it) => `<button class="chip" data-act="eq-add" data-id="${it.id}">${esc(it.n)}</button>`).join('')}<button class="chip" data-act="eq-open" data-skill="${esc(skillName)}">More…</button></div></div>`;
  };
  void sign;
})(window);
