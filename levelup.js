/* Crawler HUD — Level up (Core pp.128–129, 169–171; C&C p.43).
 * One screen for everything leveling touches: record Levels the book's ways, see what they gave,
 * then work through what's waiting: Stat points, Race and Class on the Third Floor, Race milestones,
 * and Skill Advancement Checks. Leveling never raises Skills by itself (Core p.169). */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const R = root.Rules;
  const D = root.DCC;
  const RR = root.RaceRules;
  const C = root.ClassRules;
  if (!HUD) return;
  const esc = HUD.esc;
  const M = HUD.modal;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg) => HUD.sheet.commit(ch, msg);
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

  // What's waiting for this crawler, in the order the Core does it (Stat points before Race and Class, Core p.128)
  HUD.levelTodo = (ch) => {
    const f = num(ch.floor, 1); const out = [];
    const s3 = ch.start3;
    // The play clock reached 2 hours: end the block for +1 Level (C&C p.43)
    if (R.playClock(ch).due) out.push({ k: 'clock', act: 'block-end', btn: 'End block', t: '2 hours of play are up', d: 'End the 2-hour block: +1 crawler Level, and Skill Advancement Checks for marked Skills at Rank 4 or lower (C&C pp.42–43).' });
    // A crawler made for the Third Floor has a few creation steps left, in the Core's order (p.115)
    if (s3 && !s3.exp) out.push({ k: 'exp', act: 'lvl-exp', btn: 'Done', t: 'Six Tutorial Floor Experiences', d: 'Roll or choose six with your GM on Core Tables 28–34 (p.118). They can give you new Skills: add them on the Skills tab.' });
    if (s3 && s3.loot == null) out.push({ k: 'loot', act: 'lvl-loot', btn: 'Roll', t: 'Acquired Loot (Table 25)', d: 'Roll or choose the tiers of your Tutorial Floor loot, before Race and Class (Core p.115).' });
    if (f < 3) out.push({ k: 'third', act: 'lvl-third', btn: 'Third Floor', t: 'Race and Class come on Floor 3', d: `They unlock when your crawler reaches Floor 3, the Third Floor (Core p.128), not at a crawler Level. You’re a Level ${num(ch.level, 1)} crawler on Floor ${f}. (A crawler made to start on Floor 3 begins at Level 10, Core p.115.)`, soft: true });
    if (f >= 3) {
      R.syncStatPoints(ch);
      const pool = R.statPool(ch);
      if (pool > 0) out.push({ k: 'stats', act: 'lvl-stats', btn: 'Spend', t: `Spend ${pool} Stat point${pool === 1 ? '' : 's'}`, d: 'Each raises one Stat’s Unenhanced score by 1. The Core has you spend them in a saferoom (Core p.169).' });
      if (s3 && !s3.pop) out.push({ k: 'pop', act: 'lvl-pop', btn: 'Set', t: `Starting Popularity: CHA Mod × 2 = ${R.startPopularity(ch)}`, d: pool > 0 ? 'Set it after spending your Stat points, since they can change your CHA Mod (Core p.115).' : 'Your Popularity starts at your CHA Mod × 2 (Core p.115).' });
      const raceSet = !!(ch.raceId || ch.raceCustom);
      if (RR && !raceSet) out.push({ k: 'race', act: 'lvl-race', btn: 'Choose', t: 'Choose your Race', d: 'First the Race, then the Class (Core p.128). The System AI offers three, or stay what you are.' });
      // Race comes first: until then the Class waits (and isn't counted as a second decision)
      if (C && !ch.classId) out.push(raceSet ? { k: 'class', act: 'lvl-class', btn: 'Choose', t: 'Choose your Class', d: 'The System AI offers three that fit your Skills (Core p.128). See the Class tree for every option.' }
        : { k: 'class', act: 'class-options', btn: 'Class tree', t: 'Then choose your Class', d: 'After your Race, since it decides which Classes are open (Core p.128). Look through the Class tree to plan.', soft: true });
      const m = RR && RR.pendingChoice(ch);
      if (m) out.push({ k: 'milestone', act: 'race-milestone', btn: 'Choose', t: `${ch.race}: Floor ${m.floor} choice`, d: m.choose.map((o) => o.n).join(' or ') });
    }
    const block = R.eligibleForAdvance(ch, 'block'); const floor = R.eligibleForAdvance(ch, 'floor');
    if (block.length) out.push({ k: 'block', act: 'block-end', btn: 'End block', t: `${block.length} marked Skill${block.length === 1 ? '' : 's'} at Rank 4 or lower`, d: `${block.map((s) => s.n).join(', ')}: Skill Advancement Checks at the end of each 2 hours of play.`, soft: true });
    if (floor.length) out.push({ k: 'floor', act: 'floor-end', btn: 'End floor', t: `${floor.length} marked Skill${floor.length === 1 ? '' : 's'} at Rank 5+`, d: `${floor.map((s) => s.n).join(', ')}: checks at the end of the floor.`, soft: true });
    return out;
  };
  // Show the dot on LVL only for things the player must decide
  HUD.levelPending = (ch) => (ch.levelNews && !ch.levelNews.seen) || HUD.levelTodo(ch).some((x) => !x.soft);

  const shortTodo = (ch, x) => ({ clock: () => '2 hours up: end the block', stats: () => `${R.statPool(ch)} Stat point${R.statPool(ch) === 1 ? '' : 's'}`, race: () => 'choose Race', class: () => 'choose Class', milestone: () => 'Race choice', exp: () => 'Tutorial Experiences', loot: () => 'Acquired Loot', pop: () => 'Popularity' }[x.k] || (() => x.t))();
  // Progress toward the next Level, as one short line: the play clock and grinding hours
  const progressLine = (ch) => {
    const pc = R.playClock(ch); const g = R.grindProgress(ch); const out = [];
    if (pc.started) out.push(`Play clock ${R.clockHM(pc.ms)} of 2:00${pc.running ? '' : ' (paused)'}`);
    if (g.have) out.push(`Grinding ${g.have} of ${g.need} h`);
    return out.join(' • ');
  };
  // The Level up button that sits at the top of Explore, Saferoom and Crawler. It lights up when something is waiting.
  HUD.levelStrip = (ch) => {
    const todo = HUD.levelTodo(ch).filter((x) => !x.soft);
    const news = ch.levelNews && !ch.levelNews.seen;
    const hot = news || todo.length;
    const prog = progressLine(ch);
    const sub = hot ? [news ? `Level ${ch.levelNews.from} → ${ch.levelNews.to}!` : '', ...todo.map((x) => shortTodo(ch, x))].filter(Boolean).join(' • ')
      : prog || 'Track and record Levels: play clock, Quests, Bosses, kills, grinding';
    const icon = HUD.icon && HUD.icon.trophy ? HUD.icon.trophy : '';
    return `<button class="lvl-strip${hot ? ' hot' : ''}${news ? ' new' : ''}" data-act="level-up" data-pc-strip="${R.playClock(ch).due ? 1 : 0}"><span class="ls-ic">${icon}</span>
      <span class="ls-txt"><span class="ls-t">${news ? 'New Level!' : 'Level up'}${hot ? '<i class="lvl-dot" aria-hidden="true"></i>' : ''}</span><span class="ls-s" data-pc-line="${hot ? 0 : 1}">${esc(sub)}</span></span>
      <span class="ls-lvl">${HUD.icon.trophy}LEVEL ${ch.level}${news ? '<span class="lvl-up" aria-hidden="true">▲</span>' : ''}</span></button>`;
  };

  // What the latest Levels gave, as short lines (HTML). Used by the announcement and the Level up screen.
  const gotLines = (ch, n) => {
    const out = [];
    if (num(n.floor, 1) >= 3) {
      out.push(n.statPts ? `<b>+${n.statPts}</b> Stat point${n.statPts === 1 ? '' : 's'} to spend (3 per Level on Floor 3 and deeper, Core p.169)`
        : 'No new Stat points: these Levels were paid for already.');
    } else {
      const bank = (Math.max(1, num(n.to, 1)) - 1) * R.STAT_POINTS_PER_LEVEL;
      out.push(`On Floors 1–2 (the Tutorial Floors), Levels bank: when you reach Floor 3 you get (Level − 1) × 3 Stat points, <b>${bank}</b> so far (Core p.128).`);
    }
    if (n.favor) out.push(`<b>+${n.favor}</b> AI Favor (Human: 1 per Level, Core p.135)`);
    (n.notes || []).forEach((t) => out.push(esc(t)));
    if (num(ch.level) >= R.LEVEL_CAP) out.push(`You’ve hit the Level cap of ${R.LEVEL_CAP} (Core p.169).`);
    return out;
  };
  const whyChips = (n) => (n.whys || []).map((x) => `<span class="lp-chip">${esc(x.w)} <b>+${x.n}</b></span>`).join('');
  const bigNums = (from, to, small, kind = 'Level') => `<div class="lp-nums${small ? ' sm' : ''}${to < from ? ' down' : ''}${kind === 'Floor' ? ' floor' : ''}" role="img" aria-label="${kind} ${from} to ${kind} ${to}">
      <span class="lp-old"><small>Was</small><b>${from}</b></span>
      <svg class="lp-arw" viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12h38M30 3l12 9-12 9" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span class="lp-new"><small>${kind}</small><b>${to}</b></span></div>`;

  const newsBox = (ch) => {
    const n = ch.levelNews; if (!n || n.seen) return '';
    return `<div class="lvl-news"><div class="ln-h">Level up! <span>+${n.gained} Level${n.gained === 1 ? '' : 's'}</span></div>
      ${bigNums(n.from, n.to, true)}${n.whys && n.whys.length ? `<div class="lp-chips">${whyChips(n)}</div>` : ''}
      <ul class="lp-got">${gotLines(ch, n).map((l) => `<li>${l}</li>`).join('')}</ul></div>`;
  };

  /* ---------- The Level up announcement ----------
   * The moment a crawler's Level changes, from any source (Level up screen, 2-hour block, grinding, a crawler kill,
   * the GM, another device, or the Level field), a full-screen System message shows the old and new Level, where
   * the Levels came from, what they paid, and what's waiting. It shows once per change (levelNews.shown), sits above
   * any open screen, and a Level set lower by hand gets a plain "Level changed" notice (levelFix). */
  const popEl = () => {
    let d = document.getElementById('lvl-pop');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'lvl-pop'; d.className = 'lvl-pop';
      d.setAttribute('aria-labelledby', 'lp-title'); d.setAttribute('aria-describedby', 'lp-desc');
      d.addEventListener('cancel', (e) => { e.preventDefault(); HUD.closeLevelPop(); });
      d.addEventListener('click', (e) => { if (e.target === d) HUD.closeLevelPop(); });
      document.body.appendChild(d);
    }
    return d;
  };
  function popView(ch, mode) {
    const under = M.isOpen();
    if (mode === 'floor') return floorView(ch, under);
    if (mode === 'fix') {
      const f = ch.levelFix;
      return `<div class="lp-in"><p class="lp-type lvl">${HUD.icon.trophy}Crawler Level</p><p class="lp-kick">System message</p><h2 class="lp-title fix" id="lp-title">Level changed</h2>
        ${bigNums(f.from, f.to)}
        <p class="lp-desc" id="lp-desc">${f.why ? `${esc(f.why)}.` : 'Your crawler Level was set by hand.'}${num(ch.floor, 1) >= 3 ? ' Stat points already paid for the higher Levels stay in your pool.' : ''}</p>
        <p class="lp-where">Your dungeon Floor didn’t change: ${HUD.floorTag(ch.floor)}</p></div>
        <div class="lp-foot"><button class="btn primary" data-act="lvl-pop-ok" autofocus>OK</button></div>`;
    }
    const n = ch.levelNews;
    const todo = HUD.levelTodo(ch).filter((x) => !x.soft);
    const next = todo.length ? `<div class="lp-next"><b>Waiting for you</b><span>${todo.map((x) => esc(shortTodo(ch, x))).join(' • ')}</span></div>` : '';
    const btns = under || HUD.state.hub
      ? '<button class="btn primary" data-act="lvl-pop-ok" autofocus>Continue</button>'
      : `<button class="btn${todo.length ? '' : ' primary'}" data-act="lvl-pop-ok"${todo.length ? '' : ' autofocus'}>Continue</button><button class="btn${todo.length ? ' primary' : ''}" data-act="lvl-pop-hub"${todo.length ? ' autofocus' : ''}>Open Level up</button>`;
    return `<div class="lp-raybox" aria-hidden="true"><div class="lp-rays"></div></div>
      <div class="lp-in"><p class="lp-type lvl">${HUD.icon.trophy}Crawler Level</p><p class="lp-kick">System message • ${esc(ch.name || 'Crawler')}</p>
        <h2 class="lp-title" id="lp-title">Level up!</h2>
        ${bigNums(n.from, n.to)}
        <p class="lp-gain" id="lp-desc">+${n.gained} Level${n.gained === 1 ? '' : 's'}. Your crawler is now Level ${n.to}.</p>
        <p class="lp-where">Your crawler got stronger. You’re still on ${HUD.floorTag(ch.floor)}</p>
        ${n.whys && n.whys.length ? `<div class="lp-chips">${whyChips(n)}</div>` : ''}
        <ul class="lp-got">${gotLines(ch, n).map((l) => `<li>${l}</li>`).join('')}</ul>
        ${next}
        <p class="lp-fine">Levels don’t raise Skills by themselves (Core p.169).</p></div>
      <div class="lp-foot">${btns}</div>`;
  }
  // A new dungeon Floor gets its own notice, blue with stairs, so it never looks like a Level up
  function floorView(ch, under) {
    const fl = ch.floorNews; const deeper = fl.to > fl.from;
    const name = HUD.floorName(fl.to);
    const lines = [];
    if (fl.from < 3 && fl.to >= 3) {
      lines.push('Race and Class unlock now: your crawler reached Floor 3, the Third Floor (Core p.128).');
      lines.push(`The Levels you gained on Floors 1–2 pay (Level − 1) × 3 = <b>${(Math.max(1, num(ch.level, 1)) - 1) * 3}</b> Stat points (Core p.128).`);
    }
    if (fl.to >= 6 && fl.from < 6 && (ch.skills || []).some((s) => num(s.rank) > 15)) lines.push('Benefits above Rank 15 come online now, on the Sixth Floor (Core p.128).');
    const todo = HUD.levelTodo(ch).filter((x) => !x.soft);
    const next = todo.length ? `<div class="lp-next"><b>Waiting for you</b><span>${todo.map((x) => esc(shortTodo(ch, x))).join(' • ')}</span></div>` : '';
    const btns = under || HUD.state.hub || !todo.length
      ? '<button class="btn primary" data-act="lvl-pop-ok" autofocus>Continue</button>'
      : '<button class="btn" data-act="lvl-pop-ok">Continue</button><button class="btn primary" data-act="lvl-pop-hub" autofocus>Open Level up</button>';
    return `<div class="lp-in"><p class="lp-type floor">${HUD.icon.stairs}Dungeon Floor</p><p class="lp-kick">System message • ${esc(ch.name || 'Crawler')}</p>
        <h2 class="lp-title floor" id="lp-title">${deeper ? 'New Floor!' : 'Floor changed'}</h2>
        ${bigNums(fl.from, fl.to, false, 'Floor')}
        ${name ? `<p class="lp-fname">${esc(name)}</p>` : ''}
        <p class="lp-where" id="lp-desc">${deeper ? 'You went deeper into the dungeon.' : 'Your Floor was set by hand.'} Taking the stairs doesn’t change your Level: you’re a ${HUD.lvlTag(ch.level)} crawler.</p>
        ${lines.length ? `<ul class="lp-got floor">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
        ${next}</div>
      <div class="lp-foot">${btns}</div>`;
  }
  const drawPop = (d, ch) => {
    d.innerHTML = popView(ch, d.dataset.mode);
    d.classList.toggle('fix', d.dataset.mode === 'fix');
    d.classList.toggle('floor', d.dataset.mode === 'floor');
    const f = d.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
  };
  // Show the announcement if the open crawler has a Level change that hasn't been on screen yet
  HUD.checkLevelPop = () => {
    const d0 = document.getElementById('lvl-pop');
    const ch = HUD.state.view === 'sheet' ? cur() : null;
    if (!ch) { if (d0 && d0.open) HUD.closeLevelPop(); return; }
    const n = ch.levelNews; const fix = ch.levelFix; const fl = ch.floorNews;
    const mode = n && !n.seen && !n.shown ? 'up' : fix && !fix.shown ? 'fix' : fl && !fl.shown ? 'floor' : null;
    if (!mode) { if (d0 && d0.open && d0.dataset.cid !== ch.id) HUD.closeLevelPop(); return; }
    if (mode === 'up') n.shown = true; else if (mode === 'fix') fix.shown = true; else fl.shown = true;
    HUD.Store.save(ch);
    const d = popEl();
    d.dataset.mode = mode; d.dataset.cid = ch.id;
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
    drawPop(d, ch);
    if (mode !== 'fix' && navigator.vibrate) { try { navigator.vibrate([40, 60, 90]); } catch (e) { /* not supported */ } }
  };
  // A screen opened after the announcement would cover it; put the announcement back on top
  HUD.raiseLevelPop = () => {
    const d = document.getElementById('lvl-pop'); if (!d || !d.open) return;
    const ch = cur(); if (!ch || d.dataset.cid !== ch.id) return;
    try { d.close(); d.showModal(); } catch (e) { /* keep it as is */ }
    drawPop(d, ch);
  };
  HUD.closeLevelPop = () => {
    const d = document.getElementById('lvl-pop'); if (!d) return;
    if (d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } }
    d.innerHTML = '';
    setTimeout(() => HUD.checkLevelPop(), 0); // a correction waiting behind a Level up
  };
  /* ---------- Toward the next Level: the play clock and grinding (C&C pp.43–44) ---------- */
  const ic = (k) => (HUD.icon && HUD.icon[k]) || '';
  const clockCard = (ch) => {
    const pc = R.playClock(ch);
    const state = pc.due ? 'due' : pc.running ? 'on' : pc.started ? 'paused' : 'off';
    const big = pc.started ? R.clockHM(Math.min(pc.ms, R.PLAY_BLOCK_MS)) : '0:00';
    const sub = pc.due ? '2 hours are up!' : pc.running ? `${R.clockHM(pc.left)} to go` : pc.started ? 'Paused' : 'Not started';
    const toggle = pc.running ? `<button class="btn small" data-act="pc-pause">Pause</button>` : `<button class="btn small" data-act="pc-start">${pc.started ? 'Resume' : 'Start clock'}</button>`;
    return `<section class="lv-card pclock ${state}" data-pc-card="${state}">
      <div class="lv-h">${ic('clock')}<span>2 hours of play</span><b class="lv-amt">+1</b></div>
      <div class="lv-big"><span data-pc-big>${big}</span><small>of 2:00</small></div>
      <div class="lv-bar" role="progressbar" aria-label="Play clock" aria-valuemin="0" aria-valuemax="120" aria-valuenow="${Math.round(Math.min(pc.ms, R.PLAY_BLOCK_MS) / 60000)}"><i data-pc-bar style="width:${pc.pct}%"></i></div>
      <div class="lv-sub" data-pc-sub>${esc(sub)}</div>
      <div class="lv-btns">${toggle}<button class="btn small${pc.due ? ' primary' : ''}" data-act="block-end">End block</button>${pc.started && !pc.running ? '<button class="btn ghost small" data-act="pc-reset">Reset</button>' : ''}</div>
    </section>`;
  };
  const grindCard = (ch) => {
    const g = R.grindProgress(ch);
    return `<section class="lv-card grind">
      <div class="lv-h">${ic('swords')}<span>Grinding</span><b class="lv-amt">+1</b></div>
      <div class="lv-big"><span>${g.have}</span><small>of ${g.need} hours</small></div>
      <div class="lv-bar" role="progressbar" aria-label="Grinding hours toward the next Level" aria-valuemin="0" aria-valuemax="${g.need}" aria-valuenow="${g.have}"><i style="width:${g.pct}%"></i></div>
      <div class="lv-sub">${g.left} more hour${g.left === 1 ? '' : 's'} to Level ${num(ch.level, 1) + 1}. You need hours equal to your Level.</div>
      <div class="lv-btns"><button class="btn small" data-act="grind">Grind</button></div>
    </section>`;
  };
  const progress = (ch) => `<div class="group-head">Toward your next Level</div>
    <div class="lv-prog">${clockCard(ch)}${grindCard(ch)}</div>
    <p class="hint" style="margin:6px 0 0">Start the clock when play starts and pause it for breaks. ${HUD.Store.campaign ? 'Your GM can also end the block for everyone, which resets it. ' : ''}Grinding hours add up across days and Floors (C&amp;C p.44).</p>`;

  /* ---------- Record Levels: every way the book gives them (C&C p.43) ---------- */
  const REC = [
    { k: 'block', act: 'block-end', t: '2 hours of play', amt: '+1', d: 'Ends the block' },
    { k: 'quest', act: 'lvl-rec', t: 'Quest done', amt: '+1 or more', d: 'GM may add more' },
    { k: 'boss', act: 'lvl-rec', t: 'Boss killed', amt: '+1 to +6', d: 'By its tier' },
    { k: 'kill', act: 'lvl-rec', t: 'Crawler kill', amt: '1d6 ± gap', d: 'Their Level counts' },
    { k: 'grind', act: 'grind', t: 'Grinding', amt: 'hours = Level', d: 'On weak Mobs' },
    { k: 'gm', act: 'lvl-rec', t: 'GM award', amt: '+any', d: 'Anything else' },
  ];
  const recordGrid = () => `<div class="group-head">Record Levels</div>
    <div class="lv-rec">${REC.map((r) => { const def = R.levelKindDef(r.k);
      return `<button class="lv-rbtn ${r.k}" data-act="${r.act}" data-k="${r.k}"><span class="lr-ic">${ic(def.ic)}</span><span class="lr-t">${esc(r.t)}</span><span class="lr-d">${esc(r.d)}</span><span class="lr-amt">${esc(r.amt)}</span></button>`; }).join('')}</div>
    <p class="hint" style="margin:6px 0 0">Levels your GM sends from the GM console arrive on their own: don’t record them again. Levels never raise Skills by themselves (Core p.169).</p>`;

  /* ---------- History: how this crawler got to their Level ---------- */
  const when = (t) => { try { const d = new Date(t); const today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  const histRow = (x, canUndo) => {
    const def = R.levelKindDef(x.kind); const n = num(x.n);
    const what = x.kind === 'start' ? x.why : `${x.why}${x.note ? `: ${x.note}` : ''}`;
    return `<div class="lv-hrow ${x.kind}${x.undone ? ' undone' : ''}${n < 0 ? ' down' : ''}">
      <span class="lh-ic">${ic(def.ic)}</span>
      <div class="lh-txt"><div class="lh-t"><b class="lh-n">${n > 0 ? '+' : ''}${n}</b> ${esc(what)}</div>
        <div class="lh-m">Level ${num(x.from)} → ${num(x.to)} • Floor ${num(x.floor, 1)} • ${esc(when(x.at))}${x.undone ? ' • <b>taken back</b>' : ''}</div></div>
      ${canUndo && !x.undone && n > 0 && x.kind !== 'start' ? `<button class="btn ghost small" data-act="lvl-undo" data-id="${esc(x.id)}" aria-label="Take back ${n > 0 ? '+' : ''}${n} from ${esc(def.label)}">Undo</button>` : ''}
    </div>`;
  };
  const history = (ch) => {
    const all = R.levelHistory(ch); const tot = R.levelTotals(ch);
    const showAll = !!HUD.state.lvlHistAll;
    const rows = showAll ? all : all.slice(0, 5);
    const chips = R.LEVEL_KINDS.filter((k) => tot[k.k]).map((k) => `<span class="lv-tot ${k.k}">${ic(k.ic)}${esc(k.short)} <b>${tot[k.k] > 0 ? '+' : ''}${tot[k.k]}</b></span>`).join('');
    return `<div class="group-head">How you got to Level ${num(ch.level, 1)}</div>
      ${chips ? `<div class="lv-tots">${chips}</div>` : ''}
      ${all.length ? `<div class="lv-hist">${rows.map((x) => histRow(x, true)).join('')}</div>
        `
        : '<p class="small" style="margin:0">No Levels recorded yet. Every Level you gain shows up here with where it came from.</p>'}
      <div class="lv-hfoot">${all.length > 5 ? `<button class="btn ghost small" data-act="lvl-hist-all">${showAll ? 'Show fewer' : `Show all ${all.length}`}</button>` : ''}<button class="btn ghost small" data-act="lvl-rec" data-k="set">Fix my Level</button></div>`;
  };

  function hubView(ch) {
    const todo = HUD.levelTodo(ch);
    const hard = todo.filter((x) => !x.soft); const soft = todo.filter((x) => x.soft);
    const f = num(ch.floor, 1);
    const tut = f < 3 ? `<p class="small" style="margin:6px 0 0">On Floors 1–2, Levels bank: reaching Floor 3 pays (Level − 1) × 3 = <b>${(Math.max(1, num(ch.level, 1)) - 1) * 3}</b> Stat points, then Race and Class (Core p.128).</p>` : '';
    const over15 = (ch.skills || []).filter((s) => num(s.rank) > 15);
    const r16 = over15.length && f < 6 ? `<p class="hint">${esc(over15.map((s) => s.n).join(', '))} ${over15.length === 1 ? 'is' : 'are'} past Rank 15: benefits above Rank 15 come online on the Sixth Floor (Core p.128).</p>` : '';
    const todoRow = (x) => `<div class="row"><div><div class="t" style="font-size:17px">${esc(x.t)}</div><div class="meta">${esc(x.d)}</div></div><button class="btn small${x.soft ? '' : ' primary'}" data-act="${x.act}">${esc(x.btn)}</button></div>`;
    const body = `${newsBox(ch)}
      <div class="tag-row hub-tags" style="margin-top:${ch.levelNews && !ch.levelNews.seen ? 12 : 0}px">${HUD.lvlTag(ch.level, `<small>of ${R.LEVEL_CAP}</small>`)}${HUD.floorTag(f)}<span class="small">${esc([ch.race, ch.cls].filter(Boolean).join(' '))}</span><button class="btn ghost" style="padding:0;min-height:44px" data-act="lvf-help">Level vs Floor</button></div>
      ${tut}
      ${hard.length ? `<div class="group-head">Waiting for you</div><div class="list">${hard.map(todoRow).join('')}</div>` : ''}
      ${progress(ch)}
      ${recordGrid()}
      ${history(ch)}
      ${soft.length ? `<div class="group-head">Also coming up</div><div class="list">${soft.map(todoRow).join('')}</div>` : ''}
      ${r16}`;
    return { title: 'Level up', body, foot: '<button class="btn primary" data-act="modal-close">Done</button>' };
  }
  HUD.levelHub = function () {
    const ch = cur(); if (!ch) return;
    const v = hubView(ch);
    if (ch.levelNews && !ch.levelNews.seen) { ch.levelNews.seen = true; HUD.Store.save(ch); HUD.render(); }
    HUD.state.hub = true; HUD.state.hubView = 'main';
    M.open({ title: v.title, body: v.body, foot: v.foot, wide: true, onClose: () => { HUD.state.hub = false; HUD.state.hubView = null; } });
  };
  // Redraw the Level up screen in place (keeps its scroll position)
  const refreshHub = () => {
    const ch = cur(); if (!ch || !HUD.state.hub || HUD.state.hubView !== 'main' || !M.isOpen()) return;
    const d = HUD.$('#modal'); const y = d.scrollTop;
    M.update(hubView(ch).body); d.scrollTop = y;
  };

  /* ---------- Record one gain: Quest, Boss, crawler kill, GM award, or a fix by hand ---------- */
  const BOSSES = (D.LEVEL_SOURCES || []).filter((s) => /Boss$/.test(s.label));
  const DUPE_MS = { quest: 15 * 60000, boss: 15 * 60000, gm: 10 * 60000 };
  const recState = () => HUD.state.rec || {};
  // Levels this entry gives, and a line explaining the math (null when something is missing)
  const recCalc = (ch) => {
    const r = recState(); const L = num(ch.level, 1);
    if (r.k === 'kill') {
      const their = Math.floor(num(r.their)); const d6 = num(r.d6);
      if (their < 1 || d6 < 1) return null;
      const n = R.crawlerKillLevels(L, their, d6); const gap = their - L;
      const math = gap > 0 ? `d6 ${d6} + ${gap} (they were ${gap} Level${gap === 1 ? '' : 's'} higher) = ${d6 + gap}${d6 + gap > 15 ? ', max 15' : ''}`
        : gap < 0 ? `d6 ${d6} − ${-gap} (you were ${-gap} Level${gap === -1 ? '' : 's'} higher) = ${d6 + gap}${d6 + gap < 1 ? ', min 1' : ''}`
          : `d6 ${d6} (same Level)`;
      return { n, math };
    }
    if (r.k === 'set') { const v = Math.floor(num(r.to)); return v >= 1 && v <= R.LEVEL_CAP && v !== L ? { n: v - L, to: v } : null; }
    if (r.k === 'boss' && !r.tier) return null; // the book sets Levels by the Boss's tier
    const n = Math.floor(num(r.n)); return n >= 1 ? { n } : null;
  };
  const previewHTML = (ch) => {
    const c = recCalc(ch); const L = num(ch.level, 1);
    if (!c) return `<span class="muted">${recState().k === 'kill' ? 'Enter their Level and your d6.' : recState().k === 'boss' ? 'Choose the Boss’s tier.' : 'Choose how many Levels.'}</span>`;
    const to = Math.max(1, Math.min(R.LEVEL_CAP, L + c.n));
    return `${c.math ? `<div class="rp-math">${esc(c.math)}</div>` : ''}<div class="tag-row">${HUD.lvlTag(L)}<span class="rp-arw" aria-hidden="true">→</span>${HUD.lvlTag(to)}<b class="rp-n${c.n < 0 ? ' down' : ''}">${c.n > 0 ? '+' : ''}${c.n} Level${Math.abs(c.n) === 1 ? '' : 's'}</b></div>`;
  };
  const stepper = (n) => `<div class="step" role="group" aria-label="Levels"><button data-act="rec-n" data-d="-1" aria-label="One fewer Level">−</button><output aria-live="polite">${n}</output><button data-act="rec-n" data-d="1" aria-label="One more Level">+</button></div>`;
  function recView(ch) {
    const r = recState(); const def = R.levelKindDef(r.k);
    const dupe = DUPE_MS[r.k] ? R.recentLevel(ch, r.k, DUPE_MS[r.k]) : null;
    const warn = dupe ? `<div class="warn">You recorded ${esc(dupe.why)}${dupe.note ? `: ${esc(dupe.note)}` : ''} (+${dupe.n}) ${esc(HUD.timeAgo(dupe.at))}. Only record it again if it’s a different ${r.k === 'boss' ? 'Boss' : r.k === 'quest' ? 'Quest' : 'award'}.</div>` : '';
    const name = (lbl, ph) => `<label class="field"><span class="lbl">${lbl} (optional)</span><input class="input" data-act-input="rec-name" value="${esc(r.name || '')}" placeholder="${esc(ph)}" maxlength="60" autocomplete="off"></label>`;
    let body = '';
    if (r.k === 'quest') {
      body = `<p class="small" style="margin-top:0">Completing a Quest gives at least 1 Level, and more if it took place across several Floors. Your GM decides (C&amp;C p.43).</p>
        <div class="field"><span class="lbl">Levels</span>${stepper(r.n)}</div>${name('Quest', 'e.g. Find the lost Goblin')}`;
    } else if (r.k === 'boss') {
      body = `<p class="small" style="margin-top:0">Each party member gains Levels by the Boss’s tier. Your GM can change it if the fight was very easy or very hard. The killing blow earns a better loot box, not more Levels (C&amp;C p.43).</p>
        <div class="lv-tiers" role="group" aria-label="Boss tier">${BOSSES.map((b) => `<button class="opt" data-act="rec-tier" data-k="${esc(b.k)}" aria-pressed="${r.tier === b.k}"><span class="on">${esc(b.label.replace(/ Boss$/, ''))}</span><span class="lr-amt">+${b.levels}</span></button>`).join('')}</div>
        <div class="field" style="margin-top:12px"><span class="lbl">Levels${r.tier ? ` (book: +${(BOSSES.find((b) => b.k === r.tier) || {}).levels})` : ''}</span>${stepper(r.n)}</div>${name('Boss', 'e.g. The Hoarder')}`;
    } else if (r.k === 'kill') {
      body = `<p class="small" style="margin-top:0">Roll 1d6. If they were a higher Level, add the difference (15 at most). If not, subtract it (1 at least) (C&amp;C p.43).</p>
        <label class="field"><span class="lbl">Their Level</span><input class="input num" type="number" min="1" max="${R.LEVEL_CAP}" inputmode="numeric" data-act-input="rec-their" value="${esc(r.their || '')}" ${r.their ? '' : 'autofocus'}></label>
        <div class="field"><span class="lbl">Your d6</span><div class="chips lv-d6">${[1, 2, 3, 4, 5, 6].map((v) => `<button class="chip" data-act="rec-d6" data-v="${v}" aria-pressed="${num(r.d6) === v}">${v}</button>`).join('')}<button class="btn small dice" data-act="rec-roll">Roll for me</button></div></div>
        ${name('Who', 'Crawler’s name')}`;
    } else if (r.k === 'gm') {
      body = `<p class="small" style="margin-top:0">For Levels your GM gives at the table. Levels sent from the GM console arrive on their own.</p>
        <div class="field"><span class="lbl">Levels</span>${stepper(r.n)}</div>${name('Reason', 'What your GM said')}`;
    } else if (r.k === 'set') {
      body = `<p class="small" style="margin-top:0">Use this to fix a mistake. To take back one entry, use Undo in the history instead. The change is kept in your history as “Set by hand”.</p>
        <label class="field"><span class="lbl">${HUD.icon.trophy} Crawler Level</span><input class="input num" type="number" min="1" max="${R.LEVEL_CAP}" inputmode="numeric" data-act-input="rec-to" value="${esc(r.to != null ? r.to : ch.level)}" autofocus></label>`;
    }
    const ok = !!recCalc(ch);
    return { title: def.label === 'Set by hand' ? 'Fix my Level' : def.label,
      body: `${warn}${body}<div class="rec-prev" id="rec-prev" aria-live="polite">${previewHTML(ch)}</div>`,
      foot: `<button class="btn" data-act="lvl-hub-back">Back</button><button class="btn primary" data-act="rec-go" id="rec-go" ${ok ? '' : 'disabled'}>${r.k === 'set' ? 'Set Level' : 'Record'}</button>` };
  }
  const showRec = () => { HUD.state.hubView = 'rec'; showIn(recView(cur())); };
  // Update only the preview and the Record button, so typing isn't interrupted
  const updatePreview = () => { const ch = cur(); const p = HUD.$('#rec-prev'); if (p) p.innerHTML = previewHTML(ch); const b = HUD.$('#rec-go'); if (b) b.disabled = !recCalc(ch); };

  /* Take back one recorded gain (it stays in the history, crossed out) */
  function undoView(ch, id) {
    const e = (ch.levelLog || []).find((x) => x.id === id); if (!e) return null;
    const L = num(ch.level, 1); const to = Math.max(1, L - num(e.n));
    return { title: 'Take back Levels?',
      body: `<p style="margin-top:0">Take back <b>+${num(e.n)}</b> from <b>${esc(e.why)}${e.note ? `: ${esc(e.note)}` : ''}</b> (${esc(when(e.at))})?</p>
        <div class="tag-row">${HUD.lvlTag(L)}<span class="rp-arw" aria-hidden="true">→</span>${HUD.lvlTag(to)}</div>
        <p class="hint">For a Level recorded by mistake or twice. The entry stays in your history, crossed out.${num(ch.floor, 1) >= 3 ? ' Stat points already paid stay in your pool.' : ''}</p>`,
      foot: `<button class="btn" data-act="lvl-hub-back">Back</button><button class="btn attack" data-act="lvl-undo-go" data-id="${esc(id)}">Take back</button>` };
  }
  // After a Race or Class is applied from the Level up screen, come back to it
  HUD.levelHubAfter = () => { if (HUD.state.hubFlow) { HUD.state.hubFlow = false; setTimeout(() => HUD.levelHub(), 0); } };

  // Stat points (Core p.169): spend one at a time, with an undo for mis-taps in this sitting
  function statsView(ch) {
    R.syncStatPoints(ch);
    const pool = R.statPool(ch);
    const undo = (HUD.state.statUndo || []).length;
    const rows = (D.STATS || []).map((s) => {
      const un = R.unenhanced(ch, s.k); const cap = R.statCap(ch, s.k);
      const capped = un >= cap;
      return `<div class="row"><div><div class="t" style="font-size:17px">${s.name}</div><div class="meta">Unenhanced ${un} • Enhanced ${R.enhanced(ch, s.k)} • Mod ${R.mod(ch, s.k) >= 0 ? '+' : ''}${R.mod(ch, s.k)}${cap !== Infinity ? ` • capped at ${cap}` : ''}</div></div>
        <button class="btn small" data-act="lvl-stat" data-k="${s.k}" ${pool < 1 || capped ? 'disabled' : ''} aria-label="Add 1 to ${s.name}">+1</button></div>`;
    }).join('');
    return { title: 'Spend Stat points',
      body: `<p style="margin-top:0"><b>${pool}</b> point${pool === 1 ? '' : 's'} to spend.</p>
        <p class="hint" style="margin-top:0">Health per slot follows your CON Mod${ch.hbStat === 'cha' ? ' (CHA for you)' : ch.hbStat === 'dex' ? ' (DEX for you)' : ''}, Max Mana your INT, Evade your DEX. ${ch.raceId || ch.classId ? '' : 'Some Races and Classes need a Stat: spend before choosing (Core p.128).'}</p>
        <div class="list">${rows}</div>`,
      foot: `<button class="btn" data-act="lvl-stat-undo" ${undo ? '' : 'disabled'}>Undo last point</button><button class="btn primary" data-act="lvl-hub">${pool ? 'Later' : 'Done'}</button>` };
  }
  const showIn = (v) => { if (M.isOpen()) { M.update(v.body, v.foot); const h = HUD.$('#m-title'); if (h) h.textContent = v.title; } else M.open({ title: v.title, body: v.body, foot: v.foot, wide: true }); };

  /* Level vs Floor: the two numbers side by side, in their colors. Opened from the Floor chip in the header,
   * the Level up screen, Crawler details, and character creation. */
  HUD.lvfHelp = () => {
    const ch = cur(); const wasHub = !!HUD.state.hub; HUD.state.hub = false;
    const L = ch ? num(ch.level, 1) : null; const F = ch ? num(ch.floor, 1) : null; const name = ch ? HUD.floorName(F) : '';
    M.open({ title: 'Level vs Floor', wide: true,
      body: `<div class="lvf">
        <section class="lvf-card lvl"><div class="lvf-h">${HUD.icon.trophy}<span>Level</span>${ch ? `<b>${L}</b>` : ''}</div><div class="lvf-b">
          <p class="lvf-what"><b>Your crawler.</b> How strong and experienced you are.</p>
          <ul><li>Goes <b>up</b>: +1 every 2 hours of play, and for Quests, Bosses, crawler kills, and grinding (Core pp.169–171).</li>
            <li>On Floor 3 and deeper, each Level gives 3 Stat points (Core p.169). The cap is Level ${R.LEVEL_CAP}.</li>
            <li>Always <b>yellow</b>, with a trophy.</li></ul></div></section>
        <section class="lvf-card floor"><div class="lvf-h">${HUD.icon.stairs}<span>Floor</span>${ch ? `<b>${F}</b>` : ''}</div><div class="lvf-b">
          <p class="lvf-what"><b>The dungeon.</b> Where you are${name ? `: ${esc(name)}` : ''}.</p>
          <ul><li>Goes <b>deeper</b> (1, 2, 3…) when you take the stairs down at the end of a floor.</li>
            <li>Floors 1–2 are the Tutorial Floors. Race and Class unlock on Floor 3, not at a Level (Core p.128).</li>
            <li>Some rolls add the Floor number (written F in the books).</li>
            <li>Always <b>blue</b>, with stairs.</li></ul></div></section></div>
        <p class="lvf-note">They don’t move together. Taking the stairs doesn’t change your Level, and gaining Levels doesn’t move you to another Floor. A Level 10 crawler can still be on Floor 1.</p>`,
      foot: `${wasHub ? '<button class="btn" data-act="lvl-hub">Back to Level up</button>' : ''}<button class="btn primary" data-act="modal-close">Got it</button>` });
  };

  Object.assign(HUD.sheetActions, {
    'lvf-help': () => HUD.lvfHelp(),
    'lvl-pop-ok': () => HUD.closeLevelPop(),
    'lvl-pop-hub': () => { HUD.closeLevelPop(); if (!HUD.state.hub) HUD.levelHub(); },
    'level-up': () => HUD.levelHub(),
    'lvl-hub': () => { M.close(); HUD.levelHub(); },
    'lvl-stats': () => { HUD.state.statUndo = []; showIn(statsView(cur())); },
    'lvl-stat': (el) => {
      const ch = cur(); const k = el.dataset.k;
      if (!R.spendStatPoint(ch, k)) return;
      (HUD.state.statUndo = HUD.state.statUndo || []).push(k);
      R.log(ch, `Stat point: +1 ${k.toUpperCase()} (now ${R.unenhanced(ch, k)}).`);
      HUD.Store.save(ch); HUD.render();
      showIn(statsView(ch));
    },
    'lvl-stat-undo': () => {
      const ch = cur(); const k = (HUD.state.statUndo || []).pop(); if (!k) return;
      ch.stats[k].un = Math.max(1, R.unenhanced(ch, k) - 1); ch.statPool = R.statPool(ch) + 1;
      R.log(ch, `Stat point taken back from ${k.toUpperCase()}.`);
      HUD.Store.save(ch); HUD.render();
      showIn(statsView(ch));
    },
    'lvl-race': () => { HUD.state.hubFlow = true; M.close(); HUD.sheetActions['race-open'](); },
    // Getting to the Third Floor (Core p.128)
    'lvl-third': () => {
      const ch = cur(); const f = num(ch.floor, 1);
      showIn({ title: 'The Third Floor',
        body: `<p style="margin-top:0">The Core gives Race and Class when a crawler <b>reaches Floor 3</b>, the Third Floor of the dungeon (p.128), not at a crawler Level. A crawler made to start there begins at Level 10 (p.115).</p>
          <div class="tag-row">${HUD.lvlTag(ch.level)}${HUD.floorTag(f)}</div>
          <p class="small">When you finish a floor in play, use <b>End of floor</b>: it rolls your end-of-floor Skill checks and takes you down one Floor. Your Level stays the same.</p>
          <p class="small">If your GM is starting you on Floor 3 (or you’ve already arrived), go there now. The Levels you gained on Floors 1–2 pay (Level − 1) × 3 = ${(Math.max(1, num(ch.level, 1)) - 1) * 3} Stat points, then you choose your Race and Class.</p>`,
        foot: `<button class="btn" data-act="lvl-hub">Back</button>${f === 2 ? '<button class="btn" data-act="floor-end">End of floor</button>' : ''}<button class="btn primary" data-act="lvl-third-go">Go to Floor 3</button>` });
    },
    'lvl-third-go': () => {
      const ch = cur(); if (num(ch.floor, 1) >= 3) return;
      const from = num(ch.floor, 1);
      ch.floor = 3; ch.clockStart = ch.clock; if (ch.combat) ch.combat.on = false;
      M.close(); commit(ch, `Arrived on the Third Floor (from Floor ${from}).`);
      HUD.levelHub();
    },
    // Third Floor crawler creation steps (Core p.115)
    'lvl-exp': () => { const ch = cur(); ch.start3 = Object.assign({}, ch.start3, { exp: true }); commit(ch, 'Tutorial Floor Experiences done (Core p.118).'); HUD.levelHub(); },
    'lvl-loot': () => {
      showIn({ title: 'Acquired Loot (Table 25)',
        body: `<p class="small" style="margin-top:0">Roll a d4 or choose a row. You may take Spells instead of the Weapon, Armor, or Item, but not the Consumable. Your GM supplies the items (Core p.115; Loot, p.215).</p>
          <div class="opt-grid">${R.TABLE_25.map((t, i) => `<button class="opt" data-act="lvl-loot-pick" data-i="${i}"><span class="num">${i + 1}</span><span class="os">${esc(t)}</span></button>`).join('')}</div>`,
        foot: '<button class="btn" data-act="lvl-hub">Back</button><button class="btn dice primary" data-act="lvl-loot-roll">Roll d4</button>' });
    },
    'lvl-loot-roll': () => HUD.sheetActions['lvl-loot-pick']({ dataset: { i: String(R.rng(4) - 1), rolled: '1' } }),
    'lvl-loot-pick': (el) => {
      const ch = cur(); const i = +el.dataset.i; const t = R.TABLE_25[i]; if (!t) return;
      ch.start3 = Object.assign({}, ch.start3, { loot: i });
      ch.story = ch.story || {};
      ch.story.notes = [ch.story.notes, `Acquired Loot (Core Table 25, ${el.dataset.rolled ? `rolled ${i + 1}` : `chose ${i + 1}`}): ${t}.`].filter(Boolean).join('\n');
      commit(ch, `Acquired Loot, Table 25 row ${i + 1}: ${t}.`);
      HUD.toast(`${esc(t)}. Saved to your Story notes; your GM supplies the items.`, { title: `Table 25: ${i + 1}` });
      M.close(); HUD.levelHub();
    },
    'lvl-pop': () => { const ch = cur(); const v = R.startPopularity(ch); ch.popularity = v; ch.start3 = Object.assign({}, ch.start3, { pop: true }); commit(ch, `Starting Popularity ${v} (CHA Mod × 2, Core p.115).`); HUD.levelHub(); },
    'lvl-class': () => { HUD.state.hubFlow = true; M.close(); HUD.sheetActions['class-open'](); },

    // Back to the main Level up screen from a sub-screen
    'lvl-hub-back': () => { HUD.state.rec = null; HUD.levelHub(); },
    'lvl-hist-all': () => { HUD.state.lvlHistAll = !HUD.state.lvlHistAll; refreshHub(); },
    // Play clock (a table timer for "every 2 hours of play", C&C p.43)
    'pc-start': () => { const ch = cur(); R.playStart(ch); HUD.Store.save(ch); HUD.render(); refreshHub(); },
    'pc-pause': () => { const ch = cur(); R.playPause(ch); HUD.Store.save(ch); HUD.render(); refreshHub(); },
    'pc-reset': () => { const ch = cur(); R.playReset(ch); HUD.Store.save(ch); HUD.render(); refreshHub(); },
    // Record a gain
    'lvl-rec': (el) => {
      const ch = cur(); const k = el.dataset.k;
      HUD.state.rec = { k, n: 1, name: '', tier: null, their: '', d6: null, to: k === 'set' ? num(ch.level, 1) : null };
      if (!HUD.state.hub) { HUD.levelHub(); }
      showRec();
    },
    'rec-n': (el) => { const r = recState(); r.n = Math.max(1, Math.min(50, num(r.n, 1) + num(el.dataset.d))); showRec(); },
    'rec-tier': (el) => { const r = recState(); const b = BOSSES.find((x) => x.k === el.dataset.k); if (!b) return; r.tier = b.k; r.n = b.levels; showRec(); },
    'rec-d6': (el) => { recState().d6 = num(el.dataset.v); showRec(); },
    'rec-roll': () => { recState().d6 = R.rng(6); recState().rolled = true; showRec(); },
    'rec-go': () => {
      const ch = cur(); const r = recState(); const c = recCalc(ch); if (!c) return;
      const def = R.levelKindDef(r.k); const note = String(r.name || '').trim();
      if (r.k === 'set') { ch.level = c.to; ch.lvlWhy = 'Set by hand'; ch.lvlKind = 'set'; }
      else {
        const tier = r.k === 'boss' && r.tier ? (BOSSES.find((b) => b.k === r.tier) || {}).label : '';
        ch.level = num(ch.level, 1) + c.n;
        ch.lvlKind = r.k;
        ch.lvlWhy = r.k === 'kill' ? `Killed a Level ${Math.floor(num(r.their))} crawler (${r.rolled ? 'rolled' : 'd6'} ${r.d6})` : r.k === 'boss' ? (tier || 'Boss killed') : r.k === 'quest' ? 'Completed a Quest' : 'GM award';
        ch.lvlNote = note;
      }
      const msg = r.k === 'set' ? `Level set to ${c.to} by hand.` : `+${c.n} Level${c.n === 1 ? '' : 's'}: ${def.label}${note ? ` (${note})` : ''}.${c.math ? ` ${c.math}.` : ''} Level ${ch.level}.`;
      HUD.state.rec = null;
      M.close(); commit(ch, msg);
      HUD.levelHub();
    },
    // Take back one entry
    'lvl-undo': (el) => { const v = undoView(cur(), el.dataset.id); if (!v) return; HUD.state.hubView = 'undo'; showIn(v); },
    'lvl-undo-go': (el) => {
      const ch = cur(); const e = R.undoLevel(ch, el.dataset.id); if (!e) { HUD.levelHub(); return; }
      M.close(); commit(ch, `Took back +${e.n} Level${e.n === 1 ? '' : 's'} (${e.why}${e.note ? `: ${e.note}` : ''}). Level ${ch.level}.`);
      HUD.levelHub();
    },
  });
  Object.assign(HUD.sheetInputActions, {
    'rec-name': (el) => { recState().name = el.value; },
    'rec-their': (el) => { recState().their = el.value; updatePreview(); },
    'rec-to': (el) => { recState().to = el.value; updatePreview(); },
  });

  // Keep the play clock moving on screen. When it reaches 2 hours, the Level up button lights up.
  HUD.tickPlayClock = () => {
    if (typeof document === 'undefined' || document.hidden) return;
    const ch = HUD.state.view === 'sheet' ? cur() : null; if (!ch) return;
    const pc = R.playClock(ch);
    const strip = document.querySelector('[data-pc-strip]');
    if (strip && +strip.dataset.pcStrip !== (pc.due ? 1 : 0) && !M.isOpen()) { HUD.render(); return; }
    document.querySelectorAll('[data-pc-line="1"]').forEach((el) => { const t = progressLine(ch); if (t) el.textContent = t; });
    const card = document.querySelector('[data-pc-card]');
    if (card) {
      const state = pc.due ? 'due' : pc.running ? 'on' : pc.started ? 'paused' : 'off';
      if (card.dataset.pcCard !== state) { refreshHub(); return; }
      const big = card.querySelector('[data-pc-big]'); if (big) big.textContent = R.clockHM(Math.min(pc.ms, R.PLAY_BLOCK_MS));
      const bar = card.querySelector('[data-pc-bar]'); if (bar) bar.style.width = pc.pct + '%';
      const sub = card.querySelector('[data-pc-sub]'); if (sub && pc.running && !pc.due) sub.textContent = `${R.clockHM(pc.left)} to go`;
    }
  };
  if (typeof setInterval !== 'undefined' && typeof document !== 'undefined') {
    setInterval(HUD.tickPlayClock, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) HUD.tickPlayClock(); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
