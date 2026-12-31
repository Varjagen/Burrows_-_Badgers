# Changelog

Entries before v26.89 live in CONTRACT.md (section 11, newest first). From
v26.89 each release is summarised here as well; CONTRACT.md keeps the detail.

## v26.158 - Items, weapons and armour under the 2024 rules

Ruleset R12b. Detail in CONTRACT 11ox.

### Added
- **2024 weapons.** The SRD 5.2.1 Lance, Trident, Warhammer and War Pick
  (their dice, weight or properties differ from SRD 5.1's), and the Musket
  and Pistol. A 2024 table's armoury lists them; a 2014 table keeps the SRD
  5.1 ones and the Net.
- **2024 gear.** The SRD 5.2.1 Rope (5 lb.), Firearm Bullets and Cloak of
  Elvenkind (every Stealth check, no hood).
- **Drinking a potion takes a Bonus Action** at a 2024 table, and an action
  at a 2014 one. The sheet's Use button and the Actions drawer spend it.

### Changed
- Every other built-in weapon, armour, magic item and SRD item is one record
  for both rulesets. Items the app models in its own way (Boots of Speed,
  Headband of Intellect, Thieves' Tools, Sentinel Boots and others) are
  labelled as this setting's own, for both.
- A copy of an item or weapon a character carries names its edition, so the
  host refuses a player's 2024-only gear at a 2014 table.
- Drinking a Potion of Healing from the sheet now spends the action in
  combat (it spent nothing before).
- Settings no longer lists items as still on 2014; the switch report names
  the potion rule.

## v26.157 - Monsters under the 2024 rules

Ruleset R12a. Detail in CONTRACT 11ow.

### Added
- **25 SRD 5.2.1 stat blocks.** The 2024 Goblin Warrior, Commoner, Guard,
  Bandit, Wolf, Skeleton, Zombie, Priest, Cat, Eagle, Boar, Elk and Mule,
  and the twelve familiar forms. A 2024 table's bestiary lists them; a 2014
  table keeps the SRD 5.1 ones.
- **Initiative scores.** At a 2024 table the initiative tracker lets the GM
  give creatures their Initiative score (10 + modifier) instead of a roll.
  Stat blocks show "+2 (12)".
- **Gear** on the stat block, for the GM only.
- **Uses in a lair.** A stat block can hold its Legendary Action and
  Legendary Resistance uses in a lair, used while "In its lair" is ticked.

### Changed
- Map objects, campaign NPCs and animals named in neither SRD fit both
  rulesets, so a 2024 table still lists them.
- Wild Shape offers the druid's own edition of a beast.
- The bestiary card names the SRD a stat block comes from.
- At a 2024 table, Settings lists "Items, weapons and armour" as still on
  2014.

## v26.156 - 3rd level spells, both editions

Spell plan PR 10c. Detail in CONTRACT 11ov.

### Added
- **Every 3rd level spell of both SRDs.** 42 spells: 16 are one record for
  both rulesets, the others have a 2014 record and a 2024 record. The
  library grows from 233 to 293 records.
- **Costly components** for Revivify, Glyph of Warding, Nondetection, Magic
  Circle and Clairvoyance.

### Fixed
- Three spell descriptions ended with a heading of the SRD text.
- Continual Flame and Nondetection (2014) now ask for their costly
  component.

### Changed
- **At a 2024 table**, spells of level 4 and up are still the 2014 ones,
  labelled; Settings says "Spells of levels 4 to 9".

## v26.155 - 2nd level spells, both editions

Spell plan PR 10b. Detail in CONTRACT 11ou.

### Added
- **Every 2nd level spell of both SRDs.** 58 spells: 21 are one record for
  both rulesets, the others have a 2014 record and a 2024 record. The
  library grows from 151 to 233 records, each written from its SRD entry.
- **Spiritual Weapon and Flame Blade add the caster's modifier** to their
  damage, as printed. The spell card says "+ spellcasting modifier"; the
  cast shows the number.
- **Costly components** for Magic Mouth, Warding Bond (two rings), Arcane
  Lock, Augury and Continual Flame.
- **Blur works from the sheet's Cast button**: attacks against the caster
  have disadvantage while it lasts.

### Changed
- **The 2024 healing spells heal any creature.** SRD 5.2.1 drops "no
  effect on undead or constructs": Cure Wounds, Healing Word and Prayer of
  Healing heal them at a 2024 table. Prayer of Healing 2024 adds no
  modifier.
- **At a 2024 table**, spells of level 3 and up are still the 2014 ones,
  labelled; Settings says "Spells of levels 3 to 9".

## v26.154 - Cantrips and 1st level spells, both editions

Spell plan PR 10a. Detail in CONTRACT 11ot.

### Added
- **Every cantrip and 1st level spell of both SRDs.** 84 spells: 33 are one
  record for both rulesets, where SRD 5.1 and SRD 5.2.1 agree; the others
  have a 2014 record and a 2024 record. The library grows from 52 to 151
  records. Each record is written from its SRD entry, and its description
  is the printed text.
- **False Life and Spare the Dying do what they say.** False Life gives
  its temporary hit points when cast (the larger pool stays); Spare the
  Dying makes a creature at 0 hit points stable.
- **The GM is told what to apply.** A clause the engine does not run goes
  to the GM, in one line, when the spell is cast. Players do not see it.
- **Costly components.** The item builder marks an item as a spell
  component (a pearl, a diamond, incense, ink, a holy symbol, holy water)
  with what it is worth, so Identify or Chromatic Orb can be cast with it.

### Changed
- **One spell per name in the library.** It shows the version for your
  character's ruleset, else the table's; the GM's "Show other edition"
  shows both. At a 2024 table, spells of level 2 and up are still the
  2014 ones, labelled, and Settings lists them as still on 2014.
- **A long casting time in the spell dock.** Identify says "1 minute" and
  Find Familiar "1 hour", not "action".

### Checked
- Every built-in spell against its SRD entry (191 checks). Thirteen of the
  older built-ins already differed from SRD 5.1 (class lists from outside
  the SRD, Darkness's somatic component, a range convention); they are
  listed, not changed.

## v26.153 - The spell editor

Spell plan PR 9. Detail in CONTRACT 11os.

### Added
- **The spell editor.** The spell form is replaced by an editor that edits
  the v3 blocks directly, in five cards that open and close: Casting,
  Targets and area, Resolution, Effects and Costs, with GM notes below for
  the GM only. Effects are added from a list of eleven kinds (damage,
  healing, condition, modifier, push, hazard, zone, summon, teleport, life
  steal, text), each row folded to one line, with Up, Down and Remove.
- **A summary that stays in view.** One paragraph says what the spell does
  as the engine will run it, and a second line lists each step handed to
  the GM.
- **Problems where they are.** Each card shows what to fix (an error) and
  what to check (a warning). A spell with errors is refused; one with
  warnings saves.
- **Six templates.** Single-target attack, save for half in an area, buff,
  control with a repeat save, zone and summon, from "Build from a
  template" in the spellbook.
- **Make the other version.** The GM can copy a spell as the other
  ruleset's version, as homebrew, placed after the original.
- **Preview on map.** The GM sees a spell's area at the caster's token,
  can change its size and turn it, and Done goes back to the sheet. A
  preview casts nothing and leaves nothing on the map.

### Changed
- **GM notes on a spell are the GM's.** They are no longer sent to
  players, and the host keeps its own notes when a player saves the
  spellbook.
- **Teleport is an effect kind.** A spell with a teleport effect resolves
  with the teleport resolver from its effect; Misty Step's record is
  unchanged.
- **The phone layout** of the editor: one column from 640px down, 44px
  controls.

### Coverage
- A target for SRD 5.2.1 spells: 265 of 339 automated, or automated with a
  GM step (the SRD 5.1 target stays 247 of 319).

### Corrected
- REMAINING-ISSUES 2 said the Magic Missile picker could not choose one
  creature twice. It can, since v26.105 (CONTRACT 11mw).

## v26.152 - The 2024 subclasses

Ruleset plan R11. Detail in CONTRACT 11or. Checked against SRD 5.2.1,
Classes (the subclass of each class section), quoted in
`tests/subclasses-2024.test.js`.

### Added
- **The 12 SRD 5.2.1 subclasses.** Path of the Berserker, College of Lore,
  Life Domain, Circle of the Land, Champion, Warrior of the Open Hand, Oath
  of Devotion, Hunter, Thief, Draconic Sorcery, Fiend Patron and Evoker, at
  level 3 for a 2024 character. Of 58 features, 21 are applied by the app,
  11 partly and 26 by the table; each is labelled on the sheet.
- **Always-prepared spells.** The Life Domain, Oath of Devotion, Draconic
  and Fiend spell tables, by class level. They count against no column,
  need no preparing, and are on the character's spell list. The Spells tab
  lists them, each with Add when the library has it.
- **Circle of the Land.** The land (arid, polar, temperate or tropical) is
  chosen on the Features tab after a Long Rest; it sets the circle spells
  and, from Druid 10, Nature's Ward's Resistance (with immunity to
  Poisoned). Land's Aid is in the action list: a Wild Shape use, a
  Constitution save against 2d6 necrotic damage for the creatures chosen,
  and 2d6 hit points for one of them (3d6 at Druid 10, 4d6 at 14). Natural
  Recovery comes at Druid 6 and recovers slots from the action list.
- **Other rules the app applies:** Improved and Superior Critical (19 and
  18), Remarkable Athlete's Initiative Advantage, Additional Fighting
  Style, Heroic Warrior and Heroic Rally at the start of the turn, Defy
  Death, Mindless Rage and Aura of Devotion's immunities, Sacred Weapon with
  the Attack action for 10 minutes, Wholeness of Body as a Bonus Action
  with the Martial Arts die, Draconic Resilience (10 + DEX + CHA, the
  Sorcerer level in hit points), Elemental Affinity, Fiendish Resilience
  (chosen on the Features tab), Second-Story Work, four attunement slots,
  Empowered Evocation and Magical Discoveries.

### Changed
- A 2024 class offers its 2024 subclass instead of the 2014 ones. A 2024
  character that took a 2014 subclass before keeps it, read as the 2014
  record.
- A 2014 character keeps the 2014 subclasses at any table.
- Settings and the switch dialog no longer list classes and subclasses as
  still on 2014. A player of a 2024 character is refused a 2014-only class
  or subclass; the GM is not.

## v26.151 - The 2024 caster classes

Ruleset plan R10. Detail in CONTRACT 11oq. Checked against SRD 5.2.1,
Classes (the Bard, Cleric, Druid, Sorcerer, Warlock and Wizard), quoted in
`tests/casters-2024.test.js`.

### Added
- **The 2024 Bard, Cleric, Druid, Sorcerer, Warlock and Wizard.** A
  character at a 2024 table gets the SRD 5.2.1 tables: the Prepared Spells
  and Cantrips columns, the Channel Divinity, Wild Shape, Sorcery Points and
  Eldritch Invocations columns, subclasses at level 3, and the Epic Boon at
  19. Of 66 features, 37 are applied by the app, 17 partly and 12 by the
  table; each is labelled on the sheet and in the level panel.
- **Wild Shape (2024).** A Bonus Action. The druid keeps its own hit points
  and gains temporary hit points equal to its Druid level; the beast's
  physical scores, AC, speeds and attacks replace the druid's. Forms come
  from the Beast Shapes table (4 at CR 1/4, 6 at CR 1/2, 8 at CR 1 with
  flying), and a form is learned the first time it is taken. The sheet lists
  the known forms, each with Forget. At 0 hit points the form ends.
- **Wild Companion and Wild Resurgence.** Wild Companion spends a spell slot
  or a Wild Shape use to cast Find Familiar (the GM places it). Wild
  Resurgence trades a slot for a use when none is left, once a turn, and a
  use for a level 1 slot once per Long Rest.
- **Other rules the app applies:** Divine Order and Primal Order (armour
  and weapon training, the extra cantrip, Wisdom on the checks), Divine
  Spark, Turn Undead (Frightened and Incapacitated) with Sear Undead,
  Potent Spellcasting, Magical Secrets, Ritual Adept, Scholar, the
  minimum Sorcerer level for each created slot, Heightened Spell at 2 points
  and Twinned Spell at 1, Magical Cunning and Eldritch Master, and the
  pacts as invocations.

### Changed
- A Bard, Sorcerer or Warlock at 2024 changes its prepared list only on
  gaining a level, so the app keeps it as the spells it knows and the sheet
  calls it Prepared.
- A 2014 character keeps the 2014 class at any table. The 2024 classes still
  offer their 2014 subclasses, labelled, until R11.

## v26.150 - The 2024 martial classes

Ruleset plan R9. Detail in CONTRACT 11op. Checked against SRD 5.2.1,
Classes (the Barbarian, Fighter, Monk, Paladin, Ranger and Rogue), and
Character Creation, "Multiclassing", quoted in `tests/classes-2024.test.js`.

### Added
- **The 2024 Barbarian, Fighter, Monk, Paladin, Ranger and Rogue.** A
  character at a 2024 table gets the SRD 5.2.1 tables: Rages (one back on a
  Short Rest), Second Wind uses, the Martial Arts die from 1d6 to 1d12, Focus
  Points, Unarmored Movement to +30 ft, Channel Divinity, Favored Enemy, the
  Sneak Attack column, and the Epic Boon at 19. Of 105 features, 55 are
  applied by the app, 21 partly and 29 by the table; each is labelled on the
  sheet and in the level panel.
- **Paladin and Ranger cast from level 1** with the 2024 slot table and the
  Prepared Spells column; a 2024 Ranger prepares its spells. A multiclass
  counts half their levels rounded up.
- **New rules the app applies:** Feral Instinct (advantage on initiative),
  Indomitable's bonus equal to the Fighter level, Primal Champion and Body and
  Mind (+4, to 25), Disciplined Survivor and Slippery Mind (save
  proficiencies), Feral Senses (blindsight 30 ft), and pools that give back
  one use on a Short Rest.

### Changed
- The spells-known, cantrips-known and prepared tables live on each class
  record, of both editions. 2014 numbers are unchanged.
- A 2014 character keeps the 2014 class tables at a 2024 table. Until R10 a
  2024 character's caster class is the 2014 one, labelled, and until R11 the
  2024 classes offer their 2014 subclasses, labelled.

## v26.149 - Character origins (2024)

Ruleset plan R8. Detail in CONTRACT 11oo. Checked against SRD 5.2.1,
Character Origins, Feats and Character Creation, quoted in
`tests/origins-2024.test.js`.

### Added
- **The nine 2024 species.** Dragonborn, Dwarf, Elf, Gnome, Goliath,
  Halfling, Human, Orc and Tiefling, with their lineages and ancestries
  (Draconic Ancestors, Elven Lineages, Gnomish Lineage, Giant Ancestry,
  Fiendish Legacies), size, speed, darkvision and traits. 22 traits are
  applied by the app (Dwarven Toughness, Gnomish Cunning, Resourceful,
  Breath Weapon and the per-rest uses among them); 11 are labelled for the
  table.
- **The four 2024 backgrounds.** Acolyte, Criminal, Sage and Soldier: three
  abilities to raise (+2/+1 or +1/+1/+1, none above 20), an Origin feat,
  two skills, a tool, and equipment or 50 GP.
- **The 17 SRD 5.2.1 feats in four categories** (Origin, General, Fighting
  Style, Epic Boon), with prerequisites, Repeatable, choices and uses. The
  class Fighting Style feature offers the Fighting Style feats at a 2024
  table, and an Ability Score Improvement can be +2, +1/+1 or a feat.
- **Languages at creation (2024):** Common and two standard languages.
  Common Sign Language, Druidic and Thieves’ Cant join the language list
  at a 2024 table.
- **The builder offers the 2024 path** at a 2024 table: species and its
  choices, a Human's Versatile feat, the background's abilities and Origin
  feat, a Soldier's gaming set, and the languages. The sheet shows the
  species block and a feats list; the level panel takes a feat.

### Changed
- A character's build reads its own ruleset: a 2014 character at a 2024
  table keeps the 2014 Alert, Acolyte and Great Weapon Fighting reroll.
- Species, backgrounds and feats no longer fall back to the 2014 records at
  a 2024 table. The seven Burrows & Badgers backgrounds (2014 shape) are
  hidden there unless the GM shows the other edition.

### Fixed
- Taking an Ability Score Improvement from the sheet's level panel raised
  no score; it does now.

## v26.148 - Light and hazards

Spell plan PR 8. Detail in CONTRACT 11on. Both rulesets.

### Added
- **Spells shed light.** Produce Flame's flame lights 10 ft bright and
  10 ft more dim while it is held; each creature outlined by Faerie Fire
  sheds dim light 10 ft until the spell ends; Moonbeam's beam is dim light.
  The light counts for hiding and seeing, and players see it.
- **Wall of Fire burns on one side.** The caster picks the side when
  placing it (left or right of a wall, inside or outside a ring); a
  creature ending its turn within 10 ft of that side takes the damage. The
  GM can switch the side from the hazard list.

### Fixed
- **Spirit Guardians slows.** A creature in its zone moves at half speed
  unless spared. Only the older scheduled form of the spell slowed anyone.
- **An upcast zone keeps its dice.** A Moonbeam cast with a 4th-level slot
  left a 2d10 beam; it is 4d10 now.
- **Wall of Fire follows SRD 5.1:** half damage on a successful save when
  it appears, and no save against the wall's own damage after that.
- **A light that is only dim** no longer makes its own square bright.
- **A refused area cast resolves nothing.** When the host refused a
  player's area spell (its action already spent), the area was still sent
  to the GM's resolver, so it dealt damage and left its zone for free.
  Found in the browser check for this release.

## v26.147 - Delete from the roster

Detail in CONTRACT 11om.

### Fixed
- **The roster can delete an entity again.** Each roster card has a ✕
  Delete button beside the sheet button (shown on hover, keyboard focus or
  when the card is selected, like the other card buttons). It asks first,
  then removes the entity and all of its tokens. Since v26.97 the only
  Delete was on the character sheet's GM tab.

## v26.146 - Weapon mastery (2024)

Ruleset plan R7. Detail in CONTRACT 11ol. 2024 tables only; a 2014 table
offers no mastery, as before.

### Added
- **Every weapon has its mastery property**, from the SRD 5.2.1 weapon
  tables (the Net has none). A magic or renamed weapon uses its base
  weapon's; a homebrew weapon can carry its own.
- **Choosing masteries on the character sheet.** A Barbarian, Fighter,
  Paladin, Ranger or Rogue at a 2024 table picks weapon kinds in the Combat
  section, as many as the class table allows (a Fighter 3 to 6, a Barbarian
  2 to 4, the others 2). A Barbarian picks melee weapons only, a Rogue only
  weapons it is proficient with. After a long rest a Barbarian or Fighter
  may change one choice, the others all of them. The GM can set any choice
  and override the count.
- **The eight properties on the attack screen.** Push, Topple (with the save
  DC), Slow and Cleave are buttons after a hit, Graze after a miss. Sap and
  Vex apply by themselves when the hit lands. Nick makes the Light extra
  attack part of the Attack action, once a turn. Each attack uses one
  property at most.

### Changed
- **Settings and the switch report list what is still on 2014** as content
  (species, backgrounds and feats; classes and subclasses; monsters and
  items) now that every 2024 procedure is built.

## v26.145 - Forced movement

Spell plan PR 7. Detail in CONTRACT 11ok. Both rulesets.

### Added
- **Thunderwave pushes.** A creature that fails its save is pushed 10 ft
  away from the caster, applied after the damage, and the log says how far.
  It was a GM step.
- **One forced-movement plan** moves a creature straight away from, or
  toward, a point in 5-ft steps. It stops before a wall or a hostile
  creature, passes through an ally's space without ending in it, costs the
  creature no movement and provokes no opportunity attack. Spells can carry
  it as a `push` rider (with `direction: 'toward'` for a pull).

### Fixed
- **A shove no longer pushes a creature through a wall.** The push checked
  creatures in the way, but not walls; the push picker agrees now too.
- **Repelling Blast pushes up to 10 ft.** It used to refuse the whole push
  when the 10-ft square was blocked; now it goes as far as the way is clear.

## v26.144 - The quick action row follows the rules

Detail in CONTRACT 11oj. Both rulesets.

### Fixed
- **Hide from the turn-resources row rolls Stealth.** A player's Dodge,
  Disengage, Hide and the rest in that row now ask the host, which checks
  and spends the action, instead of marking the slot and the condition
  themselves. Hide, from that row or the GM's, goes through the same Hide
  action as the drawer: a Stealth roll, and at a 2024 table the DC 15 and
  Invisible. It used to hide a creature with no roll.

## v26.143 - The 2024 actions

Ruleset plan R6. Detail in CONTRACT 11oi. Nothing changes at a 2014 table.

### Added (2024 tables)
- **Grapple and shove are Unarmed Strike options.** The target makes a
  Strength or Dexterity save (its choice; the better one by default)
  against 8 + your Strength modifier + Proficiency Bonus. Escaping is a
  Strength (Athletics) or Dexterity (Acrobatics) check against the same DC.
  The preview and the sheet's escape buttons say so.
- **Hide** needs a DC 15 Stealth check and no enemy seeing you past less
  than three-quarters cover. Hidden, you are Invisible; the check is the DC
  to find you, and one enemy finding you ends it.
- **Search** offers Insight, Medicine, Perception and Survival.
- **Study** (an Intelligence check by area of knowledge) and **Influence**
  (a check against 15 or the creature's Intelligence, with advantage on a
  Friendly creature and disadvantage on a Hostile one) are new actions. The
  GM sets a creature's Attitude on its sheet; players are not sent it.
- **Help** with a check names one of your proficiencies, and only that
  skill gains advantage.
- The action drawer calls Cast a Spell the **Magic** action and Use an
  Object **Utilize**, with the 2024 descriptions.
- The 2024 ruleset no longer lists grapple or hiding as following 2014.

## v26.142 - Counterspell, and Produce Flame held

Spell plan PR 6e (effects). Detail in CONTRACT 11oh.

### Added
- **Counterspell in combat.** When a creature casts a spell and a hostile
  creature that can see it, within 60 ft, with its reaction and a slot, has
  Counterspell prepared, the casting waits and the GM is asked: pick the
  slot, then "Counter it" or "Let it be cast". A spell of 3rd level or lower
  (or the slot's level or lower) fails; a higher one fails on a spellcasting
  check against DC 10 + its level, shown in the log. A countered spell still
  costs its caster the slot and the action. The caster's player sees that
  the spell waits on the GM.
- **Produce Flame stays in your hand.** Casting it holds the flame for 10
  minutes. "Hurl the flame" in the cast panel makes the ranged spell attack
  at a creature within 30 ft and ends the spell: part of the casting on the
  turn it was cast, your action on a later turn.

, and Blight against plants

Spell plan PR 6d (effects). Detail in CONTRACT 11og.

### Added
- **Dispel Magic works on a creature.** Each spell on it of 3rd level or
  lower (or the slot's level or lower) ends; for a higher one the caster
  rolls a spellcasting check against DC 10 + its level, and the log shows
  each result. It covers conditions, stat changes and roll modifiers from
  spells, Mage Armor and Aid. A spell ends on that creature only; when
  nothing of it is left, its caster stops concentrating.
- **Blight against a plant creature** deals maximum damage, and the save
  has disadvantage. The attack screen says why.

## v26.140 - Vampiric Touch again, and what spells leave behind

Spell plan PR 6c (effects). Detail in CONTRACT 11of.

### Added
- **Vampiric Touch, again.** While concentrating on it, casting it offers
  "Attack again (no slot)": the attack once more for your action, at the
  level you cast it, with no slot spent and the concentration kept.
- **Shocking Grasp** takes the target's reaction until the start of its
  next turn on a hit (shown in its Active effects).
- **Disintegrate** turns a creature it leaves at 0 hit points to dust: it
  is dead, with no death saves. The GM's Return to life still works.
- **Finger of Death** raises a humanoid it kills as a zombie under the
  caster's command at the start of the caster's next turn, where the body
  lay. The Hazards panel shows it with Rise now and End.
- **Zombie** (SRD 5.1) among the built-in creatures.

### Changed
- Shocking Grasp's advantage against metal armour is shown as a GM step.

## v26.139 - Delayed Blast Fireball waits

Spell plan PR 6b (effects). Detail in CONTRACT 11oe.

### Added
- **Delayed Blast Fireball is held.** The cast leaves a bead of fire at the
  aimed point and rolls nothing. Each time the caster's turn ends it grows
  by 1d6. When the caster stops concentrating it bursts: one damage roll,
  a DEX save for half, for every creature inside its 20 ft sphere at that
  moment. A 9th-level slot starts it at 14d6.
- **Detonate.** The Hazards panel lists the bead with Grow, Detonate and
  End, and the caster's effect list shows it with Detonate for the GM. Detonate is for a creature that touches it and fails its save, or a
  bead thrown into something; it ends the caster's concentration.

### Fixed
- **Its growth had a cap of 24 dice** that neither SRD has. Removed; a
  homebrew spell may still name one.
- **A bead's burst rolled damage separately for each creature.** One roll
  now, as for any area spell.

## v26.138 - locks on the sheet, Request change, and locks per character

Sheet redesign, step 10. Detail in CONTRACT 11od.

### Added
- **Lock tags on the sheet.** Each section whose fields the GM has locked
  says so ("Locked by the GM: Senses and light"), and its fields are read
  only on the player's sheet.
- **Request change.** In edit mode a locked section has a Request change
  button. Pressing it opens those fields; what the player changes there
  goes to the GM for approval when they submit. Cancel request closes them
  again.
- **Locks for one character.** The GM tab of a character's sheet lists
  every group with "Table", "Locked" or "Unlocked", for that character
  only. A player sees their own character's locks.

### Fixed
- Adding a spell while Spells known is locked, or preparing one while
  Prepared spells is locked, now becomes a request on the player's sheet,
  not a refusal in chat.

## v26.137 - Hold Person's repeat save, Shield and Haste

Spell plan PR 6a (effects). Detail in CONTRACT 11oc.

### Added
- **Hold Person ends on a save.** A held creature repeats the Wisdom save
  at the end of each of its turns, against the DC fixed when the spell was
  cast; on a success the paralysis ends on it. A creature with Legendary
  Resistance is asked first, as for any other failed save. Any spell whose
  record has a repeat save gets the same, whichever way its save was rolled.
- **Shield raises AC.** +5 AC on the caster until the start of its next
  turn.
- **Haste works.** +2 AC, double speed and advantage on Dexterity saves
  while the caster concentrates. When it ends the creature is Incapacitated
  with speed 0 until the end of its next turn. The extra action is shown on
  the effect for the GM to rule on.
- **Each effect records the edition it was cast under.**
- **Active effects say what they do.** A creature's effect list shows an
  overlay's numbers, a repeat save's ability and DC, and how long each
  lasts.

### Fixed
- **Concentration ending left a spell's condition on its target** when the
  condition was applied through the attack card, and left its timed record
  behind, so Hold Person outlasted the concentration that held it.
- **A player could not cast Haste on themselves.** The target list left
  the caster out; it now lists them for a spell that is not harmful.
- **Ending Hold Person from the effect list left the creature
  Paralyzed.** The GM's End now lifts the condition with the effect,
  unless something else still holds it.
- **The top of each round undid the last creature's end of turn.** Turn
  order rebuilt every creature from a copy taken before the turn ended, so
  anything the last creature's end of turn or the first creature's start of
  turn changed (a repeat save, a scheduled effect's damage, an expiry) was
  lost.

## v26.136 - sheet locks

Sheet redesign, step 9. Detail in CONTRACT 11ob.

### Added
- **Sheet locks.** Settings has a list of 19 groups of sheet fields (size,
  senses, speeds, ability scores, maximum hit points, levelling, class,
  species and background, proficiencies, damage defences, XP, currency,
  inventory, spells known, prepared spells, name and biography, and more).
  Each is Locked or Unlocked. Unlocked: the player changes it on their own
  character. Locked: only the GM does, and the player can still ask for a
  change in edit mode.
- **A one-time notice for old campaigns.** A campaign saved before this
  release keeps every choice it made and gets the new defaults for the
  rest; XP stays unlocked. If that locks something a player could change
  before, the GM sees which groups once, with a button to the settings.
  Nothing on any character changes.

### Changed
- The three modes per area (Allow, Ask, Locked) are now two: Ask and
  Locked are both Locked, and a locked change is sent to the GM.
- A player's maximum hit points, when unlocked, go through the same HP
  path as the GM's edit.

## v26.135 - Inspiration passes between characters

Sheet redesign, step 8. Detail in CONTRACT 11oa.

### Added
- **Give Inspiration to another character (2014 rules).** A player who
  has Inspiration can give it from their sheet to another player character
  who lacks it, as SRD 5.1's "Passing Inspiration" allows.
- **A second Heroic Inspiration goes to someone (2024 rules).** When the
  GM awards it to a character who already has it, the sheet lists the
  player characters who lack it; the one picked gets it. Otherwise it is
  lost, as SRD 5.2.1 says.
- **Mark spent.** A player whose roll was made at the table can mark
  their Inspiration spent from their sheet.

Which of these a table gets follows its ruleset's inspiration module, so
a 2014 table that switches to Heroic Inspiration gets the 2024 behaviour.

## v26.134 - creature type, every sense, passives and carry weight

Sheet redesign, step 7. Detail in CONTRACT 11nz.

### Added
- **Creature type** on a character's Identity tab and in a monster's stat
  block. Blank leaves it to the rules (a character is a humanoid); the
  select writes the field spells such as Hold Person read.
- **Every sense on a character's sheet.** Combat has darkvision,
  blindsight, tremorsense, truesight and light radius. Each box is the
  creature's own range; what items and effects add is shown under it by
  name ("now 60 ft: Goggles of Night: at least 60 ft"). A darkvision or
  walking speed that differs from the species' is marked, with a button
  to use the species' value. A familiar gets all four senses, not
  darkvision only.
- **Passive scores on Abilities**: Perception, Insight and Investigation,
  each with its sources. Perception's GM override moved here from Combat.
- **Carrying on Inventory**: weight carried against capacity, push, drag
  or lift, and, with the variant rule on, the encumbrance step and its
  thresholds. The GM can override the capacity; the variant steps move
  with it.

### Fixed
- **Passive Insight and Investigation left out feats and advantage.**
  Observant's +5 to passive Investigation was not counted, nor the +/-5
  for advantage or disadvantage.
- **Two carrying-capacity formulas.** The grapple helpers ignored size;
  they now read the one capacity.
- **A familiar's sheet had darkvision only**, though it has no stat block
  editor to hold the other senses.
- **An equipment item's name box had no accessible name.** It is named
  "Name of" the item now.

## v26.133 - size is one field, and tokens follow it

Sheet redesign, step 6. Detail in CONTRACT 11ny.

### Changed
- **A character's Combat tab has Size, Reach and Token scale**, with a
  live preview: the creature's space as squares and its token drawn over
  them at the scale the map uses. A familiar gets the same; a monster,
  NPC or object keeps size and reach in its stat block and gets the token
  scale and preview beside it. On a player's sheet all three are shown
  read-only, as the GM's.
- **Tokens follow the size.** Changing size anywhere (sheet, stat block,
  token panel, a species' defaults, Wild Shape) redraws that creature's
  placed tokens; a tweak made on the map is kept in proportion. Token
  scale on the sheet sets every placed token of the creature.

### Fixed
- **A new token was drawn one square wide whatever its size.** A Large
  ogre took a 10 ft space for the rules and was drawn 5 ft wide. Tokens
  are now placed at their creature's size.
- **Size lived in two fields that could disagree.** The token panel wrote
  `sizeCategory` only, so the stat block's select showed the old size;
  a record that named only `size` (an import) was Medium to the rules.
  Both fields are now written together, a save's stale `size` follows
  `sizeCategory`, and what the rules read does not change.
- **The GM could not set a creature type or token scale**: neither was a
  recognised field, so every write was refused.

## v26.132 - choosing a class or species on the sheet offers its defaults

Sheet redesign, step 5b. Detail in CONTRACT 11nx.

### Changed
- **Choosing a class or species on a character's sheet** writes the name
  and then lists what the choice sets, each as "from, to" with a tick:
  size, speed, darkvision, creature type, languages, species skills and
  resistances for a species; hit dice, the level 1 hit point maximum and
  saving throws for a class. "Apply N changes" writes the ticked rows;
  "Not now" leaves the sheet as it was.
  - A value typed by hand is unticked and says "You typed 90 ft; left as
    is unless you tick it".
  - On a player's sheet a row the host would refuse (resistances, creature
    type, hit points) is shown but cannot be ticked, and says the GM sets
    it.

### Fixed
- **"+ New" then a class and species applied nothing** (finding 8 of the
  sheet review). The GM's route now offers the same defaults the builder
  applies, from the same helper.

## v26.131 - the dead built-in relay is removed; one-PC joins explained

A Chrome WebRTC dump from the GM's laptop (2026-12-09) showed why two
browsers on one PC could not link: neither could resolve the other's local
mDNS name, the only other route (out through the router to its own public
address) got no answer, and the built-in relay's host name no longer
resolves. A phone on the same Wi-Fi joined fine. Detail in CONTRACT 11nw.

### Removed
- **The built-in shared-secret relay** (v26.113). Its host is gone; it only
  added errors and a misleading "even through your relay". A table saved on
  it reads as "No relay". A table's own relay is unchanged. (11nw)

### Changed
- **A failed link names the one-computer cause:** when the player's browser
  offered a local address, the message adds that on one computer or Wi-Fi,
  Windows Firewall's "mDNS-In" rule for Chrome or Edge may be blocked, and
  the README says how to turn it on. (11nw)

## v26.130 - species data, and the builder applies it

Sheet redesign, step 5a. Detail in CONTRACT 11nv.

### Fixed
- **A new character got nothing from their species or class.** A level 1
  Elf Druid from the builder had darkvision 0, no languages and no saving
  throws, and a Halfling was Medium. The builder now sets the species'
  size, darkvision, creature type, languages (added to any the player
  picked), skill training (an Elf's Perception, a Half-Orc's
  Intimidation) and damage resistance (a Dwarf's poison, a Tiefling's
  fire), and the class's saving throws. Hit points and hit dice are still
  the rolled or typed ones. A homebrew species keeps the speed the player
  typed.

### Changed
- **Species records hold their rules as data**: creature type, darkvision,
  languages, skills, resistances, and each trait with a stable id, for
  the nine SRD 5.1 species. They keep their edition and source, and are
  read by the table's edition, so the 2024 species can sit beside them.

## v26.129 - stat block totals and reach: worked out and marked

Sheet redesign, step 4b. Detail in CONTRACT 11nu.

### Changed
- **A stat block's saving throw and skill boxes** show the total the sheet
  works out when nothing is printed, instead of a blank "-". A printed
  total that differs from it gets an amber frame and a "Use N" button that
  clears it back to the worked-out N. A printed total equal to the
  worked-out one is not marked.
- **Reach** in the stat block shows the reach the rules use, marks a
  printed reach that differs from the size's, and offers "Use N" to go
  back to the size's.

### Fixed
- **The sheet and grapple disagreed about reach.** The sheet gave every
  Large creature without a printed reach 10 ft; grapple, shove and the
  reach ring on the map used 5. Both read one rule now: 10 ft for Huge and
  bigger, 5 ft otherwise, unless a reach is printed. Most SRD Large
  creatures print 5 ft.

## v26.128 - worked-out values with a marked GM override

Sheet redesign, step 4a. Detail in CONTRACT 11nt.

### Changed
- **AC, initiative, passive Perception and proficiency bonus** on a
  character's Combat tab show the value the rules work out and where it
  comes from, for example "base 10, DEX +2" or "10 + Perception +3,
  disadvantage -5".
  - **The GM** gets a box for each. An empty box uses the worked-out value;
    a typed number overrides it. An override gets an amber frame, reads
    "GM override", and has a "Use N" button that returns to the worked-out
    N.
  - **A player** sees the value, its sources and the mark, and cannot
    change them.
- The proficiency bonus has one control, on Combat; Abilities shows it.

### Fixed
- **Clearing a character's AC override set their AC to 0.**
- **A character's passive Perception was stuck at 10.** Every character was
  created with a stored 10, which beat the worked-out score, so Wisdom and
  training made no difference. A character's stored 10 is dropped when a
  save loads, and new characters have none; any other number a GM typed
  stays, as an override. Monsters keep their printed value.
- **The Passive box disagreed with the summary.** It edited a stored
  number, so a Poisoned character's box said 10 while the summary said 5.
  Both now show the same number, and a GM override typed while a condition
  applies is the number shown.

## v26.127 - a monster's sheet is its stat block

Sheet redesign, step 3b. Detail in CONTRACT 11ns.

### Changed
- **A monster, familiar, neutral beast or NPC without a class** gets a
  stat block sheet. The tabs are:
  - **Stat block**: name, alignment and portrait; AC, initiative and
    speeds; hit points; scores; the stat block itself (size, saves, skills,
    damage and conditions, special rules, spellcasting, senses, traits);
    languages; attacks and rolls.
  - **Spells**, only when it casts. Filling in the stat block's
    spellcasting, or adding a spell, makes the tab appear.
  - **Loot**: what it carries.
  - **Notes**: description, personality and any feature text typed before.
  - **GM**, for the GM: type, sickness, challenge rating, faction and the
    GM's notes.
- It no longer asks for a monster's Class, Race, Background, Player, XP
  or Level. An NPC with a class keeps the character-style sheet.
- Each fact is shown once:
  - **Damage defences** are the stat block's own fields, which accept
    "from nonmagical attacks". The second set of chips is gone.
  - **Saves and skills** are the stat block's totals. The proficiency
    chips no longer repeat them.
  - **Ability scores** appear once.
- A familiar's bottom-bar buttons are Stat block, Loot and Notes.

## v26.126 - objects and labels, by their own names

Sheet redesign, step 3a. Detail in CONTRACT 11nr.

### Fixed
- **The roster called an iron chest "NPC".** An object now lists as
  Object, a label as Label (with no hit points or AC, which it does not
  have), and a neutral beast as Beast, with its challenge when it has one.
- **The roster's AC was the stored number**, so a character could list as
  AC 10, or with no AC at all, while their sheet worked out 13. The roster
  shows the same AC as the sheet's summary.

### Changed
- **An object's sheet** has the tabs Object, Interact, Description and,
  for the GM, GM. **A label's** has Label, Description and GM. The type
  and the GM-only fields moved to the GM tab, as on a character's sheet.

## v26.125 - a character's Combat, Identity and GM tabs

Sheet redesign, step 2d. Detail in CONTRACT 11nq.

### Changed
- **A character's Overview is split by what each part is for.**
  - **Combat**: AC, initiative, proficiency bonus, speeds, the hit point
    maximum and hit dice, damage defences, darkvision and light.
  - **Identity**: name, class and level, species, background, alignment,
    player, XP, portrait and token colour, and levelling: the Level &
    background tab is part of Identity now.
  - **GM**, for the GM only: the character's type, sickness, the
    hand-entered mark and the GM-only notes.
- **Background is chosen once.** A character who can edit picks it in the
  background picker on Identity; the plain Background box that wrote the
  same field is shown only to a viewer who cannot edit.
- **Ability scores are on Abilities only**, and languages on Features. A
  player's ± buttons that ask the GM to change a score moved to Abilities.
- The bottom bar's sheet buttons are Resources, Combat, Spells, Inventory
  and Identity.
- A monster, object or label keeps Overview; its own layout is the next
  step.

## v26.124 - one home for each thing on the sheet

Sheet redesign, step 2c. Detail in CONTRACT 11np.

### Fixed
- **Saving throw chips read "STR +0 STR +0" to a screen reader.** Each chip
  now says which save it is and its bonus, and reports whether it is
  proficient as pressed or not pressed.
- **Thieves' Tools was listed as a skill.** It is a tool check: it leaves the
  skills list and counts tool proficiency (and expertise) instead of a skill
  proficiency the character cannot have. The roll list shows it under Tool
  checks, only for a character proficient with the tools.
- **The Play / Edit switch flipped on its own** when a player opened the
  Level & background tab. Opening a tab no longer changes the mode.
- **The roll list showed an empty breakdown** for a plain roll with nothing
  to add.

### Changed
- **Money lives on Inventory only.** Overview no longer repeats it.
- **The bottom bar's sheet buttons use the tab names**: Resources, Overview,
  Spells, Inventory and Biography for a character.
- The Build tab is called **Level & background**.

## v26.123 - the sheet's Resources tab

Sheet redesign, step 2b. Detail in CONTRACT 11no.

### Added
- **Resources, a character's first tab.** Attacks, limited-use pools and
  rests in one place, reachable on a phone without scrolling.
  - **Attacks** are the attack workflow's own list, the unarmed strike
    included, with the bonus and damage it will roll. Attack starts that
    workflow. The GM's sheet shows the numbers and says attacks are made
    from the token on the map.
  - **Limited use** lists every class pool (Second Wind, Rage, Ki and the
    rest) and each level of spell slots, with what is left, when it comes
    back, and Use.
  - **Rest**: the GM has Short rest and Long rest; a player has "Ask for a
    short rest" and "Ask for a long rest", which go to the GM. Hit dice are
    spent here.
- A character's sheet opens on Resources. The Combat button opens it too.

### Fixed
- **A player could not spend a hit die from the sheet.** The sheet sent the
  die size under a name the host does not read, so every spend was refused.
  The host's empty-pool check also read the wrong counter.
- **A player's "Drop concentration" added a Concentrating condition** and
  left the spell running. It now ends concentration.
- **On the GM's sheet, Use, Spend a hit die, Drop concentration and the
  spell slots' Use did nothing.** They now act.
- **The Hit Dice box** suggested "3d8" for everyone; it shows the
  character's own dice.

## v26.122 - the sheet has a summary that stays put

Sheet redesign, step 2a. Detail in CONTRACT 11nn.

### Added
- **A summary beside the tabs.** Portrait, name, species, class, level,
  size and type; AC, initiative and speed; hit points with temporary hit
  points and a bar; Damage and Heal; conditions and concentration; and for
  a character Inspiration and passive Perception, Insight and
  Investigation. A rail on the left of a wide screen, a strip above the tabs
  on a tablet and a phone. It stays where it is when the tab changes.
- **Conditions from the summary.** A condition is a chip; tapping it removes
  it, and "+ Add" opens the condition picker at the top of the tab.

### Changed
- **One home each.** Current and temporary hit points, Damage and Heal,
  conditions and Inspiration moved from Overview to the summary. Overview
  keeps the hit point maximum and hit dice.

### Fixed
- **A character's AC said two things.** The Overview box edited a stored
  number the rules never read for a character, so it could say 10 while the
  HUD said 12. It now shows the AC the rules use. A monster with no AC
  typed in showed 0 there; it shows its working AC.
- **The player's ability scores** ran off the side of a phone in play mode;
  they are three to a row at 640px and below.
- **The Play and Edit Build switch** is 32px tall on a phone.

## v26.120 - the sheet is one size, its tabs one row, every input named

Sheet redesign, step 1b (findings 9, 17, 18, 19 and 20 of the sheet review).
Detail in CONTRACT 11nl.

### Fixed
- **One size per screen.** The sheet was 560px wide at 1440 and grew or
  shrank with each tab, moving the window. It is now 1120 by 792 at 1440,
  96% of the screen on a tablet and the whole screen on a phone, and the
  body scrolls inside.
- **One row of tabs.** Two rows at 1440, three on a phone; now one row that
  scrolls sideways, with the chosen tab kept in view. The tab row is a
  tablist: arrow keys, Home and End move along it.
- **Every input has a name a screen reader can say.** Was 12 of 24 unnamed
  on the player's Overview and 42 on a monster's stat block; now 0 on every
  tab for a character, a monster and an object, GM and player.
- **Touch targets** are at least 32px on a phone or a touch screen; the
  sheet's small buttons are at least 24px on a desktop.
- **Toasts** go to the bottom of a phone screen while the sheet is open,
  instead of covering its tabs.
- **Test suite:** the vocabulary gate's self-test no longer rewrites the
  real `app.js` while other tests read it, which made full runs fail at
  random.

## v26.119 - the player's sheet shows what they can change

The player's sheet offered AC, Prof, the speeds, Max HP, Hit Dice, Class,
Race and the damage-defence chips as live controls. The host refused every
one of them and the value snapped back, explained only by a private chat
line. Detail in CONTRACT 11nk. (Sheet redesign, step 1a.)

### Fixed
- **A control is read-only exactly when the host would refuse it.** Every
  player control on every sheet tab asks the same gate the host uses
  (`canPlayerWriteField`). Read-only values are dashed and dimmed, in all 12
  themes. A change the campaign sends to the GM for approval stays editable
  and becomes a request, as before.
- **The GM's sheet is unchanged:** the GM writes as host and nothing there is
  gated.
- Labels for screen readers on the inputs touched here (AC, Prof, the five
  speeds, hit points, coins, scores, slots).
## v26.118 - Inspiration, Heroic Inspiration and one spell slot per turn (R5)

Ruleset PR R5. Inspiration had no door in either ruleset; now the GM awards
it on the character sheet and the player spends it where the rules say. At
a 2014 table it gives advantage on an attack roll, saving throw or ability
check, chosen before the roll on the roll surface, the attack flow and the
attack card's save. At a 2024 table it is Heroic Inspiration: after a roll,
reroll the lower d20 (an attack on a miss, a failed save, the last roll on
the roll surface) or the lowest damage die. At a 2024 table a creature can
expend only one spell slot on a turn, any turn, in place of the 2014
bonus-action spell rule; the cast review warns before the cast. Both are
checked against SRD 5.2.1 with the section named in rulesets.js. 2014 tables
are unchanged. Detail in CONTRACT 11nj.

### Tests
- `inspiration-slot-per-turn` (20 tests), each rule under both rulesets; 20
  mutations of the new code each fail it.
- `rulesets` and `ruleset-switch`: the pending list and the procedures that
  change at the switch now include these two.

### Not verified
- Real phones, Safari and Firefox.

## v26.117 - the stat block's size dropdown is usable

On a monster's stat block the Size dropdown in "Size & reach" was 12px wide
at every screen width, so the size could not be read or picked. Detail in
CONTRACT 11ni.

### Fixed
- **Size dropdown.** The reach box beside it had no class, so the global
  `input { width: 100% }` rule let it take the whole row. It is now a small
  number box like the others, labelled "Reach in feet", and the dropdown is
  labelled "Size" with a 9em minimum width. Measured: 420px at 1440 and 768,
  210px at 390 (was 12px). (11ni)
- Picking a size now writes both `size` and `sizeCategory`, so the stat block
  and the rules that read the size category agree. Token sizes on the map
  are unchanged; they stay per token.
## v26.116 - the 2024 core procedures (R4)

Ruleset PR R4. At a 2024 table, exhaustion, surprise, long-rest recovery,
the conditions and the concentration save follow SRD 5.2.1. Each rule was
checked against the SRD 5.2.1 text; the section is named beside it in
rulesets.js. 2014 tables are unchanged. Detail in CONTRACT 11nh.

### Changed (2024 tables only)
- **Exhaustion** (Rules Glossary, "Exhaustion [Condition]"): each level takes
  2 from every D20 Test and 5 ft from Speed; level 6 is death; no hit point
  halving; a long rest removes a level with no food check. Checks, saves and
  initiative show it in their number; attack rolls and death saves take it in
  the roll, named in the breakdown. Passive scores are not rolls and keep
  their value. (11nh)
- **Surprise** ("Surprise"; Playing the Game, "Initiative"): disadvantage on
  the initiative roll, and no lost turn. (11nh)
- **Conditions** ("Grappled", "Incapacitated", "Invisible"): a grappled
  creature has disadvantage on attacks against anyone but its grappler; an
  incapacitated one cannot speak and has disadvantage on initiative;
  an invisible one has advantage on initiative. (11nh)
- **Concentration** ("Concentration"): the save DC is capped at 30. (11nh)
- **Long rest** ("Long Rest"): every spent Hit Die comes back. The GM's rest
  prompt says what interrupts a 2024 rest. (11nh)

### Added
- Initiative rolls with advantage or disadvantage, from conditions and
  surprise; the roll list shows it. Under 2014 nothing gives either, and one
  d20 is rolled as before. (11nh)
- The switch report lists the conditions and concentration changes too. (11nh)

### Tests
- New `core-procedures-2024` (23 tests, each rule under both rulesets).
  Assertions in `rulesets` and `ruleset-switch` that named the R3 pending
  list now name the R4 one; nothing else edited.

## v26.114 - the phone top bar is one row; drawers open above it

At 390px the GM's top bar wrapped to 112px and the player's to 239px, and
the roster drawer opened underneath it: the Bestiary and "+ New" buttons sat
behind the bar and a tap landed on the bar instead. The map's "The World"
label also drew over the roster's filter chips. Detail in CONTRACT 11nf.

### Fixed
- **One row on a phone (640px and narrower).** 53px for both roles at 320
  and 390px. Menus show their icon (each keeps its name for screen readers),
  the role badge its glyph, the connection its dot (room and players in its
  tooltip). The GM's clock and cog are already in the Scene and Session
  menus. (11nf)
- **The player's buttons fold into a More menu on a phone:** character
  sheet, familiars, initiative, dice, Ask the GM, Request check, settings,
  release and leave, through the same handlers. Wider screens are
  unchanged. (11nf)
- **An open drawer sits above the top bar and the map overlays** at every
  phone and tablet width, so Bestiary and "+ New" take their taps and the
  breadcrumb no longer covers the filter chips. (11nf)

### Not verified
- Real phones, Safari and Firefox. Checked in headless Chromium at 320, 390
  and 768px as GM and player.

## v26.113 - a relay with no account: the built-in free relay

v26.112 left the relay to each table, which meant a relay account; with no
relay set, two browsers that could not link directly (even on one PC behind
a firewall or VPN) still could not join. The table must work with no account
of any kind, as it did for a year. Detail in CONTRACT 11ne.

### Added
- **Built-in free relay, the default for GM and players.** The Open Relay
  Project's published shared-secret relay; its login is made in the page
  (TURN REST scheme: HMAC-SHA1 of "expiry:name"), valid a week, with no
  dependence on Web Crypto, so it also works on a plain-http LAN host. No signup.
  A table's own relay still replaces it in Settings, Connection. (11ne)
- **What the player's browser found,** under a failed join: its own address,
  its public address, a relay address, and why the relay gave none. (11ne)
- **`npm run e2e:relay` PUBLIC scenario:** the local TURN server checks each
  login the way coturn's use-auth-secret does. (11ne)

### Not verified
- Whether `staticauth.openrelay.metered.ca` is up. It is a shared free
  service this sandbox cannot reach; Test connection on a real browser says.

## v26.112 - players can join again: the table's own relay server

Players could not join a table on the live site: the player sat on
"Connecting to the table..." and the GM read "0 players". The app used a
shared public relay (TURN) login that its provider has retired, so a player
whose network blocks a direct link had no way in. Detail in CONTRACT 11nd.

### Fixed
- **The retired relay login is gone.** The links use Google's STUN servers
  and, when set, the table's own relay. (11nd)
- **A join that fails says why,** after about 20 seconds at most, instead of
  an endless "Connecting": the connection server cannot be reached, no table
  by that name is open, the table did not answer, or the link could not form
  (with what to do). The player's banner offers **Try again** and
  **Connection settings**; the GM is told "... tried to join, but no link
  could form". (11nd)

### Added
- **Settings, Connection: Relay (TURN) server,** for the GM and for players:
  server URLs with a username and credential, or a provider's credentials
  link (Metered's, with its API key). Kept in that browser only, never in the
  session, its export or anything sent to another browser. A relay saved
  while the table is open applies to the next link at once. (11nd)
- **Test connection,** which reports whether a relay address was obtained,
  and if not, whether the login was refused or the relay could not be
  reached. (11nd)
- **Always use the relay,** to prove the relay carries the game, or to keep
  your address from other players. (11nd)
- **README and DEPLOY:** setting up a free relay account, and running coturn
  yourself. (11nd)
- **`npm run e2e:relay`:** two real browsers joined through a local relay
  only, with WebRTC's own statistics read to confirm the link ran through
  it. (11nd)

## v26.111 - the ruleset switch (2024 can be chosen, partial)

Ruleset PR R3. A GM can now switch a table to the 2024 rules. The 2024
ruleset is marked partial: every procedure it changes still follows 2014
until R4 onwards brings it, and Settings says which. New tables stay on
2014. Detail in CONTRACT 11nc.

### Added
- **2024 can be chosen,** with a Partial badge and the list of procedures
  still on 2014, for the GM and every player. (11nc)
- **A confirm panel before the switch** with a per-character report: content
  not written for the new ruleset and whether a counterpart exists, each
  procedure that plays differently, each creature's exhaustion before and
  after, and the features that depend on a changed procedure, for the GM to
  adjudicate. The table gets one line; each player gets a whisper about
  their own character only. (11nc)
- **Procedure overrides.** In Settings, Procedures, the GM may take each of
  eight procedures (exhaustion, surprise, grapple and shove, hiding, Heroic
  Inspiration, weapon mastery, one spell slot per turn, long-rest recovery)
  from either ruleset. Host only; players see the result. An override of a
  procedure the other ruleset has not brought yet says so and changes
  nothing. (11nc)
- **Fallback while partial.** At a 2024 table, each kind of content with no
  2024 built-ins yet lists the 2014 records, labelled "(2014 rules)", and a
  player may add them; the host accepts them. (11nc)

### Changed
- **A 2014 spell at a 2024 table is flagged, not refused.** Its spellbook
  row carries a "2014 rules" tag; it casts as written. At a 2014 table a
  2024 spell is still refused, as before. (11nc)

### Tests
- New `ruleset-switch` (26 tests). Three assertions in `rulesets` that
  encoded "2024 cannot be chosen" now say it can; nothing else edited.

## v26.110 - spell areas: rings, auras, drifting and movable zones

Spell PR 5 of the data-driven spell plan. An area record can now say what
each of the areas clauses of the SRD spells needs, and the shared cast,
resolver and zone services act on it. Nothing reads a spell's name to do
it. Detail in CONTRACT 11nb.

### Added
- **Two shapes: a ring wall and a hemisphere.** A ring has a radius, a
  thickness and a height; its zone has a hole the hit test respects. (11nb)
- **Forms chosen at cast.** An area may list alternatives; the caster picks
  one in the placement step, the GM in the aiming banner. Wall of Fire is a
  wall or a ring. (11nb)
- **Creatures the caster spares.** An area may let the caster spare any
  number, or up to a number, of creatures it can see. Spare buttons in the
  placement step and the area resolver; the zone spares them on every
  trigger. Spirit Guardians uses it. (11nb)
- **Auras that move with their caster.** An emanation zone follows its
  caster's token and never affects its caster. (11nb)
- **Drifting and movable zones.** Cloudkill drifts 10 ft away from its
  caster at the start of the caster's turn. Moonbeam's beam moves up to
  60 ft with the caster's action, from arrows in the GM's hazard list. (11nb)
- **Several areas in one cast.** An area's `count` places up to 20; the
  placement step keeps one and places the next. (11nb)
- **Creature types.** A spell may be limited to a type, or have no effect
  on types. Hold Person refuses a creature that is not a humanoid, and
  Blight has no effect on undead or constructs, in the picker, the host's
  check and the area resolver. A creature of no known type is left to the
  GM. (11nb)

### Changed
- **Spirit Guardians no longer damages its caster** at the start of the
  caster's turn. (11nb)
- **Saved spellbooks are upgraded on load.** A spell with the old GM notes
  "humanoids only" or "the caster chooses creatures to spare" gets the rule
  instead; unedited copies of Cloudkill, Wall of Fire and Blight gain their
  new options. (11nb)
- **Blight's plant clause is a GM step** on the spell; it was silent. (11nb)

## v26.109 - edition and source on every content record

The second release of the 2014 and 2024 ruleset plan (R2). Nothing changes
at a 2014 table: every built-in is a 2014 record or one for both rulesets,
so every picker lists what it listed before. Detail in CONTRACT 11na.

### Added
- **Edition and source on every record.** Classes, subclasses, species,
  backgrounds, feats, spells, items, monsters and conditions say which
  ruleset they are written for (2014, 2024 or both) and where they come
  from (SRD 5.1, SRD 5.2.1, Burrows & Badgers, not in either SRD, or
  homebrew). (11na)
- **Spells store `edition`**, migrated from `rulesVersion` on load; the old
  field is kept as an alias for one release. The spell index is keyed by id
  (`spell:2014:fog-cloud`), so two versions of a spell can sit side by side;
  a lookup by name prefers the table's edition. (11na)
- **Pickers follow the table's ruleset.** The spell, item and weapon
  libraries, the bestiary, inventory, armour, class, species, background,
  subclass and feat pickers list the table's edition, content for both
  rulesets, homebrew, and (on a character) the character's own ruleset.
  The GM has a **Show other edition** filter; players do not. Library
  cards show where each record comes from. (11na)
- **An Edition field** in the spell editor, the stat block editor, the item
  builder and the custom background. A new homebrew spell starts at the
  table's ruleset. (11na)
- **Characters keep a copy of the non-SRD built-ins they use** (12
  subclasses, 12 backgrounds, 5 feats), made on load and whenever a
  character takes one. A later release removes those built-ins and ships
  them as a pack; no character will break. (11na)
- **The host checks every kind of content a player adds** against the
  table's ruleset and the character's: class, subclass, species,
  background, feat and gear, as it already did for spells. (11na)

## v26.108 - one engine, two rulesets: the plumbing

The first release of the 2014 and 2024 ruleset plan (R1). Nothing changes
at the table: every table plays the 2014 rules, as before, and the 2024
rules cannot be chosen yet. Detail in CONTRACT 11mz.

### Added
- **Rulesets.** `rulesets.js` holds a 2014 and a 2024 ruleset. Exhaustion,
  surprise, long-rest recovery and the spell edition check now ask the
  table's ruleset instead of running 2014 rules directly. (11mz)
- **Settings, Gameplay, Ruleset**: the GM sees the table's ruleset; 2024 is
  listed and disabled. Players see which rules the table plays. (11mz)
- **Settings, About and licences**: the SRD 5.1 and SRD 5.2.1 attribution
  that their Creative Commons licence requires, for everyone. Also in the
  new `LICENSE-SRD.md` and the README. (11mz)
- **Characters record the ruleset they were built under**: 2014 for every
  existing character; a new one takes the table's. Only the GM can change
  it. (11mz)
- **A player can add only spells written for the table's ruleset or their
  character's**; the host refuses others. (11mz)
- **A build check** fails when code outside `rulesets.js` branches on an
  edition. It found two such branches; both moved. (11mz)
- **`npm run test:2024`**: 47 test files for rules both editions share also
  run under the 2024 ruleset, as part of `npm test`. (11mz)

## v26.107 - spells as data (schema v3)

The fourth data-driven spell release. Every built-in spell is now a v3
record: casting, targeting, areas, resolution, effects and upcast blocks.
One pure function compiles a record into the fields the engine reads
today, so the 52 SRD built-ins cast exactly as before. This changes
behaviour in the ways listed below; every change and every edited test is
listed in CONTRACT 11my.

### Changed
- **Spells are stored as v3 records.** `spell-schema.js` holds the schema,
  the converter from the old format and `compileSpellV3`. Anything the
  schema cannot act on is kept as a GM text step on the spell, never
  dropped. (CONTRACT 11my)
- **Saved sessions are migrated on load.** `migrateState` migrates every
  creature's spellbook: old built-in copies, homebrew spells and the four
  removed spells kept in spellbooks load without loss and cast as before.
  Spells saved before the v2 schema get their missing fields filled from
  the library. (11my)
- **Malformed spells are refused**, not only warned about: a session import
  with one is rejected with the spell named, and so is a player's request
  that carries one. (11my)
- **Toll the Dead, Create Bonfire, Chromatic Orb and Witch Bolt left the
  built-in library** as not SRD 5.1. Spellbooks that hold them keep them.
  (11my)

### Added
- **Import spells** in the spell library: load a spell pack file (yours,
  kept outside the app) into a spellbook. Each spell is checked; a
  malformed one is refused and named. (11my)
- Tests for Poison Spray, Ray of Frost, Inflict Wounds, Shatter and Chain
  Lightning, so every resolved built-in is tested. (11my)

### Removed
- Five cast helpers with no live caller and the unreachable
  `LEGENDARY_RESISTANCE_PARK` case, with the tests that ran only against
  them. (11my)

## v26.106 - one spell instance

The third data-driven spell release. It changes no behaviour. Every
lasting record one cast leaves now carries the cast's id, so the spell
engine can treat a cast as one thing. Detail in CONTRACT 11mx.

### Changed
- **A cast is one instance.** Its zone on the map, its scheduled effects,
  its ongoing effect, its roll modifiers and the timed effects on creatures
  carry the cast's id, and a concentrating caster records which cast it
  holds. Ending concentration ends that cast's records, as it did before.
  (CONTRACT 11mx)
- **Saved sessions are migrated on load.** A session saved with
  concentration held gives each caster's concentration records an instance.
  A save loaded mid-combat keeps running: scheduler areas, lingering zones,
  ongoing effects and old per-turn effects behave as before, which a test
  shows by running the same save with and without the ids. (11mx)
- Players are not sent the ids. (11mx)

## v26.105 - the GM's quick cast and a player's cast on the one cast

The second data-driven spell release. The GM's quick cast and the old
player `cast_spell` message now resolve through the rules engine and the
shared resolver, so what a spell does no longer depends on which button
cast it. This changes behaviour; every change is listed in CONTRACT 11mw.

### Changed
- **One cast for all the creatures picked.** Picking creatures on the map
  casts once, when the last one is picked or "Cast now" is pressed. Cancel
  spends nothing. A player's cast at several creatures spends one slot.
  (CONTRACT 11mw)
- **Darts and rays may strike one creature more than once.** Magic
  Missile, Scorching Ray and Eldritch Blast accept the same creature again;
  a blessing or a hold does not. (11mw)

### Fixed
- A save that deals no damage on a success no longer halves it on the
  quick cast. (11mw)
- Vampiric Touch heals its caster from the quick cast; a player's spell
  attack names its cast, so Empowered Spell finds it. (11mw)
- Hold Person and other conditions behind a save use the save screen,
  with Legendary Resistance, on the quick cast. (11mw)
- Bless and other roll modifiers apply from the quick cast; Mage Armor and
  Aid land on the creature picked, not the caster. (11mw)
- The host checks a player's creatures for range and sight, on every part
  of the cast. (11mw)
- A no-save condition keeps its timer and source, and a speed change with
  no condition lands, from any targeted cast. (11mw)
- One "casts" line per cast; a later part's attack screen waits its turn;
  a hidden caster whose spell attacks is revealed. (11mw)
- A player's summon or area spell is refused on its own slot check, not
  the previous cast's result. (11mw)
- **A player's spell can no longer reach a creature they cannot see.** One
  on another map, one never placed, or one whose token the GM hides was
  accepted. The GM can still aim anywhere. (11mw)
- A refused cast is told to that player and the GM only, and never names a
  creature the player cannot see. It went to the whole table. (11mw)
- A spell with no damage says how the save went ("Goblin saves against
  Hold Person") instead of "hits Goblin for 0 damage". (11mw)

### Tools
- `tools/e2e-two-browsers.js` with `SPELLS=1` casts spells in both
  browsers and prints PASS or FAIL for each check. (11mw)

## v26.104 - one spell resolver

No change to what any spell does. This is the first of the data-driven
spell releases (see the Phase 0 design); it removes a duplicate before
anything is built on top of it.

### Changed
- **One resolver decides who a cast reaches and what each creature
  faces.** The rules engine's targeted cast and the GM's area screen each
  built that list themselves. Both now ask `resolveSpell`, which reads the
  table and returns proposals without changing anything. (CONTRACT 11mv)
- **The area screen no longer writes creatures itself.** A heal, an
  unavoidable condition or a speed or advantage change that an area spell
  applies with no roll is now applied by the rules engine
  (`SPELL_DIRECT_APPLY`), in the same steps and order the screen used.
  The screen proposes; the engine applies. (11mv)

### Known
- Two older cast paths still resolve spells their own way: the GM's quick
  cast from the token menu and the player's `cast_spell` message. They
  disagree with the rules engine in places and move onto the one resolver
  in their own release, with each difference listed. (REMAINING-ISSUES)

## v26.103 - full HP draws a full bar; exact HP for the party

### Fixed
- **A creature at full HP showed a bar with a chunk missing.** With health
  obscured, anything above 70% was sent as 85 of 100, so a full ally drew
  at 85%. There is now a band for exactly full, and a full creature draws
  a full bar. (CONTRACT 11mu)
- **The health words disagreed.** The Foes list, the tooltip, the party
  cards, the initiative list and the token panel used three different
  scales, so a full goblin was "hurt" in one place and "Strong" in another.
  There is one scale now, everywhere: Unhurt, Hurt, Bloodied, Near death,
  Down. Its cut-offs are the bands that are sent, so the word is the same
  whether it is read from the band or from the real number. (11mu)
- **"85/100" on the phone's party list and in initiative.** A banded
  creature showed the band's number as if it were its hit points. It shows
  the band's word. (11mu)

### Added
- **"Exact HP for the party".** A table setting next to "Obscure health",
  on by default. With health obscured, players see exact hit points for
  every claimed character and the familiars bonded to one, and bands for
  every other creature, whose exact numbers are never sent. Untick it to
  band the party too, as before. Saved with the session and in exports; an
  older save loads with it on. The obscuring setting is renamed from
  "Obscure teammates' health" to "Obscure health". (11mu)

## v26.102 - familiars are party, never foes

### Fixed
- **Familiars were listed under Foes.** The Foes panel left out only PCs and
  the player's own creatures, so another player's familiar and an unclaimed
  one were listed as foes. A party familiar (bonded to a character, or
  controlled by a player) is no longer listed there; an unclaimed familiar
  the player can see is listed with a "neutral" tag. (CONTRACT 11mt)
- **Familiars sit under their owner in the party lists.** The party sidebar
  showed every familiar flat, unclaimed ones too, and the phone's party list
  showed only the player's own. Both now list each character with its
  familiars nested under it, and leave out unclaimed familiars. (11mt)
- **Two familiars with different masters were enemies.** A familiar's
  "Bonded to" name is stored in its faction field, and five rules compared
  faction text, so familiars of different masters drew opportunity attacks
  from each other, imposed ranged-in-melee disadvantage on each other and
  failed ally targeting, and a familiar was hostile to any NPC with a
  faction. One helper now decides hostility for all of them, and a
  familiar's bond is not read as a side. Saved sessions are unchanged. (11mt)
- **The GM roster called a familiar "NPC".** It now reads "Familiar of
  Bram" or "Familiar, unclaimed". (11mt)

## v26.101 - requests survive a reconnect

### Fixed
- **A player's requests vanished when they reconnected.** Requests are
  filed under the player's connection, and a reconnect opens a new one.
  The claim, familiar bonds, forced view and reminders moved to the new
  connection; requests did not. A waiting question, familiar ask, token
  placement or level-up disappeared from the player's view, and the GM's
  approval landed on the old connection: an approved familiar went to
  nobody. Every request of every kind now moves with the player, waiting
  or answered. (CONTRACT 11ms)

## v26.100 - familiar control: free or approved

### Added
- **"Familiar control requires GM approval".** A table setting in
  Settings, Gameplay, under the player sheet permissions. On by default:
  a player's ask for a familiar waits for the GM. Off: the player takes it
  at once, and the GM is told in a whisper. Either way the host checks
  first that the familiar is revealed, that nobody controls it, and that
  the player has claimed a character. The player's button says "Ask the
  GM" or "Take control" to match. The setting is saved with the session,
  goes with an export, and an older save loads with it on. (CONTRACT 11mr)

## v26.99 - the GM approves familiar control

### Fixed
- **Asking for a familiar now reaches the GM.** The host handed a familiar
  over the moment a player pressed Claim; the GM was never asked and the
  player saw only "Requesting familiar". The ask is now a request in the
  GM's request overlay, with Approve and Deny. The player sees it waiting,
  can withdraw it, and sees "Approved" or "Declined" in the familiar
  window. Approving checks the familiar again, so one that has since been
  hidden or taken is refused rather than handed over. (CONTRACT 11mq)
- **A hidden familiar could be claimed.** Every familiar was in every
  player's payload and in the claim list, a familiar whose token the GM had
  hidden too. A familiar reaches a player only while the GM shows one of
  its tokens, or if that player controls it. The host accepts an ask only
  for a revealed familiar that nobody controls, from a player who has
  claimed a character. Line of sight is not required. (11mq)
- **Release lets go of only what the player claimed.** A familiar bonded
  to a character by the GM, or another player's familiar, is not the
  player's to release. (11mq)
- **"DM declined: -> undefined".** The toast a player gets when the GM
  answers a request named only rulings, new characters, levels and stats;
  any other request (a familiar, an HP change, a placement) read
  "undefined". It now names what was asked. (11mq)

## v26.98 - other creatures' hits animate under hidden HP

### Fixed
- **A hit on another creature animates when HP is hidden.** With "Obscure
  teammates' health" on, a player is sent a creature's hit points as a
  band, so a hit or heal that stayed inside the band changed nothing the
  player could see and its token did not flash. The host now marks every
  change of a creature's hit points with a pulse that says damage or heal
  and nothing else, and sends it only for a creature whose token that
  player can see right now. A hidden creature, one on another map or one
  outside the player's vision sends nothing. The pulse carries no amount
  and no count. (CONTRACT 11mp)

## v26.97 - one character editor

### Changed
- **One editor, one door.** "Edit entity fields" (the roster's ⚙ and the
  token menu's "Entity fields") and "Open character sheet" did almost the
  same job, and "+ New" opened a third, older form. The character sheet is
  now the only editor and 📜 its only door, in the roster and the token
  menu. The Entity tab and the old entity form are gone. (CONTRACT 11mo)
- **A GM-only block on Overview.** What only the GM edits (challenge rating,
  faction, a beast's nature, an object's kind, passive hiding, Nimble
  Escape, whether an object rolls initiative, stat-block abilities and GM
  notes) is one block on the sheet's Overview, with Duplicate and Delete.
  It is never shown on a player's sheet. The type of an entity is chosen
  beside its name, and sickness is set on the sheet. (11mo)
- **"+ New" opens the sheet on a draft.** Nothing is created until the GM
  presses Create; Discard drops it. An Object shows only what applies to an
  object, and a Label only a name, colour, the GM block and a description.
  (11mo)

### Fixed
- **GM-only fields reached players.** Challenge rating, passive hiding, an
  object's kind (a mimic said "mimic") and faction names were in every
  player's payload. They are stripped; faction is sent as an opaque side
  (`side-1`, `side-2`) so allies and enemies still work. A familiar's bond
  and an NPC's shown title are unchanged. A player can no longer write
  faction or role on their own character. (11mo)
## v26.96 - characters entered by hand

### Added
- **Enter a character by hand.** Character creation offers "Enter by hand"
  next to the rolled path. The player types the final ability scores, hit
  point maximum, level, class, race, background and story. Each number is
  checked against its range (scores 1 to 30, level 1 to 20, hit points 1 to
  999); rolling rules such as 4d6 or the hit-die band are not applied.
  (CONTRACT 11mn)
- **The GM reviews the whole sheet first.** A hand-entered character is not
  created when the player presses Send. The GM gets a centred review showing
  the full character sheet, read only, with every tab, and chooses "Approve
  and create" or "Send back". Approving creates exactly that sheet and gives
  it to the player; sending it back keeps the player's approval to make a
  character, so they can fix it and send it again. The player sees whether
  the sheet is waiting, sent back or timed out, and can withdraw it to edit.
  (11mn)
- **Hand-entered characters are marked.** The GM sees a "Hand-entered" note
  on the sheet from then on. The player can see the field but only the GM
  can change it. (11mn)

### Unchanged
- The GM still approves a new character before the builder opens, and the
  host refuses a hand-entered sheet without that approval, from a player who
  already has a character, or with numbers out of range. The rolled path is
  unchanged.
## v26.95 - area shapes are freely sized

### Changed
- **Cones are now as wide as the 2014 rules say, which changes how existing
  spells behave.** A cone's width at any point equals its distance from the
  origin (about 26.6 degrees to each side). It was a 90-degree wedge, twice
  as wide, so Burning Hands and Cone of Cold now catch fewer creatures to
  the sides. (CONTRACT 11mm)

### Fixed
- **Area shapes could not be resized.** Every area has named dimensions:
  line length and width, cone length, cube side, sphere and cylinder radius,
  cylinder height. The spell's printed values are the defaults; the caster
  changes them in the placement panel, and the GM in the aiming banner and
  the area resolver. The map preview, the targets caught and the lingering
  zone all use the edited size. A line's width was 5 ft in four places.
  (11mm)
- A lingering cone became a circle; it is now the cone. (11mm)
- A cone, line, emanation or Self-range cube caught its own caster. The 2014
  rules leave the point of origin out. (11mm)
- Six library spells had the wrong area: Flame Strike and Ice Storm are
  40 ft high cylinders, Create Bonfire a 5 ft cube, Spirit Guardians an
  emanation around the caster, Wall of Fire a 1 ft thick wall placed in
  range, and Thunderwave a cube that starts at the caster. Saved spellbooks
  with the old areas are corrected; edited ones are left alone. (11mm)
- The player's map preview showed a cone or line only after a map click, and
  ignored a turn made with the panel's buttons. The GM's aim mode always
  pointed a cone east. The spell editor could not choose a cone or an
  emanation. (11mm)

## v26.94 - counters follow the theme

### Fixed
- **Counters ignored the theme.** Condition pills and token chips, the HUD's
  action pips, the temp-HP, concentration and exhaustion badges, HP status
  pills, hit-dice and resource pills, and the floating damage and heal
  numbers kept the dark theme's colours in all 12 themes, and white text on
  a fixed hex was hard to read in the light ones. They now use design
  tokens: each condition has a `--cond-*` token mixed from the theme's own
  palette, a chip is a tint of that token in the theme's ink, and the
  floaters use `--fx-damage` and `--fx-heal`. (CONTRACT 11ml)
- `check-design-tokens` now refuses a colour literal in a counter, badge or
  pip rule, a condition colour that is not a `--cond-*` token, and a colour
  literal in a counter's inline style, so this cannot come back. (11ml)

## v26.93 - menus and panels stay on screen

### Fixed
- **Menus and panels ran off small screens.** The top-bar menus were pinned
  to their button's right edge, so a button near the left edge put the menu
  off screen: the GM's Combat, Tools, Table, Players and Session menus at 320
  and 375, and the player's Tools menu even at 1440. Floating panels (World,
  Environment, Initiative, Dice, Layers, Hazards, Claims...) ran off the
  bottom at short heights. Every menu, floating panel, the token menu and
  the inline popovers now use one shared rule: shift back inside an 8px
  margin, and cap the height so the content scrolls. (CONTRACT 11mk)

## v26.92 - roster stats no longer collide

### Fixed
- **GM roster stats overlapped.** The level/CR, HP and AC row could neither
  wrap nor shrink, and the hover buttons reserved their width while
  invisible, so a three-digit HP ran under the eye button. The row now wraps,
  each value stays whole, and the buttons take no space until the card is
  hovered, focused or selected. (CONTRACT 11mj)
- **Player HUD and party card.** A long "waiting for ..." line ran off the
  HUD, the HP bar was squeezed to a sliver beside its numbers, and a long name
  pushed the YOU badge out of the party card. Each now truncates or wraps.
  (11mj)
- A monster with no CR showed "CR undefined" in the GM roster. (11mj)

## v26.91 - one initiative number

### Fixed
- **The initiative in the HUD did not match the tracker.** Roll All, a
  creature joining mid-combat and the tie-break rolled with the stored
  `initBonus`, written once at creation, while the HUD and the sheet showed
  DEX + Jack of All Trades + feats. A PC whose DEX changed after creation
  rolled with one number and showed another. Every surface now reads
  `initiativeModifierOf`: the tracker, the HUD, the sheet, the compact sheet,
  the statblock and the bestiary card. (CONTRACT 11mi)
- **The HUD showed the modifier beside a tracker showing the roll.** In
  combat it now shows the roll with the modifier after it, "14 (+3)". (11mi)

### Added
- **A player's initiative roll reaches the tracker.** Rolling from the HUD
  or the sheet asks the host for a place in the order. The host keeps the
  d20 face and adds its own modifier. The roll fills a creature not yet in
  the order or replaces one the app rolled; it never replaces a roll the GM
  typed, and a player rolls once per combat. A refused roll is explained to
  that player in chat. (11mi)
- **The GM's initiative override.** The sheet and the entity tab take an
  explicit initiative modifier; blank follows DEX and feats again. (11mi)

### Changed
- Saved sessions: a PC's stored `initBonus` is dropped (it had drifted); a
  creature's that differs from its DEX becomes its override. Three built-in
  presets (Marta, Child, Horse) printed an initiative that did not match
  their DEX and now do. (11mi)

## v26.90 - spells known and cantrips known

### Added
- **Spells known and cantrips known follow the class tables.** Bard, Ranger,
  Sorcerer and Warlock know a fixed number of spells by class level, and
  every class with cantrips knows a fixed number of those (SRD 5.1). College
  of Lore knows two more from 6th level (Additional Magical Secrets).
  Cantrips add up across classes when multiclassing. (CONTRACT 11mh)
- The spell panel shows "Cantrips 2/5" and "Known 3/6" and marks a count
  that is over. The level-up panel lists what each class knows and prepares,
  and how many spells are still to learn. (11mh)
- The GM can set `knownLimit` and `cantripsKnownLimit` in the spell panel;
  blank returns to the table. (11mh)

### Changed
- **A player cannot learn past the limit.** The host refuses a spellbook
  that grows past it, through either sheet path (`field_set` and the edit
  intent), and the spell panel says why first. Removing or editing spells is
  always allowed, so a sheet already over the table can be brought back
  under. The GM is warned and goes ahead. (11mh)
- Casting is unchanged: only a hand-set `knownLimit` blocks a cast, so a
  saved character with more spells than its table keeps casting. (11mh)

## v26.89 - consolidation and design system

### Fixed
- **Standing up cost too much when slowed.** Standing from prone charged half
  the base walking speed instead of half the current speed, so a creature at
  exhaustion 2 paid 15 ft instead of 7. (CONTRACT 11mf)
- **The GM's vision overlay ignored magic items.** Darkvision from Goggles of
  Night drew no sight radius on the GM's map. (11mf)
- **The floating chat covered the mobile nav** on phones and tablets, hiding
  Tools and Chat. It now sits above the nav. (11mg)
- **Magic Missile's recorded concentration ruling** said one save against the
  combined damage, while play asks for one save per dart (the published
  ruling). The record now matches play. (11mf)
- **The roll breakdown was invisible on phones and tablets.** It now shows
  under each skill and save row at every width. (11mg)
- **Low-contrast text found by an axe audit**, all 12 themes: the HUD's
  initiative figure drew black on a dark panel (a button does not inherit
  text colour); text on the accent colour read 2.6 to 3.4:1 in the six light
  themes (it is white there now, through `--on-accent`); tertiary text and
  breadcrumbs in the two paper themes were below 4.5:1. (11mg)
- **Keyboard focus was hard to see** on fields and many controls. Every
  control now shows a clear focus ring. (11mg)

### Changed
- Text is never smaller than 12px. (11mg)
- One set of spacing, radius and shadow tokens; six breakpoints instead of
  eleven. See DESIGN-SYSTEM.md. (11mg)
- Standing up now logs "Pib stands up (15 ft of movement)." (11mf)
- Branding is **Burrows & Badgers**, with a new paw favicon. Saved sessions and
  settings are untouched: storage keys keep their `plagues-call.*` names.
- `package.json` is `burrows-and-badgers-vtt` at version 26.89.0, matching the
  app. `npm run e2e:two-browsers` runs the two-browser multiplayer check.
- README deployment notes corrected: React, ReactDOM and PeerJS are served from
  `vendor/`, not a CDN; fonts come from Google Fonts; Node 22.18+ or 24.11+
  builds.

### Removed (unreachable, each diffed against the live path first)
- `SpellCastSection_UNUSED`, `RevealedMonstersSidebar` and its stylesheet, the
  `legacySpellsNode` prop.
- Reducer cases `STAND_UP`, `SPELL_MAGIC_MISSILE`, the `EXHAUSTION_SET` label.
- Helpers `rollMagicMissile`, `auraClauses`, `makeReminder`, `makeBlockZone`,
  `rollAbilitySet`, `level1HpForClass`, `timeOfDayGlyph`.

LEGACY-REGISTER.md lists every item, what replaced it, and the 79 functions
only tests call, each classified.

### Tooling
- The orphan checker understands `type: cond ? 'A' : 'B'` dispatch, and
  declares class hooks with reasons instead of reporting them.
- The dead-action triage tool can be pointed at a fixture project, so its
  rules stay tested after their live examples are gone.
