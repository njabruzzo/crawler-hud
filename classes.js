/* Crawler HUD — Third Floor Class picker (Core pp.128–162 plus the house Class Catalog).
 * The System AI offers three Classes; the crawler can browse the full list, read what each one gives,
 * make any choices the Class asks for, and apply it to the sheet. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const C = root.ClassRules;
  const R = root.Rules;
  const D = root.DCC;
  if (!HUD || !C) return;
  const esc = HUD.esc;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg) => HUD.sheet.commit(ch, msg);
  const STATS = (D.STATS || []).map((s) => s.k);
  const STATN = {}; (D.STATS || []).forEach((s) => { STATN[s.k] = s.name; });
  const st = () => (HUD.state.cls = HUD.state.cls || { picks: {} });
  const houseOn = (ch) => ch.classHouse !== false;
  const srcLabel = C.srcLabel;
  const pmOn = (ch) => ch.classPM !== false;
  const list = (arr) => (arr.length ? `<ul class="cls-ul">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="hint" style="margin:0">None.</p>');

  // Race comes first (Core p.128): the Race decides which Classes are open. A Race from the Core list (raceId), or one
  // the GM gave that isn't on it (raceCustom), counts as chosen.
  HUD.raceChosen = (ch) => !!(ch && (ch.raceId || ch.raceCustom));
  // Why this crawler can't choose a Class right now: 'floor' (Floors 1–2), 'race' (no Race yet), or '' (go ahead)
  HUD.classGate = (ch) => (ch.classId ? '' : (+ch.floor || 1) < 3 ? 'floor' : !HUD.raceChosen(ch) ? 'race' : '');
  // Three views of the same Classes: the System AI's picks, the tree, and the full list
  const tabs = (on) => `<div class="seg ct-tabs" role="group" aria-label="How to see your Class options">
      <button data-act="class-offers" aria-pressed="${on === 'offers'}">My 3 picks</button><button data-act="class-tree" aria-pressed="${on === 'tree'}">Class tree</button><button data-act="class-browse" aria-pressed="${on === 'browse'}">Full list</button></div>`;
  // Floor 3, then Race, then Class: where this crawler is on that path
  const pathHTML = (ch) => {
    const f = +ch.floor || 1;
    const step = (state, n, t, d) => `<li class="cp-step ${state}"><span class="cp-n" aria-hidden="true">${state === 'done' ? '✓' : n}</span><span class="cp-t">${esc(t)}</span><span class="cp-d">${esc(d)}</span></li>`;
    const raceT = ch.raceId || ch.raceCustom ? ch.race : 'Choose your Race';
    const clsT = ch.classId ? ch.cls : 'Choose your Class';
    return `<ol class="cls-path" aria-label="Order of choices (Core p.128)">
      ${step(f >= 3 ? 'done' : 'now', 1, f >= 3 ? 'Third Floor' : 'Reach the Third Floor', f >= 3 ? `You’re on Floor ${f}` : `You’re on Floor ${f}: Race and Class unlock on Floor 3`)}
      ${step(HUD.raceChosen(ch) ? 'done' : f >= 3 ? 'now' : 'later', 2, raceT, HUD.raceChosen(ch) ? (C.EARTH_RULE ? `${C.isEarth(ch) ? 'Earth-based' : 'Alien'}: ${C.isEarth(ch) ? 'every Class Type is open' : 'no Earth Classes'}` : 'Any Class is open (house rule)') : C.EARTH_RULE ? 'It decides which Classes are open' : 'The Core has you choose it first')}
      ${step(ch.classId ? 'done' : f >= 3 && HUD.raceChosen(ch) ? 'now' : 'later', 3, clsT, ch.classId ? (C.find(ch.classId) || {types: []}).types.join(', ') : 'Stats, Skills and Buffs for the rest of the crawl')}
    </ol>`;
  };

  // ---------- Sheet card (Saferoom tab, under Stat points) ----------
  HUD.classCard = function (ch) {
    const floor = +ch.floor || 1;
    if (floor < 3 && !ch.classId) return '';
    const c = ch.classId ? C.find(ch.classId) : null;
    let body;
    if (c) {
      body = `<p style="margin:0"><strong>${esc(c.n)}</strong> <span class="muted">${esc(c.types.join(', '))} • ${srcLabel(c)}</span></p>
        <p class="hint" style="margin:4px 0 8px">${esc(c.sum)}</p>
        <div class="btn-row"><button class="btn small" data-act="class-detail" data-id="${c.id}">What it gives</button><button class="btn small" data-act="class-options">Class tree</button>
        ${C.canUndo(ch) ? '<button class="btn small" data-act="class-undo">Undo choice</button>' : ''}</div>`;
    } else if ((ch.cls || '').trim()) {
      body = `<p style="margin:0"><strong>${esc(ch.cls)}</strong> <span class="muted">(typed in by hand)</span></p>
        <p class="hint" style="margin:4px 0 8px">Pick it from the class list to have its Stats, Skills and Buffs added for you.</p>
        <div class="btn-row"><button class="btn small" data-act="class-open">Choose from the class list</button></div>`;
    } else if (!HUD.raceChosen(ch)) {
      body = `<p style="margin:0">Choose your Race first: it decides which Classes are open to you (Core p.128).</p>
        <p class="hint" style="margin:4px 0 8px">You can look through the Class tree now to plan.</p>
        <div class="btn-row"><button class="btn primary" data-act="race-open">Choose your Race</button><button class="btn" data-act="class-options">Class tree</button></div>`;
    } else {
      body = `<p style="margin:0">The System AI has three Class options for you.</p>
        <p class="hint" style="margin:4px 0 8px">Third Floor: your Race is set, so now choose your Class (Core p.128). Your GM can offer others from the full list.</p>
        <div class="btn-row"><button class="btn primary" data-act="class-open">See your Class options</button><button class="btn" data-act="class-options">Class tree</button></div>`;
    }
    return `<section><div class="bar">Class</div><div class="box"><div class="inner">${body}</div></div></section>`;
  };

  // ---------- Modal views ----------
  const raceRow = (ch) => {
    const k = C.raceKind(ch);
    const race = ch.race || 'Human';
    const txt = k === 'earth' ? `${race} is Earth-based, so Earth Classes are open to you.` : k === 'alien' ? `${race} is an Alien Race, so Earth Classes are closed (Core p.129).` : `${race} isn’t in the Core list. Tick this if your GM says it’s Earth-based.`;
    if (!C.EARTH_RULE) {
      return `<div class="cls-flags">
      <label class="toggle"><input type="checkbox" data-act="class-house" ${houseOn(ch) ? 'checked' : ''}><span><b>House classes</b><small>Include the 200 classes made for this campaign</small></span></label>
      <label class="toggle"><input type="checkbox" data-act="class-pm" ${pmOn(ch) ? 'checked' : ''}><span><b>Point Mongo classes</b><small>Include the ${C.all.filter((c) => c.src === 'pm').length} classes from pointmongo.com</small></span></label>
    </div><p class="hint" style="margin:0 0 6px">House rule: any Race can take any Class. Earth Classes still come with a Silver Earth Box.</p>`;
    }
    return `<div class="cls-flags">
      ${ch.raceId ? `<div class="toggle"><span><b>${C.isEarth(ch) ? 'Earth-based Race' : 'Alien Race'}</b><small>${esc(txt)}</small></span></div>` : `<label class="toggle"><input type="checkbox" data-act="class-earth" ${C.isEarth(ch) ? 'checked' : ''}><span><b>Earth-based Race</b><small>${esc(txt)} No Race chosen yet: this goes by ${esc(race)}.</small></span></label>`}
      <label class="toggle"><input type="checkbox" data-act="class-house" ${houseOn(ch) ? 'checked' : ''}><span><b>House classes</b><small>Include the 200 classes made for this campaign</small></span></label>
      <label class="toggle"><input type="checkbox" data-act="class-pm" ${pmOn(ch) ? 'checked' : ''}><span><b>Point Mongo classes</b><small>Include the classes from pointmongo.com</small></span></label>
    </div>`;
  };
  const optCard = (ch, c, o = {}) => {
    const s = C.status(ch, c);
    const t = C.describe(c);
    const top = t.skills.slice(0, 3).join(', ');
    const flag = s.ok === false ? `<span class="os warn">${esc(s.why[0])}</span>` : s.ok === 'ask' ? '<span class="os warn">Check with your GM</span>' : '';
    return `<button class="opt${s.ok === false ? ' cls-no' : ''}" data-act="class-detail" data-id="${c.id}" data-search="${esc((c.n + ' ' + c.types.join(' ') + ' ' + c.sum + ' ' + t.skills.join(' ')).toLowerCase())}" data-types="${esc(c.types.join('|'))}" data-ok="${s.ok === false ? 0 : 1}">
      <span class="num">${esc(c.types.join(' • '))}${c.earth ? ' • Earth' : ''}${c.src === 'house' ? ' • House' : c.src === 'pm' ? ' • Point Mongo' : ''}</span>
      <span class="on">${esc(c.n)}</span><span class="os">${esc(o.full ? c.sum : top || c.sum)}</span>${flag}</button>`;
  };

  function viewOffers(ch) {
    const offers = C.offers(ch, { house: houseOn(ch), pm: pmOn(ch) });
    st().view = 'offers';
    return { title: 'Choose your Class',
      body: `${tabs('offers')}<p class="small">On the Third Floor the System AI recommends three Classes that fit your Skills and Stats (Core p.128). Tap one to see what it gives.</p>
        ${raceRow(ch)}
        <div class="group-head">Recommended for ${esc(ch.name || 'you')}</div>
        <div class="opt-grid">${offers.map((c) => optCard(ch, c, { full: true })).join('') || '<p class="hint">No Classes fit right now. Ask your GM.</p>'}</div>
        <p class="hint">Your GM may offer a different Class instead (Core p.128). Browse the full list to find it.</p>`,
      foot: `<button class="btn" data-act="modal-close">Later</button><button class="btn" data-act="class-tree">See the Class tree</button>`,
    };
  }

  function viewBrowse(ch) {
    st().view = 'browse';
    const pool = C.all.filter((c) => C.inPool(ch, c));
    const secs = [...new Set(pool.map((c) => c.sec))];
    const types = [...new Set(pool.flatMap((c) => c.types))].sort();
    return { title: 'All classes',
      body: `${tabs('browse')}<div class="cls-filter" style="margin-top:12px"><input class="input" placeholder="Search classes, skills, types" data-act-input="class-filter" id="cls-q">
          <select class="input" id="cls-type" data-act-change="class-filter"><option value="">All Class Types</option>${types.map((t) => `<option>${esc(t)}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" id="cls-avail" data-act-change="class-filter"> Only ones I can take</label></div>
        ${raceRow(ch)}
        ${secs.map((sec) => `<div class="group-head" data-sec="${esc(sec)}">${esc(sec)}</div><div class="opt-grid">${pool.filter((c) => c.sec === sec).map((c) => optCard(ch, c)).join('')}</div>`).join('')}
        <p class="hint" id="cls-none" hidden>No classes match.</p>`,
      foot: `<button class="btn" data-act="modal-close">Close</button>`,
    };
  }

  function viewDetail(ch, c) {
    st().view = 'detail'; st().id = c.id;
    const s = C.status(ch, c);
    const t = C.describe(c);
    const mine = ch.classId === c.id;
    const gate = HUD.classGate(ch);
    const tiers = [...(c.ben || []).map((b) => b.tier), ...(c.det || []).map((b) => b.tier)].filter(Boolean).length;
    const status = mine ? '<p class="cls-ok">This is your Class.</p>'
      : s.ok === false ? `<div class="cls-bad"><b>You can’t take this one yet</b>${list(s.why)}</div>`
      : s.ok === 'ask' ? `<div class="cls-ask"><b>Check with your GM</b>${list(s.asks)}</div>` : '';
    const body = `<p class="small" style="margin-top:0"><span class="tag" style="margin-left:0">${esc(c.types.join(' • '))}</span>${c.earth ? '<span class="tag">Earth Class</span>' : ''} <span class="muted">${srcLabel(c)}${c.url ? ` • <a href="https://${esc(c.url)}" target="_blank" rel="noopener">See it on Point Mongo</a>` : ''}</span></p>
      <p>${esc(c.sum)}</p>
      ${c.pre ? `<p class="small"><b>Requires:</b> ${esc(c.pre.text)}</p>` : ''}
      ${status}
      ${gate === 'floor' ? '<p class="cls-plan">You choose your Class on the Third Floor (Core p.128). For now this is for planning.</p>' : gate === 'race' ? '<p class="cls-plan">Race comes first: the Core has you choose your Race, then your Class (Core p.128).</p>' : ''}
      ${c.pre && c.pre.special === 'stub' ? '<p class="cls-plan">Point Mongo’s print list has only this Class’s description. If your GM approves it, it goes on your sheet by name and your GM tells you what it gives.</p>' : ''}
      <div class="cls-cols">
        <div><div class="group-head">Stats</div>${list(t.stats)}
          <div class="group-head">Skills and Spells</div>${list(t.skills)}
          <p class="hint" style="margin:6px 0 0">New ones start at that Rank; ones you have go up by it, never past Rank 10 here (Core p.129).</p></div>
        <div>${t.def.length ? `<div class="group-head">Buffs</div>${list(t.def)}` : ''}
          ${t.other.length ? `<div class="group-head">Also</div>${list(t.other)}` : ''}
          <div class="group-head">Drawbacks</div>${list(t.drawbacks)}</div>
      </div>
      ${tiers ? '<p class="hint">Tier names (Minor to Epic) come from the Build System, Core pp.158–162.</p>' : ''}
      ${c.note ? `<p class="hint">${esc(c.note)}</p>` : ''}`;
    const from = st().from === 'browse' ? 'browse' : st().from === 'tree' ? 'tree' : 'offers';
    const back = ch.classId && from !== 'tree' ? '<button class="btn" data-act="modal-close">Close</button>' : `<button class="btn" data-act="class-${from}">Back</button>`;
    const can = !ch.classId && s.ok !== false && !gate;
    const foot = back + (can ? `<button class="btn primary" data-act="class-choose" data-id="${c.id}">${s.ok === 'ask' ? 'My GM approved it' : 'Choose this Class'}</button>`
      : gate === 'race' ? '<button class="btn primary" data-act="class-race-first">Choose your Race first</button>' : '');
    return { title: c.n, body, foot };
  }

  // Floor 3 with no Race yet: Race comes first (Core p.128)
  function viewRaceFirst(ch) {
    st().view = 'race-first';
    return { title: 'Choose your Race first',
      body: `${pathHTML(ch)}
        <p>The Core has you choose your Race, then your Class (Core p.128).${C.EARTH_RULE ? ' Your Race decides which Classes are open to you: Alien Races can’t take Earth Classes.' : ' At your table any Race can take any Class (house rule).'}</p>
        <p class="hint">You can look through the Class tree now to plan ahead.</p>
        <details class="cls-custom"><summary>My GM gave me a Race that isn’t on the list</summary>
          <label class="field" style="margin-top:10px"><span class="lbl">Race name</span><input class="input" id="rc-name" value="${esc(ch.raceCustom ? ch.race : '')}" placeholder="e.g. Half-Ogre"></label>
          <label class="toggle"><input type="checkbox" id="rc-earth" ${ch.earthRace === false ? '' : 'checked'}><span><b>Earth-based Race</b><small>Untick if your GM says it’s an Alien Race</small></span></label>
          <p class="hint" id="rc-miss" hidden>Type the Race name first.</p>
          <button class="btn" data-act="class-race-custom" style="margin-top:10px">Use this Race</button></details>`,
      foot: '<button class="btn" data-act="class-tree">See the Class tree</button><button class="btn primary" data-act="class-race-first">Choose your Race</button>' };
  }

  function viewPicks(ch, c) {
    st().view = 'picks';
    const p = st().picks;
    const need = C.picksNeeded(c, ch);
    const rk = (n) => R.skillRank(ch, n);
    const opt = (n, sel) => `<option value="${esc(n)}" ${sel === n ? 'selected' : ''}>${esc(n)}${rk(n) ? ` (you have Rank ${rk(n)})` : ''}</option>`;
    const sorted = (arr) => arr.slice().sort((a, b) => (rk(b) > 0) - (rk(a) > 0) || a.localeCompare(b));
    const choices = need.choices.map((x) => `<label class="field"><span class="lbl">+${x.v}: ${esc(x.label)}</span>
      <select class="input" data-act-change="class-pick" data-k="choices" data-i="${x.i}"><option value="">Choose one</option>${sorted(x.options).map((n) => opt(n, (p.choices || {})[x.i])).join('')}</select></label>`).join('');
    const r20 = need.r20.map((x) => `<label class="field"><span class="lbl">Can reach Rank 20: ${esc(x.label)}</span>
      <select class="input" data-act-change="class-pick" data-k="r20" data-i="${x.i}"><option value="">Choose one</option>${sorted(x.options).map((n) => opt(n, (p.r20 || {})[x.i])).join('')}</select></label>`).join('');
    const split = need.split ? `<div class="field"><span class="lbl">Split ${need.split.points} Stat points among ${need.split.among.map((k) => STATN[k]).join(', ')}</span>
      <div class="inline">${need.split.among.map((k) => `<label class="inline" style="gap:6px">${STATN[k]} <input class="input num" type="number" min="0" max="${need.split.points}" value="${+((p.split || {})[k]) || 0}" data-act-input="class-split" data-k="${k}" style="width:76px"></label>`).join('')}</div></div>` : '';
    const miss = C.picksMissing(c, p);
    return { title: c.n,
      body: `<p class="small" style="margin-top:0"><b>${esc(c.n)}</b> asks you to choose:</p>${choices}${r20}${split}
        <p class="hint" id="cls-miss">${miss.length ? 'Still to choose: ' + esc(miss.join('; ')) + '.' : 'All set.'}</p>`,
      foot: `<button class="btn" data-act="class-detail" data-id="${c.id}">Back</button><button class="btn primary" data-act="class-confirm" data-id="${c.id}" ${miss.length ? 'disabled' : ''}>Review</button>`,
    };
  }

  // Dry run on a copy so the player sees exactly what will change
  function viewConfirm(ch, c) {
    st().view = 'confirm';
    const copy = JSON.parse(JSON.stringify(ch));
    const r = C.apply(copy, c, st().picks);
    const statRows = STATS.filter((k) => R.unenhanced(copy, k) !== R.unenhanced(ch, k)).map((k) => `${STATN[k]} ${R.unenhanced(ch, k)} → ${R.unenhanced(copy, k)}`);
    const sk = r.granted.map((g) => (g.from === g.to ? `${g.n}: stays at Rank ${g.to} (already at the selection cap of 10)` : `${g.n}: ${g.from ? `Rank ${g.from} → ${g.to}` : `new at Rank ${g.to}`}`));
    const other = [];
    if (+((copy.buffs || {}).dr) !== +((ch.buffs || {}).dr || 0)) other.push(`DR Buff ${+((ch.buffs || {}).dr) || 0} → ${copy.buffs.dr}`);
    if (copy.move !== ch.move) other.push(`Move ${ch.move || 20} → ${copy.move} ft`);
    if (copy.step !== ch.step) other.push(`Step ${ch.step || 10} → ${copy.step}`);
    const r20 = (copy.rank20 || []).filter((n) => !(ch.rank20 || []).includes(n));
    if (r20.length) other.push(`Can reach Rank 20: ${r20.includes('*') ? 'all Skills' : r20.join(', ')}`);
    const cd = copy.classDef || {};
    if (cd.res.length) other.push(`Resistant to ${cd.res.join(', ')}`);
    if (cd.imm.length) other.push(`Immune to ${cd.imm.join(', ')}`);
    if (cd.vul.length) other.push(`Vulnerable to ${cd.vul.join(', ')}`);
    cd.notes.forEach((n) => other.push(n));
    if (c.earth) other.push('A Silver Earth Box goes in your inventory (Core p.321)');
    return { title: c.n,
      body: `<p class="small" style="margin-top:0">Choosing <b>${esc(c.n)}</b> makes these changes:</p>
        ${statRows.length ? `<div class="group-head">Stats (Unenhanced)</div>${list(statRows)}` : ''}
        <div class="group-head">Skills and Spells</div>${list(sk)}
        ${other.length ? `<div class="group-head">Sheet</div>${list(other)}` : ''}
        <p class="hint">Perks, drawbacks and table benefits go into your Class abilities notes for your GM to run. Weapon Skills get a plain weapon if you don’t have one.</p>`,
      foot: `<button class="btn" data-act="class-${C.picksNeeded(c).choices.length || C.picksNeeded(c).r20.length || c.split ? 'picks' : 'detail'}" data-id="${c.id}">Back</button><button class="btn primary" data-act="class-apply" data-id="${c.id}">Confirm Class</button>`,
    };
  }

  const show = (v) => {
    if (M.isOpen() && st().open) { M.update(v.body, v.foot); const h = HUD.$('#m-title'); if (h) h.textContent = v.title; }
    else { M.open({ title: v.title, body: v.body, foot: v.foot, wide: true, onClose: () => { st().open = false; } }); st().open = true; }
    // The tree needs room on a computer; the other views read better narrower
    const d = HUD.$('#modal'); if (d) { d.style.width = v.xl ? 'min(1180px, calc(100vw - 20px))' : 'min(760px, calc(100vw - 20px))'; d.classList.toggle('ct-mode', !!v.xl); }
  };
  const scrollTop = () => { const b = HUD.$('#modal .m-body'); if (b) b.scrollTop = 0; const d = HUD.$('#modal'); if (d) d.scrollTop = 0; };
  const needsPicks = (c) => { const n = C.picksNeeded(c); return n.choices.length || n.r20.length || n.split; };

  // ---------- Actions ----------
  Object.assign(HUD.sheetActions, {
    'class-open': () => { const ch = cur(); HUD.state.cls = { picks: {} }; if (M.isOpen()) M.close(); show(HUD.classGate(ch) === 'race' ? viewRaceFirst(ch) : viewOffers(ch)); },
    'class-race-first': () => { M.close(); HUD.sheetActions['race-open'](); },
    'class-race-custom': () => {
      const ch = cur(); const n = ((HUD.$('#rc-name') || {}).value || '').trim();
      if (!n) { const m = HUD.$('#rc-miss'); if (m) m.hidden = false; return; }
      ch.race = n; ch.raceCustom = true; ch.earthRace = !!(HUD.$('#rc-earth') || {}).checked; ch.classOffers = null;
      commit(ch, `Race from your GM: ${n} (${ch.earthRace ? 'Earth-based' : 'Alien'}).`);
      show(viewOffers(ch)); scrollTop();
    },
    'class-offers': () => { const ch = cur(); st().from = 'offers'; show(viewOffers(ch)); scrollTop(); },
    'class-browse': () => { const ch = cur(); st().from = 'browse'; show(viewBrowse(ch)); scrollTop(); },
    'class-detail': (el) => {
      const ch = cur(); const c = C.find(el.dataset.id); if (!c) return;
      if (st().id !== c.id) st().picks = {};
      if (!M.isOpen() || !st().open) st().from = 'offers';
      show(viewDetail(ch, c));
      scrollTop();
    },
    'class-choose': (el) => { const ch = cur(); const c = C.find(el.dataset.id); if (!c) return; show(needsPicks(c) ? viewPicks(ch, c) : viewConfirm(ch, c)); scrollTop(); },
    'class-picks': (el) => { const ch = cur(); const c = C.find(el.dataset.id); if (c) show(viewPicks(ch, c)); },
    'class-confirm': (el) => { const ch = cur(); const c = C.find(el.dataset.id); if (!c || C.picksMissing(c, st().picks).length) return; show(viewConfirm(ch, c)); scrollTop(); },
    'class-apply': (el) => {
      const ch = cur(); const c = C.find(el.dataset.id); if (!c || ch.classId) return;
      C.apply(ch, c, st().picks);
      const weapons = HUD.ensureWeapons ? HUD.ensureWeapons(ch) : [];
      M.close();
      commit(ch);
      HUD.toast(`${esc(c.n)}: Stats, Skills and Buffs are on your sheet.${c.earth ? ' Your Silver Earth Box is in your inventory.' : ''}${weapons.length ? ` Added ${esc(weapons.join(', '))}.` : ''}`, { title: 'Class chosen' });
      if (HUD.levelHubAfter) HUD.levelHubAfter();
    },
    'class-undo': () => {
      const ch = cur(); if (!C.canUndo(ch)) return;
      M.open({
        title: 'Undo your Class choice?',
        body: `<p>This puts your Stats, Skills, attacks, Buffs, gear and notes back the way they were just before you chose <b>${esc(ch.cls)}</b>.</p><p class="hint">Anything you changed in those since then is undone too. Use it to fix a mis-tap, not after play.</p>`,
        foot: '<button class="btn" data-act="modal-close">Keep it</button><button class="btn primary" data-act="class-undo-go">Undo</button>',
      });
    },
    'class-undo-go': () => { const ch = cur(); M.close(); if (C.undo(ch)) { commit(ch); HUD.toast('Class choice undone.', { title: 'Class' }); } },
    'class-earth': (el) => { const ch = cur(); ch.earthRace = el.checked; ch.classOffers = null; HUD.Store.save(ch); rerender(ch); },
    'class-house': (el) => { const ch = cur(); ch.classHouse = el.checked; ch.classOffers = null; HUD.Store.save(ch); rerender(ch); },
    'class-pm': (el) => { const ch = cur(); ch.classPM = el.checked; ch.classOffers = null; HUD.Store.save(ch); rerender(ch); },
  });

  const rerender = (ch) => show(st().view === 'browse' ? viewBrowse(ch) : st().view === 'tree' && HUD.classTreeView ? HUD.classTreeView(ch) : viewOffers(ch));
  // Shared with the Class tree (classtree.js)
  HUD.classUI = { show, st, tabs, pathHTML, raceRow, houseOn, srcLabel, scrollTop };

  const refreshMiss = () => {
    const c = C.find(st().id); if (!c) return;
    const miss = C.picksMissing(c, st().picks);
    const m = HUD.$('#cls-miss'); if (m) m.textContent = miss.length ? `Still to choose: ${miss.join('; ')}.` : 'All set.';
    const b = HUD.$('#modal [data-act="class-confirm"]'); if (b) b.disabled = !!miss.length;
  };
  HUD.sheetChangeActions = HUD.sheetChangeActions || {};
  HUD.sheetChangeActions['class-pick'] = (el) => {
    const p = st().picks; const k = el.dataset.k;
    p[k] = p[k] || {}; p[k][el.dataset.i] = el.value || undefined;
    refreshMiss();
  };
  HUD.sheetInputActions['class-split'] = (el) => {
    const p = st().picks; p.split = p.split || {};
    p.split[el.dataset.k] = Math.max(0, Math.floor(+el.value || 0));
    refreshMiss();
  };
  const filter = () => {
    const q = ((HUD.$('#cls-q') || {}).value || '').trim().toLowerCase();
    const ty = (HUD.$('#cls-type') || {}).value || '';
    const av = (HUD.$('#cls-avail') || {}).checked;
    let shown = 0;
    HUD.$$('#modal .opt-grid').forEach((g) => {
      let n = 0;
      g.querySelectorAll('[data-search]').forEach((b) => {
        const ok = (!q || b.dataset.search.includes(q)) && (!ty || b.dataset.types.split('|').includes(ty)) && (!av || b.dataset.ok === '1');
        b.style.display = ok ? '' : 'none'; if (ok) n += 1;
      });
      g.style.display = n ? '' : 'none';
      const h = g.previousElementSibling; if (h && h.dataset.sec != null) h.style.display = n ? '' : 'none';
      shown += n;
    });
    const none = HUD.$('#cls-none'); if (none) none.hidden = shown > 0;
  };
  HUD.sheetInputActions['class-filter'] = filter;
  HUD.sheetChangeActions['class-filter'] = filter;
})(typeof window !== 'undefined' ? window : globalThis);
