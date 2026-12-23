/* Crawler HUD — Third Floor Race selection and Race rules over time (no DOM).
 *   Core pp.128–141: the System AI recommends three Races; you may also stay what you are (Human, or Cat).
 *   "+X Skill": gain it at that Rank, or add X, never past Rank 10 during selection (Core p.128 sidebar).
 *   Animal crawlers who take a non-animal Race keep their animal Skills but can't use them (Core p.128).
 *   Earth Classes need an Earth-based Race; Alien Races can't take them (Core pp.129, 139).
 */
(function (root) {
  'use strict';
  const D = root.DCC;
  const R = root.Rules;
  const RD = root.DCC_RACES;
  const CD = root.DCC_CLASSES;
  const C = root.ClassRules;
  if (!RD || !C) return;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const canon = C.canon;
  const rankOf = (ch, n) => num(R.skillRank(ch, canon(n)));
  const SEL_CAP = 10;
  const STAT_KEYS = ['str', 'int', 'con', 'dex', 'cha'];
  const STAT = { str: 'STR', int: 'INT', con: 'CON', dex: 'DEX', cha: 'CHA' };

  const RR = { all: RD.races, byId: {} };
  RD.races.forEach((r) => { RR.byId[r.id] = r; });
  RR.find = (id) => RR.byId[id] || null;
  RR.srcLabel = (r) => (r.src === 'pm' ? 'Point Mongo' : `Core p.${r.pg}`);
  // Earth-based or Alien in the Core; Point Mongo only marks its Earth-based ones
  RR.kindLabel = (r) => (r.earth ? 'Earth-based' : r.src === 'pm' ? '' : 'Alien');
  // Point Mongo Races show unless the crawler switched them off
  RR.inPool = (ch, r) => r.src !== 'pm' || !ch || ch.racePM !== false;
  RR.current = (ch) => (ch && ch.raceId ? RR.find(ch.raceId) : null);

  // ---------- Who you are now ----------
  RR.isCat = (ch) => ch.raceId === 'cat' || (!!ch.isAnimal && /\bcats?\b|kitten|feline/i.test(`${ch.species || ''} ${ch.race || ''}`));
  // "Stay what you are" (Core p.128): Human for humans, Cat for cats. Other animals have no Race entry.
  RR.stayRace = (ch) => (ch.isAnimal ? (RR.isCat(ch) ? RR.find('cat') : null) : RR.find('human'));
  // Primal keeps the current Race's benefits (Core p.137)
  RR.baseFor = (ch) => RR.stayRace(ch);

  // ---------- Prerequisites ----------
  RR.prereq = (ch, r) => {
    const p = r.pre; const fails = []; const asks = [];
    if (p) {
      if (p.popularity != null && num(ch.popularity) < p.popularity) fails.push(`Popularity ${p.popularity}+ (you have ${num(ch.popularity)})`);
      if (p.skill) Object.keys(p.skill).forEach((n) => { if (rankOf(ch, n) < p.skill[n]) fails.push(`${canon(n)} Rank ${p.skill[n]}+ (you have ${rankOf(ch, n)})`); });
      if (p.anySkill) { const ns = Object.keys(p.anySkill); if (!ns.some((n) => rankOf(ch, n) >= p.anySkill[n])) fails.push(ns.map((n) => `${canon(n)} ${p.anySkill[n]}+`).join(' or ')); }
      if (p.statSkill) {
        const ok = (ch.skills || []).some((s) => { const d = D.find(s.n); const st = (d && d.stat) || s.stat; return p.statSkill.includes(st) && num(s.rank) >= p.rank; });
        if (!ok) fails.push(p.text);
      }
      if (p.group) {
        const members = (CD.groups[p.group] || []).map(canon);
        if (!(ch.skills || []).some((s) => members.includes(s.n) && num(s.rank) >= p.rank)) fails.push(`Rank ${p.rank}+ in one of: ${members.join(', ')}`);
      }
      if (p.alreadyCat && !RR.isCat(ch)) fails.push('You must already be a Cat');
      // Point Mongo Races (hud-v41)
      const enh = (k) => num(R.enhanced(ch, k));
      if (p.statMin) Object.keys(p.statMin).forEach((k) => { if (enh(k) < p.statMin[k]) fails.push(`${STAT[k]} ${p.statMin[k]}+ (you have ${enh(k)})`); });
      if (p.statOver) Object.keys(p.statOver).forEach((k) => { if (!(enh(k) > p.statOver[k])) fails.push(`${STAT[k]} over ${p.statOver[k]}, Enhanced (you have ${enh(k)})`); });
      if (p.statMax) Object.keys(p.statMax).forEach((k) => { if (enh(k) > p.statMax[k]) fails.push(`${STAT[k]} ${p.statMax[k]} or less (you have ${enh(k)})`); });
      if (p.species && !(ch.isAnimal && new RegExp('\\b' + p.species, 'i').test(`${ch.species || ''} ${ch.race || ''}`))) fails.push(p.text);
      if (p.achievement && !String((ch.story && ch.story.achievements) || '').toLowerCase().includes(p.achievement.toLowerCase())) asks.push(`The ${p.achievement} achievement (not found in your Achievements notes)`);
      if (p.ask) asks.push(p.ask);
    }
    if (r.base && ch.isAnimal && !RR.isCat(ch)) asks.push('The Core has no Race entry for your kind of animal, so there are no current-Race benefits to keep. Ask your GM.');
    return { fails, asks };
  };
  RR.status = (ch, r) => {
    const p = RR.prereq(ch, r); const why = p.fails.slice();
    const cls = ch.classId ? C.find(ch.classId) : null;
    if (C.EARTH_RULE && cls && cls.earth && !r.earth) why.push(`Your Class (${cls.n}) is an Earth Class, which needs an Earth-based Race`);
    if (why.length) return { ok: false, why, asks: p.asks };
    return { ok: p.asks.length ? 'ask' : true, why, asks: p.asks };
  };

  // ---------- The System AI's three options ----------
  RR.score = (ch, r) => {
    let s = 0;
    (r.skills || []).forEach((g) => { const k = rankOf(ch, g.n); if (k > 0) s += 3 + Math.min(k, 10) * g.v / 2; });
    Object.keys(r.stats || {}).forEach((k) => { if (r.stats[k] > 0) s += Math.max(0, R.mod(ch, k)) * r.stats[k] / 3; });
    if (r.pre) s += 4; // a limited Race you qualify for is a strong signal
    const cls = ch.classId ? C.find(ch.classId) : null;
    if (cls && (r.fits || []).some((f) => cls.types.includes(f))) s += 6;
    return s;
  };
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  RR.offers = (ch) => {
    const stay = RR.stayRace(ch);
    const key = `${num(ch.floor, 1)}|${ch.classId || ''}|${ch.isAnimal ? 1 : 0}|${ch.racePM === false ? 0 : 1}`;
    const keep = ch.raceOffers && ch.raceOffers.key === key ? ch.raceOffers.ids.map(RR.find).filter(Boolean) : null;
    if (keep && keep.length && keep.every((r) => RR.status(ch, r).ok === true)) return keep;
    const seed = `${ch.id || ch.name || ''}:${num(ch.floor, 1)}:race`;
    const list = RR.all.filter((r) => r !== stay && !r.base && RR.inPool(ch, r) && RR.status(ch, r).ok === true)
      .map((r) => ({ r, s: RR.score(ch, r), t: hash(seed + r.id) })).sort((a, b) => b.s - a.s || a.t - b.t).slice(0, 3).map((x) => x.r);
    ch.raceOffers = { key, ids: list.map((r) => r.id) };
    return list;
  };

  // ---------- Text ----------
  const sizeName = (v) => { const z = (D.SIZES || []).find((x) => x.v === v); return z ? `${z.name} (${v})` : String(v); };
  const choiceLabel = (x) => (x.kind === 'oneOf' ? x.options.map(canon).join(' or ') : x.label);
  const r20Label = (r) => (r === '*' ? 'all Skills' : r.startsWith('group:') ? `all ${r.slice(6)}` : r.startsWith('@') ? `${CD.choiceLabels[r.slice(1)].replace(/ of your choice/, '')} of your choice` : canon(r));
  RR.describe = (r) => {
    const stats = [];
    if (r.allStats) stats.push(`${r.allStats > 0 ? '+' : '−'}${Math.abs(r.allStats)} to all Stats`);
    Object.keys(r.stats || {}).forEach((k) => stats.push(`${r.stats[k] > 0 ? '+' : '−'}${Math.abs(r.stats[k])} ${STAT[k]}`));
    if (r.split) stats.push(`+${r.split.points} split among ${r.split.among.map((k) => STAT[k]).join(', ')}`);
    const skills = (r.skills || []).map((s) => `${canon(s.n)} +${s.v}${s.note ? ` (${s.note})` : ''}`)
      .concat((r.choices || []).map((x) => `${choiceLabel(x)} +${x.v}`))
      .concat((r.groups || []).map((g) => `+${g.v} to the ${g.group} you have`));
    if (r.attack) skills.push(`${r.attack.n} (Rank = Floor Number)`);
    const body = [`Size: ${r.size != null ? sizeName(r.size) : 'unchanged'}${r.sizeNote ? ` (${r.sizeNote})` : ''}${r.animal ? ', Animal' : ''}`];
    if (r.dr) body.push(`+${r.dr} DR Buff`);
    if (r.move) body.push(`+${r.move} ft Move`);
    if (r.step) body.push(`${r.step > 0 ? '+' : '−'}${Math.abs(r.step)} ft Step`);
    if (r.statCap) body.push(`Capped: ${Object.keys(r.statCap).map((k) => `${STAT[k]} ${r.statCap[k]}`).join(', ')}`);
    if (r.extraHands) body.push(`${r.extraHands} extra arm${r.extraHands === 1 ? '' : 's'} (hold ${r.extraHands} more)`);
    if (r.imm) body.push(`Immunity: ${r.imm.join(', ')}`);
    if (r.res) body.push(`Resistance: ${r.res.join(', ')}`);
    if (r.r20) body.push(`Rank 20: ${r.r20.map(r20Label).join(', ')}`);
    if (r.gear) body.push(`${r.gear.n} (+${r.gear.b.dr} DR, ${r.gear.slot})`);
    const drawbacks = (r.vul || []).map((v) => `Vulnerable to ${v}`).concat(r.worship === 'cannot' ? ['Cannot worship a deity'] : []).concat(r.drawbacks || []);
    return { stats, skills, body, notes: r.notes || [], drawbacks };
  };

  // ---------- Picks ----------
  RR.picksNeeded = (r, ch) => {
    const ok = (n) => C.canPick(ch, n, null);
    const choices = (r.choices || []).map((x, i) => ({ i, v: x.v, label: choiceLabel(x), distinct: !!x.distinct,
      options: (x.kind === 'oneOf' ? x.options : (CD.choices[x.kind] || [])).map(canon).filter(ok) }));
    const r20 = (r.r20 || []).map((t, i) => ({ i, t })).filter((x) => x.t.startsWith('@'))
      .map((x) => ({ i: x.i, label: r20Label(x.t), distinct: !!r.r20Distinct, options: (CD.choices[x.t.slice(1)] || []).map(canon).filter(ok) }));
    return { choices, r20, split: r.split || null, hbCha: !!r.hbCha };
  };
  RR.picksMissing = (r, picks = {}, ch) => {
    const need = RR.picksNeeded(r, ch); const miss = [];
    const ch1 = picks.choices || {}; const r2 = picks.r20 || {};
    need.choices.forEach((x) => { if (!ch1[x.i]) miss.push(x.label); });
    need.choices.forEach((x) => { if (x.distinct && ch1[x.i] && need.choices.some((y) => y.i !== x.i && ch1[y.i] === ch1[x.i])) miss.push(`${x.label}: pick a different one`); });
    need.r20.forEach((x) => { if (!r2[x.i]) miss.push(`Rank 20: ${x.label}`); });
    need.r20.forEach((x) => { if (x.distinct && r2[x.i] && need.r20.some((y) => y.i < x.i && r2[y.i] === r2[x.i])) miss.push('Rank 20: pick two different Skills'); });
    if (need.split) {
      const tot = need.split.among.reduce((a, k) => a + num((picks.split || {})[k]), 0);
      if (tot !== need.split.points) miss.push(`Split ${need.split.points} Stat points (${tot} placed)`);
    }
    return miss;
  };

  // ---------- Apply ----------
  const SNAP = ['stats', 'skills', 'attacks', 'buffs', 'move', 'step', 'rank20', 'raceDef', 'story', 'inv', 'gear', 'hotlist', 'race', 'raceId', 'size',
    'earthRace', 'statCaps', 'extraHands', 'hbStat', 'racePhase', 'raceFlags', 'racePicks', 'raceFloor', 'favorLevel', 'raceDone', 'raceChoice', 'raceAnimal',
    'portrait', 'racePortraitWait', 'raceCustom', 'step'];
  const grant = (ch, name, v, granted, note, g) => {
    const def = D.find(name); const n = def ? def.n : name;
    let s = ch.skills.find((x) => x.n === n);
    const before = s ? num(s.rank) : 0;
    if (s) s.rank = Math.max(before, Math.min(SEL_CAP, before + v));
    else {
      s = R.skillFromCatalog(n, Math.min(SEL_CAP, v), undefined, 'Race'); ch.skills.push(s);
      if (!def && g) { if (g.kind) s.kind = g.kind; if (g.stat) s.stat = g.stat; }
    }
    if (note) s.notes = [s.notes, note].filter(Boolean).join(' ');
    granted.push({ n, from: before, to: s.rank });
    if (def && def.atk && !ch.attacks.some((a) => a.skill === n)) { const a = R.attackFromCatalog(n); if (a) ch.attacks.push(a); }
    return n;
  };
  const addStat = (ch, k, v) => { ch.stats[k] = ch.stats[k] || { un: 1, adj: 0 }; ch.stats[k].un = Math.max(1, R.unenhanced(ch, k) + v); };

  // One Race's grants (used twice for Primal: the current Race, then Primal)
  function grantRace(ch, r, picks, granted, names) {
    if (r.allStats) STAT_KEYS.forEach((k) => addStat(ch, k, r.allStats));
    Object.keys(r.stats || {}).forEach((k) => addStat(ch, k, r.stats[k]));
    if (r.split) Object.keys(picks.split || {}).forEach((k) => { if (r.split.among.includes(k) && num(picks.split[k]) > 0) addStat(ch, k, num(picks.split[k])); });
    (r.skills || []).forEach((s) => names.push(grant(ch, s.n, s.v, granted, s.note === 'Creepy Chains' ? 'Creepy Chains: any chain works as your Club weapon, with a 10 ft range (Core p.130).' : r.src === 'pm' && s.note && !D.find(s.n) ? s.note : '', s)));
    (r.choices || []).forEach((x, i) => { const p = (picks.choices || {})[i]; if (p && C.canPick(ch, p, null)) names.push(grant(ch, p, x.v, granted)); });
    (r.groups || []).forEach((g) => {
      const members = (CD.groups[g.group] || []).map(canon);
      ch.skills.forEach((s) => {
        if (!members.includes(s.n)) return;
        const before = num(s.rank); s.rank = Math.max(before, Math.min(SEL_CAP, before + g.v));
        granted.push({ n: s.n, from: before, to: s.rank, group: g.group }); names.push(s.n);
      });
    });
    if (r.dr) { ch.buffs = ch.buffs || {}; ch.buffs.dr = num(ch.buffs.dr) + r.dr; }
    if (r.move) ch.move = num(ch.move, 20) + r.move;
    if (r.step) ch.step = num(ch.step, 10) + r.step;
    // A Race entry with a bonus box (Point Mongo's Red Squirrel): a Silver Earth Box, as Earth Classes get (Core p.321)
    if (r.earthBox) ch.inv.push({ id: R.uid(), n: 'Silver Earth Box', qty: 1, notes: `Unopened loot box: ${r.n} Race bonus.`, box: { tier: 'Silver', type: 'Other', custom: 'Earth', gold: 0, items: [{ n: 'Earth Hobby Potion', qty: 1, notes: 'A guaranteed Earth Hobby Potion: Rank 3 in an uncommon Earth hobby you don’t already have (Core Table 74).' }] } });
    const r20 = new Set(ch.rank20 || []);
    (r.r20 || []).forEach((t, i) => {
      if (t === '*') r20.add('*');
      else if (t.startsWith('group:')) (CD.groups[t.slice(6)] || []).forEach((n) => r20.add(canon(n)));
      else if (t.startsWith('@')) { const p = (picks.r20 || {})[i]; if (p) r20.add(canon(p)); }
      else r20.add(canon(t));
    });
    ch.rank20 = [...r20];
    const rd = ch.raceDef;
    (r.res || []).forEach((t) => rd.res.push(t)); (r.imm || []).forEach((t) => rd.imm.push(t)); (r.vul || []).forEach((t) => rd.vul.push(t));
    if (r.statCap) ch.statCaps = Object.assign({}, ch.statCaps || {}, r.statCap);
    if (r.extraHands) ch.extraHands = r.extraHands;
    if (r.hbCha && picks.hbCha) ch.hbStat = 'cha';
    if (r.phase) ch.racePhase = 'day';
    if (r.levelFavor) { ch.raceFlags.levelFavor = r.levelFavor; ch.favorLevel = num(ch.level, 1); }
    if (r.floorAdv) ch.raceFlags.floorAdv = r.floorAdv;
    if (r.milestones) ch.raceFlags.milestones = (ch.raceFlags.milestones || []).concat(r.milestones);
    if (r.gear) {
      const it = { id: R.uid(), n: r.gear.n, notes: r.gear.notes, b: Object.assign({}, r.gear.b), sk: [], eq: '' };
      const def = (D.GEAR_SLOTS || []).find((g) => g.k === r.gear.slot);
      ch.gear = ch.gear || {}; ch.gear[r.gear.slot] = ch.gear[r.gear.slot] || [];
      if (def && ch.gear[r.gear.slot].length < R.slotMax(ch, def)) ch.gear[r.gear.slot].push(it);
      else ch.inv.push(Object.assign({ qty: 1 }, it));
    }
    if (r.attack) {
      const a = r.attack;
      if (!R.findSkill(ch, a.n)) ch.skills.push({ id: R.uid(), n: a.n, rank: Math.max(1, num(ch.floor, 1)), stat: a.hit, check: 'Evade', kind: 'attack', notes: a.notes, mark: false, src: 'Race', grind: 0, fixed: 'floor' });
      if (!ch.attacks.some((x) => x.skill === a.n)) ch.attacks.push({ id: R.uid(), n: a.n, skill: a.n, hit: a.hit, dice: a.dice, r5: a.r5, r10: a.r10, r15: a.r15, dmg: a.dmg, type: a.type, range: a.range, mana: 0, notes: a.notes, dmgBonus: 0 });
      names.push(a.n);
    }
  }

  RR.apply = (ch, r, picks = {}) => {
    const snap = {}; SNAP.forEach((k) => { snap[k] = ch[k] === undefined ? null : JSON.parse(JSON.stringify(ch[k])); });
    const stay = RR.stayRace(ch);
    ch.skills = ch.skills || []; ch.attacks = ch.attacks || []; ch.story = ch.story || {}; ch.inv = ch.inv || []; ch.stats = ch.stats || {};
    ch.raceDef = { res: [], imm: [], vul: [], notes: [] }; ch.raceFlags = {};
    const granted = []; const names = [];
    const base = r.base ? RR.baseFor(ch) : null;
    if (base) grantRace(ch, base, picks.base || {}, granted, names);
    grantRace(ch, r, picks, granted, names);
    if (r.size != null) ch.size = r.size;
    // Animal Skills (Core p.128): an animal who takes a non-animal Race keeps them but can't use them,
    // unless the new Race grants that Skill itself.
    const animalRace = !!(r.animal || (base && base.animal));
    ch.raceAnimal = animalRace;
    if (ch.isAnimal && !animalRace) {
      ch.skills.forEach((s) => { const d = D.find(s.n); if (d && d.animalOnly && !names.includes(s.n)) s.locked = `Animal Skill: you keep it but can’t use it as a ${r.n} (Core p.128).`; });
    }
    // Notes for the table
    const lines = [];
    const t = RR.describe(r);
    if (base) lines.push(`Current Race kept (${base.n}, Core p.${base.pg}): ${[...(base.notes || []), ...(base.drawbacks || []).map((d) => 'Drawback: ' + d)].join(' ') || 'its Stats and Skills.'}`);
    if (t.notes.length) lines.push(t.notes.join(' '));
    if (t.drawbacks.length) lines.push('Drawbacks: ' + t.drawbacks.join('; ') + '.');
    ch.story.racial = [ch.story.racial, `${r.n} (${r.src === 'pm' ? 'Point Mongo: ' + r.url : 'Core p.' + r.pg}): ${lines.join(' ')}`].filter(Boolean).join('\n');
    if (r.worship === 'cannot' && (ch.story.deity || '').trim()) ch.story.deity = `${ch.story.deity}\n(${r.n}: cannot worship a deity, Core p.${r.pg}.)`;
    ch.race = r.n; ch.raceId = r.id; ch.earthRace = !!r.earth; ch.raceFloor = num(ch.floor, 1); ch.racePicks = picks;
    ch.raceCustom = false;
    // The Race's portrait replaces the crawler's, except when staying what you are (Human, or a Cat). If the app doesn't
    // have that Race's art yet, it waits and is put on when an update brings it (RR.sync).
    if (stay !== r && !r.keepPic) { const A = root.Avatars; if (A && A.raceArt && A.raceArt(r.id)) { ch.portrait = 'av:race-' + r.id; ch.racePortraitWait = null; } else ch.racePortraitWait = r.id; }
    ch.choiceSeq = num(ch.choiceSeq) + 1; // order of Race and Class choices, for undo
    ch.raceUndo = { snap, at: ch.choiceSeq };
    ch.raceOffers = null; ch.classOffers = null;
    R.log(ch, `Race chosen: ${r.n}. ${granted.map((g) => `${g.n} ${g.from}→${g.to}`).join(', ')}`.trim());
    RR.sync(ch);
    return { granted };
  };
  RR.undo = (ch) => {
    const u = ch.raceUndo; if (!u) return false;
    const name = ch.race;
    SNAP.forEach((k) => { ch[k] = u.snap[k]; });
    ch.raceUndo = null; ch.raceOffers = null; ch.classOffers = null;
    R.log(ch, `Race choice undone (${name}).`);
    return true;
  };
  // Undo is last-in, first-out between Race and Class so one snapshot never wipes the other choice
  RR.canUndo = (ch) => !!(ch.raceUndo && ch.raceFloor === num(ch.floor, 1) && !(ch.classUndo && num(ch.classUndoAt) > num(ch.raceUndo.at)));

  // ---------- Over time (called on every save) ----------
  RR.sync = (ch) => {
    if (!ch || !ch.raceId) return ch;
    // A Race portrait that was waiting for its art goes on once the app has it
    if (ch.racePortraitWait === ch.raceId && root.Avatars && root.Avatars.raceArt && root.Avatars.raceArt(ch.raceId)) { ch.portrait = 'av:race-' + ch.raceId; ch.racePortraitWait = null; }
    const f = ch.raceFlags || {};
    // Grulke Tongue Lashing: Rank always equals the Floor Number (Core p.139)
    (ch.skills || []).forEach((s) => { if (s.fixed === 'floor') s.rank = Math.max(1, num(ch.floor, 1)); });
    // Human: 1 AI Favor each time you level up (Core p.135)
    if (f.levelFavor) {
      const from = num(ch.favorLevel, num(ch.level, 1));
      if (num(ch.level, 1) > from) {
        const n = (num(ch.level, 1) - from) * f.levelFavor;
        ch.aiFavor = num(ch.aiFavor) + n;
        if (ch.levelNews && !ch.levelNews.seen) ch.levelNews.favor = num(ch.levelNews.favor) + n;
        R.log(ch, `+${n} AI Favor for leveling up (Human, Core p.135).`);
      }
      ch.favorLevel = num(ch.level, 1);
    }
    // Level milestones, applied once (Bune at Level 50, Core p.139)
    ch.raceDone = ch.raceDone || [];
    (f.milestones || []).forEach((m) => {
      const key = m.level ? `level${m.level}` : null;
      if (!key || ch.raceDone.includes(key) || num(ch.level, 1) < m.level) return;
      Object.keys(m.stats || {}).forEach((k) => addStat(ch, k, m.stats[k]));
      ch.raceDone.push(key);
      ch.story = ch.story || {};
      ch.story.racial = [ch.story.racial, m.t].filter(Boolean).join('\n');
      if (ch.levelNews && !ch.levelNews.seen) ch.levelNews.notes = (ch.levelNews.notes || []).concat(m.t);
      R.log(ch, m.t);
    });
    return ch;
  };
  // Floor milestones that need a choice (Obsidian Butterfly on the Sixth Floor, Core p.136)
  RR.pendingChoice = (ch) => {
    const f = ch.raceFlags || {};
    return (f.milestones || []).find((m) => m.floor && m.choose && num(ch.floor, 1) >= m.floor && !(ch.raceChoice || {})[`floor${m.floor}`]) || null;
  };
  RR.makeChoice = (ch, m, id) => {
    const o = m.choose.find((x) => x.id === id); if (!o) return false;
    ch.raceChoice = Object.assign({}, ch.raceChoice || {}, { [`floor${m.floor}`]: id });
    ch.story = ch.story || {};
    ch.story.racial = [ch.story.racial, `Floor ${m.floor} choice: ${o.n}. ${o.t}`].join('\n');
    R.log(ch, `Floor ${m.floor} Race choice: ${o.n}.`);
    return true;
  };
  // End-of-floor Advantage roll (Human, Hobgoblin): which of the eligible Skills can take it
  RR.floorAdvSkills = (ch, list) => {
    const fa = (ch.raceFlags || {}).floorAdv; if (!fa) return [];
    if (fa.maxRank) return list.filter((s) => num(s.rank) <= fa.maxRank);
    const members = new Set((fa.groups || []).flatMap((g) => (CD.groups[g] || []).map(canon)));
    return list.filter((s) => members.has(s.n));
  };

  root.RaceRules = RR;
  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
