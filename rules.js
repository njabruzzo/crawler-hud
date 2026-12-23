/* Crawler HUD — rules math. Pure functions over a crawler object; no DOM.
 * Every number here traces to Crawlers & Customization (C&C) or Rules for Survival (RfS).
 */
(function (root) {
  'use strict';
  const DCC = root.DCC || (typeof require !== 'undefined' ? require('./data.js') : null);

  const R = {};
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  R.clamp = clamp;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

  // ---------- randomness ----------
  R.rng = (sides) => {
    if (root.crypto && root.crypto.getRandomValues) {
      const a = new Uint32Array(1);
      const lim = Math.floor(0x100000000 / sides) * sides;
      do { root.crypto.getRandomValues(a); } while (a[0] >= lim);
      return (a[0] % sides) + 1;
    }
    return Math.floor(Math.random() * sides) + 1;
  };
  R.uid = () => {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  };

  // ---------- dice ----------
  R.parseDice = (s) => {
    const m = String(s || '').trim().match(/^(\d*)d(\d+)$/i);
    if (!m) return null;
    return { n: m[1] ? +m[1] : 1, d: +m[2] };
  };
  R.diceStr = (n, d) => `${n}d${d}`;
  R.roll = (n, d, rng = R.rng) => {
    const rolls = [];
    for (let i = 0; i < n; i++) rolls.push(rng(d));
    return { rolls, total: rolls.reduce((a, b) => a + b, 0) };
  };
  // d20 with advantage (+1) / disadvantage (-1) / straight (0)
  R.d20 = (mode = 0, rng = R.rng) => {
    const a = rng(20);
    if (!mode) return { nat: a, rolls: [a] };
    const b = rng(20);
    return { nat: mode > 0 ? Math.max(a, b) : Math.min(a, b), rolls: [a, b] };
  };

  // ---------- stats ----------
  R.statMod = (score) => {
    const s = Math.max(0, Math.floor(num(score)));
    if (s < 1) return 0;
    for (const [min, mod] of DCC.STAT_MODS) if (s >= min) return mod;
    return 0;
  };
  R.gearItems = (ch) => {
    const out = [];
    const g = ch.gear || {};
    for (const slot of DCC.GEAR_SLOTS) (g[slot.k] || []).forEach((it) => it && out.push(it));
    return out;
  };
  R.slotMax = (ch, def) => num(def && def.max) + (def && def.k === 'hands' ? num(ch && ch.extraHands) : 0);
  R.gearBonus = (ch, key) => R.gearItems(ch).reduce((sum, it) => sum + num(it.b && it.b[key]), 0);
  R.unenhanced = (ch, k) => num(ch.stats && ch.stats[k] && ch.stats[k].un, 1);
  R.enhanced = (ch, k) => {
    const st = (ch.stats && ch.stats[k]) || {};
    return Math.max(0, R.racialStat(ch, k, num(st.un, 1) + num(st.adj) + R.gearBonus(ch, k) + R.effectStat(ch, k)));
  };
  // Race rules that change a Stat (Core pp.136, 140): Lajabless day/night, Hobgoblin and Pocket Kuma caps
  R.statCap = (ch, k) => (ch && ch.statCaps && ch.statCaps[k] ? num(ch.statCaps[k]) : Infinity);
  R.racialStat = (ch, k, v) => {
    if (ch && ch.raceId === 'lajabless') {
      const night = ch.racePhase === 'night';
      if (k === 'int' && !night) v += 5;
      if (k === 'str') v = night ? (v + 5) * 2 : Math.floor(v / 2);
    }
    return Math.min(v, R.statCap(ch, k));
  };
  R.mod = (ch, k) => (k ? R.statMod(R.enhanced(ch, k)) : 0);

  // ---------- stat points from leveling (Core p.169, Crawler Advancement) ----------
  // A crawler on the Third Floor or lower gets 3 Stat points per Level gained. "Lower floors" are the deeper ones
  // (Core p.10, Floor), so this is every Floor from the Third down. Arriving on the Third Floor pays the Levels
  // gained in the Tutorial: (Level - 1) x 3. Points are spent at a saferoom and raise the Unenhanced score.
  R.LEVEL_CAP = 250; // Core p.169
  R.STAT_POINTS_PER_LEVEL = 3;
  R.syncStatPoints = (ch) => {
    if (!ch || num(ch.floor, 1) < 3) return ch;           // Tutorial floors bank their Levels
    const earned = Math.max(0, num(ch.level, 1) - 1);     // every Level beyond the first
    const credited = num(ch.statCredited, 0);
    if (earned > credited) {
      ch.statPool = num(ch.statPool, 0) + (earned - credited) * R.STAT_POINTS_PER_LEVEL;
      ch.statCredited = earned;
    }
    ch.statPool = Math.max(0, num(ch.statPool, 0));
    return ch;
  };
  // ---------- Creating a Third Floor crawler (Core p.115) ----------
  // Build as a First Floor crawler, then: Level 10; +2d4 to the main Weapon or Spell attack Skill and +1d4 to each other
  // Skill (max Rank 10); six Tutorial Floor Experiences; Acquired Loot (Table 25); 27 Stat points; AI Favor 1d2
  // (+1d2 if the main Weapon/Spell has AI Favor 1, +2d2 if 2); Popularity = CHA Mod x 2; then Race and Class.
  R.TABLE_25 = [
    'Platinum Weapon/Spells, Gold Armor/Spells, Silver Item/Spells, Bronze Consumable',
    'Bronze Weapon/Spells, Platinum Armor/Spells, Gold Item/Spells, Silver Consumable',
    'Silver Weapon/Spells, Bronze Armor/Spells, Platinum Item/Spells, Gold Consumable',
    'Gold Weapon/Spells, Silver Armor/Spells, Bronze Item/Spells, Platinum Consumable',
  ];
  R.thirdFloorStart = (ch, mainSkill, rng = R.rng) => {
    const rep = { main: null, others: [], favor: null };
    ch.level = 10; ch.floor = 3;
    const main = mainSkill ? R.findSkill(ch, mainSkill) : null;
    if (main) { const r = R.roll(2, 4, rng); const from = num(main.rank); main.rank = Math.min(10, from + r.total); rep.main = { n: main.n, from, to: main.rank, rolls: r.rolls }; }
    (ch.skills || []).forEach((s) => {
      if (s === main) return;
      const r = R.roll(1, 4, rng); const from = num(s.rank); s.rank = Math.min(10, from + r.total);
      rep.others.push({ n: s.n, from, to: s.rank, roll: r.total });
    });
    const def = mainSkill ? DCC.find(mainSkill) : null;
    const rating = def && def.favor ? def.favor : 0;
    const base = R.roll(1, 2, rng); const extra = rating ? R.roll(rating, 2, rng) : null;
    ch.aiFavor = base.total + (extra ? extra.total : 0);
    rep.favor = { base: base.total, rating, extra: extra ? extra.rolls : [], total: ch.aiFavor };
    ch.start3 = { exp: false, loot: null, pop: false };
    R.log(ch, `Third Floor crawler (Core p.115): Level 10. ${rep.main ? `${rep.main.n} +${rep.main.rolls.join('+')} (${rep.main.from}→${rep.main.to}); ` : ''}${rep.others.map((o) => `${o.n} +${o.roll}`).join(', ')}. AI Favor ${ch.aiFavor}.`);
    return rep;
  };
  R.startPopularity = (ch) => Math.max(0, R.mod(ch, 'cha') * 2);

  // Level cap (Core p.169) and a note of what the last Levels gave, for the Level up screen.
  // ch.lvlWhy (set just before a save) names where the Levels came from; it is used once and removed.
  // news.shown is false until the Level up announcement has been on screen.
  R.syncLevel = (ch) => {
    if (!ch) return ch;
    ch.level = Math.max(1, Math.min(R.LEVEL_CAP, Math.floor(num(ch.level, 1))));
    const seen = ch.levelSeen == null ? ch.level : num(ch.levelSeen, ch.level);
    const why = ch.lvlWhy ? String(ch.lvlWhy).slice(0, 80) : ''; delete ch.lvlWhy;
    const kind = ch.lvlKind || ''; delete ch.lvlKind;
    const note = ch.lvlNote ? String(ch.lvlNote).slice(0, 60) : ''; delete ch.lvlNote;
    R.seedLevelLog(ch, seen);
    if (ch.level !== seen && kind !== 'undo') R.logLevel(ch, { n: ch.level - seen, from: seen, to: ch.level, why: why || 'Set by hand', kind, note });
    if (ch.level > seen) {
      const n = ch.level - seen;
      const news = ch.levelNews && !ch.levelNews.seen ? ch.levelNews : { from: seen, gained: 0, favor: 0, statPts: 0, notes: [] };
      news.to = ch.level; news.gained += n; news.floor = num(ch.floor, 1);
      // Levels already paid for (a Level set lower by hand, then raised again) don't pay twice
      if (num(ch.floor, 1) >= 3) news.statPts += Math.max(0, (ch.level - 1) - Math.max(seen - 1, num(ch.statCredited, 0))) * R.STAT_POINTS_PER_LEVEL;
      const whys = Array.isArray(news.whys) ? news.whys : [];
      const w = why || 'Set by hand';
      const hit = whys.find((x) => x.w === w);
      if (hit) hit.n += n; else whys.push({ w, n });
      news.whys = whys.slice(-6);
      news.shown = false; news.at = Date.now();
      ch.levelNews = news;
      ch.levelFix = null;
    } else if (ch.level < seen) {
      // Levels only go up in play, so a lower Level is a correction by hand
      const n = ch.levelNews;
      if (n && !n.seen) {
        if (ch.level <= num(n.from, 1)) ch.levelNews = null;
        else {
          n.to = ch.level; n.gained = ch.level - num(n.from, 1);
          // not announced yet: the announcement shows the corrected Level, so no second notice
          if (!n.shown) { ch.levelSeen = ch.level; return ch; }
        }
      }
      const prev = ch.levelFix && !ch.levelFix.shown ? num(ch.levelFix.from, seen) : seen;
      ch.levelFix = Object.assign({ from: prev, to: ch.level, shown: false }, kind === 'undo' ? { why } : {});
    }
    ch.levelSeen = ch.level;
    return ch;
  };
  /* ---------- Level log (C&C p.43; Core pp.169–171) ----------
   * Every Level change is kept with where it came from, so a player can see how they got here and take back a
   * Level recorded by mistake. The book's sources: 2 hours of play, Quests, Bosses, crawler kills, grinding.
   * GM awards, Levels set by hand, and Levels from before the log are kept apart. Undone entries stay in the
   * list, crossed out, and stop counting. Invariant: 1 + the total of all counted entries = the crawler's Level. */
  R.LEVEL_KINDS = [
    { k: 'block', label: '2 hours of play', short: '2-hour blocks', ic: 'clock' },
    { k: 'quest', label: 'Quest completed', short: 'Quests', ic: 'flag' },
    { k: 'boss', label: 'Boss killed', short: 'Bosses', ic: 'crown' },
    { k: 'kill', label: 'Killed a crawler', short: 'Crawler kills', ic: 'blade' },
    { k: 'grind', label: 'Grinding', short: 'Grinding', ic: 'swords' },
    { k: 'gm', label: 'GM award', short: 'GM awards', ic: 'sparkle' },
    { k: 'set', label: 'Set by hand', short: 'Set by hand', ic: 'pencil' },
    { k: 'start', label: 'Before the Level log', short: 'Earlier', ic: 'trophy' },
  ];
  R.levelKindDef = (k) => R.LEVEL_KINDS.find((x) => x.k === k) || R.LEVEL_KINDS[6];
  // Where a Level came from, read from the reason text when no kind was given (GM messages, older code paths)
  R.levelKindOf = (why) => {
    const w = String(why || '').replace(/^From your GM:?\s*/i, '');
    if (/2 hours|2-hour/i.test(w)) return 'block';
    if (/quest/i.test(w)) return 'quest';
    if (/boss/i.test(w)) return 'boss';
    if (/killed a/i.test(w)) return 'kill';
    if (/grind/i.test(w)) return 'grind';
    if (/^From your GM/i.test(String(why || '')) || /GM award/i.test(w)) return 'gm';
    if (/Third Floor|before the Level log/i.test(w)) return 'start';
    return 'set';
  };
  R.LEVEL_LOG_MAX = 200;
  R.seedLevelLog = (ch, level) => {
    if (Array.isArray(ch.levelLog)) return;
    ch.levelLog = [];
    const L = Math.max(1, Math.floor(num(level, 1)));
    if (L > 1) {
      ch.levelLog.push({ id: R.uid(), at: Date.now(), n: L - 1, from: 1, to: L, kind: 'start', floor: num(ch.floor, 1),
        why: ch.start3 ? 'Started on the Third Floor at Level 10 (Core p.115)' : 'Levels from before the Level log' });
    }
  };
  R.logLevel = (ch, e) => {
    R.seedLevelLog(ch, e.from);
    const kind = e.kind && e.kind !== 'undo' ? e.kind : R.levelKindOf(e.why);
    ch.levelLog.push({ id: R.uid(), at: Date.now(), n: e.n, from: e.from, to: e.to, kind, why: e.why, note: e.note || '', floor: num(ch.floor, 1) });
    // Keep synced sheets small: fold the oldest entries into running totals
    if (ch.levelLog.length > R.LEVEL_LOG_MAX) {
      const old = ch.levelLog.splice(0, ch.levelLog.length - R.LEVEL_LOG_MAX);
      ch.levelOld = Object.assign({}, ch.levelOld);
      old.forEach((x) => { if (!x.undone) ch.levelOld[x.kind] = num(ch.levelOld[x.kind]) + num(x.n); });
    }
  };
  // Levels by source (counted entries only), plus folded-away older entries
  R.levelTotals = (ch) => {
    const t = Object.assign({}, ch && ch.levelOld);
    ((ch && ch.levelLog) || []).forEach((x) => { if (!x.undone) t[x.kind] = num(t[x.kind]) + num(x.n); });
    Object.keys(t).forEach((k) => { if (!num(t[k])) delete t[k]; });
    return t;
  };
  R.levelHistory = (ch) => ((ch && ch.levelLog) || []).slice().reverse();
  // The latest counted entry of one kind within `ms` (to warn before recording the same Boss or block twice)
  R.recentLevel = (ch, kind, ms, now = Date.now()) => R.levelHistory(ch).find((x) => !x.undone && x.n > 0 && x.kind === kind && now - num(x.at) <= ms) || null;
  // Take back one recorded gain. The entry stays in the list, crossed out.
  R.undoLevel = (ch, id) => {
    const e = ((ch && ch.levelLog) || []).find((x) => x.id === id);
    if (!e || e.undone || num(e.n) <= 0) return null;
    e.undone = Date.now();
    ch.level = Math.max(1, num(ch.level, 1) - num(e.n));
    ch.lvlKind = 'undo';
    ch.lvlWhy = `Took back ${R.levelKindDef(e.kind).label} +${e.n}`;
    return e;
  };

  // Grinding toward the next Level (C&C p.44): a running total of grinding hours, one hour per current Level
  R.grindProgress = (ch) => {
    const need = Math.max(1, num(ch && ch.level, 1)); const have = Math.max(0, num(ch && ch.grindTotal));
    return { have, need, left: Math.max(0, need - have), pct: Math.min(100, Math.round((have / need) * 100)) };
  };

  /* Play clock: 2 hours of play give every party member 1 Level (C&C p.43). A table timer, not a rule: the player
   * starts it when play starts, pauses it for breaks, and ending the 2-hour block resets it. */
  R.PLAY_BLOCK_MS = 2 * 60 * 60 * 1000;
  R.playClock = (ch, now = Date.now()) => {
    const pc = (ch && ch.playClock) || {};
    const running = pc.start != null;
    const ms = Math.max(0, num(pc.acc) + (running ? now - num(pc.start) : 0));
    return { ms, running, started: running || num(pc.acc) > 0, due: ms >= R.PLAY_BLOCK_MS, pct: Math.min(100, Math.round((ms / R.PLAY_BLOCK_MS) * 100)), left: Math.max(0, R.PLAY_BLOCK_MS - ms) };
  };
  R.playStart = (ch, now = Date.now()) => { const pc = Object.assign({ acc: 0 }, ch.playClock); if (pc.start == null) pc.start = now; ch.playClock = pc; };
  R.playPause = (ch, now = Date.now()) => { const pc = Object.assign({ acc: 0 }, ch.playClock); if (pc.start != null) { pc.acc = num(pc.acc) + Math.max(0, now - num(pc.start)); pc.start = null; } ch.playClock = pc; };
  R.playReset = (ch, now = Date.now()) => { const running = ch.playClock && ch.playClock.start != null; ch.playClock = { acc: 0, start: running ? now : null }; };
  R.clockHM = (ms) => { const m = Math.floor(num(ms) / 60000); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

  // A change of dungeon Floor, for the "New Floor" notice (kept apart from Levels on purpose).
  // floorNews.shown is false until the notice has been on screen; changes before then fold into one notice.
  R.syncFloor = (ch) => {
    if (!ch) return ch;
    const f = Math.max(1, Math.floor(num(ch.floor, 1)));
    const seen = ch.floorSeen == null ? f : num(ch.floorSeen, f);
    if (f !== seen) {
      ch.sceneLock = null; // a new Floor is a new scene
      R.tickEffects(ch, 'floor');
      const from = ch.floorNews && !ch.floorNews.shown ? num(ch.floorNews.from, seen) : seen;
      ch.floorNews = from === f ? null : { from, to: f, shown: false, at: Date.now() };
    }
    ch.floorSeen = f;
    return ch;
  };
  R.statPool = (ch) => Math.max(0, num(ch && ch.statPool, 0));
  R.spendStatPoint = (ch, k) => {
    if (!ch || !ch.stats || !ch.stats[k] || R.statPool(ch) < 1) return false;
    if (R.unenhanced(ch, k) >= R.statCap(ch, k)) return false;
    ch.stats[k].un = R.unenhanced(ch, k) + 1;
    ch.statPool = R.statPool(ch) - 1;
    return true;
  };

  // Standard array (C&C p.13) and "Leaving it to Chance" (C&C p.14)
  R.STANDARD_ARRAY = [2, 3, 4, 5, 6];
  R.rollStat = (rng = R.rng) => {
    const tries = [];
    let v;
    do { v = rng(6); tries.push(v); } while (v === 1);
    return { value: v, tries };
  };

  // ---------- skills ----------
  R.findSkill = (ch, name) => (ch.skills || []).find((s) => s.n.toLowerCase() === String(name).toLowerCase());
  // Gear can add Ranks to a Skill (e.g. "+2 Iron Punch"). Base Rank is what advances; effective Rank is what you roll.
  R.gearSkillBonus = (ch, name) => R.gearItems(ch).reduce((sum, it) => sum + (it.sk || [])
    .filter((x) => x && String(x.n).toLowerCase() === String(name).toLowerCase())
    .reduce((a, x) => a + num(x.v), 0), 0);
  R.baseRank = (ch, name) => { const s = R.findSkill(ch, name); return s ? num(s.rank) : 0; };
  // Gear that "maxes out" a Skill (e.g. Halo of Temporary Permission, Atlas p.25) sets a floor on its Rank
  R.gearSkillFloor = (ch, name) => R.gearItems(ch).reduce((m, it) => Math.max(m, ...(it.sk || [])
    .filter((x) => x && x.to && String(x.n).toLowerCase() === String(name).toLowerCase()).map((x) => num(x.to))), 0);
  R.skillRank = (ch, name) => {
    const base = R.baseRank(ch, name);
    const g = R.gearSkillBonus(ch, name);
    const r = base || g ? base + g : 0;
    return Math.max(r, R.gearSkillFloor(ch, name));
  };
  R.skillBonus = (ch, sk) => R.skillRank(ch, sk.n) + (sk.stat ? R.mod(ch, sk.stat) : 0);
  R.rankDie = (rank) => {
    const r = num(rank);
    for (const [min, d] of DCC.RANK_DICE) if (r >= min) return d === 'flat' ? { flat: 1 } : { n: 1, d };
    return null;
  };
  R.rankDieStr = (rank) => {
    const rd = R.rankDie(rank);
    if (!rd) return '';
    return rd.flat ? '+1' : `+1d${rd.d}`;
  };
  /* What higher Ranks of a skill give, from the books only. Returns
   *   { each, scale, die, base5, r5, r10, r15, toR5, capped, later }
   * each: what every Rank adds; scale: what else grows with Rank; die: Rank damage die note;
   * base5: an attack's base damage before and from Rank 5; toR5: Ranks still needed (0 = unlocked). */
  R.rankLadder = (name, rank) => {
    const d = DCC.find(name); if (!d) return null;
    const r = num(rank); const a = d.atk; const cap = (k) => k.charAt(0).toUpperCase() + k.slice(1);
    const out = { n: d.n, pg: d.pg, rank: r, capped: d.maxRank || null };
    if (d.maxRank) return out;
    if (a && a.hit) out.each = `+1 to hit (1d20 + Rank + ${cap(a.hit)} Mod).`;
    else if (d.stat && d.check && d.check !== 'Passive') out.each = `+1 to every ${d.n} check (1d20 + Rank + ${cap(d.stat)} Mod).`;
    if (DCC.RANK_SCALE[d.n]) out.scale = DCC.RANK_SCALE[d.n];
    if (DCC.RANK_DIE_AT_5.includes(d.n)) out.die = 'Rank die: +1d4 at Rank 5, 1d6 at 6–7, 1d8 at 8–9, 1d10 at 10–11 (C&C Table 14).';
    if (a && a.dice && num(a.r5)) {
      const m = R.parseDice(a.dice); const mod = a.dmg ? ' + ' + cap(a.dmg) : '';
      if (m) out.base5 = { from: `${a.dice}${mod}`, to: `${m.n + num(a.r5)}d${m.d}${mod}` };
    }
    if (d.r5 && d.r5 !== 'None.') out.r5 = d.r5;
    out.r10 = d.r10 || null; out.r15 = d.r15 || null;
    out.toR5 = Math.max(0, 5 - r);
    out.later = !(d.r10 || d.r15) && !d.core;
    out.coreRef = d.core && !(d.r10 && d.r15) ? `Core p.${d.pg}` : null;
    out.book = d.book || 'C&C';
    return out;
  };
  // Upgrades unlock at 5, 10, 15 — only Rank 5 works on the Tutorial Floors (C&C p.20)
  R.upgradeState = (rank, floor) => {
    const r = num(rank);
    return {
      r5: r >= 5,
      r10: r >= 10, r10Active: r >= 10 && num(floor, 1) >= 3,
      r15: r >= 15, r15Active: r >= 15 && num(floor, 1) >= 3,
    };
  };

  // ---------- debuffs ----------
  R.debuffDef = (n) => DCC.DEBUFFS.find((d) => d.n === n);
  R.checkPenalty = (ch) => (ch.debuffs || []).reduce((sum, d) => {
    const def = R.debuffDef(d.n);
    return sum + (def && def.pen ? def.pen * (def.stack ? Math.max(1, num(d.count, 1)) : 1) : 0);
  }, 0);
  R.hasDebuff = (ch, n) => (ch.debuffs || []).some((d) => d.n === n);
  R.forcedDisadvantage = (ch) => (ch.debuffs || []).some((d) => {
    const def = R.debuffDef(d.n);
    return def && (def.dis === 'all' || def.dis === 'next');
  });
  // Adding a debuff: stackable ones count up; injuries upgrade on repeat (RfS p.46)
  R.addDebuff = (ch, n, note) => {
    ch.debuffs = ch.debuffs || [];
    const def = R.debuffDef(n);
    const existing = ch.debuffs.find((d) => d.n === n);
    if (existing) {
      if (def && def.stack) { existing.count = num(existing.count, 1) + 1; return { stacked: existing.count }; }
      if (def && def.upgrade) {
        ch.debuffs = ch.debuffs.filter((d) => d !== existing);
        R.addDebuff(ch, def.upgrade, note);
        return { upgraded: def.upgrade };
      }
      return { already: true };
    }
    const entry = { n, note: note || '' };
    if (def && def.stack) entry.count = 1;
    if (n === 'Dying') entry.rounds = Math.max(1, R.mod(ch, 'con'));
    ch.debuffs.push(entry);
    return { added: n };
  };
  R.removeDebuff = (ch, n) => { ch.debuffs = (ch.debuffs || []).filter((d) => d.n !== n); };

  // ---------- timed effects (RfS pp.43–44 Buffs; Iron Skin Potion) ----------
  // An effect: { id, n, src, stat?: 'all' | stat key, v?, evade?, dr?, doubleDR?, until, left?, expiresAt? }
  // until: 'combat' (ends with combat) · 'rounds' (left, ticks at Clean Up) · 'block' (ends with the 2-hour block)
  //        'hours' (left, −2 per 2-hour block) · 'minutes' (expiresAt, real time)
  R.addEffect = (ch, e) => { ch.effects = (ch.effects || []).concat(Object.assign({ id: R.uid(), at: Date.now() }, e)); return ch.effects[ch.effects.length - 1]; };
  R.endEffect = (ch, id) => { const e = (ch.effects || []).find((x) => x.id === id); ch.effects = (ch.effects || []).filter((x) => x.id !== id); return e || null; };

  /* A Spell cast from a scroll that lasts a while goes on the sheet as an effect (its time from the Spell's duration).
   * Oakhide's +2 DR is applied; the rest are reminders of what's running, with its text. */
  R.spellEffect = (ch, def, rank, label, inCombat) => {
    if (!def || !def.dur || def.atk) return null;
    const d = String(def.dur); const rk = Math.max(1, num(rank, 1));
    let m; const e = { n: def.n, src: 'scroll', from: label, note: def.d + (rk >= 5 && def.r5 && def.r5 !== 'None.' ? ' Rank 5: ' + def.r5 : ''), durText: d };
    if ((m = d.match(/^(\d+) min \+ (\d+) min per Rank$/))) { e.until = 'minutes'; e.minutes = +m[1] + +m[2] * rk; }
    else if ((m = d.match(/^(\d+) min per Rank$/))) { e.until = 'minutes'; e.minutes = +m[1] * rk; }
    else if ((m = d.match(/^End of combat or (\d+) min$/))) { if (inCombat) e.until = 'combat'; else { e.until = 'minutes'; e.minutes = +m[1]; } }
    else if ((m = d.match(/^(\d+) min\b/))) { e.until = 'minutes'; e.minutes = +m[1]; }
    else if ((m = d.match(/^(\d+) rounds?\b/))) { e.until = 'rounds'; e.left = +m[1]; }
    else if (/^Until a saferoom or new floor/i.test(d)) e.until = 'saferoom';
    else e.until = 'manual';
    if (e.minutes) e.expiresAt = Date.now() + e.minutes * 60000;
    if (def.n === 'Oakhide') e.dr = 2;
    return R.addEffect(ch, e);
  };

  /* Animal crawlers start with an Enhanced Pet Biscuit (C&C p.5 has the GM hand it to a human crawler; this table gives it
   * to the animal). Eating it lets the animal speak: ch.speaks. Given once per crawler (ch.startBiscuit). */
  R.isBiscuit = (x) => !!(x && (x.eq === 'pet-enhanced' || /enhanced pet biscuit/i.test(x.n || '')));
  R.giveStartBiscuit = (ch) => {
    if (!ch || !ch.isAnimal || ch.startBiscuit || ch.speaks) return false;
    ch.startBiscuit = true;
    if ((ch.inv || []).some(R.isBiscuit) || (ch.hotlist || []).some(R.isBiscuit)) return true;
    ch.inv = ch.inv || [];
    ch.inv.push({ id: R.uid(), n: 'Enhanced Pet Biscuit', qty: 1, eq: 'pet-enhanced', notes: 'Eat it to gain the ability to speak (C&C p.5).' });
    R.log(ch, 'Got an Enhanced Pet Biscuit: eat it to speak (C&C p.5).');
    return true;
  };
  R.learnSpeech = (ch, how) => { ch.speaks = { at: Date.now(), how: how || 'Enhanced Pet Biscuit', floor: Math.max(1, Math.floor(num(ch.floor, 1))) }; return ch.speaks; };
  R.activeEffects = (ch, now) => { const t = now == null ? Date.now() : now; return (ch.effects || []).filter((e) => !(e.expiresAt && t >= e.expiresAt)); };
  R.effectSum = (ch, key) => R.activeEffects(ch).reduce((s, e) => s + num(e[key]), 0);
  R.effectStat = (ch, k) => R.activeEffects(ch).reduce((s, e) => s + (e.stat === 'all' || e.stat === k ? num(e.v) : 0), 0);
  /* Drop effects that have run out. when: 'round' | 'block' | 'combat'. Returns the names that ended. */
  R.tickEffects = (ch, when) => {
    const ended = [];
    (ch.effects || []).forEach((e) => {
      if (when === 'round' && e.until === 'rounds') e.left = num(e.left, 1) - 1;
      if (when === 'block' && e.until === 'hours') e.left = num(e.left, 0) - 2;
      if (when === 'block' && e.until === 'block') e.left = 0;
      if (when === 'combat' && e.until === 'combat') e.left = 0;
      // Rounds only exist in combat, so a round-counted effect ends with the fight
      if (when === 'combat' && e.until === 'rounds') e.left = 0;
      // A Torch Spell lasts until you reach a saferoom or a new Floor
      if ((when === 'rest' || when === 'floor') && e.until === 'saferoom') e.left = 0;
      if (when === 'floor' && e.until === 'floor') e.left = 0;
    });
    const now = Date.now();
    ch.effects = (ch.effects || []).filter((e) => {
      const done = ((e.until === 'rounds' || e.until === 'hours') && e.left <= 0) || ((e.until === 'block' || e.until === 'combat' || e.until === 'saferoom' || e.until === 'floor') && e.left === 0) || (e.expiresAt && now >= e.expiresAt);
      if (done) ended.push(e.n);
      return !done;
    });
    return ended;
  };

  // ---------- defenses & movement ----------
  R.dodgeEvade = (ch) => { const r = R.skillRank(ch, 'Dodge'); return r >= 5 ? 2 : r >= 1 ? 1 : 0; };
  // Evade check = d20 + Dex Mod + Buffs (C&C p.14). Woozy removes the Dex Mod.
  R.evadeBonus = (ch) => {
    const dex = R.hasDebuff(ch, 'Woozy') ? 0 : R.mod(ch, 'dex');
    return dex + R.evadeBuffs(ch);
  };
  R.evadeBuffs = (ch) => R.dodgeEvade(ch) + R.gearBonus(ch, 'evade') + num(ch.buffs && ch.buffs.evade) + R.effectSum(ch, 'evade');
  R.drArmor = (ch) => R.gearBonus(ch, 'dr');
  R.drTotal = (ch) => { const base = R.drArmor(ch) + num(ch.buffs && ch.buffs.dr) + R.effectSum(ch, 'dr'); return R.activeEffects(ch).some((e) => e.doubleDR) ? base * 2 : base; };
  // Special gear effects (fx) on equipped items, e.g. { intervene: 8 }, { critX4: true }
  R.gearFx = (ch, key) => { for (const it of R.gearItems(ch)) if (it.fx && it.fx[key]) return it.fx[key]; return null; };
  R.gearFxItem = (ch, key) => R.gearItems(ch).find((it) => it.fx && it.fx[key]) || null;
  // Resistances and immunities from equipped gear (Atlas Table 4; RfS p.41)
  R.gearDefenses = (ch) => {
    const res = new Set(); const imm = new Set();
    R.gearItems(ch).forEach((it) => { (it.res || []).forEach((t) => res.add(t)); (it.imm || []).forEach((t) => imm.add(t)); });
    return { res, imm };
  };
  // Gear plus Class (Core pp.129, 160): each type maps to where it comes from, e.g. res.get('Fire') === 'gear'
  R.defenses = (ch) => {
    const res = new Map(); const imm = new Map(); const vul = new Map();
    const g = R.gearDefenses(ch);
    g.res.forEach((t) => res.set(t, 'gear')); g.imm.forEach((t) => imm.set(t, 'gear'));
    const notes = [];
    [['race', ch.raceDef], ['class', ch.classDef]].forEach(([from, cd]) => {
      if (!cd) return;
      (cd.res || []).forEach((t) => { if (!res.has(t)) res.set(t, from); });
      (cd.imm || []).forEach((t) => { if (!imm.has(t)) imm.set(t, from); });
      (cd.vul || []).forEach((t) => { if (!vul.has(t)) vul.set(t, from); });
      notes.push(...(cd.notes || []));
    });
    return { res, imm, vul, notes };
  };
  R.move = (ch) => {
    let m = num(ch.move, 20) + R.gearBonus(ch, 'move');
    // Running: +5 ft at Rank 5, another +10 at Rank 10, another +15 at Rank 15 (C&C p.33, Core p.198)
    const run = R.skillRank(ch, 'Running');
    if (run >= 5) m += 5;
    if (run >= 10) m += 10;
    if (run >= 15) m += 15;
    // Cat-Like Reflexes: +10 ft, and another +10 at Rank 15 (Core pp.186–187)
    const clr = R.skillRank(ch, 'Cat-Like Reflexes');
    if (clr >= 1) m += 10;
    if (clr >= 15) m += 10;
    // Enchanted Exit Strategy Cloak: +10 Move with fewer than 30 hours before floor collapse (Atlas p.24)
    const nc = num(R.gearFx(ch, 'moveNearCollapse'));
    if (nc && ch.clock != null && num(ch.clock) < 30) m += nc;
    const fat = (ch.debuffs || []).find((d) => d.n === 'Fatigued');
    if (fat) m = Math.floor(m / Math.pow(2, Math.max(1, num(fat.count, 1))));
    return m;
  };

  // ---------- Health Bar (RfS pp.41–43) ----------
  R.HB_SLOTS = 10;
  // Health Bar slots follow CON, unless a Race or Class swaps in another Stat (Obsidian Butterfly: CHA; Point Mongo: CHA or DEX)
  R.hbStat = (ch) => (ch && (ch.hbStat === 'cha' || ch.hbStat === 'dex') ? ch.hbStat : 'con');
  R.slotValue = (ch) => Math.max(1, R.mod(ch, R.hbStat(ch)));
  R.slotsLeft = (ch) => clamp(R.HB_SLOTS - num(ch.hbLost), 0, R.HB_SLOTS);
  // C&C pp.14–15: total Health is Con × 10, where each of the 10 slots holds your Con Mod
  R.healthTotal = (ch) => R.slotValue(ch) * R.HB_SLOTS;
  R.healthLeft = (ch) => R.slotValue(ch) * R.slotsLeft(ch);
  R.hbPercent = (ch) => R.slotsLeft(ch) * 10;

  /* Damage: DR first (unless Armor-Piercing or a Debuff), then resistance (half),
   * vulnerability (double), immunity (zero). Then each full slot value removes a slot;
   * leftovers smaller than a slot are ignored. */
  R.resolveDamage = (ch, raw, opts = {}) => {
    let dmg = Math.max(0, Math.floor(num(raw)));
    const steps = [`${dmg} incoming`];
    // Gear and Class resistances, immunities and vulnerabilities apply by damage type ("Area" for blasts, bursts, splash)
    const gd = R.defenses(ch);
    opts = Object.assign({}, opts);
    if (opts.type && gd.imm.has(opts.type)) { opts.immune = true; opts.gearNote = `immune to ${opts.type} (${gd.imm.get(opts.type)})`; }
    else if ((opts.type && gd.res.has(opts.type)) || (opts.area && gd.res.has('Area'))) { const t = opts.area && gd.res.has('Area') ? 'Area' : opts.type; opts.resist = true; opts.gearNote = `resistant to ${t} damage (${gd.res.get(t)})`; }
    if (opts.gearNote) steps.push(opts.gearNote);
    if (opts.type && gd.vul.has(opts.type) && !opts.immune) { opts.vulnerable = true; steps.push(`vulnerable to ${opts.type} (${gd.vul.get(opts.type)})`); }
    if (!opts.ignoreDR) {
      const dr = opts.dr != null ? num(opts.dr) : R.drTotal(ch);
      if (dr) { dmg = Math.max(0, dmg - dr); steps.push(`−${dr} DR → ${dmg}`); }
    } else steps.push('DR ignored');
    if (opts.immune) { dmg = 0; steps.push('immune → 0'); }
    else {
      if (opts.resist) { dmg = Math.floor(dmg / 2); steps.push(`resisted → ${dmg}`); }
      if (opts.vulnerable) { dmg *= 2; steps.push(`vulnerable → ${dmg}`); }
    }
    const sv = R.slotValue(ch);
    const left = R.slotsLeft(ch);
    const slots = Math.min(left, Math.floor(dmg / sv));
    const wasted = dmg - slots * sv;
    return { dmg, slots, wasted, slotValue: sv, steps, dying: slots > 0 && slots >= left };
  };
  R.applyDamage = (ch, raw, opts) => {
    const r = R.resolveDamage(ch, raw, opts);
    if (R.slotsLeft(ch) === 0 && r.dmg >= R.slotValue(ch)) {
      // Already Dying: each damage instance ticks the countdown down by 1 (RfS p.42)
      const dy = (ch.debuffs || []).find((d) => d.n === 'Dying');
      if (dy) { dy.rounds = Math.max(0, num(dy.rounds, 1) - 1); r.dyingTick = dy.rounds; }
      return r;
    }
    ch.hbLost = clamp(num(ch.hbLost) + r.slots, 0, R.HB_SLOTS);
    if (r.slots > 0 && R.hasDebuff(ch, 'Terrified')) { R.removeDebuff(ch, 'Terrified'); r.cleared = ['Terrified']; } // RfS Table 8
    if (R.slotsLeft(ch) === 0 && !R.hasDebuff(ch, 'Dying')) { R.addDebuff(ch, 'Dying'); r.nowDying = true; }
    return r;
  };
  R.healSlots = (ch, slots) => {
    if (R.hasDebuff(ch, 'The Taint')) return { healed: 0, blocked: 'The Taint' };
    const before = R.slotsLeft(ch);
    ch.hbLost = clamp(num(ch.hbLost) - Math.max(0, num(slots)), 0, R.HB_SLOTS);
    const healed = R.slotsLeft(ch) - before;
    if (R.slotsLeft(ch) > 0) R.removeDebuff(ch, 'Dying');
    return { healed };
  };

  // ---------- Mana (C&C p.15, RfS p.46) ----------
  R.maxMana = (ch) => R.enhanced(ch, 'int');
  R.mana = (ch) => clamp(ch.mana == null ? R.maxMana(ch) : num(ch.mana), 0, R.maxMana(ch));
  R.spendMana = (ch, n) => {
    const cur = R.mana(ch);
    if (cur < n) return false;
    ch.mana = cur - n;
    return true;
  };
  R.gainMana = (ch, n) => { ch.mana = clamp(R.mana(ch) + num(n), 0, R.maxMana(ch)); };

  // ---------- Resting (RfS p.43) ----------
  R.REST = {
    mend: { label: 'Mend for an hour', hb: 1, mana: 5, clears: [] },
    short: { label: 'Short rest (2 hours)', hb: 5, manaHalf: true, clears: ['Minor Injury'] },
    long: { label: 'Long rest (8 hours)', full: true, clears: ['Fatigued', 'Minor Injury', 'Long-Term Minor Injury', 'Major Injury'] },
    day: { label: 'Full day’s rest (30 hours)', full: true, clears: ['Fatigued', 'Minor Injury', 'Long-Term Minor Injury', 'Major Injury', 'Long-Term Major Injury'] },
  };
  R.rest = (ch, kind) => {
    const r = R.REST[kind];
    if (!r) return null;
    const before = { hb: R.slotsLeft(ch), mana: R.mana(ch) };
    if (r.full) { ch.hbLost = 0; ch.mana = R.maxMana(ch); R.removeDebuff(ch, 'Dying'); }
    else {
      R.healSlots(ch, r.hb);
      R.gainMana(ch, r.manaHalf ? Math.floor(R.maxMana(ch) / 2) : r.mana);
    }
    const cleared = r.clears.filter((n) => R.hasDebuff(ch, n));
    cleared.forEach((n) => R.removeDebuff(ch, n));
    return { hb: R.slotsLeft(ch) - before.hb, mana: R.mana(ch) - before.mana, cleared };
  };

  // ---------- Checks ----------
  /* Checking Again (RfS p.15): after a Major or Critical Fail, a crawler can't try that Skill again in the same scene.
   * The app can't see scenes, so a lock lasts until the player says it's a new scene, or until combat starts or ends,
   * a rest, the end of a 2-hour block, or a new Floor. */
  R.lockSkill = (ch, n, deg) => { ch.sceneLock = (ch.sceneLock || []).filter((x) => x.n !== n).concat({ n, deg, at: Date.now() }); };
  R.unlockSkill = (ch, n) => { const l = (ch.sceneLock || []).filter((x) => x.n !== n); ch.sceneLock = l.length ? l : null; };
  R.skillLock = (ch, n) => ((ch && ch.sceneLock) || []).find((x) => x.n === n) || null;
  R.newScene = (ch) => { if (ch) ch.sceneLock = null; };
  R.degree = (total, nat, dc) => {
    const margin = total - num(dc);
    const deg = DCC.DEGREES.find((d) => d.test(margin, nat));
    return { ...deg, margin };
  };
  R.natLabel = (nat, critFailOn = 1) => (nat === 20 ? 'crit' : nat <= critFailOn ? 'fumble' : null);

  /* Skill check: d20 + Rank + Stat Mod − debuff penalties (+ situational).
   * Untrained: Disadvantage and no Ranks (RfS p.12). */
  R.checkFor = (ch, opts) => {
    const { rank = 0, stat = null, extra = 0, untrained = false } = opts;
    let mode = num(opts.mode);
    if (untrained) mode = mode > 0 ? 0 : -1;
    if (opts.forcedDis) mode = mode > 0 ? 0 : -1;
    const d = R.d20(mode, opts.rng);
    const statMod = stat ? R.mod(ch, stat) : 0;
    const pen = R.checkPenalty(ch);
    const total = d.nat + (untrained ? 0 : rank) + statMod + extra - pen;
    return { ...d, mode, rank: untrained ? 0 : rank, statMod, extra, pen, total };
  };

  // ---------- Attacks ----------
  // Scrolls and items with an inherent Spell cast at a fixed Rank (RfS p.49, Atlas p.27)
  R.attackRank = (ch, atk) => (atk.fixedRank != null ? num(atk.fixedRank) : R.skillRank(ch, atk.skill || atk.n));
  R.attackToHit = (ch, atk) => R.attackRank(ch, atk) + (atk.hit ? R.mod(ch, atk.hit) : 0) + num(atk.hitBonus);
  // Upgrades stack: Rank 5 dice always; Rank 10 and 15 dice only from the Third Floor (R.upgradeState)
  R.baseDice = (ch, atk) => {
    const d = R.parseDice(atk.dice) || { n: 1, d: 4 };
    const rank = R.attackRank(ch, atk);
    const up = R.upgradeState(rank, ch && ch.floor);
    const extra = (rank >= 5 ? num(atk.r5) : 0) + (up.r10Active ? num(atk.r10) : 0) + (up.r15Active ? num(atk.r15) : 0);
    return { n: d.n + extra, d: d.d };
  };
  R.damageMod = (ch, atk) => (atk.dmg ? R.mod(ch, atk.dmg) : 0) + num(atk.dmgBonus);
  R.attackLine = (ch, atk) => {
    const b = R.baseDice(ch, atk);
    const m = R.damageMod(ch, atk);
    return { toHit: R.attackToHit(ch, atk), dmg: `${b.n}d${b.d}${m ? (m > 0 ? ' + ' + m : ' − ' + -m) : ''}` };
  };
  /* Roll damage. crit doubles base dice (not Rank dice or effect bonuses) (RfS p.15, C&C p.22).
   * effect: a Damage Effect skill entry name (Iron Punch, Powerful Strike, ...). */
  R.rollDamage = (ch, atk, o = {}) => {
    const rng = o.rng || R.rng;
    const b = R.baseDice(ch, atk);
    // Enchanted Mantle of the Ash Cult: Critical Hits deal ×4 damage instead of doubling base dice (Atlas p.24)
    const n = o.crit && !o.critX4 ? b.n * 2 : b.n;
    const base = R.roll(n, b.d, rng);
    const parts = [{ label: `${n}d${b.d}`, rolls: base.rolls, value: base.total }];
    let baseTotal = base.total;
    let mult = 1;
    const fx = o.effect ? DCC.find(o.effect) : null;
    const fxRank = fx ? R.skillRank(ch, fx.n) : 0;
    let flat = R.damageMod(ch, atk);
    if (fx && fx.fx) {
      const f = fx.fx;
      if (f.addDice) {
        const ad = R.parseDice(f.addDice);
        const r = R.roll(ad.n, ad.d, rng);
        parts.push({ label: `${fx.n} ${f.addDice}`, rolls: r.rolls, value: r.total });
        baseTotal += r.total;
      }
      if (f.r5AddDice && fxRank >= 5) {
        const ad = R.parseDice(f.r5AddDice);
        const r = R.roll(ad.n, ad.d, rng);
        parts.push({ label: `${fx.n} Rank 5 ${f.r5AddDice}`, rolls: r.rolls, value: r.total });
        baseTotal += r.total;
      }
      if (f.addStat) { const m = R.mod(ch, f.addStat); flat += m; }
      if (f.r5RankDie && fxRank >= 5) {
        const rd = R.rankDie(fxRank);
        if (rd) {
          const v = rd.flat ? 1 : R.roll(1, rd.d, rng).total;
          parts.push({ label: `${fx.n} Rank die`, value: v, rolls: [v] });
          flat += v;
        }
      }
      if (f.multBaseByRank) {
        const mr = Math.max(1, fxRank);
        parts.push({ label: `${fx.n} ×${mr} base`, value: baseTotal * (mr - 1) });
        baseTotal *= mr;
      }
      if (f.mult) mult = fxRank >= 5 && f.r5mult ? f.r5mult : f.mult;
    }
    if (o.extraDice) {
      const ed = R.parseDice(o.extraDice);
      if (ed) { const r = R.roll(ed.n, ed.d, rng); parts.push({ label: o.extraDice, rolls: r.rolls, value: r.total }); flat += r.total; }
    }
    if (o.amazingF) { flat += num(o.amazingF); parts.push({ label: 'Amazing Success +F', value: num(o.amazingF) }); }
    // Aiming (C&C p.27): +1d4 on a hit, another +1d4 at Rank 5. Not base damage, so a crit doesn't double it.
    if (o.aim) { const ar = R.roll(num(o.aim) >= 5 ? 2 : 1, 4, rng); flat += ar.total; parts.push({ label: `Aiming ${num(o.aim) >= 5 ? 2 : 1}d4`, rolls: ar.rolls, value: ar.total }); }
    const statPart = R.damageMod(ch, atk);
    if (statPart) parts.push({ label: atk.dmg ? `${atk.dmg[0].toUpperCase() + atk.dmg.slice(1)} Mod` : 'Bonus', value: statPart });
    let total = (baseTotal + flat) * mult;
    if (mult > 1) parts.push({ label: `${fx.n} ×${mult}`, value: total - (baseTotal + flat) });
    if (o.critX4) { parts.push({ label: 'Critical ×4', value: total * 3 }); total *= 4; }
    return { total: Math.max(0, total), parts, type: atk.type, crit: !!o.crit, critX4: !!o.critX4 };
  };

  // ---------- Advancement (C&C pp.42–44) ----------
  // Rank cap per skill: 15, or 20 for Skills a Race or Class lets you raise to Rank 20 (Core p.129). Stored in ch.rank20.
  R.rankCap = (ch, name) => {
    const d = DCC.find(name); const n = d ? d.n : name;
    return ch && (ch.rank20 || []).some((x) => { if (x === '*') return true; const dx = DCC.find(x); return (dx ? dx.n : x) === n; }) ? 20 : DCC.RANK_CAP;
  };
  R.advanceCheck = (rank, rng = R.rng, cap = DCC.RANK_CAP) => {
    const roll = rng(20);
    return { roll, success: roll >= num(rank) && num(rank) < cap };
  };
  // Which marked skills roll now? 'block' = end of a 2-hour block (Rank ≤ 4), 'floor' = end of floor (all marked)
  /* Passive Skills and Passive Spells don't take advancement marks (RfS p.12, C&C pp.20, 36). Exceptions the
   * book names: Aiming (when applied to a Ranged attack), Double Tap and Dodge (when Evading, until Rank 5). Heal is capped at Rank 1. */
  R.canMark = (s) => {
    if (s.fixed || s.locked) return false;
    const def = DCC.find(s.n);
    if (def && def.maxRank && num(s.rank) >= def.maxRank) return false;
    if (s.n === 'Aiming' || s.n === 'Double Tap') return true; // Double Tap: on an Amazing Success or better (Core p.190)
    if (s.n === 'Dodge' || s.n === 'Cockroach') return num(s.rank) < 5; // Core pp.188, 190
    if (def && def.kind === 'spell') return !def.passive;
    return s.kind !== 'passive';
  };
  // Rank 4 or lower rolls at the end of every 2 hours of play; Rank 5 or higher at the end of each floor (C&C p.42)
  R.eligibleForAdvance = (ch, when) => (ch.skills || []).filter((s) => s.mark && R.canMark(s) && num(s.rank) < R.rankCap(ch, s.n) && (when === 'floor' ? num(s.rank) >= 5 : num(s.rank) <= 4));
  R.crawlerKillLevels = (myLevel, victimLevel, d6) => {
    const diff = num(victimLevel) - num(myLevel);
    if (diff > 0) return Math.min(15, d6 + diff);
    return Math.max(1, d6 + diff);
  };

  // ---------- Weapons you carry vs. weapon Skills you have ----------
  const EQ = () => root.Equipment || (typeof require !== 'undefined' ? require('./equipment.js') : null);
  R.isWeaponSkill = (n) => { const E = EQ(); return !!(E && E.WEAPON_SKILLS.includes(n)); };
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  /* Every place a crawler can carry a weapon: held or worn, Hotlist, Inventory. */
  R.carriedItems = (ch) => {
    const out = [];
    R.gearItems(ch).forEach((it) => out.push({ it, where: 'gear' }));
    (ch.hotlist || []).forEach((h, i) => { if (h) out.push({ it: h, where: 'hot', i }); });
    (ch.inv || []).forEach((it) => out.push({ it, where: 'inv' }));
    return out;
  };
  // Which weapon Skill an item works with: from the equipment list, a "(Skill)" suffix, or a matching attack row
  R.itemWeaponSkill = (ch, it) => {
    const E = EQ();
    if (it.weaponSkill) return it.weaponSkill;
    const e = it.eq && E ? E.byId(it.eq) : null;
    if (e && e.cat === 'weapon') return e.skill;
    const m = String(it.n || '').match(/\(([^)]+)\)\s*$/);
    if (m && R.isWeaponSkill(m[1].trim())) return m[1].trim();
    const atk = (ch.attacks || []).find((a) => sameName(a.n, it.n) && R.isWeaponSkill(a.skill));
    if (atk) return atk.skill;
    const plain = E && E.LIST.find((x) => x.cat === 'weapon' && sameName(x.n, it.n));
    return plain ? plain.skill : null;
  };
  R.weaponsFor = (ch, skill) => R.carriedItems(ch).filter((c) => R.itemWeaponSkill(ch, c.it) === skill);
  /* Weapon Skills with no weapon carried. Includes Skills granted only by gear. */
  R.weaponGaps = (ch) => {
    const names = new Set((ch.skills || []).filter((s) => num(s.rank) > 0).map((s) => s.n));
    R.gearItems(ch).forEach((it) => (it.sk || []).forEach((x) => x && x.n && names.add(DCC.find(x.n) ? DCC.find(x.n).n : x.n)));
    return [...names].filter((n) => R.isWeaponSkill(n) && !R.weaponsFor(ch, n).length);
  };

  // ---------- New crawler ----------
  R.blankCrawler = () => ({
    id: R.uid(), v: 1, createdAt: Date.now(), updatedAt: Date.now(),
    name: '', isAnimal: false, race: 'Human', species: '', size: 4,
    crawlerNo: '', cls: '', level: 1, floor: 1, portrait: '', campaignId: null,
    bg: {}, statMethod: 'array',
    stats: { str: { un: 1, adj: 0 }, int: { un: 1, adj: 0 }, con: { un: 1, adj: 0 }, dex: { un: 1, adj: 0 }, cha: { un: 1, adj: 0 } },
    hbLost: 0, mana: null, aiFavor: 1, popularity: 0, views: 0, followers: 0, favorites: 0, bossStars: 0, skulls: 0, location: '', move: 20, step: 10,
    buffs: { evade: 0, dr: 0 }, extBuffs: ['', '', ''], debuffs: [],
    skills: [], attacks: [], hotlist: Array(10).fill(null),
    gear: { head: [], torso: [], arms: [], hands: [], legs: [], feet: [], acc: [] },
    inv: [], gold: 0, junk: 0,
    story: { trauma: '', loose: '', regret: '', notes: '', pet: '', mount: '', kills: '', space: '', clubs: '', deity: '', racial: '', classAb: '', sponsors: '', achievements: '' },
    untrained: [], grindTotal: 0, log: [],
  });

  R.skillFromCatalog = (name, rank, stat, src) => {
    const def = DCC.find(name);
    return {
      id: R.uid(), n: def ? def.n : name, rank,
      stat: stat !== undefined ? stat : def ? def.stat : null,
      check: def ? def.check : 'Unopposed', kind: def ? def.kind : 'utility',
      notes: '', mark: false, src: src || '', grind: 0,
    };
  };
  R.attackFromCatalog = (skillName, label) => {
    const def = DCC.find(skillName);
    if (!def || !def.atk) return null;
    const a = def.atk;
    return {
      id: R.uid(), n: label || def.n, skill: def.n, hit: a.hit, dice: a.dice, r5: a.r5 || 0, r10: a.r10 || 0, r15: a.r15 || 0, dmg: a.dmg,
      type: a.type, range: a.range, mana: def.kind === 'spell' ? def.mana : 0,
      notes: [a.twoHands ? 'Two hands' : '', a.lim || '', a.cd ? 'Cooldown: ' + a.cd : '', a.disadv ? 'Attack at Disadvantage' : ''].filter(Boolean).join(' • '),
      dmgBonus: 0,
    };
  };

  R.log = (ch, msg) => {
    ch.log = ch.log || [];
    ch.log.unshift({ t: Date.now(), msg });
    if (ch.log.length > 150) ch.log.length = 150;
  };

  root.Rules = R;
  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
