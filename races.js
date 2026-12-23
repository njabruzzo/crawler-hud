/* Crawler HUD — Third Floor Race picker (Core pp.128–141).
 * The System AI offers three Races; the crawler can also stay what they are (Human, or Cat), browse the full list,
 * read what each Race gives, make its choices, and apply it to the sheet. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const RR = root.RaceRules;
  const C = root.ClassRules;
  const R = root.Rules;
  const D = root.DCC;
  if (!HUD || !RR) return;
  const esc = HUD.esc;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg) => HUD.sheet.commit(ch, msg);
  const STATS = (D.STATS || []).map((s) => s.k);
  const STATN = {}; (D.STATS || []).forEach((s) => { STATN[s.k] = s.name; });
  const st = () => (HUD.state.race = HUD.state.race || { picks: {} });
  const list = (arr) => (arr.length ? `<ul class="cls-ul">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="hint" style="margin:0">None.</p>');

  // ---------- Sheet card (Saferoom tab, above Class) ----------
  HUD.raceCard = function (ch) {
    const floor = +ch.floor || 1;
    if (floor < 3 && !ch.raceId) return '';
    const r = RR.current(ch);
    let body;
    if (r) {
      const phase = r.phase ? `<div class="seg" role="group" aria-label="Day or night" style="margin:8px 0">
          <button data-act="race-phase" data-v="day" aria-pressed="${ch.racePhase !== 'night'}">Day</button><button data-act="race-phase" data-v="night" aria-pressed="${ch.racePhase === 'night'}">Night</button></div>
          <p class="hint" style="margin:0 0 8px">${ch.racePhase === 'night' ? 'Night: +5 STR, then STR doubled; Spells cost double Mana.' : 'Day: +5 INT, STR halved; Spells cost half Mana.'} (Core p.136)</p>` : '';
      const choice = RR.pendingChoice(ch);
      body = `<p style="margin:0"><strong>${esc(ch.race)}</strong> <span class="muted">${[RR.kindLabel(r) && RR.kindLabel(r) + ' Race', RR.srcLabel(r)].filter(Boolean).join(' • ')}</span></p>
        <p class="hint" style="margin:4px 0 8px">${esc(r.sum)}</p>${phase}
        ${choice ? `<p class="small" style="margin:0 0 8px"><b>Floor ${choice.floor}:</b> your Race has a choice to make.</p>` : ''}
        <div class="btn-row"><button class="btn small" data-act="race-detail" data-id="${r.id}">What it gives</button>
        ${choice ? '<button class="btn small primary" data-act="race-milestone">Make your choice</button>' : ''}
        ${RR.canUndo(ch) ? '<button class="btn small" data-act="race-undo">Undo choice</button>' : ''}</div>`;
    } else if (ch.raceCustom) {
      body = `<p style="margin:0"><strong>${esc(ch.race)}</strong> <span class="muted">${ch.earthRace === false ? 'Alien' : 'Earth-based'} Race • from your GM, not on the Core list</span></p>
        <p class="hint" style="margin:4px 0 8px">Its Stats and Skills aren’t added for you: enter what your GM gives you by hand.</p>
        <div class="btn-row"><button class="btn small" data-act="race-open">Pick from the Race list instead</button></div>`;
    } else {
      const stay = RR.stayRace(ch);
      body = `<p style="margin:0">The System AI has three Race options for you${stay ? `, or you can stay ${stay.n === 'Cat' ? 'a Cat' : 'Human'}` : ''}.</p>
        <p class="hint" style="margin:4px 0 8px">Third Floor: choose your Race first, then your Class. Your Race decides which Classes are open (Core p.128). Spend your Stat points first if a Race needs a Stat.</p>
        <div class="btn-row"><button class="btn primary" data-act="race-open">See your Race options</button></div>`;
    }
    return `<section><div class="bar">Race</div><div class="box"><div class="inner">${body}</div></div></section>`;
  };

  // ---------- Race portraits (hud-v41) ----------
  // Staying what you are keeps your own portrait; any other Race shows its art (or its badge until the art arrives).
  const isStay = (ch, r) => RR.stayRace(ch) === r;
  const racePic = (ch, r) => (isStay(ch, r) ? HUD.portrait(ch.portrait, ch.isAnimal) : root.Avatars.race(r.id));
  const picNote = (ch, r) => (isStay(ch, r) ? 'You keep your own portrait.'
    : root.Avatars.raceArt(r.id) ? `Choosing it makes this your portrait. You can change it any time (tap your portrait).`
      : `${r.n} art is coming: when an update brings it, it becomes your portrait. You can change it any time.`);

  // ---------- Modal views ----------
  const optCard = (ch, r, o = {}) => {
    const s = RR.status(ch, r);
    const t = RR.describe(r);
    const flag = s.ok === false ? `<span class="os warn">${esc(s.why[0])}</span>` : s.ok === 'ask' ? '<span class="os warn">Check with your GM</span>' : '';
    const tag = [RR.kindLabel(r), r.animal ? 'Animal' : '', r.src === 'pm' ? 'Point Mongo' : '', o.stay ? 'Stay as you are' : ''].filter(Boolean).join(' • ');
    return `<button class="opt has-pic${s.ok === false ? ' cls-no' : ''}" data-act="race-detail" data-id="${r.id}" data-search="${esc((r.n + ' ' + r.sum + ' ' + t.skills.join(' ') + ' ' + t.stats.join(' ')).toLowerCase())}" data-ok="${s.ok === false ? 0 : 1}" data-kind="${r.earth ? 'earth' : 'alien'}">
      <span class="opt-pic" aria-hidden="true">${racePic(ch, r)}</span><span class="num">${esc(tag)}</span><span class="on">${esc(r.n)}</span><span class="os">${esc(o.full ? r.sum : t.stats.concat(t.skills).slice(0, 4).join(', '))}</span>${flag}</button>`;
  };
  function viewOffers(ch) {
    st().view = 'offers';
    const offers = RR.offers(ch);
    const stay = RR.stayRace(ch);
    return { title: 'Choose your Race',
      body: `<p class="small" style="margin-top:0">On the Third Floor the System AI recommends three Races that fit your Skills and background (Core p.128). Tap one to see what it gives.</p>
        <div class="group-head">Recommended for ${esc(ch.name || 'you')}</div>
        <div class="opt-grid">${offers.map((r) => optCard(ch, r, { full: true })).join('') || '<p class="hint">No other Races fit right now. Ask your GM.</p>'}</div>
        ${stay ? `<div class="group-head">Or stay what you are</div><div class="opt-grid">${optCard(ch, stay, { full: true, stay: true })}</div>` : ''}
        ${ch.isAnimal ? '<p class="hint">An animal that takes a non-animal Race keeps its animal Skills but can’t use them (Core p.128).</p>' : ''}
        <p class="hint">Your GM may offer a different Race (Core p.128). Browse the full list to find it.</p>`,
      foot: `<button class="btn" data-act="modal-close">Later</button><button class="btn" data-act="race-browse">Browse all ${RR.all.filter((r) => RR.inPool(ch, r)).length} Races</button>` };
  }
  function viewBrowse(ch) {
    st().view = 'browse';
    const sec = (title, arr) => `<div class="group-head" data-sec="${esc(title)}">${esc(title)}</div><div class="opt-grid">${arr.map((r) => optCard(ch, r)).join('')}</div>`;
    return { title: 'All Races',
      body: `<div class="cls-filter"><input class="input" placeholder="Search Races, Stats, Skills" data-act-input="race-filter" id="race-q">
          <label class="check"><input type="checkbox" id="race-avail" data-act-change="race-filter"> Only ones I can take</label></div>
        <label class="check"><input type="checkbox" data-act="race-pm" ${ch.racePM === false ? '' : 'checked'}> Point Mongo Races (${RR.all.filter((r) => r.src === 'pm').length})</label>
        <p class="hint" style="margin:4px 0 0">House rule: any Race can take any Class.</p>
        ${sec('Earth-based Races (Core pp.129–138)', RR.all.filter((r) => r.earth && r.src !== 'pm'))}
        ${sec('Alien Races (Core pp.139–141)', RR.all.filter((r) => !r.earth && r.src !== 'pm'))}
        ${ch.racePM === false ? '' : sec('Point Mongo Races (pointmongo.com)', RR.all.filter((r) => r.src === 'pm').slice().sort((a, b) => a.n.localeCompare(b.n)))}
        <p class="hint" id="race-none" hidden>No Races match.</p>`,
      foot: '<button class="btn" data-act="race-offers">Back to my options</button>' };
  }
  function viewDetail(ch, r) {
    st().view = 'detail'; st().id = r.id;
    const s = RR.status(ch, r);
    const t = RR.describe(r);
    const mine = ch.raceId === r.id;
    const base = r.base ? RR.baseFor(ch) : null;
    const status = mine ? '<p class="cls-ok">This is your Race.</p>'
      : s.ok === false ? `<div class="cls-bad"><b>You can’t take this one</b>${list(s.why)}</div>`
      : s.ok === 'ask' ? `<div class="cls-ask"><b>Check with your GM</b>${list(s.asks)}</div>` : '';
    const animalNote = ch.isAnimal && !r.animal && !(base && base.animal) ? '<p class="hint">You are an animal: your animal Skills stay on your sheet but are locked as this Race, unless it grants them (Core p.128).</p>' : '';
    const body = `<div class="race-hero"><div class="race-hero-pic">${racePic(ch, r)}</div><div>
      <p class="small" style="margin-top:0">${RR.kindLabel(r) ? `<span class="tag" style="margin-left:0">${RR.kindLabel(r)} Race</span>` : ''}${r.animal ? '<span class="tag">Animal</span>' : ''} <span class="muted">${RR.srcLabel(r)}${r.url ? ` • <a href="https://${esc(r.url)}" target="_blank" rel="noopener">See it on Point Mongo</a>` : ''}</span></p>
      <p style="margin-bottom:4px">${esc(r.sum)}</p>${mine ? '' : `<p class="hint" style="margin:0">${esc(picNote(ch, r))}</p>`}</div></div>
      ${r.pre ? `<p class="small"><b>Requires:</b> ${esc(r.pre.text)}</p>` : ''}
      ${base ? `<p class="small"><b>Your current Race’s benefits stay:</b> ${esc(base.n)} (Core p.${base.pg}), then Primal’s changes on top.</p>` : ''}
      ${C.EARTH_RULE && !r.earth ? '<p class="small">Alien Races can’t take Earth Classes.</p>' : ''}
      ${r.sizeNote ? `<p class="small">Size: ${esc(r.sizeNote)}</p>` : ''}
      ${status}${animalNote}
      <div class="cls-cols">
        <div><div class="group-head">Stats</div>${list(t.stats)}
          <div class="group-head">Skills and Spells</div>${list(t.skills)}
          <p class="hint" style="margin:6px 0 0">New ones start at that Rank; ones you have go up by it, never past Rank 10 here (Core p.128).</p></div>
        <div><div class="group-head">Body</div>${list(t.body)}
          ${t.notes.length ? `<div class="group-head">Abilities</div>${list(t.notes)}` : ''}
          <div class="group-head">Drawbacks</div>${list(t.drawbacks)}</div>
      </div>`;
    const back = ch.raceId ? '<button class="btn" data-act="modal-close">Close</button>' : `<button class="btn" data-act="race-${st().from === 'browse' ? 'browse' : 'offers'}">Back</button>`;
    const can = !ch.raceId && s.ok !== false;
    return { title: r.n, body, foot: back + (can ? `<button class="btn primary" data-act="race-choose" data-id="${r.id}">${s.ok === 'ask' ? 'My GM approved it' : 'Choose this Race'}</button>` : '') };
  }
  const needsPicks = (r, ch) => { const n = RR.picksNeeded(r, ch); return n.choices.length || n.r20.length || n.split || n.hbCha; };
  function viewPicks(ch, r) {
    st().view = 'picks';
    const p = st().picks;
    const need = RR.picksNeeded(r, ch);
    const rk = (n) => R.skillRank(ch, n);
    const opt = (n, sel) => `<option value="${esc(n)}" ${sel === n ? 'selected' : ''}>${esc(n)}${rk(n) ? ` (you have Rank ${rk(n)})` : ''}</option>`;
    const sorted = (arr) => arr.slice().sort((a, b) => (rk(b) > 0) - (rk(a) > 0) || a.localeCompare(b));
    const choices = need.choices.map((x) => `<label class="field"><span class="lbl">+${x.v}: ${esc(x.label)}</span>
      <select class="input" data-act-change="race-pick" data-k="choices" data-i="${x.i}"><option value="">Choose one</option>${sorted(x.options).map((n) => opt(n, (p.choices || {})[x.i])).join('')}</select></label>`).join('');
    const r20 = need.r20.map((x) => `<label class="field"><span class="lbl">Can reach Rank 20: ${esc(x.label)}</span>
      <select class="input" data-act-change="race-pick" data-k="r20" data-i="${x.i}"><option value="">Choose one</option>${sorted(x.options).map((n) => opt(n, (p.r20 || {})[x.i])).join('')}</select></label>`).join('');
    const split = need.split ? `<div class="field"><span class="lbl">Split ${need.split.points} Stat points among ${need.split.among.map((k) => STATN[k]).join(', ')}</span>
      <div class="inline">${need.split.among.map((k) => `<label class="inline" style="gap:6px">${STATN[k]} <input class="input num" type="number" min="0" max="${need.split.points}" value="${+((p.split || {})[k]) || 0}" data-act-input="race-split" data-k="${k}" style="width:76px"></label>`).join('')}</div></div>` : '';
    const hb = need.hbCha ? `<label class="check"><input type="checkbox" data-act-change="race-hb" ${p.hbCha ? 'checked' : ''}> Use my CHA Mod (${R.mod(ch, 'cha') >= 0 ? '+' : ''}${R.mod(ch, 'cha')}) for my Health Bar instead of CON (${R.mod(ch, 'con') >= 0 ? '+' : ''}${R.mod(ch, 'con')})</label>` : '';
    const miss = RR.picksMissing(r, p, ch);
    return { title: r.n,
      body: `<p class="small" style="margin-top:0"><b>${esc(r.n)}</b> asks you to choose:</p>${choices}${r20}${split}${hb}
        <p class="hint" id="race-miss">${miss.length ? 'Still to choose: ' + esc(miss.join('; ')) + '.' : 'All set.'}</p>`,
      foot: `<button class="btn" data-act="race-detail" data-id="${r.id}">Back</button><button class="btn primary" data-act="race-confirm" data-id="${r.id}" ${miss.length ? 'disabled' : ''}>Review</button>` };
  }
  function viewConfirm(ch, r) {
    st().view = 'confirm';
    const copy = JSON.parse(JSON.stringify(ch));
    const res = RR.apply(copy, r, st().picks);
    const statRows = STATS.filter((k) => R.enhanced(copy, k) !== R.enhanced(ch, k) || R.unenhanced(copy, k) !== R.unenhanced(ch, k))
      .map((k) => `${STATN[k]} ${R.enhanced(ch, k)} → ${R.enhanced(copy, k)}`);
    const sk = res.granted.map((g) => (g.from === g.to ? `${g.n}: stays at Rank ${g.to} (already at the selection cap of 10)` : `${g.n}: ${g.from ? `Rank ${g.from} → ${g.to}` : `new at Rank ${g.to}`}`));
    const other = [];
    const sz = (v) => { const z = (D.SIZES || []).find((x) => x.v === v); return z ? z.name : v; };
    if (copy.size !== ch.size) other.push(`Size ${sz(ch.size)} → ${sz(copy.size)}`);
    if (R.drTotal(copy) !== R.drTotal(ch)) other.push(`DR ${R.drTotal(ch)} → ${R.drTotal(copy)}`);
    if (R.move(copy) !== R.move(ch)) other.push(`Move ${R.move(ch)} → ${R.move(copy)} ft`);
    if (R.slotValue(copy) !== R.slotValue(ch)) other.push(`Health per slot ${R.slotValue(ch)} → ${R.slotValue(copy)}`);
    if (R.maxMana(copy) !== R.maxMana(ch)) other.push(`Max Mana ${R.maxMana(ch)} → ${R.maxMana(copy)}`);
    const r20 = (copy.rank20 || []).filter((n) => !(ch.rank20 || []).includes(n));
    if (r20.length) other.push(`Can reach Rank 20: ${r20.includes('*') ? 'all Skills' : r20.join(', ')}`);
    const rd = copy.raceDef;
    if (rd.imm.length) other.push(`Immune to ${rd.imm.join(', ')}`);
    if (rd.res.length) other.push(`Resistant to ${rd.res.join(', ')}`);
    if (rd.vul.length) other.push(`Vulnerable to ${rd.vul.join(', ')}`);
    if (r.gear) other.push(`${r.gear.n} (+${r.gear.b.dr} DR) ${copy.gear[r.gear.slot].some((x) => x.n === r.gear.n) ? 'equipped' : 'in your Inventory'}`);
    const locked = (copy.skills || []).filter((s) => s.locked && !(ch.skills.find((x) => x.id === s.id) || {}).locked).map((s) => s.n);
    if (locked.length) other.push(`Locked animal Skills: ${locked.join(', ')}`);
    return { title: r.n,
      body: `<p class="small" style="margin-top:0">Becoming <b>${esc(r.n)}</b> makes these changes:</p>
        ${statRows.length ? `<div class="group-head">Stats</div>${list(statRows)}` : ''}
        ${sk.length ? `<div class="group-head">Skills and Spells</div>${list(sk)}` : ''}
        ${other.length ? `<div class="group-head">Sheet</div>${list(other)}` : ''}
        <p class="hint">Abilities and drawbacks go into your Racial abilities notes for your GM to run.${r.levelFavor ? ' From now on, each Level gives you 1 AI Favor automatically.' : ''}</p>`,
      foot: `<button class="btn" data-act="race-${needsPicks(r, ch) ? 'picks' : 'detail'}" data-id="${r.id}">Back</button><button class="btn primary" data-act="race-apply" data-id="${r.id}">Confirm Race</button>` };
  }

  const show = (v) => {
    if (M.isOpen() && st().open) { M.update(v.body, v.foot); const h = HUD.$('#m-title'); if (h) h.textContent = v.title; }
    else { M.open({ title: v.title, body: v.body, foot: v.foot, wide: true, onClose: () => { st().open = false; } }); st().open = true; }
  };
  const scrollTop = () => { const b = HUD.$('#modal .m-body'); if (b) b.scrollTop = 0; const d = HUD.$('#modal'); if (d) d.scrollTop = 0; };

  Object.assign(HUD.sheetActions, {
    'race-open': () => { const ch = cur(); HUD.state.race = { picks: {} }; if (M.isOpen()) M.close(); show(viewOffers(ch)); },
    'race-offers': () => { const ch = cur(); st().from = 'offers'; show(viewOffers(ch)); scrollTop(); },
    'race-pm': (el) => { const ch = cur(); ch.racePM = !!el.checked; ch.raceOffers = null; HUD.Store.save(ch); show(viewBrowse(ch)); },
    'race-browse': () => { const ch = cur(); st().from = 'browse'; show(viewBrowse(ch)); scrollTop(); },
    'race-detail': (el) => {
      const ch = cur(); const r = RR.find(el.dataset.id); if (!r) return;
      if (st().id !== r.id) st().picks = {};
      if (!M.isOpen() || !st().open) st().from = 'offers';
      if (r.hbCha && st().picks.hbCha == null) st().picks.hbCha = R.mod(ch, 'cha') > R.mod(ch, 'con');
      show(viewDetail(ch, r)); scrollTop();
    },
    'race-choose': (el) => { const ch = cur(); const r = RR.find(el.dataset.id); if (!r) return; show(needsPicks(r, ch) ? viewPicks(ch, r) : viewConfirm(ch, r)); scrollTop(); },
    'race-picks': (el) => { const ch = cur(); const r = RR.find(el.dataset.id); if (r) show(viewPicks(ch, r)); },
    'race-confirm': (el) => { const ch = cur(); const r = RR.find(el.dataset.id); if (!r || RR.picksMissing(r, st().picks, ch).length) return; show(viewConfirm(ch, r)); scrollTop(); },
    'race-apply': (el) => {
      const ch = cur(); const r = RR.find(el.dataset.id); if (!r || ch.raceId) return;
      RR.apply(ch, r, st().picks);
      const weapons = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
      M.close(); commit(ch);
      HUD.toast(`You are now ${/^[AEIOU]/.test(r.n) ? 'an' : 'a'} ${esc(r.n)}. Stats, Skills and Buffs are on your sheet.${weapons.length ? ` Added ${esc(weapons.join(', '))}.` : ''}`, { title: 'Race chosen' });
      if (HUD.levelHubAfter) HUD.levelHubAfter();
    },
    'race-undo': () => {
      const ch = cur(); if (!RR.canUndo(ch)) return;
      M.open({ title: 'Undo your Race choice?',
        body: `<p>This puts your Stats, Skills, attacks, Buffs, gear and notes back the way they were just before you became <b>${esc(ch.race)}</b>.</p><p class="hint">Anything you changed in those since then is undone too.</p>`,
        foot: '<button class="btn" data-act="modal-close">Keep it</button><button class="btn primary" data-act="race-undo-go">Undo</button>' });
    },
    'race-undo-go': () => { const ch = cur(); M.close(); if (RR.undo(ch)) { commit(ch); HUD.toast('Race choice undone.', { title: 'Race' }); } },
    'race-phase': (el) => { const ch = cur(); ch.racePhase = el.dataset.v === 'night' ? 'night' : 'day'; commit(ch, `Lajabless: ${ch.racePhase === 'night' ? 'Night' : 'Day'}.`); },
    'race-milestone': () => {
      const ch = cur(); const m = RR.pendingChoice(ch); if (!m) return;
      M.open({ title: `${ch.race}: Floor ${m.floor} choice`,
        body: `<p class="small" style="margin-top:0">Upon entering Floor ${m.floor}, choose one (Core p.${(RR.current(ch) || {}).pg}):</p><div class="opt-grid">${m.choose.map((o) => `<button class="opt" data-act="race-milestone-go" data-id="${o.id}"><span class="on">${esc(o.n)}</span><span class="os">${esc(o.t)}</span></button>`).join('')}</div>`,
        foot: '<button class="btn" data-act="modal-close">Later</button>' });
    },
    'race-milestone-go': (el) => { const ch = cur(); const m = RR.pendingChoice(ch); if (m && RR.makeChoice(ch, m, el.dataset.id)) { M.close(); commit(ch); HUD.toast('Saved to your Racial abilities notes.', { title: 'Race' }); } },
  });

  const refreshMiss = () => {
    const ch = cur(); const r = RR.find(st().id); if (!r) return;
    const miss = RR.picksMissing(r, st().picks, ch);
    const m = HUD.$('#race-miss'); if (m) m.textContent = miss.length ? `Still to choose: ${miss.join('; ')}.` : 'All set.';
    const b = HUD.$('#modal [data-act="race-confirm"]'); if (b) b.disabled = !!miss.length;
  };
  HUD.sheetChangeActions = HUD.sheetChangeActions || {};
  HUD.sheetChangeActions['race-pick'] = (el) => { const p = st().picks; const k = el.dataset.k; p[k] = p[k] || {}; p[k][el.dataset.i] = el.value || undefined; refreshMiss(); };
  HUD.sheetChangeActions['race-hb'] = (el) => { st().picks.hbCha = el.checked; };
  HUD.sheetInputActions['race-split'] = (el) => { const p = st().picks; p.split = p.split || {}; p.split[el.dataset.k] = Math.max(0, Math.floor(+el.value || 0)); refreshMiss(); };
  const filter = () => {
    const q = ((HUD.$('#race-q') || {}).value || '').trim().toLowerCase();
    const av = (HUD.$('#race-avail') || {}).checked;
    let shown = 0;
    HUD.$$('#modal .opt-grid').forEach((g) => {
      let n = 0;
      g.querySelectorAll('[data-search]').forEach((b) => { const ok = (!q || b.dataset.search.includes(q)) && (!av || b.dataset.ok === '1'); b.style.display = ok ? '' : 'none'; if (ok) n += 1; });
      g.style.display = n ? '' : 'none';
      const h = g.previousElementSibling; if (h && h.dataset.sec != null) h.style.display = n ? '' : 'none';
      shown += n;
    });
    const none = HUD.$('#race-none'); if (none) none.hidden = shown > 0;
  };
  HUD.sheetInputActions['race-filter'] = filter;
  HUD.sheetChangeActions['race-filter'] = filter;
})(typeof window !== 'undefined' ? window : globalThis);
