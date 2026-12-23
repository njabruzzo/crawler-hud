/* Crawler HUD — character creation, following the 10 steps in Crawlers & Customization pp.4–19. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign } = HUD;
  const R = root.Rules;
  const D = root.DCC;
  const KEY = 'hud.draft';

  const STEPS = [
    { k: 'who', label: 'Who you were', book: 'pp.4–5' },
    { k: 'bg', label: 'Backgrounds', book: 'pp.5–11' },
    { k: 'combat', label: 'Weapon', book: 'pp.12–13' },
    { k: 'stats', label: 'Stats', book: 'pp.13–14' },
    { k: 'hud', label: 'Health & HUD', book: 'pp.14–16' },
    { k: 'story', label: 'Traumas', book: 'pp.16–18' },
    { k: 'stuff', label: 'Starting stuff', book: 'pp.18–19' },
    { k: 'review', label: 'Review', book: 'p.19' },
  ];

  const W = HUD.wizard = {
    d: null,
    blank() {
      return {
        step: 0, start: 1, isAnimal: false, name: '', species: '', size: 4, crawlerNo: randomCrawlerNo(), portrait: 'none',
        bg: {}, combat: { mode: 'weapon', skill: '', label: '' },
        statMethod: 'array', stats: { str: null, int: null, con: null, dex: null, cha: null }, rolled: null,
        trauma: '', loose: '', regret: '', avoid: '', clothes: '', item: '', weird: '', ammo: '', bgWpn: {}, bgAmmo: {},
      };
    },
    start(fresh) {
      const saved = HUD.Store.LS.get(KEY, null);
      this.d = !fresh && saved ? saved : this.blank();
      this.save();
    },
    hasDraft() { return !!HUD.Store.LS.get(KEY, null); },
    save() { HUD.Store.LS.set(KEY, this.d); },
    discard() { HUD.Store.LS.del(KEY); this.d = null; },
    stages() { return D.BACKGROUNDS[this.d.isAnimal ? 'animal' : 'human']; },
    bgSkills(exceptStage) {
      const out = [];
      this.stages().forEach((st) => {
        if (st.key === exceptStage) return;
        const b = this.d.bg[st.key];
        if (b) (b.picks || []).forEach((n) => out.push(n));
      });
      return out;
    },
    combatOptionsTaken() { return this.bgSkills(null); },
    // which other stage already holds this skill (C&C p.6: one background per skill)
    bgOwner(skill, exceptStage) {
      return this.stages().find((st) => st.key !== exceptStage && ((this.d.bg[st.key] || {}).picks || []).includes(skill)) || null;
    },
    bgFree(st, opt) { return opt.skills.filter((s) => !this.bgOwner(s.n, st.key)).length; },
  };

  function randomCrawlerNo() {
    const [lo, hi] = D.CRAWLER_NO_RANGE;
    return String(lo + Math.floor(Math.random() * (hi - lo + 1)));
  }
  const statName = (k) => D.STATS.find((s) => s.k === k).name;

  // ---------- validation ----------
  function stepIssue(i) {
    const d = W.d;
    const k = STEPS[i].k;
    if (k === 'who') {
      if (!d.name.trim()) return 'Give your crawler a name.';
      if (d.isAnimal && !d.species.trim()) return 'What kind of animal are you?';
    }
    if (k === 'bg') {
      for (const st of W.stages()) {
        const b = d.bg[st.key];
        if (!b || b.opt == null) return `Choose a ${st.label.toLowerCase()} background.`;
        if ((b.picks || []).length !== 2) {
          const o = st.options[b.opt];
          return W.bgFree(st, o) < 2
            ? `${o.name} only has ${W.bgFree(st, o)} skill you don’t already have. Tap “Move here” on one, or change a background.`
            : `Pick two ${st.label.toLowerCase()} skills.`;
        }
      }
    }
    if (k === 'combat') {
      if (!d.combat.skill) return 'Choose a weapon, an attack spell, or a hand-to-hand style.';
      if (W.combatOptionsTaken().includes(d.combat.skill)) return `You already have ${d.combat.skill} from a background. No double-dipping.`;
    }
    if (k === 'stats') {
      const vals = D.STATS.map((s) => d.stats[s.k]);
      if (vals.some((v) => !(v >= 1))) return d.statMethod === 'roll' ? 'Roll your stats.' : 'Set all five stats.';
      if (vals.some((v) => v < 2 || v > 6)) return 'Starting stats are 2 to 6: the standard array, or 1d6 rerolling 1s.';
      if (d.statMethod === 'array' && [...vals].sort().join() !== R.STANDARD_ARRAY.join()) return 'Use each of 2, 3, 4, 5, and 6 once.';
      if (d.combat.mode === 'spell' && d.stats.int < 4) return 'Attack spells need Intelligence 4 or higher. Raise Int or pick a different weapon.';
    }
    return '';
  }
  function firstIssue() {
    for (let i = 0; i < STEPS.length - 1; i++) { const m = stepIssue(i); if (m) return { i, m }; }
    return null;
  }

  // ---------- views ----------
  W.view = function () {
    const d = W.d;
    const s = STEPS[d.step];
    const body = ({ who: vWho, bg: vBg, combat: vCombat, stats: vStats, hud: vHud, story: vStory, stuff: vStuff, review: vReview })[s.k]();
    const issue = stepIssue(d.step);
    const last = d.step === STEPS.length - 1;
    return `
      <header class="appbar wiz-bar"><div class="appbar-in">
        <button class="icon-btn" data-act="wz-exit" aria-label="Leave character creation">${HUD.icon.back}</button>
        <div class="wb-t"><span class="wb-k">New crawler</span><span class="wb-s">Step ${d.step + 1} of ${STEPS.length}</span></div>
        <span class="wb-src">C&amp;C ${esc(s.book)}</span></div>
        <nav class="progress" aria-label="Creation steps">${STEPS.map((st, i) => `<button data-act="wz-go" data-step="${i}" class="${i === d.step ? 'now' : i < d.step && !stepIssue(i) ? 'done' : ''}" ${i === d.step ? 'aria-current="step"' : ''} aria-label="Step ${i + 1}: ${esc(st.label)}" title="${esc(st.label)}"><i></i><span>${esc(st.label)}</span></button>`).join('')}</nav>
      </header>
      <main class="page no-tabs stack wiz-page">
        <h1 class="head">${esc(s.label)}</h1>
        ${body}
        <div class="wiz-nav">
          ${d.step === 0 ? '<button class="btn" data-act="wz-exit">Cancel</button>' : '<button class="btn" data-act="wz-back">Back</button>'}
          ${last
            ? `<button class="btn primary" data-act="wz-create">Enter the dungeon</button>`
            : `<button class="btn primary next" data-act="wz-next" ${issue ? `aria-describedby="wz-issue"` : ''}><span class="nk">Next</span><span class="ns">${esc(STEPS[d.step + 1].label)}</span></button>`}
        </div>
        ${issue && !last ? `<p class="hint" id="wz-issue">${esc(issue)}</p>` : ''}
      </main>`;
  };

  function vWho() {
    const d = W.d;
    const sizeOpts = D.SIZES.map((z) => `<option value="${z.v}" ${+d.size === z.v ? 'selected' : ''}>${z.v} – ${z.name} (${z.eg})</option>`).join('');
    return `
      <div class="ai-note"><b>Crawler interface</b><div>You’re you, or someone you invent. You’re human unless your GM agrees one crawler can be an animal, which costs that crawler their starting AI Favor.</div></div>
      <div class="box"><div class="inner">
        <div class="field"><span class="lbl">Where your crawl starts</span>
          <div class="seg" role="group" aria-label="Where your crawl starts">
            <button class="wz-start" data-act="wz-start" data-v="1" aria-pressed="${+d.start !== 3}" aria-label="Start on Floor 1 as a Level 1 crawler"><span class="tag-row">${HUD.floorTag(1)}${HUD.lvlTag(1)}</span><small>Start of the dungeon</small></button>
            <button class="wz-start" data-act="wz-start" data-v="3" aria-pressed="${+d.start === 3}" aria-label="Start on Floor 3 as a Level 10 crawler"><span class="tag-row">${HUD.floorTag(3)}${HUD.lvlTag(10)}</span><small>Core p.115</small></button>
          </div>
          <span class="hint">${+d.start === 3 ? 'Core p.115: build your crawler as on the First Floor. When you finish, the app puts you on <b>Floor 3</b> (the Third Floor) as a <b>Level 10</b> crawler, rolls your Skill boosts (+2d4 to your main attack, +1d4 to each other Skill, max 10) and your AI Favor, and gives you 27 Stat points. Level up then walks you through Tutorial Experiences, Acquired Loot, Popularity, Race, and Class.' : '<b>Floor 1</b>, the first Tutorial Floor (C&amp;C), as a <b>Level 1</b> crawler. Race and Class come when you reach Floor 3, the Third Floor. <button class="btn ghost" style="padding:0;min-height:44px" data-act="lvf-help">Level vs Floor</button>'}</span></div>
        <div class="field"><span class="lbl">Crawler type</span>
          <div class="seg" role="group" aria-label="Crawler type">
            <button data-act="wz-type" data-v="human" aria-pressed="${!d.isAnimal}">Human</button>
            <button data-act="wz-type" data-v="animal" aria-pressed="${d.isAnimal}">Animal</button>
          </div></div>
        <label class="field"><span class="lbl">Name</span><input class="input" data-wz="name" value="${esc(d.name)}" placeholder="First name becomes your crawler name" autocomplete="off" ${d.name ? '' : 'autofocus'}></label>
        ${d.isAnimal ? `
          <label class="field"><span class="lbl">Species</span><input class="input" data-wz="species" value="${esc(d.species)}" placeholder="Cat, dog, raccoon…"></label>
          <label class="field"><span class="lbl">Size (C&amp;C Table 10)</span><select class="input" data-wz="size" data-num="1">${sizeOpts}</select></label>
          <p class="hint">Animal crawlers give up their starting AI Favor and start with an <b>Enhanced Pet Biscuit</b> in Inventory: eat it and you can speak (C&amp;C p.5).</p>` : ''}
        <div class="field"><span class="lbl">Crawler number</span>
          <div class="inline"><input class="input" data-wz="crawlerNo" inputmode="numeric" value="${esc(d.crawlerNo)}" style="max-width:200px">
          <button class="btn small dice" data-act="wz-crawlerno">Random</button></div>
          <span class="hint">Pick anything from 500,000 to 12,900,000 so you don’t collide with crawlers from the books.</span></div>
      </div></div>
      <div class="box"><div class="bar">Portrait</div><div class="inner">
        <div class="inline" style="align-items:flex-start">
          <button class="portrait-btn" data-act="wz-portrait" aria-label="Change portrait" style="width:96px;height:96px">${HUD.portrait(d.portrait, d.isAnimal)}</button>
          <div style="flex:1;min-width:180px"><p class="small">Choose one of the premade crawlers, or upload a photo or drawing.</p>
          <button class="btn small" data-act="wz-portrait">Choose portrait</button></div>
        </div>
      </div></div>`;
  }

  function vBg() {
    const d = W.d;
    return `<p class="small">Choose a background for each stage of life (or roll for it), then keep two of its three skills. No double-dipping: a skill can only come from one background. <b>To see what a skill does</b>, tap its <b>?</b>, hover over its name, or press and hold it.</p>
      <div class="ai-note rank-note"><b>What higher Ranks give you</b><div>Every Rank adds +1 to that skill’s rolls. At <b>Rank 5</b> each skill gains the Upgrade shown under it, with how many Ranks away you’d start. Ranks 1–4 can go up every 2 hours of play; from Rank 5 it’s once per floor (C&amp;C p.42). Upgrades also come at Ranks 10 and 15, but they only switch on at the Third Floor and the Tutorial Floors books don’t list them (C&amp;C pp.20–21).</div></div>`
      + W.stages().map((st) => {
        const b = d.bg[st.key] || {};
        const taken = W.bgSkills(st.key);
        const opts = st.options.map((o, i) => `<button class="opt" data-act="wz-bg-opt" data-stage="${st.key}" data-i="${i}" aria-pressed="${b.opt === i}">
            <span class="num">${i + 1}</span><span class="on">${esc(o.name)}</span><span class="os">${o.skills.map((s) => HUD.skSpan(s.n)).join(', ')}</span>${W.bgFree(st, o) < 2 && b.opt !== i ? `<span class="os warn">Only ${W.bgFree(st, o)} new skill${W.bgFree(st, o) === 1 ? '' : 's'}: you have the rest</span>` : ''}</button>`).join('');
        const chosen = b.opt != null ? st.options[b.opt] : null;
        const showAll = !chosen || b.open;
        const stuck = chosen && W.bgFree(st, chosen) < 2 && (b.picks || []).length < 2;
        const picks = chosen ? `${stuck ? `<div class="ai-note bad"><b>No double-dipping (C&amp;C p.6)</b><div>You already have ${3 - W.bgFree(st, chosen)} of ${esc(chosen.name)}’s skills from other backgrounds, and a skill can only come from one. Tap <b>Move here</b> to take one at Rank ${st.rank} instead (you’ll pick a replacement in the other background), or tap <b>Change</b> for a different ${esc(st.label.toLowerCase())} background.</div></div>` : ''}
          <div class="picks" role="group" aria-label="${esc(st.label)} skills">${chosen.skills.map((s) => {
          const owner = W.bgOwner(s.n, st.key);
          const meta = `${s.stat ? HUD.cap(s.stat) : 'Passive'} • Rank ${st.rank}`;
          if (owner) return `<div class="pick taken"><span class="pick-x" aria-hidden="true"></span>
            <span class="pn"${HUD.sk(s.n)}>${esc(s.n)}</span>${HUD.tipBtn(s.n)}<span class="muted small">${meta} • yours from ${esc(owner.label)} at Rank ${owner.rank}</span>
            <button class="btn small" data-act="wz-bg-move" data-stage="${st.key}" data-skill="${esc(s.n)}">Move here</button><span class="pick-up">${HUD.rankRows(s.n, owner.rank, false)}</span></div>`;
          const on = (b.picks || []).includes(s.n);
          return `<label class="pick"><input type="checkbox" data-act="wz-bg-pick" data-stage="${st.key}" data-skill="${esc(s.n)}" ${on ? 'checked' : ''}>
            <span class="pn"${HUD.sk(s.n)}>${esc(s.n)}</span><span class="muted small">${meta}</span>${HUD.tipBtn(s.n)}<span class="pick-up">${HUD.rankRows(s.n, st.rank, false)}</span></label>`;
        }).join('')}</div>` : '';
        return `<section class="box"><div class="bar">${esc(st.label)} — Rank ${st.rank}<span class="bar-act"><button data-act="wz-bg-roll" data-stage="${st.key}">Roll 1d${st.die}</button></span></div>
          <div class="inner">${showAll
            ? `<div class="opt-grid">${opts}</div>`
            : `<div class="bg-chosen"><div class="opt" aria-pressed="true" style="cursor:default"><span class="num">${b.opt + 1}</span><span class="on">${esc(chosen.name)}</span><span class="os">${chosen.skills.map((s) => HUD.skSpan(s.n)).join(', ')}</span></div>
               <button class="btn small" data-act="wz-bg-change" data-stage="${st.key}">Change</button></div>`}${picks}</div></section>`;
      }).join('');
  }

  function weaponCard(skill, extra, taken, effect) {
    const def = D.find(skill);
    const a = def.atk;
    const sel = W.d.combat.skill === def.n;
    const off = taken.includes(def.n);
    return `<button class="opt" data-act="wz-combat-skill" data-skill="${esc(def.n)}"${HUD.sk(def.n)} aria-pressed="${sel}" ${off ? 'disabled title="Already from a background"' : ''}>
      <span class="on">${esc(def.n)}</span>
      <span class="os">${a.dice}${a.dmg ? ' + ' + HUD.cap(a.dmg) : ''} ${esc(a.type)} • ${esc(a.range)}${a.twoHands ? ' • two hands' : ''}${extra ? ' • ' + extra : ''}${off ? ' • already yours' : ''}</span>
      <span class="pick-up">${HUD.rankRows(def.n, 3, false)}${effect ? `<span class="rk-sub">${esc(effect)}</span>${HUD.rankRows(effect, 3, false)}` : ''}</span></button>`;
  }

  function vCombat() {
    const d = W.d;
    const c = d.combat;
    const taken = W.combatOptionsTaken();
    const base = d.isAnimal ? 'Slice Attack' : 'Unarmed Combat';
    let body = '';
    if (c.mode === 'weapon') {
      const groups = D.WEAPON_GROUPS.slice();
      if (d.isAnimal) groups.unshift('Natural');
      body = groups.map((g) => `<div class="group-head">${g === 'Natural' ? 'Natural weapons' : g + ' weapons'}</div><div class="opt-grid">${
        D.SKILLS.filter((s) => s.kind === 'attack' && s.group === g && s.n !== 'Slice Attack' && !s.core).map((s) => weaponCard(s.n, '', taken)).join('')}</div>`).join('')
        + (isNatural() ? `<p class="hint" style="margin-top:12px">${esc(c.skill)} is part of you: there’s nothing to carry, and nothing can take it away.</p>` : (c.skill ? `<div class="group-head">What is your ${esc(c.skill)}, really?</div><div class="chips">${root.Equipment.LIST.filter((it) => it.cat === 'weapon' && it.skill === c.skill)
            .map((it) => `<button class="chip ${c.eq === it.id ? 'buff' : ''}" data-act="wz-weapon-variant" data-id="${it.id}" aria-pressed="${c.eq === it.id}">${esc(it.n)}</button>`).join('')}</div>` : '')
        + `<label class="field" style="margin-top:12px"><span class="lbl">Name it (optional)</span>
          <input class="input" data-wz="combat.label" value="${esc(c.label)}" placeholder="e.g. Tire Iron, works like a Club"></label>
          ${d.isAnimal && c.skill ? '<p class="hint">The book lets an animal take any weapon Skill. How you carry and swing it (jaws, paws, a harness) is between you and your GM.</p>' : ''}`);
    } else if (c.mode === 'spell') {
      body = `<div class="opt-grid">${D.STARTING_SPELLS.map((n) => {
        const s = D.find(n);
        return weaponCard(n, `${s.mana} Mana`, taken);
      }).join('')}</div><div class="ai-note" style="margin-top:12px"><b>Spellcaster kit</b><div>Set Intelligence to 4 or more. You also get 5 Standard Mana Potions in one Hotlist slot.</div></div>`;
    } else {
      body = `<div class="opt-grid">${D.HAND_TO_HAND.map((h) => weaponCard(h.skill, 'with ' + h.effect, taken, h.effect)).join('')}</div>
        <div class="ai-note" style="margin-top:12px"><b>New Achievement!</b><div>Walking in unarmed earns a Bronze Weapon Box from your GM, holding the weapon you should have brought, with a catch.</div></div>`;
    }
    return `
      <div class="box"><div class="inner"><span class="lbl">Every ${d.isAnimal ? 'animal' : 'human'} crawler starts with</span><div class="t" style="font:700 20px var(--f-label)">${base} — Rank 3</div>
        <span class="pick-up">${HUD.rankRows(base, 3, false)}</span>
        <p class="small muted" style="margin:8px 0 0">Your second combat skill also starts at Rank 3, two Ranks from the Rank 5 Upgrade shown on each choice below.</p></div></div>
      <div class="seg" role="group" aria-label="Second combat skill">
        <button data-act="wz-combat-mode" data-v="weapon" aria-pressed="${c.mode === 'weapon'}">Weapon</button>
        <button data-act="wz-combat-mode" data-v="spell" aria-pressed="${c.mode === 'spell'}">Attack spell</button>
        <button data-act="wz-combat-mode" data-v="h2h" aria-pressed="${c.mode === 'h2h'}">${d.isAnimal ? 'No weapon' : 'Hand-to-hand'}</button>
      </div>
      ${body}`;
  }

  function vStats() {
    const d = W.d;
    const m = d.statMethod;
    let body = '';
    if (m === 'array') {
      const used = D.STATS.map((s) => d.stats[s.k]);
      body = `<p class="small">Place 2, 3, 4, 5, and 6, once each. Tapping a number another stat already has swaps them.</p><div class="array-grid">${D.STATS.map((s) => {
        const v = d.stats[s.k];
        return `<div class="array-row"><span class="sn">${s.name}</span><div class="vals" role="group" aria-label="${s.name}">${R.STANDARD_ARRAY.map((n) =>
          `<button data-act="wz-array" data-stat="${s.k}" data-v="${n}" aria-pressed="${v === n}" class="${v !== n && used.includes(n) ? 'used' : ''}">${n}</button>`).join('')}</div>
          <span class="modtag">${v ? sign(R.statMod(v)) : '—'}</span></div>`;
      }).join('')}</div>`;
    } else if (m === 'roll') {
      const r = d.rolled;
      body = `<p class="small">Roll 1d6 for each stat in order, Strength to Charisma, rerolling 1s. What you roll is what you get. No swapping.</p>
        <div class="array-grid">${D.STATS.map((s) => {
          const rr = r && r[s.k];
          return `<div class="array-row"><span class="sn">${s.name}</span><div>${rr ? rr.tries.map((t, i) => `<span class="die-face ${i < rr.tries.length - 1 ? 'rerolled' : ''}">${t}</span>`).join('') : '<span class="muted">—</span>'}</div>
            <span class="modtag">${rr ? sign(R.statMod(rr.value)) : '—'}</span></div>`;
        }).join('')}</div>
        <div class="btn-row" style="margin-top:12px">${r
          ? `<span class="hint">Rolled. Ask your GM before rolling again.</span><button class="btn small ghost" data-act="wz-roll-stats" data-again="1">Roll again</button>`
          : `<button class="btn dice" data-act="wz-roll-stats">Roll all five</button>`}</div>`;
    } else {
      body = `<p class="small">Rolling real dice? Roll 1d6 for each Stat in order, Strength first, rerolling any 1s. No swapping afterward (C&amp;C p.14).</p>
        <div class="array-grid">${D.STATS.map((s) => {
          const v = d.stats[s.k];
          return `<label class="array-row"><span class="sn">${s.name}</span><input class="input num" type="number" min="2" max="6" inputmode="numeric" data-wz="stats.${s.k}" data-num="1" value="${v || ''}" aria-label="${s.name} (2 to 6)">
            <span class="modtag">${v ? sign(R.statMod(v)) : '—'}</span></label>`;
        }).join('')}</div>`;
    }
    const warn = d.combat.mode === 'spell' && d.stats.int && d.stats.int < 4
      ? `<div class="warn">Your attack spell needs Intelligence 4 or higher.</div>` : '';
    return `
      <div class="seg" role="group" aria-label="How to set stats">
        <button data-act="wz-stat-method" data-v="array" aria-pressed="${m === 'array'}">Standard array</button>
        <button data-act="wz-stat-method" data-v="roll" aria-pressed="${m === 'roll'}">Roll in app</button>
        <button data-act="wz-stat-method" data-v="manual" aria-pressed="${m === 'manual'}">I rolled real dice</button>
      </div>
      ${body}${warn}
      <p class="hint">The Mod (C&amp;C Table 9) is what you add to rolls. It comes from your Enhanced stat, which starts equal to Unenhanced.</p>`;
  }

  function vHud() {
    const d = W.d;
    const st = d.stats;
    if (!st.con || !st.int || !st.dex) return `<div class="warn">Finish your stats first.</div>`;
    const con = R.statMod(st.con);
    const slots = Array.from({ length: 10 }, (_, i) => `<span class="slot" style="cursor:default">${con}</span>`).join('');
    const pcts = Array.from({ length: 10 }, (_, i) => `<span>${(i + 1) * 10}%</span>`).join('');
    const size = D.SIZES.find((z) => z.v === +d.size) || D.SIZES[3];
    return `
      <div class="ai-note"><b>Interface calibrated</b><div>These come straight from your stats. You don’t need to do anything here.</div></div>
      <div class="hb"><div class="hb-slots">${slots}</div><div class="hb-pcts">${pcts}</div></div>
      <p class="small">Health Bar: 10 slots, each worth your Con Mod (${con}), so ${con * 10} Health in all. You lose a slot for every ${con} damage; anything left over that doesn’t fill a slot is ignored (C&amp;C p.15, RfS p.41).</p>
      <div class="tiles">
        <div class="tile"><span class="v">${sign(R.statMod(st.dex))}</span><span class="k">Evade (d20 + Dex Mod)</span></div>
        <div class="tile"><span class="v">${st.int}</span><span class="k">Max Mana</span></div>
        <div class="tile"><span class="v">20</span><span class="k">Move (ft)</span></div>
        <div class="tile"><span class="v">10</span><span class="k">Step (ft)</span></div>
        <div class="tile"><span class="v">${d.isAnimal ? 0 : 1}</span><span class="k">AI Favor</span></div>
        <div class="tile"><span class="v">${d.isAnimal ? size.v : 4}</span><span class="k">Size (${d.isAnimal ? size.name : 'Medium'})</span></div>
      </div>
      <div class="box"><div class="inner">
        <span class="lbl">Starting spell</span><div style="font:700 19px var(--f-label)">Heal — Interrupt, 2 Mana, heals 2 slots, self only</div>
        <p class="small muted" style="margin:4px 0 0">It goes in Hotlist slot 1. Popularity starts on the Second Floor.</p>
      </div></div>`;
  }

  function storyBlock(key, label, list, help) {
    const d = W.d;
    const opts = list.map((t, i) => `<option value="${i}" ${d[key] === t ? 'selected' : ''}>${i + 1}. ${esc(t)}</option>`).join('');
    return `<section class="box"><div class="bar">${label}<span class="bar-act"><button data-act="wz-story-roll" data-k="${key}">Roll 1d12</button></span></div><div class="inner">
      <p class="small muted">${help}</p>
      <label class="field"><span class="lbl">Pick one</span><select class="input" data-act-change="wz-story-pick" data-k="${key}"><option value="">Choose…</option>${opts}</select></label>
      <label class="field"><span class="lbl">Or write your own</span><textarea class="input" data-wz="${key}" rows="2">${esc(d[key])}</textarea></label>
    </div></section>`;
  }
  function vStory() {
    return `<div class="ai-note"><b>Initial scan complete</b><div>These tell your GM what stories you want to tell. Use the last box for anything you don’t want coming up at the table.</div></div>`
      + storyBlock('trauma', 'Past trauma', D.TRAUMAS, 'The worst thing that ever happened to you, or what you fear most.')
      + storyBlock('loose', 'Loose end', D.LOOSE_ENDS, 'What you left unfinished that still haunts you.')
      + storyBlock('regret', 'Regret', D.REGRETS, 'Something you did, or didn’t do, before the collapse.')
      + `<label class="field box" style="padding:12px"><span class="lbl">Keep off the table (shared with your GM)</span><textarea class="input" data-wz="avoid" rows="2" placeholder="Topics you don’t want in your story">${esc(W.d.avoid)}</textarea></label>`;
  }

  // Back Claw and Bite are part of an animal crawler, not something it carries
  const isNatural = () => W.d.combat.mode === 'weapon' && !!W.d.combat.skill && (D.find(W.d.combat.skill) || {}).group === 'Natural';
  function weaponLabel() {
    const c = W.d.combat;
    if (!c.skill) return '';
    if (c.mode === 'weapon') return c.label ? `${c.label} (${c.skill})` : c.skill;
    if (c.mode === 'spell') return `${c.skill} spell`;
    return W.d.isAnimal ? 'No weapon' : 'Bare hands';
  }
  // Weapon skills from your backgrounds, other than the weapon you chose in step 3.
  // House rule (chosen by the group): each one comes with its weapon.
  function bgWeaponSkills() {
    const E = root.Equipment;
    const main = W.d.combat.mode === 'weapon' ? W.d.combat.skill : '';
    return [...new Set(buildSkills().map((x) => x.n))].filter((n) => E.WEAPON_SKILLS.includes(n) && n !== main);
  }
  // one-tap chips: the book's example for each part of your starting stuff
  function partChips(key, list) {
    const cur = W.d[key] || '';
    return `<div class="chips part-chips" role="group" aria-label="Book examples">${list.map((v) => `<button type="button" class="chip ${cur === v ? 'buff' : ''}" data-act="wz-part" data-k="${key}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(v)}</button>`).join('')}</div>`;
  }

  function vStuff() {
    const d = W.d;
    const E = root.Equipment;
    d.bgWpn = d.bgWpn || {}; d.bgAmmo = d.bgAmmo || {};
    const extra = bgWeaponSkills();
    const needsAmmo = d.combat.mode === 'weapon' && E.LIST.find((it) => it.cat === 'ammo' && it.skills.includes(d.combat.skill));
    const ammoFor = (skill) => E.LIST.find((it) => it.cat === 'ammo' && it.skills.includes(skill));
    const an = d.isAnimal;
    const kind = esc((d.species || '').trim().toLowerCase() || 'animal');
    const chips = (k, list) => (an ? '' : partChips(k, list));
    return `<div class="ai-note"><b>Step 10: Starting stuff</b><div>${an
        ? `You walked in with whatever was on you. For a ${kind} that means anything you were wearing, your weapon, one interesting or useful item, and some weird stuff. Work out with your GM what a ${kind} would really have had (C&amp;C p.18). You also get an Enhanced Pet Biscuit: eat it from your Inventory to speak (C&amp;C p.5).`
        : 'You walked in with whatever was on you: a set of clothes, your weapon, one interesting or useful item, and some weird stuff. Work out the details with your GM (C&amp;C p.18).'}</div></div>
      ${an ? `<p class="small muted">The book’s four example sets (Athlete, Gaming Geek, Militant, Outdoorsy) are written for humans, and it gives none for animals, so nothing is pre-filled here. Use your backgrounds to decide what makes sense.</p>` : `<section><div class="bar">Sample sets from the book</div><div class="box"><div class="inner">
        <p class="small muted">These four are every example set the book gives (C&amp;C p.18). Tap one to fill in the clothes, item, and weird stuff, or mix and match the parts below, or type your own. Your weapon stays the one you chose in step 3.</p>
        <div class="kit-grid">${E.KITS.map((k) => `<button class="opt" data-act="wz-kit" data-k="${esc(k.n)}" aria-pressed="${d.clothes === k.clothes && d.item === k.item && d.weird === k.weird}"><span class="on">${esc(k.n)}</span><span class="os">${esc(k.clothes)} • ${esc(k.weapon)} (${esc(k.skill)}${k.note ? ', d4 base damage' : ''}) • ${esc(k.item)} • ${esc(k.weird)}</span></button>`).join('')}</div>
      </div></div></section>`}
      <div class="field"><label><span class="lbl">${an ? 'What you’re wearing (leave blank for nothing)' : 'Clothes you’re wearing'}</span><input class="input" data-wz="clothes" value="${esc(d.clothes)}" placeholder="${an ? 'A collar, a harness, a sweater…' : 'What you had on when the world ended'}"></label>
        ${chips('clothes', E.KITS.map((k) => k.clothes))}</div>
      <section><div class="bar">Weapons</div><div class="box"><div class="inner">
        <div class="wpn-line"><span class="wl-k">${isNatural() ? 'Natural weapon' : an ? 'Carried' : 'In your hands'}</span><span class="wl-v">${esc(weaponLabel()) || '<span class="muted">Choose one in step 3</span>'}</span></div>
        ${isNatural() ? `<p class="hint" style="margin:10px 0 0">${esc(d.combat.skill)} is part of you, so you carry nothing for it.</p>` : ''}
        ${needsAmmo ? `<label class="field" style="margin-top:10px"><span class="lbl">${esc(needsAmmo.n)}: how many? (agree it with your GM)</span><input class="input num" type="number" min="0" max="999" data-wz="ammo" data-num="1" value="${esc(d.ammo)}" placeholder="?"></label><p class="hint" style="margin:6px 0 0">Each ${esc(d.combat.skill)} attack needs proper ammunition (C&amp;C pp.25–26).</p>` : ''}
        ${extra.map((sk) => { const am = ammoFor(sk); const opts = E.LIST.filter((it) => it.cat === 'weapon' && it.skill === sk);
          return `<div class="wpn-line" style="margin-top:14px"><span class="wl-k">${esc(sk)} skill</span><select class="input" data-wz="bgWpn.${esc(sk)}" aria-label="Which ${esc(sk)} weapon">${opts.map((it) => `<option value="${it.id}" ${(d.bgWpn[sk] || opts[0].id) === it.id ? 'selected' : ''}>${esc(it.n)}</option>`).join('')}</select></div>
            ${am ? `<label class="field" style="margin-top:8px"><span class="lbl">${esc(am.n)}: how many?</span><input class="input num" type="number" min="0" max="999" data-wz="bgAmmo.${esc(sk)}" data-num="1" value="${esc(d.bgAmmo[sk] == null ? '' : d.bgAmmo[sk])}" placeholder="?"></label>` : ''}`; }).join('')}
        ${extra.length ? '<p class="hint" style="margin:10px 0 0">House rule: every weapon skill comes with its weapon. Extra weapons go in your Hotlist so you can swap to them in combat (C&amp;C p.15).</p>' : ''}
        ${d.combat.mode === 'h2h' ? '<p class="hint" style="margin:10px 0 0">Walking in unarmed earns the Unarmed Combat achievement and a Bronze Weapon Box, which lands in your Inventory (C&amp;C p.13).</p>' : ''}
      </div></div></section>
      <section><div class="bar">One interesting or useful item</div><div class="box"><div class="inner">
        <label class="field" style="margin:0"><span class="lbl">Item</span><input class="input" data-wz="item" value="${esc(d.item)}" placeholder="${an ? 'Something useful you had on you' : 'Something useful you had on you'}"></label>
        ${chips('item', E.KITS.map((k) => k.item))}
        <p class="hint" style="margin:10px 0 0">The book lets this be a second weapon if a background gave you a combat Skill (C&amp;C p.18).${extra.length ? ' Your table’s house rule already gives you that weapon, so this slot is free for something else.' : ''}</p>
      </div></div></section>
      <div class="field"><label><span class="lbl">Weird stuff (get creative)</span><input class="input" data-wz="weird" value="${esc(d.weird)}" placeholder="${an ? 'Something odd a ' + kind + ' would have on it' : 'Something oddly specific in your pockets'}"></label>
        ${chips('weird', E.KITS.map((k) => k.weird))}</div>
      <p class="hint">${an ? (isNatural() || d.combat.mode !== 'weapon' ? '' : 'Your weapon goes in the Hand/Holding slot. ') + 'Anything you’re wearing goes in the Torso slot, and the rest into your Inventory.' : 'Your weapon goes in your hands, your clothes in the Torso slot, and the rest into your Inventory.'} Everyday items have no built-in bonus; your GM decides what they do.</p>`;
  }

  function vReview() {
    const d = W.d;
    const issue = firstIssue();
    const skills = buildSkills();
    const st = d.stats;
    const row = (step, label, html) => `<div class="row"><div><div class="lbl dim">${label}</div><div>${html}</div></div><button class="btn small" data-act="wz-go" data-step="${step}">Edit</button></div>`;
    return `${issue ? `<div class="warn">Step ${issue.i + 1}: ${esc(issue.m)}</div>` : `<div class="ai-note"><b>Ready</b><div>Everything checks out. Your GM may still want a look.</div></div>`}
      <div class="inline" style="align-items:center"><div class="portrait-btn" style="width:84px;height:84px">${HUD.portrait(d.portrait, d.isAnimal)}</div>
        <div><div style="font:700 26px/1 var(--f-label);text-transform:uppercase">${esc(d.name) || 'Unnamed'}</div>
        <div class="muted">${d.isAnimal ? esc(d.species || 'Animal') : 'Human'} • #${HUD.fmtNum(d.crawlerNo)}</div></div></div>
      <div class="list">
        ${row(0, 'Start', +d.start === 3 ? `Floor 3 (the Third Floor), crawler Level 10 (Core p.115). On Create: +2d4 to ${esc(d.combat.skill || 'your main attack')}, +1d4 to each other Skill (max 10), AI Favor ${(() => { const f = (D.find(d.combat.skill) || {}).favor; return f ? `1d2 + ${f}d2 (${esc(d.combat.skill)} has AI Favor ${f})` : '1d2'; })()}, 27 Stat points.` : 'Floor 1 (the First Floor), crawler Level 1')}
        ${row(1, 'Skills', skills.map((s) => `${HUD.skSpan(s.n)} ${s.rank}`).join(', '))}
        ${row(2, 'Combat', esc([weaponLabel() || '—'].concat(bgWeaponSkills().map((sk) => { const it = root.Equipment.byId((W.d.bgWpn || {})[sk]) || root.Equipment.plainWeapon(sk); return `${it.n} (${sk})`; })).join(', ')))}
        ${row(3, 'Stats', D.STATS.map((s) => `${s.abbr} ${st[s.k] || '—'}`).join(' • '))}
        ${row(5, 'Story', [d.trauma, d.loose, d.regret].filter(Boolean).map(esc).join('<br>') || '<span class="muted">Left blank</span>')}
        ${row(6, 'Stuff', [d.clothes, d.item, d.weird].filter(Boolean).map(esc).join(' • ') || '<span class="muted">Left blank</span>')}
      </div>
      <section class="box"><div class="bar">What higher Ranks give you</div><div class="inner rank-list">
        <p class="small muted" style="margin:0 0 4px">Every Rank also adds +1 to the skill’s rolls. Rank 10 and 15 Upgrades wait for the Third Floor.</p>
        ${skills.slice().sort((a, b) => b.rank - a.rank || a.n.localeCompare(b.n)).map((s) => `<div class="rank-item"><div class="rank-h">${HUD.skSpan(s.n)} <span class="muted">Rank ${s.rank}</span></div>${HUD.rankRows(s.n, s.rank, false)}</div>`).join('')}
      </div></section>`;
  }

  // ---------- building the crawler ----------
  function buildSkills() {
    const d = W.d;
    const out = [];
    W.stages().forEach((st) => {
      const b = d.bg[st.key];
      if (!b || b.opt == null) return;
      const opt = st.options[b.opt];
      (b.picks || []).forEach((n) => {
        const s = opt.skills.find((x) => x.n === n);
        out.push(R.skillFromCatalog(n, st.rank, s ? s.stat : undefined, `${st.label}: ${opt.name}`));
      });
    });
    out.push(R.skillFromCatalog(d.isAnimal ? 'Slice Attack' : 'Unarmed Combat', 3, undefined, 'Combat'));
    if (d.combat.skill && !out.some((s) => s.n === d.combat.skill)) out.push(R.skillFromCatalog(d.combat.skill, 3, undefined, 'Combat'));
    if (d.combat.mode === 'h2h') {
      const h = D.HAND_TO_HAND.find((x) => x.skill === d.combat.skill);
      if (h) out.push(R.skillFromCatalog(h.effect, 3, null, 'Combat'));
    }
    out.push(R.skillFromCatalog('Heal', 1, null, 'Every crawler'));
    return out;
  }

  W.finalize = function () {
    const d = W.d;
    const ch = R.blankCrawler();
    Object.assign(ch, {
      name: d.name.trim(), isAnimal: d.isAnimal,
      race: d.isAnimal ? (d.species.trim() || 'Animal') : 'Human', species: d.species.trim(),
      size: d.isAnimal ? +d.size : 4, crawlerNo: String(d.crawlerNo).replace(/\D/g, ''), portrait: d.portrait,
      aiFavor: d.isAnimal ? 0 : 1, statMethod: d.statMethod,
      bg: JSON.parse(JSON.stringify(d.bg)),
      campaignId: HUD.Store.campaign ? HUD.Store.campaign.id : null,
    });
    D.STATS.forEach((s) => { ch.stats[s.k] = { un: +d.stats[s.k], adj: 0 }; });
    ch.skills = buildSkills();
    // Attacks section
    const base = R.attackFromCatalog(d.isAnimal ? 'Slice Attack' : 'Unarmed Combat');
    const second = R.attackFromCatalog(d.combat.skill, d.combat.mode === 'weapon' && d.combat.label.trim() ? d.combat.label.trim() : null);
    ch.attacks = [second, base].filter(Boolean);
    // Hotlist
    ch.hotlist[0] = { n: 'Heal Spell', qty: 1, notes: 'Interrupt • 2 Mana • heal 2 slots', use: 'heal-spell' };
    if (d.combat.mode === 'spell') {
      ch.hotlist[1] = { n: `${d.combat.skill} Spell`, qty: 1, notes: `${D.find(d.combat.skill).mana} Mana`, use: '' };
      ch.hotlist[2] = { n: 'Standard Mana Potion', qty: 5, notes: 'Restores all Mana. Spend an Action to drink one (C&C p.13).', use: 'mana-potion', eq: 'p-mana' };
    }
    // Gear & inventory
    const E = root.Equipment;
    const id = R.uid;
    if (d.combat.mode === 'weapon' && !isNatural()) {
      const wEq = (d.combat.eq && E.byId(d.combat.eq)) || E.LIST.find((it) => it.cat === 'weapon' && it.skill === d.combat.skill && it.n.toLowerCase() === (d.combat.label || '').trim().toLowerCase());
      // Tied to its skill directly (weaponSkill), so a custom name like "Grandpa's tire iron" still counts as a Club
      const plain = E.plainWeapon(d.combat.skill);
      ch.gear.hands.push({ id: id(), n: weaponLabel(), notes: `Starting weapon. Uses your ${d.combat.skill} skill (C&C p.12).`, b: {}, eq: wEq ? wEq.id : plain ? plain.id : '', weaponSkill: d.combat.skill });
      const ammo = E.LIST.find((it) => it.cat === 'ammo' && it.skills.includes(d.combat.skill));
      if (ammo && second) { second.ammo = ammo.n; if (+d.ammo > 0) ch.inv.push({ id: id(), n: ammo.n, qty: +d.ammo, notes: 'Starting ammunition.', eq: ammo.id }); }
    }
    if (d.clothes.trim()) {
      ch.gear.torso.push({ id: id(), n: d.clothes.trim(), notes: d.isAnimal ? 'Worn when you entered. Nonmagical gear doesn’t last long in the dungeon.' : 'Starting clothes. Nonmagical outfits don’t last long in the dungeon.', b: {}, eq: '' });
    }
    if (d.itemEq && E.byId(d.itemEq)) HUD.addEquipment(ch, E.byId(d.itemEq), { dest: 'inv' });
    else if (d.item.trim()) ch.inv.push({ id: id(), n: d.item.trim(), qty: 1, notes: 'Starting item' });
    if (d.weird.trim()) ch.inv.push({ id: id(), n: d.weird.trim(), qty: 1, notes: 'Weird stuff' });
    // Weapon skills from backgrounds come with their weapon (house rule), in the Hotlist for quick swaps
    bgWeaponSkills().forEach((sk) => {
      const it = E.byId((d.bgWpn || {})[sk]) || E.plainWeapon(sk);
      if (!it) return;
      const free = ch.hotlist.findIndex((h) => !h);
      const entry = { n: it.n, qty: 1, notes: `Secondary weapon. ${it.note} House rule: every weapon skill comes with its weapon.`, eq: it.id, weaponSkill: sk };
      if (free >= 0) ch.hotlist[free] = entry; else ch.inv.push(Object.assign({ id: id() }, entry));
      const atk = R.attackFromCatalog(sk, it.n);
      const am = E.LIST.find((x) => x.cat === 'ammo' && x.skills.includes(sk));
      if (atk) { if (am) atk.ammo = am.n; ch.attacks.splice(ch.attacks.length - 1, 0, atk); }
      const n = +(d.bgAmmo || {})[sk];
      if (am && n > 0) ch.inv.push({ id: id(), n: am.n, qty: n, notes: 'Starting ammunition.', eq: am.id });
    });
    // Every attack Skill gets a row in Attacks (C&C pp.12, 22), e.g. Back Claw or Pugilism from a background
    ch.skills.filter((s) => s.kind === 'attack' && !ch.attacks.some((a) => a.skill === s.n)).forEach((s) => {
      const atk = R.attackFromCatalog(s.n); if (atk) ch.attacks.splice(ch.attacks.length - 1, 0, atk);
    });
    if (HUD.ensureWeapons) HUD.ensureWeapons(ch);
    ch.wpnRule = 1;
    // C&C p.13: walking in unarmed earns an achievement and a Bronze Weapon Box
    if (d.combat.mode === 'h2h') {
      ch.story.achievements = '★ Unarmed Combat — Bronze Weapon Box';
      ch.inv.push({ id: id(), n: 'Bronze Weapon Box', qty: 1, box: { tier: 'Bronze', type: 'Weapon', custom: '' }, notes: 'Unopened loot box: the weapon you should have brought, with a drawback (C&C p.13).' });
    }
    Object.assign(ch.story, { trauma: d.trauma.trim(), loose: d.loose.trim(), regret: d.regret.trim(), avoid: d.avoid.trim() });
    ch.mana = R.maxMana(ch);
    R.log(ch, 'Entered the World Dungeon.');
    return ch;
  };

  // ---------- actions ----------
  const A = W.actions = {
    'wz-go': (el) => { W.d.step = +el.dataset.step; W.save(); HUD.render(true); },
    'wz-next': () => {
      const m = stepIssue(W.d.step);
      if (m) { HUD.toast(esc(m), { title: 'Not yet', kind: 'bad' }); return; }
      W.d.step = Math.min(STEPS.length - 1, W.d.step + 1); W.save(); HUD.render(true);
    },
    'wz-back': () => { W.d.step = Math.max(0, W.d.step - 1); W.save(); HUD.render(true); },
    'wz-exit': () => { W.save(); HUD.go('home'); },
    'wz-start': (el) => { W.d.start = +el.dataset.v === 3 ? 3 : 1; W.save(); HUD.render(); },
    'wz-type': (el) => {
      const animal = el.dataset.v === 'animal';
      if (animal === W.d.isAnimal) return;
      W.d.isAnimal = animal; W.d.bg = {}; W.d.combat = { mode: 'weapon', skill: '', label: '' }; W.d.clothes = ''; W.d.item = ''; W.d.itemEq = ''; W.d.weird = '';
      if (/^av:/.test(W.d.portrait)) W.d.portrait = 'none';
      W.save(); HUD.render();
    },
    'wz-crawlerno': () => { W.d.crawlerNo = randomCrawlerNo(); W.save(); HUD.render(); },
    'wz-portrait': () => HUD.portraitPicker(W.d.portrait, W.d.isAnimal, (p) => {
      W.d.portrait = p;
      const a = root.Avatars.byId(p);
      if (a && a.kind === 'animal' && a.img && W.d.isAnimal && !String(W.d.species || '').trim()) W.d.species = a.label; // "Corgi" from the Corgi portrait
      W.save(); HUD.render();
    }),
    'wz-bg-opt': (el) => {
      const k = el.dataset.stage; const i = +el.dataset.i;
      const cur = W.d.bg[k];
      if (cur && cur.opt === i) { cur.open = false; W.save(); HUD.render(); return; }
      W.d.bg[k] = { opt: i, picks: [] };
      W.save(); HUD.render();
    },
    'wz-bg-change': (el) => { const b = W.d.bg[el.dataset.stage]; if (b) { b.open = true; W.save(); HUD.render(); } },
    'wz-bg-roll': (el) => {
      const st = W.stages().find((s) => s.key === el.dataset.stage);
      const i = R.rng(st.die) - 1;
      W.d.bg[st.key] = { opt: i, picks: [] };
      W.save(); HUD.render();
      HUD.toast(`You rolled ${i + 1}: <b>${esc(st.options[i].name)}</b>. Now keep two of its skills.`, { title: `${st.label} 1d${st.die}` });
    },
    'wz-bg-move': (el) => {
      const st = W.stages().find((x) => x.key === el.dataset.stage);
      const b = W.d.bg[st.key]; const n = el.dataset.skill;
      const owner = W.bgOwner(n, st.key);
      b.picks = b.picks || [];
      if (!owner) return;
      if (b.picks.length >= 2) { HUD.toast('Keep only two. Uncheck one first.', { title: 'Two skills', kind: 'bad' }); return; }
      const ob = W.d.bg[owner.key];
      ob.picks = ob.picks.filter((x) => x !== n);
      b.picks.push(n);
      W.save(); HUD.render();
      HUD.toast(`<b>${esc(n)}</b> now comes from ${esc(st.label)} at Rank ${st.rank}. Pick another ${esc(owner.label.toLowerCase())} skill to replace it.`, { title: 'Skill moved' });
    },
    'wz-bg-pick': (el) => {
      const b = W.d.bg[el.dataset.stage];
      const n = el.dataset.skill;
      b.picks = b.picks || [];
      if (el.checked) {
        if (b.picks.length >= 2) { el.checked = false; HUD.toast('Keep only two. Uncheck one first.', { title: 'Two skills', kind: 'bad' }); return; }
        b.picks.push(n);
      } else b.picks = b.picks.filter((x) => x !== n);
      W.save(); HUD.render();
    },
    'wz-combat-mode': (el) => { if (W.d.combat.mode !== el.dataset.v) { W.d.combat = { mode: el.dataset.v, skill: '', label: '' }; W.save(); HUD.render(); } },
    'wz-combat-skill': (el) => { if (W.d.combat.skill !== el.dataset.skill) { W.d.combat.skill = el.dataset.skill; W.d.combat.eq = ''; W.d.combat.label = ''; } W.save(); HUD.render(); },
    'wz-weapon-variant': (el) => { const it = root.Equipment.byId(el.dataset.id); W.d.combat.eq = it.id; W.d.combat.label = it.n; W.save(); HUD.render(); },
    'wz-clothes': (el) => { W.d.clothes = el.dataset.n; W.save(); HUD.render(); },
    'wz-item': (el) => { const it = root.Equipment.byId(el.dataset.id); if (W.d.itemEq === it.id) { W.d.itemEq = ''; W.d.item = ''; } else { W.d.itemEq = it.id; W.d.item = it.n; } W.save(); HUD.render(); },
    'wz-part': (el) => { const k = el.dataset.k; W.d[k] = W.d[k] === el.dataset.v ? '' : el.dataset.v; if (k === 'item') W.d.itemEq = ''; W.save(); HUD.render(); },
    'wz-kit': (el) => { const k = root.Equipment.KITS.find((x) => x.n === el.dataset.k); if (!k) return; Object.assign(W.d, { clothes: k.clothes, item: k.item, itemEq: '', weird: k.weird }); W.save(); HUD.render(); },
    'wz-stat-method': (el) => {
      const m = el.dataset.v;
      if (m === W.d.statMethod) return;
      W.d.statMethod = m;
      if (m === 'roll') { W.d.stats = { str: null, int: null, con: null, dex: null, cha: null }; W.d.rolled = null; }
      if (m === 'array') W.d.stats = { str: null, int: null, con: null, dex: null, cha: null };
      W.save(); HUD.render();
    },
    'wz-array': (el) => {
      const k = el.dataset.stat; const v = +el.dataset.v;
      const s = W.d.stats;
      const other = Object.keys(s).find((x) => x !== k && s[x] === v);
      if (other) s[other] = s[k] || null;
      s[k] = v;
      W.save(); HUD.render();
    },
    'wz-roll-stats': (el) => {
      if (el.dataset.again && !confirm('Roll all five again? The book says no takesie-backsies, so check with your GM.')) return;
      const rolled = {};
      D.STATS.forEach((s) => { rolled[s.k] = R.rollStat(); W.d.stats[s.k] = rolled[s.k].value; });
      W.d.rolled = rolled;
      W.save(); HUD.render();
    },
    'wz-story-roll': (el) => {
      const k = el.dataset.k;
      const list = { trauma: D.TRAUMAS, loose: D.LOOSE_ENDS, regret: D.REGRETS }[k];
      const i = R.rng(12) - 1;
      W.d[k] = list[i]; W.save(); HUD.render();
    },
    'wz-create': () => {
      const issue = firstIssue();
      if (issue) { W.d.step = issue.i; W.save(); HUD.render(true); HUD.toast(esc(issue.m), { title: 'Almost', kind: 'bad' }); return; }
      const ch = W.finalize();
      const third = +W.d.start === 3;
      const rep = third ? R.thirdFloorStart(ch, W.d.combat.skill) : null;
      HUD.Store.save(ch, { immediate: true });
      W.discard();
      HUD.openCrawler(ch.id);
      if (!third) { HUD.toast('Welcome, Crawler. Welcome to the First Floor.', { title: `Crawler ${esc(ch.name)}`, kind: 'achv', ms: 5000 }); return; }
      // Third Floor crawler (Core p.115): show the rolls, then hand over to Level up
      const li = (t) => `<li>${t}</li>`;
      HUD.modal.open({ title: 'Welcome to the Third Floor', wide: true,
        body: `<p style="margin-top:0" class="tag-row">${HUD.floorTag(3)}${HUD.lvlTag(10)}</p><p>${esc(ch.name)} starts on <b>Floor 3</b>, the Third Floor, as a <b>Level 10</b> crawler (Core p.115).</p>
          <div class="group-head">Skill boosts (max Rank 10)</div><ul class="cls-ul">
          ${rep.main ? li(`${esc(rep.main.n)}: +2d4 (${rep.main.rolls.join(' + ')}) → Rank ${rep.main.to}`) : ''}
          ${rep.others.map((o) => li(`${esc(o.n)}: +1d4 (${o.roll}) → Rank ${o.to}`)).join('')}</ul>
          <div class="group-head">AI Favor</div><p class="small" style="margin:0">1d2 (${rep.favor.base})${rep.favor.rating ? ` + ${rep.favor.rating}d2 (${rep.favor.extra.join(' + ')}) for your AI Favor ${rep.favor.rating} attack` : ''} = <b>${rep.favor.total}</b></p>
          <p class="small">Next, in Level up: six Tutorial Floor Experiences with your GM, Acquired Loot, 27 Stat points, Popularity, then your Race and Class.</p>`,
        foot: '<button class="btn primary" data-act="lvl-hub">Open Level up</button>' });
    },
  };
  W.changeActions = {
    'wz-story-pick': (el) => {
      const k = el.dataset.k;
      const list = { trauma: D.TRAUMAS, loose: D.LOOSE_ENDS, regret: D.REGRETS }[k];
      if (el.value !== '') { W.d[k] = list[+el.value]; W.save(); HUD.render(); }
    },
  };
  // Typing into wizard fields (no re-render while typing, except values that change computed displays)
  W.onInput = function (el, isChange) {
    const path = el.dataset.wz;
    let v = el.value;
    if (el.dataset.num) v = v === '' ? null : Math.max(0, Math.floor(+v));
    const parts = path.split('.');
    let o = W.d;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
    o[parts[parts.length - 1]] = v;
    if (path === 'item') W.d.itemEq = '';
    if (path === 'combat.label') W.d.combat.eq = '';
    W.save();
    if (path.startsWith('stats.')) {
      const tag = el.closest('.array-row') && el.closest('.array-row').querySelector('.modtag');
      if (tag) tag.textContent = v ? sign(R.statMod(v)) : '\u2014';
    } else if (isChange && el.tagName === 'SELECT') HUD.render();
    const hint = document.getElementById('wz-issue');
    if (hint) hint.textContent = stepIssue(W.d.step) || 'Looks good.';
  };
})(window);
