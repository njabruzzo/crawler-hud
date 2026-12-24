/* Crawler HUD — what the GM app sends to a crawler, and how the sheet applies it.
 * Every kind maps to a rule the player app already follows; the GM supplies the numbers.
 * Inbox.apply(ch, ev) changes the sheet and returns { title, msg, action? }. It also keeps the message in
 * ch.gmFeed (the Party screen's "From your GM"), and Quests in ch.quests.
 */
(function (root) {
  'use strict';
  const R = root.Rules || (typeof require !== 'undefined' ? require('./rules.js') : null);
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const boxName = (p) => `${p.tier} ${p.type === 'Other' ? (String(p.custom || '').trim() || 'Mystery') : p.type} Box`;
  // The loot kit (lootkit.js) cleans what the GM sent: book items with choices, gear, consumables, boxes.
  const kit = () => root.LootKit || (typeof require !== 'undefined' ? (() => { try { return require('./lootkit.js'); } catch (e) { return null; } })() : null);
  const oldItems = (p) => (Array.isArray(p.items) ? p.items.slice(0, 30).map((x) => ({ eq: String((x && x.eq) || ''), n: String((x && x.n) || 'Item').slice(0, 80), qty: Math.max(1, Math.floor(num(x && x.qty, 1))), notes: String((x && x.notes) || '').slice(0, 400) })) : null);
  // A box keeps its contents until it is opened (the GM fills it in the GM app).
  const addBox = (ch, p0) => {
    const K = kit();
    const p = K ? K.cleanBox(Object.assign({}, p0, { type: p0.type || 'Adventurer' })) : Object.assign({}, p0, { type: p0.type || 'Adventurer' });
    ch.inv = ch.inv || []; const n = boxName(p); const id = R.uid();
    const box = { tier: p.tier, type: p.type, custom: p.custom || '' };
    if (p.items) { box.items = K ? p.items : oldItems(p); box.gold = Math.max(0, Math.floor(num(p.gold))); }
    ch.inv.push({ id, n, qty: 1, box, notes: 'Unopened loot box.' });
    return { n, id };
  };
  const isSpec = (p) => !!(p && (p.eq || p.g || p.u || p.bx || p.o));
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  const itemName = (it) => { const K = kit(); return (isSpec(it) && K && K.label ? K.label(it) : '') || `${num(it.qty, 1) > 1 ? it.qty + ' × ' : ''}${clip(it.n || 'Item', 80)}`; };
  const FEED = 40; // how many GM messages a crawler keeps (Party screen: From your GM)

  const KINDS = {
    level(ch, p) { const n = Math.max(1, Math.floor(num(p.n, 1))); ch.level = num(ch.level, 1) + n; ch.lvlWhy = p.why ? `From your GM: ${p.why}` : 'From your GM'; return { title: 'Level up', msg: `+${plural(n, 'Level')}${p.why ? ' (' + p.why + ')' : ''}. You are now Level ${ch.level}.`, action: 'level' }; },
    favor(ch, p) { const n = Math.max(1, Math.floor(num(p.n, 1))); ch.aiFavor = num(ch.aiFavor) + n; return { title: 'AI Favor', msg: `+${n} AI Favor${p.why ? ' (' + p.why + ')' : ''}.` }; },
    gold(ch, p) { const n = Math.floor(num(p.n)); ch.gold = Math.max(0, num(ch.gold) + n); return { title: 'Gold', msg: `${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('en-US')} gold.` }; },
    box(ch, p) { const b = addBox(ch, p); return { title: 'Loot box', msg: `Reward: You’ve received a ${b.n}.`, action: 'box', boxId: b.id }; },
    item(ch, p) {
      // A book item, gear, or a consumable from the loot kit goes where it belongs and works by its rules
      const HUD = root.HUD;
      if (isSpec(p) && HUD && HUD.materialize) {
        const r = HUD.materialize(ch, p); if (HUD.ensureWeapons) HUD.ensureWeapons(ch);
        return { title: 'New item', msg: r ? `${r.n}: ${r.where}` : 'Your GM sent an item.' };
      }
      ch.inv = ch.inv || []; const qty = Math.max(1, Math.floor(num(p.qty, 1))); ch.inv.push({ id: R.uid(), n: String(p.n || 'Item'), qty, notes: String(p.notes || '') }); return { title: 'New item', msg: `${qty > 1 ? qty + ' × ' : ''}${p.n} added to your Inventory.` };
    },
    /* An achievement (hud-v68): what they did, what the AI said, and any reward the GM picked: AI Favor, gold, healing,
     * an item, a special reward in words, a loot box, or nothing. It's also kept under Story › Achievements. */
    achievement(ch, p) {
      const n = (v) => Math.max(0, Math.floor(num(v))); const got = [];
      if (n(p.favor)) { ch.aiFavor = num(ch.aiFavor) + n(p.favor); got.push(`+${n(p.favor)} AI Favor`); }
      if (n(p.gold)) { ch.gold = num(ch.gold) + n(p.gold); got.push(`+${n(p.gold).toLocaleString('en-US')} gold`); }
      if (n(p.slots)) { const r = R.healSlots(ch, n(p.slots)); got.push(r.blocked ? `healing blocked by ${r.blocked}` : `${plural(r.healed, 'Health Bar slot')} healed`); }
      if (p.item && typeof p.item === 'object') { got.push(itemName(p.item)); KINDS.item(ch, p.item); }
      if (p.perk) got.push(clip(p.perk, 200));
      const box = p.tier ? addBox(ch, p) : null; if (box) got.push(box.n);
      const name = clip(p.name || 'Achievement', 80); const why = clip(p.why, 160);
      ch.story = ch.story || {};
      ch.story.achievements = [`★ ${name}${why ? ` (${why})` : ''}${got.length ? ` — ${got.join(', ')}` : ''}`, ch.story.achievements || ''].filter(Boolean).join('\n');
      const reward = got.length ? `Reward: ${got.join(', ')}.` : 'Reward: bragging rights.';
      return { title: 'New achievement!', boxId: box ? box.id : undefined, toast: `${name}. ${reward}`, msg: `${name}${why ? ` (${why})` : ''}${p.text ? ': ' + p.text : '.'} ${reward}` };
    },
    damage(ch, p) {
      let amt = Math.max(0, Math.floor(num(p.amount)));
      const half = p.area && p.evaded; if (half) amt = Math.floor(amt / 2); // RfS p.35: Evading an Area attack halves it
      const r = R.applyDamage(ch, amt, { type: p.type || '', area: !!p.area, ignoreDR: !!p.ap });
      return { title: 'Damage', msg: `${p.from ? p.from + ': ' : ''}${num(p.amount)}${p.type ? ' ' + p.type : ''} damage${half ? ', halved for your Evade' : ''}. ${r.steps.slice(1).join(', ')}${r.steps.length > 1 ? '. ' : ''}You lose ${plural(r.slots, 'Health Bar slot')}.${r.nowDying ? ' You are Dying!' : ''}`, bad: true };
    },
    heal(ch, p) { const r = R.healSlots(ch, Math.max(1, Math.floor(num(p.slots, 1)))); return { title: 'Healed', msg: r.blocked ? `Healing blocked by ${r.blocked}.` : `+${plural(r.healed, 'Health Bar slot')}.` }; },
    debuff(ch, p) { R.addDebuff(ch, p.n, p.note || ''); return { title: 'Debuff', msg: `You are ${p.n}${p.note ? ' (' + p.note + ')' : ''}.`, bad: true }; },
    undebuff(ch, p) { R.removeDebuff(ch, p.n); return { title: 'Debuff removed', msg: `${p.n} ends.` }; },
    floor(ch, p) { ch.floor = Math.max(1, Math.floor(num(p.n, 1))); return { title: 'New Floor', msg: `Welcome to Floor ${ch.floor}. Your crawler Level stays ${num(ch.level, 1)}.`, action: 'floor' }; },
    clock(ch, p) { const h = Math.max(0, num(p.hours)); ch.clock = h; ch.clockStart = Math.max(num(p.start), Math.ceil(h / 30) * 30); return { title: 'Floor clock', msg: `Floor collapses in ${Math.floor(h / 30)} days ${h % 30} hours.` }; },
    block() { return { title: '2-hour block ended', msg: 'Gain 1 crawler Level and roll Skill Advancement for marked skills.', action: 'block' }; },
    combat(ch, p) {
      const cb = ch.combat = ch.combat || { on: false, round: 1, acts: 2, attacks: 0, wimpy: {} };
      if (p.on === false) { cb.on = false; R.tickEffects(ch, 'combat'); R.newScene(ch); ch.advNext = null; return { title: 'Combat over', msg: 'The fight is over. Rest, mend, and tend your wounds.', action: 'endcombat' }; }
      if (!cb.on) { Object.assign(cb, { on: true, round: 1, acts: 2, attacks: 0, wimpy: {}, evaded: false, favorUsed: false }); R.newScene(ch); ch.advNext = null; }
      return { title: 'Combat!', msg: 'Your GM has started combat. Round 1: declare your Actions.', action: 'combat' };
    },
    mobatk(ch, p) {
      const to = Math.max(0, Math.floor(num(p.toHit, 10)));
      const tail = p.dice ? ` ${p.dice}${p.type ? ' ' + p.type : ''} damage on a hit.` : '';
      return { title: 'Mob attack', msg: `${p.from || 'A Mob'} attacks. Roll Evade against Difficulty ${to}.${tail}`, bad: true, action: 'evade' };
    },
    popularity(ch, p) { const n = Math.floor(num(p.n)); ch.popularity = Math.max(0, num(ch.popularity) + n); return { title: 'Popularity', msg: `${n >= 0 ? '+' : '−'}${Math.abs(n)} Popularity (now ${ch.popularity}).` }; },
    note(ch, p) { return { title: p.title || 'From your GM', msg: String(p.text || '') }; },
    // A Quest the GM announced, or its new status. The crawler keeps a Quest list (Party screen).
    quest(ch, p) {
      ch.quests = Array.isArray(ch.quests) ? ch.quests : [];
      const id = String(p.id || R.uid()).slice(0, 60);
      const status = ['open', 'done', 'failed'].includes(p.status) ? p.status : 'open';
      const official = p.official === true ? true : p.official === 'test' ? 'test' : false;
      const have = ch.quests.find((q) => q.id === id);
      if (have) {
        const was = have.status;
        Object.assign(have, { status, at: Date.now() });
        if (p.title) have.title = clip(p.title, 120);
        if (p.text) have.text = clip(p.text, 1200);
        if (p.reward) have.reward = clip(p.reward, 300);
        const msg = status === was ? `${have.title}: updated.` : status === 'done' ? `${have.title}: complete.` : status === 'failed' ? `${have.title}: failed.` : `${have.title}: open again.`;
        return { title: status === 'done' ? 'Quest complete' : status === 'failed' ? 'Quest failed' : 'Quest', msg, action: 'quest', bad: status === 'failed' };
      }
      const q = { id, title: clip(p.title || 'Quest', 120), text: clip(p.text, 1200), reward: clip(p.reward, 300), floor: Math.max(0, Math.floor(num(p.floor))) || null, official, status, at: Date.now() };
      ch.quests = [q].concat(ch.quests).slice(0, 40);
      return { title: official === true ? 'New Quest' : official === 'test' ? 'New Quest (test)' : 'Quest', msg: q.text || q.title, action: 'quest' };
    },
  };

  const Inbox = {
    KINDS: Object.keys(KINDS),
    /* Awards and announcements wait for the player to close their alert (gifts.js). What is done to a crawler
     * (damage, Debuffs, combat, the clock, losing gold) lands at once, so nobody can dodge it by not looking. */
    waits(ev) {
      const p = ev.payload || {};
      if (ev.kind === 'gold' || ev.kind === 'popularity') return num(p.n) > 0;
      return ['mobatk', 'level', 'favor', 'box', 'item', 'achievement', 'heal', 'undebuff', 'quest', 'note'].includes(ev.kind);
    },
    seen(ch, id) { return (ch.gmSeen || []).includes(id); },
    apply(ch, ev) {
      const fn = KINDS[ev.kind];
      if (!fn) return { title: 'From your GM', msg: 'Your GM sent something this version of the app doesn’t know. Update the app.' };
      const out = fn(ch, ev.payload || {});
      ch.gmSeen = [ev.id].concat(ch.gmSeen || []).slice(0, 80);
      if (out.msg) R.log(ch, `GM: ${out.msg}`);
      // Everything the GM sent, newest first, so a missed pop-up can be read later
      ch.gmFeed = [{ id: ev.id, t: Date.now(), kind: ev.kind, title: clip(out.title, 80), msg: clip(out.msg, 1200), bad: !!out.bad }].concat(Array.isArray(ch.gmFeed) ? ch.gmFeed : []).slice(0, FEED);
      return out;
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Inbox;
  root.Inbox = Inbox;
})(typeof window !== 'undefined' ? window : globalThis);
