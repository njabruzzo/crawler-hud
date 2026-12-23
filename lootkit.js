/* Crawler HUD — loot kit shared by the player app and the GM console.
 * A loot box the GM fills is a list of item "specs". Each spec says exactly what the item does,
 * so the player's app can apply it by its own rules when the box is opened:
 *   eq  a book item from the equipment list (equipment.js), with the GM's choices in `o`
 *       (which Stat a ring boosts, which Spell and Rank a scroll holds, which Gear Slot, ...)
 *   g   gear with its own bonuses: enchanted gear (Atlas Tables 2–6) or a custom piece
 *   u   a custom consumable: healing, Mana, ending Debuffs, a timed Buff
 *   bx  a loot box inside the box
 *   story  an item with no automatic effect (the player reads the GM's description)
 * Box codes let a GM hand over a box with no server: the code is the box, written out.
 */
(function (root) {
  'use strict';
  const E = () => root.Equipment;
  const D = () => root.DCC;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const int = (v, d = 0, lo = -999, hi = 999) => Math.max(lo, Math.min(hi, Math.floor(num(v, d))));
  const str = (v, max = 80) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const arr = (v, max = 12) => (Array.isArray(v) ? v.slice(0, max) : []);
  const STATS = ['str', 'int', 'con', 'dex', 'cha'];
  const BKEYS = [...STATS, 'dr', 'evade', 'move'];
  const statName = (k) => ((D() && D().STATS.find((s) => s.k === k)) || {}).name || k;
  const sign = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
  const spellDef = (n) => (D() && D().SPELLS.find((s) => s.n === n)) || null;
  const slotLabel = (k) => ((D() && D().GEAR_SLOTS.find((g) => g.k === k)) || {}).label || k;

  /* ---------- the choices a book item needs before the GM gives it ---------- */
  function needs(it) {
    if (!it) return [];
    const out = [];
    if (it.variants) out.push('variant');
    if (it.scroll) { if (!it.scroll.spell) out.push('spell'); out.push('rank'); }
    if (it.statRing || typeof it.statPct === 'number') out.push('stat');
    if (it.fx && it.fx.maxSkill) out.push('skill');
    if (it.pickSlot) out.push('slot');
    if (it.learnSpell) out.push('learn');
    if (it.rewriteStat) out.push('rewrite');
    if (it.upgradeScroll) out.push('upgrade');
    if (it.cat === 'weapon') out.push('label', 'drawback');
    if (it.stack || it.askQty || it.qtyDice || ['ammo', 'potion', 'explosive', 'pet'].includes(it.cat)) out.push('qty');
    return out;
  }
  // Sensible starting choices; the GM changes them in the box builder.
  function defaults(it, opts) {
    const o = {}; const n = needs(it); const floor = int(opts && opts.floor, 1, 1, 99);
    const spells = (D() && D().SPELLS) || [];
    if (n.includes('variant')) o.variant = it.variants[0];
    if (n.includes('spell')) o.spell = (spells[0] || {}).n || 'Spell';
    if (n.includes('rank')) o.rank = 1;
    if (n.includes('stat')) o.stat = 'str';
    if (n.includes('skill')) o.skill = ((D() && D().SKILLS.find((s) => !s.animalOnly && !s.core)) || {}).n || '';
    if (n.includes('slot')) o.slot = it.slot || 'acc';
    if (n.includes('learn')) o.learn = { spell: (spells[0] || {}).n || 'Spell', rank: 1 };
    void floor;
    return o;
  }
  function defaultQty(it, rng) {
    rng = rng || Math.random;
    if (it.qtyDice) { const [a, b] = it.qtyDice.split('d').map(Number); let t = 0; for (let i = 0; i < (a || 1); i++) t += 1 + Math.floor(rng() * (b || 6)); return t; }
    return Math.max(1, int(it.qty, 1, 1, 999));
  }
  /* A book item as a spec, with default choices filled in */
  function fromBook(id, opts) {
    const it = E() && E().byId(id); if (!it) return null;
    return { eq: it.id, n: it.n, qty: defaultQty(it, opts && opts.rng), o: defaults(it, opts) };
  }

  /* ---------- cleaning what arrives over the wire (or in a code) ---------- */
  function cleanO(o) {
    if (!o || typeof o !== 'object') return undefined;
    const out = {};
    if (o.variant) out.variant = str(o.variant, 60);
    if (o.spell) out.spell = str(o.spell, 60);
    if (o.rank != null) out.rank = int(o.rank, 1, 1, 20);
    if (STATS.includes(o.stat)) out.stat = o.stat;
    if (o.skill) out.skill = str(o.skill, 60);
    if (o.slot && D() && D().GEAR_SLOTS.some((g) => g.k === o.slot)) out.slot = o.slot;
    if (o.learn && o.learn.spell) out.learn = { spell: str(o.learn.spell, 60), rank: int(o.learn.rank, 1, 1, 20) };
    if (o.rewrite && STATS.includes(o.rewrite.stat) && num(o.rewrite.v) > 0) out.rewrite = { stat: o.rewrite.stat, v: int(o.rewrite.v, 1, 1, 99) };
    if (o.upgrade && (num(o.upgrade.hit) || num(o.upgrade.dmg) || o.upgrade.note)) out.upgrade = { hit: int(o.upgrade.hit, 0, -20, 20), dmg: int(o.upgrade.dmg, 0, -50, 50), note: str(o.upgrade.note, 160) };
    if (o.label) out.label = str(o.label, 80);
    if (o.drawback) out.drawback = str(o.drawback, 160);
    return Object.keys(out).length ? out : undefined;
  }
  function cleanG(g) {
    if (!g || typeof g !== 'object') return undefined;
    const out = { slot: D() && D().GEAR_SLOTS.some((s) => s.k === g.slot) ? g.slot : 'acc', b: {}, sk: [] };
    BKEYS.forEach((k) => { const v = int(g.b && g.b[k], 0, -99, 99); if (v) out.b[k] = v; });
    out.sk = arr(g.sk).filter((x) => x && x.n).map((x) => Object.assign({ n: str(x.n, 60), v: int(x.v, 0, -20, 20) }, x.to ? { to: int(x.to, 15, 1, 20) } : {}));
    const pct = {}; STATS.forEach((k) => { const p = int(g.pct && g.pct[k], 0, 0, 100); if (p) pct[k] = p; }); if (Object.keys(pct).length) out.pct = pct;
    const types = (D() && D().DAMAGE_TYPES) || [];
    const res = arr(g.res).filter((t) => types.includes(t) || t === 'Area'); if (res.length) out.res = res;
    const imm = arr(g.imm).filter((t) => types.includes(t)); if (imm.length) out.imm = imm;
    const buffs = arr(g.buffs).map((b) => str(b, 120)).filter(Boolean); if (buffs.length) out.buffs = buffs;
    const spells = arr(g.spells, 4).filter((s) => s && s.n).map((s) => ({ n: str(s.n, 60), rank: int(s.rank, 1, 1, 20), cd: int(s.cd, 2, 0, 999) })); if (spells.length) out.spells = spells;
    const ext = arr(g.ext, 4).filter((x) => x && (x.k === 'Recovery' || x.k === 'Restore')).map((x) => ({ k: x.k })); if (ext.length) out.ext = ext;
    if (g.wpn && E() && E().WEAPON_SKILLS.includes(g.wpn)) out.wpn = g.wpn;
    if (g.ench) out.ench = str(g.ench, 20);
    const lines = arr(g.lines, 12).map((l) => str(l, 200)).filter(Boolean); if (lines.length) out.lines = lines;
    return out;
  }
  function cleanU(u) {
    if (!u || typeof u !== 'object') return undefined;
    const out = {};
    if (int(u.heal, 0, 0, 10)) out.heal = int(u.heal, 0, 0, 10);
    if (int(u.mana, 0, 0, 9999)) out.mana = int(u.mana, 0, 0, 9999);
    if (u.manaFull) out.manaFull = true;
    const debuffs = ((D() && D().DEBUFFS) || []).map((d) => d.n);
    const cure = arr(u.cure).filter((n) => debuffs.includes(n)); if (cure.length) out.cure = cure;
    if (u.cureAllInjuries) out.cureAllInjuries = true;
    if (u.timed && typeof u.timed === 'object') {
      const t = u.timed; const tt = {};
      if (t.doubleDR) tt.doubleDR = true;
      if (STATS.includes(t.stat) || t.stat === 'all') { tt.stat = t.stat; tt.v = int(t.v, 1, -20, 20); }
      if (int(t.dr, 0, -20, 20)) tt.dr = int(t.dr, 0, -20, 20);
      if (int(t.evade, 0, -20, 20)) tt.evade = int(t.evade, 0, -20, 20);
      if (int(t.minutes, 0, 0, 100000)) tt.minutes = int(t.minutes, 0, 0, 100000);
      else if (['combat', 'block', 'rounds', 'hours'].includes(t.until)) { tt.until = t.until; if (t.until === 'rounds' || t.until === 'hours') tt.left = int(t.left, 1, 1, 999); }
      else tt.until = 'combat';
      if (tt.doubleDR || tt.stat || tt.dr || tt.evade) out.timed = tt;
    }
    if (u.potion) out.potion = true;
    return Object.keys(out).length ? out : undefined;
  }
  function cleanItem(x, depth = 0) {
    if (!x || typeof x !== 'object') return null;
    const s = { n: str(x.n || 'Item', 80) || 'Item', qty: int(x.qty, 1, 1, 999) };
    const notes = str(x.notes, 400); if (notes) s.notes = notes;
    if (x.bx && depth < 2) { const b = cleanBox(x.bx, depth + 1); s.bx = b; s.n = boxName(b); s.qty = 1; return s; }
    if (x.eq && E() && E().byId(String(x.eq))) { s.eq = String(x.eq); const o = cleanO(x.o); if (o) s.o = o; return s; }
    if (x.g) { s.g = cleanG(x.g); s.qty = 1; return s; }
    const u = cleanU(x.u); if (u) { s.u = u; return s; }
    if (x.eq) s.eq = ''; // an item this version doesn't know: keep its name and notes
    s.story = true;
    return s;
  }
  const TIERS = () => (E() ? E().TIERS.map((t) => t.k) : ['Bronze']);
  const TYPES = () => (E() ? E().BOX_TYPES.map((t) => t.k) : ['Adventurer']);
  function boxName(b) { return `${b.tier} ${b.type === 'Other' ? (str(b.custom, 40) || 'Mystery') : b.type} Box`; }
  function cleanBox(p, depth = 0) {
    p = p || {};
    const b = { tier: TIERS().includes(p.tier) ? p.tier : 'Bronze', type: TYPES().includes(p.type) ? p.type : 'Adventurer', custom: str(p.custom, 40) };
    if (Array.isArray(p.items)) { b.items = p.items.slice(0, 30).map((x) => cleanItem(x, depth)).filter(Boolean); b.gold = int(p.gold, 0, 0, 1e9); }
    else if (num(p.gold)) { b.items = []; b.gold = int(p.gold, 0, 0, 1e9); }
    if (p.name) b.name = str(p.name, 60);
    return b;
  }

  /* ---------- names and plain-language effects ---------- */
  function label(s) {
    if (!s) return '';
    if (s.bx) return boxName(s.bx);
    const it = s.eq && E() ? E().byId(s.eq) : null;
    if (!it) return s.n;
    const o = s.o || {};
    if (o.label && it.cat === 'weapon') return o.label;
    if (it.variants && o.variant) return o.variant;
    if (it.scroll) return `Scroll of ${it.scroll.spell || o.spell || 'a Spell'} (Rank ${o.rank || 1})`;
    if (it.statRing && o.stat) return `${it.n} of +${it.statRing} ${statName(o.stat)}`;
    if (typeof it.statPct === 'number' && o.stat) return `${it.n}: +${it.statPct}% ${statName(o.stat)}`;
    if (it.fx && it.fx.maxSkill && o.skill) return `${it.n} (${o.skill})`;
    if (it.learnSpell && o.learn) return `${it.n}: ${o.learn.spell} (Rank ${o.learn.rank})`;
    if (it.rewriteStat && o.rewrite) return `${it.n} (${statName(o.rewrite.stat)} to ${o.rewrite.v})`;
    if (it.upgradeScroll && o.upgrade) return `${it.n} (${[o.upgrade.hit ? `${sign(o.upgrade.hit)} to hit` : '', o.upgrade.dmg ? `${sign(o.upgrade.dmg)} damage` : '', o.upgrade.note].filter(Boolean).join(', ')})`;
    return it.n;
  }
  function gLines(g) {
    const out = [];
    const where = g.wpn ? `Held (works like a ${g.wpn}, uses your ${g.wpn} Skill)` : `Worn: ${slotLabel(g.slot)}`;
    out.push(where);
    STATS.forEach((k) => { if (g.b && g.b[k]) out.push(`${sign(g.b[k])} ${statName(k)}`); });
    Object.entries(g.pct || {}).forEach(([k, p]) => out.push(`+${p}% ${statName(k)} (worked out from the crawler’s score when they get it, rounded down)`));
    if (g.b && g.b.dr) out.push(`${sign(g.b.dr)} DR`);
    if (g.b && g.b.evade) out.push(`${sign(g.b.evade)} Evade`);
    if (g.b && g.b.move) out.push(`${sign(g.b.move)} ft Move`);
    (g.sk || []).forEach((x) => out.push(x.to ? `${x.n} maxed at Rank ${x.to}` : `${sign(x.v)} ${x.n} Ranks (gained at that Rank if they don’t have it)`));
    if ((g.res || []).length) out.push(`Resistance to ${g.res.map((t) => (t === 'Area' ? 'Area damage' : t)).join(', ')}`);
    if ((g.imm || []).length) out.push(`Immune to ${g.imm.join(', ')}`);
    (g.buffs || []).forEach((b) => out.push(`Buff: ${b}${/^Recovery Buff$|^Restore Buff$/.test(b) ? ' (a button on the sheet, once per 5 hours)' : ''}`));
    (g.spells || []).forEach((s) => out.push(`Inherent Spell: ${s.n}, Rank ${s.rank}, no Mana, ${s.cd}-hour cooldown (a button on the sheet)`));
    (g.ext || []).forEach((x) => out.push(`${x.k}: ${x.k === 'Restore' ? 'full Mana' : 'full Health'} once per Floor (a button on the sheet)`));
    (g.lines || []).forEach((l) => out.push(l));
    return out;
  }
  function uLines(u) {
    const out = [];
    if (u.heal) out.push(`Heals ${u.heal} Health Bar slot${u.heal === 1 ? '' : 's'}`);
    if (u.manaFull) out.push('Fills Mana');
    if (u.mana) out.push(`+${u.mana} Mana`);
    if ((u.cure || []).length) out.push(`Ends ${u.cure.join(', ')}`);
    if (u.cureAllInjuries) out.push('Mends all Injuries');
    if (u.timed) {
      const t = u.timed; const p = [];
      if (t.doubleDR) p.push('DR doubled'); if (t.stat) p.push(`${sign(t.v)} ${t.stat === 'all' ? 'all Stats' : statName(t.stat)}`);
      if (t.dr) p.push(`${sign(t.dr)} DR`); if (t.evade) p.push(`${sign(t.evade)} Evade`);
      const when = t.minutes ? `for ${t.minutes} minutes` : t.until === 'block' ? 'until the 2-hour block ends' : t.until === 'rounds' ? `for ${t.left} rounds` : t.until === 'hours' ? `for ${t.left} hours` : 'until combat ends';
      out.push(`${p.join(', ')} ${when}`);
    }
    if (u.potion) out.push('Counts as a potion: one every other round in combat, or Potion Sickness (RfS p.48)');
    return out;
  }
  /* What the item does, in lines. auto=false means the app can't apply it by itself. */
  function describe(s) {
    if (!s) return { lines: [], auto: false };
    if (s.bx) { const n = (s.bx.items || []).length; return { lines: [`A loot box. ${n ? `${n} item${n === 1 ? '' : 's'} inside` : 'Empty: the player opens it by hand'}${s.bx.gold ? `, ${Number(s.bx.gold).toLocaleString('en-US')} gold` : ''}.`], auto: true }; }
    const it = s.eq && E() ? E().byId(s.eq) : null;
    if (it) {
      const o = s.o || {}; const lines = [];
      if (it.statRing && o.stat) lines.push(`+${it.statRing} ${statName(o.stat)} while worn (Accessory).`);
      else if (typeof it.statPct === 'number' && o.stat) lines.push(`+${it.statPct}% ${statName(o.stat)}, worked out from the crawler’s score when they get it. Worn in ${slotLabel(o.slot || it.slot)}.`);
      else if (it.scroll) { const sp = spellDef(it.scroll.spell || o.spell); lines.push(`Casts ${it.scroll.spell || o.spell} once at Rank ${o.rank || 1} with no Mana, then turns to dust.${sp && sp.atk ? ' It’s an attack Spell: the app rolls it.' : ''}`); }
      else if (it.learnSpell && o.learn) lines.push(`Reading it teaches ${o.learn.spell} at Rank ${o.learn.rank}, then it’s gone.`);
      else if (it.fx && it.fx.maxSkill && o.skill) lines.push(`${o.skill} counts as Rank ${it.fx.maxSkill} while worn.`);
      else if (it.rewriteStat && o.rewrite) lines.push(`Rewrites ${statName(o.rewrite.stat)} to ${o.rewrite.v} when used.`);
      else if (it.upgradeScroll && o.upgrade) lines.push(`Upgrades a signature weapon: ${[o.upgrade.hit ? `${sign(o.upgrade.hit)} to hit` : '', o.upgrade.dmg ? `${sign(o.upgrade.dmg)} damage` : '', o.upgrade.note].filter(Boolean).join(', ')}.`);
      // The book rule, unless the line above already says it with the GM's choices filled in
      const said = (it.statRing && o.stat) || (typeof it.statPct === 'number' && o.stat) || it.scroll || (it.learnSpell && o.learn);
      if (it.rule && !said) lines.push(it.rule);
      else if (it.note && !it.rule) lines.push(it.note);
      if (it.cat === 'weapon' && o.drawback) lines.push(`Drawback: ${o.drawback}`);
      if (it.pickSlot && o.slot && !(typeof it.statPct === 'number')) lines.push(`Fits the ${slotLabel(o.slot)} slot.`);
      if (it.pg) lines.push(`(${it.pg})`);
      return { lines, auto: true };
    }
    const dot = (l) => (/[.!?]$/.test(l) ? l : l + '.');
    if (s.g) return { lines: gLines(s.g).map(dot), auto: true };
    if (s.u) return { lines: uLines(s.u).map(dot), auto: true };
    return { lines: s.notes ? [s.notes] : [], auto: false };
  }

  /* ---------- enchanted gear from Atlas Tables 2–6, built by the GM ---------- */
  /* rows: [{ k, stat, v, skill, buff, text, spell, rank, cd, type, ext, u }]; tier: tier key; floor for Passive Ranks. */
  function fromEnchant({ tier, type, name, slot, weapon, rows, floor }) {
    const t = (E() && E().tier(tier)) || { k: tier, x: {} };
    const x = t.x || {};
    const stop = rows.findIndex((r) => r.k === 'unique');
    const use = rows.filter((r, i) => r.k && (stop < 0 || i <= stop));
    const g = { slot: slot || (type === 'accessory' ? 'acc' : type === 'item' ? 'hands' : 'torso'), b: {}, sk: [], ench: t.k, lines: [] };
    use.forEach((r) => {
      if (r.k === 'stat') {
        const k = STATS.includes(r.stat) ? r.stat : 'str';
        if (x.statPct && r.v == null) { g.pct = g.pct || {}; g.pct[k] = (g.pct[k] || 0) + x.statPct; }
        else g.b[k] = (g.b[k] || 0) + int(r.v != null ? r.v : x.stat || 1, 1, -99, 99);
      } else if (r.k === 'skill') g.sk.push({ n: r.skill, v: int(r.v != null ? r.v : x.skill || 1, 1, -20, 20) });
      else if (r.k === 'passive') g.sk.push({ n: r.skill, v: int(floor, 1, 1, 20) });
      else if (r.k === 'buff') (g.buffs = g.buffs || []).push(r.buff === 'custom' ? (str(r.text, 120) || 'Custom Buff') : r.buff);
      else if (r.k === 'spell') { const rank = int(r.rank != null ? r.rank : x.skill || 1, 1, 1, 20); (g.spells = g.spells || []).push({ n: r.spell, rank, cd: int(r.cd != null ? r.cd : rank * 2, 2, 0, 999) }); }
      else if (r.k === 'resist') (g.res = g.res || []).push(r.type || 'Acid');
      else if (r.k === 'dr') g.b.dr = (g.b.dr || 0) + 1;
      else if (r.k === 'extbuff') (g.ext = g.ext || []).push({ k: r.ext === 'Restore' ? 'Restore' : 'Recovery' });
      else if (r.k === 'unique') { const u = (E() ? E().ENCHANT.unique : [])[int(r.u, 0, 0, 5)] || 'Something Unique'; g.lines.push(`Something Unique (${u})${r.text ? ': ' + str(r.text, 160) : ''}. Your GM rules on it.`); }
    });
    if (weapon) { g.wpn = weapon; g.slot = 'hands'; }
    if (!g.lines.length) delete g.lines;
    const nm = str(name, 80) || `${t.k === 'Silver' ? '' : 'Enchanted '}${type === 'accessory' ? 'Trinket' : type === 'clothing' ? 'Garment' : weapon || 'Gadget'}`.trim();
    return { n: nm, qty: 1, g: cleanG(g), notes: `${t.k} enchanted gear (Atlas pp.26–27).` };
  }

  /* ---------- box codes (no server needed) ---------- */
  const PREFIX = 'DCCBOX1';
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0').slice(-5); }
  const b64e = (s) => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); };
  // Book items don't need their rules text in the code: the player's app has it.
  function slim(b) {
    const items = (b.items || []).map((x) => {
      const y = Object.assign({}, x);
      const it = y.eq && E() ? E().byId(y.eq) : null;
      if (it && (!y.notes || y.notes === it.rule)) delete y.notes;
      if (y.bx) y.bx = slim(y.bx);
      return y;
    });
    return Object.assign({}, b, { items });
  }
  function encode(box, id) {
    const json = JSON.stringify({ v: 2, id: id || Math.random().toString(36).slice(2, 10), box: slim(cleanBox(box)) });
    return `${PREFIX}-${hash(json)}-${b64e(json)}`;
  }
  function decode(code) {
    const s = String(code || '').replace(/\s+/g, '');
    const m = s.match(/DCCBOX1-([0-9a-z]{5})-([A-Za-z0-9_-]+)/);
    if (!m) throw new Error('That isn’t a box code. Box codes start with DCCBOX1.');
    let json;
    try { json = b64d(m[2]); } catch (e) { throw new Error('Part of the code is missing. Copy the whole code again.'); }
    if (hash(json) !== m[1]) throw new Error('Part of the code is missing or changed. Copy the whole code again.');
    const p = JSON.parse(json);
    return { id: str(p.id, 20), box: cleanBox(p.box) };
  }

  // ---------- What each box type means (shown in both apps) ----------
  const escB = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function typeRows(t) {
    return `<dl class="bt-rows">
      ${t.earn ? `<dt>How you get one</dt><dd>${escB(t.earn)}</dd>` : ''}
      ${t.inside ? `<dt>What’s inside</dt><dd>${escB(t.inside)}</dd>` : ''}
      ${t.tiers ? `<dt>Tier</dt><dd>${escB(t.tiers)}</dd>` : ''}
      ${t.ideas ? `<dt>${t.k === 'Weapon' || t.k === 'Savage' || t.k === 'Adventurer' ? 'Good to know' : 'Ideas for filling one <span class="bt-house">House</span>'}</dt><dd>${escB(t.ideas)}</dd>` : ''}
    </dl>${t.ref ? `<p class="bt-ref">${escB(t.ref)}</p>` : ''}`;
  }
  // The selected type, in full
  function typeInfo(k) {
    const t = E() && E().boxType(k);
    if (!t) return '';
    return `<div class="bt-info"><p class="bt-d"><b>${escB(t.k === 'Other' ? 'Other named boxes' : t.k + ' Boxes')}:</b> ${escB(t.d)}</p>${typeRows(t)}</div>`;
  }
  // Every type and tier, folded
  function typeGuide() {
    if (!E()) return '';
    const tiers = E().TIERS.map((t) => `<li><b class="bt-tier">${escB(t.k)}</b> ${escB(t.blurb)}${t.gold ? ` Gold: ${escB(t.gold.dice)}${t.gold.mult > 1 ? ' × ' + t.gold.mult.toLocaleString('en-US') : ''}.` : /no gold/i.test(t.blurb) ? '' : ' No gold.'}${t.rolls ? ` Enchanted gear: ${t.rolls} roll${t.rolls > 1 ? 's' : ''}.` : ''}</li>`).join('');
    return `<div class="bt-guide-in">
      <p class="bt-lead">Loot boxes are rewards from the System AI for achievements, Quests and Bosses. They aren’t found lying around: they land straight in your Inventory, and you open them in a saferoom. The <b>tier</b> says how good the contents are; the <b>type</b> says what the box is for and what kind of thing is in it. (Atlas pp.20–23, Core pp.21–22)</p>
      <h4>Tiers, from most common to rarest</h4><ul class="bt-tiers">${tiers}</ul>
      <h4>Types</h4>
      ${E().BOX_TYPES.map((t) => `<details class="bt-one"><summary><b>${escB(t.k === 'Other' ? 'Other named boxes' : t.k + ' Box')}</b> <span>${escB(t.d)}</span></summary>${typeRows(t)}</details>`).join('')}
    </div>`;
  }

  const LootKit = { STATS, BKEYS, needs, defaults, defaultQty, fromBook, cleanItem, cleanBox, cleanG, cleanU, boxName, label, describe, fromEnchant, encode, decode, typeInfo, typeGuide };
  if (typeof module !== 'undefined' && module.exports) module.exports = LootKit;
  root.LootKit = LootKit;
})(typeof window !== 'undefined' ? window : globalThis);
