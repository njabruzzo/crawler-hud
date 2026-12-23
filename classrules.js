/* Crawler HUD — Third Floor Class selection rules (no DOM).
 *   Core Rulebook pp.128–129: on the Third Floor the System AI recommends three Class options based on the
 *   crawler's Skills and background; the GM may add others. Earth Classes need an Earth-based Race (pp.129–138).
 *   "+X Skill": gain it at that Rank, or add X, never past Rank 10 during selection (Core p.129).
 *   Class Stat changes go to the Unenhanced score. Earth Classes give a Silver Earth Box (Core p.321).
 */
(function (root) {
  'use strict';
  const D = root.DCC;
  const R = root.Rules;
  const CD = root.DCC_CLASSES;
  if (!CD) return;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const lc = (s) => String(s || '').trim().toLowerCase();
  const canon = (n) => { const d = D.find(n); return d ? d.n : n; };
  const rankOf = (ch, n) => num(R.skillRank(ch, canon(n)));
  const SEL_CAP = 10; // Rank limit for class grants during selection (Core p.129)

  const C = { data: CD, all: CD.classes, byId: {} };
  // House rule (user, Nov 21): any Race can take any Class. The Core has Earth Classes need an Earth-based Race (p.129).
  // Set to true to bring the Core's rule back.
  C.EARTH_RULE = false;
  // Where a Class comes from: the Core Rulebook, the campaign's house classes, or Point Mongo (pointmongo.com)
  C.srcLabel = (c) => (c.src === 'house' ? 'House class' : c.src === 'pm' ? 'Point Mongo' : `Core p.${c.pg}`);
  // Which Classes this crawler's lists show: the Core always; house and Point Mongo Classes unless switched off
  C.inPool = (ch, c, o = {}) => (c.src !== 'house' || (o.house != null ? o.house !== false : !ch || ch.classHouse !== false))
    && (c.src !== 'pm' || (o.pm != null ? o.pm !== false : !ch || ch.classPM !== false));
  CD.classes.forEach((c) => { C.byId[c.id] = c; });
  C.find = (id) => C.byId[id] || null;
  C.canon = canon;

  // ---------- Race ----------
  // 'earth' | 'alien' | 'unknown'. A crawler with no Race yet counts as Human. ch.earthRace overrides.
  C.raceKind = (ch) => {
    if (ch.raceId && root.RaceRules) { const r = root.RaceRules.find(ch.raceId); if (r) return r.earth ? 'earth' : 'alien'; }
    if (ch.earthRace === true) return 'earth';
    if (ch.earthRace === false) return 'alien';
    const r = lc(ch.race);
    if (!r) return 'earth';
    if (CD.alienRaces.some((a) => r.includes(lc(a)))) return 'alien';
    if (ch.isAnimal || CD.earthRaces.some((a) => r.includes(lc(a)))) return 'earth';
    return 'unknown';
  };
  C.isEarth = (ch) => C.raceKind(ch) !== 'alien';

  // ---------- Prerequisites ----------
  // state: 'none' | 'ok' | 'ask' (needs the GM's word) | 'fail'
  C.prereq = (ch, c) => {
    const p = c.pre;
    if (!p) return { state: 'none', fails: [], asks: [] };
    const fails = []; const asks = [];
    if (p.popularity != null && num(ch.popularity) < p.popularity) fails.push(`Popularity ${p.popularity}+ (you have ${num(ch.popularity)})`);
    if (p.skill) Object.keys(p.skill).forEach((n) => { if (rankOf(ch, n) < p.skill[n]) fails.push(`${canon(n)} Rank ${p.skill[n]}+ (you have ${rankOf(ch, n)})`); });
    if (p.anySkill) {
      const names = Object.keys(p.anySkill);
      if (!names.some((n) => rankOf(ch, n) >= p.anySkill[n])) fails.push(names.map((n) => `${canon(n)} ${p.anySkill[n]}+`).join(' or '));
    }
    if (p.anySkillOf === 'attack-spell') {
      const ok = (ch.skills || []).some((s) => { const d = D.find(s.n); return d && d.kind === 'spell' && d.atk && num(s.rank) >= p.rank; });
      if (!ok) fails.push(`An attack Spell at Rank ${p.rank}+`);
    }
    if (p.anySkillOf === 'weapon+spell') {
      const w = (ch.skills || []).some((s) => { const d = D.find(s.n); return d && d.kind === 'attack' && num(s.rank) >= p.rank; });
      const sp = (ch.skills || []).some((s) => { const d = D.find(s.n); return d && d.kind === 'spell' && num(s.rank) >= p.rank; });
      if (!w || !sp) fails.push(`A Weapon Skill and a Spell, both Rank ${p.rank}+`);
    }
    if (p.raceTag === 'cat' && !CD.catRaces.some((a) => lc(ch.race).includes(lc(a)))) fails.push('A cat-based Race (Cat, Cat Girl or Cat Boy, Tigran)');
    if (p.achievement && !lc(ch.story && ch.story.achievements).includes(lc(p.achievement))) asks.push(`The ${p.achievement} achievement (not found in your Achievements notes)`);
    // Point Mongo Classes (hud-v41)
    const enh = (k) => num(R.enhanced ? R.enhanced(ch, k) : R.unenhanced(ch, k));
    const STATN = { str: 'STR', int: 'INT', con: 'CON', dex: 'DEX', cha: 'CHA' };
    if (p.statMin) Object.keys(p.statMin).forEach((k) => { if (enh(k) < p.statMin[k]) fails.push(`${STATN[k]} ${p.statMin[k]}+ (you have ${enh(k)})`); });
    if (p.sizeMax != null && num(ch.size, 4) > p.sizeMax) fails.push(`Size ${p.sizeMax} or smaller (you’re Size ${num(ch.size, 4)})`);
    if (p.race && !p.race.includes(ch.raceId)) fails.push(`Only for ${p.race.map((id) => { const r = root.RaceRules && root.RaceRules.find(id); return r ? r.n : id; }).join(' or ')} crawlers`);
    if (p.group) { const members = (CD.groups[p.group.name] || []).map(canon); if (!(ch.skills || []).some((s) => members.includes(s.n) && num(s.rank) >= p.group.rank)) fails.push(`Rank ${p.group.rank}+ in one of your ${p.group.name}`); }
    if (p.dexOverStr && !(enh('dex') > enh('str'))) fails.push(`Higher DEX than STR (you have DEX ${enh('dex')}, STR ${enh('str')})`);
    if (p.weaponsAt) { const w = (CD.groups['Weapon Skills'] || CD.choices.weapon || []).map(canon); const n = (ch.skills || []).filter((s) => w.includes(s.n) && num(s.rank) >= p.weaponsAt.rank).length; if (n < p.weaponsAt.count) fails.push(`Rank ${p.weaponsAt.rank}+ in at least ${p.weaponsAt.count} Weapon Skills (you have ${n})`); }
    if (p.ask) asks.push(p.ask);
    if (p.gender) asks.push(`Female crawlers only (Core p.${c.pg}). Limits from sex, gender and species are optional: the Core gives ways to handle them (p.128).`);
    if (p.special) asks.push(p.text);
    return { state: fails.length ? 'fail' : asks.length ? 'ask' : 'ok', fails, asks };
  };

  // Clubs a class bars you from (ch.story.clubs is where the sheet records club access)
  const CLUB_RE = { 'the Desperado Club': /desperado/i, 'Club Vanquisher': /vanquisher/i };
  C.barred = (ch, c) => (c.bar || []).filter((b) => CLUB_RE[b] && CLUB_RE[b].test((ch.story && ch.story.clubs) || ''));

  // Can this crawler take this class? ok: true | false | 'ask'
  C.status = (ch, c) => {
    const why = [];
    if (C.EARTH_RULE && c.earth && !C.isEarth(ch)) why.push('Earth Class: needs an Earth-based Race');
    const p = C.prereq(ch, c);
    why.push(...p.fails);
    C.barred(ch, c).forEach((b) => why.push(`Barred: you have access to ${b}`));
    if (why.length) return { ok: false, why, asks: p.asks };
    return { ok: p.state === 'ask' ? 'ask' : true, why, asks: p.asks };
  };
  C.eligible = (ch, o = {}) => C.all.filter((c) => C.inPool(ch, c, o) && C.status(ch, c).ok !== false);

  // ---------- The System AI's three offers ----------
  // Fit = the crawler's Ranks in the Skills the class grants, plus its Mods in the class's main Stats.
  C.score = (ch, c) => {
    let s = 0;
    (c.skills || []).forEach((g) => { const r = rankOf(ch, g.n); if (r > 0 && g.v > 0) s += 3 + Math.min(r, 10) * Math.max(1, g.v) / 2; });
    (c.choices || []).forEach((x) => {
      const opts = x.kind === 'oneOf' ? x.options : (CD.choices[x.kind] || []);
      const best = opts.reduce((m, n) => Math.max(m, rankOf(ch, n)), 0);
      if (best > 0) s += 2 + Math.min(best, 10) / 2;
    });
    ((c.aff && c.aff.stats) || []).forEach((k) => { s += Math.max(0, R.mod(ch, k)); });
    return s;
  };
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  C.rank = (ch, list) => {
    const seed = `${ch.id || ch.name || ''}:${num(ch.floor, 1)}`;
    return list.map((c) => ({ c, s: C.score(ch, c), t: hash(seed + c.id) })).sort((a, b) => b.s - a.s || a.t - b.t).map((x) => x.c);
  };
  // Three classes from three different Class Types where possible. Classes needing the GM's word aren't offered.
  C.pickOffers = (ch, o = {}) => {
    const ranked = C.rank(ch, C.eligible(ch, o).filter((c) => C.status(ch, c).ok === true));
    const out = []; const secs = new Set();
    ranked.forEach((c) => { if (out.length < 3 && !secs.has(c.sec)) { out.push(c); secs.add(c.sec); } });
    ranked.forEach((c) => { if (out.length < 3 && !out.includes(c)) out.push(c); });
    return out;
  };
  // Offers stay the same until the Floor, the Race type, or the house-class setting changes.
  C.offers = (ch, o = {}) => {
    const key = `${num(ch.floor, 1)}|${C.EARTH_RULE ? C.raceKind(ch) : 'any'}|${ch.raceId || ''}|${o.house !== false ? 1 : 0}|${o.pm !== false ? 1 : 0}`;
    const keep = ch.classOffers && ch.classOffers.key === key ? ch.classOffers.ids.map(C.find).filter(Boolean) : null;
    if (keep && keep.length && keep.every((c) => C.status(ch, c).ok === true)) return keep;
    const list = C.pickOffers(ch, o);
    ch.classOffers = { key, ids: list.map((c) => c.id) };
    return list;
  };

  // ---------- Text ----------
  const STAT = { str: 'STR', int: 'INT', con: 'CON', dex: 'DEX', cha: 'CHA' };
  const choiceLabel = (x) => (x.kind === 'oneOf' ? x.options.map(canon).join(' or ') : x.label.replace(/^an? /, 'any ').replace(' of your choice', ''));
  const r20Label = (r) => (r === 'all' ? 'all Skills' : r.startsWith('group:') ? r.slice(6) : r.startsWith('@') ? (r.includes('|') ? r.slice(1).split('|').map(canon).join(' or ') : 'any ' + CD.choiceLabels[r.slice(1)].replace(/^an? /, '').replace(' of your choice', '')) : canon(r));
  C.tierName = (t) => CD.tiers[t] || '';
  C.describe = (c) => {
    const tier = (x) => (x.tier ? ` (${C.tierName(x.tier)})` : '');
    const stats = Object.keys(c.stats || {}).filter((k) => c.stats[k] > 0).map((k) => `+${c.stats[k]} ${STAT[k]}`);
    if (c.split) stats.push(`+${c.split.points} split among ${c.split.among.map((k) => STAT[k]).join(', ')}`);
    const skills = (c.skills || []).filter((s) => s.v > 0).map((s) => `${canon(s.n)} +${s.v}${s.note ? ` (${s.note})` : ''}`)
      .concat((c.choices || []).map((x) => `${choiceLabel(x)} +${x.v}`))
      .concat((c.groups || []).filter((g) => g.v > 0).map((g) => `+${g.v} to all ${g.group}`));
    const def = [];
    if (c.dr) def.push(`+${c.dr} DR Buff`);
    if (c.res) def.push('Resistance: ' + c.res.map((r) => (r === 'environment' ? 'environment' : r)).join(', '));
    if (c.imm) def.push('Immunity: ' + c.imm.map((i) => (i === 'Poison+Disease' ? 'Poison and disease' : i)).join(', '));
    if (c.move) def.push(`+${c.move} ft Move`);
    if (c.step) def.push(`+${c.step} Step`);
    if (c.r20) def.push('Rank 20: ' + c.r20.map(r20Label).join(', '));
    const other = (c.perks || []).map((p) => CD.perks[p].text).concat((c.tables || []).map((t) => `tier-1 ${t} table`)).concat((c.ben || []).map((b) => b.t + tier(b)));
    if (c.earth || c.earthBox) other.push('Silver Earth Box with an Earth Hobby Potion');
    if (c.box) other.push(c.box.n);
    const drawbacks = Object.keys(c.stats || {}).filter((k) => c.stats[k] < 0).map((k) => `−${-c.stats[k]} ${STAT[k]}`)
      .concat((c.groups || []).filter((g) => g.v < 0).map((g) => `−${-g.v} to all ${g.group}`))
      .concat((c.vul || []).map((v) => `Vulnerable to ${v}`))
      .concat(c.worship ? [c.worship === 'must' ? 'Must worship a deity' : 'Cannot worship a deity'] : [])
      .concat((c.bar || []).map((b) => `Barred if you have access to ${b}`))
      .concat(c.mana ? [c.mana] : [])
      .concat((c.det || []).map((d) => d.t + tier(d)));
    return { stats, skills, def, other, drawbacks };
  };

  // Limited Skills (Core ch.4) can't be picked through a Class choice unless their limit allows it:
  // Cesta Punta only comes from an Earth Hobby Potion; Cat-Like Reflexes needs a cat-based Race;
  // "<Class> only" Skills belong to that Class. "Race, Class or item only" Skills are fine here.
  C.canPick = (ch, name, c) => {
    const d = D.find(name);
    if (!d || !d.limited) return true;
    if (d.limitHobby) return false;
    if (d.limitRace === 'cat') return !!ch && CD.catRaces.some((a) => lc(ch.race).includes(lc(a)));
    const m = /^(.+?) only\b/.exec(d.limited);
    if (m && C.all.some((k) => k.n === m[1])) return !!c && c.n === m[1];
    return true;
  };
  // What the player must choose before the class applies
  C.picksNeeded = (c, ch) => {
    const ok = (n) => C.canPick(ch, n, c);
    return {
      choices: (c.choices || []).map((x, i) => ({ i, v: x.v, label: choiceLabel(x), options: (x.kind === 'oneOf' ? x.options : (CD.choices[x.kind] || [])).map(canon).filter(ok) })),
      r20: (c.r20 || []).map((r, i) => ({ i, r })).filter((x) => x.r.startsWith('@')).map((x) => ({ i: x.i, label: r20Label(x.r), options: (x.r.includes('|') ? x.r.slice(1).split('|') : (CD.choices[x.r.slice(1)] || [])).map(canon).filter(ok) })),
      split: c.split || null,
    };
  };
  C.picksMissing = (c, picks = {}) => {
    const need = C.picksNeeded(c); const miss = [];
    need.choices.forEach((x) => { if (!(picks.choices || {})[x.i]) miss.push(x.label); });
    need.r20.forEach((x) => { if (!(picks.r20 || {})[x.i]) miss.push(`Rank 20: ${x.label}`); });
    if (need.split) {
      const tot = need.split.among.reduce((a, k) => a + num((picks.split || {})[k]), 0);
      if (tot !== need.split.points) miss.push(`Split ${need.split.points} Stat points (${tot} placed)`);
    }
    return miss;
  };

  // ---------- Apply ----------
  const SNAP = ['stats', 'skills', 'attacks', 'buffs', 'move', 'step', 'rank20', 'classDef', 'story', 'inv', 'hotlist', 'cls', 'classId', 'classPicks', 'classFloor', 'hbStat', 'statCaps', 'extraHands'];
  C.apply = (ch, c, picks = {}) => {
    const snap = {}; SNAP.forEach((k) => { snap[k] = ch[k] === undefined ? null : JSON.parse(JSON.stringify(ch[k])); });
    ch.skills = ch.skills || []; ch.attacks = ch.attacks || []; ch.story = ch.story || {}; ch.inv = ch.inv || []; ch.stats = ch.stats || {};
    const granted = [];
    // Stats (Unenhanced)
    const addStat = (k, v) => { ch.stats[k] = ch.stats[k] || { un: 1, adj: 0 }; ch.stats[k].un = Math.max(1, R.unenhanced(ch, k) + v); };
    Object.keys(c.stats || {}).forEach((k) => addStat(k, c.stats[k]));
    if (c.split) Object.keys(picks.split || {}).forEach((k) => { if (c.split.among.includes(k) && num(picks.split[k]) > 0) addStat(k, num(picks.split[k])); });
    // Skills and Spells: gained at the Rank, or +v, never past Rank 10 here
    const grant = (name, v, g = {}) => {
      const def = D.find(name); const n = def ? def.n : name;
      let s = ch.skills.find((x) => x.n === n);
      const before = s ? num(s.rank) : 0;
      if (s) s.rank = Math.max(before, Math.min(SEL_CAP, before + v));
      else {
        s = R.skillFromCatalog(n, Math.min(SEL_CAP, v), undefined, 'Class'); ch.skills.push(s);
        // A Skill the app doesn't know yet (Point Mongo): its kind and Stat as the entry gives them
        if (!def) { if (g.kind) s.kind = g.kind; if (g.stat) s.stat = g.stat; if (g.kind === 'spell') s.check = 'Unopposed'; }
      }
      if (g.note && !def) s.notes = [s.notes, g.note].filter(Boolean).join(' ');
      granted.push({ n, from: before, to: s.rank });
      if (def && def.atk && !ch.attacks.some((a) => a.skill === n)) { const a = R.attackFromCatalog(n); if (a) ch.attacks.push(a); }
    };
    (c.skills || []).forEach((s) => grant(s.n, s.v, s));
    (c.choices || []).forEach((x, i) => { const p = (picks.choices || {})[i]; if (p && C.canPick(ch, p, c)) grant(p, x.v); });
    // Skill groups apply to the Skills you have in the group; negative ones never drop a Skill below Rank 1
    (c.groups || []).forEach((g) => {
      const members = (CD.groups[g.group] || []).map(canon);
      ch.skills.forEach((s) => {
        if (!members.includes(s.n)) return;
        const before = num(s.rank);
        s.rank = g.v > 0 ? Math.max(before, Math.min(SEL_CAP, before + g.v)) : Math.max(1, before + g.v);
        granted.push({ n: s.n, from: before, to: s.rank, group: g.group });
      });
    });
    // DR Buff, Move, Step
    if (c.dr) { ch.buffs = ch.buffs || {}; ch.buffs.dr = num(ch.buffs.dr) + c.dr; }
    if (c.move) ch.move = num(ch.move, 20) + c.move;
    if (c.step) ch.step = num(ch.step, 10) + c.step;
    // Rank 20
    const r20 = new Set(ch.rank20 || []);
    (c.r20 || []).forEach((r, i) => {
      if (r === 'all') r20.add('*');
      else if (r.startsWith('group:')) (CD.groups[r.slice(6)] || []).forEach((n) => r20.add(canon(n)));
      else if (r.startsWith('@')) { const p = (picks.r20 || {})[i]; if (p) r20.add(canon(p)); }
      else r20.add(canon(r));
    });
    ch.rank20 = [...r20];
    // Resistance, Immunity, Vulnerability (read by the Damage screen, like gear)
    const cd = { res: [], imm: [], vul: [], notes: [] };
    (c.res || []).forEach((t) => (t === 'environment' ? cd.notes.push('Resistance to environmental damage') : cd.res.push(t)));
    (c.imm || []).forEach((t) => { if (t === 'Poison+Disease') { cd.imm.push('Poison'); cd.notes.push('Immunity to all diseases'); } else cd.imm.push(t); });
    (c.vul || []).forEach((t) => cd.vul.push(t));
    ch.classDef = cd;
    // Point Mongo extras: another Stat for the Health Bar, Stat caps, extra arms
    if (c.hb) ch.hbStat = c.hb;
    if (c.statCap) ch.statCaps = Object.assign({}, ch.statCaps || {}, c.statCap);
    if (c.extraHands) ch.extraHands = num(ch.extraHands) + c.extraHands;
    // Clubs, worship, and everything the table runs, onto the sheet's notes
    const clubs = [];
    (c.perks || []).forEach((p) => { const m = { Desperado: 'Desperado Club', Vanquisher: 'Club Vanquisher', allclubs: 'All membership-based clubs', dbotf: 'Dungeon Book of the Floor club' }[p]; if (m) clubs.push(m); });
    (c.ben || []).forEach((b) => { if (/^(Membership in|Access to) the Dungeon Book of the Floor club/.test(b.t)) clubs.push(b.t.replace(/^(Membership in|Access to) /, '')); });
    if (clubs.length) ch.story.clubs = [ch.story.clubs, clubs.join('; ')].filter(Boolean).join('; ');
    if (c.worship === 'must' && !ch.story.deity) ch.story.deity = 'Must worship a deity (class requirement; choose with your GM, Core p.163).';
    const t = C.describe(c);
    const head = `${c.n} (${c.types.join(', ') || 'no Class Type'}${c.src === 'house' ? ', house class' : c.src === 'pm' ? `, Point Mongo: ${c.url}` : `, Core p.${c.pg}`})`;
    const body = [t.other.length ? t.other.join('; ') + '.' : '', cd.notes.length ? cd.notes.join('; ') + '.' : '', t.drawbacks.length ? 'Drawbacks: ' + t.drawbacks.join('; ') + '.' : ''].filter(Boolean).join(' ');
    ch.story.classAb = [ch.story.classAb, `${head}: ${body}`].filter(Boolean).join('\n');
    // A bonus box from the Class entry (Point Mongo), besides the Earth Box
    if (c.box) ch.inv.push({ id: R.uid(), n: c.box.n, qty: 1, notes: `Unopened loot box: ${c.n} Class reward.`, box: { tier: c.box.tier || 'Bronze', type: 'Other', custom: c.box.n.replace(/ Box$/, ''), gold: 0, items: [] } });
    // Earth Classes (and Point Mongo Classes that list one): a Silver Earth Box (Core p.321)
    if (c.earth || c.earthBox) {
      ch.inv.push({ id: R.uid(), n: 'Silver Earth Box', qty: 1, notes: 'Unopened loot box: Earth Class reward (Core p.321).',
        box: { tier: 'Silver', type: 'Other', custom: 'Earth', gold: 0, items: [
          { n: 'Earth Hobby Potion', qty: 1, notes: 'Drinking it is optional. It gives a Rank 3 Skill in an uncommon Earth hobby you don’t already have (your GM rolls or picks on Core Table 74). It can’t be sold or given to anyone else (Core p.321).' },
          { n: 'Earth trinket', qty: 1, notes: 'How many depends on party size: 2 crawlers d2+1 each, 3–4 crawlers d2 each, bigger parties 1 each. Your GM rolls or picks on Core Table 73 (Core p.321).' },
        ] } });
    }
    ch.cls = c.n; ch.classId = c.id; ch.classFloor = num(ch.floor, 1); ch.classPicks = picks; ch.classUndo = snap; ch.choiceSeq = num(ch.choiceSeq) + 1; ch.classUndoAt = ch.choiceSeq;
    ch.raceOffers = null;
    R.log(ch, `Class chosen: ${c.n}. ${granted.map((g) => `${g.n} ${g.from}→${g.to}`).join(', ')}`.trim());
    return { granted };
  };
  // Last in, first out with the Race choice (racerules.js), so one undo never wipes the other choice
  C.canUndo = (ch) => !!(ch.classUndo && ch.classFloor === num(ch.floor, 1) && !(ch.raceUndo && num(ch.raceUndo.at) > num(ch.classUndoAt)));
  C.undo = (ch) => {
    const s = ch.classUndo; if (!s) return false;
    const name = ch.cls;
    SNAP.forEach((k) => { ch[k] = s[k]; });
    ch.classUndo = null;
    R.log(ch, `Class choice undone (${name}).`);
    return true;
  };

  root.ClassRules = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
