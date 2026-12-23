/* Crawler HUD — Class Options: the Class tree (hud-v41).
 * One picture of every Class a crawler could take: You → the 12 Class Types (10 Core types plus the secondary
 * Merchant and Necromancer) → the Classes of each type. Each Class Type shows how many of its Classes are open to you,
 * which Stats its Classes raise, the Skills they give most often, and your best fit. Each Class shows its Stat changes,
 * main Skills, how well it fits your Skills and Stats (the measure the System AI uses for its three picks), and why it's
 * closed if it is. A Class appears under every type it belongs to (Gladiator is a Barbarian and a Bard).
 * Opens from the crawler menu (Class Options), the Class picker's "Class tree" tab, the Saferoom Class card and Level up.
 * Before a Race is chosen, the tree can plan for an Earth-based or an Alien Race without changing the sheet. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const C = root.ClassRules;
  if (!HUD || !C || !HUD.classUI) return;
  const esc = HUD.esc;
  const M = HUD.modal;
  const U = HUD.classUI;
  const cur = () => HUD.Store.get(HUD.state.charId);
  const STATS = [['str', 'STR'], ['int', 'INT'], ['con', 'CON'], ['dex', 'DEX'], ['cha', 'CHA']];
  const MAIN = ['Arcanist', 'Barbarian', 'Bard', 'Cleric', 'Druid', 'Fighter', 'Mage', 'Monk', 'Paladin', 'Rogue'];
  const NONE = 'No Class Type listed';
  const PICKS = '★';
  const wideScreen = () => !!(root.matchMedia && root.matchMedia('(min-width: 980px)').matches);
  const ts = () => { const s = U.st(); s.tree = s.tree || { sel: undefined, q: '', only: false, plan: null }; return s.tree; };

  // Before a Race is chosen, plan for an Earth-based or an Alien Race on a copy (the sheet doesn't change)
  const planOf = (ch) => (!C.EARTH_RULE || HUD.raceChosen(ch) ? null : ts().plan || (C.raceKind(ch) === 'alien' ? 'alien' : 'earth'));
  const subjectOf = (ch) => { const p = planOf(ch); return p ? Object.assign({}, ch, { raceId: null, earthRace: p === 'earth' }) : ch; };

  // ---------- What the tree shows ----------
  function model(ch) {
    const who = subjectOf(ch);
    const house = U.houseOn(ch); const pm = ch.classPM !== false;
    const pool = C.all.filter((c) => C.inPool(ch, c));
    const info = {};
    let best = 0;
    pool.forEach((c) => {
      const s = C.status(who, c); const sc = C.score(who, c);
      info[c.id] = { s, sc };
      if (s.ok !== false && sc > best) best = sc;
    });
    pool.forEach((c) => { const i = info[c.id]; i.fit = best > 0 && i.sc > 0 ? Math.max(1, Math.min(5, Math.round((i.sc / best) * 5))) : 0; });
    const picks = (who === ch && !ch.classId ? C.offers(ch, { house, pm }) : C.pickOffers(who, { house, pm })).filter((c) => info[c.id]);
    const rank = (c) => (info[c.id].s.ok === true ? 0 : info[c.id].s.ok === 'ask' ? 1 : 2);
    const order = (a, b) => rank(a) - rank(b) || info[b.id].sc - info[a.id].sc || a.n.localeCompare(b.n);
    // The ten Core Class Types, then any others in the lists (Merchant, Necromancer, and Point Mongo's Warlock, Ranger, Assassin)
    const others = [...new Set(pool.flatMap((c) => c.types))].filter((t) => !MAIN.includes(t)).sort();
    if (pool.some((c) => !c.types.length)) others.push(NONE);
    const types = MAIN.concat(others).map((t) => {
      const cls = pool.filter((c) => (t === NONE ? !c.types.length : c.types.includes(t))).sort(order);
      const open = cls.filter((c) => info[c.id].s.ok === true).length;
      const ask = cls.filter((c) => info[c.id].s.ok === 'ask').length;
      const lean = STATS.map(([k]) => cls.reduce((a, c) => a + Math.max(0, (c.stats || {})[k] || 0), 0) / (cls.length || 1));
      const freq = {};
      cls.forEach((c) => (c.skills || []).forEach((g) => { if (g.v > 0) { const n = C.canon(g.n); freq[n] = (freq[n] || 0) + 1; } }));
      const often = Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b)).slice(0, 3);
      const fit = cls.find((c) => info[c.id].s.ok === true && info[c.id].sc > 0) || null;
      return { t, second: !MAIN.includes(t), cls, open, ask, no: cls.length - open - ask, lean, often, fit };
    });
    const leanMax = Math.max(1, ...types.map((x) => Math.max(...x.lean)));
    const openAll = pool.filter((c) => info[c.id].s.ok === true).length;
    return { who, pool, info, picks, types, leanMax, openAll, order, house };
  }

  // ---------- Pieces ----------
  const statChips = (c) => {
    const out = STATS.filter(([k]) => (c.stats || {})[k]).map(([k, l]) => { const v = c.stats[k]; return `<span class="ct-st ${v > 0 ? 'up' : 'down'}">${l} ${v > 0 ? '+' : '−'}${Math.abs(v)}</span>`; });
    if (c.split) out.push(`<span class="ct-st up">+${c.split.points} split</span>`);
    if (c.dr) out.push(`<span class="ct-st up">DR +${c.dr}</span>`);
    return out.join('');
  };
  const fitDots = (n) => (n ? `<span class="ct-fit" role="img" aria-label="Fit ${n} of 5">${'●'.repeat(n)}<span class="ct-fit-off">${'●'.repeat(5 - n)}</span></span>` : '');
  const hay = (c) => (c.n + ' ' + c.types.join(' ') + ' ' + c.sum + ' ' + C.describe(c).skills.join(' ') + ' ' + C.describe(c).stats.join(' ')).toLowerCase();

  function leaf(ch, m, c, under) {
    const i = m.info[c.id]; const s = i.s;
    const st = ch.classId === c.id ? 'mine' : s.ok === true ? 'ok' : s.ok === 'ask' ? 'ask' : 'no';
    const star = m.picks.includes(c) ? '<span class="ct-star" title="One of the System AI’s three picks">★</span>' : '';
    const others = c.types.filter((t) => t !== under);
    const meta = [fitDots(i.fit), others.length ? `<span>Also ${esc(others.join(', '))}</span>` : '', c.earth ? '<span>Earth Class</span>' : '', `<span>${esc(U.srcLabel(c))}</span>`].filter(Boolean).join('');
    const why = st === 'no' ? `<span class="ct-why">${esc(s.why[0])}</span>` : st === 'ask' ? `<span class="ct-why ask">Ask your GM: ${esc(s.asks[0] || 'needs their OK')}</span>` : '';
    const skills = C.describe(c).skills.slice(0, 3).join(' • ');
    const label = `${c.n}. ${st === 'mine' ? 'Your Class.' : st === 'ok' ? 'Open to you.' : st === 'ask' ? 'Ask your GM.' : 'Not open: ' + s.why[0] + '.'}${i.fit ? ` Fit ${i.fit} of 5.` : ''}`;
    return `<li class="ct-leafwrap"><button class="ct-leaf ${st}" data-act="ct-class" data-id="${c.id}" aria-label="${esc(label)}">
      <span class="ct-ln">${star}${esc(c.n)}${st === 'mine' ? '<span class="tag">Your Class</span>' : ''}</span>
      ${statChips(c) ? `<span class="ct-chips">${statChips(c)}</span>` : ''}
      ${skills ? `<span class="ct-ls">${esc(skills)}</span>` : ''}
      <span class="ct-meta">${meta}</span>${why}</button></li>`;
  }
  const leavesHTML = (ch, m, list, under) => (list.length ? `<ul class="ct-leaves">${list.map((c) => leaf(ch, m, c, under)).join('')}</ul>` : '<p class="hint ct-empty">None match.</p>');

  function typeNode(ch, m, x, list, sel) {
    const tot = x.cls.length;
    const lean = STATS.map(([, l], i) => `<span class="ct-lb"><i style="height:${Math.round((x.lean[i] / m.leanMax) * 100)}%"></i><b>${l}</b></span>`).join('');
    const top = STATS.map(([, l], i) => [l, x.lean[i]]).filter((a) => a[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map((a) => a[0]);
    return `<button class="ct-type${sel ? ' sel' : ''}${x.second ? ' second' : ''}" data-act="ct-toggle" data-t="${esc(x.t)}" aria-expanded="${sel}">
      <span class="ct-thead"><span class="ct-tn">${esc(x.t)}${x.second && x.t !== NONE ? `<small>${x.t === 'Merchant' || x.t === 'Necromancer' ? 'secondary type' : 'Point Mongo type'}</small>` : ''}</span><span class="ct-tc">${x.open} of ${tot} open</span></span>
      <span class="ct-bar" role="img" aria-label="${x.open} open to you, ${x.ask} ask your GM, ${x.no} not open"><i class="ok" style="flex-grow:${x.open}"></i><i class="ask" style="flex-grow:${x.ask}"></i><i class="no" style="flex-grow:${x.no}"></i></span>
      <span class="ct-tbody"><span class="ct-lean" role="img" aria-label="Stats these Classes raise most: ${top.join(', ') || 'none'}">${lean}</span>
      <span class="ct-tinfo"><span class="ct-ts">Often gives ${esc(x.often.join(', ') || '—')}</span>${x.fit ? `<span class="ct-ts">Best fit for you: <b>${esc(x.fit.n)}</b></span>` : ''}
      ${list.length !== tot ? `<span class="ct-ts ct-match">${list.length} shown</span>` : ''}</span></span></button>`;
  }
  function picksNode(m, list, sel) {
    return `<button class="ct-type picks${sel ? ' sel' : ''}" data-act="ct-toggle" data-t="${PICKS}" aria-expanded="${sel}">
      <span class="ct-thead"><span class="ct-tn">★ System AI picks</span><span class="ct-tc">${list.length}</span></span>
      <span class="ct-ts">The three that fit your Skills and Stats best, from three different types where it can (Core p.128)</span></button>`;
  }

  function treeHTML(ch, m) {
    const T = ts(); const q = T.q.trim().toLowerCase();
    const keep = (c) => (!T.only || m.info[c.id].s.ok !== false) && (!q || hay(c).includes(q));
    const picks = m.picks.filter(keep);
    const types = m.types.map((x) => ({ x, list: x.cls.filter(keep) })).filter((y) => y.list.length || (!q && !T.only));
    // Which branch is open: the System AI picks first, then your best fit's type
    if (T.sel === undefined) T.sel = picks.length ? PICKS : ((types.find((y) => y.x.fit) || types[0] || { x: {} }).x.t || null);
    if (wideScreen() && !q && (T.sel == null || (T.sel !== PICKS && !types.some((y) => y.x.t === T.sel)))) T.sel = picks.length ? PICKS : (types[0] && types[0].x.t) || null;
    const branch = (key, node, list, under) => {
      const sel = !q && T.sel === key;
      return `<li class="ct-branch${sel ? ' sel' : ''}">${node(sel)}${sel ? `<div class="ct-inline">${leavesHTML(ch, m, list, under)}</div>` : ''}</li>`;
    };
    const items = [];
    if (picks.length && !q) items.push(branch(PICKS, (sel) => picksNode(m, picks, sel), picks, null));
    types.filter((y) => !y.x.second).forEach((y) => items.push(branch(y.x.t, (sel) => typeNode(ch, m, y.x, y.list, sel), y.list, y.x.t)));
    const sec = types.filter((y) => y.x.second);
    const who = m.who;
    const rootNode = `<div class="ct-rootnode"><span class="ct-rpic" aria-hidden="true">${HUD.portrait(ch.portrait, ch.isAnimal)}</span>
      <span class="ct-rtxt"><b>${esc(ch.name || 'Your crawler')}</b><span class="muted">${esc(HUD.raceChosen(ch) ? ch.race : !C.EARTH_RULE ? 'No Race chosen yet' : planOf(ch) === 'alien' ? 'Planning for an Alien Race' : 'Planning for an Earth-based Race')}${!C.EARTH_RULE || C.isEarth(who) ? '' : ': no Earth Classes'}</span>
      <span class="ct-rsum"><b>${m.openAll}</b> of ${m.pool.length} Classes open to you</span></span></div>`;
    // The selected branch's Classes, beside the tree on a computer
    let pane;
    if (q) {
      const hits = []; const seen = new Set();
      m.types.forEach((x) => x.cls.filter(keep).forEach((c) => { if (!seen.has(c.id)) { seen.add(c.id); hits.push([x.t, c]); } }));
      pane = `<div class="ct-pane-h"><b>${hits.length}</b> Class${hits.length === 1 ? '' : 'es'} match “${esc(T.q.trim())}”</div>${leavesHTML(ch, m, hits.map((h) => h[1]).sort(m.order), null)}`;
    } else if (T.sel === PICKS) pane = `<div class="ct-pane-h">★ System AI picks</div>${leavesHTML(ch, m, picks, null)}`;
    else {
      const y = types.find((z) => z.x.t === T.sel);
      pane = y ? `<div class="ct-pane-h">${esc(y.x.t)} <span class="muted">${y.x.open} of ${y.x.cls.length} open to you</span></div>${leavesHTML(ch, m, y.list, y.x.t)}` : '<p class="hint">Pick a Class Type to see its Classes.</p>';
    }
    return `<div class="ct-wrap${q ? ' searching' : ''}">
      <div class="ct-left">${rootNode}
        <ul class="ct-branches">${items.join('')}</ul>
        ${sec.length ? `<div class="ct-sechead">Other Class Types</div><ul class="ct-branches second">${sec.map((y) => branch(y.x.t, (sel) => typeNode(ch, m, y.x, y.list, sel), y.list, y.x.t)).join('')}</ul>` : ''}
        ${!items.length && !sec.length ? '<p class="hint">No Classes match.</p>' : ''}</div>
      <div class="ct-pane" aria-live="polite">${pane}</div></div>`;
  }

  // ---------- The view ----------
  HUD.classTreeView = (ch) => {
    const T = ts(); const m = model(ch);
    U.st().view = 'tree';
    const plan = planOf(ch);
    const gate = HUD.classGate(ch);
    const body = `${U.tabs('tree')}
      ${U.pathHTML(ch)}
      <div class="ct-controls">
        <input class="input" id="ct-q" type="search" placeholder="Search Classes, Skills, Stats" data-act-input="ct-filter" value="${esc(T.q)}" aria-label="Search Classes">
        <label class="check"><input type="checkbox" id="ct-only" data-act-change="ct-filter" ${T.only ? 'checked' : ''}> Only ones I can take</label>
        <label class="check"><input type="checkbox" data-act="class-house" ${m.house ? 'checked' : ''}> House classes</label>
        <label class="check"><input type="checkbox" data-act="class-pm" ${ch.classPM !== false ? 'checked' : ''}> Point Mongo</label>
        ${plan ? `<div class="ct-planrow"><span class="small">No Race yet. Plan for:</span><div class="seg ct-plan" role="group" aria-label="Plan for a Race type">
          <button data-act="ct-plan" data-v="earth" aria-pressed="${plan === 'earth'}">Earth-based Race</button><button data-act="ct-plan" data-v="alien" aria-pressed="${plan === 'alien'}">Alien Race</button></div></div>` : ''}
      </div>
      <div class="ct-legend" aria-label="Key"><span><i class="sw ok"></i>Open to you</span><span><i class="sw ask"></i>Ask your GM</span><span><i class="sw no"></i>Not open</span><span><span class="ct-star">★</span> System AI pick</span><span>${fitDots(3)} Fit with your Skills and Stats</span><span class="ct-lean ct-lean-key" aria-hidden="true"><span class="ct-lb"><i style="height:70%"></i><b>STR</b></span></span><span>Stats a type’s Classes raise</span></div>
      <div id="ct-tree">${treeHTML(ch, m)}</div>
      <p class="hint">Tap a Class to see everything it gives. ${gate === 'floor' ? 'You choose your Class on the Third Floor (Core p.128); for now this is for planning.' : gate === 'race' ? 'Choose your Race first: it decides which Classes are open (Core p.128).' : ch.classId ? '' : 'Your GM may offer any Class from the list (Core p.128).'}</p>`;
    const foot = '<button class="btn" data-act="modal-close">Close</button>'
      + (gate === 'race' ? '<button class="btn primary" data-act="class-race-first">Choose your Race</button>' : gate === '' && !ch.classId ? '<button class="btn primary" data-act="class-offers">My 3 picks</button>' : '');
    return { title: 'Class Options', body, foot, xl: true };
  };

  const redrawTree = () => { const ch = cur(); const box = HUD.$('#ct-tree'); if (ch && box) box.innerHTML = treeHTML(ch, model(ch)); };
  const keepScroll = () => { const b = HUD.$('#modal .m-body'); const d = HUD.$('#modal'); ts().scroll = [b ? b.scrollTop : 0, d ? d.scrollTop : 0]; };
  const putScroll = () => { const sc = ts().scroll; if (!sc) return; const b = HUD.$('#modal .m-body'); const d = HUD.$('#modal'); if (b) b.scrollTop = sc[0]; if (d) d.scrollTop = sc[1]; };

  Object.assign(HUD.sheetActions, {
    // From the crawler menu, the Saferoom card and Level up: start fresh on the tree
    'class-options': () => { if (M.isOpen()) M.close(); HUD.state.cls = { picks: {}, from: 'tree' }; U.show(HUD.classTreeView(cur())); },
    // Back to the tree from a Class, or the tree tab
    'class-tree': () => { U.st().from = 'tree'; U.show(HUD.classTreeView(cur())); if (U.st().view === 'tree') setTimeout(putScroll, 0); },
    'ct-toggle': (el) => {
      const T = ts(); const t = el.dataset.t;
      T.sel = T.sel === t && !wideScreen() ? null : t;
      redrawTree();
      // On a phone, keep the tapped Class Type in view as its Classes open under it
      const n = HUD.$(`#ct-tree .ct-type[data-t="${CSS && CSS.escape ? CSS.escape(t) : t}"]`);
      if (n && !wideScreen() && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
    },
    'ct-plan': (el) => { ts().plan = el.dataset.v === 'alien' ? 'alien' : 'earth'; ts().sel = undefined; U.show(HUD.classTreeView(cur())); },
    'ct-class': (el) => { keepScroll(); U.st().from = 'tree'; HUD.sheetActions['class-detail'](el); },
  });
  const filter = () => {
    const T = ts();
    T.q = (HUD.$('#ct-q') || {}).value || '';
    T.only = !!(HUD.$('#ct-only') || {}).checked;
    redrawTree();
  };
  HUD.sheetInputActions['ct-filter'] = filter;
  HUD.sheetChangeActions['ct-filter'] = filter;
})(typeof window !== 'undefined' ? window : globalThis);
