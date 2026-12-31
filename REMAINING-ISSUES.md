# Remaining issues (v26.158)

What the v26.89 consolidation found and did not finish, most important first.
Each has a manual path a GM can use today.

## Rulesets (v26.108)

- **2024 is partial.** A GM can choose it since v26.111 (CONTRACT 11nc).
  Since v26.116 exhaustion, surprise, long-rest recovery, the conditions and
  the concentration DC follow SRD 5.2.1 (11nh), and since v26.118 Heroic
  Inspiration and one spell slot per turn (11nj), and since v26.143 the
  actions: grapple and shove, hiding, Search, Study, Influence, Help, Magic
  and Utilize (11oi), and since v26.146 weapon mastery (11ol). Every 2024
  procedure is now built. Since v26.149 the 2024 species, backgrounds and
  feats are built in (11oo), since v26.150 the six martial classes
  (11op), since v26.151 the six casters (11oq), and since v26.152 the
  twelve SRD subclasses (11or). Since v26.154 the cantrips and 1st level
  spells of both SRDs are built in (11ot), since v26.155 the 2nd level
  ones (11ou) and since v26.156 the 3rd level ones (11ov), and since
  v26.157 the SRD creatures and familiar forms (11ow), and since v26.158
  the items, weapons and armour (11ox); the spells of level 4 and up are
  not yet, so that picker lists the 2014 records, labelled, and Settings
  lists them as still on 2014. Spell 11 and 12 bring them.
- **The spell editor (v26.153, 11os).** The map preview is the GM's: a
  player sees the summary and the problems but no preview. A player's
  spellbook save keeps the host's GM notes, and a player never receives
  them. The SRD 5.2.1 coverage target is 265 of 339 spells; 22 of them
  were classified by hand and the other 317 carry their SRD 5.1 class by
  name, not re-read one by one, so the count may move as each spell is
  built.
  New tables stay on 2014 until R13.
- **Cantrips and 1st level, both editions (v26.154, 11ot).** 57 of the 99
  new records are the GM's to apply (the engine has nothing to roll, or the
  clause is not modelled: Hex's, Hunter's Mark's and Divine Favor's extra
  damage, Heroism's temporary hit points each turn, Color Spray's 2014 hit
  point pool, Ice Knife's burst, the smites' riders, Elementalism, Shillelagh's
  weapon); each such clause is whispered to the GM when cast. A spell's
  damage type chosen at the cast (Chromatic Orb, Sorcerous Burst) is the
  record's first listed type, and its text says to set it on the spell
  before casting.
  The SRD text comes from the ttrpg_srd_markdown conversion, not the PDFs.
  A record for both rulesets carries the SRD 5.1 wording as its
  description. **For the GM to decide:** thirteen of the 52 older built-ins
  differ from SRD 5.1, pinned in `tests/srd-spells-text.test.js`: the
  Artificer on the lists of Grease, Guidance, Poison Spray, Cure Wounds,
  Faerie Fire, Web and Aid, the Sorcerer on Vampiric Touch and the Bard on
  Mass Healing Word (lists the SRD does not give), a somatic component on
  Darkness (SRD 5.1: V, M), and the ranges of Produce Flame, Thunderwave,
  Mage Armor and Vampiric Touch (an early convention). Correcting them
  changes what a 2014 table allows, so they were not changed here.
- **2nd level, both editions (v26.155, 11ou).** 51 of the 82 new records are
  the GM's to apply, and 26 more run with a GM step: the choice spells
  (Alter Self, Enhance Ability, Enlarge/Reduce, Blindness/Deafness's
  Deafened, Dragon's Breath's type), the riders the engine does not model
  (Acid Arrow's later damage and its half on a miss, Heat Metal's dropped
  object, Mind Spike's tracking, Ray of Enfeeblement, Warding Bond's shared
  damage, Mirror Image's duplicates, Spike Growth's damage per 5 feet, Gust
  of Wind's push), and the repeat attacks of Spiritual Weapon and Heat
  Metal on later turns. Flaming Sphere: the area resolver rolls for the
  creatures in the sphere when it is cast, though it hurts nobody until a
  turn ends; the GM step says to leave the zone without rolling. Flame
  Blade rolls its attack at the cast (a bonus action), though the printed
  attack is an action. The 2014 Flame Blade's and Spiritual Weapon's
  damage for a higher slot (1d6 or 1d8 per two levels) is a note, not
  rolled. Enthrall takes up to 20 targets in the cast panel.
- **3rd level, both editions (v26.156, 11ov).** 42 of the 60 new records
  are the GM's to apply, and 15 more run with a GM step: the summons
  (Animate Dead, Conjure Animals 2014, Phantom Steed), the curses and
  choices (Bestow Curse's curse, Protection from Energy's type, Glyph of
  Warding), Slow's and Haste's details beyond the condition, Stinking
  Cloud's and Sleet Storm's saves on entering, Revivify (the GM clears
  Dead and sets 1 hit point), and Counterspell 2024: the interrupt engine
  asks for a spellcasting check, not the other caster's Constitution save,
  so the 2024 record tells the GM instead and the hostile-cast prompt
  stays 2014's. Conjure Animals 2024 rolls its 3d10 against one creature
  at the cast; later rolls are the GM's. Beacon of Hope takes up to 20
  targets in the cast panel.
- **2024 actions: what stays the GM's (v26.143, 11oi).** Influence rolls the
  check with the creature's attitude and DC; whether the creature is willing,
  unwilling or hesitant (so whether the check counts) is the GM's, as the
  rule says. A hider's noise "louder than a whisper" is not modelled. A
  spell of a minute or more needs the Magic action each turn; the engine
  does not track a casting over several turns. When the defender of a 2024
  grapple or shove names no save, the better of its two is used. Monster stat-block grapples (escape DC printed)
  are the GM's.
- **Weapon mastery: what is left (v26.146, 11ol).** Which properties a
  character may use follows the table's ruleset, not the character's own.
  A multiclass character takes the best count of its classes and the
  changes of that class. Nick counts if either weapon of the pair has it.
  Outside combat Sap, Vex and Slow are only logged, since they last until a
  turn. Fighter features that change mastery (Tactical Master, Studied
  Attacks) and feats that grant it come with the 2024 classes and feats
  (R9 onwards). Cleave measures "within 5 feet" edge to edge, as every reach
  check in the app does.
- **The 2024 martial classes: what is left (v26.150, 11op).** 29 features
  are the table's and 21 partly (RULES-MATRIX 19e lists them). Rage still
  ends by the 2014 rule (a turn without attacking or taking damage); the
  2024 extension by a forced save or a Bonus Action, and the 10-minute cap,
  are the table's. Stunning Strike keeps the 2014 duration and gives nothing
  on a success. Deflect Attacks is offered on a ranged weapon attack only.
  Patient Defense and Step of the Wind still cost a point for one action.
  Multiclass proficiencies and prerequisites follow the 2014 tables. The
  2024 classes offered their 2014 subclasses until v26.152 (11or). Found on the way, not changed (2014 stays as it
  is): the 2014 Primal Champion and Diamond Soul grants are not read, and
  the 2014 Fighter has no third Indomitable use at 17.
- **The 2024 caster classes: what is left (v26.151, 11oq).** 12 features
  are the table's and 17 partly (RULES-MATRIX 19f lists them). Features that
  say "always prepared" (Druidic, Words of Creation, Contact Patron, Spell
  Mastery, Signature Spells) wait for an always-prepared list; the spell is
  added by hand. Find Familiar is not modelled, so Wild Companion spends the
  slot or use and the GM places the familiar. Innate Sorcery is tracked but
  its +1 DC and Advantage are set on the cast by hand. Font of Magic's
  slot-for-points trade costs the Bonus Action as in 2014, though 2024 needs
  none. Twinned Spell keeps the 2014 one-target test at the 2024 cost.
  Turn Undead reaches every Undead within 30 ft that sees or hears the
  cleric, as in 2014. A 2024 Wizard's spellbook has no count of two spells a
  level. Wild Resurgence's slot outlives the turn but ends with the Long
  Rest, as created slots do. Since v26.152 a 2024 class offers its 2024
  subclass; a 2014 subclass taken before then is kept and read from the
  2014 record, and gives its earlier features at once.
- **The 2024 subclasses: what is left (v26.152, 11or).** 26 of 58
  features are the table's and 11 partly (RULES-MATRIX 19g lists them).
  By the table: Disciple of Life, Blessed Healer and Supreme Healing; the
  free circle spell and Nature's Sanctuary; the Champion's Athletics
  Advantage; Frenzy and Retaliation; Open Hand Technique; the Hunter's
  options; Potent Cantrip, Sculpt Spells and Overchannel; Dark One's
  Blessing. Land's Aid has no point picker: the GM ticks the creatures in
  the 10-foot-radius sphere. The heroic reroll does not apply Improved
  Critical. Druidic, Contact Patron and Words of Creation, which say
  "always prepared", are still added by hand. Found on the way, not changed
  (2014 stays as it is): the 2014 Champion's `critRange` grant is not read,
  so a 2014 Champion's 19 is not a critical hit.
- **Character origins: what is left (v26.149, 11oo).** 11 species traits
  and 15 feat parts are labelled for the table (RULES-MATRIX 19d lists
  them). Advantage on a save against a condition (Fey Ancestry, Brave,
  Dwarven Resilience's poison clause) is labelled: a save does not carry
  the condition it guards against. Halfling Luck and Savage Attacker need a
  reroll offer the d20 and damage paths do not have yet. Lineage spells
  (Elven Lineages, Gnomish Lineage, Fiendish Legacies) and Magic Initiate's
  spells are labelled for the table; adding them to the spellbook waits for the
  2024 spells. Grappler's Punch and Grab and attack advantage are the
  table's. The seven Burrows & Badgers backgrounds are 2014-shaped (a
  feature, no ability scores or Origin feat) and are hidden at a 2024 table
  unless the GM shows the other edition; a GM who wants them at 2024 can
  build a homebrew copy in the 2024 shape. The builder lists a background's
  equipment but does not put it in the inventory, at either table (it never
  did); the player adds it from the Inventory.
- **A player can still set any condition on their own creature by hand.**
  The quick action row goes through the rules since v26.144 (11oj), but the
  Status list (`patch_own_entity` toggle_condition) lets a player add or
  remove any condition on their own creature, Hidden and Invisible
  included. It is a sheet control, not an action; the GM sees the change
  and can undo it. Limiting it to conditions a player may set is open.
- **A 2024 long rest is not interrupted automatically.** The engine has no
  rest in progress: a long rest is one action. The GM's party-rest prompt
  says what interrupts a 2024 rest (initiative, a spell other than a cantrip,
  damage, an hour of exertion), and the GM cancels and short-rests instead.
- **2024 exhaustion on attack bonuses shown on the sheet.** Checks, saves and
  initiative show the penalty in their number; an attack roll takes it in the
  roll (the breakdown names it), but the to-hit printed on a weapon row does
  not include it.
- **Heroic Inspiration: what is not offered yet (v26.118).** A reroll is
  offered on the attack card (the attacker's to-hit d20 on a miss, the
  target's failed save, the lowest damage die on a hit) and on the last roll
  made on the player's roll surface (not initiative, which has already been
  placed in the order). It is not offered on a spell attack's or area spell's
  damage dice rolled elsewhere, a death save, a contest, or a roll the GM
  makes from the dice tray; the GM can take the flag off and adjust by hand.
  The engine rerolls the lower d20 or the lowest damage die rather than
  asking which: for a d20 that is always the better choice, for damage
  nearly always. Passing it to another character is on the sheet since
  v26.135 (CONTRACT 11oa): the holder gives it at a 2014 table, and the
  GM picks who gets a second one at a 2024 table. The Human's Resourceful trait
  (Heroic Inspiration on every long rest) applies since v26.149.
  On a phone the Character drawer has no roll surface (it never had one), so
  the roll-surface doors (2014 advantage on a check or save, the 2024 reroll
  of the last roll) are on the desktop layout only; the attack flow and the
  attack card offer it at every width.
- **A reroll that turns a miss into a hit** (Heroic Inspiration, and before
  it Bardic Inspiration, Guided Strike and War God's Blessing) keeps the
  damage the cinematic already rolled: Sneak Attack and Improved Divine
  Smite, which are added only on a hit when the attack is built, are not
  added afterwards. A reroll to a natural 20 does double the dice.
- **Spell overlays and repeat saves (v26.137, CONTRACT 11oc).** Shield's
  +5 AC lands when it is cast; the reaction prompt does not re-judge the
  attack that triggered it, so the GM rules on whether that hit still lands,
  and its "no damage from Magic Missile" is a GM step. Outside initiative
  nothing starts a turn, so a Shield cast out of combat stays until the GM
  ends it from the creature's effects. Haste's extra action is a label on
  the effect for the GM to rule on. Its lethargy is the Incapacitated
  condition with speed 0 at both tables: at a 2014 table that also takes the
  creature's reactions, which SRD 5.1 ("can't move or take actions") does
  not. If the caster is the hasted creature and drops concentration on its
  own turn, the lethargy ends with that turn rather than the next.
- **One spell slot per turn counts what the cast transaction spends.** A slot
  spent outside a cast (Divine Smite under the 2014 class data) does not
  count, and a slot spent before v26.118 on the same turn is not known.
- **2014 Incapacitated already ends concentration** through the v8.54 rule,
  not through the table; the 2024 table states it as a clause. Same result.
- **The switch report finds procedure-dependent features by keyword.** A
  feature whose text mentions exhaustion, grappling, hiding and so on is
  listed for the GM to adjudicate; a feature that depends on a procedure
  without naming it is missed. Each R release that changes a procedure should
  add its features' ids to the report if the keyword misses them.
- **The non-SRD built-ins are still in the app** (12 subclasses, 12
  backgrounds, 5 feats; CONTRACT 11na lists them). Every character that uses
  one keeps its own copy since v26.109, and the test suite proves a
  character reads the same with the built-ins gone. The release that
  removes them and ships the pack waits on the GM's go-ahead.
- **Gear copied before v26.158 does not name its edition.** Since v26.158
  an item or weapon copied from a built-in names it (11ox), and the host
  holds a player's new gear to it; older copies are read as written and
  never refused. Armour is one record for both, so its copy names none.
- **Items under the 2024 rules (v26.158, 11ox).** Only the SRD gear the app
  already had is checked; SRD 5.2.1's other gear, tools and magic items
  are not built in, as the SRD 5.1 ones never were. Boots of Speed,
  Headband of Intellect, Thieves' Tools and Sentinel Boots keep this app's
  simpler effects and are labelled as this setting's own. A Musket or
  Pistol does not track its Firearm Bullets (no weapon tracks ammunition).
  An item the builder gave its own activation keeps that cost at either
  table. Administering a potion to another creature is the GM's call.
- **Homebrew creature presets name no edition until edited.** They list at
  every table (homebrew always does); the stat block editor sets one.
- **Monsters under the 2024 rules (v26.157, 11ow).** Only the bestiary's
  SRD creatures and the familiar forms have SRD 5.2.1 records (25); the
  rest of SRD 5.2.1's roughly 330 stat blocks are not built in, as the
  SRD 5.1 ones never were. Riders the engine does not roll (a goblin's
  1d4 with Advantage, a wolf's Prone, a boar's or elk's charge) are in the
  stat block text for the GM. A creature in its lair is the GM's tick;
  its higher XP is not modelled (the app awards no XP from CR). An entry
  that took its Initiative score keeps it when the GM changes the choice;
  Roll All again rolls the order afresh.

## Connection (v26.131)

- **No relay is built in.** The shared-secret relay of v26.113 stopped
  resolving and was removed in v26.131 (CONTRACT 11nw). A player whose
  network blocks a direct link needs the table's own relay (11nd), which
  needs a free account or a self-hosted server. No free, no-account relay
  meant for apps is known.
- **Two browsers on one Windows PC fail when Windows Firewall blocks mDNS.**
  The app cannot change that; the failure message names it and the README
  gives the firewall rules. Players on other devices are not affected.
- **Checked only in headless Chromium with local servers.** The relay path is
  proven by `npm run e2e:relay` (a local PeerJS broker and a local TURN
  server, relay forced). It has not been checked against Metered's service, on
  the live GitHub Pages site, on Safari or Firefox, or on a real mobile
  network.
- **Relay details are stored in plain text** in that browser's local storage.
  Anyone using the GM's browser profile can read them; a provider API key
  should be one that can be revoked from the provider's dashboard.
- **The PeerJS broker is still the shared free one.** If it is down, the
  player is told the connection server cannot be reached; there is no
  setting for another broker yet.

## Gameplay

1. **Delayed Blast Fireball: what is the GM's (v26.139, CONTRACT 11oe).**
   The cast holds the bead at the aimed point, it grows at the end of the
   caster's turns, and it bursts when concentration ends or the GM presses
   Detonate. A creature touching the bead (its DEX save, the 40 ft throw)
   is the GM's call: they Detonate on a failure, and move nothing on a
   success, since the bead has no position control. The bead is listed in
   the Hazards panel, not drawn on the map. Nothing ends the spell when its
   minute runs out, since concentration has no timer.
2. ~~**An uneven Magic Missile split has no picker.**~~ Stale since
   v26.105 (CONTRACT 11mw), corrected in v26.153: the target picker lets
   the GM and a player choose one creature more than once for a dart, beam
   or ray spell (`spellAllowsRepeatTargets`), and the cast sends every
   pick in one message.
3. **Thirty-eight rules have an engine and no door** (LEGACY-REGISTER.md section
   3, "Engine, no door"): suffocation, hiding preconditions, encumbrance,
   finesse ability choice, improvised weapons, contest skill choice,
   background equipment and languages, armour
   proficiency on equip, and more. Each is GM-adjudicated today. Before
   building any door, check for a sibling path (TRIAGE-DEAD-ACTIONS.md
   lesson 1).
4. **Twenty-five test-only functions are "superseded (likely)".** They were
   read against a live counterpart but not diffed clause by clause. Diff each
   before deleting; two of v26.89's diffs found live defects.
5. ~~**`migrateSpell` is not called by `migrateState`.**~~ Fixed in v26.107:
   `migrateState` migrates every creature's spellbook to the v3 schema
   (CONTRACT 11my).

### Added in v26.110

- **Wall panels have no contiguity rule.** A spell that places several
  areas (`count`) places each where the caster chooses; a wall of joined
  panels is the GM's call.
- **A player cannot move a movable zone.** The GM's hazard list has the
  arrows (Moonbeam); the player asks the GM.
- **The validator still allows one area entry per spell.** Several of one
  shape go through the area's `count`; different shapes at once wait for
  the reader to take a list.

### Added in v26.107

- **Eighteen built-in spells miss a clause the schema cannot yet carry.**
  Each missing clause is a GM text step on the spell (a `text` effect),
  never a silent no-op, and is supplied by the pull request named below
  (numbers from the spell plan). None is half-fixed here.

  | Spell | Missing clause | Supplied by |
  |---|---|---|
  | Produce Flame | sheds light | done in v26.148 (11on) |
  | Produce Flame | flame stays, hurl it later | done in v26.142 (11oh) |
  | Shocking Grasp | target takes no reactions | done in v26.140 (11of) |
  | Shocking Grasp | advantage against metal armour | a GM step since v26.140; no PR named |
  | Faerie Fire | sheds light | done in v26.148 (11on); objects are a GM step |
  | Shield | +5 AC until your next turn | done in v26.137 (11oc) |
  | Thunderwave | push 10 ft on a failed save | done in v26.145 (11ok); unsecured objects are a GM step |
  | Hold Person | humanoids only | done in v26.110 (11nb) |
  | Hold Person | repeat save each turn | done in v26.137 (11oc) |
  | Moonbeam | movable beam | done in v26.110 (11nb): the GM moves it; no player door yet |
  | Moonbeam | shapechanger rule | not in its record yet (a GM call); no PR named |
  | Moonbeam | beam is a hazard with its own save | done in v26.148 (11on), with its dim light |
  | Counterspell | interrupt a casting, ability check | done in v26.142 (11oh) in combat; out of combat a GM step |
  | Dispel Magic | ability check and dispel | done in v26.141 (11og) for creatures; objects and areas are a GM step |
  | Haste | AC, speed, DEX saves, lethargy | done in v26.137 (11oc) |
  | Haste | extra action | a GM step: shown on the effect, the GM rules on it |
  | Spirit Guardians | aura moves with the caster, exempt creatures | done in v26.110 (11nb) |
  | Spirit Guardians | hazard on entry, halved speed | done in v26.148 (11on) |
  | Vampiric Touch | repeat the attack each turn | done in v26.140 (11of) |
  | Blight | no effect on undead or constructs | done in v26.110 (11nb) |
  | Blight | plants: disadvantage, maximum damage | done in v26.141 (11og); nonmagical plants are a GM step |
  | Wall of Fire | wall or ring | done in v26.110 (11nb) |
  | Wall of Fire | damage on one side only | done in v26.148 (11on) |
  | Cloudkill | cloud drifts 10 ft each turn | done in v26.110 (11nb) |
  | Cloudkill | hazard on entry and turn start | done in v26.148 (11on); heavy obscurement is a GM step |
  | Disintegrate | dust at 0 HP | done in v26.140 (11of); objects are a GM step |
  | Delayed Blast Fireball | bead grows and is held | done in v26.139 (11oe) |
  | Finger of Death | rises as a zombie | done in v26.140 (11of) |

- **`CUSTOM_RESOLVERS` stays.** Mage Armor, Aid and Sleep move to the
  effect kinds in PR 6 (v26.145, 11ok). Since v26.153 a teleport effect
  picks the teleport resolver (11os); Misty Step's built-in record still
  names it as its custom resolver, which resolves the same way.
- ~~**The spell form edits the compiled fields.**~~ Since v26.153 the
  spell editor edits the v3 blocks directly (11os).
- **The validator allows one of each.** One area, one damage effect and one
  status, summon, zone, teleport or hazard per spell, because the compiled
  fields hold only one. PRs 5 to 8 lift each limit as its reader moves to v3.

### Added in v26.106

- **An old per-turn spell effect hits every creature once moved to the
  scheduler.** `migrateLegacyOngoingEffects` gives the scheduled effect the
  creatures it was on (`targetIds`) but no area, and `fireTurnEffects`
  treats an effect with no area as covering the map, so it fires on every
  creature that starts a turn. Only sessions saved before v8.74 with such
  an effect are affected. Kept as it is, because this release changes no
  behaviour; it showed up in the old save the `spell-instances` test plays. *To fix:* in
  the effects release (PR 6 of the spell plan), fire an area trigger with
  no area only on its `targetIds`, and note it in the CHANGELOG as a fix.
  Still open in v26.107.
- **`activeSpellEffects` is still its own store.** The instance id ties
  its records to the others; folding it into `scheduledEffects` waits for
  the effects release, with its tests.

### Added in v26.105

- ~~**Five helpers have no live caller.**~~ Deleted in v26.107 with the
  tests that ran only against them (CONTRACT 11my). `rollSpellOutcome`,
  `quickCastLegendaryPark`, `healBlockedNote`, `applySpellCondition` and
  `spellAttackSetActions` served the two cast paths that now go through
  `SPELL_CAST` (CONTRACT 11mw). Their own tests still run against them.
  *To build:* delete them with those tests in the release that converts
  the built-in spells, not in the instance-store release, which is meant
  to edit no test.
- **No player control opens the pick-a-creature banner with a caster.**
  Nothing in the player view starts spell targeting with a `casterId`, so
  the banner and its `cast_spell` message serve an older client or a
  direct message only; players cast through the cast workflow
  (`adjudicateIntent`). Kept, now on the one cast path, and it sends
  nothing without a caster.

### Added in v26.104

- ~~**Two cast paths still resolve spells their own way.**~~ Fixed in
  v26.105: the GM's quick cast and the host's `cast_spell` build
  `SPELL_CAST` requests and resolve through `resolveSpell` (CONTRACT 11mw).

### Added in v26.103

- **A player's own HUD shows exact numbers with the party banded.** With
  "Exact HP for the party" off, the player's own creature is shown as a
  band on the party card, the top bar and the sheet, as before, but the
  combat HUD and action panel still print its numbers. They always have.
- **Unclaimed PCs are banded.** The party is the CLAIMED characters; a PC
  nobody has claimed yet is treated like any other creature.

### Added in v26.102

- **A PC's faction still splits PCs.** `areHostile` keeps the faction rule
  for creatures that both have one, so two PCs the GM gives different
  factions are enemies, as before. A familiar has no faction of its own, so
  it follows the type rule, like a PC without one.
- **A drain's friendly target reads factions now.** `drainHealTarget` used
  the type rule alone; through `areHostile`, two monsters of different
  factions are no longer friends for a drain.

### Added in v26.99

- **A familiar with no token cannot be asked for.** Revealed means a shown
  token; a familiar the GM keeps off every map is the GM's to hand over
  from the familiar's sheet ("Bonded with").

### Added in v26.98

- **Hits absorbed by temporary hit points do not flash.** The pulse follows
  `hp.current`, as the flash always did, so a hit that only removes
  temporary hit points animates for nobody.
- **Several hits between two broadcasts flash once.** The pulse says that
  something happened and which way the last change went; it does not
  replay each hit, so a count cannot be read from it.

### Added in v26.97

- **Faction is sent as an opaque side.** The side numbers come from the
  sorted faction names, so a player who watches several sessions could
  guess which side is which from the count. The names themselves are not
  sent.
- **The roster's 📜 is hover or select to reveal.** On a phone the GM taps
  the card first, as before.
### Added in v26.96

- **The GM cannot edit a hand-entered sheet in the review.** The review is
  read only: the GM approves or sends it back. A small correction means a
  round trip to the player, or approving and then editing the sheet.
- **The review does not say why a sheet was sent back.** The player sees
  that it was; the reason has to come through chat.
### Added in v26.95

- **Areas are flat except the cylinder.** A sphere, cube, cone or line
  ignores elevation, so a flying creature above a Fireball is still caught.
  *Today:* the GM removes it from the resolver's list.
- **The GM cannot resize a player's area after it is cast.** A player's
  cast resolves at once (the auto path), so the resolver's size fields apply
  to the GM's own casts and to casts not yet rolling. *Today:* the GM asks
  the player to recast, or edits the lingering zone with the hazard tools.
- ~~**A lingering emanation stays where it was cast.**~~ Fixed in v26.110:
  an emanation's zone follows its caster (CONTRACT 11nb).

### Added in v26.94

- **Map-layer and resistance-chip colours are still literals.** v26.94 moved
  every counter, badge and pip to tokens. Hazard fills, vision rings, range
  highlights and the damage-resistance chips (`.dmgmod-chip`) were left; the
  "no modifier" resistance chip is 2.69:1 in the dark theme. *Today:* they
  read, but do not follow the theme.

### Added in v26.92

- **Token labels overlap on the map.** Two tokens a square apart draw their
  name labels and condition stacks over each other. The roster no longer
  collides (v26.92); the map labels were not part of that fix.

### Added in v26.91

- **A player's initiative roll before combat stays in chat.** The host
  places a player's roll only while initiative is running. *Today:* the GM
  starts initiative first, or types the roll.

### Added in v26.90

- **Spells known is not derived for every caster.** The SRD tables cover
  Bard, Ranger, Sorcerer and Warlock (spells) and Bard, Cleric, Druid,
  Sorcerer, Warlock and Wizard (cantrips). Eldritch Knight, Arcane Trickster
  and Artificer have no table (not SRD). A multiclass character with a
  preparing class gets no derived spells-known limit, because a spellbook
  entry does not record which class it was learned through. A spell granted
  by a race or feat counts against the limit. A wizard's spellbook growth
  (six at 1st, two a level) is not checked. *Today:* the GM sets
  `knownLimit` or `cantripsKnownLimit` in the spell panel. (CONTRACT 11mh)
- **`tools/check-call-arity.js` reads quotes inside comments.** An
  apostrophe in a `//` comment inside a multi-line call can shift its string
  tracking and report a call far away. v26.90 avoided it by rewording; the
  checker itself is unchanged.

## Interface

6. **The top bar still wraps between 641 and 768px.** At 640px and below it
   is one 53px row since v26.114 (CONTRACT 11nf). On a small tablet it takes
   two rows (79px at 768px); open drawers sit above it at every width.
6b. **Personality Traits writes the stat block's `traits` field.** The
   sheet's Personality Traits box writes `traits`, a DM field that holds a
   stat block's trait list; `COSMETIC_FIELDS` names `traits_text`, which
   nothing writes. A player's traits were always refused by the host (since
   v26.119 the box shows read-only), and on an NPC the box overwrites the
   stat block's traits. *To fix:* move the text to its own field through
   `migrateState` (a string in `traits` moves across). Found in v26.119
   (CONTRACT 11nk).
6d. **Picking a lock ignores tool proficiency.** The lock check adds DEX
   and the item bonus from thieves' tools, but not proficiency with them;
   the roll list's Tool checks row does count it. *To fix:* have the lock
   check call `toolCheckMod`. Found in v26.124 (CONTRACT 11np).
6e. **Class weapon and armour training are read from 2024 prose.**
   `CLASS_INFO` describes the classes as the 2024 rules do (a Rogue's
   "Martial weapons with Finesse or Light", a Druid with light armour and
   shields only), and `inferWeaponProfsFromClass` /
   `inferArmorProfsFromClass` read that prose when an old save has no
   training. A 2014 Rogue gets martial weapons; a 2014 Druid loses medium
   armour. The class defaults (CONTRACT 11nv) do not offer training for
   this reason. *To fix:* give each class record structured training for
   its edition, as the species records now have. Found in v26.130.
6f. **Coins weigh nothing.** The SRD has fifty coins to the pound;
   `carriedWeightOf` counts items only, so a dragon's hoard is carried
   free. *To fix:* add the purse's weight in `carriedWeightOf`, behind the
   variant rule if the GM prefers. Noted in v26.134 (CONTRACT 11nz).
6g. **The built-in bestiary has no creature types.** The sheet and the
   stat block can set one since v26.134, but a placed Goblin or Skeleton
   has none, so type-limited spells leave it to the GM. *To fix:* add
   `creatureType` to the SRD presets in game-data.js. Noted in v26.134
   (CONTRACT 11nz).
6i. **The old gate let a player write `class`, hit dice and feats freely.**
   Only `classes`, `subclass` and `level` were gated before v26.136, so the
   GM's notice names Class and subclass and Level whenever a save had
   players, even one that asked for approval. That is what the notice is
   for; it is recorded so it is not read as a fault. Noted in v26.136.
7. **Spacing tokens are adopted for new rules only.** Most padding and margin
   values in `styles.css` are still literal pixels. Radii and type are fully
   converted.
8. **363 inline style objects remain in app.js.** The six most repeated
   were named (`.u-row`, `.u-row-end`, `.u-stack`, `.u-note`,
   `.dock-content`, `.settings-label-sub`). The rest are one-offs or
   computed (positions, colours from data).
9. **Contrast was audited on the main table views only.** axe-core 4.10.2
   ran colour-contrast, button-name, label, image-alt and ARIA-value rules on
   the GM's and the player's table at 1440px in all 12 themes. It found 32
   failures in 4 causes, all fixed (CHANGELOG), and none after. Dialogs, the
   character sheet, the bestiary and the cast workflow were not opened in that
   pass.
10. **Touch targets were not measured everywhere.** Dock tabs, roster actions
    and the party Place button grow at 768px and below; other small buttons
    (`.btn.xs` outside the roster) were not audited.

## Tooling

11. **`tools/enrich-spells.js` is not wired into `package.json`**, on purpose:
    it rewrites `game-data.js`. The orphan checker notes it on every run.
12. **The two-browser e2e is outside `npm test`.** It needs Playwright, a local
    PeerJS server and a browser. Run it with `npm run e2e:two-browsers` after
    the setup in its header. The relay-only check (`npm run e2e:relay`, v26.112)
    is outside it for the same reason, and also needs `node-turn`.
