/* Crawler HUD — rolling. Every roll starts by setting what it's against (RfS p.13:
 * "Always determine if the Check is Opposed or Unopposed before the crawler makes the Check"),
 * then Advantage and bonuses, then the d20. Results read against the Difficulty with what
 * each degree of Success means for attacks, Evades, and everything else (RfS p.15).
 */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const findById = (arr, id) => (arr || []).find((x) => x && x.id === id);
  // last Difficulty choice per kind of check, for this session
  const prefs = {};
  const remember = prefs;

  // ---------- which Difficulty options fit this roll ----------
  // Every roll needs a number from the GM (hud-v57). Without one the app can't say hit or miss.
  function optionsFor(spec) {
    switch (spec.kind) {
      case 'attack': return ['gm', 'evade'];
      case 'throw': return ['gm', 'evade', 'unopposed'];
      case 'evade': return ['mobatk'];
      case 'stat': return ['stat', 'gm'];
      default: return ['unopposed', 'opposed', 'gm'];
    }
  }
  function defaultAgainst(spec) {
    const key = spec.kind === 'skill' || spec.kind === 'handle' ? (spec.check || 'skill') : spec.kind;
    if (remember[key] && optionsFor(spec).includes(remember[key])) return remember[key];
    if (spec.kind === 'attack' || spec.kind === 'throw') return 'gm';
    if (spec.kind === 'evade') return 'mobatk';
    if (spec.kind === 'stat') return 'stat';
    return /^opposed/i.test(spec.check || '') ? 'opposed' : 'unopposed';
  }
  const opposedStat = (check) => { const m = String(check || '').match(/Opposed \((\w+)\)/i); return m ? m[1] : ''; };

  function difficulty(setup) {
    const ch = cur();
    const f = +ch.floor || 1;
    const d = D.DIFFICULTY[setup.against];
    if (!d) return null;
    let dc;
    if (d.needsNum) { if (String(setup.gmNum == null ? '' : setup.gmNum).trim() === '' || !Number.isFinite(+setup.gmNum)) return null; dc = +setup.gmNum; }
    else if (d.needsMod && setup.theirMod == null) return null; // the GM hasn't given it yet: 0 would be a guess
    else dc = d.calc(f, +setup.theirMod || 0);
    // Mob Advantage/Disadvantage changes the Difficulty by 5 (RfS p.14)
    if (['opposed', 'evade', 'mobatk'].includes(setup.against)) dc += +setup.edge || 0;
    return dc;
  }

  // Advantage & Disadvantage cancel; doubles don't stack (RfS p.14)
  function netMode(setup) {
    const ch = cur(); const spec = setup.spec;
    const dis = []; const adv = [];
    if (setup.mode > 0) adv.push('you chose Advantage');
    if (setup.mode < 0) dis.push('you chose Disadvantage');
    if (spec.untrained) dis.push('untrained');
    if (spec.forceDis) dis.push(spec.forceDis);
    if (setup.aim) dis.push('Aiming');
    if (spec.kind === 'attack' || spec.kind === 'throw') ['Staggered', 'Terrified'].forEach((n) => { if (R.hasDebuff(ch, n)) dis.push(n); });
    (ch.debuffs || []).forEach((d) => { const def = R.debuffDef(d.n); if (def && (def.dis === 'all' || def.dis === 'next')) dis.push(d.n); });
    const mode = adv.length && dis.length ? 0 : adv.length ? 1 : dis.length ? -1 : 0;
    return { mode, adv, dis };
  }

  // ---------- step 1: setup ----------
  HUD.prepRoll = function (spec) {
    const ch = cur();
    if (!ch) return;
    const prev = HUD.state.setup && HUD.state.setup.spec && HUD.state.setup.spec.title === spec.title ? HUD.state.setup : null;
    const st = HUD.state.setup = {
      spec, against: defaultAgainst(spec), theirMod: prev ? prev.theirMod : null, gmNum: prev ? prev.gmNum : '',
      edge: 0, mode: 0, bonus: 0, error: '', aim: false,
    };
    if (spec.gmNum != null) { st.against = 'mobatk'; st.gmNum = String(spec.gmNum); }
    // A Critical Hit or Amazing Success on an Evade gives Advantage on the next attack against that foe (RfS pp.30–31)
    if ((spec.kind === 'attack' || spec.kind === 'throw') && ch.advNext) { st.mode = 1; st.advFrom = ch.advNext.why; }
    // Checking Again (RfS p.15): no second try at a Skill after a Major or Critical Fail in the same scene
    if (isSceneSkill(ch, spec)) st.locked = R.skillLock(ch, spec.skillName);
    const atk0 = spec.attackId ? findById(ch.attacks, spec.attackId) : null;
    if (atk0 && atk0.broken) st.broken = true;
    if (HUD.flowRearm) HUD.flowRearm();
    showSetup();
  };

  // Skill Checks outside combat are the ones "Checking Again" is about
  const isSceneSkill = (ch, spec) => (spec.kind === 'skill' || spec.kind === 'handle') && !!spec.skillName && !(ch.combat && ch.combat.on);
  function bonusOf(spec) {
    const ch = cur();
    const statMod = spec.stat ? R.mod(ch, spec.stat) : 0;
    return (spec.untrained ? 0 : spec.rank || 0) + statMod + (spec.extra || 0) - R.checkPenalty(ch);
  }
  // Aiming (C&C p.27): with a Ranged attack, choose Disadvantage to add your Aiming Ranks; a hit deals +1d4 (+1d4 more at Rank 5)
  const RANGED = new Set(['Bow', 'Crossbow', 'Handgun', 'Javelin', 'Shotgun', 'Shuriken', 'Slingshot']); // "Ranged Attack" skills, C&C pp.25–26
  const aimRank = (spec) => (spec.kind === 'attack' && spec.ranged ? R.skillRank(cur(), 'Aiming') : 0);

  function showSetup() {
    const ch = cur(); const st = HUD.state.setup; const spec = st.spec;
    const f = +ch.floor || 1;
    const opts = optionsFor(spec);
    const os = opposedStat(spec.check);
    const card = (k) => {
      const d = D.DIFFICULTY[k];
      const on = st.against === k;
      let label = d.label; let help = d.help;
      if (k === 'opposed' && os) help = `Someone resists with their ${os}.`;
      if (k === 'unopposed' && spec.kind === 'throw') help = 'Throwing at a spot, not a foe.';
      const val = !d.needsNum ? d.calc(f, on ? +st.theirMod || 0 : 0) : null;
      return `<button class="opt" data-act="rs-against" data-v="${k}" aria-pressed="${on}">
        <span class="on">${esc(label)}${val != null && !d.needsMod ? ` • ${val}` : ''}</span>
        <span class="os">${esc(help)}${d.formula ? ` (${esc(d.formula.replace('Floor', 'Floor ' + f))})` : ''}</span></button>`;
    };
    const d = D.DIFFICULTY[st.against];
    const dc = difficulty(st);
    const nm = netMode(st);
    const ar = aimRank(spec);
    const b = bonusOf(spec) + (+st.bonus || 0) + (st.aim ? ar : 0);
    const extraInputs = [];
    if (d.needsMod) extraInputs.push(`<div class="inline"><span class="lbl">${st.against === 'evade' ? 'Their Dex Mod' : `Their ${os || 'relevant'} Mod`}</span>
      <div class="step"><button data-act="rs-mod" data-d="-1" aria-label="Lower">−</button><output>${st.theirMod == null ? '?' : st.theirMod}</output><button data-act="rs-mod" data-d="1" aria-label="Raise">+</button></div>
      <span class="hint">Ask your GM.</span></div>`);
    if (d.needsNum) extraInputs.push(`<label class="inline"><span class="lbl">Difficulty</span><input class="input num" type="number" inputmode="numeric" data-act-input="rs-num" value="${esc(st.gmNum)}" autofocus></label>`);
    if (['opposed', 'evade', 'mobatk'].includes(st.against)) extraInputs.push(`<div class="inline"><span class="lbl">Their edge</span><div class="seg">
      <button data-act="rs-edge" data-v="0" aria-pressed="${!+st.edge}">None</button><button data-act="rs-edge" data-v="5" aria-pressed="${+st.edge === 5}">Advantage +5</button><button data-act="rs-edge" data-v="-5" aria-pressed="${+st.edge === -5}">Disadvantage −5</button></div></div>`);
    const spend = [];
    if (spec.mana) spend.push(`${spec.mana} Mana (you have ${R.mana(ch)})`);
    if (spec.ammo) spend.push(`1 of your ${spec.ammo} (${HUD.countCarried(ch, spec.ammo)} left)`);
    if (spec.consume) spend.push(`1 of your ${spec.consume.n} (${HUD.countCarried(ch, spec.consume.n)} left)`);
    const goLabel = spec.kind === 'throw' ? 'Throw' : spec.mana ? `Cast (${spec.mana} Mana)` : spec.kind === 'attack' ? 'Attack' : 'Roll';
    M.open({
      title: spec.title,
      body: `<div class="roll-setup">
        ${st.locked ? `<div class="warn scene-lock" style="margin-bottom:14px"><b>${esc(spec.skillName)}: ${st.locked.deg === 'fumble' ? 'Critical' : 'Major'} Fail this scene.</b> You can’t try this Skill again until the scene changes (RfS p.15). <button class="btn ghost small" style="padding:0" data-act="rs-newscene">It’s a new scene</button></div>` : ''}
        ${st.broken ? `<div class="warn" style="margin-bottom:14px">This weapon broke on a Critical Fail (RfS p.31). Fix it with Repair, or use something else. <button class="btn ghost small" style="padding:0" data-act="rs-fixed">It’s fixed</button></div>` : ''}
        <div class="lbl dim">1. What are you rolling against?</div>
        <div class="opt-grid" style="margin-top:6px">${opts.map(card).join('')}</div>
        ${extraInputs.length ? `<div class="stack" style="margin-top:10px">${extraInputs.join('')}</div>` : ''}
        <div class="lbl dim" style="margin-top:16px">2. Advantage?</div>
        ${st.advFrom ? `<div class="ai-note adv-from" style="margin-top:6px"><b>Advantage from your Evade</b><div>${esc(st.advFrom)} gives Advantage on your next attack against that foe (RfS p.31). Attacking someone else? Choose Normal, and it waits for that foe.</div></div>` : ''}
        <div class="seg" style="margin-top:6px"><button data-act="rs-mode" data-v="1" aria-pressed="${st.mode === 1}">Advantage</button><button data-act="rs-mode" data-v="0" aria-pressed="${st.mode === 0}">Normal</button><button data-act="rs-mode" data-v="-1" aria-pressed="${st.mode === -1}">Disadvantage</button></div>
        ${nm.adv.length || nm.dis.length ? `<p class="hint" style="margin:6px 0 0">${nm.dis.length ? 'Disadvantage from ' + nm.dis.map(esc).join(', ') + '. ' : ''}${nm.adv.length && nm.dis.length ? 'They cancel out: you roll one d20.' : nm.mode < 0 ? 'Roll two d20s, keep the lower.' : nm.mode > 0 ? 'Roll two d20s, keep the higher.' : ''}</p>` : ''}
        ${ar ? `<label class="toggle" style="margin-top:10px"><input type="checkbox" data-act="rs-aim" ${st.aim ? 'checked' : ''}><span><b>Aim (Aiming Rank ${ar})</b><small>Roll at Disadvantage, add +${ar} to hit, and a hit deals +${ar >= 5 ? 2 : 1}d4</small></span></label>` : ''}
        <div class="lbl dim" style="margin-top:16px">3. Any other bonus?</div>
        <div class="inline" style="margin-top:6px"><div class="step"><button data-act="rs-bonus" data-d="-1" aria-label="Lower bonus">−</button><output>${sign(+st.bonus || 0)}</output><button data-act="rs-bonus" data-d="1" aria-label="Raise bonus">+</button></div><span class="hint">Tactics, cover, a GM call…</span></div>
        <div class="roll-sum"><span>d20 ${sign(b)}</span><span>${dc != null ? `vs <b>${dc}</b>` : 'vs ?'}</span></div>
        ${spend.length ? `<p class="hint" style="margin:0">Uses ${spend.map(esc).join(' and ')}.</p>` : ''}
        ${st.error ? `<div class="warn">${esc(st.error)}</div>` : ''}
      </div>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary dice" data-act="rs-go" ${st.locked ? 'disabled' : ''}>${esc(goLabel)}</button>`,
    });
  }

  // ---------- step 2: roll ----------
  function doRoll(reroll) {
    const ch = cur(); const st = HUD.state.setup; const spec = st.spec;
    if (!reroll && st.locked) return;
    // No Difficulty, no roll: nothing (Mana, ammo, a one-shot Debuff) is spent until the GM gives one
    if (!reroll && difficulty(st) == null) {
      st.error = D.DIFFICULTY[st.against].needsMod ? 'Ask your GM for their Mod first, then roll.' : 'Ask your GM for the Difficulty first, then roll.';
      showSetup();
      const inp = HUD.$('#modal [data-act-input="rs-num"]'); if (inp) inp.focus();
      return;
    }
    st.error = '';
    if (reroll && st.result) {
      if (st.result.advSet) ch.advNext = st.result.advPrev || null;
      if (st.result.lockSet) R.unlockSkill(ch, spec.skillName);
    }
    if (!reroll) {
      if (st.advFrom && st.mode === 1) ch.advNext = null;
      if (spec.mana) {
        if (R.hasDebuff(ch, 'Muted')) { st.error = 'You’re Muted, so no spells until it ends.'; showSetup(); return; }
        if (!R.spendMana(ch, spec.mana)) { st.error = `${spec.title} costs ${spec.mana} Mana and you have ${R.mana(ch)}.`; showSetup(); return; }
      }
      st.notes = [];
      if (spec.ammo) {
        const hit = HUD.takeOne(ch, spec.ammo);
        st.notes.push(hit ? `${hit.left} ${spec.ammo} left.` : `No ${spec.ammo} found in your Hotlist or Inventory. Check with your GM.`);
      }
      if (spec.consume) { const hit = HUD.takeOne(ch, spec.consume.n); if (hit) st.notes.push(`${hit.left} ${spec.consume.n} left.`); }
      if (spec.markSkill && !spec.untrained) { const sk = findById(ch.skills, spec.markSkill); if (sk && !sk.mark && R.canMark(sk)) { sk.mark = true; st.notes.push('Marked for advancement.'); } }
      if (spec.untrained && spec.skillName && !R.findSkill(ch, spec.skillName)) {
        if (ch.floor <= 2) {
          if (!(ch.untrained || []).includes(spec.skillName)) ch.untrained = (ch.untrained || []).concat(spec.skillName);
          st.notes.push(`${spec.skillName} is on your “Tried untrained” list (Crawler › Skills). At the end of this 2-hour block, you learn one Skill from that list at Rank 1 (RfS p.12).`);
        } else st.notes.push('On Floor 3 and deeper, trying a Skill untrained doesn’t teach it. That rule is for Floors 1–2 (RfS p.12).');
      }
      if (st.aim) { const am = R.findSkill(ch, 'Aiming'); if (am && !am.mark) { am.mark = true; st.notes.push('Aiming marked for advancement.'); } }
      const key = spec.kind === 'skill' || spec.kind === 'handle' ? (spec.check || 'skill') : spec.kind;
      remember[key] = st.against;
      if (HUD.flowDone) HUD.flowDone();
    }
    const nm = netMode(st);
    const r = R.checkFor(ch, { rank: spec.untrained ? 0 : spec.rank || 0, stat: spec.stat, extra: (spec.extra || 0) + (+st.bonus || 0) + (st.aim ? aimRank(spec) : 0), mode: nm.mode });
    // one-shot debuffs end after the roll
    const cleared = (ch.debuffs || []).filter((d) => { const def = R.debuffDef(d.n); return def && def.dis === 'next'; }).map((d) => d.n);
    cleared.forEach((n) => R.removeDebuff(ch, n));
    HUD.Store.save(ch);
    const dc = difficulty(st);
    const critFailOn = spec.critFailOn || 1;
    const natTag = r.nat === 20 ? 20 : r.nat <= critFailOn ? 1 : r.nat;
    const deg = dc != null ? R.degree(r.total, natTag, dc) : (r.nat === 20 ? D.DEGREES[0] : r.nat <= critFailOn ? D.DEGREES[1] : null);
    st.result = { r, dc, deg, cleared, intervene: 0, rerolled: !!reroll || (st.result && st.result.rerolled), mode: nm.mode };
    HUD.pushRoll(ch.id, `${spec.title}: ${r.total}${dc != null ? ` vs ${dc}` : ''}${deg ? ' • ' + deg.label : ''}`);
    showResult(true);
    HUD.render();
  }

  function recalc() {
    const st = HUD.state.setup; const res = st.result;
    const total = res.r.total + res.intervene;
    const critFailOn = st.spec.critFailOn || 1;
    const natTag = res.r.nat === 20 ? 20 : res.r.nat <= critFailOn ? 1 : res.r.nat;
    res.deg = res.dc != null ? R.degree(total, natTag, res.dc) : res.deg;
    return total;
  }

  function showResult(animate) {
    const ch = cur(); const st = HUD.state.setup; const spec = st.spec; const res = st.result;
    const total = recalc();
    const r = res.r; const deg = res.deg;
    const ctx = spec.kind === 'attack' || spec.kind === 'throw' ? 'attack' : spec.kind === 'evade' ? 'evade' : 'other';
    const rows = [
      [`d20${r.rolls.length > 1 ? ` (${r.mode > 0 ? 'Advantage' : 'Disadvantage'}: ${r.rolls.join(' & ')})` : ''}`, r.nat],
      r.rank ? ['Rank', sign(r.rank)] : null,
      spec.stat ? [`${HUD.cap(spec.stat)} Mod`, sign(r.statMod)] : null,
      r.extra ? ['Buffs & bonuses', sign(r.extra)] : null,
      r.pen ? ['Debuff penalties', sign(-r.pen)] : null,
      res.intervene ? ['Intervene', sign(res.intervene)] : null,
    ].filter(Boolean);
    const notes = (st.notes || []).slice();
    if (spec.untrained) notes.unshift('Untrained: Disadvantage and no Ranks.');
    if (res.cleared.length) notes.push(`${res.cleared.join(', ')} ended after this roll.`);
    const hit = deg ? ['crit', 'amazing', 'success'].includes(deg.k) : true;
    const canFavor = !res.rerolled && ch.aiFavor > 0 && r.nat !== 1;
    const canIntervene = !!(ch.combat && ch.combat.on) && spec.kind !== 'stat' && res.dc != null && !hit && !res.intervene && r.nat > (spec.critFailOn || 1);
    if (ctx === 'evade' && !spec.gmAtk) notes.push('Roll a separate Evade against each attack aimed at you. Evading an Area attack halves its damage.');
    const missedEvade = ctx === 'evade' && (!deg || !hit);
    let dirty = false;
    if (ctx === 'evade' && deg && ['crit', 'amazing'].includes(deg.k) && !res.advSet) {
      res.advPrev = ch.advNext || null; res.advSet = true; dirty = true;
      ch.advNext = { why: deg.k === 'crit' ? 'A Critical Hit on your Evade' : 'An Amazing Success on your Evade', at: Date.now() };
    }
    if (ctx === 'evade' && res.advSet) notes.push('Advantage is ready for your next attack against that foe (RfS p.31).');
    if (isSceneSkill(ch, spec) && deg && ['major', 'fumble'].includes(deg.k) && !res.lockSet) { R.lockSkill(ch, spec.skillName, deg.k); res.lockSet = true; dirty = true; }
    if (res.lockSet) notes.push(`You can’t try ${spec.skillName} again this scene (RfS p.15).`);
    if (dirty) HUD.Store.save(ch);
    // Attack Major and Critical Fails: the GM picks one consequence (RfS pp.30–31)
    const atk = spec.attackId ? findById(ch.attacks, spec.attackId) : null;
    const isWeapon = !!(atk && R.isWeaponSkill && R.isWeaponSkill(atk.skill));
    const conseq = ctx === 'attack' && deg && deg.k === 'major' ? [['drop', 'Dropped an item'], atk && atk.ammo ? ['reload', 'Need to reload'] : null, ['takedown', 'Take Down Debuff']]
      : ctx === 'attack' && deg && deg.k === 'fumble' ? [['friend', 'Hit a friend'], isWeapon ? ['broke', 'Weapon broke'] : null, ['stunned', 'Stunned Debuff']] : null;
    const conseqHTML = conseq ? (res.conseq
      ? `<p class="hint conseq-done" style="margin:8px 0 0">Applied: <b>${esc((conseq.filter(Boolean).find((c) => c[0] === res.conseq) || [])[1] || '')}</b>.</p>`
      : `<div class="conseq"><div class="lbl dim">Your GM picks one</div><div class="chips">${conseq.filter(Boolean).map(([k, t]) => `<button class="chip" data-act="rs-conseq" data-k="${k}">${esc(t)}</button>`).join('')}</div></div>`) : '';
    const showDamage = (ctx === 'attack') && (hit || res.dc == null || res.conseq === 'friend') && !(deg && deg.k === 'fumble' && res.conseq !== 'friend');
    const body = `<div class="roll-hero ${animate ? 'rolling' : ''}">${HUD.d20svg(r.nat)}<div>
        <div class="roll-total">${total}${res.dc != null ? `<span class="vs">vs ${res.dc}</span>` : ''}<small>${esc(spec.title)}</small></div>
        ${deg ? `<span class="roll-tag ${deg.k}">${esc(deg.label)}${deg.k === 'near' && deg.margin != null ? ` (missed by ${-deg.margin})` : ''}</span>` : `<span class="roll-tag">Tell your GM: ${total}</span>`}
      </div></div>
      ${deg && deg.fx ? `<div class="ai-note" style="margin-top:12px"><b>${esc(deg.label)}</b><div>${esc(deg.fx[ctx])}</div>${conseqHTML}</div>` : ''}
      <table class="breakdown">${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td>${total}</td></tr></table>
      ${notes.length ? `<p class="hint" style="margin-top:10px">${notes.map(esc).join(' ')}</p>` : ''}`;
    const ga = spec.gmAtk && HUD.attack && HUD.attack.find(spec.gmAtk) ? HUD.attack.find(spec.gmAtk) : null; // an attack the GM aimed at you (attacks.js)
    if (ga) HUD.attack.rolled(ga.id, deg, total, res.dc);
    const gaLine = ga ? `<div class="atk-out ${hit ? 'good' : 'bad'}">${HUD.attack.picHTML(ga.payload, 'ao-pic')}<b>${hit ? 'You Evade' : 'You get hit'}</b><span>${esc(HUD.attack.line(ch, ga.payload || {}, deg.k))}</span></div>` : '';
    const foot = [
      canFavor ? `<button class="btn" data-act="rs-favor">Reroll: 1 AI Favor</button>` : '',
      canIntervene ? `<button class="btn" data-act="rs-intervene">Ally Intervenes +1d6</button>` : '',
      showDamage ? `<button class="btn dice" data-act="rs-damage">Roll damage${res.conseq === 'friend' ? ' (on your friend)' : deg && deg.k === 'crit' ? ' (crit)' : deg && deg.k === 'amazing' ? ` (+F = +${+ch.floor || 1})` : ''}</button>` : '',
      missedEvade && !ga ? `<button class="btn attack" data-act="rs-take-hit">Take the hit</button>` : '',
      res.lockSet || ga ? '' : `<button class="btn" data-act="rs-again">New roll</button>`,
      `<button class="btn ${ga && !hit ? 'attack' : 'primary'}" data-act="modal-close">${ga && !hit ? 'Take the hit' : 'Done'}</button>`,
    ].join('');
    M.open({ title: spec.kind === 'attack' ? 'Attack' : spec.kind === 'throw' ? 'Throw' : spec.kind === 'evade' ? 'Evade' : 'Check', body: gaLine + body, foot,
      onClose: ga ? () => HUD.attack.closed(ga.id, res.deg, recalc(), res.dc) : null });
  }

  // ---------- damage ----------
  HUD.rollAttackDamage = function (atk, opts = {}) {
    const ch = cur();
    const res = R.rollDamage(ch, atk, opts);
    HUD.pushRoll(ch.id, `${atk.n} damage: ${res.total} ${atk.type || ''}${res.crit ? ' (crit)' : ''}`);
    showDamage(atk.n, atk.type, res, opts.effect ? `${opts.effect} applied. Check its conditions with your GM.` : '', `<button class="btn" data-act="atk-dmg" data-id="${atk.id}">Roll again</button>`);
  };
  HUD.rollBoomDamage = function (item, opts = {}) {
    const ch = cur(); const b = item.boom;
    const dd = R.parseDice(b.dice);
    const n = opts.crit ? dd.n * 2 : dd.n;
    const roll = R.roll(n, dd.d);
    const parts = [{ label: `${n}d${dd.d}`, rolls: roll.rolls, value: roll.total }];
    let total = roll.total;
    if (opts.amazingF) { total += opts.amazingF; parts.push({ label: 'Amazing Success +F', value: opts.amazingF }); }
    HUD.pushRoll(ch.id, `${item.n}: ${total} ${b.type}`);
    showDamage(item.n, b.type, { total, parts, crit: opts.crit }, `${b.area}. A successful Evade halves Area damage.${b.burns ? ' Anyone who loses an HB slot is Burned.' : ''}`, '');
  };
  // The die on the Damage pop-up shows what the base dice rolled (their sum when there are several)
  function dmgDie(res) {
    const p = (res.parts || []).find((x) => x.rolls && x.rolls.length);
    const v = p ? p.rolls.reduce((t, n) => t + n, 0) : res.total;
    return `<svg class="d20 dmg-die" viewBox="0 0 100 100" role="img" aria-label="${p ? `${esc(p.label)} rolled ${v}` : `${v} damage`}"><rect x="12" y="12" width="76" height="76" rx="6" fill="#F8A01E" stroke="#231F20" stroke-width="4"/><text x="50" y="${v > 99 ? 63 : 66}" text-anchor="middle" font-family="var(--f-display)" font-weight="800" font-size="${v > 99 ? 36 : 46}" fill="#231F20">${v}</text></svg>`;
  }
  function showDamage(name, type, res, note, extraFoot) {
    M.open({
      title: 'Damage',
      body: `<div class="roll-hero">${dmgDie(res)}
        <div><div class="roll-total">${res.total}<small>${esc(name)} • ${esc(type || '')}</small></div>${res.critX4 ? '<span class="roll-tag crit">Critical ×4 (Mantle of the Ash Cult)</span>' : res.crit ? '<span class="roll-tag crit">Critical: base dice doubled</span>' : ''}</div></div>
        <table class="breakdown">${res.parts.map((p) => `<tr><td>${esc(p.label)}${p.rolls && p.rolls.length > 1 ? ` <span class="muted">(${p.rolls.join(', ')})</span>` : ''}</td><td>${sign(p.value)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td>${res.total}</td></tr></table>
        ${note ? `<p class="hint" style="margin-top:8px">${esc(note)}</p>` : ''}
        <p class="hint">Tell your GM the total and damage type. They apply the target’s DR.</p>`,
      foot: `${extraFoot}<button class="btn primary" data-act="modal-close">Done</button>`,
    });
  }

  // ---------- actions ----------
  Object.assign(HUD.sheetActions, {
    'rs-against': (el) => { const st = HUD.state.setup; st.against = el.dataset.v; st.error = ''; showSetup(); },
    'rs-mod': (el) => { const st = HUD.state.setup; st.theirMod = (+st.theirMod || 0) + +el.dataset.d; showSetup(); },
    'rs-edge': (el) => { HUD.state.setup.edge = +el.dataset.v; showSetup(); },
    'rs-aim': (el) => { HUD.state.setup.aim = !!el.checked; showSetup(); },
    'rs-mode': (el) => { HUD.state.setup.mode = +el.dataset.v; showSetup(); },
    'rs-bonus': (el) => { const st = HUD.state.setup; st.bonus = (+st.bonus || 0) + +el.dataset.d; showSetup(); },
    'rs-go': () => doRoll(false),
    'rs-again': () => { const st = HUD.state.setup; st.result = null; st.error = ''; st.mode = 0; st.bonus = 0; showSetup(); },
    'rs-favor': () => {
      const ch = cur(); if (ch.aiFavor < 1) return;
      ch.aiFavor -= 1; R.log(ch, 'Spent 1 AI Favor on a reroll.');
      HUD.state.setup.result.rerolled = true;
      doRoll(true);
    },
    'rs-intervene': () => {
      const res = HUD.state.setup.result; const v = R.rng(6);
      res.intervene = v;
      HUD.pushRoll(HUD.state.charId, `Intervene: +${v}`);
      showResult(false);
    },
    'rs-damage': () => {
      const ch = cur(); const st = HUD.state.setup; const res = st.result; const spec = st.spec;
      const crit = res.deg && res.deg.k === 'crit';
      const amazingF = res.deg && res.deg.k === 'amazing' ? (+ch.floor || 1) : 0;
      if (spec.kind === 'throw' && spec.consume) { HUD.rollBoomDamage(spec.consume, { crit, amazingF }); return; }
      const atk = findById(ch.attacks, spec.attackId) || (HUD.state.tempAtk && HUD.state.tempAtk.id === spec.attackId ? HUD.state.tempAtk : null);
      if (atk) HUD.rollAttackDamage(atk, { crit, effect: spec.effect || null, amazingF, critX4: crit && !!R.gearFx(ch, 'critX4'), aim: st.aim ? aimRank(spec) : 0 });
    },
    'rs-newscene': () => { const ch = cur(); const st = HUD.state.setup; R.newScene(ch); HUD.Store.save(ch); st.locked = null; showSetup(); },
    'rs-fixed': () => { const ch = cur(); const st = HUD.state.setup; const atk = findById(ch.attacks, st.spec.attackId); if (atk) { atk.broken = false; R.log(ch, `${atk.n} repaired.`); } HUD.Store.save(ch); st.broken = false; HUD.render(); showSetup(); },
    'rs-conseq': (el) => {
      const ch = cur(); const st = HUD.state.setup; const res = st.result; const k = el.dataset.k; if (!res || res.conseq) return;
      const atk = findById(ch.attacks, st.spec.attackId); const nm = atk ? atk.n : st.spec.title;
      const msg = {
        drop: `Major Fail with ${nm}: dropped an item. Your GM says what and where (RfS p.31).`,
        reload: `Major Fail with ${nm}: you need to reload (RfS p.31).`,
        takedown: `Major Fail with ${nm}: Take Down Debuff (RfS p.31).`,
        friend: `Critical Fail with ${nm}: you hit a friend (RfS p.31).`,
        broke: `Critical Fail: ${nm} broke (RfS p.31). Repair can fix it.`,
        stunned: `Critical Fail with ${nm}: Stunned Debuff (RfS p.31).`,
      }[k];
      if (!msg) return;
      if (k === 'takedown') R.addDebuff(ch, 'Take Down', 'Major Fail on an attack');
      if (k === 'stunned') R.addDebuff(ch, 'Stunned', 'Critical Fail on an attack');
      if (k === 'broke' && atk) atk.broken = true;
      res.conseq = k; R.log(ch, msg);
      HUD.Store.save(ch); HUD.render();
      showResult(false);
    },
    'rs-take-hit': () => {
      const ch = cur(); const deg = HUD.state.setup.result.deg;
      HUD.state.dmgPreset = { double: deg && deg.k === 'fumble', plusF: deg && deg.k === 'major', injury: deg && deg.k === 'fumble' ? 'Major Injury' : deg && deg.k === 'major' ? 'Minor Injury' : '' };
      HUD.sheetActions.dmg();
      void ch;
    },
  });
  HUD.sheetInputActions['rs-num'] = (el) => {
    const st = HUD.state.setup; st.gmNum = el.value;
    const sum = HUD.$('#modal .roll-sum span:last-child');
    const dc = difficulty(st);
    if (sum) sum.innerHTML = dc != null ? `vs <b>${dc}</b>` : 'vs ?';
  };

  // ---------- entry points used by the sheet ----------
  HUD.lockedSkill = (ch, name) => {
    const s = R.findSkill(ch, name);
    if (!s || !s.locked) return false;
    HUD.toast(HUD.esc(s.locked), { title: `${HUD.esc(s.n)} is locked`, kind: 'bad' });
    return true;
  };
  HUD.rollSkill = function (sk) {
    const ch = cur();
    if (HUD.lockedSkill(ch, sk.n)) return;
    const def = D.find(sk.n);
    HUD.prepRoll({ kind: 'skill', title: sk.n, skillName: sk.n, rank: R.skillRank(ch, sk.n), stat: sk.stat, check: sk.check, markSkill: sk.id, critFailOn: def && def.critFailOn });
  };
  HUD.rollUntrained = function (name) {
    const def = D.find(name);
    if (def && def.atk) {
      // An attack Skill tried untrained still deals its base damage (C&C p.22: "0–4 Ranks")
      const atk = R.attackFromCatalog(name); atk.id = 'tmp-' + R.uid(); HUD.state.tempAtk = atk;
      HUD.prepRoll({ kind: 'attack', title: `${name} (untrained)`, attackId: atk.id, skillName: name, rank: 0, stat: atk.hit, check: 'Evade', untrained: true, ranged: RANGED.has(name), ammo: atk.ammo || '' });
      return;
    }
    HUD.prepRoll({ kind: def && def.atk ? 'attack' : 'skill', title: `${name} (untrained)`, skillName: name, rank: 0, stat: def ? def.stat : null, check: def ? def.check : 'Unopposed', untrained: true, critFailOn: def && def.critFailOn });
  };
  HUD.rollStat = function (k) {
    HUD.prepRoll({ kind: 'stat', title: `${D.STATS.find((s) => s.k === k).name} check`, rank: 0, stat: k });
  };
  HUD.rollEvade = function (from) {
    const ch = cur();
    const dodge = R.findSkill(ch, 'Dodge');
    HUD.prepRoll({ kind: 'evade', title: from ? `Evade: ${from.from}` : 'Evade', gmNum: from ? from.toHit : null, gmAtk: from ? from.id : null, rank: 0, stat: R.hasDebuff(ch, 'Woozy') ? null : 'dex', extra: R.evadeBuffs(ch), markSkill: dodge && dodge.rank < 5 ? dodge.id : null });
  };
  HUD.rollAttack = function (atk) {
    const ch = cur();
    if (HUD.lockedSkill(ch, atk.skill || atk.n)) return;
    const def = D.find(atk.skill);
    const effect = HUD.sheet.ui.effect[atk.id] || '';
    const sk = R.findSkill(ch, atk.skill || atk.n);
    const fx = effect ? R.findSkill(ch, effect) : null;
    const woozy = R.hasDebuff(ch, 'Woozy') && atk.hit === 'dex';
    const fixed = atk.fixedRank != null; // a scroll or a gear Spell casts at its own Rank, with no Mana (RfS p.49)
    HUD.prepRoll({
      kind: 'attack', title: `${atk.n}${effect ? ' + ' + effect : ''}`, attackId: atk.id, effect,
      rank: R.attackRank(ch, atk), stat: woozy ? null : atk.hit, extra: +atk.hitBonus || 0,
      forceDis: def && def.atk && def.atk.disadv ? `${def.n} always rolls at Disadvantage` : '',
      markSkill: fixed ? null : fx ? fx.id : sk ? sk.id : null,
      untrained: !fixed && !sk && !R.gearSkillBonus(ch, atk.skill || atk.n) && !R.gearSkillFloor(ch, atk.skill || atk.n), skillName: atk.skill,
      mana: !fixed && def && def.kind === 'spell' ? +atk.mana || 0 : 0,
      ammo: atk.ammo || '',
      ranged: RANGED.has(atk.skill),
    });
  };
  HUD.rollThrow = function (item) {
    const ch = cur();
    const sk = R.findSkill(ch, 'Throwing');
    HUD.prepRoll({ kind: 'throw', title: `Throw ${item.n}`, rank: sk ? R.skillRank(ch, 'Throwing') : 0, stat: 'str', untrained: !sk, skillName: 'Throwing', markSkill: sk ? sk.id : null, consume: item });
  };
  HUD.rollHandling = function (item) {
    const ch = cur(); const name = item.boom.handle;
    const sk = R.findSkill(ch, name);
    HUD.prepRoll({ kind: 'handle', title: `${name}: ${item.n}`, rank: sk ? R.skillRank(ch, name) : 0, stat: 'int', check: 'Unopposed', untrained: !sk, skillName: name, markSkill: sk ? sk.id : null, critFailOn: item.boom.critFailOn ? (R.skillRank(ch, name) >= 5 ? item.boom.critFailOn - 1 : item.boom.critFailOn) : undefined });
  };
})(window);
