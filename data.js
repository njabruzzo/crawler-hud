/* Crawler HUD — rules catalog for the Dungeon Crawler Carl RPG (Tutorial Floors).
 * Mechanical summaries only, written in our own words, with page references.
 *   C&C = Crawlers & Customization, RfS = Rules for Survival.
 * GMs: "patch the rules" here. Every value the app computes from this file
 * can also be overridden by hand on a crawler's sheet.
 */
(function (root) {
  'use strict';

  const STATS = [
    { k: 'str', name: 'Strength', abbr: 'Str' },
    { k: 'int', name: 'Intelligence', abbr: 'Int' },
    { k: 'con', name: 'Constitution', abbr: 'Con' },
    { k: 'dex', name: 'Dexterity', abbr: 'Dex' },
    { k: 'cha', name: 'Charisma', abbr: 'Cha' },
  ];

  // C&C Table 9 / RfS p.10 — [minimum score, mod]
  const STAT_MODS = [[300, 10], [200, 9], [150, 8], [100, 7], [50, 6], [20, 5], [10, 4], [6, 3], [3, 2], [1, 1]];

  // C&C Table 14 — rank damage die. 'flat' means +1 instead of a die.
  const RANK_DICE = [[10, 10], [8, 8], [6, 6], [4, 4], [2, 2], [1, 'flat']];

  const RANK_CAP = 15; // Floors 1–5 (C&C p.42); a class can allow Rank 20 for named Skills (Core p.129)

  // ---------- Skills (C&C pp.20–41) ----------
  // kind: attack | effect | utility | passive | spell
  // atk: { hit: to-hit stat, dice: base dice, dmg: damage stat (null = none),
  //        type, range, r5: extra base dice gained at Rank 5, twoHands, aif, cd, lim }
  const A = (hit, dice, dmg, type, range, r5, extra) => Object.assign({ hit, dice, dmg, type, range, r5 }, extra || {});

  const SKILLS = [
    // Animal crawler & pet strikes
    { n: 'Back Claw', kind: 'attack', group: 'Natural', animalOnly: true, stat: 'str', check: 'Evade', pg: 22,
      atk: A('str', '1d6', 'str', 'Slashing', 'Melee', 1), r5: '+1d6 base damage.' },
    { n: 'Bite', kind: 'attack', group: 'Natural', animalOnly: true, stat: 'str', check: 'Evade', pg: 22,
      atk: A('str', '1d8', 'str', 'Piercing', 'Melee', 1, { lim: 'Target needs an appendage you can clamp onto.' }), r5: '+1d8 base damage.' },
    { n: 'Slice Attack', kind: 'attack', group: 'Natural', animalOnly: true, stat: 'dex', check: 'Evade', pg: 23,
      atk: A('dex', '1d4', 'str', 'Slashing', 'Melee', 1, { aif: 1 }), r5: '+1d4 base damage.' },
    // Bashing
    { n: 'Club', kind: 'attack', group: 'Bashing', stat: 'str', check: 'Evade', pg: 23,
      atk: A('str', '1d6', 'str', 'Bludgeoning', 'Melee', 1), r5: '+1d6 base damage.' },
    { n: 'Improvised Weapons', kind: 'attack', group: 'Bashing', stat: 'str', check: 'Evade', pg: 23,
      atk: A('str', '1d4', 'str', 'Bludgeoning', 'Melee', 1, { aif: 1, lim: 'Object weighs at least 1 lb and no more than your Str Mod in lb.' }),
      r5: '+1d4 base damage; you can throw the item up to Rank × 5 ft.' },
    { n: 'Warhammer', kind: 'attack', group: 'Bashing', stat: 'str', check: 'Evade', pg: 23,
      atk: A('str', '1d10', 'str', 'Bludgeoning', 'Melee', 1, { twoHands: true }), r5: '+1d10 base damage.' },
    // Edged
    { n: 'Axe', kind: 'attack', group: 'Edged', stat: 'str', check: 'Evade', pg: 23,
      atk: A('str', '1d6', 'str', 'Slashing', 'Melee', 1), r5: '+1d6 base damage.' },
    { n: 'Dagger', kind: 'attack', group: 'Edged', stat: 'dex', check: 'Evade', pg: 23,
      atk: A('dex', '1d4', 'str', 'Piercing', 'Melee', 1, { aif: 1 }), r5: '+1d4 base damage, and hits are Armor-Piercing (ignore DR).' },
    { n: 'Longsword', kind: 'attack', group: 'Edged', stat: 'str', check: 'Evade', pg: 23,
      atk: A('str', '1d8', 'str', 'Slashing', 'Melee', 1), r5: '+1d8 base damage.' },
    // Hand-to-hand
    { n: 'Foot Soldier', kind: 'attack', group: 'Hand-to-hand', stat: 'str', check: 'Evade', pg: 24,
      atk: A('str', '1d4', 'str', 'Bludgeoning', 'Melee', 1, { aif: 1, effects: ['Powerful Strike', 'Smush'] }),
      r5: '+1d4 base damage.', d: 'Kicks and stomps. AI Favor only if you skip Damage Effects.' },
    { n: 'Noggin Nocker', kind: 'attack', group: 'Hand-to-hand', stat: 'str', check: 'Evade', pg: 24,
      atk: A('str', '1d4', 'con', 'Bludgeoning', 'Melee', 1, { aif: 1, effects: ['Skullcracker', 'Powerful Strike'], lim: 'On a hit you lose 1 HB slot.' }),
      r5: '+1d4 base damage, and you no longer hurt yourself.', d: 'Headbutts. AI Favor only if you skip Damage Effects.' },
    { n: 'Pugilism', kind: 'attack', group: 'Hand-to-hand', stat: 'dex', check: 'Evade', pg: 24,
      atk: A('dex', '1d2', 'str', 'Bludgeoning', 'Melee', 2, { aif: 2, effects: ['Iron Punch', 'Powerful Strike'] }),
      r5: '+2d2 base damage.', d: 'Punching. AI Favor only if you skip Damage Effects.' },
    { n: 'Unarmed Combat', kind: 'attack', group: 'Hand-to-hand', stat: 'str', check: 'Evade', pg: 24,
      atk: A('str', '1d4', 'str', 'Bludgeoning', 'Melee', 1, { aif: 1, lim: 'No Damage Effects.' }),
      r5: '+1d4 base damage.', d: 'Every human crawler starts with this. Any mix of strikes.' },
    { n: 'Wrasslin’', kind: 'attack', group: 'Hand-to-hand', stat: 'str', check: 'Evade', pg: 24,
      atk: A('str', '1d4', 'str', 'Bludgeoning', 'Melee', 0, { aif: 1, twoHands: true, effects: ['Choke Out', 'Toss'] }),
      r5: 'Keep a foe Held at no Action cost (your escape-prevention check is at Disadvantage).',
      d: 'On a hit the target is Held. Stopping an escape takes an Interrupt Action and a Str-Opposed Wrasslin’ check.' },
    // Hand-to-hand Damage Effects (passive)
    { n: 'Choke Out', kind: 'effect', for: ['Wrasslin’'], stat: null, check: 'Passive', pg: 24,
      fx: { mult: 2, cond: 'Target at 10% HB or less', r5cond: 'Target at 20% HB or less' },
      d: 'Double the total damage against a nearly beaten target.', r5: 'Works at 20% HB or less.' },
    { n: 'Iron Punch', kind: 'effect', for: ['Pugilism'], stat: null, check: 'Passive', pg: 24,
      fx: { addDice: '1d2', r5RankDie: true }, d: '+1d2 base damage.', r5: 'Also add 1 Rank damage die.' },
    { n: 'Powerful Strike', kind: 'effect', for: ['Foot Soldier', 'Noggin Nocker', 'Pugilism'], stat: null, check: 'Passive', pg: 25,
      fx: { multBaseByRank: true, cd: '30 hours', r5cd: '10 hours' },
      d: 'Multiply your base dice result by your Rank in this effect, then add mods and buffs. Cooldown 30 hours.', r5: 'Cooldown drops to 10 hours.' },
    { n: 'Skullcracker', kind: 'effect', for: ['Noggin Nocker'], stat: null, check: 'Passive', pg: 25,
      fx: { addDice: '1d4', r5AddDice: '1d4', cond: 'Target is your size' }, d: '+1d4 base damage against a same-size target.', r5: 'Another +1d4 against a same-size target.' },
    { n: 'Smush', kind: 'effect', for: ['Foot Soldier'], stat: null, check: 'Passive', pg: 25,
      fx: { mult: 2, r5mult: 3, cond: 'Target at 20% HB or less (once per round)', r5cond: 'Target at 30% HB or less' },
      d: 'Double the total damage against a target at 20% HB or less. Once per round.', r5: 'Works at 30% HB or less and triples damage.' },
    { n: 'Toss', kind: 'effect', for: ['Wrasslin’'], stat: null, check: 'Passive', pg: 25,
      fx: { addDice: '1d8', addStat: 'str', cond: 'Target smaller than you' },
      d: '+1d8 + Str Bludgeoning, ends Held, and throws the target 5 ft per 5 Ranks (minimum 5 ft). Smaller foes only.', r5: 'Toss foes up to your own size.' },
    // Ranged
    { n: 'Bow', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 25,
      atk: A('dex', '1d6', 'str', 'Piercing', '100 ft', 1, { twoHands: true, lim: 'Needs ammunition.' }), r5: '+1d6 base damage.' },
    { n: 'Crossbow', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 25,
      atk: A('dex', '1d8', null, 'Piercing', '50 ft', 1, { twoHands: true, cd: 'Once per round', lim: 'Needs ammunition.' }), r5: '+1d8 base damage.' },
    { n: 'Handgun', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 26,
      atk: A('dex', '1d8', null, 'Piercing', '150 ft', 1, { lim: 'Needs ammunition. Spend an Action to reload after a Major Fail or worse.' }), r5: '+1d8 base damage.' },
    { n: 'Javelin', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 26,
      atk: A('dex', '1d8', 'str', 'Piercing', '40 ft', 1), r5: '+1d8 base damage.' },
    { n: 'Shotgun', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 26,
      atk: A('dex', '1d10', null, 'Piercing', '30 ft', 1, { twoHands: true, lim: 'Needs ammunition. Spend an Action to reload after a Major Fail or worse.' }), r5: '+1d10 base damage.' },
    { n: 'Shuriken', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 26,
      atk: A('dex', '1d4', 'str', 'Piercing', '30 ft', 1, { aif: 1 }), r5: '+1d4 base damage; range 40 ft.' },
    { n: 'Slingshot', kind: 'attack', group: 'Ranged', stat: 'dex', check: 'Evade', pg: 26,
      atk: A('dex', '1d2', 'str', 'Bludgeoning', '30 ft', 1, { aif: 2, twoHands: true }), r5: '+1d2 base damage; range grows by your Strength score in ft.' },
    // Reach
    { n: 'Polearm', kind: 'attack', group: 'Reach', stat: 'str', check: 'Evade', pg: 26,
      atk: A('str', '1d8', 'str', 'Piercing', '10 ft reach', 1, { twoHands: true }), r5: '+1d8 base damage.' },
    { n: 'Quarterstaff', kind: 'attack', group: 'Reach', stat: 'str', check: 'Evade', pg: 26,
      atk: A('str', '1d6', 'str', 'Bludgeoning', '10 ft reach', 1, { twoHands: true }), r5: '+1d6 base damage.' },

    // Utility & passive skills
    { n: 'Aiming', kind: 'passive', stat: null, check: 'Passive', pg: 27,
      d: 'With a Ranged attack, roll at Disadvantage to add your Aiming Ranks; a hit deals +1d4. Mark only when you apply it.', r5: 'Another +1d4 damage.' },
    { n: 'Ambush', kind: 'utility', stat: 'int', check: 'Opposed (Int)', pg: 27,
      d: 'When a Mob moves toward you, win to get a surprise Action before combat. Attacks with it have Advantage.', r5: 'A surprise attack adds an Ambush Rank damage die.' },
    { n: 'Animal Handling', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 27,
      d: 'Calm or befriend an animal so it won’t attack you.', r5: 'Pick an animal type; Advantage against it.' },
    { n: 'Catcher', kind: 'passive', stat: null, check: 'Passive', pg: 27,
      d: 'Interrupt: take a hit meant for an adjacent ally (you may Step 10 ft first). You can’t Evade it.', r5: '+5 DR against damage you catch.' },
    { n: 'Chopper Pilot', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 28,
      d: 'Stunts and chases on a motorcycle. Attacks while piloting have Disadvantage; no two-handed weapons.', r5: 'Your chopper gets +5 Move.' },
    { n: 'Climbing', kind: 'utility', stat: 'str', check: 'Unopposed', pg: 28,
      d: 'Risky climbs; check once a minute. Attacks while climbing have Disadvantage.', r5: 'Check every 5 minutes instead.' },
    { n: 'Deception', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 28,
      d: 'Get away with a lie. Disadvantage if they have Detect Lies.', r5: 'Use it while gambling.' },
    { n: 'Detect Lies', kind: 'utility', stat: 'int', check: 'Opposed (Cha)', pg: 28,
      d: 'Sense whether someone is lying (as far as they know). Disadvantage if they have Deception.', r5: 'Ignore the extra effects of a Major Fail or worse.' },
    { n: 'Detect Trap', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 28,
      d: 'Spot a non-magic trap on a room, door, or object. Disadvantage scanning a whole room or while moving.', r5: 'Detect magical traps too.' },
    { n: 'Determine Value', kind: 'passive', stat: null, check: 'Passive', pg: 28, magicOnly: true,
      d: 'Sort your Inventory by value (no gold amounts shown). Raised only by magic.', r5: 'Inventory tabs by type, plus item history and former owners.' },
    { n: 'Dodge', kind: 'passive', stat: null, check: 'Passive', pg: 29, evadeBuff: true,
      d: '+1 Evade Buff. Mark it when you Evade until Rank 5; after that only magic or training raises it.', r5: 'Another +1 Evade, and an extra 5 ft Step when you Evade.' },
    { n: 'Driving', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 29,
      d: 'Racing, chasing, and dangerous driving. Attacks while driving have Disadvantage.', r5: 'No Disadvantage attacking while driving.' },
    { n: 'Dumpster Diving', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 29,
      d: 'Spend an hour scrounging a 50 ft square for something useful (once per area).', r5: 'Also find a Rank damage die worth of Misc. Junk.' },
    { n: 'Endurance', kind: 'utility', stat: 'con', check: 'Unopposed', pg: 29,
      d: 'Keep going through long marches, grinding, or strain without becoming Fatigued.', r5: 'Ignore the effects of a Major Fail.' },
    { n: 'Engineering', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 30,
      d: 'Build mundane things with moving parts, fluids, or chemicals from Misc. Junk. No vehicles.', r5: 'Pick an item type; Advantage building it.' },
    { n: 'Escape Artist', kind: 'utility', stat: 'dex', check: 'Unopposed / Opposed (Str)', pg: 30,
      d: 'Slip bonds (Unopposed) or escape being Held (Str-Opposed).', r5: 'Escape unseen, then take an unseen Step.' },
    { n: 'Explosives Handling', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 30,
      d: 'Safely handle standard explosives. Throwing them uses Throwing.', r5: 'Identify an explosive’s type, status, and materials.' },
    { n: 'Fabricate', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 30,
      d: 'Make simple mundane items (no moving parts) from Misc. Junk.', r5: 'Pick an item; Advantage making it.' },
    { n: 'Find Crawler', kind: 'passive', stat: null, check: 'Passive', pg: 30, magicOnly: true,
      d: 'Your HUD shows crawlers within 1,000 ft as blue dots. Raised only by magic.', r5: 'Range grows to 5 miles.' },
    { n: 'First Aid', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 30,
      d: 'Patient regains 1 HB slot, +1 per higher degree of Success. Once per patient until they rest.', r5: 'Spend 5 minutes to also heal a Minor Injury.' },
    { n: 'Goblin Explosives', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 30, critFailOn: 4,
      d: 'Safely use Goblin Explosives. Critical Fail on a natural 1–4.', r5: 'Critical Fail only on 3 or less; identify Goblin Explosives.' },
    { n: 'Good First Impression', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 31,
      d: 'A non-hostile NPC or Mob approaches with wary curiosity. Not crawlers, Bosses, Elites, or groups.', r5: 'Lower-level Mobs won’t attack your party unless attacked.' },
    { n: 'Hide in Shadows', kind: 'utility', stat: 'dex', check: 'Opposed (Int)', pg: 31,
      d: 'Stay still in shadow or out of sight to vanish from Mobs and HUDs. Advantage behind something bigger than you.', r5: 'Works in dim light with no cover.' },
    { n: 'Incendiary Device Handling', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 31,
      d: 'Safely handle incendiary devices.', r5: 'Identify an incendiary’s type, status, and materials.' },
    { n: 'Intimidate', kind: 'utility', stat: 'str', check: 'Opposed (Cha)', pg: 31,
      d: 'Scare a foe; on a win it’s Staggered. Disadvantage once things have turned hostile.', r5: 'The target can only move away from you until the end of next round.' },
    { n: 'Investigation', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 32,
      d: '10 minutes studying an area or puzzle (1 Action for Look for Clues) to learn something useful.', r5: 'Advantage in areas you know.' },
    { n: 'Jumping', kind: 'utility', stat: 'str', check: 'Unopposed', pg: 32,
      d: 'After a 10 ft run-up, leap up to Rank + Str ft, 1 ft high.', r5: 'Add Dex to the height.' },
    { n: 'Light on Your Feet', kind: 'utility', animalOnly: true, stat: 'dex', check: 'Unopposed', pg: 32,
      d: 'After a 10 ft run-up, leap Rank × 2 ft far and Dex × 2 ft high. Animals only.', r5: 'Rank × 3 far and Dex × 3 high.' },
    { n: 'Lockpicking', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 32,
      d: 'Takes Floor Number minutes. Disadvantage without tools unless the lock is crude.', r5: 'No noise, no trace.' },
    { n: 'Negotiation', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 32,
      d: '5 minutes of haggling moves a price 10% your way. Disadvantage with non-merchants; not on your own party.', r5: 'Your party gets your price too.' },
    { n: 'Perception', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 32,
      d: 'Notice details others miss; also used for Look for Clues.', r5: 'Halve the clutter penalty.' },
    { n: 'Performance', kind: 'utility', stat: 'cha', check: 'Unopposed', pg: 32,
      d: 'Win over an audience in your chosen specialty. A rival adds their Cha to the Difficulty.', r5: 'Add a second specialty.' },
    { n: 'Persuasion', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 33,
      d: 'About 10 minutes of schmoozing gets someone to follow a reasonable suggestion.', r5: 'They’ll follow it as long as it isn’t too costly.' },
    { n: 'Regeneration', kind: 'passive', stat: null, check: 'Passive', pg: 33,
      d: 'Heal 1 HB slot every round if your Rank ≥ your Con, otherwise every other round.', r5: 'Minor Injuries end after 5 minutes, Major after 10.' },
    { n: 'Repair', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 33,
      d: '2 hours to fix a simple broken item without moving parts.', r5: 'Repair things with moving parts.' },
    { n: 'Running', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 33,
      d: 'Short bursts: races, chases, escapes. Check each minute; +1 per 10 ft of Move.', r5: 'Check every 2 minutes; +5 ft Move.' },
    { n: 'Salvage', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 34,
      d: 'An hour breaking something down recovers half its raw materials. Not explosives.', r5: 'Takes 30 minutes.' },
    { n: 'Sleight of Hand', kind: 'utility', stat: 'dex', check: 'Opposed (Int)', pg: 34,
      d: 'Move a hand-sized item unseen. Disadvantage if their Perception Rank beats yours.', r5: 'Pick NPC and Mob pockets.' },
    { n: 'Stealth', kind: 'utility', stat: 'dex', check: 'Opposed (Int)', pg: 34,
      d: 'Start out of sight. Before combat, win a free non-Attack Action; otherwise Move + Step unnoticed.', r5: 'Your surprise Action can be an attack with Advantage.' },
    { n: 'Streetwise', kind: 'utility', stat: 'cha', check: 'Unopposed', pg: 34,
      d: 'Work a town: rumors, low profile, shady goods, who really runs things.', r5: 'Hear an extra rumor.' },
    { n: 'Survival', kind: 'utility', stat: 'con', check: 'Unopposed', pg: 34,
      d: 'Get through harsh, remote places on scavenged food and water.', r5: 'No extra damage from a Critical Fail.' },
    { n: 'Swimming', kind: 'utility', stat: 'str', check: 'Unopposed', pg: 34,
      d: 'Dangerous swimming; check every 30 seconds. Fatigued after 1 minute or on a Major Fail.', r5: 'Fatigued after 2 minutes instead.' },
    { n: 'Tactics', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 35,
      d: 'Once per combat: pick Attack, Damage, or Evade; the party gets +1, +1 more per higher degree.', r5: 'Advantage if you scouted 5 minutes first.' },
    { n: 'Taunt', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 35,
      d: 'Interrupt: pull Mob attacks within 30 ft onto yourself; more on higher degrees.', r5: 'Free Evade against each Taunted attack.' },
    { n: 'Throwing', kind: 'utility', stat: 'str', check: 'Unopposed / Evade', pg: 35,
      d: 'Throw up to Strength lb as far as Strength × 10 ft. A miss lands (miss margin) ft away in a d8 direction.', r5: 'Advantage throwing to someone who wants to catch it.' },
    { n: 'Tracking', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 35,
      d: 'Find and follow tracks; recheck every 15 minutes.', r5: 'Recheck every 30 minutes.' },
  ];

  // ---------- Spells (C&C pp.36–41). To-hit and damage use Int. ----------
  const S = (o) => Object.assign({ kind: 'spell', stat: 'int' }, o);
  const SPELLS = [
    S({ n: 'Astral Paw', alt: 'Astral Hand / Astral Claw', passive: true, mana: 12, range: '30 ft', dur: 'End of combat or 5 min', pg: 36,
      d: 'A spectral hand manipulates objects up to 30 ft away (1 Action each); Skill Checks through it have Disadvantage.', r5: 'Pugilism and Slice Attacks through the paw add an Astral Paw Rank die.' }),
    S({ n: 'Confusing Fog', passive: true, mana: 6, range: '40 ft', dur: '2 rounds or 20 s', cd: '15 min', pg: 36,
      d: '25 × 25 ft fog your side can see through; Mobs attack targets inside at Disadvantage.', r5: '50 × 50 ft for 1 minute.' }),
    S({ n: 'Dirt Clod', mana: 1, range: '100 ft', aif: 2, pg: 37, atk: A('int', '1d2', 'int', 'Bludgeoning', '100 ft', 2),
      d: 'Hurl a magic clod of dirt.', r5: '+2d2 base damage.' }),
    S({ n: 'Drain Life', mana: 14, range: '30 ft', pg: 37, atk: A('int', '1d6', 'int', 'Necrotic', '30 ft', 1),
      d: 'A vein-tether lashes the target.', r5: '+1d6 base damage; heal 1 HB slot if the target loses 3+ slots.' }),
    S({ n: 'Fireball', mana: 45, range: '80 ft', cd: 'Once per scene', pg: 37, area: true,
      atk: A('int', '1d12', 'int', 'Fire', '80 ft, 10 ft blast', 1, { disadv: true }),
      d: 'Slow sphere of fire: attack at Disadvantage; everything in a 10 ft blast takes full damage. Misses scatter by d8.', r5: '+1d12 base damage; anyone losing an HB slot is Burned.' }),
    S({ n: 'Fire Fingers', mana: 3, range: 'Melee', aif: 1, pg: 38, atk: A('int', '1d4', 'int', 'Fire', 'Melee', 1),
      d: 'Flame leaps from your fingers.', r5: '+1d4 base damage.' }),
    S({ n: 'Frost Scar', mana: 2, range: 'Melee', aif: 1, pg: 38, atk: A('int', '1d4', 'int', 'Ice', 'Melee', 1),
      d: 'A freezing slash leaves rime on the target.', r5: '+1d4 base damage; the target can’t heal itself next round.' }),
    S({ n: 'Heal', passive: true, interrupt: true, mana: 2, range: 'Self', maxRank: 1, heal: 2, pg: 38,
      d: 'Interrupt. Heal 2 HB slots. Every crawler starts with it. Rank 1 maximum.', r5: 'None.' }),
    S({ n: 'Heal Others', passive: true, interrupt: true, mana: 6, range: '30 ft', pg: 38,
      d: 'Interrupt. Another target heals 1d4 HB slots. Not on yourself.', r5: 'Heals 1d6 slots.' }),
    S({ n: 'Hole', passive: true, mana: 12, range: '10 ft', dur: 'End of combat or 5 min', pg: 38,
      d: 'A 2 ft wide temporary hole, 1 inch deep per Rank. Not saferoom doors or living things.', r5: 'Choose a smaller diameter.' }),
    S({ n: 'Ice Blast', mana: 9, range: '40 ft', pg: 38, atk: A('int', '1d8', 'int', 'Ice', '40 ft', 1),
      d: 'A howling pocket of ice.', r5: '+1d8 base damage.' }),
    S({ n: 'Lightning Bolt', mana: 15, range: '100 ft', pg: 38, atk: A('int', '1d10', 'int', 'Electric', '100 ft', 1),
      d: 'A thunderous bolt.', r5: '+1d10 base damage.' }),
    S({ n: 'Magic Missile', mana: 5, range: 'Line of sight', aif: 1, pg: 38, atk: A('int', '1d4', 'int', 'Force', 'Line of sight', 1),
      d: 'A streak of pure force.', r5: '+1d4 base damage; cast for 3 Mana (−4 dmg), 4 Mana (−2 dmg), or 6 Mana (+1 Rank die).' }),
    S({ n: 'Protective Shell', passive: true, interrupt: true, mana: 0, range: 'Self', dur: '5 s', cd: '30 hours', pg: 39,
      d: 'Imbued on worn gear. A 10 + Int ft shell shoves Mobs out and blocks their physical attacks; not magic.', r5: 'Lasts 10 s and blocks all non-Spell attacks from outside until round end.' }),
    S({ n: 'Puddle Jumper', passive: true, mana: 20, range: 'Line of sight', cd: '5 hours', pg: 39,
      d: 'After a 10 s delay, teleport yourself and up to 3 party members to a surface you can see.', r5: '2 s delay; destination needn’t be a surface.' }),
    S({ n: 'Second Chance', passive: true, mana: 10, range: '10 ft', dur: '1 min', pg: 40,
      d: 'Raise a dead lower-level Mob as an Undead Minion with half its HB slots.', r5: 'Mobs up to 5 Levels above you; lasts 5 minutes.' }),
    S({ n: 'Shield', passive: true, interrupt: true, mana: 8, range: 'Self', dur: '5 min', pg: 40,
      d: 'Force field with 2 HB slots (each = your Con Mod) that soak non-magic damage first.', r5: '5 HB slots.' }),
    S({ n: 'Shock Treatment', mana: 2, range: '30 ft', aif: 2, pg: 40, atk: A('int', '1d2', 'int', 'Electric', '30 ft', 1),
      d: 'Bolts of electricity from your fingers.', r5: '+1d2 base damage; you may Stun instead of dealing damage.' }),
    S({ n: 'Soul Collector', mana: 4, range: '50 ft', aif: 1, pg: 40, atk: A('int', '1d4', 'int', 'Necrotic', '50 ft', 1),
      d: 'Siphon the target’s spirit.', r5: '+1d4 base damage; killing blows on foes of half your Level or more add +1 damage until a long rest (max = Rank).' }),
    S({ n: 'Thunderlash', mana: 12, range: '50 ft', pg: 40, atk: A('int', '1d10', 'int', 'Sonic', '50 ft', 1),
      d: 'A whip of pure sound.', r5: '+1d10 base damage.' }),
    S({ n: 'Torch', passive: true, mana: 1, range: 'Self', dur: 'Until a saferoom or new floor', pg: 40,
      d: 'A floating light: bright 20 ft, dim 20 ft beyond.', r5: 'Move the orb up to 20 ft away.' }),
    S({ n: 'Unnecessary Force', mana: 13, range: '40 ft', pg: 41, atk: A('int', '1d12', 'int', 'Force', '40 ft', 1),
      d: 'A crushing shockwave.', r5: '+1d12 base damage.' }),
    S({ n: 'Wisp Armor', passive: true, mana: 5, range: 'Self', dur: '5 min', cd: '5 min', pg: 41,
      d: 'Magic damage against you drops to its Rank 1 base; immune to mind control.', r5: 'Lasts 10 minutes.' }),
  ];
  SPELLS.forEach((s) => { s.check = s.atk ? 'Evade' : 'Passive'; });

  // ---------- Backgrounds (C&C Tables 1–8) ----------
  const bg = (name, ...skills) => ({ name, skills: skills.map(([n, stat]) => ({ n, stat })) });
  const BACKGROUNDS = {
    human: [
      { key: 'childhood', label: 'Childhood', rank: 1, die: 12, table: 'Table 1', pg: 8, options: [
        bg('Latchkey Kid', ['Streetwise', 'cha'], ['Perception', 'int'], ['Stealth', 'dex']),
        bg('Crafty Kid', ['Fabricate', 'int'], ['Repair', 'int'], ['Salvage', 'int']),
        bg('Excitable Kid', ['Escape Artist', 'dex'], ['Endurance', 'con'], ['Running', 'dex']),
        bg('Gymnast', ['Endurance', 'con'], ['Jumping', 'str'], ['Performance', 'cha']),
        bg('Military Brat', ['Deception', 'cha'], ['Streetwise', 'cha'], ['Tactics', 'int']),
        bg('MMO Kid', ['Fabricate', 'int'], ['Engineering', 'int'], ['Tactics', 'int']),
        bg('Only Child', ['Good First Impression', 'cha'], ['Investigation', 'int'], ['Negotiation', 'cha']),
        bg('Outdoor Kid', ['Animal Handling', 'cha'], ['Climbing', 'str'], ['Swimming', 'str']),
        bg('Problem Child', ['Intimidate', 'str'], ['Deception', 'cha'], ['Pugilism', 'dex']),
        bg('Scamp', ['Hide in Shadows', 'dex'], ['Jumping', 'str'], ['Throwing', 'str']),
        bg('Teacher’s Pet', ['Catcher', null], ['Perception', 'int'], ['Good First Impression', 'cha']),
        bg('Wild Child', ['Stealth', 'dex'], ['Survival', 'con'], ['Running', 'dex']),
      ] },
      { key: 'adolescence', label: 'Adolescence', rank: 1, die: 12, table: 'Table 2', pg: 8, options: [
        bg('Family Farm', ['Animal Handling', 'cha'], ['Fabricate', 'int'], ['Tracking', 'int']),
        bg('Drama Nerd', ['Fabricate', 'int'], ['Deception', 'cha'], ['Performance', 'cha']),
        bg('Drop-Out', ['Chopper Pilot', 'dex'], ['Streetwise', 'cha'], ['Survival', 'con']),
        bg('Greek Life', ['Negotiation', 'cha'], ['Intimidate', 'str'], ['Taunt', 'cha']),
        bg('Influencer', ['Negotiation', 'cha'], ['Persuasion', 'cha'], ['Performance', 'cha']),
        bg('Jock', ['Endurance', 'con'], ['Jumping', 'str'], ['Throwing', 'str']),
        bg('McJob', ['Determine Value', null], ['Negotiation', 'cha'], ['Repair', 'int']),
        bg('Popular', ['Good First Impression', 'cha'], ['Perception', 'int'], ['Persuasion', 'cha']),
        bg('Religious', ['Catcher', null], ['First Aid', 'int'], ['Persuasion', 'cha']),
        bg('Student Government', ['Deception', 'cha'], ['Persuasion', 'cha'], ['Investigation', 'int']),
        bg('Nerd', ['Investigation', 'int'], ['Repair', 'int'], ['Fabricate', 'int']),
        bg('Weirdo', ['Streetwise', 'cha'], ['Intimidate', 'str'], ['Fabricate', 'int']),
      ] },
      { key: 'career', label: 'Career', rank: 3, die: 12, table: 'Table 3', pg: 9, options: [
        bg('Criminal', ['Deception', 'cha'], ['Stealth', 'dex'], ['Streetwise', 'cha']),
        bg('Service Industry', ['Dagger', 'dex'], ['Endurance', 'con'], ['Sleight of Hand', 'dex']),
        bg('Small Business Owner', ['Determine Value', null], ['Negotiation', 'cha'], ['Perception', 'int']),
        bg('Medical', ['Sleight of Hand', 'dex'], ['Detect Lies', 'int'], ['First Aid', 'int']),
        bg('Law Enforcement', ['Detect Lies', 'int'], ['Handgun', 'dex'], ['Investigation', 'int']),
        bg('Gig Worker', ['Driving', 'dex'], ['Escape Artist', 'str'], ['Negotiation', 'cha']),
        bg('Teacher', ['Detect Lies', 'int'], ['Perception', 'int'], ['Performance', 'int']),
        bg('Office Drone', ['Dumpster Diving', 'int'], ['Endurance', 'con'], ['Investigation', 'int']),
        bg('Entertainer', ['Deception', 'cha'], ['Good First Impression', 'cha'], ['Performance', 'cha']),
        bg('Unhoused', ['Dumpster Diving', 'int'], ['Streetwise', 'cha'], ['Survival', 'con']),
        bg('Middle Manager', ['Deception', 'cha'], ['Intimidate', 'str'], ['Negotiation', 'cha']),
        bg('Military', ['Handgun', 'dex'], ['Survival', 'con'], ['Tactics', 'int']),
      ] },
      { key: 'hobby', label: 'Hobby', rank: 2, die: 12, table: 'Table 4', pg: 9, options: [
        bg('Collector', ['Fabricate', 'int'], ['Determine Value', null], ['Investigation', 'int']),
        bg('Cosplay', ['Fabricate', 'int'], ['Performance', 'cha'], ['Salvage', 'int']),
        bg('Drinker', ['Deception', 'cha'], ['Intimidate', 'str'], ['Streetwise', 'cha']),
        bg('Gamer', ['Aiming', null], ['Perception', 'int'], ['Tactics', 'int']),
        bg('Gym Rat', ['Running', 'dex'], ['Endurance', 'con'], ['Swimming', 'str']),
        bg('Hunting', ['Tracking', 'int'], ['Shotgun', 'dex'], ['Stealth', 'dex']),
        bg('Music', ['Perception', 'int'], ['Performance', 'cha'], ['Sleight of Hand', 'dex']),
        bg('Motorsports', ['Driving', 'dex'], ['Repair', 'int'], ['Salvage', 'int']),
        bg('Climber', ['Climbing', 'str'], ['Jumping', 'str'], ['Endurance', 'con']),
        bg('Pop Culture', ['Determine Value', null], ['Investigation', 'int'], ['Perception', 'int']),
        bg('Tinkering', ['Engineering', 'int'], ['Repair', 'int'], ['Salvage', 'int']),
        bg('Travel', ['Endurance', 'con'], ['Negotiation', 'cha'], ['Streetwise', 'cha']),
      ] },
    ],
    animal: [
      { key: 'youth', label: 'Youth', rank: 1, die: 6, table: 'Table 5', pg: 10, options: [
        bg('Abandoned', ['Hide in Shadows', 'dex'], ['Endurance', 'con'], ['Survival', 'con']),
        bg('Farmed', ['Escape Artist', 'dex'], ['Climbing', 'str'], ['Light on Your Feet', 'dex']),
        bg('Litter-Raised', ['Animal Handling', 'cha'], ['Detect Lies', 'int'], ['Back Claw', 'str']),
        bg('Pampered', ['Negotiation', 'cha'], ['Good First Impression', 'cha'], ['Persuasion', 'cha']),
        bg('Runt', ['Hide in Shadows', 'dex'], ['Escape Artist', 'dex'], ['Stealth', 'dex']),
        bg('Stray', ['Back Claw', 'str'], ['Streetwise', 'cha'], ['Survival', 'con']),
      ] },
      { key: 'training', label: 'Training', rank: 1, die: 6, table: 'Table 6', pg: 10, options: [
        bg('Clever', ['Investigation', 'int'], ['Detect Lies', 'int'], ['Dodge', null]),
        bg('Free Range', ['Escape Artist', 'dex'], ['Survival', 'con'], ['Tracking', 'int']),
        bg('Pack Mentality', ['Animal Handling', 'cha'], ['Persuasion', 'cha'], ['Tactics', 'int']),
        bg('Mischievous', ['Deception', 'cha'], ['Persuasion', 'cha'], ['Sleight of Hand', 'dex']),
        bg('Watcher', ['Ambush', 'int'], ['Investigation', 'int'], ['Perception', 'int']),
        bg('Well-Trained', ['Light on Your Feet', 'dex'], ['Catcher', null], ['Performance', 'cha']),
      ] },
      { key: 'adult', label: 'Adult', rank: 3, die: 6, table: 'Table 7', pg: 11, options: [
        bg('Guard', ['Catcher', null], ['Perception', 'int'], ['Taunt', 'cha']),
        bg('Pile of Floof', ['Escape Artist', 'dex'], ['Deception', 'cha'], ['Persuasion', 'cha']),
        bg('Scrapper', ['Light on Your Feet', 'dex'], ['Streetwise', 'cha'], ['Survival', 'con']),
        bg('Show Animal', ['Good First Impression', 'cha'], ['Light on Your Feet', 'dex'], ['Performance', 'cha']),
        bg('Support Animal', ['Determine Value', null], ['First Aid', 'int'], ['Perception', 'int']),
        bg('Working', ['Animal Handling', 'cha'], ['Endurance', 'con'], ['Perception', 'int']),
      ] },
      { key: 'quirk', label: 'Quirk', rank: 2, die: 6, table: 'Table 8', pg: 11, options: [
        bg('Chow Hound', ['Dumpster Diving', 'int'], ['Investigation', 'int'], ['Intimidate', 'str']),
        bg('Cuddly', ['Good First Impression', 'cha'], ['Persuasion', 'cha'], ['Negotiation', 'cha']),
        bg('Curious', ['Climbing', 'str'], ['Perception', 'int'], ['Swimming', 'str']),
        bg('Hunter', ['Hide in Shadows', 'dex'], ['Stealth', 'dex'], ['Tracking', 'int']),
        bg('Playful', ['Persuasion', 'cha'], ['Dodge', null], ['Intimidate', 'str']),
        bg('Social', ['Animal Handling', 'cha'], ['Taunt', 'cha'], ['Perception', 'int']),
      ] },
    ],
  };

  // Step 2 choices (C&C pp.12–13)
  const STARTING_SPELLS = ['Dirt Clod', 'Fire Fingers', 'Frost Scar', 'Shock Treatment', 'Soul Collector'];
  const HAND_TO_HAND = [
    { skill: 'Pugilism', effect: 'Iron Punch' },
    { skill: 'Foot Soldier', effect: 'Smush' },
    { skill: 'Noggin Nocker', effect: 'Skullcracker' },
    { skill: 'Wrasslin’', effect: 'Toss' },
  ];
  const WEAPON_GROUPS = ['Bashing', 'Edged', 'Ranged', 'Reach'];

  // C&C Table 10
  const SIZES = [
    { v: 1, name: 'Tiny', eg: 'rat' },
    { v: 2, name: 'Small', eg: 'cat, raccoon' },
    { v: 3, name: 'Petite', eg: 'dog, boar' },
    { v: 4, name: 'Medium', eg: 'human, chimp, wolf' },
    { v: 5, name: 'Large', eg: 'horse' },
  ];

  // C&C Tables 11–13, paraphrased prompts
  const TRAUMAS = [
    'Someone I trusted hurt me.', 'I survived a terrible accident.', 'I watched someone die.',
    'Someone close to me betrayed me.', 'A parent walked out on me.', 'Wide-open spaces terrify me.',
    'I can’t stand the dark, or being alone.', 'I lost my home to a fire.', 'I was blamed for something I didn’t do.',
    'Someone close to me humiliated me.', 'Someone else took the fall for the worst thing I ever did.', 'Heights terrify me.',
  ];
  const LOOSE_ENDS = [
    'I never finished school.', 'I was about to open my own business.', 'My novel is still unfinished.',
    'Someone I loved died and I never said goodbye.', 'I was close to a big invention or discovery.', 'I made a promise I may never keep.',
    'My collection was one piece from complete.', 'My first performance was days away.', 'I was working up to a breakup.',
    'I was about to buy, or finish fixing up, my home.', 'I never sent that letter.', 'I never made it to my dream destination.',
  ];
  const REGRETS = [
    'I never proposed.', 'I turned down the perfect job.', 'I kept quiet when I should have spoken up.',
    'I saved myself when I should have helped.', 'I never said goodbye.', 'I wasted years on something pointless.',
    'I did something illegal, immoral, or both.', 'I lied to skip something that mattered to people I love.', 'I kept a secret that hurt someone badly.',
    'I never apologized for something awful I did.', 'I abandoned someone when they needed me most.', 'I trusted the wrong people.',
  ];

  // ---------- Debuffs (RfS Table 8, p.45). F = Floor number. ----------
  // pen: penalty to all checks; dis: 'all' | 'next'; noDexAtk: Woozy
  const DEBUFFS = [
    { n: 'Blood Trail', stack: true, dmg: '1d6+F', e: 'Take 1d6+F at the end of each round.', dur: 'Until bandaged or treated with First Aid.' },
    { n: 'Burned', dmg: '1d10+F', type: 'Fire', e: 'Take 1d10+F Fire at the end of each round.', dur: 'End of combat or 5 min. Action: Dex check vs 10 + Floor to put it out.' },
    { n: 'Drowning', dmg: '1d6+F', e: 'Take 1d6+F at the end of each round.', dur: 'Until your head is above water.' },
    { n: 'Dying', e: 'At 0% HB. You can’t act, move, speak, or use your HUD. Count down 1 each round and each time you take damage.', dur: 'Until you die or are healed at least 1 slot.' },
    { n: 'Enraged', e: 'Only Attack and Move Actions.', dur: '2 rounds or 20 s.' },
    { n: 'Fatigued', stack: true, pen: 1, halfMove: true, e: '−1 on all Checks and Move halved.', dur: 'Until a long rest.' },
    { n: 'Held', e: 'No Move or Step, but you can still Evade. Attacks against you have Advantage.', dur: 'Until released or you escape (Str-Opposed Dex check or Escape Artist).' },
    { n: 'Long-Term Major Injury', pen: 5, e: '−5 on all Checks.', dur: 'Until a full day’s rest (30 h).' },
    { n: 'Long-Term Minor Injury', pen: 2, e: '−2 on all Checks.', dur: 'Until a long rest.' },
    { n: 'Major Injury', pen: 5, upgrade: 'Long-Term Major Injury', e: '−5 on all Checks. A second one becomes Long-Term.', dur: 'Until a long rest.' },
    { n: 'Minor Injury', pen: 2, upgrade: 'Long-Term Minor Injury', e: '−2 on all Checks. A second one becomes Long-Term.', dur: 'Until a short rest.' },
    { n: 'Muted', e: 'You can’t speak or cast Spells.', dur: 'End of combat or 5 min.' },
    { n: 'Poisoned', stack: true, dmg: '1d8+F', type: 'Poison', e: 'Take 1d8+F Poison at the end of each round.', dur: 'Until treated with an antidote.' },
    { n: 'Paralyzed', e: 'You can’t take any Actions.', dur: 'Until the end of next round.' },
    { n: 'Queasy', dis: 'next', e: 'Your next rolled Action has Disadvantage.', dur: 'After your next Action.' },
    { n: 'Sepsis', dmg: '1d10+F', type: 'Poison', e: 'Staggered, and take 1d10+F Poison each round.', dur: 'Damage continues until you’re healed.' },
    { n: 'Shit-Faced', dis: 'all', e: 'All Checks at Disadvantage.', dur: '10 minutes.' },
    { n: 'Shocked', e: 'You lose your next Action.', dur: 'Once you forfeit it.' },
    { n: 'Sore as Shit', pen: 1, e: '−1 on all rolls.', dur: '1 hour.' },
    { n: 'Staggered', e: 'Next Action can’t be a Move; an attack has Disadvantage; no 10 ft Step.', dur: 'After your next Action.' },
    { n: 'Stiff Legs', e: 'No 10 ft Steps.', dur: 'End of combat or 5 min.' },
    { n: 'Stunned', dis: 'next', e: 'Disadvantage on your next Check.', dur: 'Once you make a Check.' },
    { n: 'Take Down', e: 'Prone; attacks against you have Advantage.', dur: 'Use your 10 ft Step to stand.' },
    { n: 'Terrified', e: 'No Move or Step; your attacks have Disadvantage.', dur: 'End of next round, or until you lose an HB slot.' },
    { n: 'The Taint', noHeal: true, e: 'You can’t be healed.', dur: 'End of combat or 5 min.' },
    { n: 'Woozy', noDexAtk: true, e: 'No Dex Mod on Attack or Evade checks.', dur: 'Until the end of next round.' },
  ];

  // RfS p.15 / inside cover. fx: what each degree means for attacks, Evades, and everything else (paraphrased)
  const DEGREES = [
    { k: 'crit', label: 'Critical hit', test: (m, nat) => nat === 20,
      fx: { attack: 'Roll twice the base damage dice, then add your Mod and bonuses.', evade: 'You dodge, and get Advantage on your next attack against that foe.', other: 'The best possible result.' } },
    { k: 'fumble', label: 'Critical fail', test: (m, nat) => nat === 1,
      fx: { attack: 'A terrible miss: you hit a friend, break your weapon, or are Stunned (GM picks).', evade: 'You get hit hard: double damage, and a Major Injury after combat.', other: 'The worst possible outcome.' } },
    { k: 'amazing', label: 'Amazing success', test: (m) => m >= 10,
      fx: { attack: 'A hit, with bonus damage equal to the Floor number.', evade: 'You dodge, and get Advantage on your next attack against that foe.', other: 'Done fast, quietly, and with no trace.' } },
    { k: 'success', label: 'Success', test: (m) => m >= 0,
      fx: { attack: 'A hit. Roll damage.', evade: 'You avoid the attack.', other: 'It works.' } },
    { k: 'near', label: 'Near miss', test: (m) => m >= -2,
      fx: { attack: 'Not quite. A party member can Intervene to push it over.', evade: 'You get hit, unless someone Intervenes.', other: 'You fail, or succeed with complications.' } },
    { k: 'fail', label: 'Fail', test: (m) => m >= -9,
      fx: { attack: 'You miss.', evade: 'You get hit.', other: 'You fail, or succeed with consequences.' } },
    { k: 'major', label: 'Major fail', test: () => true,
      fx: { attack: 'A bad miss: drop something, need to reload, or get Taken Down.', evade: 'You get hit for bonus damage equal to the Floor, and a Minor Injury after combat.', other: 'You fail and waste time, materials, or tools.' } },
  ];

  // RfS p.13 and C&C p.22 — how the GM sets Difficulty. F = Floor number.
  const DIFFICULTY = {
    unopposed: { label: 'Unopposed', help: 'Nothing is actively resisting you.', calc: (f) => 10 + f * 2, formula: '10 + Floor \u00d7 2' },
    opposed: { label: 'Opposed', help: 'Someone or something is resisting.', calc: (f, m) => 10 + m + f, formula: '10 + their Mod + Floor', needsMod: true },
    stat: { label: 'Stat Check', help: 'Just your Stat, no Skill.', calc: (f) => 10 + f, formula: '10 + Floor' },
    evade: { label: 'Their Evade', help: 'Attacking a foe.', calc: (f, m) => 10 + m + f, formula: '10 + their Dex Mod + Floor', needsMod: true },
    mobatk: { label: 'Their attack', help: 'The Mob\u2019s attack value from its stat block. Ask your GM.', needsNum: true },
    gm: { label: 'GM\u2019s number', help: 'The Difficulty your GM gives you.', needsNum: true },
  };

  // C&C p.43
  const LEVEL_SOURCES = [
    { k: 'session', label: '2 hours of play', levels: 1 },
    { k: 'quest', label: 'Completed a Quest', levels: 1, note: 'GM may award more for multi-floor Quests.' },
    { k: 'neighborhood', label: 'Neighborhood Boss', levels: 1 },
    { k: 'borough', label: 'Borough Boss', levels: 2 },
    { k: 'city', label: 'City Boss', levels: 3 },
    { k: 'province', label: 'Province Boss', levels: 4 },
    { k: 'country', label: 'Country Boss', levels: 5 },
    { k: 'floor', label: 'Floor Boss', levels: 6 },
    { k: 'kill', label: 'Killed a crawler', levels: null },
    { k: 'other', label: 'GM award', levels: 1 },
  ];

  const GEAR_SLOTS = [
    { k: 'head', label: 'Head', max: 1 },
    { k: 'torso', label: 'Torso', max: 1 },
    { k: 'arms', label: 'Arms', max: 1 },
    { k: 'hands', label: 'Hands / holding', max: 3, hint: 'One item per hand plus one pair of gloves.' },
    { k: 'legs', label: 'Legs', max: 1 },
    { k: 'feet', label: 'Feet', max: 1 },
    { k: 'acc', label: 'Accessories', max: 10, hint: 'Rings, tattoos, patches, one belt, one cape.' },
  ];

  // RfS pp.43–44: example Buffs (paraphrased). External Buffs: three active at most (the Rule of Three).
  const BUFFS = [
    { n: 'Anti-Piercing', kind: 'internal', e: 'Attacks against you lose their Armor-Piercing quality.' },
    { n: 'Good Sleep', kind: 'internal', e: '+ Floor Number to all your Stats for 30 hours.' },
    { n: 'Invisible', kind: 'internal', e: 'Can’t be targeted by anything that needs sight; your gear is hidden too. You get Unseen Attacker benefits.' },
    { n: 'Iron Skin', kind: 'internal', e: 'Doubles your DR (the potion lasts 30 minutes).' },
    { n: 'Recovery Buff', kind: 'internal', e: 'Restores you to full Health, once per 5 hours.' },
    { n: 'Replenish Buff', kind: 'internal', e: 'Regain your Int in Mana every 10 minutes.' },
    { n: 'Restore Buff', kind: 'internal', e: 'Restores you to full Mana, once per 5 hours.' },
    { n: 'Rooted in Place', kind: 'internal', e: 'You can’t be forcibly pushed, pulled, slid, or moved.' },
    { n: 'Sticky Feet', kind: 'internal', e: 'A Climb Movement for a number of minutes equal to your Dex.' },
    { n: 'Damage Reflection', kind: 'external', e: 'When you lose a set number of HB slots, the attacker takes 1 HB slot of damage.' },
    { n: 'Resistances & Immunities', kind: 'external', e: 'When you take a damage type, activate it to prevent the damage.' },
    { n: 'Safe Fall', kind: 'external', e: 'Past a set falling distance, take no Bludgeoning damage from the fall and land in a superhero pose.' },
  ];
  // RfS p.41
  const DAMAGE_TYPES = ['Acid', 'Bludgeoning', 'Electric', 'Fire', 'Force', 'Holy', 'Ice', 'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Slashing', 'Sonic'];

  // What a Skill's own Rank changes besides the +1 it adds to its roll (C&C skill entries, paraphrased).
  const RANK_SCALE = {
    'Aiming': 'Each Rank adds +1 to the Ranged attack you apply it to.',
    'Jumping': 'You leap up to Rank + Str ft, so each Rank adds 1 ft.',
    'Light on Your Feet': 'You leap Rank × 2 ft far (Rank × 3 from Rank 5).',
    'Regeneration': 'Heals every round, instead of every other round, once its Rank is at least your Con.',
    'Powerful Strike': 'Your base dice result is multiplied by this Rank.',
    'Toss': 'Throws the target 5 ft for every 5 Ranks (minimum 5 ft).',
    'Hole': 'The hole is 1 inch deeper per Rank.',
  };
  // Skills whose Rank 5 Upgrade adds a Rank damage die (Table 14), which keeps growing with Rank.
  const RANK_DIE_AT_5 = ['Iron Punch', 'Ambush', 'Dumpster Diving', 'Astral Paw', 'Magic Missile'];
  // Upgrades come at Ranks 5, 10 and 15 (C&C p.20). Ranks 10 and 15 are printed in the Core Rulebook
  // and apply from the Third Floor on (rules.js R.upgradeState). Text is a short paraphrase.
  // d10 / d15: extra base dice of the skill's own die size, stacked on top of Rank 5 (atk.r10 / atk.r15).
  const UPGRADE_RANKS = [5, 10, 15];
  const UP_10_15 = {
    'Running': { r10: 'Another permanent +10 ft Move Buff; check every 4 minutes (Core p.198).', r15: 'Another permanent +15 ft Move Buff; check every 6 minutes (Core p.198).' },
    'Fabricate': { r10: 'You can make your specialty item with a +1 bonus level enchantment (Core p.192).', r15: 'Your specialty item can carry up to a +2 enchantment, and takes half the time (Core p.192).' },
    'Back Claw': { r10: '+1d6 base damage.', r15: '+1d6 base damage, and the target gains the Blood Trail Debuff.', d10: 1, d15: 1 },
    'Bite': { r10: '+1d8 base damage. You may latch on and move when the foe moves on its next Action, then let go.', r15: '+1d8 base damage, and the target gains the Woozy Debuff.', d10: 1, d15: 1 },
    'Slice Attack': { r10: '+1d4 base damage.', r15: '+2d4 base damage.', d10: 1, d15: 2 },
    'Club': { r10: '+1d6 base damage, and the target gains the Woozy Debuff.', r15: '+1d6 base damage. If the target loses at least 3 Health Bar slots, it gains the Take Down Debuff.', d10: 1, d15: 1 },
    'Improvised Weapons': { r10: '+1d4 base damage. Your first Attack each combat has Advantage.', r15: '+1d4 base damage.', d10: 1, d15: 1 },
    'Warhammer': { r10: '+1d10 base damage.', r15: '+1d10 base damage, and a target your size or smaller is pushed 15 feet.', d10: 1, d15: 1 },
    'Axe': { r10: '+1d6 base damage, and you may make an extra free Attack with Disadvantage against another foe adjacent to you and the target.', r15: '+1d6 base damage. On an Amazing Success or better, sever an arm or similar, which disarms a two-handed foe.', d10: 1, d15: 1 },
    'Dagger': { r10: '+1d4 base damage, and you can throw this weapon up to Rank × 5 ft.', r15: '+1d4 base damage, and Attacks against the back of a foe deal ×2 damage.', d10: 1, d15: 1 },
    'Longsword': { r10: '+1d8 base damage.', r15: '+1d8 base damage, and you gain a +1 Evade Buff.', d10: 1, d15: 1 },
    'Foot Soldier': { r10: '+1d4 base damage.', r15: '+1d4 base damage, and the target gains the Sore as Shit Debuff.', d10: 1, d15: 1 },
    'Noggin Nocker': { r10: '+1d4 base damage, and add 1 Rank damage die.', r15: '+1d4 base damage, and the target gains the Woozy Debuff.', d10: 1, d15: 1 },
    'Pugilism': { r10: '+1d2 base damage.', r15: '+1d2 base damage, and you may make an extra free Attack with Disadvantage.', d10: 1, d15: 1 },
    'Unarmed Combat': { r10: '+1d4 base damage.', r15: '+2d4 base damage.', d10: 1, d15: 2 },
    'Wrasslin’': { r10: '+1d4 base damage.', r15: '+1d4 base damage.', d10: 1, d15: 1 },
    'Choke Out': { r10: 'Activates at 40% Health Bar or less, and deals ×4 the total damage.', r15: 'Activates at 80% Health Bar or less, and deals ×8 the total damage.' },
    'Iron Punch': { r10: 'You may have the target gain the Stunned Debuff instead of rolling damage.', r15: 'Add 1 Rank damage die, and the target gains the Stunned Debuff.' },
    'Powerful Strike': { r10: 'Cooldown is 5 hours.', r15: 'Cooldown is 2 hours.' },
    'Skullcracker': { r10: 'Against a same-size target, add 1 Rank damage die, and the target gains the Stunned Debuff.', r15: 'Against a same-size target, add 1 Rank damage die, and the target gains the Blood Trail Debuff.' },
    'Smush': { r10: 'No cooldown.', r15: 'Activates at 40% Health Bar or less, and deals ×4 the total damage.' },
    'Toss': { r10: 'You can Toss foes one size larger than you or smaller.', r15: '+1d8 base damage, and you can throw foes two sizes larger than you or smaller.' },
    'Bow': { r10: '+1d6 base damage, and add 1 Rank damage die.', r15: '+1d6 base damage, and the target gains the Blood Trail Debuff.', d10: 1, d15: 1 },
    'Crossbow': { r10: '+1d8 base damage, and the target gains the Blood Trail Debuff.', r15: '+1d8 base damage, and the range is 100 feet.', d10: 1, d15: 1 },
    'Handgun': { r10: '+1d8 base damage.', r15: '+1d8 base damage, and the target gains the Staggered Debuff.', d10: 1, d15: 1 },
    'Javelin': { r10: '+1d8 base damage, and this attack is Armor-Piercing (ignores DR).', r15: '+1d8 base damage, and its range increases by your Strength score in feet.', d10: 1, d15: 1 },
    'Shotgun': { r10: '+1d10 base damage.', r15: '+1d10 base damage, and +5 ft Splash.', d10: 1, d15: 1 },
    'Shuriken': { r10: '+1d4 base damage, and you may make an extra free attack with Disadvantage.', r15: '+1d4 base damage, and you may make an extra free attack with Disadvantage.', d10: 1, d15: 1 },
    'Slingshot': { r10: '+1d2 base damage, and add 1 Rank damage die.', r15: '+1d2 base damage, and add 1 Rank damage die.', d10: 1, d15: 1 },
    'Polearm': { r10: '+1d8 base damage, and +1 Rank in the Zone of Control Skill.', r15: '+1d8 base damage, and +1 Rank in the Zone of Control Skill.', d10: 1, d15: 1 },
    'Quarterstaff': { r10: '+1d6 base damage, and you gain a +1 Evade Buff.', r15: '+1d6 base damage, and you gain a +1 Evade Buff.', d10: 1, d15: 1 },
    'Aiming': { r10: '+1d4 base damage.', r15: '+1d4 base damage.' },
    'Ambush': { r10: 'When other crawlers in your party roll this skill untrained, they roll as normal (not with Disadvantage).', r15: 'You gain a second bonus Action as a surprise Action. This bonus Action can’t be an Attack.' },
    'Animal Handling': { r10: 'Forming each level of bonding with a potential pet takes half the normal time.', r15: 'You can have up to two pets.' },
    'Catcher': { r10: 'You gain +5 DR when using this Skill.', r15: 'You gain +5 DR when using this Skill, and ignore any Debuffs attached to this damage.' },
    'Chopper Pilot': { r10: 'Attacking while piloting no longer suffers Disadvantage.', r15: 'Your chopper has +5 ft Move. When performing crazy stunts, roll with Advantage.' },
    'Climbing': { r10: 'Make a Check every 10 minutes. You no longer Attack with Disadvantage while climbing.', r15: 'Make a Check every 15 minutes. When other crawlers in your party roll this skill untrained, they roll as normal (not with Disadvantage).' },
    'Deception': { r10: 'You can use this Skill to forge documents.', r15: 'If you fail this Check, you may perform one Action before your foes can react.' },
    'Detect Lies': { r10: 'When you Fail, you can’t detect the lie, but you can ignore the effects of a Critical Fail.', r15: 'You don’t need to see the speaker, so you can detect lies in text and audio.' },
    'Detect Trap': { r10: 'You no longer roll with Disadvantage when searching a broad area or while moving.', r15: 'When you are aware of nearby traps, your party has Advantage on its first Check to avoid or escape their effects.' },
    'Determine Value': { r10: 'You can determine what type of loot box the item would have come from.', r15: 'The gold value of each new Inventory item is displayed.' },
    'Dodge': { r10: 'Gain a +2 Evade Buff, and roll Evade with Advantage vs. Spells and Ranged Attacks.', r15: 'Gain a +2 Evade Buff, and you may perform the Evade Action without spending an Action in combat.' },
    'Driving': { r10: 'Your vehicle has +5 ft Move. Roll with Advantage to Evade Attacks against your vehicle.', r15: 'Your vehicle has +5 ft Move. When performing crazy stunts, roll with Advantage.' },
    'Dumpster Diving': { r10: 'A Dumpster Dive takes 30 minutes. On a Critical Hit, you gain an additional interesting item.', r15: 'A Dumpster Dive takes 10 minutes. On an Amazing Success, you gain an interesting item.' },
    'Endurance': { r10: 'If you are not Fatigued or in extreme conditions, make this Check with Advantage.', r15: 'If your Check is a Critical Fail, you can take the effects of a Standard Fail instead.' },
    'Engineering': { r10: 'You may craft your specialty item with a +1 bonus level enchantment.', r15: 'You may craft your specialty item with up to a +2 bonus level enchantment, and it takes half the time.' },
    'Escape Artist': { r10: 'When other crawlers in your party roll this skill untrained, they roll as normal (not with Disadvantage).', r15: 'When you slip out, you may immediately take an Action with Advantage.' },
    'Explosives Handling': { r10: 'You can craft explosives such as dynamite as if this were a crafting Skill, with explosive raw materials and a Sapper’s Table.', r15: 'You may create explosive raw materials out of non-volatile materials. Your crafting takes half the time.' },
    'Find Crawler': { r10: 'The area in which you can detect other crawlers increases to 10 miles.', r15: 'You can input a specific crawler’s name and learn their exact location anywhere in the dungeon.' },
    'First Aid': { r10: 'If you spend 10 minutes, the patient also heals a Long-Term Minor Injury Debuff.', r15: 'The patient regains 1 additional Health Bar slot. If you spend 15 minutes, the patient also heals a Major Injury Debuff.' },
    'Goblin Explosives': { r10: 'Critical Fail occurs on a Natural 2 or less. You can craft explosives as if this were a crafting Skill, with explosive raw materials and a Sapper’s Table.', r15: 'Critical Fail occurs on a Natural 1 as usual. You may create explosive raw materials out of non-volatile materials with a Sapper’s Table. Your crafting takes half the time.' },
    'Good First Impression': { r10: 'A Mob up to double your Level won’t attack your party unless attacked by you or an ally, or your party is preventing it from completing its objective.', r15: 'A group of same-type Mobs up to double your Level won’t attack your party unless attacked by a member of your party, or your party is preventing them from completing their objective.' },
    'Hide in Shadows': { r10: 'When other crawlers in your party roll this Skill untrained, they roll as normal (not with Disadvantage).', r15: 'You can use this Skill in a lightly shaded area and may make a Step without giving away your position.' },
    'Incendiary Device Handling': { r10: 'You can craft incendiary devices as if this were a crafting Skill, with incendiary raw materials and a Sapper’s Table.', r15: 'Add a +5 Splash to your crafted device at no additional Difficulty, and your crafting takes half the time.' },
    'Intimidate': { r10: 'The target also gains the Woozy Debuff.', r15: 'The target drops everything it was holding and also gains the Paralyzed Debuff.' },
    'Investigation': { r10: 'Each attempt takes 5 minutes.', r15: 'Roll with Advantage if you know the parties involved.' },
    'Jumping': { r10: 'You gain a +1 Evade Buff.', r15: 'Your leap distance in feet is Rank + (STR × 2).' },
    'Light on Your Feet': { r10: 'You may leap without an arcing trajectory, allowing for “straight up.”', r15: 'Your leap may last up to your Rank in seconds, resembling gliding.' },
    'Lockpicking': { r10: 'Each attempt takes half the time. You may alter the lock so the key no longer works.', r15: 'You don’t roll with Disadvantage if you lack the proper tools.' },
    'Negotiation': { r10: 'Increase or decrease the price by an additional 10% in your favor.', r15: 'Increase or decrease the price by an additional 15% in your favor.' },
    'Perception': { r10: 'Halve the penalty for how short of a window you have to notice the thing.', r15: 'Halve the penalty for the range to the thing.' },
    'Performance': { r10: 'Choose an additional type of performance. You can coach others in one of your specialties; after 1 hour of coaching, they can attempt an unskilled Performance Check without Disadvantage.', r15: 'Choose an additional type of performance. You can mimic someone else’s performance after experiencing it once.' },
    'Persuasion': { r10: 'They’ll follow your suggestion even if it is dangerous.', r15: 'They’ll follow your suggestion even if it’s against their nature.' },
    'Regeneration': { r10: 'After 20 minutes, any Long-Term Minor Injury Debuff you suffer ends. After 1 hour, any Long-Term Major Injury Debuff ends.', r15: 'The time required to end injury Debuffs is halved.' },
    'Repair': { r10: 'You can make repairs in 1 hour.', r15: 'You can rebuild a destroyed item.' },
    'Salvage': { r10: 'On Success, you recover all of the important raw materials.', r15: 'On a crafting Standard Fail or Near Miss, roll your crafting Check again with Advantage, with an additional 15-minute time expenditure.' },
    'Sleight of Hand': { r10: 'You may attempt to plant items on someone with pockets or the equivalent.', r15: 'You may manipulate items up to half your own size (rounded down).' },
    'Stealth': { r10: 'When other crawlers in your party roll this Skill untrained, they roll as normal (not with Disadvantage).', r15: 'On a successful Surprise Check, you may also take a full Move and Step. If you Attack with your Surprise Action, deal ×2 the base damage dice.' },
    'Streetwise': { r10: 'You also quickly find a hiding place determined by the GM.', r15: 'You also uncover information that might give you leverage on an important person in town, determined by the GM.' },
    'Survival': { r10: 'When other crawlers in your party roll this Skill untrained, they roll as normal (not with Disadvantage).', r15: 'You do not suffer additional damage from a Major Fail.' },
    'Swimming': { r10: 'You can swim at your full Move rate as an Action, but you still can’t take a 10 ft Step.', r15: 'Make this Check every 5 minutes, and only gain the Fatigued Debuff on a Critical Fail.' },
    'Tactics': { r10: 'After using this Skill during a combat, you roll 2d10 when you Call a Play (still choose one die).', r15: 'The bonus applies to all three combat disciplines instead of just one.' },
    'Taunt': { r10: 'You can affect Mobs within 60 feet.', r15: 'Your free Evade Checks against Taunted Attacks are made with Advantage.' },
    'Throwing': { r10: 'Choose the direction on a miss, rather than roll.', r15: 'Your Throw range is your STR × 20 feet.' },
    'Tracking': { r10: 'You can follow found tracks for 1 hour before making a new Check, and gain 2 pieces of information about the target(s).', r15: 'You can follow found tracks for 2 hours before making a new Check, and gain 4 pieces of information about the target(s).' },
    'Astral Paw': { r10: 'Conjure a paw up to four size categories larger than your own, and the range increases to 50 feet.', r15: 'No Disadvantage on suitable Skill Checks using the paw, and the duration is 15 minutes.' },
    'Confusing Fog': { r10: 'The fog fills a 100 × 100 ft area and lasts 5 minutes.', r15: 'The fog fills a 500 × 500 ft area and lasts 15 minutes.' },
    'Dirt Clod': { r10: '+1d2 base damage, and the target gains the Woozy Debuff.', r15: '+1d2 base damage, and add 1 Rank damage die.', d10: 1, d15: 1 },
    'Drain Life': { r10: '+1d6 base damage, and if you heal this way, heal +1 Health Bar slot.', r15: '+1d6 base damage, and if you heal this way, heal +1 Health Bar slot.', d10: 1, d15: 1 },
    'Fireball': { r10: '+1d12 base damage, and becomes an 80 ft Line attack (and keeps the Blast).', r15: '+1d12 base damage, and +40 ft Splash (on the Blast).', d10: 1, d15: 1 },
    'Fire Fingers': { r10: '+1d4 base damage, and the target gains the Burned Debuff.', r15: '+1d4 base damage. Your Pugilism, Unarmed Combat, and Slice Attack strikes add 1 Fire Fingers Rank damage die (Fire).', d10: 1, d15: 1 },
    'Frost Scar': { r10: '+1d4 base damage, and the target gains the Stiff Legs Debuff.', r15: '+1d4 base damage, and the target gains The Taint Debuff.', d10: 1, d15: 1 },
    'Heal Others': { r10: 'The target heals 2d6 Health Bar slots.', r15: 'Instead of a single target, all party members within a 20 ft Burst radius are healed.' },
    'Hole': { r10: 'You can widen the hole’s diameter by 1 inch for every inch of depth you sacrifice when cast.', r15: 'The caster may end the spell with a thought (no Action needed). Anything in the hole at that time is destroyed.' },
    'Ice Blast': { r10: '+1d8 base damage, and the target is pushed 10 feet away from you.', r15: '+1d8 base damage, and you can change the range to a 15 ft Cone Attack.', d10: 1, d15: 1 },
    'Lightning Bolt': { r10: '+1d10 base damage, and becomes a 100 ft Line Attack.', r15: '+1d10 base damage. The bolt forks to any number of additional targets within 15 feet of the previous target, each taking half damage.', d10: 1, d15: 1 },
    'Magic Missile': { r10: '+1d4 base damage, and the missiles deal Force and Fire damage. The target gains the Burned Debuff.', r15: 'This attack deals base damage ×3.', d10: 1 },
    'Protective Shell': { r10: 'Duration is 20 seconds or two rounds.', r15: 'Duration is 30 seconds or three rounds.' },
    'Puddle Jumper': { r10: 'The delay is 1 second, and the destination can be anywhere within 1,000 yards, even if you can’t see it.', r15: 'There is no delay, and the destination can be anywhere within 1 mile, even if you can’t see it.' },
    'Second Chance': { r10: 'The Mob can be up to 10 Levels higher than the caster, with a duration of 15 minutes.', r15: 'The Mob can be up to 15 Levels higher than the caster, with a duration of 45 minutes.' },
    'Shield': { r10: 'The Shield has 10 Health Bar slots.', r15: 'The Shield has 15 Health Bar slots.' },
    'Shock Treatment': { r10: '+1d2 base damage, and add 1 Rank damage die (Electric) at the end of the round.', r15: '+1d2 base damage, and if you make this attack at melee range, you deal ×5 the total damage.', d10: 1, d15: 1 },
    'Soul Collector': { r10: '+1d4 base damage, and the bonus continues for one week.', r15: '+1d4 base damage, and the bonus continues for as long as you remain on your current floor.', d10: 1, d15: 1 },
    'Thunderlash': { r10: '+1d10 base damage, and this attack is Armor-Piercing (ignores DR).', r15: '+1d10 base damage, and you can change the range to a 15 ft Cone attack.', d10: 1, d15: 1 },
    'Torch': { r10: 'You can move the orb up to 60 feet away and double the radius of its brightness with a thought.', r15: 'You can move the orb up to 100 feet away and attach it to a surface as an Action.' },
    'Unnecessary Force': { r10: '+1d12 base damage, and the target is pushed 10 feet.', r15: '+1d12 base damage, and the target is pushed 15 feet.', d10: 1, d15: 1 },
    'Wisp Armor': { r10: 'The duration is 15 minutes.', r15: 'The duration is 20 minutes.' },
  };

  // ---------- Core Rulebook Skills and Spells used by Third Floor classes (Core ch.4, pp.177–214) ----------
  // Paraphrased. core: true keeps them out of Tutorial creation picks and the Atlas random tables.
  const CRAFT = 'Crafting (Core p.221)';
  const CORE_SKILLS = [
    { n: 'Cat-Like Reflexes', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 186, limited: 'Cat-based Races only (Cat, Cat Girl/Cat Boy, Tigran)', limitRace: 'cat',
      d: '+10 ft Move. Make this Skill Check whenever you would make a Dexterity Stat Check.', r5: 'Damage from foes’ Surprise Attacks on you drops by your Rank in this Skill.',
      r10: 'All Area damage you take is halved (rounded down).', r15: 'Another +10 ft Move, a +1 Evade Buff, and Advantage to Evade anything that would make you Held.' },
    { n: 'Cesta Punta', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 187, limited: 'Only from an Earth Hobby Potion', limitHobby: true,
      d: 'Jai alai, and throwing things that fit in your xistera (rules as Throwing, Core p.200, with these ranges). Disadvantage past 500 ft.', r5: 'Throw range is STR × 20 ft.',
      r10: 'Thrown damaging Attacks add 1 Cesta Punta Rank damage die.', r15: 'Throw range is STR × 30 ft; Disadvantage only past 2,000 ft.' },
    { n: 'Scutelliphily', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 198, limited: 'Race, Class or item only',
      d: 'Patch know-how: on a Success, identify a patch and its bonus level.', r5: 'You can sew and iron patches onto clothing.',
      r10: 'Use it as a crafting Skill (tables give no bonus). Enchanted patches: one per Gear slot, and they don’t use Accessory slots (Crafting, Core p.221).',
      r15: 'Crafting Checks with it take half the time, and its enchantments get +1 bonus level at no extra Difficulty or time.' },
    { n: 'Acute Ears', kind: 'passive', stat: null, check: 'Passive', pg: 184, magicOnly: true,
      d: 'Sharper hearing: more Mobs show on your HUD minimap, somewhat reliably.', r5: 'The red dots also show each Mob’s size and whether you’ve met it before.' },
    { n: 'Alchemy', kind: 'utility', stat: 'int', check: CRAFT, pg: 184,
      d: 'Craft potions and poisons, up to a +5 bonus level.', r5: 'Craft potions up to a +10 bonus level.', r10: 'Make extra potions of the same kind with no extra time.', r15: 'Write the recipe for any potion you find.' },
    { n: 'Arcane', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 185,
      d: 'General magic knowledge: on a Success, tell whether an item is magical.', r5: 'Also learn a magic item’s exact Rank and bonus levels.' },
    { n: 'Attack of Opportunity', kind: 'passive', stat: null, check: 'Passive', pg: 185,
      d: 'Interrupt: when a foe leaves a space next to you (not by a Step), spend an Action to attack it. Needs a one-handed melee weapon with reach 5 ft or less.', r5: 'A foe that moves into another space next to you must stop.', r10: 'A foe’s Step no longer avoids it.' },
    { n: 'Backfire', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 185, limited: 'Compensated Anarchist only',
      d: 'Neutralize a trap in 10 minutes or take it apart in 1 hour, without a Sapper’s Table.', r5: 'Learn when the trap was set; neutralizing takes 5 minutes.' },
    { n: 'Balance', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 186,
      d: 'Keep your footing on tricky or shifting surfaces.', r5: 'Move through difficult terrain with no penalty.' },
    { n: 'Basic Science', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 186,
      d: 'Run a 2-hour experiment to learn or confirm how something works.', r5: 'Experiments take 1 hour.', r10: 'Choose a scientific specialty.' },
    { n: 'Bomb Surgeon', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 186,
      d: 'Take apart a bomb or smoke bomb in 1 hour; use the half-size bomb or its parts. With a Sapper’s Table there is no mishap check.', r5: 'Takes 30 minutes.', r10: 'Never needs an Explosives Handling check.' },
    { n: 'Calligraphy', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 186,
      d: 'Write documents that look elegant and important.', r5: 'Advantage on your next Charisma check against the reader.', r10: 'Craft scrolls.' },
    { n: 'Cartography', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 186,
      d: 'Work out where you are in relation to other places.', r5: 'Always find the quick way back, unless the walls have shifted.' },
    { n: 'Character Actor', kind: 'passive', stat: null, check: 'Passive', pg: 187, limited: 'Former Child Actor only; rises 1 Rank per new floor',
      d: 'Each floor, gain a random set of abilities from one of three Classes the GM offers, for that floor.', r5: 'The random Classes get rarer and stronger with your Stats and Level.' },
    { n: 'Cockroach', kind: 'utility', stat: 'con', check: 'Unopposed', pg: 188, limited: 'Race, Class or item only',
      d: 'Once per scene, when an attack would drop you to 0% Health Bar, roll; on a Success you drop to 10% instead.', r5: 'No roll needed.', r10: 'Damage can’t drop your Health Bar to 0%.', r15: 'Twice per scene; heal to 100% and gain +Rank DR until the end of next round.' },
    { n: 'Cooking', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 188,
      d: 'With ingredients and 1 hour, make edible food for the party.', r5: 'A meal from makeshift ingredients takes 30 minutes.', r10: 'Diners gain the day-long “You are full!” Buff (Core p.188).' },
    { n: 'Diplomacy', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 189,
      d: 'Mediate between two sides; on a Success they’ll discuss options. Opposed by the side with the higher INT Mod.', r5: 'Advantage if you belong to neither side.', r10: 'Each side accepts consequences if it breaks the deal.' },
    { n: 'Dirty Fighting', kind: 'effect', for: ['Pugilism', 'Wrasslin’'], stat: null, check: 'Passive', pg: 180, fx: {},
      d: 'The target gains Woozy. On a Critical Fail, lose 1 Popularity.', r5: 'Also apply The Taint.', r10: 'Also apply Blinded.' },
    { n: 'Double Tap', kind: 'passive', stat: null, check: 'Passive', pg: 190,
      d: 'Declare it at the start of a round, then spend every Action attacking one target with the same weapon or Spell. Mark it on an Amazing Success or better.', r5: 'Your first Attack has Advantage.' },
    { n: 'Escape Plan', kind: 'passive', stat: null, check: 'Passive', pg: 191, magicOnly: true,
      d: 'Your HUD shows hidden doors and passages, unless better crafted or natural.', r5: 'See system-hidden displays and the Dungeon Locator.' },
    { n: 'Find Trap', kind: 'passive', stat: null, check: 'Passive', pg: 192, magicOnly: true,
      d: 'Traps within 5 ft appear on your HUD one second before they trigger.', r5: 'They appear up to 5 seconds before.', r10: 'Traps within 10 ft appear as you approach.' },
    { n: 'Gear Head', kind: 'utility', stat: 'int', check: CRAFT, pg: 192, limited: 'Race, Class or item only',
      d: 'Build high-performance engines (needs an Engine Stand on an Engineering Table). Each +5 ft Move is +1 bonus level.', r5: 'Add accessories to vehicles or build custom ones.' },
    { n: 'Herding Weapons', kind: 'attack', group: 'Reach', stat: 'str', check: 'Evade', pg: 182,
      atk: A('str', '1d4', 'str', 'Bludgeoning', '10 ft', 1, { twoHands: true, aif: 1 }), r5: '+1d4 base damage, and you may slide the target 5 ft.', r10: '+1d4 base damage, and you can make a 50 ft Sling attack.' },
    { n: 'Improvised Explosive Device', kind: 'utility', stat: 'int', check: CRAFT, pg: 193,
      d: 'Make bombs and traps from explosive material without a Sapper’s Table (Explosives Handling check to avoid mishaps).', r5: 'Crafting takes half the time.', r10: 'Your devices deal d10s instead of d6s.' },
    { n: 'Infusion', kind: 'utility', stat: 'int', check: CRAFT, pg: 194,
      d: 'Infuse a potion’s bonus into a consumable item (needs an Infusion Station).', r5: 'One potion infuses 2 items.', r10: 'One potion infuses 5 items.' },
    { n: 'Iron Stomach', kind: 'utility', stat: 'con', check: 'Unopposed', pg: 194,
      d: 'Eat a magic item, destroying it. On an Amazing Success or better, gain 1 permanent INT. Beware cursed items.', r5: 'On a Critical Hit, gain 1 more permanent INT.', r10: 'On a Standard Success or better, gain 1 permanent INT.' },
    { n: 'Lance', kind: 'attack', group: 'Reach', stat: 'str', check: 'Evade', pg: 182,
      atk: A('str', '1d12', 'str', 'Piercing', '10 ft', 1, { lim: 'Mounted only. Not with Attack of Opportunity or Zone of Control.' }), r5: '+1d12 base damage.', r10: '+1d12 base damage, +1 damage per 10 ft your mount moved this turn.' },
    { n: 'Leadership', kind: 'utility', stat: 'cha', check: 'Opposed (Int)', pg: 194,
      d: 'Coordinate two or more parties against a Boss; on a Success they have Advantage on their first Attack.', r5: 'Also works in group Quest Skill challenges, with a free Call a Play.' },
    { n: 'Lore', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 195,
      d: 'Know something about a neighborhood, its Mobs, or the locals.', r5: 'Identify the major factions in the area.', r10: 'Know the important local NPCs.' },
    { n: 'Pathfinder', kind: 'passive', stat: null, check: 'Passive', pg: 195, magicOnly: true,
      d: 'Your HUD map zooms out: its area multiplies by your Rank.', r5: 'Notified when near a saferoom or stairwell.', r10: 'See through your map while it’s open.' },
    { n: 'Rapier', kind: 'attack', group: 'Edged', stat: 'dex', check: 'Evade', pg: 178,
      atk: A('dex', '1d6', 'dex', 'Piercing', 'Melee', 1), r5: '+1d6 base damage.', r10: '+1d6 base damage, and a +1 Evade Buff.', r15: '+1d6 base damage, and a +1 Evade Buff.' },
    { n: 'Religion', kind: 'utility', stat: 'int', check: 'Unopposed', pg: 197,
      d: 'Know the basics about a god and its followers’ practices.', r5: 'Spot followers on sight, even hidden ones.' },
    { n: 'Riding', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 197,
      d: 'Keep control of a mount in action scenes. The controlling rider attacks at Disadvantage.', r5: 'Your mount gets +5 ft Move; no Disadvantage attacking while riding.' },
    { n: 'Ropework', kind: 'utility', stat: 'dex', check: 'Unopposed', pg: 197,
      d: 'Knots, climbing ropes and tying things up.', r5: 'Use it as an Attack at 10 ft against the target’s Evade.' },
    { n: 'Shield Block', kind: 'utility', stat: 'str', check: 'vs Mob to-hit', pg: 198,
      d: 'Interrupt with a shield: spend an Action per attack and roll against the Mob’s to-hit; on a Success take half damage before DR. Not against Area attacks.', r5: 'Also works against Spells and magical damage.', r10: 'On a Critical Hit, make a free Shield Bash as a melee Interrupt.' },
    { n: 'Smithing', kind: 'utility', stat: 'str', check: CRAFT, pg: 199,
      d: 'Craft mundane items, including armor and weapons without DR or bonuses.', r5: 'Craft items up to +5.', r10: 'Craft items up to +10.', r15: 'Crafting takes half the time.' },
    { n: 'Tattoo Artistry', kind: 'utility', stat: 'dex', check: CRAFT, pg: 200,
      d: 'Ink mundane tattoos; magical ones use the crafting rules.', r5: 'Tattoos up to +5.', r10: 'Tattoos up to +10.', r15: 'Crafting takes half the time.' },
    { n: 'Trap Engineer', kind: 'utility', stat: 'int', check: CRAFT, pg: 201,
      d: 'Craft traps on a Sapper’s Table with a Trap Module.', r5: 'Advantage when making non-explosive traps.', r10: 'Traps can trigger only on a chosen target.', r15: '+5 Splash at no extra Difficulty.' },
    { n: 'Zone of Control', kind: 'passive', stat: null, check: 'Passive', pg: 201,
      d: 'Once per round, when an enemy first enters a space next to you, spend an Action for an Interrupt Attack at Disadvantage. Needs a Reach weapon.', r5: 'No Disadvantage.', r10: 'The target is pushed 5 ft.' },
  ];
  const CORE_SPELLS = [
    S({ n: 'Tripper', passive: true, mana: 0, range: '30 ft Burst', cd: '5 hours', pg: 213,
      d: 'Snap your fingers and every movement, heat and weight-triggered trap in the area goes off. Must be imbued onto something you wear; traps with very specific triggers don’t fire.',
      r5: 'Burst radius grows by your INT.', r10: 'Burst radius grows by your INT again.', r15: 'Burst radius grows by your INT again, and all damage taken counts as Splash (half damage).' }),
    S({ n: 'Air Buddy', passive: true, mana: 12, range: 'Self', pg: 202, fav: 'Mage', d: 'Launch yourself up to 10 × INT Mod ft; land safely on solid ground, otherwise you fall.', r5: 'Bring one willing target up to your size.' }),
    S({ n: 'Bad Faith', stat: 'cha', mana: 10, range: '40 ft', pg: 203, fav: 'Cleric', atk: A('cha', '1d8', 'cha', 'Necrotic', '40 ft', 1), d: 'An unholy presence attacks a victim’s body and soul.', r5: '+1d8 base damage, +5 ft Splash.', r10: '+1d8 base damage, and all Buffs on the victim end.' }),
    S({ n: 'Bang Bro', passive: true, mana: 5, range: '5 ft', dur: '5 min + 1 min per Rank', cd: '15 min', pg: 203, d: 'Enchant a weapon you hold: +2 mixed Fire and Electric damage.', r5: '+1d6 Fire and Electric damage.', r10: '+1d6 more; on an Amazing Success the target is Burned.' }),
    S({ n: 'Clockwork Triplicate', passive: true, mana: 26, range: '5 ft', dur: '1 min per Rank', pg: 203, d: 'Split your pet or minion into three, each with all its abilities; commanding them takes Animal Handling checks.', r5: 'Lasts 2 minutes per Rank.', r10: 'Lasts 3 minutes per Rank.' }),
    S({ n: 'Earworm', stat: 'cha', mana: 6, range: '30 ft', cd: 'Once per round', pg: 204, fav: 'Bard', atk: A('cha', '1d6', 'cha', 'Sonic', '30 ft', 1), d: 'Sing a terrible song at a victim’s ears.', r5: '+1d6 base damage.', r10: '+1d6 base damage, and the target is Queasy.' }),
    S({ n: 'Fear', mana: 3, range: '25 ft', pg: 204, d: 'A non-Boss Mob of half your Level or less: on a Standard Success it loses its DEX Mod for the combat; better results drive it off. Scary Mobs are immune.', r5: '+5 ft Blast radius.', r10: '+5 ft Blast; on a Critical Hit, targets are Paralyzed.' }),
    S({ n: 'Grand Illusion', mana: 7, range: '40 ft', dur: '2 min', cd: '15 min', pg: 205, d: 'Create an illusion; one INT-Opposed check against everyone who sees it.', r5: 'Believers gain Woozy (or similar).', r10: 'Believers also gain Queasy (or similar).' }),
    S({ n: 'Heal Critter', passive: true, interrupt: true, mana: 8, range: '30 ft', pg: 206, d: 'Heal a pet or minion to 100% Health Bar.', r5: 'Also mends a Minor Injury.', r10: 'Also mends a Major Injury.' }),
    S({ n: 'Heal Self', passive: true, interrupt: true, mana: 1, range: 'Self', pg: 206, d: 'Heal yourself 1d4 Health Bar slots.', r5: 'Heal 1d6 slots and mend a Minor Injury, Poison or Disease.', r10: 'Heal 2d6 slots and mend a Major Injury.' }),
    S({ n: 'Holy Aura', stat: 'cha', mana: 7, range: '5 ft Burst', cd: 'Once per round', area: true, pg: 207, fav: 'Cleric, Paladin', atk: A('cha', '1d4', 'cha', 'Holy', '5 ft Burst', 1), d: 'Your deity’s essence burns only the enemies around you.', r5: '+1d4 base damage; undead Mobs take double damage.', r10: '+1d4 base damage, +5 ft Burst.' }),
    S({ n: 'Hot Stuff Aura', passive: true, mana: 8, range: '5 ft Burst', dur: '2 rounds', cd: '5 min', pg: 207, fav: 'Bard', d: 'A shield against all damage: CHA Mod Health Bar slots with 2 in each (Core p.207 for who else it covers).', r5: '4 in each slot.', r10: '+5 ft Burst, 6 in each slot.' }),
    S({ n: 'Icicles', mana: 19, range: '60 ft', pg: 207, atk: A('int', '1d12', 'int', 'Ice', '60 ft', 1), d: 'Ice shards fly from your palms.', r5: '+1d12 base damage.', r10: '+1d12 base damage, and the target gains Stiff Legs.' }),
    S({ n: 'Intimate Touches', passive: true, mana: 8, range: '5 ft', pg: 208, fav: 'Cleric, Paladin', d: 'Lay hands on a target (can be you): it heals Health Bar slots equal to your CHA Mod. Not an Interrupt.', r5: 'Also heals a Minor Injury.', r10: 'Also heals a Major Injury.' }),
    S({ n: 'Mind Tickle', stat: 'cha', mana: 2, range: '40 ft', aif: 2, pg: 208, fav: 'Cleric', atk: A('cha', '1d2', 'cha', 'Psychic', '40 ft', 1, { aif: 2 }), d: 'Give the target a small headache.', r5: '+1d2 base damage.', r10: '+1d2 base damage, and the target is Sore as Shit.' }),
    S({ n: 'Minion Army', mana: 50, range: '50 ft Burst', dur: '2 min', cd: '5 hours', pg: 209, d: 'Mind control on Mobs with INT 2+ in the burst; 5-minute casting time, and you can’t move while casting (Core p.209).', r5: 'Casting takes 4 minutes; lasts 5 minutes.' }),
    S({ n: 'Nature’s Breath', passive: true, interrupt: true, mana: 6, range: '5 ft', pg: 209, fav: 'Druid', d: 'Heal a target (or yourself, a pet or a minion) Health Bar slots equal to a Nature’s Breath Rank die roll.', r5: 'Add 1 to the roll.', r10: 'Add 1, and remove a Minor Injury.' }),
    S({ n: 'Oakhide', passive: true, mana: 5, range: 'Self', dur: '2 min', cd: '10 min', pg: 209, fav: 'Druid', d: 'Your skin turns to wood: +2 DR for the duration.', r5: '+2 more DR; lasts 3 minutes.', r10: '+2 more DR, and you can target party members.' }),
    S({ n: 'Paladin’s Smite', stat: 'cha', mana: 11, range: '30 ft', pg: 209, fav: 'Paladin', atk: A('cha', '1d8', 'cha', 'Holy', '30 ft', 1), d: 'A torrent of divine wrath at one foe.', r5: '+1d8 base damage.', r10: '+1d8 base damage, and the target gains Take Down.' }),
    S({ n: 'Panty Dropper', stat: 'cha', mana: 10, range: '10 ft', dur: '2 min or until you finish', cd: '5 min', pg: 209, fav: 'Bard', d: 'INT-Opposed check against a non-Boss target, even in combat; on a Success the target is smitten with you (Core p.209).', r5: 'Lasts 5 minutes.', r10: 'Lasts 10 minutes.' }),
    S({ n: 'Ping', passive: true, mana: 5, range: '1 mile Burst', cd: '5 min', pg: 210, d: 'An audible ping marks the distance and location of non-crawler Mobs around you, even beyond your map.', r5: 'If you know Fear, cast it free on every eligible Mob in range.' }),
    S({ n: 'Rise, Dead Minion!', mana: 10, range: '30 ft', dur: '1 round', pg: 211, fav: 'Necromancer', atk: A('int', '1d8', 'int', 'Necrotic', '30 ft', 0), d: 'A skeleton rises to make one melee attack on your foe, then collapses into difficult terrain.', r5: 'The skeleton attacks twice.', r10: 'The skeleton is Large with a 10 ft reach.' }),
    S({ n: 'Rootfoot', mana: 5, range: '30 ft', dur: '2 rounds', pg: 211, fav: 'Druid', d: 'Roots hold a victim up to Medium size (Held); your Rank sets the escape Difficulty.', r5: 'Targets up to Large; lasts 3 rounds.' }),
    S({ n: 'Solsplash', stat: 'con', mana: 13, range: '30 ft', pg: 212, fav: 'Druid', atk: A('con', '1d8', 'con', 'Fire', '30 ft', 1), d: 'Concentrated “sunlight” burns the victim and those around it.', r5: '+1d8 base damage, +5 ft Splash.', r10: '+1d8 base damage, +10 ft Splash.' }),
    S({ n: 'Turn Undead', mana: 9, range: '10 ft Cone', dur: '3 rounds', cd: '5 min', pg: 213, fav: 'Bard, Cleric, Paladin', d: 'One CHA-Opposed check against the undead Mobs in the cone; on a Success they flee. Not against Bosses.', r5: '+5 ft Cone; lasts 5 rounds.' }),
    S({ n: 'Twinkle Toes', passive: true, mana: 2, range: '5 ft', pg: 213, d: 'A pet or minion has Move ×2 for seconds equal to your INT.', r5: 'Move ×3.', r10: 'Move ×4.' }),
    S({ n: 'Vine Porn', stat: 'con', mana: 3, range: '20 ft', aif: 1, pg: 213, fav: 'Druid', atk: A('con', '1d4', 'con', 'Piercing', '20 ft', 1, { aif: 1 }), d: 'Vines burst up to rip and smack the target.', r5: '+1d4 base damage.', r10: '+1d4 base damage; Armor-Piercing (ignores DR).' }),
    S({ n: 'Wall of Fire', passive: true, mana: 15, range: '30 ft', dur: '2 rounds', pg: 214, d: 'A 30 × 7 × 2 ft wall of fire: 1d2 Fire per foot passed through, and Burned.', r5: '+1d2 base damage; the wall can be a ring.' }),
    S({ n: 'Water Breathing', passive: true, mana: 2, range: 'Self', dur: 'INT × 3 seconds', pg: 214, d: 'Breathe underwater.', r5: 'Cast it on others within 5 ft.', r10: 'Targets have Advantage on Swimming checks.' }),
    S({ n: 'Web', mana: 6, range: '20 ft Cone', dur: '2 rounds', pg: 214, d: 'Sticky webbing: one Spell Attack check against each creature’s Evade in the cone, friend or foe; on a Success it is Held. Your Rank sets the escape Difficulty.', r5: '+5 ft Cone; lasts 5 rounds.' }),
    S({ n: 'Wilbur’s Slow-Build Fireblast', mana: 60, range: '50 ft', pg: 214, atk: A('int', '1d8', 'int', 'Fire', '50 ft', 1), d: 'Hold a ring of fire on your finger until you release it; the target is Burned. One ring at a time.', r5: '+1d8 base damage, and +1d8 Fire for each full day you hold it.' }),
  ];
  CORE_SKILLS.forEach((s) => { s.core = true; s.book = 'Core'; });
  CORE_SPELLS.forEach((s) => { s.core = true; s.book = 'Core'; s.check = s.atk ? 'Evade' : 'Passive'; });
  SKILLS.push(...CORE_SKILLS); SPELLS.push(...CORE_SPELLS);
  // d10 / d15: the Rank 10 and 15 Upgrades that add another base die
  const CORE_DICE = { 'Rapier': [1, 1], 'Lance': [1, 0], 'Herding Weapons': [1, 0], 'Bad Faith': [1, 0], 'Earworm': [1, 0], 'Holy Aura': [1, 0], 'Icicles': [1, 0], 'Mind Tickle': [1, 0], 'Paladin’s Smite': [1, 0], 'Solsplash': [1, 0], 'Vine Porn': [1, 0] };
  Object.keys(CORE_DICE).forEach((n) => { const s = SKILLS.concat(SPELLS).find((x) => x.n === n); if (s && s.atk) { s.atk.r10 = CORE_DICE[n][0]; if (CORE_DICE[n][1]) s.atk.r15 = CORE_DICE[n][1]; } });

  // AI Favor ratings of attack Skills and Spells (Core ch.4, pp.177–213). Used when making a Third Floor crawler (Core p.115).
  const AI_FAVOR = {
    'Slice Attack': [1, 177], 'Improvised Weapons': [1, 178], 'Dagger': [1, 178], 'Foot Soldier': [1, 179, true], 'Noggin Nocker': [1, 179, true],
    'Pugilism': [2, 179, true], 'Unarmed Combat': [1, 179], 'Wrasslin’': [1, 179, true], 'Shuriken': [1, 182], 'Slingshot': [2, 182], 'Herding Weapons': [1, 182],
    'Dirt Clod': [2, 204], 'Fire Fingers': [1, 205], 'Frost Scar': [1, 205], 'Magic Missile': [1, 208], 'Mind Tickle': [2, 208], 'Shock Treatment': [2, 212],
    'Soul Collector': [1, 212], 'Vine Porn': [1, 213],
  };
  // Merge Rank 10 / 15 text onto each skill and spell (r10 / r15), and the extra dice onto atk (atk.r10 / atk.r15)
  [SKILLS, SPELLS].forEach((list) => list.forEach((s) => {
    const u = UP_10_15[s.n];
    if (!u) return;
    s.r10 = u.r10; s.r15 = u.r15;
    if (s.atk) { if (u.d10) s.atk.r10 = u.d10; if (u.d15) s.atk.r15 = u.d15; }
  }));
  [SKILLS, SPELLS].forEach((list) => list.forEach((s) => {
    const f = AI_FAVOR[s.n];
    if (f) { s.favor = f[0]; s.favorPg = f[1]; if (f[2]) s.favorIf = 'only if no Damage Effect is used'; }
  }));

  const HOTLIST_PRESETS = {
    'Heal Spell': { kind: 'spell', spell: 'Heal' },
    'Healing Potion': { kind: 'potion', heal: 5 },
    'Standard Mana Potion': { kind: 'potion', manaFull: true },
  };

  const DCC = {
    STATS, STAT_MODS, RANK_DICE, RANK_CAP, SKILLS, SPELLS, BACKGROUNDS, STARTING_SPELLS, HAND_TO_HAND, WEAPON_GROUPS,
    SIZES, TRAUMAS, LOOSE_ENDS, REGRETS, DEBUFFS, DEGREES, DIFFICULTY, LEVEL_SOURCES, GEAR_SLOTS, HOTLIST_PRESETS, BUFFS, DAMAGE_TYPES,
    CRAWLER_NO_RANGE: [500000, 12900000],
    RANK_SCALE, RANK_DIE_AT_5, UPGRADE_RANKS,
  };
  DCC.byName = {};
  SKILLS.concat(SPELLS).forEach((s) => { DCC.byName[s.n.toLowerCase()] = s; });
  DCC.find = (n) => (n ? DCC.byName[String(n).toLowerCase().replace(/'/g, '’')] || DCC.byName[String(n).toLowerCase()] : null);

  root.DCC = DCC;
  if (typeof module !== 'undefined') module.exports = DCC;
})(typeof window !== 'undefined' ? window : globalThis);
