/* Crawler HUD — screens that follow the flow of play (Rules for Survival):
 *   Explore  — free scenes: Make a Check, Cast a Spell, Use an Item, Help, Loot (Table 2, p.19)
 *   Combat   — the five-step round: Mobs declare → React → Mob attacks land → Act → Clean Up (pp.32–37)
 *   Saferoom — rests, the floor clock (30-hour days), advancement, leveling, descending (pp.17, 43)
 */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign, icon } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg, o) => HUD.sheet.commit(ch, msg, o);
  const findById = (arr, id) => (arr || []).find((x) => x && x.id === id);

  // Crawler first: it's where the app opens (user request, Nov 20)
  const MODES = HUD.MODES = [
    { k: 'crawler', label: 'Crawler', ic: 'sheet' },
    { k: 'explore', label: 'Explore', ic: 'compass' },
    { k: 'combat', label: 'Combat', ic: 'swords' },
    { k: 'saferoom', label: 'Saferoom', ic: 'bed' },
    { k: 'party', label: 'Party', ic: 'party' },
  ];

  // ---------- floor clock (RfS p.17: First Floor ~5 days, Second ~6; a dungeon day is 30 hours) ----------
  const DEFAULT_CLOCK = { 1: 150, 2: 180 };
  HUD.clockText = (h) => {
    if (h == null) return 'Not set';
    const d = Math.floor(h / 30); const r = h % 30;
    return h <= 0 ? 'Collapsing!' : `${d ? d + 'd ' : ''}${r}h`;
  };
  HUD.spendTime = (ch, hours) => { if (ch.clock != null) ch.clock = Math.max(0, ch.clock - hours); };
  // which dungeon day it is, from the floor clock (null when the clock isn't set)
  HUD.dayKey = (ch) => (ch.clock != null && ch.clockStart != null ? `${ch.floor}:${Math.floor((ch.clockStart - ch.clock) / 30)}` : null);
  HUD.clockFor = (floor) => (DEFAULT_CLOCK[floor] != null ? DEFAULT_CLOCK[floor] : null);
  const combat = (ch) => (ch.combat = ch.combat || { on: false, round: 1, acts: 2, attacks: 0, wimpy: {} });

  // ---------- shared bits ----------
  const card = (act, ic, title, sub, cls = '', extra = '') => `<button class="act-card ${cls}" data-act="${act}" ${extra}>
    <span class="ac-ic">${icon[ic] || ''}</span><span class="ac-t">${title}</span>${sub ? `<span class="ac-s">${sub}</span>` : ''}</button>`;
  function inlineHotlist(ch) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    return `<section class="vt-mobile"><div class="bar">Hotlist</div><div class="box"><div class="hotlist inline-hot">${(ch.hotlist || []).map((h, i) => `<button class="hot ${h && h.qty > 1 ? 'has-q' : ''}" data-act="hot" data-i="${i}" aria-label="Hotlist slot ${keys[i]}${h ? ': ' + esc(h.n) : ', empty'}"><span class="hk">${keys[i]}</span>${h ? `<span class="hn">${esc(h.n)}</span>${h.qty > 1 ? `<span class="hq">×${h.qty}</span>` : ''}` : ''}</button>`).join('')}</div></div></section>`;
  }
  function recentRolls(ch, n = 6) {
    const rolls = HUD.state.rolls.filter((r) => r.cid === ch.id).slice(0, n);
    return `<section class="desk-hide"><div class="bar">Recent rolls</div><div class="box"><div class="inner">${rolls.length
      ? `<ul class="log">${rolls.map((r) => `<li><time>${HUD.timeAgo(r.t)}</time>${esc(r.text)}</li>`).join('')}</ul>`
      : '<p class="muted small" style="margin:0">Nothing rolled yet.</p>'}</div></div></section>`;
  }
  const inHotlist = (ch, name) => (ch.hotlist || []).some((h) => h && String(h.n).toLowerCase().includes(String(name).toLowerCase()));
  HUD.inHotlist = inHotlist;
  const knownSpells = (ch) => (ch.skills || []).filter((s) => { const d = D.find(s.n); return d && d.kind === 'spell'; });

  // ---------- EXPLORE ----------
  function quickChecks(ch) {
    const skills = (ch.skills || []).filter((s) => { const d = D.find(s.n); return s.rank > 0 && s.kind !== 'passive' && s.kind !== 'effect' && !(d && (d.kind === 'spell' || d.atk)); })
      .sort((a, b) => R.skillBonus(ch, b) - R.skillBonus(ch, a));
    if (!skills.length) return '';
    return `<section><div class="bar">Your skills</div><div class="box"><div class="inner"><div class="qchips">${skills.map((s) => `<button class="qchip" data-act="skill-roll" data-id="${s.id}"${HUD.sk(s.n)}><span>${esc(s.n)}</span><b>${sign(R.skillBonus(ch, s))}</b></button>`).join('')}</div>
      <p class="hint" style="margin:8px 0 0">Tap a skill to roll it. You\u2019ll pick the Difficulty first.</p></div></div></section>`;
  }
  HUD.viewExplore = function (ch) {
    const cb = combat(ch);
    return `<div class="stack">
      ${cb.on ? `<button class="banner-fight" data-act="mode" data-mode="combat">${icon.swords} Combat in progress: round ${cb.round}. Back to the fight</button>` : ''}
      ${HUD.levelStrip ? HUD.levelStrip(ch) : ''}
      <div class="act-grid three">
        ${card('x-check', 'die', 'Make a Check', 'Use a skill or a Stat')}
        ${card('x-cast', 'drop', 'Cast a Spell', `${R.mana(ch)} / ${R.maxMana(ch)} Mana`)}
        ${card('x-items', 'potion', 'Use an Item', 'Potions, scrolls, tools')}
        ${card('x-help', 'cha', 'Help an Ally', 'Add 1d2 or 1d6 to their check')}
        ${card('x-loot', 'chest', 'Loot & Rewards', (() => { const n = HUD.boxes ? HUD.boxes(ch).length : 0; return n ? `${n} unopened loot box${n === 1 ? '' : 'es'}` : 'Items, gold, achievements'; })())}
        ${card('x-retrieve', 'hand', 'Retrieve', 'Inventory to Hotlist or hand')}
        ${card('sf-rest', 'cross', 'Mend 1 hour', '+1 HB slot and +5 Mana, outside combat', 'calm', 'data-k="mend"')}
        ${card('cb-start', 'swords', cb.on ? 'Back to Combat' : 'Start Combat', cb.on ? `Round ${cb.round}` : 'Two Actions a round', 'danger')}
      </div>
      ${quickChecks(ch)}
      ${inlineHotlist(ch)}
      ${recentRolls(ch)}
    </div>`;
  };

  // ---------- COMBAT ----------
  const PHASES = [
    { k: 1, t: 'GM declares', s: 'Mobs announce moves and targets' },
    { k: 2, t: 'React', s: 'Interrupts: Evade, Heal, Intervene' },
    { k: 3, t: 'Hits land', s: 'Take damage you didn’t avoid' },
    { k: 4, t: 'Act', s: 'Attack, cast, use items, move' },
    { k: 5, t: 'Clean up', s: 'Debuffs tick, Actions reset' },
  ];
  function pips(cb) {
    return `<div class="pips" role="group" aria-label="Actions left: ${cb.acts} of 2">${[0, 1].map((i) => `<button class="pip ${i < cb.acts ? 'on' : ''}" data-act="cb-pip" data-i="${i}" aria-label="Action ${i + 1} ${i < cb.acts ? 'available' : 'spent'}"></button>`).join('')}</div>`;
  }
  function attackRows(ch) {
    return (ch.attacks || []).map((a) => {
      const line = R.attackLine(ch, a);
      const def = D.find(a.skill);
      const effects = def && def.atk && def.atk.effects ? def.atk.effects.filter((e) => R.skillRank(ch, e) > 0) : [];
      const chosen = HUD.sheet.ui.effect[a.id] || '';
      const ammo = a.ammo ? HUD.countCarried(ch, a.ammo) : null;
      return `<div class="cb-atk">
        <div class="cb-atk-main"><div class="cb-atk-n"${HUD.sk(a.skill || a.n)}>${esc(a.n)}</div>
          <div class="cb-atk-s"><b>${sign(line.toHit)}</b> to hit • <b>${esc(line.dmg)}</b> ${esc(a.type || '')}${a.range && a.range !== 'Melee' ? ` • ${esc(a.range)}` : ''}${a.mana ? ` • ${a.mana} MP` : ''}${ammo != null ? ` • <span class="${ammo ? '' : 'out'}">${ammo} ${esc(a.ammo)}</span>` : ''}</div>
          ${effects.length ? `<div class="fx-pick"><span class="lbl dim">Damage Effect: pick before you attack</span></div><div class="chips" style="margin-top:4px">${['', ...effects].map((e) => `<button class="chip ${chosen === e ? 'buff' : ''}" data-act="atk-effect" data-id="${a.id}" data-e="${esc(e)}" aria-pressed="${chosen === e}"${e ? HUD.sk(e) : ''}>${e ? esc(e) : 'No effect'}</button>`).join('')}</div>` : ''}</div>
        ${def && def.kind === 'spell' && !inHotlist(ch, def.n)
          ? `<span class="lock-tag" title="Spells must be in your Hotlist to cast in combat (C&amp;C p.36)">Not in Hotlist</span>`
          : `<button class="btn attack" data-act="cb-attack" data-id="${a.id}">${def && def.kind === 'spell' ? 'Cast' : 'Attack'}</button>`}</div>`;
    }).join('') || '<p class="muted small" style="margin:0">No attacks yet. Add a weapon from the equipment list.</p>';
  }
  HUD.viewCombat = function (ch) {
    const cb = combat(ch);
    if (!cb.on) {
      return `<div class="stack">
        <div class="cb-idle">${icon.swords}<h2 class="head" style="margin:10px 0 4px">No fight yet</h2>
          <p class="muted">When your GM starts a combat, tap below. The app walks each round in order and tracks your two Actions.</p>
          <button class="btn attack" data-act="cb-start">${icon.swords} Start Combat</button></div>
        <ol class="phase-list">${PHASES.map((p) => `<li><b>${p.k}. ${p.t}</b><span>${p.s}</span></li>`).join('')}</ol>
      </div>`;
    }
    const hasSkill = (n) => !!R.findSkill(ch, n);
    return `<div class="stack">
      <div class="cb-top">
        <div><div class="mh-k">Round</div><div class="cb-round">${cb.round}</div></div>
        <div><div class="mh-k">Actions left</div>${pips(cb)}</div>
        ${ch.aiFavor > 0 && !cb.favorUsed ? `<button class="btn small" data-act="cb-favor">+1 non-Attack Action (1 AI Favor)</button>` : ''}
        <div class="cb-end"><button class="btn primary" data-act="cb-endround">End round</button></div>
      </div>
      ${restrictions(ch)}

      <section class="phase"><div class="phase-h"><span class="pn">1</span><b>GM declares</b><span class="ps">Mobs announce moves, attacks, and targets.</span></div></section>

      <section class="phase"><div class="phase-h"><span class="pn">2</span><b>React</b><span class="ps">Interrupts before the hits land. Each costs one of your two Actions. One Evade covers every attack aimed at you this round.</span></div>
        <div class="act-grid small">
          ${card('cb-evade', 'evade', 'Evade', `d20 ${sign(R.evadeBonus(ch))} per attack${cb.evaded ? ' • paid this round' : ''}`)}
          ${card('cb-heal', 'cross', 'Heal', 'Spell or potion, before hits land')}
          ${card('cb-intervene', 'cha', 'Intervene', `Add 1d${+R.gearFx(ch, 'intervene') || 6} to an ally’s roll`)}
          ${card('cb-catcher', 'shield', 'Catcher', 'Take a hit for an adjacent ally')}
          ${card('cb-taunt', 'star', 'Taunt', hasSkill('Taunt') ? 'Int-Opposed: draw attacks to you' : 'Untrained, at Disadvantage')}
        </div></section>

      <section class="phase"><div class="phase-h"><span class="pn">3</span><b>Hits land</b><span class="ps">Damage you didn’t Evade. Your DR is ${R.drTotal(ch)}.</span></div>
        <button class="btn block hp-dmg" data-act="dmg">Take damage</button></section>

      <section class="phase"><div class="phase-h"><span class="pn">4</span><b>Act</b><span class="ps">Spend what’s left. Swapping in a Hotlist weapon is free with an Attack.</span></div>
        <div class="cb-atks">${attackRows(ch)}</div>
        <div class="act-grid small" style="margin-top:10px">
          ${card('cb-cast', 'drop', 'Cast a Spell', `${R.mana(ch)} / ${R.maxMana(ch)} Mana`)}
          ${card('cb-item', 'potion', 'Use a Hotlist item', 'Drink, throw, ready')}
          ${card('cb-retrieve', 'hand', 'Retrieve', 'Inventory to Hotlist')}
          ${card('cb-check', 'die', 'Make a Check', 'Any skill or Stat')}
          ${card('cb-play', 'trophy', 'Call a Play', '2d6, keep the higher')}
          ${card('cb-intervene', 'cha', 'Intervene', `1d${+R.gearFx(ch, 'intervene') || 6} to an ally\u2019s roll`)}
          ${card('cb-clues', 'eye', 'Look for Clues', 'Bosses: find a weakness')}
          ${card('cb-move', 'boot', 'Move', `Up to ${R.move(ch)} ft`)}
        </div>
        ${inlineHotlist(ch)}</section>

      <section class="phase"><div class="phase-h"><span class="pn">5</span><b>Clean up</b><span class="ps">Debuff damage, Dying, Regeneration. Then a new round.</span></div>
        <div class="btn-row split"><button class="btn primary" data-act="cb-endround">End round ${cb.round}</button><button class="btn" data-act="cb-end">End combat</button></div></section>
      ${recentRolls(ch, 5)}
    </div>`;
  };

  // ---------- SAFEROOM ----------
  HUD.viewSaferoom = function (ch) {
    const clock = ch.clock;
    const rest = (k, ic, t, s) => card('sf-rest', ic, t, s, '', `data-k="${k}"`);
    return `<div class="stack">
      ${HUD.levelStrip ? HUD.levelStrip(ch) : ''}
      <div class="clock-card panel">
        <div><div class="mh-k">Floor ${ch.floor} collapses in</div><div class="clock ${clock != null && clock <= 30 ? 'hot' : ''}">${HUD.clockText(clock)}</div>
          <div class="hint" style="margin:2px 0 0">Dungeon days are 30 hours. Rests and grinding count down.</div></div>
        <div class="btn-row" style="flex-direction:column"><button class="btn small" data-act="sf-clock">Adjust</button><button class="btn small" data-act="sf-descend">Descend</button></div>
      </div>
      <section><div class="bar">Rest</div><div class="box"><div class="inner"><div class="act-grid small">
        ${rest('mend', 'cross', 'Mend 1 hour', '+1 slot, +5 Mana')}
        ${rest('short', 'bed', 'Short rest 2h', '+5 slots, half Mana')}
        ${rest('long', 'bed', 'Long rest 8h', 'Full HB & Mana, clears Fatigued')}
        ${rest('day', 'sun', 'Full day 30h', 'Heals long-term injuries')}
      </div></div></div></section>
      <section><div class="bar">Between sessions</div><div class="box"><div class="inner"><div class="act-grid small">
        ${card('block-end', 'clock', 'End 2-hour block', (() => { const pc = R.playClock(ch); return pc.due ? '2 hours are up: +1 crawler Level' : pc.started ? `Play clock ${R.clockHM(pc.ms)} of 2:00` : '+1 crawler Level, roll advancement'; })(), R.playClock(ch).due ? 'hot' : '')}
        ${card('level-up', 'trophy', 'Level up', 'Levels, Stat points, Race & Class')}
        ${card('grind', 'swords', 'Grind', (() => { const g = R.grindProgress(ch); return g.have ? `${g.have} of ${g.need} h toward Level ${ch.level + 1}` : 'Train skills on weak Mobs'; })())}
        ${card('x-loot', 'chest', 'Loot & Rewards', (() => { const n = HUD.boxes ? HUD.boxes(ch).length : 0; return n ? `${n} unopened loot box${n === 1 ? '' : 'es'}: open them here` : 'Open boxes, add gear and gold'; })(), HUD.boxes && HUD.boxes(ch).length ? 'hot' : '')}
      </div></div></div></section>
      ${HUD.statPointsCard ? HUD.statPointsCard(ch) : ''}
      ${HUD.raceCard ? HUD.raceCard(ch) : ''}
      ${HUD.classCard ? HUD.classCard(ch) : ''}
      <p class="hint">Order food from the Bopca Protector, rent a bed, and catch the recap show. Bathrooms count as saferooms too.</p>
    </div>`;
  };

  // Stat points from leveling: spend them here, at a saferoom (Core, Crawler Advancement)
  HUD.statPointsCard = function (ch) {
    R.syncStatPoints(ch);
    const pool = R.statPool(ch);
    const pastThird = (ch.floor || 1) > 3;
    const choose = (ch.floor || 1) >= 3 && !(ch.cls || '').trim() && !HUD.classCard && !HUD.raceCard
      ? `<p class="hint" style="margin:6px 0 0">Third Floor: choose your Race and Class (Core p.128). Enter them in Crawler details once your GM confirms the options.</p>` : '';
    const btns = (D.STATS || []).map((s) => `<button class="btn small" data-act="stat-spend" data-k="${s.k}" ${pool < 1 ? 'disabled' : ''}>${s.name} <span class="muted">${R.unenhanced(ch, s.k)}</span></button>`).join('');
    return `<section><div class="bar">Stat points</div><div class="box"><div class="inner">
      <p style="margin:0"><strong>${pool}</strong> point${pool === 1 ? '' : 's'} to spend</p>
      <p class="hint" style="margin:4px 0 8px">${pastThird ? 'Each Level you gain gives 3 points (Core p.169).' : 'Each Level on the Third Floor and below gives 3 points. Arriving here paid for your Tutorial Levels: (Level − 1) × 3.'} Spend among your five Stats; this raises the Unenhanced score.</p>
      <div class="btn-row" style="flex-wrap:wrap">${btns}</div>${choose}
    </div></div></section>`;
  };

  // ---------- actions ----------
  /* Spend one of this round's Actions. With refund: true, backing out of the picker or roll setup
   * that follows (Cancel, X, Escape) gives the Action back, so a mis-tap never costs a turn. */
  function spendAction(ch, label, o = {}) {
    const cb = combat(ch);
    HUD.state.flow = null;
    if (!cb.on) return true;
    if (R.hasDebuff(ch, 'Dying') && !o.evenDying) { HUD.toast('You\u2019re Dying: no Actions until someone heals you at least 1 slot (RfS p.42).', { title: label, kind: 'bad' }); return false; }
    if (R.hasDebuff(ch, 'Paralyzed')) { HUD.toast('You\u2019re Paralyzed: no Actions until it ends.', { title: label, kind: 'bad' }); return false; }
    if (cb.acts <= 0) { HUD.toast(`No Actions left this round. ${ch.aiFavor > 0 && !cb.favorUsed ? 'Spend AI Favor for one more non-Attack Action, or ' : ''}check with your GM.`, { title: label, kind: 'bad' }); return false; }
    cb.acts -= 1;
    if (o.refund) HUD.state.flow = { armed: true, label, round: cb.round, undo: o.undo || null };
    HUD.Store.save(ch);
    HUD.render();
    return true;
  }
  /* One Action to Evade covers every attack aimed at you this round, one roll each (RfS p.32) */
  HUD.spendEvade = (ch) => {
    const cb = combat(ch);
    if (cb.on && cb.evaded && !R.hasDebuff(ch, 'Dying') && !R.hasDebuff(ch, 'Paralyzed')) { HUD.state.flow = null; return true; }
    if (!spendAction(ch, 'Evade', { refund: true, undo: (c) => { c.evaded = false; } })) return false;
    if (cb.on) { cb.evaded = true; HUD.Store.save(ch); HUD.render(); }
    return true;
  };
  const NONCOMMIT = /^(modal-close|lvl-pop-ok|hot|rs-(against|mod|edge|mode|bonus|aim)|heal-step|eq-filter)$/;
  HUD.flowAction = (act) => { const f = HUD.state.flow; if (f && !NONCOMMIT.test(act)) f.armed = false; };
  HUD.flowDone = () => { HUD.state.flow = null; };
  HUD.flowRearm = () => { if (HUD.state.flow) HUD.state.flow.armed = true; };
  HUD.flowClose = () => {
    const f = HUD.state.flow; if (!f) return;
    if (!f.armed) { setTimeout(() => { const m = HUD.$('#modal'); if (HUD.state.flow === f && !(m && m.open)) HUD.state.flow = null; }, 0); return; }
    HUD.state.flow = null;
    const ch = cur(); if (!ch) return; const cb = combat(ch);
    if (!cb.on || cb.round !== f.round) return;
    cb.acts += 1; if (f.undo) f.undo(cb);
    HUD.Store.save(ch);
    setTimeout(() => { HUD.render(); HUD.toast('You backed out, so the Action wasn\u2019t spent.', { title: f.label }); }, 0);
  };

  Object.assign(HUD.sheetActions, {
    'mode': (el) => { HUD.state.mode = el.dataset.mode; HUD.render(true); },
    'sub': (el) => { HUD.state.mode = 'crawler'; HUD.state.tab = el.dataset.tab; HUD.render(true); },

    // Explore
    'x-check': () => checkPicker(),
    'x-cast': () => spellPicker(),
    'x-items': () => itemsPicker(),
    'x-help': () => helpPicker(),
    'x-retrieve': () => retrievePicker(),
    'x-loot': () => {
      const ch = cur(); const boxes = HUD.boxes(ch);
      M.open({
        title: 'Loot & rewards',
        body: `${boxes.length ? `<div class="group-head" style="padding-top:0">Unopened loot boxes</div><div class="list">${boxes.map((b) => `<div class="row box-row"><div><div class="t" style="font-size:17px">${esc(b.n)}</div><div class="meta"><span class="tier ${String(b.box.tier).toLowerCase()}" style="margin:0">${esc(b.box.tier)}</span></div></div><button class="btn small primary" data-act="bx-open" data-id="${b.id}">Open</button></div>`).join('')}</div><div class="group-head">Add</div>` : ''}
        <div class="act-grid small">
          ${card('bx-new', 'chest', 'Got a loot box', 'Any tier, any type')}
          ${card('eq-open', 'chest', 'Add an item', 'From the equipment list')}
          ${card('x-gold', 'coin', 'Gold', `You have ${HUD.fmtNum(ch.gold || 0)}`)}
          ${card('x-achv', 'trophy', 'New Achievement!', 'And its reward')}
          ${card('edit-pop', 'eye', 'Popularity', 'Views, followers, favorites')}
          ${card('ench-new', 'sparkle', 'Enchanted gear', 'Roll it up on the Atlas tables')}
        </div>`,
      });
    },
    'x-gold': () => {
      const ch = cur();
      M.open({
        title: 'Gold',
        body: `<p>You have <b>${HUD.fmtNum(ch.gold || 0)}</b> gold.</p><label class="field"><span class="lbl">Add or spend (use a minus for spending)</span><input id="gold-d" class="input num" type="number" inputmode="numeric" autofocus></label>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="x-gold-go">Apply</button>`,
      });
    },
    'x-gold-go': () => { const ch = cur(); const d = Math.floor(+(HUD.$('#gold-d') || {}).value || 0); ch.gold = Math.max(0, (+ch.gold || 0) + d); M.close(); commit(ch, `${d >= 0 ? 'Gained' : 'Spent'} ${Math.abs(d)} gold.`); },
    'x-achv': () => {
      M.open({
        title: 'New Achievement!',
        body: `<label class="field"><span class="lbl">Achievement</span><input id="achv-n" class="input" placeholder="e.g. Smush! Stomp a Mob to death" autofocus></label>
          <div class="field-row"><label class="field"><span class="lbl">Reward box</span><select id="achv-tier" class="input"><option value="">No box</option>${root.Equipment.TIERS.map((t) => `<option>${t.k}</option>`).join('')}</select></label>
            <label class="field"><span class="lbl">Box type</span><select id="achv-type" class="input">${root.Equipment.BOX_TYPES.map((t) => `<option>${esc(t.k)}</option>`).join('')}</select></label></div>
          <label class="field"><span class="lbl">Other reward (optional)</span><input id="achv-r" class="input" placeholder="e.g. a witty one-liner"></label>
          <p class="hint">A reward box goes straight into your Inventory (Atlas p.20).</p>`,
        foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="x-achv-go">Record it</button>`,
      });
    },
    'x-achv-go': () => {
      const ch = cur(); const n = ((HUD.$('#achv-n') || {}).value || '').trim(); let r = ((HUD.$('#achv-r') || {}).value || '').trim();
      if (!n) return;
      const tier = (HUD.$('#achv-tier') || {}).value; const type = (HUD.$('#achv-type') || {}).value;
      if (tier) { const bn = HUD.addBox(ch, tier, type); r = [bn, r].filter(Boolean).join(', '); }
      ch.story.achievements = [`★ ${n}${r ? ` — ${r}` : ''}`, ch.story.achievements || ''].filter(Boolean).join('\n');
      M.close(); commit(ch, `New Achievement: ${n}`);
      HUD.toast(`${esc(n)}${r ? `<br>Reward: ${esc(r)}` : ''}`, { title: 'New Achievement!', kind: 'achv', ms: 5000 });
    },
    'help-roll': (el) => {
      const ch = cur(); const n = el.dataset.n; const ranked = !!R.findSkill(ch, n) && R.skillRank(ch, n) > 0;
      const v = R.rng(ranked ? 6 : 2);
      HUD.pushRoll(ch.id, `Help (${n}): +${v}`);
      M.open({ title: 'Help an ally', body: `<div class="roll-hero">${HUD.d20svg(v)}<div><div class="roll-total">+${v}<small>${ranked ? '1d6: you have Ranks in ' : '1d2: no Ranks in '}${esc(n)}</small></div></div></div><p style="margin-top:12px">Your ally adds +${v} to their ${esc(n)} check. Help is declared before they roll and costs you an Action.</p>`, foot: '<button class="btn primary" data-act="modal-close">Done</button>' });
    },
    'cast-spell': (el) => {
      const ch = cur(); const sk = findById(ch.skills, el.dataset.id); const def = D.find(sk.n);
      M.close();
      if (def.n === 'Heal') { HUD.sheetActions['heal-spell'](); return; }
      if (def.atk) {
        let atk = (ch.attacks || []).find((a) => a.skill === def.n);
        if (!atk) { atk = R.attackFromCatalog(def.n); ch.attacks.push(atk); HUD.Store.save(ch); }
        HUD.rollAttack(atk);
        return;
      }
      if (R.hasDebuff(ch, 'Muted')) { HUD.toast('You’re Muted. No spells until it ends.', { title: 'Can’t cast', kind: 'bad' }); return; }
      if (!R.spendMana(ch, def.mana || 0)) { HUD.toast(`${esc(def.n)} costs ${def.mana} Mana and you have ${R.mana(ch)}.`, { title: 'Not enough Mana', kind: 'bad' }); return; }
      if (def.n === 'Heal Others') {
        const die = R.skillRank(ch, def.n) >= 5 ? 6 : 4; const v = R.rng(die);
        HUD.pushRoll(ch.id, `Heal Others: ally heals ${v} (1d${die})`); commit(ch, `Cast Heal Others: an ally heals ${v} slots.`);
        M.open({ title: 'Heal Others', body: `<div class="roll-hero">${HUD.d20svg(v)}<div><div class="roll-total">+${v}<small>1d${die} HB slots for an ally within 30 ft</small></div></div></div><p class="hint" style="margin-top:12px">Spent ${def.mana} Mana. You can\u2019t cast it on yourself (C&amp;C p.38).</p>`, foot: '<button class="btn primary" data-act="modal-close">Done</button>' });
        return;
      }
      commit(ch, `Cast ${def.n}.`);
      HUD.toast(`${esc(def.d)}${def.dur ? `<br><b>Lasts:</b> ${esc(def.dur)}` : ''}${def.cd ? `<br><b>Cooldown:</b> ${esc(def.cd)}` : ''}`, { title: `${def.n} cast (−${def.mana} MP)`, ms: 6000 });
    },

    // Combat
    'cb-start': () => {
      const ch = cur(); const cb = combat(ch);
      if (!cb.on) Object.assign(cb, { on: true, round: 1, acts: 2, attacks: 0, wimpy: {}, evaded: false, favorUsed: false });
      R.newScene(ch); ch.advNext = null;
      HUD.state.mode = 'combat';
      commit(ch, 'Combat started.');
    },
    'cb-pip': (el) => { const ch = cur(); const cb = combat(ch); const i = +el.dataset.i; cb.acts = i < cb.acts ? i : i + 1; commit(ch); },
    'cb-favor': () => { const ch = cur(); const cb0 = combat(ch); if (ch.aiFavor < 1 || cb0.favorUsed) return; ch.aiFavor -= 1; cb0.acts += 1; cb0.favorUsed = true; commit(ch, 'Spent AI Favor for an extra Action.'); HUD.toast('One extra non-Attack Action this round.', { title: 'AI Favor' }); },
    'cb-evade': () => { const ch = cur(); if (HUD.spendEvade(ch)) HUD.rollEvade(); },
    'cb-heal': () => {
      const ch = cur();
      if (!spendAction(ch, 'Heal', { refund: true })) return;
      HUD.sheetActions.heal();
    },
    'cb-intervene': () => {
      const ch = cur(); if (!spendAction(ch, 'Intervene')) return;
      const die = +R.gearFx(ch, 'intervene') || 6; // The Helping Handwraps: 1d8 (Atlas p.24)
      const v = R.rng(die); HUD.pushRoll(ch.id, `Intervene: +${v} (1d${die})`);
      M.open({ title: 'Intervene', body: `<div class="roll-hero">${HUD.d20svg(v)}<div><div class="roll-total">+${v}<small>1d${die} for your ally${die !== 6 ? ' (Helping Handwraps)' : ''}</small></div></div></div><p style="margin-top:12px">Your ally adds +${v} to their roll after seeing it. Best on a Near Miss. Not for Stat Checks.</p>`, foot: '<button class="btn primary" data-act="modal-close">Done</button>' });
    },
    'cb-taunt': () => { const ch = cur(); if (!spendAction(ch, 'Taunt', { refund: true })) return; const s = R.findSkill(ch, 'Taunt'); if (s && s.rank > 0) HUD.rollSkill(s); else HUD.rollUntrained('Taunt'); },
    'cb-cast': () => { const ch = cur(); if (spendAction(ch, 'Cast a Spell', { refund: true })) spellPicker(); },
    'cb-retrieve': () => { const ch = cur(); if (spendAction(ch, 'Retrieve', { refund: true })) retrievePicker(); },
    'cb-play': () => {
      const ch = cur(); if (!spendAction(ch, 'Call a Play')) return;
      const a = R.rng(6); const b = R.rng(6); const v = Math.max(a, b);
      HUD.pushRoll(ch.id, `Call a Play: ${v} (${a}, ${b})`);
      M.open({ title: 'Call a Play', body: `<div class="roll-hero">${HUD.d20svg(v)}<div><div class="roll-total">+${v}<small>2d6 keep the higher: ${a} and ${b}</small></div></div></div><p style="margin-top:12px">Tell an ally what to do. When they do it, add +${v} to their Skill Check. If they would have succeeded anyway, the +${v} goes to their damage instead.</p>`, foot: '<button class="btn primary" data-act="modal-close">Done</button>' });
    },
    'cb-favor-gain': (el) => { const ch = cur(); ch.aiFavor = (+ch.aiFavor || 0) + +el.dataset.d; M.close(); commit(ch, `Gained ${el.dataset.d} AI Favor.`); HUD.toast('The System AI enjoyed that.', { title: `+${el.dataset.d} AI Favor`, kind: 'achv' }); },
    'cb-catcher': () => { const ch = cur(); if (spendAction(ch, 'Catcher')) HUD.toast('You leap in and take the hit for an adjacent ally (Step first if needed). You can’t Evade it. Use Take damage when it lands.', { title: 'Catcher', ms: 6000 }); },
    'cb-attack': (el) => {
      const ch = cur(); const a = findById(ch.attacks, el.dataset.id); if (!a) return;
      const def = D.find(a.skill) || {};
      const aif = +(def.aif || (def.atk && def.atk.aif) || 0);
      const wimpy = !!(aif && !HUD.sheet.ui.effect[a.id]);
      if (R.hasDebuff(ch, 'Muted') && def.kind === 'spell') { HUD.toast('You\u2019re Muted: no Spells until it ends.', { title: 'Can\u2019t cast', kind: 'bad' }); return; }
      if (!spendAction(ch, 'Attack', { refund: true, undo: (c) => { c.attacks = Math.max(0, c.attacks - 1); if (wimpy && c.wimpy && c.wimpy[a.skill]) c.wimpy[a.skill] -= 1; } })) return;
      const cb = combat(ch);
      cb.attacks += 1;
      // Low-damage attacks earn AI Favor when used for most attacks in a 3+ round fight;
      // hand-to-hand ones only when no Damage Effect is chosen (C&C pp.22-24)
      if (wimpy) { cb.wimpy = cb.wimpy && typeof cb.wimpy === 'object' ? cb.wimpy : {}; cb.wimpy[a.skill] = (cb.wimpy[a.skill] || 0) + 1; }
      HUD.Store.save(ch);
      HUD.rollAttack(a);
    },
    'cb-item': () => { const ch = cur(); if (spendAction(ch, 'Use a Hotlist item', { refund: true })) itemsPicker(true); },
    'cb-check': () => { const ch = cur(); if (spendAction(ch, 'Make a Check', { refund: true })) checkPicker(); },
    'cb-move': () => { const ch = cur(); if (spendAction(ch, 'Move')) HUD.toast(`Move up to ${R.move(ch)} ft, plus your ${ch.step} ft Step.${R.hasDebuff(ch, 'Held') ? ' You’re Held, so you can’t move.' : ''}`, { title: 'Move' }); },
    'cb-clues': () => {
      const ch = cur(); if (!spendAction(ch, 'Look for Clues', { refund: true })) return;
      const s = R.findSkill(ch, 'Investigation') || R.findSkill(ch, 'Perception');
      if (s) HUD.rollSkill(s); else HUD.rollUntrained('Perception');
    },
    'cb-endround': () => {
      const ch = cur(); const cb = combat(ch); const f = +ch.floor || 1;
      const lines = [];
      const wasDying = R.hasDebuff(ch, 'Dying');
      // End-of-round effects go in the order that helps you most (RfS Step 5): Regeneration first unless you're at full health
      const regen = R.skillRank(ch, 'Regeneration');
      const regenNow = regen && (regen >= R.mod(ch, 'con') || cb.round % 2 === 0);
      const doRegen = () => {
        if (!regenNow || R.slotsLeft(ch) >= 10) return;
        const r = R.healSlots(ch, 1);
        lines.push(r.blocked ? 'Regeneration: blocked by The Taint.' : 'Regeneration: +1 HB slot.');
      };
      if (R.slotsLeft(ch) < 10) doRegen();
      // Damage-dealing debuffs bypass DR. A tick that would drop you to 0% allows a Con Stat Check vs 10 + Floor;
      // on a Success the debuff ends and you avoid the damage (RfS, Debuffs). Stackable debuffs apply once per stack.
      (ch.debuffs || []).slice().forEach((d) => {
        const def = R.debuffDef(d.n);
        if (!def || !def.dmg) return;
        const m = def.dmg.match(/(\d+)d(\d+)\+F/);
        const stacks = def.stack ? (d.count || 1) : 1;
        for (let i = 0; i < stacks; i++) {
          if (!R.hasDebuff(ch, d.n)) break;
          const dmg = R.roll(+m[1], +m[2]).total + f;
          const tag = `${d.n}${stacks > 1 ? ` (${i + 1} of ${stacks})` : ''}`;
          // DR doesn't apply, but resistances and immunities do (RfS p.45), e.g. a poison-immune cloak vs Poisoned
          const dopt = { ignoreDR: true, type: def.type || '' };
          const pre = R.resolveDamage(ch, dmg, dopt);
          if (pre.slots >= R.slotsLeft(ch) && R.slotsLeft(ch) > 0) {
            const chk = R.checkFor(ch, { stat: 'con', rank: 0 });
            if (chk.total >= 10 + f) { R.removeDebuff(ch, d.n); lines.push(`${tag} would have dropped you to 0%. Con check ${chk.total} vs ${10 + f}: you shake it off and it ends.`); break; }
            lines.push(`${tag}: Con check ${chk.total} vs ${10 + f} failed.`);
          }
          const r = R.applyDamage(ch, dmg, dopt);
          lines.push(r.dyingTick != null ? `${tag}: Dying countdown \u22121.` : `${tag}: ${dmg} damage${pre.dmg !== dmg ? ` (${pre.steps.slice(1).join(', ')} \u2192 ${pre.dmg})` : ''}, ${r.slots} slot${r.slots === 1 ? '' : 's'} lost.${r.nowDying ? ' You\u2019re Dying.' : ''}`);
        }
      });
      if (R.slotsLeft(ch) >= 10 || !lines.some((l) => l.startsWith('Regeneration'))) doRegen();
      // Dying counts down 1 at each Clean Up (RfS p.42)
      const dy = (ch.debuffs || []).find((d) => d.n === 'Dying');
      if (dy && wasDying) { dy.rounds = Math.max(0, (dy.rounds || 1) - 1); }
      if (dy) lines.push(dy.rounds ? `Dying: ${dy.rounds} round${dy.rounds === 1 ? '' : 's'} left. Someone heal you!` : 'Dying countdown hit 0. Talk to your GM.');
      if (ch.manaRefill && ch.manaRefill.left > 0) {
        const before = R.mana(ch); R.gainMana(ch, ch.manaRefill.per); ch.manaRefill.left -= 1;
        lines.push(`Good Mana Refill Potion: +${R.mana(ch) - before} Mana (${ch.manaRefill.left} round${ch.manaRefill.left === 1 ? '' : 's'} left).`);
        if (!ch.manaRefill.left) ch.manaRefill = null;
      }
      (ch.debuffs || []).filter((d) => d.endsRound != null && d.endsRound <= cb.round).forEach((d) => { R.removeDebuff(ch, d.n); lines.push(`${d.note || d.n} wore off.`); });
      R.tickEffects(ch, 'round').forEach((n) => lines.push(`${n} wore off.`));
      cb.round += 1; cb.acts = 2; cb.favorUsed = false; cb.evaded = false;
      commit(ch, `End of round ${cb.round - 1}.`);
      const shortDebuffs = (ch.debuffs || []).filter((d) => /round|next Action|next Check|forfeit/i.test((R.debuffDef(d.n) || {}).dur || ''));
      M.open({
        title: `Round ${cb.round - 1} cleaned up`,
        body: `${lines.length ? `<ul class="log">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="muted">Nothing ticked this round.</p>'}
          ${shortDebuffs.length ? `<div class="group-head">Did any of these just end?</div><div class="chips">${shortDebuffs.map((d) => `<button class="chip debuff" data-act="cb-clear" data-n="${esc(d.n)}">${esc(d.n)} ×</button>`).join('')}</div>` : ''}
          <p class="hint" style="margin-top:12px">Round ${cb.round} begins. You have 2 Actions again.</p>`,
        foot: '<button class="btn primary" data-act="modal-close">Next round</button>',
      });
    },
    'cb-clear': (el) => { const ch = cur(); R.removeDebuff(ch, el.dataset.n); commit(ch, `${el.dataset.n} ended.`); el.remove(); },
    'cb-end': () => {
      const ch = cur(); const cb = combat(ch);
      const ended = (ch.debuffs || []).filter((d) => /end of (the )?combat/i.test((R.debuffDef(d.n) || {}).dur || '')).map((d) => d.n);
      ended.forEach((n) => R.removeDebuff(ch, n));
      // RfS p.30: injuries from Major and Critical Fail Evades are gained post-combat
      const landed = (ch.pendingInj || []).slice(); ch.pendingInj = [];
      R.newScene(ch); ch.advNext = null; // Advantage from an Evade was against a foe in this fight
      landed.forEach((n) => R.addDebuff(ch, n, 'From a failed Evade'));
      if (ch.manaRefill && ch.manaRefill.left > 0) { R.gainMana(ch, ch.manaRefill.per * ch.manaRefill.left); ch.manaRefill = null; }
      const rounds = cb.round;
      const w = cb.wimpy && typeof cb.wimpy === 'object' ? Object.entries(cb.wimpy).sort((x, y) => y[1] - x[1])[0] : null;
      const wDef = w ? D.find(w[0]) || {} : {};
      const favor = w && rounds >= 3 && w[1] * 2 > cb.attacks ? +(wDef.aif || (wDef.atk && wDef.atk.aif) || 0) : 0;
      cb.on = false;
      R.tickEffects(ch, 'combat');
      HUD.state.mode = 'explore';
      commit(ch, `Combat ended after ${rounds} round${rounds === 1 ? '' : 's'}.`);
      M.open({
        title: 'Combat over',
        body: `<p>The fight lasted ${rounds} round${rounds === 1 ? '' : 's'}.${ended.length ? ` ${esc(ended.join(', '))} ended with the fight.` : ''}</p>
          ${landed.length ? `<div class="warn">The adrenaline wears off: you gain ${esc(landed.join(' and '))}.</div>` : ''}
          ${favor ? `<div class="ai-note"><b>System AI</b><div>You used ${esc(w[0])} for most of your attacks in a fight of 3+ rounds. That earns <b>${favor} AI Favor</b> (C&amp;C p.22).</div></div><button class="btn" style="margin-top:10px" data-act="cb-favor-gain" data-d="${favor}">Take +${favor} AI Favor</button>` : ''}
          <p class="hint" style="margin-top:12px">Loot the bodies, then head for a saferoom when you can.</p>`,
        foot: '<button class="btn" data-act="x-loot">Loot</button><button class="btn primary" data-act="modal-close">Done</button>',
      });
    },

    // Saferoom
    'sf-rest': (el) => {
      const ch = cur(); const k = el.dataset.k;
      if (ch.combat && ch.combat.on) { HUD.toast('You can’t rest or mend during combat.', { title: 'In combat', kind: 'bad' }); return; } const hours = { mend: 1, short: 2, long: 8, day: 30 }[k];
      const r = R.rest(ch, k); HUD.spendTime(ch, hours); R.newScene(ch);
      const endedFx = R.tickEffects(ch, 'rest'); if (endedFx.length) r.cleared = (r.cleared || []).concat(endedFx);
      commit(ch, `${R.REST[k].label}.`);
      HUD.toast(`Health ${R.hbPercent(ch)}%, Mana ${R.mana(ch)}/${R.maxMana(ch)}.${r.cleared.length ? ' Cleared: ' + r.cleared.join(', ') + '.' : ''}${ch.clock != null ? `<br>Floor collapses in ${HUD.clockText(ch.clock)}.` : ''}`, { title: R.REST[k].label });
    },
    'sf-clock': () => {
      const ch = cur();
      M.open({
        title: 'Floor clock',
        body: `<p class="small">Your GM tells you how long the floor lasts. Generally the First Floor lasts five days and the Second six (RfS p.17). A dungeon day is 30 hours.</p>
          <div class="inline"><label class="field" style="margin:0"><span class="lbl">Days</span><input id="clk-d" class="input num" type="number" min="0" value="${ch.clock != null ? Math.floor(ch.clock / 30) : ''}"></label>
          <label class="field" style="margin:0"><span class="lbl">Hours</span><input id="clk-h" class="input num" type="number" min="0" max="29" value="${ch.clock != null ? ch.clock % 30 : ''}"></label></div>`,
        foot: `<button class="btn" data-act="sf-clock-clear">Clear</button><button class="btn primary" data-act="sf-clock-go">Set</button>`,
      });
    },
    'sf-clock-go': () => { const ch = cur(); const d = +(HUD.$('#clk-d') || {}).value || 0; const h = +(HUD.$('#clk-h') || {}).value || 0; ch.clock = d * 30 + h; ch.clockStart = Math.ceil(ch.clock / 30) * 30; M.close(); commit(ch); },
    'sf-clock-clear': () => { const ch = cur(); ch.clock = null; ch.clockStart = null; M.close(); commit(ch); },
    'sf-descend': () => {
      const ch = cur();
      if (!confirm(`Take the stairs down to Floor ${ch.floor + 1}? Your crawler Level stays ${ch.level}. Rank 5+ skills roll their advancement now.`)) return;
      HUD.advancement('floor');
    },
  });
  // keep "tab" links working: they now open the right screen
  const oldTab = HUD.sheetActions.tab;
  HUD.sheetActions.tab = (el) => {
    const t = el.dataset.tab;
    if (t === 'fight') { HUD.state.mode = 'combat'; HUD.render(true); return; }
    if (t === 'party') { HUD.state.mode = 'party'; HUD.render(true); return; }
    HUD.state.mode = 'crawler'; HUD.state.tab = t === 'status' ? 'status' : t; HUD.render(true);
    void oldTab;
  };

  // Debuffs that change what you can do this round (RfS Table 8)
  const LIMITS = {
    Dying: 'You can\u2019t act, move, speak, or use your HUD until someone heals you.',
    Paralyzed: 'You can\u2019t take any Actions.',
    Shocked: 'You lose your next Action. Tap a pip to spend it.',
    Enraged: 'Attack and Move Actions only.',
    Held: 'No Move or Step. You can still Evade.',
    Terrified: 'No Move or Step, and your attacks have Disadvantage.',
    Staggered: 'Next Action can\u2019t be a Move, an attack has Disadvantage, no Step.',
    Muted: 'No Spells.',
    'Stiff Legs': 'No 10 ft Steps.',
    'Take Down': 'You\u2019re prone. Use your Step to stand.',
  };
  function restrictions(ch) {
    const hits = (ch.debuffs || []).filter((d) => LIMITS[d.n]);
    const dy = (ch.debuffs || []).find((d) => d.n === 'Dying');
    if (!hits.length) return `<p class="hint" style="margin:0">Each Action can include a ${ch.step} ft Step.</p>`;
    return `<div class="limits">${hits.map((d) => `<div class="${d.n === 'Dying' ? 'warn' : 'limit'}"><b>${esc(d.n)}${d.n === 'Dying' && dy ? `: ${dy.rounds} round${dy.rounds === 1 ? '' : 's'} left` : ''}.</b> ${LIMITS[d.n]}</div>`).join('')}</div>`;
  }
  function retrievePicker() {
    const ch = cur();
    M.open({
      title: 'Retrieve',
      body: `<p class="small">Move an item from your Inventory to your Hotlist or hand. You can\u2019t use it during this same Action.</p>
        <div class="list">${(ch.inv || []).map((it) => `<div class="row"><div><div class="t" style="font-size:16px">${esc(it.n)} <span class="muted small">\u00d7${it.qty || 1}</span></div>${it.notes ? `<div class="meta">${esc(it.notes)}</div>` : ''}</div><button class="btn small" data-act="inv-hot" data-id="${it.id}">To Hotlist</button></div>`).join('') || '<div class="row empty">Your Inventory is empty.</div>'}</div>`,
    });
  }

  // ---------- pickers ----------
  function checkPicker() {
    const ch = cur();
    const skills = (ch.skills || []).filter((s) => { const d = D.find(s.n); return !(d && (d.kind === 'spell' || d.kind === 'effect' || d.kind === 'passive' || d.atk)) && s.kind !== 'passive'; })
      .sort((a, b) => R.skillBonus(ch, b) - R.skillBonus(ch, a));
    M.open({
      title: 'Make a Check',
      wide: true,
      body: `<input class="input" placeholder="Search your skills" data-act-input="skill-filter" autofocus>
        <div class="group-head">Your skills</div>
        <div class="opt-grid">${skills.map((s) => `<button class="opt" data-act="pick-check" data-id="${s.id}" data-search="${esc(s.n.toLowerCase())}"${HUD.sk(s.n)}><span class="on">${esc(s.n)} <span style="float:right">${sign(R.skillBonus(ch, s))}</span></span><span class="os">${esc(s.check || '')}</span></button>`).join('') || '<p class="muted">No utility skills yet.</p>'}</div>
        <div class="group-head">Stat Check (just the Stat)</div>
        <div class="opt-grid">${D.STATS.map((st) => `<button class="opt" data-act="pick-stat" data-k="${st.k}" data-search="${st.name.toLowerCase()}"><span class="on">${st.name} <span style="float:right">${sign(R.mod(ch, st.k))}</span></span><span class="os">vs 10 + Floor</span></button>`).join('')}</div>
        <div class="group-head">Don’t have the skill?</div>
        <button class="btn" data-act="untrained">Try one untrained</button>`,
    });
  }
  function spellPicker() {
    const ch = cur(); const spells = knownSpells(ch); const inCb = !!(ch.combat && ch.combat.on);
    M.open({
      title: 'Cast a Spell',
      body: `<p class="small">You have <b>${R.mana(ch)} / ${R.maxMana(ch)}</b> Mana.${R.hasDebuff(ch, 'Muted') ? ' <b>You’re Muted and can’t cast.</b>' : ''}</p>
        ${inCb ? '<p class="hint">In combat you can only cast Spells that are in your Hotlist (C&amp;C p.36).</p>' : ''}
        <div class="list">${spells.map((s) => { const d = D.find(s.n); return `<div class="row"><div><div class="t"${HUD.sk(s.n)}>${esc(s.n)} <span class="muted small">Rank ${s.rank}</span></div><div class="meta"><span>${d.mana} Mana</span><span>${esc(d.range || '')}</span>${d.atk ? `<span>${esc(d.atk.dice)} + Int ${esc(d.atk.type)}</span>` : '<span>No roll</span>'}${d.cd ? `<span>Cooldown ${esc(d.cd)}</span>` : ''}</div><div class="small" style="margin-top:4px">${esc(d.d)}</div></div>
          ${inCb && !inHotlist(ch, s.n) ? '<button class="btn" disabled>Not in Hotlist</button>'
            : `<div class="btn-row" style="flex-direction:column"><button class="btn ${d.atk ? 'attack' : 'primary'}" data-act="cast-spell" data-id="${s.id}" ${R.mana(ch) < d.mana ? 'disabled' : ''}>Cast</button>${!inCb && !inHotlist(ch, s.n) ? `<button class="btn small" data-act="spell-hot" data-n="${esc(s.n)}">To Hotlist</button>` : ''}</div>`}</div>`; }).join('') || '<div class="row empty">You don’t know any spells yet. Spellbooks and scrolls teach them.</div>'}</div>`,
    });
  }
  function itemsPicker(inCombat) {
    const ch = cur();
    const hot = (ch.hotlist || []).map((h, i) => h ? `<button class="opt" data-act="hot" data-i="${i}"><span class="num">Slot ${i === 9 ? 0 : i + 1}</span><span class="on">${esc(h.n)}${h.qty > 1 ? ` ×${h.qty}` : ''}</span><span class="os">${esc(h.notes || '')}</span></button>` : '').join('');
    const usableInv = (ch.inv || []).filter((it) => HUD.isUsable(it) && !it.box);
    const powers = HUD.gearPowersHTML(ch);
    M.open({
      title: inCombat ? 'Use a Hotlist item' : 'Use an Item',
      wide: true,
      body: `<div class="group-head">Hotlist</div><div class="opt-grid">${hot || '<p class="muted">Your Hotlist is empty.</p>'}</div>
        ${!inCombat && usableInv.length ? `<div class="group-head">Inventory</div><div class="opt-grid">${usableInv.map((it) => `<button class="opt" data-act="use-item" data-where="inv" data-key="${it.id}"><span class="on">${esc(it.n)} ×${it.qty || 1}</span><span class="os">${esc(it.notes || '')}</span></button>`).join('')}</div>` : ''}
        ${powers ? `<div class="group-head">Gear powers</div>${powers}` : ''}
        ${inCombat ? '<p class="hint" style="margin-top:10px">In combat, items must be in your Hotlist. Moving one from Inventory takes a Retrieve Action.</p>' : ''}`,
    });
  }
  function helpPicker() {
    const ch = cur();
    const skills = (ch.skills || []).filter((s) => s.kind !== 'passive' && s.kind !== 'effect');
    M.open({
      title: 'Help an Ally',
      body: `<p class="small">Before your ally rolls a non-combat check, you add <b>1d6</b> if you have Ranks in that skill or <b>1d2</b> if you don’t. It costs you an Action.</p>
        <div class="group-head">Skills you have (1d6)</div><div class="chips">${skills.map((s) => `<button class="chip" data-act="help-roll" data-n="${esc(s.n)}"${HUD.sk(s.n)}>${esc(s.n)}</button>`).join('')}</div>
        <div class="group-head">Something else (1d2)</div><button class="btn" data-act="help-roll" data-n="a skill you don’t have">Help anyway</button>`,
    });
  }
  Object.assign(HUD.sheetActions, {
    'spell-hot': (el) => {
      const ch = cur(); const n = el.dataset.n; const d = D.find(n); const free = ch.hotlist.findIndex((h) => !h);
      if (free < 0) { HUD.toast('Your Hotlist is full. Clear a slot first.', { title: 'Hotlist', kind: 'bad' }); return; }
      ch.hotlist[free] = { n: `${n} Spell`, qty: 1, notes: `${d ? d.mana : '?'} Mana` };
      M.close(); commit(ch, `${n} added to Hotlist slot ${free === 9 ? 0 : free + 1}.`); spellPicker();
    },
    'pick-check': (el) => { const ch = cur(); const s = findById(ch.skills, el.dataset.id); M.close(); HUD.rollSkill(s); },
    'pick-stat': (el) => { M.close(); HUD.rollStat(el.dataset.k); },
  });
})(window);
