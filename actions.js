/* Crawler HUD — what every button on the sheet does: rolls, damage, healing, advancement, gear, menus. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const S = HUD.sheet;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg, o) => S.commit(ch, msg, o);
  const findById = (arr, id) => (arr || []).find((x) => x && x.id === id);
  const sameN = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

  // ---------- small modals ----------
  function numberPrompt({ title, label, value = '', hint = '', act, extra = '', min = 0 }) {
    M.open({
      title,
      body: `<label class="field"><span class="lbl">${label}</span><input id="np-in" class="input num" type="number" inputmode="numeric" min="${min}" value="${esc(value)}" autofocus></label>${hint ? `<p class="hint">${hint}</p>` : ''}${extra}`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="${act}">Apply</button>`,
    });
  }

  function damagePreview() {
    const ch = cur();
    const v = +(HUD.$('#dmg-in') || {}).value || 0;
    const o = {
      ignoreDR: (HUD.$('#dmg-ap') || {}).checked, resist: (HUD.$('#dmg-res') || {}).checked,
      vulnerable: (HUD.$('#dmg-vul') || {}).checked, immune: (HUD.$('#dmg-imm') || {}).checked,
      type: (HUD.$('#dmg-type') || {}).value || '', area: (HUD.$('#dmg-area') || {}).checked,
    };
    const raw0 = v;
    let raw = raw0;
    if ((HUD.$('#dmg-f') || {}).checked) raw += (+ch.floor || 1);
    if ((HUD.$('#dmg-x2') || {}).checked) raw *= 2;
    const evaded = (HUD.$('#dmg-ev') || {}).checked;
    if (evaded) raw = Math.floor(raw / 2); // RfS p.35: Evading an Area attack halves it, rounded down
    const r = R.resolveDamage(ch, raw, o);
    if (raw !== raw0) r.steps.unshift(`${raw0} \u2192 ${raw} ${evaded ? 'after your Evade' : 'from your failed Evade'}`);
    const out = HUD.$('#dmg-prev');
    const left = R.slotsLeft(ch); const sv = r.slotValue;
    const full = Math.floor(r.dmg / sv);
    const dyingNow = left === 0;
    if (out) {
      out.innerHTML = !v ? `<div class="hpbar mini" style="--hpc:${S.hpColor(left * 10)}">${S.hpSegs(ch, { static: true })}</div><p class="dmg-math">Enter the damage your GM announced. Your DR is <b>${R.drTotal(ch)}</b>, and you lose 1 slot for every <b>${sv}</b> damage that gets through.</p>`
        : `<div class="hpbar mini" style="--hpc:${S.hpColor(left * 10)}">${S.hpSegs(ch, { static: true, lose: r.slots })}</div>
          <p class="dmg-math">${r.steps.map(esc).join(' → ')}</p>
          <p class="dmg-res">${dyingNow ? (r.dmg >= sv ? '<b>You’re Dying:</b> this takes 1 round off your countdown.' : 'Less than a slot gets through, so nothing happens.')
            : r.slots ? `<b>${r.dmg}</b> ÷ ${sv} per slot = <b>lose ${r.slots} slot${r.slots === 1 ? '' : 's'}</b>${full > r.slots ? ' (all you have left)' : r.wasted ? `; the extra ${r.wasted} is ignored` : ''}. Health ${left} → <b>${left - r.slots}/10</b>.${r.dying ? ' <b>You’ll be Dying.</b>' : ''}`
            : `<b>${r.dmg}</b> is less than one ${sv}-point slot, so <b>no slots lost</b>.`}</p>`;
    }
    return { v: raw, o };
  }

  const A = HUD.sheetActions = {
    'go-home': () => { M.close(); HUD.go('home'); },
    'tab': (el) => { HUD.state.tab = el.dataset.tab; HUD.render(true); },
    'portrait': () => {
      const ch = cur();
      HUD.portraitPicker(ch.portrait, ch.isAnimal, (p) => { ch.portrait = p; ch.racePortraitWait = null; commit(ch); }, ch.raceId);
    },

    // Health Bar
    'hb-slot': (el) => {
      const ch = cur(); const i = +el.dataset.i;
      const lost = 10 - R.slotsLeft(ch);
      const isLost = i >= 10 - lost;
      ch.hbLost = isLost ? 10 - i - 1 : 10 - i;
      if (R.slotsLeft(ch) === 0 && !R.hasDebuff(ch, 'Dying')) R.addDebuff(ch, 'Dying');
      if (R.slotsLeft(ch) > 0) R.removeDebuff(ch, 'Dying');
      commit(ch);
    },
    'dying-tick': () => {
      const ch = cur(); const d = ch.debuffs.find((x) => x.n === 'Dying');
      if (!d) return;
      d.rounds = Math.max(0, (d.rounds || 1) - 1);
      commit(ch, d.rounds === 0 ? 'Died.' : '');
      if (d.rounds === 0) HUD.toast('Your crawler has died. Talk to your GM.', { title: 'Crawler down', kind: 'bad', ms: 8000 });
    },
    'dmg': () => {
      const ch = cur();
      const pre = HUD.state.dmgPreset || {};
      HUD.state.dmgPreset = null;
      M.open({
        title: 'Take damage',
        body: `<label class="big-num"><span class="lbl">Damage from the hit</span><input id="dmg-in" class="input" type="number" inputmode="numeric" min="0" placeholder="0" data-act-input="dmg-preview" autofocus></label>
          <div class="dmg-prev" id="dmg-prev"></div>
          <div class="toggles two">
            <label class="toggle"><input type="checkbox" id="dmg-ap" data-act-input="dmg-preview"><span><b>Ignores DR</b><small>Armor-Piercing or debuff damage</small></span></label>
            <label class="toggle"><input type="checkbox" id="dmg-res" data-act-input="dmg-preview"><span><b>Resistant</b><small>Take half</small></span></label>
            <label class="toggle"><input type="checkbox" id="dmg-vul" data-act-input="dmg-preview"><span><b>Vulnerable</b><small>Take double</small></span></label>
            <label class="toggle"><input type="checkbox" id="dmg-imm" data-act-input="dmg-preview"><span><b>Immune</b><small>Take none</small></span></label>
            ${pre.plusF || pre.double ? `<label class="toggle warnish"><input type="checkbox" id="dmg-f" data-act-input="dmg-preview" ${pre.plusF ? 'checked' : ''}><span><b>Major Fail Evade</b><small>+${ch.floor} bonus damage</small></span></label>
            <label class="toggle warnish"><input type="checkbox" id="dmg-x2" data-act-input="dmg-preview" ${pre.double ? 'checked' : ''}><span><b>Critical Fail Evade</b><small>Double damage</small></span></label>` : ''}
            ${pre.injury ? `<label class="toggle warnish"><input type="checkbox" id="dmg-inj" checked><span><b>${pre.injury}</b><small>Lands after combat</small></span></label>` : ''}
          </div>
          <div class="field-row" style="margin-top:12px"><label class="field" style="margin:0"><span class="lbl">Damage type (if your GM said)</span><select class="input" id="dmg-type" data-act-input="dmg-preview"><option value="">Not sure / other</option>${D.DAMAGE_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></label>
            <label class="toggle"><input type="checkbox" id="dmg-area" data-act-input="dmg-preview"><span><b>Area damage</b><small>Blast, burst, or splash</small></span></label>
            <label class="toggle"><input type="checkbox" id="dmg-ev" data-act-input="dmg-preview"><span><b>I Evaded it (Area only)</b><small>A successful Evade halves Area damage</small></span></label></div>
          ${(() => { const g = R.defenses(ch); const l = [...g.imm].map(([t, f]) => `immune to ${t} (${f})`).concat([...g.res].map(([t, f]) => `resistant to ${t === 'Area' ? 'Area damage' : t} (${f})`)).concat([...g.vul].map(([t, f]) => `vulnerable to ${t} (${f})`)); return l.length ? `<p class="hint" style="margin:6px 0 0">You are ${esc(l.join(', '))}. Pick the type and the app applies it.</p>` : ''; })()}`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn attack" data-act="dmg-apply">Take the damage</button>`,
      });
      damagePreview();
    },
    'hp-help': () => {
      const ch = cur(); const sv = R.slotValue(ch); const dr = R.drTotal(ch); const left = R.slotsLeft(ch);
      const hit = sv * 4 + dr + Math.min(2, sv - 1);
      const thru = hit - dr; const lost = Math.floor(thru / sv);
      M.open({
        title: 'How Health works',
        body: `<div class="hpbar mini" style="--hpc:${S.hpColor(left * 10)}">${S.hpSegs(ch, { static: true })}</div>
          <ol class="how">
            <li><b>Ten slots.</b> Your Health Bar has 10 slots, 10% each. You have <b>${left}</b> left (${left * 10}%).</li>
            <li><b>Each slot holds your Con Mod: ${sv}.</b> That’s why every slot shows a ${sv}. Your total Health is ${sv} × 10 = ${sv * 10}.</li>
            <li><b>Damage removes whole slots.</b> Take off your DR (${dr}) first, then lose 1 slot for every ${sv} that gets through. Anything left over that’s smaller than a slot is ignored.</li>
            <li><b>Example:</b> a hit for ${hit} → ${hit} − ${dr} DR = ${thru} → ${thru} ÷ ${sv} = <b>${lost} slot${lost === 1 ? '' : 's'}</b>${thru - lost * sv ? `, and the extra ${thru - lost * sv} does nothing` : ''}.</li>
            <li><b>Healing comes back in slots.</b> Heal is +2 slots, a Healing Potion +5, a short rest +5, a long rest fills the bar.</li>
            <li><b>At 0 slots you’re Dying.</b> You have ${Math.max(1, R.mod(ch, 'con'))} rounds (your Con Mod) for someone to heal you.</li>
          </ol>
          <p class="hint">Rules for Survival pp.41–43. Tap any slot on the bar to set your Health by hand.</p>`,
        foot: '<button class="btn primary" data-act="modal-close">Got it</button>',
      });
    },
    'dmg-apply': () => {
      const ch = cur();
      const { v, o } = damagePreview();
      if (!v) { M.close(); return; }
      const r = R.applyDamage(ch, v, o);
      const inj = HUD.$('#dmg-inj');
      if (inj && inj.checked) {
        const injN = /Major/.test(inj.closest('label').textContent) ? 'Major Injury' : 'Minor Injury';
        if (ch.combat && ch.combat.on) { ch.pendingInj = (ch.pendingInj || []).concat(injN); } else R.addDebuff(ch, injN, 'From a failed Evade');
      }
      M.close();
      commit(ch, `Took ${v} damage, lost ${r.slots} HB slot${r.slots === 1 ? '' : 's'}.`);
      if (r.cleared && r.cleared.length) HUD.toast('Losing a slot snapped you out of it: Terrified ended.', { title: 'Terrified' });
      if (r.nowDying) HUD.toast(`You’re at 0% and Dying. ${R.mod(ch, 'con')} rounds to get healed.`, { title: 'Dying', kind: 'bad', ms: 7000 });
      else if (r.dyingTick != null) HUD.toast(`Dying countdown: ${r.dyingTick} left.`, { title: 'Still dying', kind: 'bad' });
      else HUD.toast(r.slots ? `Lost ${r.slots} slot${r.slots === 1 ? '' : 's'}. ${R.slotsLeft(ch)}/10 slots left (${R.hbPercent(ch)}%).` : `Less than one ${r.slotValue}-point slot got through. No slots lost.`, { title: 'Damage' });
    },
    'heal': () => {
      const ch = cur();
      M.open({
        title: 'Heal',
        body: (() => {
          const E = root.Equipment;
          const carried = [];
          (ch.hotlist || []).forEach((h, i) => { const e = h && (h.eq ? E.byId(h.eq) : E.LIST.find((x) => x.n === h.n)); if (e && e.use && e.use.heal) carried.push({ e, n: h.qty || 1, where: 'hot', key: i }); });
          (ch.inv || []).forEach((it) => { const e = it.eq ? E.byId(it.eq) : null; if (e && e.use && e.use.heal) carried.push({ e, n: it.qty || 1, where: 'inv', key: it.id }); });
          const row = (act, extra, t, sub, val, dis) => `<button class="opt-row" data-act="${act}" ${extra} ${dis ? 'disabled' : ''}><span><b>${t}</b><small>${sub}</small></span><em>${val}</em></button>`;
          return `<div class="opt-list">
            ${row('heal-spell', '', 'Cast Heal', `Interrupt \u2022 2 Mana \u2022 you have ${R.mana(ch)}`, '+2 slots', R.mana(ch) < 2 || !R.findSkill(ch, 'Heal'))}
            ${carried.map((c) => row('use-item', `data-where="${c.where}" data-key="${c.key}"`, `${esc(c.e.n)} <span class="qty">\u00d7${c.n}</span>`, c.where === 'hot' ? 'From your Hotlist \u2022 drink as an Interrupt' : 'From your Inventory', `+${c.e.use.heal} slots`)).join('')}
          </div>
          ${carried.length ? '' : '<p class="hint" style="margin-top:10px">No healing potions carried. Loot adds them to your Hotlist.</p>'}
          <div class="group-head">Other healing</div>
          <div class="inline"><div class="step"><button data-act="heal-step" data-d="-1" aria-label="Fewer slots">\u2212</button><input id="heal-in" type="number" min="1" max="10" value="1" aria-label="Slots to heal"><button data-act="heal-step" data-d="1" aria-label="More slots">+</button></div><button class="btn heal" data-act="heal-n">Heal slots</button></div>
          <p class="hint" style="margin-top:10px">First Aid, an ally’s spell, or anything else your GM allows. Healing always works in whole slots (RfS p.41).${R.hasDebuff(ch, 'The Taint') ? ' <b>The Taint blocks all healing right now.</b>' : ''}</p>`;
        })(),
      });
    },
    'heal-step': (el) => { const i = HUD.$('#heal-in'); if (i) i.value = Math.max(1, Math.min(10, (+i.value || 1) + +el.dataset.d)); },
    'heal-spell': () => {
      const ch = cur();
      if (R.hasDebuff(ch, 'Muted')) { HUD.toast('You’re Muted. No spells.', { title: 'Can’t cast', kind: 'bad' }); return; }
      if (!R.spendMana(ch, 2)) { HUD.toast('Heal costs 2 Mana.', { title: 'Not enough Mana', kind: 'bad' }); return; }
      const r = R.healSlots(ch, 2);
      M.close(); commit(ch, 'Cast Heal.');
      HUD.toast(r.blocked ? 'The Taint blocked it. Mana spent anyway.' : `Healed ${r.healed} slot${r.healed === 1 ? '' : 's'}. Health at ${R.hbPercent(ch)}%.`, { title: 'Heal' });
    },
    'heal-n': (el) => {
      const ch = cur();
      const n = el.dataset.n ? +el.dataset.n : +(HUD.$('#heal-in') || {}).value || 0;
      const r = R.healSlots(ch, n);
      M.close(); commit(ch, `Healed ${r.healed} slots.`);
      HUD.toast(r.blocked ? 'The Taint blocks healing.' : `Healed ${r.healed}. Health at ${R.hbPercent(ch)}%.`, { title: 'Heal', kind: r.blocked ? 'bad' : '' });
    },
    'rest': () => {
      M.open({
        title: 'Rest',
        body: `<div class="stack">${Object.entries(R.REST).map(([k, r]) => `<button class="btn block" data-act="rest-do" data-k="${k}" style="justify-content:space-between"><span>${esc(r.label)}</span><span class="small" style="text-transform:none;font-weight:500">${
          r.full ? 'Full HB & Mana' : `+${r.hb} slot${r.hb > 1 ? 's' : ''}, ${r.manaHalf ? 'half Mana' : '+' + r.mana + ' Mana'}`}${r.clears.length ? ' • clears injuries' : ''}</span></button>`).join('')}
          <p class="hint">Rest in a saferoom (RfS p.43). A long rest also removes Fatigued.</p></div>`,
      });
    },
    'rest-do': (el) => {
      const ch = cur(); const r = R.rest(ch, el.dataset.k);
      M.close(); commit(ch, R.REST[el.dataset.k].label + '.');
      HUD.toast(`Health ${R.hbPercent(ch)}%, Mana ${R.mana(ch)}/${R.maxMana(ch)}.${r.cleared.length ? ' Cleared: ' + r.cleared.join(', ') + '.' : ''}`, { title: 'Rested' });
    },
    'mana': (el) => { const ch = cur(); R.gainMana(ch, +el.dataset.d); commit(ch); },
    'favor': () => {
      const ch = cur();
      M.open({
        title: 'AI Favor',
        body: `<div class="inline" style="justify-content:center"><div class="step"><button data-act="favor-d" data-d="-1" aria-label="Spend AI Favor">−</button><output style="width:64px">${ch.aiFavor}</output><button data-act="favor-d" data-d="1" aria-label="Gain AI Favor">+</button></div></div>
          <p class="small" style="margin-top:12px">Spend 1 to reroll a d20 once per Check (before the GM calls it; never a natural 1), or to take an extra non-Attack Action once per round. Earn more by impressing the System AI.</p>`,
      });
    },
    'favor-d': (el) => { const ch = cur(); ch.aiFavor = Math.max(0, (ch.aiFavor || 0) + +el.dataset.d); commit(ch); A.favor(); },
    'evade': () => HUD.rollEvade(),
    'roll-stat': (el) => HUD.rollStat(el.dataset.k),
    // Defense, basics, stats
    'edit-defense': () => {
      const ch = cur();
      M.open({
        title: 'Defense & movement',
        body: `<p class="small">Armor DR and Evade bonuses from equipped gear are added for you (gear DR ${R.drArmor(ch)}, gear Evade ${sign(R.gearBonus(ch, 'evade'))}${R.dodgeEvade(ch) ? `, Dodge ${sign(R.dodgeEvade(ch))}` : ''}). Use these for spells, potions, and other buffs.</p>
          <div class="stack">
          <label class="inline"><span class="lbl" style="width:140px">DR buffs</span><input class="input num" type="number" data-bind="buffs.dr" data-num="1" data-render="1" value="${ch.buffs.dr || 0}"></label>
          <label class="inline"><span class="lbl" style="width:140px">Evade buffs</span><input class="input num" type="number" data-bind="buffs.evade" data-num="1" data-render="1" value="${ch.buffs.evade || 0}"></label>
          <label class="inline"><span class="lbl" style="width:140px">Base Move (ft)</span><input class="input num" type="number" data-bind="move" data-num="1" data-render="1" value="${ch.move}"></label>
          <label class="inline"><span class="lbl" style="width:140px">Step (ft)</span><input class="input num" type="number" data-bind="step" data-num="1" data-render="1" value="${ch.step}"></label></div>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'stat-spend': (el) => {
      const ch = cur(); const k = el.dataset.k;
      if (!R.spendStatPoint(ch, k)) { HUD.toast('No Stat points to spend.', { title: 'Stat points', kind: 'bad' }); return; }
      const s = D.STATS.find((x) => x.k === k);
      commit(ch, `Spent 1 Stat point on ${s ? s.name : k}: Unenhanced now ${ch.stats[k].un}.`);
    },
    'edit-stat': (el) => {
      const ch = cur(); const k = el.dataset.k; const s = D.STATS.find((x) => x.k === k);
      M.open({
        title: s.name,
        body: `<div class="stack">
          <label class="inline"><span class="lbl" style="width:150px">Unenhanced</span><input class="input num" type="number" min="1" data-bind="stats.${k}.un" data-num="1" data-render="1" value="${ch.stats[k].un}"></label>
          <p class="hint" style="margin:0">Your base: starting score, stat potions, transformations, and Stat Points from leveling (Third Floor on).</p>
          <label class="inline"><span class="lbl" style="width:150px">Other bonuses</span><input class="input num" type="number" data-bind="stats.${k}.adj" data-num="1" data-render="1" value="${ch.stats[k].adj || 0}"></label>
          <p class="hint" style="margin:0">Spells, buffs, and anything not in a gear slot. Gear bonuses (${sign(R.gearBonus(ch, k))}) are added automatically.</p>
          <p class="small">Enhanced ${R.enhanced(ch, k)} → Mod ${sign(R.mod(ch, k))}${k === 'con' ? ` • each HB slot is worth ${R.slotValue(ch)}` : ''}${k === 'int' ? ` • Max Mana ${R.maxMana(ch)}` : ''}</p></div>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'edit-basics': () => {
      const ch = cur();
      const field = (label, path, val, type = 'text', extra = '') => `<label class="field"><span class="lbl">${label}</span><input class="input" type="${type}" data-bind="${path}" ${type === 'number' ? 'data-num="1"' : ''} data-render="1" value="${esc(val)}" ${extra}></label>`;
      M.open({
        title: 'Crawler details',
        body: field('Name', 'name', ch.name) + field('Race', 'race', ch.race, 'text', ch.raceId ? 'readonly' : '')
          + ((ch.floor || 1) >= 3 && !ch.raceId && HUD.raceCard ? `<p class="hint" style="margin:-6px 0 12px"><button class="btn ghost" style="padding:0;min-height:44px" data-act="race-open">Choose from the Race list</button> to have its Stats and Skills added.</p>` : '')
          + (ch.raceId ? '<p class="hint" style="margin:-6px 0 12px">Set by the Race picker (Saferoom tab or Level up).</p>' : '')
          + field('Class (Third Floor)', 'cls', ch.cls, 'text', ch.classId ? 'readonly' : '')
          + ((ch.floor || 1) >= 3 && !ch.classId && HUD.classCard ? `<p class="hint" style="margin:-6px 0 12px"><button class="btn ghost" style="padding:0;min-height:44px" data-act="class-open">Choose from the class list</button> to have its Stats and Skills added.</p>` : '')
          + (ch.classId ? '<p class="hint" style="margin:-6px 0 12px">Set by the class picker (Saferoom tab).</p>' : '')
          + field('Crawler number', 'crawlerNo', ch.crawlerNo, 'text', 'inputmode="numeric"')
          + `<div class="lvf-fields"><div class="lvf-f lvl">${field(`${HUD.icon.trophy} Crawler Level <small>how strong you are</small>`, 'level', ch.level, 'number', `min="1" max="${R.LEVEL_CAP}"`)}</div><div class="lvf-f floor">${field(`${HUD.icon.stairs} Dungeon Floor <small>where you are</small>`, 'floor', ch.floor, 'number', 'min="1"')}</div></div>`
          + '<p class="hint" style="margin:-4px 0 12px">Two different numbers: taking the stairs doesn’t change your Level, and gaining Levels doesn’t move you to another Floor. <button class="btn ghost" style="padding:0;min-height:44px" data-act="lvf-help">Level vs Floor</button></p>'
          + `<label class="field"><span class="lbl">Size</span><select class="input" data-bind="size" data-num="1" data-render="1">${D.SIZES.map((z) => `<option value="${z.v}" ${+ch.size === z.v ? 'selected' : ''}>${z.v} – ${z.name}</option>`).join('')}</select></label>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'ext-buffs': () => {
      const ch = cur();
      M.open({
        title: 'External Buffs',
        body: `<p class="small">Up to three active at once. Pick them at the start of your crawling day; swap during a short rest.</p>${[0, 1, 2].map((i) => `<label class="field"><span class="lbl">${i + 1}.</span><input class="input" data-bind="extBuffs.${i}" data-render="1" value="${esc(ch.extBuffs[i] || '')}" placeholder="e.g. Resistance to Fire"></label>`).join('')}`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },

    // Debuffs
    'debuff-add': () => {
      M.open({
        title: 'Add a debuff',
        body: `<div class="opt-list">${D.DEBUFFS.filter((d) => d.n !== 'Dying').map((d) => `<button class="opt-row tall" data-act="debuff-pick" data-n="${esc(d.n)}">
          <span><b>${esc(d.n)}${d.stack ? ' <span class="tag">Stackable</span>' : ''}</b><small>${esc(d.e)}</small><small class="dur">${esc(d.dur)}</small></span></button>`).join('')}</div>
          <label class="field" style="margin-top:14px"><span class="lbl">Something else</span><div class="inline"><input class="input" id="debuff-custom" placeholder="Custom debuff" style="flex:1"><button class="btn" data-act="debuff-pick">Add</button></div></label>`,
      });
    },
    'debuff-pick': (el) => {
      const ch = cur();
      const n = el.dataset.n || ((HUD.$('#debuff-custom') || {}).value || '').trim();
      if (!n) return;
      // Immunity to a damage type also ignores the Debuffs that damage brings (RfS p.41)
      const dd = R.debuffDef(n);
      if (dd && dd.type && R.defenses(ch).imm.has(dd.type)) { M.close(); HUD.toast(`Your ${R.defenses(ch).imm.get(dd.type)} makes you immune to ${dd.type}, so ${esc(n)} doesn’t take hold.`, { title: 'Immune' }); return; }
      const r = R.addDebuff(ch, n);
      M.close(); commit(ch, `Gained ${r.upgraded || n}.`);
      if (r.upgraded) HUD.toast(`A second one: now ${esc(r.upgraded)}.`, { title: 'Injury worsened', kind: 'bad' });
    },
    'debuff-info': (el) => {
      const ch = cur(); const n = el.dataset.n;
      const d = ch.debuffs.find((x) => x.n === n); const def = R.debuffDef(n) || { e: 'Custom debuff.', dur: '' };
      if (!d) return;
      const fDmg = def.dmg ? def.dmg.replace('F', ch.floor) : '';
      M.open({
        title: n,
        body: `<p>${esc(def.e)}</p><p class="hint">${esc(def.dur)}</p>
          ${def.dmg ? `<p class="small">On Floor ${ch.floor}, that’s <b>${esc(fDmg)}</b>${def.type ? ' ' + esc(def.type) : ''} each round. Debuff damage ignores DR.</p>` : ''}
          ${def.stack ? `<div class="inline"><span class="lbl">Stacks</span><div class="step"><button data-act="debuff-stack" data-n="${esc(n)}" data-d="-1" aria-label="Fewer">−</button><output>${d.count || 1}</output><button data-act="debuff-stack" data-n="${esc(n)}" data-d="1" aria-label="More">+</button></div></div>` : ''}
          ${n === 'Dying' ? `<p><b>${d.rounds}</b> rounds left.</p>` : ''}
          <label class="field" style="margin-top:10px"><span class="lbl">Note</span><input class="input" data-bind="debuffs.${ch.debuffs.indexOf(d)}.note" value="${esc(d.note || '')}"></label>`,
        foot: `${def.dmg ? `<button class="btn dice" data-act="debuff-dmg" data-n="${esc(n)}">Roll its damage</button>` : ''}<button class="btn" data-act="debuff-del" data-n="${esc(n)}">Remove</button><button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'debuff-stack': (el) => {
      const ch = cur(); const d = ch.debuffs.find((x) => x.n === el.dataset.n);
      d.count = Math.max(1, (d.count || 1) + +el.dataset.d); commit(ch); A['debuff-info'](el);
    },
    'debuff-del': (el) => { const ch = cur(); R.removeDebuff(ch, el.dataset.n); M.close(); commit(ch, `${el.dataset.n} ended.`); },
    'debuff-dmg': (el) => {
      const ch = cur(); const def = R.debuffDef(el.dataset.n);
      const m = def.dmg.match(/(\d+)d(\d+)\+F/);
      const d = ch.debuffs.find((x) => x.n === el.dataset.n);
      const stacks = def.stack ? (d.count || 1) : 1;
      let total = 0;
      for (let i = 0; i < stacks; i++) total += R.roll(+m[1], +m[2]).total + (+ch.floor || 1);
      const r = R.applyDamage(ch, total, { ignoreDR: true });
      M.close(); commit(ch, `${el.dataset.n}: took ${total}.`);
      HUD.toast(`${esc(el.dataset.n)} dealt ${total}${stacks > 1 ? ` (${stacks} stacks)` : ''}: ${r.slots} slot${r.slots === 1 ? '' : 's'} lost.`, { title: 'End of round', kind: 'bad' });
    },

    // Skills
    'skill-roll': (el) => {
      const ch = cur(); const s = findById(ch.skills, el.dataset.id);
      if (!s) return;
      const def = D.find(s.n);
      if (s.kind === 'attack' || (def && def.atk)) {
        const atk = (ch.attacks || []).find((a) => a.skill === s.n);
        if (atk) { HUD.rollAttack(atk); return; }
      }
      HUD.rollSkill(s);
    },
    'skill-expand': (el) => { const id = el.dataset.id; S.ui.expanded[id] = !S.ui.expanded[id]; HUD.render(); },
    'skill-tip': (el) => HUD.tipToggle(el),
    'skill-mark': (el) => { const ch = cur(); const s = findById(ch.skills, el.dataset.id); if (!s || !R.canMark(s)) return; s.mark = !s.mark; commit(ch); },
    'skill-rank': (el) => {
      const ch = cur(); const s = findById(ch.skills, el.dataset.id);
      const def = D.find(s.n);
      const max = def && def.maxRank ? def.maxRank : R.rankCap(ch, s.n);
      s.rank = Math.max(0, Math.min(max, (s.rank || 0) + +el.dataset.d));
      commit(ch, `${s.n} set to Rank ${s.rank}.`);
    },
    'skill-grind': (el) => { const ch = cur(); const s = findById(ch.skills, el.dataset.id); s.grind = Math.max(0, (s.grind || 0) + +el.dataset.d); commit(ch); },
    'skill-del': (el) => {
      const ch = cur(); const s = findById(ch.skills, el.dataset.id);
      if (!confirm(`Remove ${s.n} from this sheet?`)) return;
      ch.skills = ch.skills.filter((x) => x !== s);
      commit(ch, `Removed ${s.n}.`);
    },
    'skill-add': () => HUD.skillPicker('add'),
    'untrained': () => HUD.skillPicker('untrained'),
    'tried-roll': (el) => HUD.rollUntrained(el.dataset.n),
    'skill-pick': (el) => {
      const ch = cur(); const n = el.dataset.n; const mode = el.dataset.mode;
      if (mode === 'untrained') { HUD.rollUntrained(n); return; }
      if (R.findSkill(ch, n)) { HUD.toast(`You already have ${esc(n)}.`, { title: 'Already known' }); return; }
      const sk = R.skillFromCatalog(n, 1, undefined, 'Added in play');
      ch.skills.push(sk);
      const atk = R.attackFromCatalog(n);
      if (atk && !(ch.attacks || []).some((a) => a.skill === n)) ch.attacks.push(atk);
      const more = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
      M.close(); commit(ch, `Gained ${n} at Rank 1.`);
      HUD.toast(`${esc(n)} added at Rank 1.${more.length ? ` ${esc(more.join(', '))} is in your Inventory.` : ''}`, { title: 'New skill', kind: 'achv' });
    },
    'skill-custom': () => {
      const ch = cur();
      const n = ((HUD.$('#sk-custom') || {}).value || '').trim();
      const stat = (HUD.$('#sk-custom-stat') || {}).value || null;
      if (!n) return;
      ch.skills.push({ id: R.uid(), n, rank: 1, stat: stat || null, check: stat ? 'Unopposed' : 'Passive', kind: stat ? 'utility' : 'passive', notes: '', mark: false, src: 'Custom', grind: 0 });
      M.close(); commit(ch, `Created custom skill ${n}.`);
    },

    // Advancement
    'block-end': () => HUD.advancement('block'),
    'floor-end': () => HUD.advancement('floor'),
    'adv-run': (el) => {
      const ch = cur(); const when = el.dataset.when;
      const advId = when === 'floor' ? (HUD.$('#adv-race') || {}).value : '';
      const results = R.eligibleForAdvance(ch, when).map((s) => {
        const before = s.rank; const cap = R.rankCap(ch, s.n);
        let r = R.advanceCheck(before, undefined, cap); let roll = r.roll;
        // Human / Hobgoblin: one end-of-floor check with Advantage (Core pp.135, 140)
        if (advId && s.id === advId) { const r2 = R.advanceCheck(before, undefined, cap); roll = `${r.roll} / ${r2.roll} (Advantage)`; if (r2.roll > r.roll) r = r2; }
        if (r.success) s.rank = before + 1;
        s.mark = false;
        return { n: s.n, before, roll, after: s.rank, up: r.success };
      });
      const lines = [];
      R.newScene(ch);
      if (when === 'block') {
        R.tickEffects(ch, 'block');
        if ((HUD.$('#adv-level') || {}).checked) { ch.level += 1; ch.lvlWhy = '2 hours of play'; ch.lvlKind = 'block'; lines.push(`Level up! Now Level ${ch.level}.`); }
        if (R.playReset) { const was = R.playClock(ch); R.playReset(ch); if (was.started) lines.push(`Play clock reset${was.running ? ' and still running' : ''}.`); }
        const pick = (HUD.$('input[name="adv-untrained"]:checked') || {}).value;
        if (pick && !R.findSkill(ch, pick)) {
          ch.skills.push(R.skillFromCatalog(pick, 1, undefined, 'Learned untrained'));
          const atk = R.attackFromCatalog(pick);
          if (atk && !(ch.attacks || []).some((a) => a.skill === pick)) ch.attacks.push(atk);
          lines.push(`Learned ${pick} at Rank 1.`);
          const more = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
          if (more.length) lines.push(`Added ${more.join(', ')} for it.`);
        }
        ch.untrained = [];
      } else if ((HUD.$('#adv-floor') || {}).checked) { ch.floor += 1; ch.clock = HUD.clockFor ? HUD.clockFor(ch.floor) : null; ch.clockStart = ch.clock; if (ch.combat) ch.combat.on = false; lines.push(`Welcome to Floor ${ch.floor}. Your crawler Level stays ${ch.level}.`);
        if (ch.floor === 3) lines.push(`Third Floor: the Levels you gained on Floors 1–2 pay ${(Math.max(1, ch.level) - 1) * 3} Stat points, and it’s time to choose your Race and Class (Core p.128).`); }
      results.filter((x) => x.up).forEach((x) => { if (x.after === 5) lines.push(`${x.n} hit Rank 5: upgrade unlocked.`); });
      R.log(ch, `${when === 'block' ? '2-hour block' : 'End of floor'}: ${results.filter((x) => x.up).map((x) => `${x.n} ${x.after}`).join(', ') || 'no skill gains'}.`);
      HUD.Store.save(ch);
      HUD.render();
      M.open({
        title: when === 'block' ? '2-hour block results' : 'Floor results',
        body: `${lines.length ? `<div class="ai-note"><b>System message</b><div>${lines.map(esc).join('<br>')}</div></div>` : ''}
          <div class="list" style="margin-top:12px">${results.map((x) => `<div class="row"><div><div class="t" style="font-size:17px">${esc(x.n)}</div><div class="meta">Rolled ${x.roll} vs Rank ${x.before}</div></div><span class="roll-tag ${x.up ? 'success' : 'fail'}" style="margin:0">${x.up ? `Rank ${x.after}` : 'No change'}</span></div>`).join('') || '<div class="row empty">No marked skills were eligible.</div>'}</div>`,
        foot: `${HUD.levelPending && HUD.levelPending(ch) ? '<button class="btn" data-act="lvl-hub">Open Level up</button>' : ''}<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'grind': () => HUD.grindModal(),
    'grind-alloc': (el) => {
      const g = HUD.state.grind; const id = el.dataset.id; const d = +el.dataset.d;
      const used = Object.values(g.alloc).reduce((a, b) => a + b, 0);
      const ch = cur(); const s = findById(ch.skills, id);
      const need = Math.max(1, s.rank - (s.grind || 0));
      const nv = Math.max(0, Math.min(need, (g.alloc[id] || 0) + d));
      if (d > 0 && used >= HUD.grindHours()) return;
      g.alloc[id] = nv;
      HUD.grindModal(true);
    },
    'grind-run': () => HUD.grindRun(),

    // Leveling
    'level-up': () => {
      M.open({
        title: 'Level up',
        body: `<p class="small">How did you earn it? (C&amp;C p.43)</p><div class="stack">${D.LEVEL_SOURCES.map((s) => s.k === 'kill'
          ? `<div class="box"><div class="inner"><div class="lbl">Killed a crawler</div><div class="inline" style="margin-top:6px"><label class="lbl" for="kill-lvl">Their Level</label><input id="kill-lvl" class="input num" type="number" min="1"><button class="btn dice" data-act="level-kill">Roll 1d6</button></div></div></div>`
          : `<button class="btn block" data-act="level-add" data-n="${s.levels}" data-why="${esc(s.label)}" style="justify-content:space-between"><span>${esc(s.label)}</span><span>+${s.levels}</span></button>`).join('')}
          <div class="inline"><label class="lbl" for="lvl-custom">Set Level directly</label><input id="lvl-custom" class="input num" type="number" min="1" value="${cur().level}"><button class="btn" data-act="level-set">Set</button></div></div>`,
      });
    },
    'level-add': (el) => {
      const ch = cur(); const n = +el.dataset.n; ch.level += n; ch.lvlWhy = el.dataset.why; ch.lvlKind = R.levelKindOf ? R.levelKindOf(el.dataset.why) : '';
      M.close(); commit(ch, `+${n} Level${n > 1 ? 's' : ''} (${el.dataset.why}). Level ${ch.level}.`);
    },
    'level-kill': () => {
      const ch = cur(); const v = +(HUD.$('#kill-lvl') || {}).value;
      if (!v) { HUD.toast('Enter the other crawler’s Level.', { title: 'Level?', kind: 'bad' }); return; }
      const d6 = R.rng(6); const n = R.crawlerKillLevels(ch.level, v, d6);
      ch.level += n; ch.lvlWhy = `Killed a Level ${v} crawler (rolled ${d6})`; ch.lvlKind = 'kill';
      M.close(); commit(ch, `Killed a Level ${v} crawler: rolled ${d6}, +${n} Levels.`);
    },
    'level-set': () => { const ch = cur(); const v = +(HUD.$('#lvl-custom') || {}).value; if (v >= 1) { ch.level = v; ch.lvlWhy = 'Set by hand'; ch.lvlKind = 'set'; M.close(); commit(ch, `Level set to ${v}.`); } },

    // Attacks
    'atk-roll': (el) => { const ch = cur(); const a = findById(ch.attacks, el.dataset.id); if (a) HUD.rollAttack(a); },
    'atk-dmg': (el) => { const ch = cur(); const t = HUD.state.tempAtk; const a = findById(ch.attacks, el.dataset.id) || (t && t.id === el.dataset.id ? t : null); if (a) HUD.rollAttackDamage(a, { effect: S.ui.effect[a.id] || null }); },
    'atk-effect': (el) => { S.ui.effect[el.dataset.id] = el.dataset.e; HUD.render(); },
    'atk-add': () => {
      const ch = cur();
      const opts = ch.skills.filter((s) => { const d = D.find(s.n); return d && d.atk; });
      M.open({
        title: 'Add an attack',
        body: `<p class="small">Attacks use one of your attack skills for their Rank. Rename it to your actual weapon.</p>
          <label class="field"><span class="lbl">Skill</span><select class="input" id="atk-skill">${opts.map((s) => `<option>${esc(s.n)}</option>`).join('')}</select></label>
          <label class="field"><span class="lbl">Name (optional)</span><input class="input" id="atk-name" placeholder="e.g. Lightning Maul"></label>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="atk-create" ${opts.length ? '' : 'disabled'}>Add</button>`,
      });
    },
    'atk-create': () => {
      const ch = cur();
      const a = R.attackFromCatalog((HUD.$('#atk-skill') || {}).value, ((HUD.$('#atk-name') || {}).value || '').trim() || null);
      if (!a) return;
      const ammo = root.Equipment.LIST.find((x) => x.cat === 'ammo' && (x.skills || []).includes(a.skill));
      if (ammo) a.ammo = ammo.n;
      ch.attacks.push(a); M.close(); commit(ch);
    },
    'atk-edit': (el) => {
      const ch = cur(); const a = findById(ch.attacks, el.dataset.id); const p = `attacks.@${a.id}`;
      const statOpts = (k) => `<option value="">None</option>${D.STATS.map((s) => `<option value="${s.k}" ${a[k] === s.k ? 'selected' : ''}>${s.name}</option>`).join('')}`;
      M.open({
        title: 'Edit attack',
        body: `<label class="field"><span class="lbl">Name</span><input class="input" data-bind="${p}.n" data-render="1" value="${esc(a.n)}"></label>
          <label class="field"><span class="lbl">Uses skill (for Rank)</span><input class="input" data-bind="${p}.skill" data-render="1" value="${esc(a.skill || '')}"></label>
          <div class="inline" style="margin-top:12px"><label class="field" style="flex:1"><span class="lbl">To hit with</span><select class="input" data-bind="${p}.hit" data-render="1">${statOpts('hit')}</select></label>
            <label class="field" style="flex:1;margin:0"><span class="lbl">Damage adds</span><select class="input" data-bind="${p}.dmg" data-render="1">${statOpts('dmg')}</select></label></div>
          <div class="inline" style="margin-top:12px"><label class="field" style="margin:0"><span class="lbl">Base dice</span><input class="input num" data-bind="${p}.dice" data-render="1" value="${esc(a.dice)}"></label>
            <label class="field" style="margin:0"><span class="lbl">Dice added at Rank 5</span><input class="input num" type="number" data-bind="${p}.r5" data-num="1" data-render="1" value="${a.r5 || 0}"></label>
            <label class="field" style="margin:0"><span class="lbl">Dice added at Rank 10</span><input class="input num" type="number" data-bind="${p}.r10" data-num="1" data-render="1" value="${a.r10 || 0}"></label>
            <label class="field" style="margin:0"><span class="lbl">Dice added at Rank 15</span><input class="input num" type="number" data-bind="${p}.r15" data-num="1" data-render="1" value="${a.r15 || 0}"></label>
            <label class="field" style="margin:0"><span class="lbl">Flat damage bonus</span><input class="input num" type="number" data-bind="${p}.dmgBonus" data-num="1" data-render="1" value="${a.dmgBonus || 0}"></label></div>
          <label class="field" style="margin-top:12px"><span class="lbl">Damage type</span><input class="input" data-bind="${p}.type" data-render="1" value="${esc(a.type || '')}"></label>
          <label class="field"><span class="lbl">Range</span><input class="input" data-bind="${p}.range" data-render="1" value="${esc(a.range || '')}"></label>
          <label class="field"><span class="lbl">Ammunition it uses (name in your Hotlist or Inventory)</span><input class="input" data-bind="${p}.ammo" data-render="1" value="${esc(a.ammo || '')}" placeholder="e.g. Arrows"></label>
          <label class="field"><span class="lbl">Mana cost</span><input class="input num" type="number" data-bind="${p}.mana" data-num="1" data-render="1" value="${a.mana || 0}"></label>
          <label class="field"><span class="lbl">Effects &amp; notes</span><textarea class="input" data-bind="${p}.notes" data-render="1">${esc(a.notes || '')}</textarea></label>`,
        foot: `<button class="btn" data-act="atk-del" data-id="${a.id}">Remove</button><button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'atk-del': (el) => { const ch = cur(); ch.attacks = ch.attacks.filter((a) => a.id !== el.dataset.id); M.close(); commit(ch); },

    // Hotlist
    'hot-help': () => HUD.toast('Ten quick-access slots. Anything here can jump to your hand as part of an Action. Up to 999 of one item per slot.', { title: 'Hotlist' }),
    'hot': (el) => HUD.hotModal(+el.dataset.i),
    'hot-use': (el) => { const ch = cur(); const i = +el.dataset.i; const h = ch.hotlist[i]; if (h) HUD.useEntry(ch, h, 'hot', i); },
    'hot-save': (el) => {
      const ch = cur(); const i = +el.dataset.i;
      const n = ((HUD.$('#hot-n') || {}).value || '').trim();
      if (!n) { ch.hotlist[i] = null; M.close(); commit(ch); return; }
      const preset = Object.keys(D.HOTLIST_PRESETS).find((k) => k.toLowerCase() === n.toLowerCase());
      const use = preset === 'Heal Spell' ? 'heal-spell' : preset === 'Healing Potion' ? 'heal-potion' : preset === 'Standard Mana Potion' ? 'mana-potion' : '';
      const prev = ch.hotlist[i] || {};
      const eq = prev.eq && sameN(prev.n, n) ? prev.eq : ((root.Equipment.LIST.find((x) => sameN(x.n, n)) || {}).id || '');
      ch.hotlist[i] = { n, qty: Math.max(1, Math.min(999, +(HUD.$('#hot-q') || {}).value || 1)), notes: ((HUD.$('#hot-notes') || {}).value || '').trim(), use, eq };
      // Your own consumable: what Use does; keep what it had if the window didn't show the setting
      const cu = HUD.readConsume ? HUD.readConsume() : undefined;
      if (!eq && !use) { if (cu) ch.hotlist[i].use = cu; else if (cu === undefined && prev.use && typeof prev.use === 'object' && sameN(prev.n, n)) ch.hotlist[i].use = prev.use; }
      ['scroll', 'learn', 'rewrite', 'upgrade', 'id'].forEach((k) => { if (prev[k] != null && sameN(prev.n, n) && ch.hotlist[i][k] == null) ch.hotlist[i][k] = prev[k]; });
      M.close(); commit(ch);
    },
    'hot-clear': (el) => { const ch = cur(); ch.hotlist[+el.dataset.i] = null; M.close(); commit(ch); },
    'hot-preset': (el) => { HUD.$('#hot-n').value = el.dataset.n; },

    // Gear & inventory
    'item-new': (el) => HUD.equipmentPicker({ slot: el.dataset.slot }),
    'item-custom': (el) => HUD.itemModal(el.dataset.slot, null),
    'item-edit': (el) => HUD.itemModal(el.dataset.slot, el.dataset.id),
    'item-save': (el) => HUD.itemSave(el.dataset.slot, el.dataset.id),
    'item-del': (el) => {
      const ch = cur(); const { slot, id } = el.dataset;
      if (slot === 'inv') ch.inv = ch.inv.filter((x) => x.id !== id);
      else ch.gear[slot] = ch.gear[slot].filter((x) => x.id !== id);
      M.close(); commit(ch);
    },
    'item-unequip': (el) => {
      const ch = cur(); const { slot, id } = el.dataset;
      const it = findById(ch.gear[slot], id);
      ch.gear[slot] = ch.gear[slot].filter((x) => x.id !== id);
      ch.inv.push({ id: it.id, n: it.n, qty: 1, notes: it.notes || '', b: it.b, sk: it.sk });
      M.close(); commit(ch, `Unequipped ${it.n}.`);
    },
    'inv-new': () => HUD.equipmentPicker({}),
    'inv-edit': (el) => HUD.itemModal('inv', el.dataset.id),
    'inv-equip': (el) => {
      const ch = cur(); const it = findById(ch.inv, el.dataset.id);
      const slot = (HUD.$('#equip-slot') || {}).value;
      const def = D.GEAR_SLOTS.find((g) => g.k === slot);
      if ((ch.gear[slot] || []).length >= R.slotMax(ch, def)) { HUD.toast(`Your ${def.label} slot is full. Unequip something first.`, { title: 'Slot full', kind: 'bad' }); return; }
      if (it.qty > 1) it.qty -= 1; else ch.inv = ch.inv.filter((x) => x !== it);
      ch.gear[slot].push({ id: R.uid(), n: it.n, notes: it.notes || '', b: it.b || {}, sk: it.sk || [], eq: it.eq || '' });
      M.close(); commit(ch, `Equipped ${it.n}.`);
    },
    'inv-hot': (el) => {
      const ch = cur(); const it = findById(ch.inv, el.dataset.id);
      const i = ch.hotlist.findIndex((h) => !h);
      if (i < 0) { HUD.toast('Your Hotlist is full.', { title: 'No room', kind: 'bad' }); return; }
      ch.hotlist[i] = { n: it.n, qty: it.qty || 1, notes: it.notes || '', eq: it.eq || '', use: /healing potion/i.test(it.n) ? 'heal-potion' : /mana potion/i.test(it.n) ? 'mana-potion' : '' };
      ch.inv = ch.inv.filter((x) => x !== it);
      M.close(); commit(ch, `Moved ${it.n} to Hotlist.`);
    },
    'count': (el) => { const ch = cur(); const k = el.dataset.k; ch[k] = Math.max(0, (+ch[k] || 0) + +el.dataset.d); commit(ch); },

    // Menu & data
    'menu': () => {
      const ch = cur();
      M.open({
        title: ch.name || 'Crawler',
        body: `<div class="stack">
          <button class="btn block primary" data-act="level-up">Level up</button>
          <button class="btn block" data-act="class-options">Class Options</button>
          <button class="btn block" data-act="edit-basics">Edit name, Level, Floor, Class</button>
          <button class="btn block" data-act="portrait">Change portrait</button>
          <button class="btn block" data-act="go-home">Switch crawler</button>
          <hr>
          <button class="btn block" data-act="export">Download backup</button>
          <button class="btn block" data-act="print">Print sheet</button>
          <button class="btn block" data-act="crawler-delete" style="color:var(--red-hi)">Delete crawler</button>
          <p class="hint" id="app-ver" style="margin:0">App version: checking…</p></div>`,
      });
      const ver = HUD.$('#app-ver');
      if (ver && root.caches) root.caches.keys().then((k) => { const v = k.filter((x) => /^hud-v/.test(x)).sort().pop(); ver.textContent = `App version: ${v || 'not installed (no offline cache)'}`; }).catch(() => { ver.textContent = ''; });
      else if (ver) ver.textContent = '';
    },
    'export': () => {
      const ch = cur();
      HUD.download(`${(ch.name || 'crawler').replace(/[^\w-]+/g, '_')}-L${ch.level}.crawler.json`, JSON.stringify({ app: 'crawler-hud', v: 1, crawler: ch }, null, 2));
    },
    'print': () => { M.close(); setTimeout(() => root.print(), 100); },
    'crawler-delete': () => {
      const ch = cur();
      if (!confirm(`Delete ${ch.name || 'this crawler'} for good? Download a backup first if you might want them back.`)) return;
      M.close(); HUD.Store.remove(ch.id); HUD.go('home');
      HUD.toast(`${esc(ch.name)} was removed from the dungeon.`, { title: 'Deleted' });
    },
    'crawler-join': () => { const ch = cur(); ch.campaignId = HUD.Store.campaign.id; commit(ch, `Joined ${HUD.Store.campaign.name}.`, { immediate: true }); },
    'party-view': (el) => {
      const m = HUD.partyMember(el.dataset.id);
      if (!m) return;
      const d = Object.assign(R.blankCrawler(), m.data || {});
      M.open({
        title: m.name,
        body: `<div class="inline"><div class="portrait-btn" style="width:72px;height:72px">${HUD.portrait(d.portrait, d.isAnimal)}</div><div><div class="tag-row">${HUD.lvlTag(m.level)}${HUD.floorTag(d.floor || 1)}</div>${esc(d.race)} ${esc(d.cls || '')}</div></div>
          <div class="tiles" style="margin-top:12px;grid-template-columns:repeat(3,1fr)"><div class="tile"><span class="v">${R.hbPercent(d)}%</span><span class="k">Health</span></div><div class="tile"><span class="v">${R.mana(d)}/${R.maxMana(d)}</span><span class="k">Mana</span></div><div class="tile"><span class="v">${sign(R.evadeBonus(d))}</span><span class="k">Evade</span></div></div>
          <p class="small" style="margin-top:12px">${D.STATS.map((s) => `${s.abbr} ${R.enhanced(d, s.k)} (${sign(R.mod(d, s.k))})`).join(' • ')}</p>
          <div class="group-head">Skills</div><p class="small">${(d.skills || []).map((s) => `${esc(s.n)} ${s.rank}`).join(', ') || 'None listed'}</p>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
  };
  A['inv-save'] = A['item-save'];

  HUD.sheetInputActions = {
    'dmg-preview': () => damagePreview(),
  };

  // ---------- bigger modals ----------
  HUD.skillPicker = function (mode) {
    const ch = cur();
    const have = new Set(ch.skills.map((s) => s.n));
    const pool = mode === 'untrained'
      ? D.SKILLS.filter((s) => (s.kind === 'utility' || s.kind === 'attack') && !have.has(s.n) && !(s.animalOnly && !ch.isAnimal) && !s.limited && !(s.core && (ch.floor || 1) < 3))
      : D.SKILLS.concat(D.SPELLS).filter((s) => !have.has(s.n) && !(s.animalOnly && !ch.isAnimal));
    const groups = mode === 'untrained' ? [['utility', 'Utility'], ['attack', 'Attack']] : [['attack', 'Attack'], ['effect', 'Damage Effects'], ['spell', 'Spells'], ['utility', 'Utility'], ['passive', 'Passive']];
    M.open({
      title: mode === 'untrained' ? 'Try a skill untrained' : 'Add a skill',
      body: `${mode === 'untrained' ? `<p class="small">Roll at Disadvantage with no Ranks. On Floors 1–2, each 2-hour block you gain Rank 1 in one skill you tried. Spells and Passive skills can’t be tried untrained.</p>` : '<p class="small">Gained a skill from a scroll, a book, or the GM? Add it at Rank 1 and adjust.</p>'}
        <input class="input" placeholder="Search skills" data-act-input="skill-filter" autofocus>
        ${groups.map(([k, label]) => {
          const items = pool.filter((s) => s.kind === k);
          if (!items.length) return '';
          return `<div class="group-head">${label}</div><div class="opt-grid">${items.map((s) => `<button class="opt" data-act="skill-pick" data-mode="${mode}" data-n="${esc(s.n)}" data-search="${esc((s.n + ' ' + (s.d || '')).toLowerCase())}"${HUD.sk(s.n)}>
            <span class="on">${esc(s.n)}</span><span class="os">${s.stat ? HUD.cap(s.stat) : 'Passive'}${s.mana != null ? ` • ${s.mana} Mana` : ''}${s.atk ? ` • ${s.atk.dice}` : ''}</span></button>`).join('')}</div>`;
        }).join('')}
        ${mode === 'add' ? `<div class="group-head">Make your own (C&amp;C p.20)</div><div class="inline"><input class="input" id="sk-custom" placeholder="e.g. Crochet" style="flex:1;min-width:150px">
          <select class="input" id="sk-custom-stat" style="width:auto"><option value="">Passive</option>${D.STATS.map((s) => `<option value="${s.k}">${s.name}</option>`).join('')}</select><button class="btn" data-act="skill-custom">Create</button></div>` : ''}`,
      wide: true,
    });
  };
  HUD.sheetInputActions['skill-filter'] = (el) => {
    const q = el.value.trim().toLowerCase();
    HUD.$$('#modal [data-search]').forEach((b) => { b.style.display = !q || b.dataset.search.includes(q) ? '' : 'none'; });
  };

  HUD.advancement = function (when) {
    const ch = cur();
    const elig = R.eligibleForAdvance(ch, when);
    const untrained = (ch.untrained || []).filter((n) => !R.findSkill(ch, n));
    M.open({
      title: when === 'block' ? 'End of a 2-hour block' : 'End of the floor',
      body: `<div class="stack">
        ${when === 'block' ? (() => {
          // Blocks are 2 hours apart, so a block recorded in the last 30 minutes is almost surely the same one (C&C p.43)
          const dup = R.recentLevel ? R.recentLevel(ch, 'block', 30 * 60000) : null;
          const pc = R.playClock ? R.playClock(ch) : null;
          return `${dup ? `<div class="warn">You already took a 2-hour block Level ${esc(HUD.timeAgo(dup.at))}${/GM/.test(dup.why) ? ' (sent by your GM)' : ''}. The box is unticked so it isn’t counted twice.</div>` : ''}
            <label class="check"><input type="checkbox" id="adv-level" ${dup ? '' : 'checked'}> Gain 1 crawler Level (every 2 hours of play, C&amp;C p.43)</label>
            ${pc && pc.started ? `<p class="hint" style="margin:0">Play clock: ${R.clockHM(pc.ms)}${pc.due ? '' : ' of 2:00'}. Ending the block resets it.</p>` : ''}`;
        })() : `<label class="check"><input type="checkbox" id="adv-floor" checked> Descend to Floor ${ch.floor + 1} (your Level stays ${ch.level})</label>`}
        <div><div class="lbl">Skill Advancement Checks: roll d20, equal or beat the current Rank to gain 1</div>
          <p class="small" style="margin:4px 0 0">${elig.length ? elig.map((s) => `${esc(s.n)} (Rank ${s.rank})`).join(', ') : 'No marked skills are eligible right now.'}</p>
          ${when === 'block' ? '<p class="hint" style="margin:4px 0 0">Rank 5+ skills keep their marks until the end of the floor.</p>' : ''}</div>
        ${(() => { const RRc = root.RaceRules; const fa = (ch.raceFlags || {}).floorAdv; if (when !== 'floor' || !RRc || !fa) return ''; const opts = RRc.floorAdvSkills(ch, elig);
          return opts.length ? `<label class="field"><span class="lbl">${esc(ch.race)}: roll ${esc(fa.label)} with Advantage (Core p.${(RRc.current(ch) || {}).pg})</span><select class="input" id="adv-race"><option value="">None</option>${opts.map((s, i) => `<option value="${s.id}" ${i === 0 ? 'selected' : ''}>${esc(s.n)} (Rank ${s.rank})</option>`).join('')}</select></label>` : `<p class="hint" style="margin:0">${esc(ch.race)}: none of these Skills qualify for your end-of-floor Advantage roll (${esc(fa.label)}).</p>`; })()}
        ${when === 'block' && ch.floor <= 2 ? (untrained.length ? `<fieldset class="field adv-learn"><legend class="lbl">Learn one Skill you tried untrained, at Rank 1 (RfS p.12)</legend>${untrained.map((n, i) => `<label class="check"><input type="radio" name="adv-untrained" value="${esc(n)}" ${i === 0 ? 'checked' : ''}> ${esc(n)}</label>`).join('')}<label class="check"><input type="radio" name="adv-untrained" value=""> None</label><p class="hint" style="margin:4px 0 0">The others are erased; they don’t carry over to the next block.</p></fieldset>` : '<p class="hint" style="margin:0">No Skills tried untrained this block. Try one from Crawler › Skills to learn it at the end of a block (RfS p.12).</p>') : ''}
      </div>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary dice" data-act="adv-run" data-when="${when}">Roll it</button>`,
    });
  };

  HUD.partyLowest = (ch) => {
    const S = HUD.Store; if (!S || !S.campaign || !S.party) return null;
    const others = Object.values(S.party).filter((r) => r && r.id !== ch.id).map((r) => +((r.data || {}).level || r.level) || 1);
    if (!others.length) return null;
    const min = Math.min(...others); const me = +ch.level || 1;
    return { lowest: me < min, tie: me === min, min };
  };
  HUD.grindHours = () => {
    const h = Math.max(0, +(HUD.$('#grind-h') || {}).value || HUD.state.grind.hours || 0);
    const bonus = h >= 5 ? +((HUD.$('#grind-map') || {}).value || HUD.state.grind.map || 0) : 0;
    return h + bonus;
  };
  HUD.grindModal = function (keep) {
    const ch = cur();
    if (!keep) {
      // Best map you carry: Borough Field Guide +2, Neighborhood Map +1 (C&C p.44)
      const ch0 = cur(); const E = root.Equipment;
      const best = R.carriedItems(ch0).reduce((m, c) => { const e = c.it.eq ? E.byId(c.it.eq) : null; return Math.max(m, e && e.map ? e.map : 0); }, 0);
      HUD.state.grind = { hours: 5, map: best, alloc: {} };
    }
    const g = HUD.state.grind;
    const total = (g.hours >= 5 ? g.hours + g.map : g.hours);
    const used = Object.values(g.alloc).reduce((a, b) => a + b, 0);
    const skills = ch.skills.filter((s) => s.rank > 0 && s.kind !== 'passive' && !(D.find(s.n) && D.find(s.n).magicOnly) && s.rank < R.rankCap(ch, s.n));
    M.open({
      title: 'Grind',
      body: `<p class="small">Choose how many hours you grind, then spread them across skills. Past 5 hours in a day, the app rolls Endurance for each extra hour. A skill rolls to advance once its hours reach its Rank, and each skill can be ground once per day. (C&amp;C pp.43–44)</p>
        <div class="field-row"><label class="field"><span class="lbl">Hours</span><input id="grind-h" class="input num" type="number" min="1" max="24" value="${g.hours}" data-act-input="grind-hours"></label>
          <label class="field"><span class="lbl">Map</span><select id="grind-map" class="input" data-act-input="grind-hours"><option value="0">None</option><option value="1" ${g.map === 1 ? 'selected' : ''}>Neighborhood Map (+1)</option><option value="2" ${g.map === 2 ? 'selected' : ''}>Borough Field Guide (+2)</option></select></label></div>
        <p class="lbl" style="margin-top:10px">${total} hour${total === 1 ? '' : 's'} to spend • <b>${total - used}</b> left</p>
        <div class="list">${skills.map((s) => {
          const need = Math.max(1, s.rank - (s.grind || 0));
          return `<div class="row"><div><div class="t" style="font-size:16px"${HUD.sk(s.n)}>${esc(s.n)}</div><div class="meta">Rank ${s.rank} • ${s.grind || 0}h banked • needs ${need} more</div></div>
            <div class="step"><button data-act="grind-alloc" data-id="${s.id}" data-d="-1" aria-label="Fewer hours on ${esc(s.n)}">−</button><output>${g.alloc[s.id] || 0}</output><button data-act="grind-alloc" data-id="${s.id}" data-d="1" aria-label="More hours on ${esc(s.n)}">+</button></div></div>`;
        }).join('')}</div>
        ${(() => { const gp = R.grindProgress(ch); const low = HUD.partyLowest ? HUD.partyLowest(ch) : null;
          return `<div class="lv-card grind slim"><div class="lv-h">${HUD.icon.trophy}<span>Toward Level ${ch.level + 1}</span><b class="lv-amt">${gp.have} of ${gp.need} h</b></div>
            <div class="lv-bar" role="progressbar" aria-label="Grinding hours toward the next Level" aria-valuemin="0" aria-valuemax="${gp.need}" aria-valuenow="${gp.have}"><i style="width:${gp.pct}%"></i></div>
            <div class="lv-sub">Your running grind total. You gain a crawler Level when it reaches your Level (${ch.level} hours), then it starts over (C&amp;C p.44).</div></div>
          <label class="check"><input type="checkbox" id="grind-lowest" ${low && low.lowest ? 'checked' : ''}> I’m the party’s lowest Level (no tie): a grinding Level up gives 1d2 Levels${low ? ` <span class="muted">(${low.lowest ? 'you are, by your party’s sheets' : low.tie ? 'tied for lowest, by your party’s sheets' : `lowest is Level ${low.min}, by your party’s sheets`})</span>` : ''}</label>`; })()}`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary dice" data-act="grind-run">Grind</button>`,
    });
  };
  HUD.sheetInputActions['grind-hours'] = () => {
    const g = HUD.state.grind;
    g.hours = Math.max(0, +(HUD.$('#grind-h') || {}).value || 0);
    g.map = +((HUD.$('#grind-map') || {}).value || 0);
    clearTimeout(HUD._gT); HUD._gT = setTimeout(() => HUD.grindModal(true), 400);
  };
  // C&C pp.43–44. Hours past 5 in one day each need an Unopposed Endurance check; a Fail makes that hour
  // unproductive and adds Fatigued. A skill rolls to advance once its hours reach its Rank (debuff penalties
  // apply), and the same skill can't be ground more than once per day.
  HUD.grindRun = function () {
    const ch = cur(); const g = HUD.state.grind;
    if (!g.hours) { M.close(); return; }
    const f = +ch.floor || 1; const dc = 10 + f * 2;
    const key = HUD.dayKey ? HUD.dayKey(ch) : null;
    const day = ch.grindDay && key && ch.grindDay.key === key ? ch.grindDay : { key, hours: 0, skills: [] };
    const lines = [];
    let productive = 0;
    for (let i = 1; i <= g.hours; i++) {
      const hourOfDay = day.hours + i;
      if (hourOfDay <= 5) { productive += 1; continue; }
      const sk = R.findSkill(ch, 'Endurance');
      const chk = R.checkFor(ch, { stat: 'con', rank: sk ? R.skillRank(ch, 'Endurance') : 0, mode: sk ? 0 : -1 });
      if (chk.total >= dc) { productive += 1; lines.push(`Hour ${hourOfDay}: Endurance ${chk.total} vs ${dc}, productive.`); }
      else { R.addDebuff(ch, 'Fatigued', 'Grinding'); lines.push(`Hour ${hourOfDay}: Endurance ${chk.total} vs ${dc} failed. No progress, and you’re Fatigued.`); }
    }
    day.hours += g.hours;
    const bonus = g.hours >= 5 ? (+g.map || 0) : 0;
    const total = productive + bonus;
    if (bonus) lines.push(`${g.map === 2 ? 'Borough Field Guide' : 'Neighborhood Map'}: +${bonus} bonus hour${bonus === 1 ? '' : 's'}.`);
    // spend the hours, in the order the player assigned them, up to what was actually productive
    let pool = total;
    Object.entries(g.alloc).forEach(([id, h]) => {
      if (!h || pool <= 0) return;
      const s = findById(ch.skills, id); if (!s) return;
      if (day.skills.includes(s.id)) { lines.push(`${s.n}: already ground today, hours not applied.`); return; }
      const use = Math.min(h, pool); pool -= use;
      s.grind = (s.grind || 0) + use;
      if (s.grind >= s.rank) {
        const before = s.rank; const pen = R.checkPenalty ? R.checkPenalty(ch) : 0;
        const roll = R.rng(20); const tot = roll - pen;
        const up = tot >= before && before < R.rankCap(ch, s.n);
        if (up) s.rank += 1;
        s.grind = 0; day.skills.push(s.id);
        lines.push(`${s.n}: rolled ${roll}${pen ? ` − ${pen} (debuffs) = ${tot}` : ''} vs ${before}${up ? ` → Rank ${s.rank}` : ', no change'}.`);
      } else lines.push(`${s.n}: ${s.grind}/${s.rank} hours toward its next roll.`);
    });
    if (pool > 0) lines.push(`${pool} productive hour${pool === 1 ? '' : 's'} not assigned to a skill.`);
    ch.grindDay = day;
    ch.grindTotal = (ch.grindTotal || 0) + total;
    if (HUD.spendTime) HUD.spendTime(ch, g.hours);
    let lvl = '';
    if (ch.grindTotal >= ch.level) {
      const lowest = (HUD.$('#grind-lowest') || {}).checked;
      const gain = lowest ? R.rng(2) : 1;
      ch.level += gain; ch.grindTotal = 0; ch.lvlWhy = lowest ? 'Grinding (1d2, party’s lowest Level)' : 'Grinding'; ch.lvlKind = 'grind';
      lvl = `Level up from grinding! +${gain} crawler Level${gain === 1 ? '' : 's'}${lowest ? ' (party’s lowest Level: 1d2)' : ''}. Now Level ${ch.level}.`;
    }
    R.log(ch, `Ground ${g.hours}h (${total} productive). ${lines.join(' ')}`);
    HUD.Store.save(ch); HUD.render();
    M.open({
      title: 'Grind results',
      body: `${lvl ? `<div class="ai-note"><b>Level up!</b><div>${esc(lvl)}</div></div>` : ''}<ul class="log" style="margin-top:10px">${lines.map((l) => `<li>${esc(l)}</li>`).join('') || '<li>No hours assigned to skills.</li>'}</ul>
        <p class="hint">Grind total: ${ch.grindTotal}h toward your next crawler Level (you need ${ch.level}h, one per Level). Your GM rolls for grinding complications.</p>`,
      foot: `${lvl && HUD.levelPending && HUD.levelPending(ch) ? '<button class="btn" data-act="lvl-hub">Open Level up</button>' : ''}<button class="btn primary" data-act="modal-close">Done</button>`,
    });
  };


  HUD.hotModal = function (i) {
    const ch = cur(); const h = ch.hotlist[i];
    const inv = (ch.inv || []);
    M.open({
      title: `Hotlist slot ${i + 1}`,
      body: `${h ? (() => { const e = h.eq ? root.Equipment.byId(h.eq) : root.Equipment.LIST.find((x) => x.n === h.n); const heals = /heal/i.test(h.n) || (e && e.use && e.use.heal); const boom = e && e.boom; const wpn = e && e.cat === 'weapon'; return wpn ? `<p class="small">A weapon ready to swap in. Swapping to a Hotlist weapon is free as part of an Attack (RfS p.48). Attack with it from the Attacks list.</p><hr>` : `<button class="btn ${boom ? 'attack' : heals ? 'heal' : 'dice'} block" data-act="hot-use" data-i="${i}">${boom ? 'Throw or use' : esc(HUD.useLabel ? HUD.useLabel(h) : 'Use')} ${esc(h.n)}</button><hr>`; })() : ''}
        <label class="field"><span class="lbl">Item or spell</span><input class="input" id="hot-n" value="${esc(h ? h.n : '')}" placeholder="e.g. Healing Potion" ${h ? '' : 'autofocus'}></label>
        <div class="chips" style="margin-top:6px">${Object.keys(D.HOTLIST_PRESETS).map((k) => `<button class="chip" data-act="hot-preset" data-n="${esc(k)}">${esc(k)}</button>`).join('')}<button class="chip" data-act="eq-open">Equipment list\u2026</button></div>
        <label class="field"><span class="lbl">Quantity</span><input class="input num" type="number" id="hot-q" min="1" max="999" value="${h ? h.qty : 1}"></label>
        <label class="field"><span class="lbl">Notes</span><input class="input" id="hot-notes" value="${esc(h ? h.notes : '')}" placeholder="Mana cost, range, what it does"></label>
        ${h && h.use !== 'heal-spell' && !/ Spell$/.test(h.n) && HUD.consumeFields ? HUD.consumeFields(h) : ''}
        ${inv.length && !h ? `<p class="hint">To move something from your Inventory, open it on the Gear tab.</p>` : ''}`,
      foot: `${h ? `<button class="btn" data-act="hot-clear" data-i="${i}">Empty slot</button>` : ''}<button class="btn primary" data-act="hot-save" data-i="${i}">Save</button>`,
    });
  };

  function usable(entry) { return HUD.isUsable ? HUD.isUsable(entry) : false; }
  HUD.itemModal = function (slot, id) {
    const ch = cur();
    const isInv = slot === 'inv';
    const it = id ? findById(isInv ? ch.inv : ch.gear[slot], id) : null;
    const b = (it && it.b) || {};
    const skTxt = ((it && it.sk) || []).map((x) => `${x.n} ${sign(+x.v)}`).join(', ');
    const label = isInv ? 'Inventory item' : D.GEAR_SLOTS.find((g) => g.k === slot).label;
    const num = (k, l) => `<label class="field" style="margin:0"><span class="lbl">${l}</span><input class="input num" type="number" id="ib-${k}" value="${+b[k] || 0}" style="width:72px"></label>`;
    M.open({
      title: it ? `Edit ${it.n}` : `Add to ${label}`,
      body: `${isInv && it && usable(it) ? `<button class="btn primary block" style="margin-bottom:12px" data-act="use-item" data-where="inv" data-key="${it.id}">${esc(HUD.useLabel(it))}: ${esc(it.n)}${(+it.qty || 1) > 1 ? ` (${it.qty} left)` : ''}</button>` : ''}
        <label class="field"><span class="lbl">Name</span><input class="input" id="it-n" value="${esc(it ? it.n : '')}" ${it ? '' : 'autofocus'}></label>
        ${isInv ? `<label class="field"><span class="lbl">Quantity</span><input class="input num" type="number" id="it-q" min="1" value="${it ? it.qty || 1 : 1}"></label>` : ''}
        <label class="field"><span class="lbl">Notes</span><textarea class="input" id="it-notes" rows="2">${esc(it ? it.notes || '' : '')}</textarea></label>
        <div class="group-head">Bonuses ${isInv ? '(only work once equipped)' : 'while equipped'}</div>
        <div class="inline" style="gap:10px">${num('str', 'Str')}${num('int', 'Int')}${num('con', 'Con')}${num('dex', 'Dex')}${num('cha', 'Cha')}</div>
        <div class="inline" style="gap:10px;margin-top:10px">${num('dr', 'DR')}${num('evade', 'Evade')}${num('move', 'Move')}</div>
        <label class="field" style="margin-top:10px"><span class="lbl">Skill bonuses</span><input class="input" id="it-sk" value="${esc(skTxt)}" placeholder="e.g. Iron Punch +2, Dodge +1"></label>
        ${isInv && HUD.consumeFields ? HUD.consumeFields(it) : ''}
        ${!isInv && it && HUD.gearPowersHTML ? HUD.gearPowersHTML(ch, it) : ''}
        ${isInv && it && !it.box ? `<button class="btn block" style="margin-top:8px" data-act="item-sell" data-where="inv" data-id="${it.id}">Sell or trade</button>` : ''}
        ${isInv && it ? `<div class="group-head">Move it</div><div class="inline"><select class="input" id="equip-slot" style="width:auto">${D.GEAR_SLOTS.map((g) => `<option value="${g.k}">${g.label}</option>`).join('')}</select><button class="btn" data-act="inv-equip" data-id="${it.id}">Equip</button><button class="btn" data-act="inv-hot" data-id="${it.id}">To Hotlist</button></div>` : ''}`,
      foot: `${it ? `<button class="btn" data-act="item-del" data-slot="${slot}" data-id="${it.id}">Delete</button>` : ''}${it && !isInv ? `<button class="btn" data-act="item-unequip" data-slot="${slot}" data-id="${it.id}">Unequip</button>` : ''}<button class="btn primary" data-act="item-save" data-slot="${slot}" data-id="${it ? it.id : ''}">Save</button>`,
    });
  };
  HUD.itemSave = function (slot, id) {
    const ch = cur(); const isInv = slot === 'inv';
    const n = (HUD.$('#it-n').value || '').trim();
    if (!n) { HUD.toast('Give it a name.', { title: 'Name?', kind: 'bad' }); return; }
    const b = {};
    ['str', 'int', 'con', 'dex', 'cha', 'dr', 'evade', 'move'].forEach((k) => { const v = +(HUD.$('#ib-' + k) || {}).value || 0; if (v) b[k] = v; });
    const sk = (HUD.$('#it-sk').value || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
      const m = x.match(/^(.*?)\s*([+−-]\s*\d+)$/);
      return m ? { n: m[1].trim(), v: +m[2].replace(/\s|−/g, (c) => (c === '−' ? '-' : '')) } : null;
    }).filter(Boolean);
    const list = isInv ? ch.inv : ch.gear[slot];
    let it = id ? findById(list, id) : null;
    if (!it) {
      const def = D.GEAR_SLOTS.find((g) => g.k === slot);
      if (!isInv && list.length >= R.slotMax(ch, def)) { HUD.toast(`${def.label} is full.`, { title: 'Slot full', kind: 'bad' }); return; }
      it = { id: R.uid() }; list.push(it);
    }
    Object.assign(it, { n, notes: HUD.$('#it-notes').value.trim(), b, sk });
    if (!it.eq) { const e = root.Equipment.LIST.find((x) => sameN(x.n, n)); if (e) it.eq = e.id; }
    // Your own consumable: what Use does (HUD.consumeFields)
    const cu = HUD.readConsume ? HUD.readConsume() : undefined;
    if (cu !== undefined && !it.eq) { if (cu) it.use = cu; else if (it.use && typeof it.use === 'object') delete it.use; }
    if (isInv) it.qty = Math.max(1, +(HUD.$('#it-q') || {}).value || 1);
    M.close(); commit(ch);
  };

  HUD.portraitPicker = function (current, isAnimal, done, raceId) {
    HUD.state.pickDone = done;
    // Race portraits the app has art for, your own Race first (hud-v41)
    const races = root.Avatars.LIST.filter((a) => a.kind === 'race').sort((a, b) => (b.raceId === raceId) - (a.raceId === raceId));
    const humans = root.Avatars.LIST.filter((a) => a.kind === 'human' && (!a.legacy || current === 'av:' + a.id));
    const animals = root.Avatars.LIST.filter((a) => a.kind === 'animal' && (!a.legacy || current === 'av:' + a.id));
    const grid = (list) => `<div class="avatar-grid">${list.map((a) => `<button data-act="pick-avatar" data-id="av:${a.id}" aria-pressed="${current === 'av:' + a.id}" aria-label="${esc(a.label)}">${root.Avatars.svg(a.id)}</button>`).join('')}</div>`;
    const blank = `<div class="avatar-grid"><button data-act="pick-avatar" data-id="none" aria-pressed="${!current || current === 'none'}" aria-label="No portrait (blank)">${HUD.blankPortrait()}<span class="av-cap">Blank</span></button></div>`;
    M.open({
      title: 'Choose a portrait',
      body: `<div class="group-head" style="padding-top:0">No portrait</div>${blank}
        ${races.length && raceId && races[0].raceId === raceId ? `<div class="group-head">Your Race</div>${grid(races.slice(0, 1))}` : ''}
        <div class="group-head">${isAnimal ? 'Animal crawlers' : 'Human crawlers'}</div>${grid(isAnimal ? animals : humans)}
        <div class="group-head">${isAnimal ? 'Human crawlers' : 'Animal crawlers'}</div>${grid(isAnimal ? humans : animals)}
        ${races.length ? `<div class="group-head">Third Floor Races</div>${grid(races)}` : ''}
        <div class="group-head">Your own picture</div>
        <label class="btn" style="cursor:pointer">Upload a photo or drawing<input type="file" accept="image/*" data-act-change="pick-upload" class="sr-only"></label>
        ${current && current.startsWith('data:') ? `<div class="inline" style="margin-top:10px"><div class="portrait-btn">${HUD.portrait(current)}</div><span class="small">Current upload</span></div>` : ''}
        <p class="hint">Uploads are cropped square and shrunk so they sync quickly.</p>`,
      wide: true,
    });
  };
  A['pick-avatar'] = (el) => { const f = HUD.state.pickDone; M.close(); if (f) f(el.dataset.id); };
  HUD.sheetChangeActions = {
    'pick-upload': async (el) => {
      const file = el.files && el.files[0];
      if (!file) return;
      try { const data = await HUD.resizeImage(file); const f = HUD.state.pickDone; M.close(); if (f) f(data); }
      catch (e) { HUD.toast(esc(e.message), { title: 'Upload failed', kind: 'bad' }); }
    },
  };

  // ---------- HUD readouts: Mana, Popularity, trophies, location ----------
  Object.assign(A, {
    'mana-edit': () => {
      const ch = cur();
      M.open({
        title: 'Mana',
        body: `<div class="inline" style="justify-content:center"><div class="step"><button data-act="mana-d" data-d="-1" aria-label="Spend 1 Mana">−</button><output style="width:90px">${R.mana(ch)} / ${R.maxMana(ch)}</output><button data-act="mana-d" data-d="1" aria-label="Regain 1 Mana">+</button></div></div>
          <p class="hint" style="margin-top:12px;text-align:center">Max Mana equals your Enhanced Intelligence. Spells spend it automatically when you cast from the Fight! tab.</p>`,
        foot: `<button class="btn" data-act="mana-full">Refill</button><button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'mana-d': (el) => { const ch = cur(); R.gainMana(ch, +el.dataset.d); commit(ch); A['mana-edit'](); },
    'mana-full': () => { const ch = cur(); ch.mana = R.maxMana(ch); commit(ch); A['mana-edit'](); },
    'edit-pop': () => {
      const ch = cur();
      const f = (k, label, hint) => `<label class="field"><span class="lbl">${label}</span><input class="input" type="number" min="0" inputmode="numeric" data-bind="${k}" data-num="1" data-render="1" value="${+ch[k] || 0}">${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
      M.open({
        title: 'Popularity',
        body: `<p class="small">From the Second Floor on, viewers start watching. The rules track one Popularity rating; views, followers, and favorites are there for flavor (Atlas p.16).</p>
          ${f('popularity', 'Popularity rating')}${f('views', 'Views')}${f('followers', 'Followers')}${f('favorites', 'Favorites')}`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'edit-trophies': () => {
      const ch = cur();
      M.open({
        title: 'Trophies',
        body: `<p class="small">Other crawlers see these over your head (Atlas p.6): a star for each Boss you’ve killed and a skull for each crawler.</p>
          <label class="field"><span class="lbl">★ Boss stars</span><input class="input num" type="number" min="0" data-bind="bossStars" data-num="1" data-render="1" value="${+ch.bossStars || 0}"></label>
          <label class="field"><span class="lbl">☠ Crawler skulls</span><input class="input num" type="number" min="0" data-bind="skulls" data-num="1" data-render="1" value="${+ch.skulls || 0}"></label>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
    'edit-location': () => {
      const ch = cur();
      M.open({
        title: 'Where are you?',
        body: `<label class="field lvf-f floor"><span class="lbl">${HUD.icon.stairs} Dungeon Floor <small>where you are, not your Level</small></span><input class="input num" type="number" min="1" data-bind="floor" data-num="1" data-render="1" value="${ch.floor}"></label>
          <label class="field"><span class="lbl">Location</span><input class="input" data-bind="location" data-render="1" value="${esc(ch.location || '')}" placeholder="e.g. Bogbricks, near the stairwell" autofocus></label>
          <p class="hint">Shown in the center of the HUD. A later version can fill this in from your GM’s map.</p>`,
        foot: `<button class="btn primary" data-act="modal-close">Done</button>`,
      });
    },
  });
})(window);
