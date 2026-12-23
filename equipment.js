/* Crawler HUD — equipment list and loot boxes. Only items the books define, each with its page:
 *   - Weapons: each uses a weapon Skill. Names are examples of the book's rule that a unique
 *     weapon works like the listed weapon it resembles, e.g. "Tire Iron (Club)" (C&C pp.12–13).
 *   - Ammunition, explosives, smoke (C&C pp.25–27).
 *   - Loot box tiers, box types, and what's inside them on the Tutorial Floors (Atlas pp.20–27).
 *   - Item rules: potions, scrolls, spellbooks (RfS pp.48–49).
 * Rules text is paraphrased. Anything else a crawler carries is agreed with the GM and added as a custom item.
 */
(function (root) {
  'use strict';

  const CATS = [
    { k: 'weapon', label: 'Weapons' },
    { k: 'ammo', label: 'Ammunition' },
    { k: 'explosive', label: 'Explosives' },
    { k: 'potion', label: 'Potions & supplies' },
    { k: 'armor', label: 'Armor' },
    { k: 'magic', label: 'Rings, spellbooks & scrolls' },
    { k: 'gear', label: 'Magic gear' },
    { k: 'pet', label: 'Pet supplies' },
    { k: 'loot', label: 'Maps, tickets & furniture' },
  ];

  const L = [];
  const add = (o) => { L.push(o); return o; };
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const find = (n) => (root.DCC && root.DCC.find(n)) || {};

  // ---------- Weapons: each one uses a weapon Skill (C&C pp.12–13, 22–26) ----------
  // The first name in each list is the plain weapon, named after its Skill.
  const W = (skill, names, extra = {}) => names.forEach((n) => add(Object.assign({
    id: 'w-' + slug(n), n, cat: 'weapon', skill, skills: [skill], slot: 'hands',
    note: `Works like a ${skill}. Uses your ${skill} skill.`, pg: 'C&C p.' + find(skill).pg,
  }, extra)));
  W('Club', ['Club', 'Baseball bat', 'Tire iron', 'Crowbar', 'Rolling pin', 'Barbell bar', 'Nightstick']);
  W('Improvised Weapons', ['Improvised weapon', 'Frying pan', 'Fire extinguisher', 'Folding chair', 'Brick', 'Skateboard']);
  W('Warhammer', ['Warhammer', 'Sledgehammer', 'Splitting maul']);
  W('Axe', ['Axe', 'Hatchet', 'Fire axe', 'Tomahawk']);
  W('Dagger', ['Dagger', 'Pocket knife', 'Kitchen knife', 'Hunting knife', 'Box cutter']);
  W('Longsword', ['Longsword', 'Machete', 'Replica sword']);
  W('Bow', ['Bow', 'Recurve bow', 'Compound bow'], { ammo: 'Arrows' });
  W('Crossbow', ['Crossbow', 'Hunting crossbow'], { ammo: 'Crossbow bolts' });
  W('Handgun', ['Handgun', 'Pistol', 'Revolver'], { ammo: 'Handgun rounds' });
  W('Shotgun', ['Shotgun', 'Pump shotgun', 'Double-barrel shotgun'], { ammo: 'Shotgun shells' });
  W('Javelin', ['Javelin', 'Throwing spear']);
  W('Shuriken', ['Shuriken', 'Throwing stars', 'Throwing knives']);
  W('Slingshot', ['Slingshot', 'Wrist-rocket slingshot'], { ammo: 'Slingshot shot' });
  W('Polearm', ['Polearm', 'Spear', 'Pitchfork', 'Boat hook']);
  W('Quarterstaff', ['Quarterstaff', 'Hiking staff', 'Bo staff', 'Broom handle']);
  // The weapon skills that need a weapon in hand (hand-to-hand and natural attacks don't)
  const WEAPON_SKILLS = ['Club', 'Improvised Weapons', 'Warhammer', 'Axe', 'Dagger', 'Longsword', 'Bow', 'Crossbow', 'Handgun', 'Shotgun', 'Javelin', 'Shuriken', 'Slingshot', 'Polearm', 'Quarterstaff'];
  const plainWeapon = (skill) => L.find((it) => it.cat === 'weapon' && it.skill === skill) || null;

  // ---------- Ammunition: "Each attack requires proper ammunition" (C&C pp.25–26) ----------
  [['Arrows', 'Bow'], ['Crossbow bolts', 'Crossbow'], ['Handgun rounds', 'Handgun'], ['Shotgun shells', 'Shotgun'], ['Slingshot shot', 'Slingshot']]
    .forEach(([n, skill]) => add({ id: 'a-' + slug(n), n, cat: 'ammo', skills: [skill], qty: 1, stack: true, askQty: true,
      rule: `Each ${skill} attack needs proper ammunition. Enter the amount your GM gives you; the app counts it down as you attack.`, pg: 'C&C pp.25–26' }));

  // ---------- Explosives (C&C pp.26–27, Atlas p.23) ----------
  add({ id: 'x-dynamite', n: 'Basic Dynamite', cat: 'explosive', skills: ['Throwing', 'Explosives Handling'], qty: 1, stack: true, hot: true, tier: 'Bronze',
    boom: { dice: '1d6', type: 'Bludgeoning', area: '0 ft blast + 5 ft splash', handle: 'Explosives Handling' },
    rule: 'Make an Unopposed handling check, then throw it with Throwing. A miss lands nearby.', pg: 'C&C pp.26–27, Atlas p.23' });
  add({ id: 'x-goblin', n: 'Goblin Dynamite', cat: 'explosive', skills: ['Throwing', 'Goblin Explosives'], qty: 1, stack: true, hot: true, tier: 'Silver',
    boom: { dice: '2d6', type: 'Bludgeoning', area: '5 ft blast + 5 ft splash', handle: 'Goblin Explosives', critFailOn: 4 },
    rule: 'Unstable: handling checks Critical Fail on a natural 1–4. Throw with Throwing.', pg: 'C&C pp.26–27, Atlas p.23' });
  add({ id: 'x-incendiary', n: 'Incendiary jug', cat: 'explosive', skills: ['Throwing', 'Incendiary Device Handling'], qty: 1, stack: true, hot: true,
    boom: { dice: '1d8', type: 'Fire', area: '5 ft blast + 15 ft splash', handle: 'Incendiary Device Handling', burns: true },
    rule: 'Anyone who loses an HB slot is Burned. Throw with Throwing.', pg: 'C&C p.27' });
  add({ id: 'x-smoke', n: 'Goblin Smoke Bomb', cat: 'explosive', skills: ['Throwing'], qty: 1, stack: true, hot: true,
    boom: { smoke: true, area: '30 ft cloud, up to 3 minutes (1 minute in a breeze)' },
    rule: 'Attacks into or out of the smoke have Disadvantage. No check needed to drop it at your feet.', pg: 'C&C p.27' });

  // ---------- Potions & supplies (Atlas pp.23–25; potion rules RfS p.48) ----------
  const P = (o) => add(Object.assign({ cat: 'potion', qty: 1, stack: true, hot: true }, o));
  P({ id: 'p-heal', n: 'Healing Potion', use: { heal: 5 }, rule: 'Heals 5 HB slots. Healing potions can be drunk as an Interrupt.', tier: 'Bronze', pg: 'Atlas p.23' });
  P({ id: 'p-heal-good', n: 'Good Healing Potion', use: { heal: 6 }, rule: 'Heals 6 HB slots.', tier: 'Silver', pg: 'Atlas p.23' });
  P({ id: 'p-heal-gold', n: 'Gold Standard Healing Potion', use: { heal: 7, cure: ['Minor Injury'] }, rule: 'Heals 7 HB slots and mends one Minor Injury.', tier: 'Gold', pg: 'Atlas p.24' });
  P({ id: 'p-heal-supreme', n: 'Supreme Healing Potion', use: { heal: 8, cureOne: true, holy: '8d8' }, rule: 'Heals 8 HB slots and mends one Minor or Major Injury. Or use it on an undead Mob for 8d8 Holy damage.', tier: 'Platinum', pg: 'Atlas p.24' });
  P({ id: 'p-heal-severe', n: 'Heal Severe Injury Potion', use: { heal: 9, cureAllInjuries: true }, rule: 'Heals 9 HB slots and mends all Injuries.', tier: 'Legendary', pg: 'Atlas p.25' });
  P({ id: 'p-mana', n: 'Mana Potion', alias: 'Standard Mana Potion', use: { manaFull: true }, rule: 'Fully restores Mana. A crawler who takes an attack Spell starts with 5 (C&C p.13).', tier: 'Bronze', pg: 'Atlas p.23' });
  P({ id: 'p-mana-refill', n: 'Good Mana Refill Potion', use: { manaRefill: { per: 15, rounds: 10 } }, rule: 'Restores 15 Mana per round for 10 rounds. In combat the app adds it at each Clean Up.', tier: 'Platinum', pg: 'Atlas p.24' });
  P({ id: 'p-bandage', n: 'Bandages', use: { cure: ['Blood Trail'], action: true }, rule: 'Spend an Action to remove Blood Trail. A Bronze box holds 1d6.', tier: 'Bronze', pg: 'Atlas p.23', skills: ['First Aid'], askQty: true, qtyDice: '1d6' });
  P({ id: 'p-antidote', n: 'Poison Antidote', use: { cure: ['Poisoned'] }, rule: 'Ends Poisoned. A Silver box holds 2.', tier: 'Silver', pg: 'Atlas p.23, RfS p.45', skills: ['First Aid'], qty: 2 });
  P({ id: 'p-skill1', n: 'Potion of +1 Skill Rank', use: { skillRank: 1 }, rule: 'Permanently raises one Skill by 1 Rank.', tier: 'Silver', pg: 'Atlas p.23', hot: false });
  P({ id: 'p-iron-skin', n: 'Iron Skin Potion', use: { timed: { doubleDR: true, minutes: 30 } }, rule: 'Doubles your DR for 30 minutes.', pg: 'RfS p.43', hot: true });
  P({ id: 'p-skill2', n: 'Potion of +2 Skill Rank', use: { skillRank: 2 }, rule: 'Permanently raises one Skill by 2 Ranks.', tier: 'Gold', pg: 'Atlas p.24', hot: false });
  P({ id: 'p-skill3', n: 'Potion of +3 Skill Rank', use: { skillRank: 3 }, rule: 'Permanently raises one Skill by 3 Ranks.', tier: 'Platinum', pg: 'Atlas p.24', hot: false });
  P({ id: 'p-skill5', n: 'Potion of +5 Skill Rank', use: { skillRank: 5 }, rule: 'Permanently raises one Skill by 5 Ranks.', tier: 'Legendary', pg: 'Atlas p.25', hot: false });
  P({ id: 'p-maxskill', n: 'Max-Out Skill Potion', use: { maxSkill: true }, rule: 'Permanently raises one Skill to the Rank cap: 15 on Floors 1–5.', tier: 'Celestial', pg: 'Atlas p.25, C&C p.42', hot: false });
  P({ id: 'p-biscuits', n: 'Crawler Biscuits', qty: 100, hot: false, use: { food: true }, rule: 'Food. Each 30-hour day you go without eating, you make a Survival check; a Fail costs 3 HB slots and a stack of Fatigued that lasts until you eat. A Silver box holds 100.', tier: 'Silver', pg: 'Atlas p.23, RfS p.28' });
  P({ id: 'p-torches', n: 'Torches', qty: 10, hot: false, use: { light: true }, rule: 'Bright light for 20 ft and dim light for 20 ft more. Each burns out in about an hour.', tier: 'Bronze', pg: 'Atlas p.23' });
  P({ id: 'p-rope', n: 'Rope (50 ft)', qty: 1, stack: false, hot: false, use: { rope: true }, rule: 'Fifty feet of rope. Climbing without ropes can earn Disadvantage (C&C p.28).', tier: 'Bronze', pg: 'Atlas p.23' });
  P({ id: 'p-junk', n: 'Misc. Junk', qty: 1, hot: false, junk: true, rule: 'Spend 1 to find an innocuous household item, or use it for crafting. Tracked in the Misc. Junk counter.', pg: 'RfS p.48', skills: ['Fabricate', 'Engineering', 'Salvage', 'Dumpster Diving'] });

  // ---------- Pet supplies (Atlas p.21, Pet Boxes; C&C p.5; RfS p.49) ----------
  add({ id: 'pet-potion', n: 'Heal Pet Potion', cat: 'pet', qty: 1, stack: true, hot: true, use: { petHeal: 5 }, rule: 'Heals 5 HB slots on a pet.', tier: 'Silver', pg: 'Atlas p.23' });
  add({ id: 'pet-biscuits', n: 'Pet Biscuits', cat: 'pet', qty: 1, stack: true, hot: false, use: { petFood: true }, rule: 'Pet food from a Pet Box.', pg: 'Atlas p.21' });
  add({ id: 'pet-enhanced', n: 'Enhanced Pet Biscuit', cat: 'pet', qty: 1, stack: true, hot: false, use: { petEnhance: true }, rule: 'Lets an animal speak and act as a crawler shortly after eating it. Pets that never eat one need a pet carrier to survive.', pg: 'C&C p.5, RfS p.49' });
  add({ id: 'pet-scroll', n: 'Scroll of Heal Critter', cat: 'pet', qty: 1, stack: true, hot: true, scroll: { spell: 'Heal Critter' }, rule: 'A Pet Box scroll that heals a pet once. Your GM says how much.', pg: 'Atlas p.21' });

  // ---------- Rings, spellbooks & scrolls (Atlas pp.23–25, RfS p.49) ----------
  add({ id: 'p-scroll', n: 'Spell Scroll', cat: 'magic', qty: 1, stack: false, hot: true, scroll: {}, rule: 'Casts its Spell once at a set Rank with no Mana, then turns to dust. You choose which Spell and Rank your GM gave you.', tier: 'Bronze', pg: 'RfS p.49' });
  add({ id: 'p-scroll-rare', n: 'Rare Spell Scroll', cat: 'magic', qty: 1, stack: false, hot: true, scroll: { rare: true }, rule: 'A rare Spell, cast once at a set Rank with no Mana.', tier: 'Legendary', pg: 'Atlas p.25, RfS p.49' });
  add({ id: 'm-tome', n: 'Magic Tome', cat: 'magic', qty: 1, stack: false, learnSpell: true, rule: 'Learn a new, weak Spell.', tier: 'Bronze', pg: 'Atlas p.23' });
  add({ id: 'm-spellbook', n: 'Spellbook', cat: 'magic', qty: 1, stack: false, learnSpell: true, rule: 'Reading it teaches one Spell at a set Rank, then it disappears. Random Rank on the Tutorial Floors: 1d6−1, minimum 1.', tier: 'Silver', pg: 'RfS p.49, Atlas p.23' });
  add({ id: 'm-spellbook-rare', n: 'Rare Spellbook', cat: 'magic', qty: 1, stack: false, learnSpell: true, rule: 'Teaches one rare Spell at a set Rank, then disappears.', tier: 'Legendary', pg: 'Atlas p.25, RfS p.49' });
  add({ id: 'm-paper', n: 'Magic Paper', cat: 'magic', qty: 1, stack: true, hot: false, paper: true, rule: 'For writing scrolls. Crawlers start writing their own scrolls on the Fourth Floor, once they have a personal space.', tier: 'Silver', pg: 'Atlas p.23, RfS p.49' });
  add({ id: 's-upgrade', n: 'Scroll of Upgrade', cat: 'magic', qty: 1, stack: true, hot: false, upgradeScroll: true, rule: 'Upgrades a crawler’s signature weapon. Your GM says what the upgrade does.', tier: 'Gold', pg: 'Atlas p.24' });
  add({ id: 'g-ring-silver', n: 'Silver Ring', cat: 'magic', slot: 'acc', statRing: 2, tier: 'Silver', rule: '+2 to a Stat (Accessory slot).', pg: 'Atlas p.23' });
  add({ id: 'g-ring-gold', n: 'Golden Ring', cat: 'magic', slot: 'acc', statRing: 3, tier: 'Gold', rule: '+3 to a Stat (Accessory slot).', pg: 'Atlas p.24' });
  add({ id: 'g-stat4', n: 'Interesting item', cat: 'magic', slot: 'acc', pickSlot: true, anySlot: true, statRing: 4, tier: 'Platinum', rule: 'An interesting item granting +4 to a Stat. Choose the Stat and the Gear Slot it fits.', pg: 'Atlas p.24' });
  add({ id: 'g-stat10', n: 'Interesting item (+10%)', cat: 'magic', slot: 'acc', pickSlot: true, anySlot: true, statPct: 10, tier: 'Legendary', rule: 'An interesting item granting +10% to a Stat. The bonus is worked out once, when you get it, rounded down.', pg: 'Atlas pp.25, 27' });
  add({ id: 'g-rewrite', n: 'Stat-rewriting item', cat: 'magic', qty: 1, stack: false, rewriteStat: true, tier: 'Celestial', rule: 'Rewrites one of your Stats. Your GM sets the new value.', pg: 'Atlas p.25' });

  // ---------- Armor (Atlas p.23) ----------
  add({ id: 'g-armor', n: 'Armor piece (+1 DR)', cat: 'armor', slot: 'torso', pickSlot: true, b: { dr: 1 }, tier: 'Bronze',
    rule: 'A random piece of armor with +1 Damage Resistance. Choose the Gear Slot it fits.', pg: 'Atlas p.23' });

  // ---------- Maps, tickets & furniture (Atlas pp.21–24) ----------
  add({ id: 'l-map-nb', n: 'Neighborhood Map', cat: 'loot', qty: 1, stack: false, hot: false, map: 1, rule: 'From a Neighborhood Boss. Adds the Neighborhood and its Mobs to your minimap. Grinding 5+ hours earns 1 bonus hour.', pg: 'Atlas p.22, C&C p.44' });
  add({ id: 'l-map-bfg', n: 'Borough Field Guide', cat: 'loot', qty: 1, stack: false, hot: false, map: 2, rule: 'From a Borough Boss. Outlines the borough’s quadrants and their Mob Levels. Grinding 5+ hours earns 2 bonus hours.', pg: 'Atlas p.22, C&C p.44' });
  add({ id: 'l-map-boss', n: 'Boss map', cat: 'loot', qty: 1, stack: false, hot: false, map: 0, rule: 'Every Boss drops a map. Its quality depends on the Boss; your GM says what it shows.', pg: 'Atlas p.22' });
  add({ id: 'l-scratcher', n: 'Scratcher ticket', cat: 'loot', qty: 1, stack: true, hot: false, gamble: 'Scratch it', rule: 'Each ticket has its own properties. Scratch it and your GM tells you what you won.', tier: 'Platinum', pg: 'Atlas pp.21, 24' });
  add({ id: 'l-chip', n: 'Gambling chip', cat: 'loot', qty: 1, stack: true, hot: false, gamble: 'Cash it in', rule: 'A Lucky Bastard prize with its own properties. Your GM tells you what it does.', pg: 'Atlas p.21' });
  add({ id: 'f-table', n: 'Crafting Table', cat: 'loot', qty: 1, stack: false, hot: false, furniture: true, variants: ['Crafting Table', 'Sapper’s Table', 'Engineer’s Table', 'Alchemy Table', 'Metal Working Table'],
    rule: 'Furniture for a personal space. Personal spaces open on the Fourth Floor; until then it rides in your Inventory, or you sell it.', tier: 'Gold', pg: 'Atlas pp.23–24' });
  add({ id: 'f-table-coupon', n: 'Crafting Table Upgrade Coupon', cat: 'loot', qty: 1, stack: true, hot: false, furniture: true, rule: 'Upgrades a crafting table in your personal space (Fourth Floor on).', tier: 'Platinum', pg: 'Atlas p.24' });
  add({ id: 'f-space-coupon', n: 'Personal Space Coupon', cat: 'loot', qty: 1, stack: true, hot: false, furniture: true, rule: 'Trade it to a Bopca to add room types to your personal space (Fourth Floor on).', tier: 'Platinum', pg: 'Atlas pp.23–24' });

  // ---------- Sample magic gear (Atlas pp.24–26), effects paraphrased ----------
  const G = (o) => add(Object.assign({ cat: 'gear' }, o));
  // Gold
  G({ id: 'mg-codpiece', n: 'Enchanted Codpiece of the Overcompensating Kobold', slot: 'acc', b: { cha: 4 }, tier: 'Gold', pg: 'Atlas p.24', rule: '+4 Charisma. Immune to seduction attempts.' });
  G({ id: 'mg-exit-cloak', n: 'Enchanted Exit Strategy Cloak', slot: 'acc', sk: [{ n: 'Running', v: 5 }], fx: { moveNearCollapse: 10 }, tier: 'Gold', pg: 'Atlas p.24', rule: '+5 Running Ranks. With fewer than 30 hours left before the floor collapses, your Move is +10.' });
  G({ id: 'mg-ash-mantle', n: 'Enchanted Mantle of the Ash Cult', slot: 'acc', fx: { critX4: true }, tier: 'Gold', pg: 'Atlas p.24', rule: 'Your Critical Hits deal ×4 damage. A Mob killed that way turns to ash and can’t be looted.' });
  // Silver
  G({ id: 'mg-intruder', n: 'The Intruder', slot: 'hands', tier: 'Silver', pg: 'Atlas p.24', rule: 'A baton. Once per turn while holding it, you can enter occupied spaces in combat; whoever is there, friend or foe, is shoved 5 ft in a direction you choose.' });
  G({ id: 'mg-hat-couture', n: 'Hat Couture', slot: 'head', b: { dr: 1, cha: 2 }, tier: 'Silver', pg: 'Atlas p.24', rule: '+1 DR (head) and +2 Charisma.' });
  G({ id: 'mg-handwraps', n: 'The Helping Handwraps', slot: 'hands', b: { dr: 1 }, fx: { intervene: 8 }, tier: 'Silver', pg: 'Atlas p.24', rule: '+1 DR (hands). Your Intervene Action rolls 1d8 instead of 1d6.' });
  // Platinum
  G({ id: 'mg-goggles', n: 'Enchanted Goggles of the Crimson Spiderlord', slot: 'acc', b: { int: 3 }, sk: [{ n: 'Climbing', v: 2 }], tier: 'Platinum', pg: 'Atlas p.24', rule: '+3 Intelligence and +2 Climbing Ranks. You see in every direction, but all terrain counts as difficult and you have Disadvantage reading or picking out fine details.' });
  G({ id: 'mg-wire-boots', n: 'Enchanted Boots of the Wire Stalkers', slot: 'feet', b: { dex: 4 }, sk: [{ n: 'Jumping', v: 3 }], tier: 'Platinum', pg: 'Atlas p.25', rule: '+4 Dexterity and +3 Jumping Ranks. You can Move along rope, wire, clotheslines, and the like.' });
  G({ id: 'mg-rift-cloak', n: 'Enchanted Cloak of the Rift Leeches', slot: 'acc', imm: ['Poison'], fx: { drain: true }, tier: 'Platinum', pg: 'Atlas p.25', rule: 'Immune to poison. As an Action while touching a foe skin to skin, they lose 1 HB slot and you heal 1.' });
  // Legendary
  G({ id: 'mg-blood-belt', n: 'Enchanted Belt of the Blood Farmers', slot: 'acc', statPct: { con: 10 }, fx: { killHeal: true }, tier: 'Legendary', pg: 'Atlas p.25', rule: '+10% Constitution. When you kill a higher-level Mob, a party member you choose heals 1d2 + 1d4 HB slots.' });
  G({ id: 'mg-speck', n: 'Enchanted Speck of Many Things', slot: 'acc', sk: [{ n: 'Perception', v: 6 }], fx: { speck: true }, tier: 'Legendary', pg: 'Atlas p.25', rule: '+6 Perception Ranks. Once per scene, make a mundane speck no bigger than a sugar cube (up to 3 ounces) appear anywhere you can see. You can’t control it after that.' });
  G({ id: 'mg-nametag', n: 'Nametag of the All-Business Bugaboo', slot: 'acc', statPct: { str: 10 }, sk: [{ n: 'Regeneration', v: 4 }, { n: 'Ambush', v: 5 }], res: ['Area'], tier: 'Legendary', pg: 'Atlas p.25', rule: '+10% Strength, +4 Regeneration Ranks, +5 Ambush Ranks, and Resistance to Area damage (Bursts, Blasts, and so on).' });
  // Celestial
  G({ id: 'mg-halo', n: 'Halo of Temporary Permission', slot: 'head', fx: { maxSkill: 15 }, tier: 'Celestial', pg: 'Atlas p.25', rule: 'Choose a Skill: it’s maxed out at Rank 15. From the Third Floor, Stat points from Levels count double when spent on Charisma. The first rule you break per floor as a deity’s Acolyte (or higher) can’t get you smitten.' });
  G({ id: 'mg-ledger', n: 'The Ledger of Minor Sins', slot: 'acc', tier: 'Celestial', pg: 'Atlas p.25', rule: 'Immune to non-Spell damage from crawlers outside your party. Each day, name a crawler: what they do that day writes itself into your ledger about a minute later.' });
  G({ id: 'mg-mask', n: 'Mask of the Unanswered Prayer', slot: 'acc', b: { dr: 3 }, tier: 'Celestial', pg: 'Atlas p.26', rule: '+3 DR (head). Resistant to damage from other deities. After spending AI Favor near your deity, or after a 2-hour prayer during a short rest, cast a non-combat Spell for no Mana.' });

  const BY_ID = {};
  L.forEach((it) => { BY_ID[it.id] = it; });

  // ---------- Loot box tiers (Atlas pp.20, 23–27) ----------
  // gold: what's "almost always" in the box. rolls: Enchanted-gear rolls (Atlas p.26). x: X-value guidelines (Atlas p.27).
  const TIERS = [
    { k: 'Bronze', gold: { dice: '1d10', mult: 1 }, rolls: 0, x: null,
      items: ['p-heal', 'p-mana', 'g-armor', 'p-scroll', 'm-tome', 'p-bandage', 'p-rope', 'p-torches', 'x-dynamite'], blurb: 'Mostly weak magic and mundane adventuring gear.' },
    { k: 'Silver', gold: { dice: '1d10', mult: 100 }, rolls: 1, x: { skill: 1, stat: 2 },
      items: ['g-ring-silver', 'p-skill1', 'p-scroll', 'm-spellbook', 'm-paper', 'p-antidote', 'p-biscuits', 'p-heal-good', 'pet-potion', 'x-goblin'], gear: ['mg-intruder', 'mg-hat-couture', 'mg-handwraps'], blurb: 'Magic items start showing up, plus stronger consumables.' },
    { k: 'Gold', gold: { dice: '1d6', mult: 1000 }, rolls: 2, x: { skill: 2, stat: 4, skillRange: '1–3', statRange: '3–5' },
      items: ['g-ring-gold', 'p-skill2', 'm-spellbook', 'p-scroll', 'm-paper', 'f-table', 'p-heal-gold', 's-upgrade'], gear: ['mg-codpiece', 'mg-exit-cloak', 'mg-ash-mantle'], blurb: 'Where the loot starts getting good.' },
    { k: 'Platinum', gold: { dice: '2d6', mult: 1000 }, rolls: 3, x: { skill: 3, statPct: 5, skillRange: '2–4' },
      items: ['g-stat4', 'p-skill3', 'p-heal-supreme', 'l-scratcher', 'f-table', 'f-table-coupon', 'f-space-coupon', 'p-mana-refill', 'm-spellbook', 'p-scroll', 's-upgrade'], gear: ['mg-goggles', 'mg-wire-boots', 'mg-rift-cloak'], blurb: 'Big upgrades, permanent Spells, and things other crawlers will kill you for.' },
    { k: 'Legendary', gold: { dice: '1d10', mult: 10000 }, rolls: 4, x: { skill: 5, statPct: 10 },
      items: ['g-stat10', 'p-skill5', 'm-spellbook-rare', 'p-scroll-rare', 'f-table', 'f-table-coupon', 'p-heal-severe'], gear: ['mg-blood-belt', 'mg-speck', 'mg-nametag'], blurb: 'Rewards so good they’re talked about in whispers.' },
    { k: 'Celestial', gold: null, rolls: 5, x: { skill: 6, statPct: 20 },
      items: ['p-maxskill', 'g-rewrite'], gear: ['mg-halo', 'mg-ledger', 'mg-mask'], blurb: 'Divine items, overpowered gear, life-altering effects. No gold.' },
  ];
  // ---------- Loot box types (Atlas pp.20–21, Core pp.21–22; Weapon Box C&C p.13, Core p.109; Savage Core p.88;
  // Fan Core p.280; Benefactor Atlas p.16, Core pp.281, 284–285) ----------
  // d: one line. earn: how a crawler gets one. inside: what the books say is in it. ideas: House suggestions for filling one
  // (not from the books). tiers: how the tier is picked, when the books say. ref: pages.
  const BOX_TYPES = [
    { k: 'Adventurer', d: 'The dungeon’s catch-all box of everyday adventuring loot.',
      earn: 'The default reward for ordinary achievements. The Tutorial Floors hand these out by the fistful to get crawlers equipped.',
      inside: 'Low-level basics: cheap armor, rope, simple healing potions, a so-so weapon, crawler biscuits. On deeper Floors the same box carries better stuff.',
      tiers: 'Usually Bronze or Silver; a big achievement can bump it up.',
      ideas: 'When you’re not sure which type fits an achievement, it’s an Adventurer Box.',
      ref: 'Atlas p.20, Core p.21', suggest: ['g-armor', 'p-rope', 'p-heal', 'p-biscuits'], weapons: true },
    { k: 'Assassin’s', d: 'For killing NPCs smoothly and with style.',
      earn: 'Murdering NPCs with finesse: clean, quiet, well-planned kills rather than brawls. (Killing crawlers earns Savage Boxes instead.)',
      inside: 'Items and abilities that make the crawler a better assassin.',
      ideas: 'Poisons, a blade that’s easy to hide, a disguise, a Potion of +1 Rank in a stealth or ambush Skill, a scroll that silences a room.',
      ref: 'Atlas p.21, Core p.21' },
    { k: 'Asshole', d: 'For doing asshole things. Prizes an asshole deserves.',
      earn: 'Being a jerk the audience loves to watch: betraying an ally, humiliating an NPC, petty cruelty, cheating your way out of trouble. The worse you can sleep at night, the more you get.',
      inside: 'The kinds of prizes an asshole deserves. The Core hands out Silver, Platinum and Legendary Asshole’s Boxes as rewards in its Neighborhoods and Quests.',
      ideas: 'Gag items with real teeth, gear with a nasty catch, something that makes other crawlers hate you, a tool for petty revenge.',
      ref: 'Atlas p.21, Core pp.22, 329, 396' },
    { k: 'Boss', d: 'For killing a Boss. The tier follows the Boss.',
      earn: 'Killing a Boss. That’s it.',
      inside: 'Better loot than other boxes of the same tier, because they’re much harder to earn, plus the Boss’s map (Neighborhood Map, Borough Field Guide, and so on).',
      tiers: 'Neighborhood Boss → Bronze, Borough → Silver, City → Gold, Province → Platinum, Country → Legendary, Floor → Celestial.',
      ref: 'Atlas pp.21–22, Core p.22', boss: true },
    { k: 'Crafter’s', d: 'For building cool stuff. Crafting tools and supplies.',
      earn: 'Building something: a contraption, a trap, an invention, a crafted item that works (and survives long enough to be noticed).',
      inside: 'Crafting tools and supplies to build even more.',
      ideas: 'Misc. Junk, a crafting table or a Table Coupon on deeper Floors, rare components, a Potion of +1 Rank in a crafting Skill.',
      ref: 'Core p.22', suggest: ['p-junk'] },
    { k: 'Goblin', d: 'For using explosives impressively. More explosives.',
      earn: 'Using explosives in an impressive way: a perfect demolition, a chain reaction, blowing up a Boss.',
      inside: 'More explosives. Keep blowing things up and the dungeon keeps sending the tools to do it.',
      ref: 'Atlas p.21, Core p.22', suggest: ['x-dynamite', 'x-goblin', 'x-incendiary', 'x-smoke'] },
    { k: 'Looter', d: 'For Inventory and looting feats.',
      earn: 'Looting and Inventory feats: stripping a room bare, grabbing everything not nailed down, hoarding, shopping sprees.',
      inside: 'Cool stuff that rewards grabbing. The more you take, the better it gets.',
      ideas: 'Gold, sellable valuables, storage or carrying gear, a rarer item from the tier list.',
      ref: 'Atlas p.21, Core p.22' },
    { k: 'Lucky Bastard', d: 'For pulling off the impossible by pure luck.',
      earn: 'Pulling off the seemingly impossible with little or nothing you actually did: a wild Natural 20, an enemy falling into its own trap, a ceiling coming down on the Boss.',
      inside: 'Most often gambling chips and scratch-off tickets, each with its own properties.',
      ref: 'Atlas p.21, Core p.22', suggest: ['l-chip', 'l-scratcher'] },
    { k: 'Lucky Bitch', d: 'Like Lucky Bastard, but for leaning on forces outside your control while you’re being punished.',
      earn: 'Relying on game mechanics, the AI, or anything else completely out of your control while the dungeon is actively punishing you, and having it work.',
      inside: 'The same kind of prizes as a Lucky Bastard Box: gambling chips and scratch-off tickets.',
      ref: 'Atlas p.21, Core p.22', suggest: ['l-chip', 'l-scratcher'] },
    { k: 'Mechanic’s', d: 'For building or modding your own ride.',
      earn: 'Making or modifying a vehicle or mount gear: fixing a wreck, bolting armor on a cart, building a chopper.',
      inside: 'Crafting tools and parts to improve the ride.',
      ideas: 'Misc. Junk, engine parts, armor plating, fuel, a Potion of +1 Rank in a driving or repair Skill.',
      ref: 'Atlas p.21, Core p.22', suggest: ['p-junk'] },
    { k: 'Pet', d: 'For pet achievements. Pet treats and pet magic.',
      earn: 'Pet-themed achievements: the pet saves the day, levels up, or does something the audience loves.',
      inside: 'Pet-themed prizes: pet biscuits, scrolls of Heal Critter, and more.',
      ref: 'Atlas p.21, Core p.22', suggest: ['pet-biscuits', 'pet-potion', 'pet-scroll', 'pet-enhanced'] },
    { k: 'Quest', d: 'For completing a Quest. Better the harder the Quest.',
      earn: 'Completing a Quest (official Quests start on the Third Floor).',
      inside: 'Rewards suited to the Quest. The books’ own Quests print their box, for example Most Fowl Murder’s Platinum Quest Box.',
      tiers: 'Set by how hard the Quest was and how well it was done. Group Quests pay more than Individual ones.',
      ref: 'Atlas p.21, Core pp.20–22' },
    { k: 'Savage', d: 'For killing another crawler. Tools for killing more.',
      earn: 'Killing another crawler for the first time. Also for permanently maiming a fellow crawler, and that one can happen again and again.',
      inside: 'Nasty tools for finding and killing more crawlers: often one or more Player vs. Player Coupons naming the crawler’s own party members, each promising a high-tier reward for that kill, and usually one magic item.',
      tiers: 'First kill: Silver. Gold if the victim was in the top ten.',
      ideas: 'Killing a crawler also pays Levels (Core pp.169–170). Use the coupons to stir up distrust in the party.',
      ref: 'Atlas p.21, Core pp.22, 88' },
    { k: 'Survivor’s', d: 'For barely making it through a battle.',
      earn: 'Squeaking through a fight at the last second: one Health slot left, a last-round win, a dramatic escape.',
      inside: 'Supplies to make the next fight easier, often semi-random Health-related loot.',
      ref: 'Atlas p.21, Core p.22', suggest: ['p-heal', 'p-heal-good', 'p-bandage', 'p-antidote'] },
    { k: 'Weapon', d: 'For walking into the dungeon unarmed: the weapon you should have brought.',
      earn: 'Starting with no weapon and taking Unarmed Combat. The achievement for it comes with a Bronze Weapon Box.',
      inside: 'The weapon you should have brought in, with a lousy drawback you don’t get to refuse.',
      ideas: 'You use it untrained (Disadvantage, no Ranks) until you have its Skill (RfS p.12).',
      ref: 'C&C p.13, Core p.109', weaponBox: true },
    { k: 'Benefactor', d: 'From a Sponsor, starting on the Fourth Floor.',
      earn: 'Sent by a Sponsor. Sponsors bid on popular crawlers at the start of the Fourth, Fifth and Sixth Floors (up to three Sponsors, one new one per Floor). Playing to the Sponsors can earn one Benefactor Box per Floor. A Sponsor can also send an Emergency Benefactor Box in a crisis, but those cost a fortune.',
      inside: 'An item the Sponsor chose, often rare. Cheap Sponsors send Bronze boxes or product samples of their own gadgets, and they don’t like it when you trash their products.',
      tiers: 'Bronze to Celestial. The more the Sponsor paid for the contract, the better the box; crawlers outside the top ten might only see Bronze.',
      ref: 'Atlas p.16, Core pp.281, 284–285' },
    { k: 'Fan', d: 'From the audience: popular crawlers get one, and viewers vote on what’s inside.',
      earn: 'Popularity: often the first crawler to hit a milestone (25, 50, 100 and so on), or a jump of about 10+ Popularity in one day. Top crawlers tend to get about one per Floor.',
      inside: 'Decided by an audience vote over 30 hours. If the interviewer Helene has it in for a crawler, the fans vote in garish, gaudy junk.',
      tiers: 'The usual tiers, but Platinum, Legendary and Celestial Fan Boxes are very rare.',
      ref: 'Core pp.280, 303' },
    { k: 'Other', d: 'Any other named box your GM awards: Shoe Box, Apparel Box, Ring Box, and so on.',
      earn: 'Specific achievements, Quests and places. The books hand out many named boxes, such as the Silver Earth Box for taking an Earth Class, Apparel, Medicine, Spicy, Rainy Day, Survivalist and Junkie Boxes.',
      inside: 'Whatever the name says: an Apparel Box holds clothes, a Ring Box a ring, a Medicine Box medicine.',
      ref: 'Core pp.21, 142, 325', custom: true },
  ];
  const BOSS_TIERS = [
    { boss: 'Neighborhood', tier: 'Bronze', map: 'l-map-nb' }, { boss: 'Borough', tier: 'Silver', map: 'l-map-bfg' },
    { boss: 'City', tier: 'Gold', map: 'l-map-boss' }, { boss: 'Province', tier: 'Platinum', map: 'l-map-boss' },
    { boss: 'Country', tier: 'Legendary', map: 'l-map-boss' }, { boss: 'Floor', tier: 'Celestial', map: 'l-map-boss' },
  ];

  // ---------- Randomized magic items (Atlas pp.26–27, Tables 2–6) ----------
  const ENCHANT = {
    type: [
      { k: 'item', label: 'Enchanted mundane item or weapon', rolls: [1, 2] },
      { k: 'clothing', label: 'Enchanted clothing', rolls: [3, 4] },
      { k: 'accessory', label: 'Enchanted accessory', rolls: [5, 6] },
    ],
    // Table 3 / 4 / 5 by d6
    item: ['stat', 'skill', 'buff', 'passive', 'spell', 'unique'],
    clothing: ['stat', 'skill', 'buff', 'resist', 'dr', 'unique'],
    accessory: ['stat', 'skill', 'buff', 'extbuff', 'spell', 'unique'],
    short: { stat: '+X Stat', skill: '+X Skill', buff: 'A Buff', passive: 'Passive Skill', spell: 'Inherent Spell', resist: 'Resistance', dr: '+1 DR', extbuff: 'Recovery or Restore', unique: 'Something Unique' },
    labels: {
      stat: '+X Stat bonus', skill: '+X Skill bonus', buff: 'A Buff (not a Skill or Stat bonus)', passive: 'A Passive Skill at Rank = Floor',
      spell: 'Inherent Spell (no Mana, with a cooldown)', resist: 'Resistance to Acid, Electric, Fire, Ice, or Poison', dr: '+1 Damage Resistance',
      extbuff: 'External Buff: Recovery (full Health) or Restore (full Mana), once per Floor', unique: 'Something Unique (stop rolling)',
    },
    unique: ['GM’s choice', 'Interacts with a god', 'The thing is intelligent', 'Summons minions to fight for you', 'Mimics something from the encounter where the box was earned', 'Player’s choice (with GM approval)'],
    resistTypes: ['Acid', 'Electric', 'Fire', 'Ice', 'Poison'],
  };

  // C&C p.18: the four sample starting-equipment sets (paraphrased). Everything else is agreed with your GM.
  const KITS = [
    { n: 'Athlete', clothes: 'Jogging clothes', weapon: 'Barbell', skill: 'Club', item: 'Headphones and a music player', weird: 'A 3-pack of condoms' },
    { n: 'Gaming Geek', clothes: 'T-shirt, hoodie, and jeans', weapon: 'Boffer sword', skill: 'Longsword', note: 'Longsword with d4 base damage dice', item: 'A game book or novel', weird: 'Twelve googly eyes and one Lego minifig' },
    { n: 'Militant', clothes: 'Military fatigues', weapon: 'Handgun', skill: 'Handgun', item: 'Two snack bars', weird: 'A morale patch with a military motto' },
    { n: 'Outdoorsy', clothes: 'Weather-appropriate clothes and an orange safety jacket', weapon: 'Bow and arrows', skill: 'Bow', item: 'A lighter', weird: 'A duck call on a leather cord' },
  ];

  // ---------- Box contents, generated from the tier (Atlas pp.20–27) ----------
  // How many things a box of each tier holds. Adventurer and Survivor boxes start from their usual items.
  const BOX_COUNT = { Bronze: 2, Silver: 3, Gold: 3, Platinum: 3, Legendary: 3, Celestial: 2 };
  // Roll NdS with rng (1..S each die)
  const roll = (n, s, rng) => { let t = 0; for (let i = 0; i < n; i++) t += 1 + Math.floor(rng() * s); return t; };
  /* Build a box's contents: gold ("almost always" in the tier), then items picked at random from the
   * tier's list and the box type's usual items. Gear is added on Silver and up half the time.
   * Enchanted-gear rolls and Weapon Box picks are left to the GM (add them as custom items).
   * Returns { tier, type, gold, items: [{ eq, n, qty, notes }] }. */
  function rollBox(tierK, typeK, rng) {
    rng = rng || Math.random;
    const t = TIERS.find((x) => x.k === tierK) || TIERS[0];
    const bt = BOX_TYPES.find((x) => x.k === typeK) || {};
    const gold = t.gold ? roll(1, parseInt(t.gold.dice.split('d')[1], 10) || 1, rng) * t.gold.mult : 0;
    const pool = [...new Set([...(bt.suggest || []), ...t.items])].filter((id) => BY_ID[id]);
    const want = bt.weaponBox ? 0 : BOX_COUNT[t.k] || 2;
    const picks = [];
    while (picks.length < want && pool.length) picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    if (!bt.weaponBox && t.gear && t.gear.length && t.k !== 'Bronze' && rng() < 0.5) picks.push(t.gear[Math.floor(rng() * t.gear.length)]);
    const items = picks.map((id) => {
      const it = BY_ID[id];
      const qty = it.qtyDice ? roll(...it.qtyDice.split('d').map(Number), rng) : it.qty || 1;
      return { eq: it.id, n: it.n, qty, notes: it.rule || '' };
    });
    return { tier: t.k, type: bt.k || typeK, gold, items };
  }

  // Items that suit a crawler: anything tied to a skill they have, plus all ammo for their ranged skills
  function forCrawler(ch) {
    const have = new Set((ch.skills || []).map((s) => s.n));
    return L.filter((it) => (it.skills || []).some((s) => have.has(s)));
  }

  root.Equipment = {
    CATS, LIST: L, KITS, TIERS, BOX_TYPES, BOSS_TIERS, ENCHANT, WEAPON_SKILLS,
    byId: (id) => BY_ID[id] || null, byName: (n) => L.find((x) => String(x.n).toLowerCase() === String(n || '').trim().toLowerCase()) || null, forCrawler, plainWeapon, rollBox,
    forSkill: (n) => L.filter((it) => (it.skills || []).includes(n)),
    tier: (k) => TIERS.find((t) => t.k === k) || null,
    boxType: (k) => BOX_TYPES.find((t) => t.k === k) || null,
  };
  if (typeof module !== 'undefined') module.exports = root.Equipment;
})(typeof window !== 'undefined' ? window : globalThis);
