# D&D 5e Rules Traceability Matrix (2014 and 2024)

**Audit date:** v26.103 (ruleset columns: v26.108, content editions: v26.109, area options: v26.110; v26.112, v26.113 and v26.131 change no rule, only how players connect) · **Suite:** 281 test files, 7793 tests, 0 failures ·
**Gates:** all 14 pretest checks pass, including build freshness, undefined identifiers, spell schema and 17/17 integration.

Every row records: what is **implemented**, the **source module** (function or
table in `app.js`), the **automated tests**, what remains **manual**, the
**known limitation**, and how a **GM override** works.

Throughout, "GM override" has a consistent meaning: the GM may set the resulting
field directly on the entity, and an explicit value always beats a derived one.
That is a deliberate design rule, not a per-feature accident.

## Rulesets: 2014 and 2024

Since v26.108 the table has a ruleset (CONTRACT 11mz). The 2014 column is what each section below describes. The 2024 column says what a 2024 table gets today: **Shared** means the rule is the same in both editions and its tests also run under 2024 (`npm run test:2024`); otherwise the 2014 rule still applies and the column names the release that brings the 2024 rule. Since v26.111 a GM can choose 2024 (CONTRACT 11nc); it is marked **partial** and Settings lists the procedures still on 2014.

| Section | 2014 (SRD 5.1) | 2024 (SRD 5.2.1) |
| --- | --- | --- |
| 1. Ability checks | Automated | Shared: same rule; the Study and Influence actions since v26.143 (`actions-2024`) |
| 2. Saving throws | Automated | Shared |
| 3. Attacks | Automated | Shared; weapon mastery since v26.146 (`weapon-mastery`) |
| 4. Damage and healing | Automated | Shared |
| 5. Temporary hit points | Automated | Shared |
| 6. Death and dying | Automated | Shared |
| 7. Concentration | Automated | Automated since v26.116: DC capped at 30; Incapacitated ends it (`core-procedures-2024`) |
| 8. Conditions | Automated | Automated since v26.116: the SRD 5.2.1 Grappled, Incapacitated and Invisible; exhaustion as -2 per level to D20 Tests and -5 ft Speed (`core-procedures-2024`) |
| 9. Movement | Automated | Shared |
| 9b. Teleportation | Automated | Shared |
| 10. Resting | Automated | Automated since v26.116: all Hit Dice back; exhaustion -1 with no food check. Interruptions are the GM's call, named in the rest prompt (no rest timer) |
| 11. Action economy | Automated | One spell slot per turn since v26.118 (`inspiration-slot-per-turn`); the 2024 actions since v26.143: Unarmed Strike grapple and shove as saves, Hide at DC 15 with Invisible, Search, Study, Influence, Help with a proficiency, Magic and Utilize (`actions-2024`) |
| 12. Weapons | Automated | Mastery since v26.146 (R7); 2014 records until R12b |
| 13. Armour and AC | Automated | Shared |
| 14. Spell slots | Automated | The 2024 Paladin and Ranger since v26.150 (slots from level 1, multiclass rounds up); the 2024 full casters since v26.151, whose columns equal the 2014 table (`casters-2024`) |
| 15. Pact Magic | Automated | Shared: the 2024 Spell Slots and Slot Level columns equal the 2014 table (checked in `casters-2024`); Magical Cunning since v26.151 |
| 16. Spellcasting restrictions | Automated | Automated since v26.118: one spell slot per turn, any turn, replaces the bonus-action rule; cantrips, rituals and feature casts are not limited (`inspiration-slot-per-turn`) |
| 16b. Spell target limits | Automated | Shared |
| 16c. Areas of effect | Automated | Shared (emanations, rings, drifting and movable zones since v26.110; the 2014 spell records until spell coverage) |
| 17. Spell scaling | Automated | Shared |
| 17b. Roll modifiers from spells | Automated | 2014 spell records until spell coverage |
| 18. Corrected spells | Automated | Cantrips and 1st level in both editions since v26.154, 2nd level since v26.155, 3rd level since v26.156, each checked against its SRD entry (`srd-spells-text`, `spells-10a`, `spells-10b`, `spells-10c`); levels 4 and up still the 2014 records; spell damage plus the caster's spellcasting modifier (Spiritual Weapon, Flame Blade 2024) and 2024 healing of any creature type since v26.155 (`spells-10b`); the spell editor sets a spell's edition and makes the other ruleset's version since v26.153 (`spell-editor`); SRD 5.2.1 target 265 of 339 |
| 18c. Delayed Blast Fireball | Automated | Shared (v26.139) |
| 18d. Repeat attacks and spell riders | Automated | Shared (v26.140): 2014 spell records cast as written at both tables |
| 18e. Dispel Magic and Blight's plants | Automated | Shared (v26.141): 2014 spell records cast as written at both tables |
| 18f. Counterspell and Produce Flame held | Automated | Shared (v26.142): 2014 spell records cast as written at both tables |
| 18g. Spell light and zone clauses | Automated | Shared (v26.148): 2014 spell records cast as written at both tables |
| 18b. Lingering spell effects | Automated | Shared (v26.137): repeat saves, overlays; Haste's aftermath uses the SRD 5.2.1 wording at both tables |
| 19. Character progression | Automated | The six martial classes since v26.150 (`classes-2024`; see 19e) and the six casters since v26.151 (`casters-2024`; see 19f), and the twelve subclasses since v26.152 (`subclasses-2024`; see 19g); feats, Fighting Style feats and the Ability Score Improvement as +2, +1/+1 or a feat since v26.149 (`origins-2024`) |
| 19b. Character creation by hand | Automated | Automated since v26.149: 2024 species, backgrounds, Origin feats and languages in the builder (`origins-2024`); see 19d |
| 20. Multiclassing | Automated | 2024 spell slots (Paladin and Ranger round up) since v26.150; multiclass proficiencies and prerequisites still 2014 |
| 21. Monsters | Automated | Since v26.157: 25 SRD 5.2.1 stat blocks (13 bestiary creatures, 12 familiar forms); the Initiative score, a GM choice in the tracker; Gear; Legendary uses in a lair (`monsters-2024`). SRD 5.2.1 has no lair actions; a 2014 stat block's play as written. XP in a lair is not modelled |
| 22. Vision | Automated | Shared |
| 23. Environmental rules | Automated | Exhaustion a hazard gives means the 2024 levels since v26.116; travel data later |
| 24. Magic items | Automated | Since v26.158: one record for both where the SRDs agree, the 2024 Cloak of Elvenkind beside the 2014 one; drinking a potion is a Bonus Action (`items-2024`) |

**The switch and the procedure overrides (v26.111, CONTRACT 11nc).** The GM switches the ruleset through a confirm panel that reports, per character, content not written for the new ruleset (with whether a counterpart exists), each procedure that plays differently, each creature's exhaustion before and after, and the features that lean on a changed procedure, for the GM to adjudicate. Each player gets a whisper about their own character. The GM may take each of eight procedures from either ruleset.

| Procedure | 2014 (SRD 5.1) | 2024 (SRD 5.2.1) | Override |
| --- | --- | --- | --- |
| Exhaustion | Automated | Automated (v26.116) | Settings, Procedures |
| Surprise | Automated | Automated (v26.116): disadvantage on initiative, no lost turn | Settings, Procedures |
| Grapple and shove | Automated | Automated since v26.143: a Strength or Dexterity save against 8 + Strength modifier + Proficiency Bonus; the escape a check against it | Settings, Procedures |
| Hiding | Automated | Automated since v26.143: DC 15, out of every enemy's sight past three-quarters cover; Invisible while hidden; found by one enemy is found | Settings, Procedures |
| Inspiration / Heroic Inspiration | Automated (v26.118): the GM awards it on the sheet; spent for advantage on an attack, save or check, offered on the roll surface, the attack flow and the attack card's save. Since v26.135 the holder gives it to another player character from their sheet, and can mark it spent on a roll made at the table (CONTRACT 11oa) | Automated (v26.118): spent after a roll to reroll the lower d20 (attack, the target's save, the roll surface) or the lowest damage die; a Human regains it on a long rest from R8. Since v26.135 a second one awarded to a holder goes to the player character the GM picks, else it is lost (CONTRACT 11oa) | Settings, Procedures |
| Weapon mastery | none in 2014 | Automated (v26.146): chosen on the sheet per the class tables, changed after a long rest; all eight properties on the attack screen (CONTRACT 11ol) | Settings, Procedures |
| One spell slot per turn | Automated (bonus-action rule) | Automated (v26.118) | Settings, Procedures |
| Long-rest recovery | Automated | Automated (v26.116) | Settings, Procedures |
| A spell from the other edition | Refused at the cast | Flagged on its row, casts as written | n/a |
| Pickers while partial | n/a | each kind with no 2024 built-ins lists the 2014 ones, labelled "(2014 rules)"; a player may add them. Spells since v26.154: one record per name, and the 2014 ones of the levels not yet written (level 4 and up since v26.156) | n/a |

Tests: `ruleset-switch` (26 tests; 25 also pass under the 2024 default, the one that does not checks that 2014 is the default), `rulesets`, `content-editions`.

**Content editions (v26.109, CONTRACT 11na).** Every content record carries an edition and a source; pickers list the table's edition, content for both, homebrew and the character's own; the GM has a "Show other edition" filter; the host refuses a player's addition that fits neither the table nor the character. Tests: `content-editions` (also in the shared 2024 run), `rulesets`.

| Content | 2014 (SRD 5.1) | 2024 (SRD 5.2.1) |
| --- | --- | --- |
| Classes | 12, SRD 5.1 | 12, SRD 5.2.1: the martial classes (v26.150) and the casters (v26.151) |
| Subclasses | 12 SRD 5.1; 12 not in either SRD, copied into each character that uses one | 12, SRD 5.2.1, one per class, with the Circle of the Land tables (v26.152) |
| Species | 9, SRD 5.1, with type, senses, languages, skills, resistances and traits as data (v26.130) | 9, SRD 5.2.1, with lineages and traits (v26.149) |
| Backgrounds | Acolyte (SRD 5.1); 7 Burrows & Badgers (2014 shape); 12 not in either SRD, copied | 4, SRD 5.2.1 (v26.149); the Burrows & Badgers ones are hidden unless the GM shows the other edition |
| Feats | 5, none in SRD 5.1, copied | 17, SRD 5.2.1, in four categories (v26.149) |
| Spells | 180 of 319, SRD 5.1: 52 before, and every spell of levels 0 to 3 (v26.154 to v26.156); 70 are one record for both | 183 of 339, SRD 5.2.1: every spell of levels 0 to 3 (v26.154 to v26.156); levels 4 and up list the 2014 ones, labelled, and cast as written |
| Items, weapons, armour | 32 weapons, 12 armours, 4 magic items and 20 items are one record for both SRDs (v26.158); SRD 5.1 only: the Lance, Trident, Warhammer, War Pick, Net, Cloak of Elvenkind and Hempen Rope; gear the app models its own way, and Burrows & Badgers gear, fits both | SRD 5.2.1 (v26.158): the Lance, Trident, Warhammer, War Pick, Musket, Pistol, Rope, Firearm Bullet and Cloak of Elvenkind |
| Monsters | 28 SRD 5.1 stat blocks; this setting's creatures, the campaign NPCs, map objects and the animals in neither SRD fit both (v26.157) | 25, SRD 5.2.1 (v26.157); the Orc, Poisonous Snake, Quipper and Sea Horse have none |
| Conditions | SRD 5.1; this app's extra states fit both | Grappled, Incapacitated, Invisible from SRD 5.2.1 (v26.116); the other twelve read as SRD 5.1 |

---

## 1. Ability checks

| | |
| --- | --- |
| **Implemented** | `d20 + ability modifier + proficiency / expertise / half proficiency + item bonus`. Advantage and disadvantage combine and cancel. Sight- and hearing-dependent checks auto-fail for Blinded / Deafened. Reliable Talent floors the die at 10 for proficient checks. **Initiative** is a DEX check: d20 + `initiativeModifierOf` (DEX + Jack of All Trades + feats such as Alert), the one number the tracker, the HUD, the sheet and the statblock all read since v26.91 (CONTRACT 11mi). A player's own initiative roll is a request: the host keeps the d20 and adds its own modifier. **Tool checks** (Thieves' Tools) count tool proficiency and expertise, not a skill proficiency (v26.124, CONTRACT 11np). |
| **Source** | `resolveCheckWithConditions` (L1868), `skillCheckMod`, `toolCheckMod`, `abilityCheckMod`, `resolveD20` (L19238), `initiativeModifierOf`, `adjudicateInitiativeRoll`, `sortInitiativeEntries` |
| **Tests** | `d20-service`, `proficiencies`, `backgrounds`, `levelup` (Reliable Talent), `conditions-matrix` (auto-fail), `initiative-one-source`, `sheet-one-home` (tool checks) |
| **Manual** | Whether a given check *requires* sight or hearing - the caller passes `requiresSight` / `requiresHearing`. There is no per-skill sense table. Anything the rules do not decide, a player asks for with **Ask the GM** (top bar; on a phone, the top bar's More menu since v26.114) since v26.61: the GM answers Yes or No on the request card and the answer is posted to the chat (CONTRACT 11ld). A player asks to make a check with **Request check** in the top bar, which had no reachable button before v26.61. |
| **Limitation** | Group checks and passive-vs-active contests are supported, but "working together" (help granting advantage) is a generic modifier, not a modelled action. |
| **GM override** | `entity.skillProfs[skill]` sets any level directly; `skillBonuses[skill]` on a stat block replaces the whole computation. `initiativeOverride` replaces the derived initiative modifier (blank returns to it); a roll the GM types in the tracker is never replaced by a player's. |

## 2. Saving throws

| | |
| --- | --- |
| **Implemented** | Proficiency, magic-item bonuses (Ring of Protection `+1` to all), condition-driven auto-failure (STR/DEX while Paralyzed, Petrified, Stunned, Unconscious), condition disadvantage (Restrained on DEX, exhaustion 3 on all), advantage (Danger Sense on DEX, Magic Resistance vs spells), and Legendary Resistance converting a failure to a success. |
| **Source** | `resolveSaveWithConditions` (L1842), `savingThrowMod`, `useLegendaryResistance` |
| **Tests** | `conditions-matrix`, `exhaustion`, `armor`, `magic-items`, `monsters`, `cross-system`, `save-auto-fail`, `save-paths-agree` |
| **Manual** | Whether an effect is *magical* - the caller passes `opts.magical`, which gates Magic Resistance. |
| **Limitation** | **Aura of Protection** (Paladin 6) applies since v26.5: the paladin's Charisma modifier, minimum +1, to its own saves and those of allies within 10 ft (30 ft from 18th level), measured from the tokens at the moment of the save, only while the paladin is conscious, and not stacking with a second paladin's (CONTRACT 11iz). **Aura of Courage** (Paladin 10) since v26.15: allies in the same range cannot be frightened, and an ally already frightened has the condition suppressed while it stays in range (CONTRACT 11jj). Allies are decided by `sameSide`, so a monster ally needs the same `faction`. A character sheet's printed save totals do not include it, because it depends on where the creature stands. **Every save goes through `resolveSaveWithConditions`** since v26.1, including the two paths that roll most of them in play. The attack cinematic sends only the d20 faces and any situational mode the GM chose; the host recomputes the total and verdict in `ATTACK_UPDATE`, so a Ring of Protection, Bless and Bane, Magic Resistance, condition modes and automatic failure all apply, and nothing a client claims about the modifier, the total or success survives. A lingering zone's tick calls the same resolver. Before v26.1 the cinematic ignored the ring, Bless and Magic Resistance, the zone tick ignored the ring and Magic Resistance, and a player could claim a +20 save modifier through the host's handler. A save counts as against magic when a spell asks for it, repeat saves to end a spell's effect included. **The GM's mode buttons on the cinematic are situational**: they add advantage or disadvantage on top of the rules, which are shown beside them; to overrule a rule, the GM removes the condition or modifier behind it. **Legendary Resistance** converts a failed save in the cinematic, automatic failures included, from a button the GM is offered on the failure (v26.0). Since v26.4 every other save a creature with uses left fails - a zone's tick, a repeat save, a concentration check, an environmental hazard, the quick pick-a-target cast - waits for the GM's ruling before any of the failure is applied, and the hazard screen offers the same button on its rolled saves (CONTRACT 11it, 11iu, 11iv, 11iy). A save against a Stunning Strike waits on the same ruling since v26.47 (CONTRACT 11kp). |
| **GM override** | `saveBonuses[ability]` replaces the derived total outright. |

## 3. Attacks

| | |
| --- | --- |
| **Implemented** | Distance between creatures is measured edge to edge, by each creature's footprint - a table decision confirmed in v26.72: two Medium creatures with a 5 ft gap reach each other with a 5 ft weapon or a touch spell, a 10 ft gap does not (CONTRACT 11lo). Prepare/commit transaction with ability selection, proficiency, range and reach, cover (from walls and from intervening creatures, through `coverForTargets` - which the target picker, the foe roster and area spells also use since v25.8: before it those three measured an empty map and reported no cover anywhere, so a line-of-effect spell targeted through stone and a Fireball reached round corners; CONTRACT 11is), ranged-in-melee disadvantage, condition advantage from both sides, Prone's range-dependent rule, auto-crit within 5 ft of a Paralyzed/Unconscious target, Sneak Attack eligibility, and Multiattack. |
| **Source** | `prepareWeaponAttack` (L4946), `commitAction`, `conditionRollContext`, `sneakAttackFor` |
| **Tests** | `weapon-attacks`, `targeting-cover`, `cover`, `cover-blocks-effects`, `conditions-matrix`, `levelup`, `monsters`, `cross-system` |
| **Manual** | Improvised weapons and called shots. Underwater attack restrictions are computed (`underwaterAttackRule`) but the attack path does not consult them. |
| **Correction (v26.17)** | **Weapon damage dice were never rolled on the attack flow**: every hit dealt only its modifier (a longsword hit for 2), crits doubled nothing, and Sneak Attack was never added. Fixed in `buildWeaponAttackCinematic` (CONTRACT 11jl). |
| **Correction (v26.42)** | **A weapon from the sheet attacked with the wrong numbers**: the attack path read only `damage`/`kind`/`range`, which Armoury, hand-made and built-in creature weapons do not carry, so a +5 1d8 + 3 longsword hit at +3 for 1d4 + 3 bludgeoning, a bow could not shoot past 5 ft, and a second damage part was dropped. A printed attack is now resolved as written (`weaponAttackView`), with Rage, Archery, Dueling and Great Weapon Fighting on top; Armoury weapons keep their properties (CONTRACT 11kk). Since v26.48 an Armoury weapon's numbers follow the character's proficiency and ability scores until edited by hand (CONTRACT 11kq); a hand-made printed attack's numbers are as typed; since v26.44 the attack flow offers the two-handed and thrown grips, checked by the host (CONTRACT 11km). |
| **Limitation** | Two-weapon fighting and the ready action are modelled in the economy but not as distinct attack transactions. |
| **GM override** | `attacksPerAction` on the entity beats both Multiattack and Extra Attack; `advMode` can be forced on any request. |

## 4. Damage and healing

| | |
| --- | --- |
| **Implemented** | One pipeline for every source. Resistance halves (rounding down), vulnerability doubles, immunity negates, and resistance plus vulnerability cancel. Massive damage causes instant death. Healing cannot exceed the maximum and cannot revive the dead, **adds the caster's spellcasting modifier once per cast**, and **does not reach undead or constructs** unless the spell says it does. Critical hits double dice, not modifiers. |
| **Source** | `applyHpTransaction` (L5881), `autoMitigationForType`, `damageModsOf`, `applyEnvironmentalDamage` (L4807), `healingSpellAmount` and `healingExcluded` (via `buildSpellTargetAttack`; `rollSpellOutcome` was deleted in v26.107, CONTRACT 11my) |
| **Tests** | `hp-pipeline`, `hp-invariants`, `mitigation`, `healing-spells`, `legacy-cast-paths`, `environment`, `cross-system` |
| **Manual** | Damage type for improvised sources - the caller supplies it. |
| **Limitation** | **`applyHpTransaction` expects an already-mitigated amount.** The attack path resolves resistance upstream; `applyEnvironmentalDamage` resolves it itself; since v26.19 lingering zones and ongoing ticks go through `mitigateDamage` (before it, a fire-resistant creature took a Wall of Fire in full, CONTRACT 11jn). Passing a raw number directly to `ENTITY_HP_ADJUST` still ignores resistance, which is what a GM's manual adjustment wants. |
| **GM override** | `mitigation` may be forced per transaction to `'normal'`, `'resist'`, `'immune'` or `'weak'`. |

> **Row correction (v25.2).** The healing clauses above are new to the row
> because they were new to the game. `healingSpellAmount` and `healingExcluded`
> were called only from a reducer case nothing dispatched, and a real cast took a
> third inline path that added no modifier and checked no creature type - so
> **Cure Wounds from a +4 cleric healed 1d8 rather than 1d8+4**, and undead were
> healed normally (CONTRACT 11im).
>
> **Row correction (v26.3).** v25.2 fixed the full cast path and missed a
> fourth: the quick pick-a-target cast (`rollSpellOutcome`, used by the DM's
> sheet and radial casts and by the host's handler for a player's
> `cast_spell`). It still rolled bare dice with no caster and no creature-type
> check: Cure Wounds from a WIS 18 cleric healed 1..8, and an Undead was healed.
> It now takes the caster and calls the same two functions (CONTRACT 11ix).

## 5. Temporary hit points

| | |
| --- | --- |
| **Implemented** | Absorbed before hit points; they do not stack - a new grant only replaces an existing pool if it is larger. Not affected by healing. |
| **Source** | `grantTempHp` (L6016), `applyHpTransaction` |
| **Tests** | `temp-hp`, `cross-system` |
| **Manual** | None. |
| **Limitation** | Temporary hit points have no duration; they persist until spent or cleared. |
| **GM override** | `grantTempHp(entity, n, 'replace' \| 'keep')` forces either outcome. |

## 6. Death and dying

| | |
| --- | --- |
| **Implemented** | Dropping to 0 knocks a creature unconscious; death saves at three successes / three failures; a natural 20 restores 1 hit point; a natural 1 counts double; damage while at 0 causes an automatic failure and a critical hit causes two; stabilising; massive damage instant death; exhaustion 6. |
| **Source** | `applyHpTransaction`, `MEDICINE_STABILIZE` (dispatched from the token context menu), `usesDeathSavesFor` (L4326 region), `setExhaustionLevel` |
| **Tests** | `death-saves`, `stabilize-nonlethal`, `hp-invariants`, `exhaustion` |
| **Manual** | Who counts as a "named NPC" for death-save eligibility. Stabilising: select the medic, right-click the dying creature. |
| **Limitation** | None known. A dying creature rolls its death save automatically at the start of its turn (`INIT_ADVANCE`, since v8.52) and the roll is logged; the sheet's button rolls one outside the turn order. (This row said otherwise until v26.73.) |

> **Row correction (v24.8).** This row listed stabilising under **Implemented**
> and cited `MEDICINE_STABILIZE` from the day it was written, and nothing
> dispatched that case, so **no creature could be stabilised by anyone**. The
> same overclaim as row 7's concentration entry: a row citing code that cannot
> be reached. The door is built and the claim is now true. The spend also went
> through the shared action transaction, which means it is skipped out of
> combat, like every other action (CONTRACT 11ii).
| **GM override** | `usesDeathSaves: true \| false` forces eligibility either way. |

## 7. Concentration

| | |
| --- | --- |
| **Implemented** | One concentration effect at a time; a new cast ends the old; a CON save on damage at DC 10 or half the damage, whichever is higher; incapacitation and death end it. |
| **Source** | `endConcentration` (since v26.106 it ends the spell instance the caster holds, `concentrationInstanceId`, and lists it with `spellInstanceRecords`; CONTRACT 11mx), the `concentratingOn` block in `ENTITY_HP_ADJUST` (reads `result.concentrationCheck` off the transaction), `resolveSaveWithConditions`, `conditionIsIncapacitating` |
| **Tests** | `concentration-damage`, `concentration-library`, `control-spells`, `exhaustion`, `spell-instances` |
| **Manual** | Concentration on non-spell effects. |
| **Limitation** | None known. The save is AUTO-ROLLED through `resolveSaveWithConditions` at DC max(10, half the damage), a failure calls `endConcentration` and logs the roll, and each damage packet is its own `ENTITY_HP_ADJUST` so each triggers its own check. (This cell previously said the save was prompted, describing a version that no longer exists.) |
| **GM override** | `ENTITY_PATCH` clears `concentratingOn` directly. |

## 8. Conditions

| | |
| --- | --- |
| **Implemented** | All **14** core conditions as data in `CONDITION_RULES`, plus the terminal states Dead and Broken. Every clause - advantage, auto-failed saves, speed, action economy, crits, visibility, dropped items, falling prone, resistance, condition immunity - is derived, never hardcoded. Implications resolve transitively (Unconscious → Incapacitated + Prone). |
| **Source** | `CONDITION_RULES` (L446), `conditionProfile` (L1448), `conditionRollContext` |
| **Tests** | `conditions-matrix` (109 tests, one per clause, with a completeness check that fails the build if a table key is untested) |
| **Manual** | Nothing *inflicts* conditions automatically outside spells and the hazard path. |
| **Limitation** | `conditionAutoEnds` covers only Grappled's two documented end conditions. |
| **GM override** | `ENTITY_TOGGLE_CONDITION`; `conditionImmunities` blocks application entirely. |

## 9. Movement

| | |
| --- | --- |
| **Implemented** | Speed by mode, difficult terrain, crawling while prone, Dash, squeezing, condition speed overrides (Grappled/Restrained to 0), exhaustion halving and zeroing, heavy-armour and encumbrance flat penalties, class speed bonuses, opportunity attacks, forced movement and teleportation exempt from Frightened's approach restriction. Painted difficult and flood zones cost double since v26.74 (CONTRACT 11lq), and Grease, Entangle and Web leave a difficult zone where they are cast since v26.75 (CONTRACT 11lr). A creature restrained by Web or Entangle can spend its action on the Strength check to break free since v26.76 (CONTRACT 11ls). Since v26.145 every push or pull (a shove, Repelling Blast, Thunderwave) is one forced-movement plan: straight away from or toward its source in 5-ft steps, stopping before a wall or a hostile creature and never ending in an occupied space (CONTRACT 11ok; `forced-movement`). |
| **Source** | `moveBudget` (L1164), `prepareMove` (L6295), `conditionSpeedProfile` |
| **Tests** | `movement`, `movement-penalties`, `movement-transaction`, `positioning`, `jumping`, `conditions-matrix`, `environment`, `cross-system` |
| **Manual** | Underwater movement cost (`underwaterMovementFor` is computed but not consulted by `prepareMove`). |
| **Limitation** | Ordering is fixed: flat penalties apply to base speed, then multipliers. This is correct for the cases tested but is a convention, not a rule the books state. |
| **GM override** | Forced and teleport movement kinds bypass willing-movement restrictions; `isDM` bypasses budget checks. |

## 9b. Teleportation

| | |
| --- | --- |
| **Implemented** | A teleport is a movement with its own kind: no movement budget charged, no clamping to the creature's speed, no opportunity attack provoked, exempt from Frightened's approach restriction, and the arrival fires any scheduled area the creature lands in. A rider on a controlled mount is carried. A spell that teleports declares it in a `teleport` block (`rangeFt`, `self`, `requiresSight`, `requiresUnoccupied`) and is routed to the shared resolver by `customResolution: "teleport"`. The destination is validated against the spell's own reach, the caster's line of sight and line of effect, and the required empty space, in `prepareSpellCast` - so an illegal destination refuses the cast and spends no slot and no action. Range is measured from the CASTER even when the spell moves somebody else. |
| **Source** | `prepareMove` `kind: 'teleport'`, `teleportDestinationLegal`, `teleportMoverId`, `spellReachFt`, `CUSTOM_RESOLVERS.teleport`, `areaOriginLegal` |
| **Tests** | `teleport-spells`, `positioning`, `movement-transaction`, `opportunity-attack`, `effect-scheduler`, `scheduler-integration` |
| **Manual** | Which square to appear in is always the player's choice; nothing picks one automatically. A teleport that would cross planes, or one whose destination the GM rules unseen for a reason no wall models, is a GM call. |
| **Limitation** | **Misty Step is the only teleport in the library.** Thunder Step, Dimension Door and Shadow Step are not modelled, so they carry no `teleport` block and casting them teleports nobody; Shadow Step exists only as a subclass feature's description text. The resolver is spell-agnostic and needs only the data block, so adding one is a `game-data.js` change. A teleport of more than one creature (Dimension Door's willing passenger) has no model: `teleportMoverId` returns a single mover. Vertical destinations are ignored - a teleport does not change `elevation`. |
| **GM override** | A DM cast passes `isDM`, which skips ownership but NOT the destination rules, since those are the spell's text rather than a permission. To place a creature anywhere regardless, the DM drags the token, which goes through `MOVE_TOKEN` as a reposition. |

## 10. Resting

| | |
| --- | --- |
| **Implemented** | Short rest restores short-rest feature resources, Pact Magic slots and hit dice spending; long rest restores hit points, half the hit dice, all slots, all feature uses, magic-item charges, and reduces exhaustion by one **given food and drink**. |
| **Source** | `SHORT_REST` / `LONG_REST` reducers, `restoreFeatureUses`, `rechargeItems`, `exhaustionAfterLongRest` |
| **Tests** | `long-rest`, `rest-hitdice`, `hit-dice`, `exhaustion`, `timed-effects`, `progression` |
| **Manual** | Interrupting a rest. |
| **Limitation** | A creature at 0 hit points cannot benefit from a long rest, which is enforced - but partial rests are not modelled. Since v26.46 the one-per-24-hours limit is measured in game hours, and a rest nobody can take moves no time (CONTRACT 11ko). |
| **GM override** | `foodAndDrink: false` on the action suppresses exhaustion recovery. |

## 11. Action economy

| | |
| --- | --- |
| **Implemented** | Action, bonus action, reaction and free interaction per turn, tracked per creature; Extra Attack; Action Surge banks an extra action on the fighter's own turn, drawn by the next action, attack or action spell and lost at the turn's end (v26.21, CONTRACT 11jp); item activation spending the declared cost; reactions blocked while incapacitated or surprised. From the player's action drawer, Dash and Disengage take the action before the move (v26.7, CONTRACT 11jb), Cunning Action pays for Dash, Disengage or Hide with the bonus action, Patient Defense (Dodge) and Step of the Wind (Dash or Disengage, jump doubled) do it for 1 ki (v26.21, CONTRACT 11jp), the object interaction spends the free interaction rather than the action, and Stand up stands for half the speed when that much movement is left (v26.8, CONTRACT 11jc). Dodge imposes disadvantage on attacks the dodger can see and grants advantage on its DEX saves until the start of its next turn, and is lost while incapacitated or at speed 0 (v26.10, CONTRACT 11je). |
| **Source** | `prepareAction` / `commitAction`, `normalizeEconomy`, `ACTION_KINDS`, `conditionEconomyProfile`, `workflowForOption`, `standUpCheck` |
| **Tests** | `action-economy`, `action-service`, `live-combat`, `timed-effects`, `cross-system`, `dash-disengage-cunning`, `minor-actions`, `help-action`, `dodge-action`, `hiding`, `ready-lifecycle` |
| **Manual** | Readied actions fire by GM decision, from the token menu; one not fired lapses at the start of the readier's next turn (v26.14, CONTRACT 11ji). |
| **Limitation** | Legendary actions are tracked separately from the normal economy and reset on `INIT_ADVANCE`, not on a strict "end of another creature's turn" trigger. **Hide** (since v26.11) rolls Stealth, gives a hidden attacker advantage and attacks on it disadvantage, keeps it off players' screens, and ends when it attacks, casts aloud, or a hostile can see it clearly or meets its Stealth with passive Perception. Since v26.12 it is per observer: each hostile creature spots it separately, a player is sent it only once their own creature has spotted it, and it is re-checked when light, walls or the creatures present change, not only on moves. **Search** with Perception rolls against the Stealth of each hidden creature the searcher can see and spots those it meets (v26.13). Hearing is not modelled (CONTRACT 11jf, 11jg, 11jh). At a 2024 table (v26.143, CONTRACT 11oi): grapple and shove are Unarmed Strike options the target saves against (Strength or Dexterity, its choice; DC 8 + Strength modifier + Proficiency Bonus), and the escape is a check against that DC; Hide needs DC 15 and no enemy seeing the hider past less than three-quarters cover, gives Invisible while hidden, and ends when one enemy finds it; Search offers Insight, Medicine, Perception and Survival; Study (an Intelligence check by area of knowledge) and Influence (against 15 or the creature's Intelligence, with advantage on a Friendly creature and disadvantage on a Hostile one; the GM's Attitude on its sheet) are actions; Help with a check names one of the helper's proficiencies and only that skill gains advantage; the drawer calls Cast a Spell the Magic action and Use an Object Utilize. Manual at 2024: whether an influenced creature is willing, unwilling or hesitant; a hider's noise; Magic actions on each turn of a casting of a minute or more. Tests: `actions-2024`. Since v26.144 Hide rolls Stealth from every route, the turn-resources row included, and a player's row asks the host rather than setting its own slot and condition (CONTRACT 11oj; `quick-actions`). |
| **GM override** | `ECONOMY_TOGGLE` sets any slot; `force: true` bypasses the check. |

## 12. Weapons

| | |
| --- | --- |
| **Implemented** | Proficiency by category, finesse, versatile, thrown, two-handed, loading, reach, ammunition, ranged range bands with long-range disadvantage, and magic bonuses. |
| **Source** | `weaponAttackAbility`, `weaponIsRanged`, `prepareWeaponAttack` |
| **Tests** | `weapon-attacks`, `range-buffer`, `armor` (proficiency penalties) |
| **Manual** | Improvised weapons; the underwater weapon list is computed but not enforced. |
| **Limitation** | Weapon mastery properties are not a 2014 concept and are absent at a 2014 table by design. At a 2024 table they are automated since v26.146 (CONTRACT 11ol; `weapon-mastery`): the GM can override the count and the choices. |
| **GM override** | A weapon's fields are freely editable, including an explicit `attackBonus`. |

## 13. Armour and AC

| | |
| --- | --- |
| **Implemented** | **7 mutually exclusive** base formulas - explicit/stat-block, worn, natural, Mage Armor, Barbarian and Monk Unarmored Defense, unarmoured. Exactly one applies; shields and magic items stack on top. Light/medium/heavy Dexterity rules, including heavy armour contributing exactly 0 (not a negative). Non-proficiency penalties without an equip gate. Heavy-armour Strength requirement with feature exemptions. |
| **Source** | `AC_FORMULAS` (L2291), `resolveArmorClass` (L2410), `armorProficiencyState`, `heavyArmorStrengthCheck` |
| **Tests** | `armor` (67 tests), `magic-items`, `progression`, `cross-system` |
| **Manual** | None. |
| **Limitation** | None known for the registry. Draconic Resilience is 13 + DEX with no armour (a shield adds) and +1 hit point maximum per sorcerer level since v26.73 (CONTRACT 11lp); before it the formula had no entry and fell through to unarmoured. |
| **GM override** | `acOverride` replaces the base formula (a shield and magic items still add); `acFormula` forces a specific eligible formula. Since v26.128 the GM sets it on a character's Combat tab, where it is marked and "Use N" clears it; a cleared (`null`) override is no override (CONTRACT 11nt). |

## 14. Spell slots

| | |
| --- | --- |
| **Implemented** | Full, half and third-caster tables; multiclass caster levels combine and read the full-caster table; a single-class caster uses its own table; subclass-granted casting (Eldritch Knight, Arcane Trickster) counts. |
| **Source** | `spellSlotsMaxFor` (L17941), `casterClassesOf`, `subclassCasterKind`; spells and cantrips known: `SPELLS_KNOWN_BY_LEVEL`, `CANTRIPS_KNOWN_STEPS`, `knownLimitOf`, `cantripsKnownLimitOf`, `spellbookLimitCheck` |
| **Tests** | `caster-progression`, `slot-enforcement`, `multiclass`, `spells-known` |
| **Manual** | None. |
| **Limitation** | Spells known (Bard, Ranger, Sorcerer, Warlock) and cantrips known (Bard, Cleric, Druid, Sorcerer, Warlock, Wizard) follow the SRD tables since v26.90, and College of Lore adds two at 6th level (CONTRACT 11mh). They are enforced when a spell is learned, not when it is cast. Eldritch Knight, Arcane Trickster and Artificer are not SRD and have no table. A multiclass character with a preparing class gets no derived spells-known limit, because a spellbook entry does not record its class. Every spell in the spellbook counts, including one granted by a race or feat. |
| **GM override** | `spellSlotsMax` per level overrides the derived table entirely. `knownLimit` and `cantripsKnownLimit` (GM-only, set in the spell panel) override the known tables; blank returns to the table. |

## 15. Pact Magic

| | |
| --- | --- |
| **Implemented** | Kept entirely separate from standard slots; Warlock levels contribute nothing to the multiclass caster level; recharges on a short rest; Mystic Arcanum tracked as long-rest resources. |
| **Source** | `pactSlots` on the entity, `spellSlotsMaxFor` (Warlock exclusion), `SHORT_REST` |
| **Tests** | `pact-magic`, `multiclass` |
| **Manual** | Choosing which Arcanum spell is bound. |
| **Limitation** | Agonizing Blast, Repelling Blast, Armor of Shadows, Devil's Sight and Thirsting Blade apply (CONTRACT 11li, 11lj); Eldritch Sight and Mask of Many Faces are the table's. (This row said invocations had no effect until v26.73.) |
| **GM override** | `pactSlots` is directly editable. |

## 16. Spellcasting restrictions

| | |
| --- | --- |
| **Implemented** | Verbal, somatic and material components; costly and consumed materials; ritual eligibility; preparation and known-spell lists; class spell-list eligibility; slot availability; **armour you are not proficient with prevents casting entirely**; one-leveled-spell-per-turn with a bonus action. Every one of these is enforced by `prepareSpellCast` AND reported by the player's cast panel, which asks the same functions - `spellRequirementsCheck` for the requirements, `canCastByTime` for the casting time and the action economy, `castSlotSources` for the slot. Until v25.7 the panel asked the first of those with the wrong signature and so reported no requirement failure ever, which also made the cast intent handler accept casts the adjudicator refused (CONTRACT 11ir). |
| **Source** | `spellRequirementsCheck`, `canCastByTime`, `castReview` (the panel's and the intent handler's shared review), `armorBlocksSpellcasting`, `castingTimeEconomyPatch` |
| **Tests** | `spell-requirements`, `casting-time`, `spell-cast-transaction`, `armor`, `cast-review-agreement` |
| **Manual** | Whether a creature is silenced or bound for component purposes. |
| **Limitation** | Ritual casting does not advance a clock by 10 minutes. **A monster stat block cannot cast a library spell from `spellbook`**: a Monster has no class, so `spellListEligible` refuses any spell that names one, and a stat block carries no component pouch, so `materialCheck` refuses any spell with a material component. That has always been true of `prepareSpellCast`; before v25.7 the panel did not say so, and the cast failed silently at the reducer. Monster spellcasting has its own correct path (`innateSpellsOf` / `MONSTER_ABILITY`, given a door in v24.9), so the `spellbook` field on a monster is a shape the model does not use. |
| **GM override** | Any individual check can be bypassed with `isDM` in `prepareSpellCast`. The player's review has no override by design: it is the player's own panel, and the DM's cast path goes through `prepareSpellCast` directly. |

## 16b. Spell target limits

| | |
| --- | --- |
| **Implemented** | A spell resolves against at most its own `targets`, scaled by slot level (Hold Person 1 at 2nd, 3 at 4th; Magic Missile 3 at 1st, 5 at 3rd). The cap applies to targets that still exist, so a creature that left the map does not consume a slot of it, and anything trimmed is reported in the log. |
| **Source** | `resolveTargetedSpellCast`, `scaleSpell` (the `targets` field). Since v26.105 the GM's quick cast and a player's `cast_spell` send every creature picked in one cast (`castPartRequests`), so the same cap applies to them; a client cannot split one part across messages to pass it (CONTRACT 11mw). Darts, beams and rays may pick one creature more than once (`spellAllowsRepeatTargets`). |
| **Tests** | `combat-resolution`, `healing-spells`, `legacy-cast-paths` |
| **Manual** | Which targets to drop when too many are aimed at: the first legal ones are kept. |
| **Limitation** | Before v25.3 there was **no cap at all** on the live path - one slot resolved against as many creatures as were aimed at, so a single-target Hold Person paralysed three. The only enforcement in the codebase was in a reducer case nothing dispatched (CONTRACT 11in). |
| **GM override** | A spell's `targets` is editable per cast. |

## 16c. Areas of effect

| | |
| --- | --- |
| **Implemented** | 2014 PHB shapes with named dimensions: sphere and emanation (radius), cylinder (radius, height against the creature's elevation), cube (side; a Self cube such as Thunderwave extends from a face at the caster), cone (length; as wide at any point as it is far from the origin), line (length, width; 5 ft unless the spell says). The spell's printed values are the defaults; the caster edits them in the placement step and the GM in the aiming banner or the area resolver. The same dimensions reach the host's targets, the template and the lingering zone. A cone, line, emanation or Self cube does not include its own caster (v26.95, CONTRACT 11mm). Since v26.110 (CONTRACT 11nb): a **ring** wall (radius, thickness, height) and a **hemisphere**; forms chosen at cast (Wall of Fire, a wall or a ring); creatures the caster **spares** (Spirit Guardians); an **emanation** zone that moves with its caster and spares it; a zone that **drifts** at the start of its caster's turn (Cloudkill, 10 ft away); a zone its caster **moves** with an action (Moonbeam, 60 ft a turn); **several areas** in one cast (`count`); and **creature types** a spell is limited to or does not affect (Hold Person, humanoids; Blight, not undead or constructs). |
| **Source** | `areaDimsOf`, `sanitizeAreaDims`, `areaGeometry`, `areaContains`, `tokensInArea`, `workflowAreaPlacement`, `AreaDimsEditor`; area options: `spellAreaForms`, `areaCastProblem`, `areaCastChoices`, `spellZoneAreaFields`, `carryFollowingAreas`, `driftAreas`, `hazardSpares`, `spellCreatureTypeRefusal`, `EFFECT_MOVE_AREA`, `AreaFormPicker`; who an area reaches and each creature's roll: `resolveSpell`, shared with the targeted cast since v26.104, with no-roll results applied by `SPELL_DIRECT_APPLY` (CONTRACT 11mv) |
| **Tests** | `area-dimensions`, `area-placement`, `area-overlay`, `spell-zones`, `area-spell-lifecycle`, `spell-resolver`, `spell-areas` |
| **Manual** | "Unless you decide otherwise": including the caster in its own cone is a GM call. A drifting zone whose caster stands at its centre: the GM places it. A creature of no known type under a type-limited spell: the GM decides. Wall panels have no contiguity rule; a player cannot move a movable zone (the GM's hazard arrows do). |
| **Limitation** | Spheres, cubes, cones and lines are flat: only a cylinder reads elevation. A player's cast resolves at once, so the GM's resolver override applies to the GM's own casts and to any cast not yet rolling. |
| **GM override** | The resolver's size fields and spare buttons; the spell editor's size, width and height; the GM's target pick on the map overrides a type limit; the hazard list's arrows move a zone. |

## 17. Spell scaling

| | |
| --- | --- |
| **Implemented** | Cantrips scale on **total character level** (5/11/17); leveled spells scale by slot level for dice, targets, duration and area; the cast level propagates through the whole transaction. |
| **Source** | `scaleSpell` (L18793), `cantripDiceMultiplier`, `castLevelFor` |
| **Tests** | `spell-scaling`, `cast-level-propagation`, `multiclass` (cantrips on total level) |
| **Manual** | None. |
| **Limitation** | Scaling is expressed per spell in the library; a spell with an unusual progression needs an explicit entry. |
| **GM override** | The cast level is chosen per cast. |

## 17b. Roll modifiers from spells (Bless, Bane, Faerie Fire, Guiding Bolt)

| | |
| --- | --- |
| **Implemented** | A spell's declarative `modifiers` block becomes real roll-modifier records: advantage, disadvantage, a flat bonus, or dice, each carrying its source, its target, its expiry and its concentration linkage. They are collected on live attacks and saving throws, rolled fresh, and attributed by source in the roll breakdown. The GM can see each one in Active effects and end it. Records arrive when the outcome is known: **immediately** for an unconditional spell (Bless), **on a failed save** (Bane, Faerie Fire), **on a hit** (Guiding Bolt). |
| **Source** | `spellModifierSpecs`, `SPELL_APPLY_MODIFIERS` (dispatched from `resolveTargetedSpellCast` for direct targets and from the cinematic's apply step for gated ones), `collectRollModifiers`, `applyRollModifiers`, `MODIFIER_REMOVE`, `rollModifierLabel` |
| **Tests** | `roll-modifiers`, `fake-timers` (the gated half, driven through the cinematic) |
| **Manual** | Whether an opt-in modifier (Guidance, Help with a check) is spent on a given check is the player's choice, offered rather than applied. Once taken it is spent: the player's roll reports it and the host removes it (`ROLL_MODIFIERS_SPEND`) - before v26.9 nothing did, so one Guidance applied to every check after it, and a modifier's advantage or disadvantage never reached a player's check at all (CONTRACT 11jd). The **Help** action uses the same records since v26.9: advantage on the ally's first attack against an enemy within 5 ft of the helper, or an offered advantage on one ability check, until the start of the helper's next turn. |
| **Limitation** | All four library modifier spells now work. Outcome-gated ones are instantiated at the apply step, so **a modifier only exists once the GM applies the result** - abandoning a cinematic leaves none, which is correct but means a half-resolved cast has no partial effect. Before v24.5 the engine had no producer at all and all four did nothing (CONTRACT 11if); v24.6 added the save- and hit-gated half (CONTRACT 11ig). |
| **GM override** | End any modifier from the target's Active effects list; dropping concentration ends every record the spell owns. |

## 18. Corrected spells

| | |
| --- | --- |
| **Implemented** | **52** SRD library spells, stored as v3 records (`SPELL_LIBRARY`, `spell-schema.js`) since v26.107 and compiled to the fields the engine reads; malformed spells are refused on import and in a player's request (CONTRACT 11my). Toll the Dead, Create Bonfire, Chromatic Orb and Witch Bolt left the built-ins in v26.107 as not SRD 5.1; spellbooks keep their copies (Fog Cloud, Darkness, Grease and Entangle added in v26.75, CONTRACT 11lr). Corrections carried out in this project include **Moonbeam** (cylinder not sphere; CON save for half; triggers on entry *or* start of turn - see below), Mage Armor (a formula, not a bonus), and the five named magic items. |
| **Source** | `STANDARD_SPELLS` (compiled in game-data.js from the v3 records in SPELL_LIBRARY by compileSpellV3, spell-schema.js), `migrateSpellbook` and `spellbookProblems`, `tools/validate-spells.js` |
| **Tests** | `spell-schema`, `spell-schema-v3`, `srd-spell-coverage`, `named-spells`, `control-spells`, `remaining-spells`, `lingering-zones`, `healing-spells`, `sleep-spell` |
| **Manual** | Spells outside the library are free text. The GM chooses which targets to drop when more are aimed at than the spell allows: the first legal ones are kept and the rest are reported. **Sleep's one-minute duration is not enforced** - see the limitation below. |
| **Limitation** | 52 of the SRD's ~319 spells are modelled; several still miss a clause, each a GM text step until the PR named in REMAINING-ISSUES, which lists them (v26.107; Thunderwave's push is applied since v26.145). **Sleep never expires on its own.** A slept creature stays `Unconscious` until it takes damage (`ENTITY_HP_ADJUST` clears the `magicalSleep` marker) or someone shakes it awake (`WAKE_CREATURE`, in the token menu since v25.0 - the v24.1 version of this row named the action before anything offered it, which is the overclaim the new check now catches). A superseded reducer case, deleted in v25.5, wrote an `expiresAtRound` that no reader ever consumed, so the duration was never enforced by either path; v24.1 declined to port the appearance of a duration without its enforcement and pinned the gap with tests instead, and v25.5 declined again when the case was deleted, for the same reason (CONTRACT 11ib, 11ip). |
| **Editor** | Since v26.153 (CONTRACT 11os) the spell editor edits the v3 blocks: five cards, a summary with the GM steps, problems per card (errors refuse the save, warnings do not), six templates, "Make the other version", and Preview on map for the GM. A teleport effect uses the teleport resolver. Tests: `spell-editor` (both rulesets). Coverage targets: SRD 5.1, 247 of 319; SRD 5.2.1, 265 of 339 (automated, or automated with a GM step). |
| **GM override** | Any spell's fields are editable per cast. The DM ends Sleep early by right-clicking the sleeper and choosing **Shake awake** (`WAKE_CREATURE`), which costs a selected waker's action or is a GM ruling if none is selected. |

> **Audit correction.** `tests/lingering-zones.test.js` previously asserted
> *"Moonbeam: damages only at the end of a turn (not entry, not start)"*. That is
> **not** the 2014 rule - Moonbeam triggers when a creature first enters the area
> on a turn **or starts its turn there** (PHB p.261) - and it directly
> contradicted `tests/control-spells.test.js`, which asserted the correct
> behaviour. The incorrect test has been rewritten to describe the generic
> end-of-turn zone shape it actually exercised, the spell's description text in
> `game-data.js` has been corrected (it also claimed an end-of-turn trigger), and
> a new test asserts the correct rule so the contradiction cannot return.

## 18b. Lingering spell effects (Hold Person, Shield, Haste)

| | |
| --- | --- |
| **Implemented** | Since v26.137 (CONTRACT 11oc). A spell condition with a repeat save (Hold Person) records the ability, the DC fixed at the cast and the phase on the target's timed effect, whichever way the first save was rolled; the turn order rolls it at that phase of the target's turn and a success ends the spell on that creature. Legendary Resistance is offered on a failure. A spell's stat overlay (`grantsBonus`) becomes a timed effect: AC (Shield +5 until the start of the caster's next turn; Haste +2), a speed multiplier (Haste x2) and advantage on named saves (Haste, DEX). Concentration ending ends the instance's records on every creature, and Haste leaves Incapacitated and speed 0 until the end of the creature's next turn. Every record carries the edition it was cast under. |
| **Source** | `spellRepeatSaveSpec`, `spellLingeringRiders`, `TEMP_EFFECT_REPEAT_SAVE`, `fireTurnEffects`, `endTempEffectOn`, `spellOverlayRecord`, `SPELL_OVERLAY_APPLY`, `tempSpeedMultiplier`, `tempSaveAdvApplies`, `overlayAftermathRecord`, `endConcentration` |
| **Tests** | `lingering-effects` (both rulesets), `spell-schema-v3` |
| **Manual** | Haste's extra action (shown on the effect). Whether Shield turns the triggering hit into a miss, and its immunity to Magic Missile. |
| **Limitation** | A Shield cast outside initiative lasts until the GM ends it. At a 2014 table Haste's lethargy also takes reactions. |
| **GM override** | End any effect from the creature's Active effects; dropping concentration ends the instance. |

## 18c. Delayed Blast Fireball

| | |
| --- | --- |
| **Implemented** | Since v26.139 (CONTRACT 11oe). The cast holds a bead at the aimed point; +1d6 at the end of each of the caster's turns, uncapped; it bursts when concentration ends or the GM detonates it, with one damage roll and a DEX save for half for every creature in the 20 ft sphere at that moment. |
| **Source** | `delayedBlastBead`, `CUSTOM_RESOLVERS['delayed-blast-fireball']`, `spellResolvesLater`, `fireTurnEffects`, `SPELL_DELAYED_BLAST_GROW`, `SPELL_DELAYED_BLAST_DETONATE`, `delayedBlastCaught`, `endConcentration` |
| **Tests** | `delayed-blast` (both rulesets), `remaining-spells` |
| **Manual** | A creature touching the bead (its save; the GM detonates on a failure) and throwing it. |
| **Limitation** | The bead is not drawn on the map and cannot be moved. The spell's minute is not timed. |
| **GM override** | Grow, Detonate or End from the Hazards panel. |

## 18d. Repeat attacks and spell riders (Vampiric Touch, Shocking Grasp, Disintegrate, Finger of Death)

| | |
| --- | --- |
| **Implemented** | Since v26.140 (CONTRACT 11of). While concentrating on Vampiric Touch the cast panel offers "Attack again (no slot)": the caster's action (or an Action Surge action), no slot, no components, the level the spell was cast at, the caster still drinking half. A spell's riders apply once its outcome is known: Shocking Grasp's hit leaves no reactions until the start of the target's next turn; Disintegrate kills a creature it leaves at 0 hit points and turns it to dust; a humanoid Finger of Death kills rises as an SRD 5.1 Zombie under the caster's command at the start of the caster's next turn, where the corpse lay. |
| **Source** | `CAST_MODES.sustain`, `sustainedSpellHeld`, `sustainedAttackCheck`, `sustainedAttackReview`, `prepareSpellCast`, `commitSpellCast`, `spellRidersOf`, `applySpellRider`, `SPELL_RIDERS_APPLY`, `riseFromCorpse`, `SPELL_RISE_UNDEAD`, `fireTurnEffects`, `canTakeReaction` |
| **Tests** | `spell-riders` (both rulesets), `spell-schema-v3` |
| **Manual** | Shocking Grasp's advantage against metal armour. Disintegrate against an object or a wall of force. Adding the risen zombie to the initiative order. |
| **Limitation** | A creature of no recorded type is not raised (the log tells the GM). Only the GM's "Return to life" undoes Disintegrate. |
| **GM override** | End the "no reactions" effect from Active effects; "Rise now" or End in the Hazards panel; "Return to life" on the sheet. |

## 18e. Dispel Magic and Blight against plants

| | |
| --- | --- |
| **Implemented** | Since v26.141 (CONTRACT 11og). Dispel Magic on a creature ends each spell on it of 3rd level or lower, or of the slot's level or lower; for each higher one the caster makes a spellcasting ability check (through the d20 service) against DC 10 + its level. The spells on a creature are its timed effects and roll modifiers from a cast (Hold Person, Haste, Bless, Bane, Faerie Fire), Mage Armor and Aid, each at the level it was cast at. A spell ends on the target only; when nothing of it is left its caster stops concentrating, and Haste leaves its lethargy. Blight against a plant creature deals maximum damage and its save has disadvantage. |
| **Source** | `spellsOnCreature`, `spellInstanceLevel`, `endSpellOnCreature`, `dispelSpellsOn`, `spellResolverKey`, `CUSTOM_RESOLVERS['end-spells']`, `endSpellEffectOn`, `buildSpellTargetAttack`, `withImposedSaveMode`, `cinematicSaveResult`, `cinematicSaveRules` |
| **Tests** | `dispel-blight` (both rulesets) |
| **Manual** | Dispel Magic on an object or a magical effect (a zone, a wall). A spell whose level is unknown (the log says so). Blight against a nonmagical plant. |
| **Limitation** | Spells recorded only as free text on a creature are not seen. |
| **GM override** | End any effect from Active effects; the GM's override on the cast. |

## 18f. Counterspell and Produce Flame held

| | |
| --- | --- |
| **Implemented** | Since v26.142 (CONTRACT 11oh). In combat, a spell cast within 60 ft and sight of a hostile creature that has Counterspell prepared, its reaction and a slot waits for the GM. Countered, a spell of 3rd level or lower (or the slot's level or lower) fails; a higher one fails on a spellcasting ability check (through the d20 service) against DC 10 + its level. A failed spell still costs its slot and action; the counterspeller's reaction and slot are spent. Produce Flame is held for 10 minutes when cast; hurling it at a creature within 30 ft is a ranged spell attack that ends the spell, part of the casting on its turn and an action later. |
| **Source** | `counterspellOf`, `counterspellReactorsFor`, `counterspellSlotLevels`, `SPELL_CAST`, `COUNTERSPELL_RESOLVE`, `CounterspellPrompt`, `heldSpellHoldRecord`, `heldActionForm`, `castFormFor`, `heldActionFree`, `castModesFor`, `prepareSpellCast`, `commitSpellCast` |
| **Tests** | `counterspell-flame` (both rulesets), `spell-schema-v3` |
| **Manual** | Counterspell out of combat, or cast by a player's creature (the GM casts it with the override). Countering a Counterspell. Produce Flame's light is automated since v26.148 (section 18g). |
| **Limitation** | One counterspeller is asked at a time, in token order. |
| **GM override** | "Let it be cast"; the cast panel's override. |

## 18g. Spell light and zone clauses

| | |
| --- | --- |
| **Implemented** | Since v26.148 (CONTRACT 11on), checked against SRD 5.1. Light: Produce Flame's flame sheds bright light 10 ft and dim light 10 ft more while held; each creature that fails its save against Faerie Fire sheds dim light 10 ft until the spell ends; Moonbeam's beam is dim light. Light from a spell counts for the rules (`lightLevelAt`) and for both sight layers. Zones: Moonbeam, Cloudkill and Spirit Guardians hurt on entry and at the start of a turn, with their own save; a creature in Spirit Guardians' zone moves at half speed unless spared; Wall of Fire's zone hurts with no save, and only on the side the caster chose (left or right of a line, inside or outside a ring) as a turn ends within 10 ft, or in the wall; its first damage halves on a successful save. A zone keeps the dice of the slot spent. A saved spellbook copy gains these clauses unless the user changed them. A player's area cast the host refuses resolves no area. |
| **Source** | `creatureLightOf`, `lightPairOf`, `lightSourcesOn`, `computePlayerVisionSources`, `spellLingerHazard`, `castLingerZones`, `wallSideBand`, `hazardsForTurnPhase`, `areaSpeedMultiplier`, `areaCastChoices`, `areaCastProblem`, `WallSidePicker`, `spellAreaOptionUpgrade` |
| **Tests** | `light-and-hazards` (both rulesets), `spell-schema-v3` |
| **Manual** | Faerie Fire's objects; Cloudkill's heavy obscurement; Moonbeam's shapechanger clause. Halved speed is charged from where a move starts. |
| **Limitation** | Built-in spells are SRD 5.1 records, cast as written at both tables. |
| **GM override** | The resolver's burning-side choice before the zone is left; "Switch side" in the hazard list; deleting the zone. |

## 19. Character progression

| | |
| --- | --- |
| **Implemented** | **All 12 classes** have level tables: features, subclass level and label, ASI levels, resources with recharge, and per-feature choices. Features that replace others do not stack. Proficiency bonus from total level. Feats with prerequisites. Backgrounds (**20**) granting skills, tools, languages, equipment and features, with duplicate detection and replacement. Expertise and half proficiency. |
| **Source** | `CLASS_PROGRESSION` (L3577 region), `resolveProgression`, `BACKGROUND_DEFS`, `resolveProficiencies`, `FEATS` |
| **Tests** | `progression` (82), `backgrounds` (62), `levelup` (31) |
| **Manual** | Which spells to learn at each level (the panel says how many are left to learn; CONTRACT 11mh). |
| **Limitation** | The eight classes added later cover everything **except spellcasting progression**. Eldritch Blast fires 1 to 4 beams of 1d10, each its own attack, and a warlock learns invocations at 2, 5, 7, 9, 12, 15 and 18, since v26.66; Agonizing Blast and Repelling Blast apply (CONTRACT 11li); Armor of Shadows, Devil's Sight and Thirsting Blade since v26.67 (CONTRACT 11lj); Eldritch Sight and Mask of Many Faces are the table's. A druid takes a beast's shape with Wild Shape, within its CR and speed limits (Circle of the Moon: as a bonus action and to higher CR), keeping its mind and features; it ends by a bonus action, at 0 beast hit points with the excess carried over, on falling unconscious, or after half the druid level in hours, and blocks spellcasting until Beast Spells, since v26.43 (CONTRACT 11kl); a Moon druid heals in beast form with a spell slot since v26.51 (CONTRACT 11kt). Lay on Hands heals a touched creature for any amount from its pool, or cures a poison for 5, and Bardic Inspiration's uses equal the Charisma modifier, since v26.20 (CONTRACT 11jo). A map with no light set follows the time of day and "Always dark" for the rules too (dusk dim, night darkness) since v26.37 (CONTRACT 11kf). Short and long rests advance the world clock (1 h / 8 h), and timed spell modifiers end on it, since v26.33 (CONTRACT 11kb). Minute-long feature effects also end by world time outside combat since v26.32 (CONTRACT 11ka). A paladin's Channel Divinity gives Sacred Weapon (Devotion) or Vow of Enmity (Vengeance) for a minute since v26.31 (CONTRACT 11jz). Turn the Unholy (Devotion) and Abjure Enemy (Vengeance) since v26.49, each Channel Divinity option its own drawer entry (CONTRACT 11kr). The Life Domain's Preserve Life and the War Domain's Guided Strike since v26.50 (CONTRACT 11ks). War God's Blessing (War Domain 6), a nearby cleric's reaction on another creature's attack roll, since v26.57 (CONTRACT 11kz). A cleric's Channel Divinity turns (or, from 5th level, destroys) undead within 30 ft since v26.30 (CONTRACT 11jy). A sorcerer converts slots and sorcery points both ways with Flexible Casting since v26.29 (CONTRACT 11jx). Metamagic since v26.52: Quickened, Subtle, Distant and Twinned are applied by the cast itself (CONTRACT 11ku), Heightened and Careful through the spell's save since v26.53, for area spells too (CONTRACT 11kv); Extended doubles the spell's timers and Empowered rerolls low damage dice on the attack screen since v26.59 (CONTRACT 11lb). The DM casts with Metamagic from the target and aim banners since v26.60, and an area cast reaches its resolver as Metamagic changed it (CONTRACT 11lc). Indomitable rerolls a failed save on the attack screen since v26.28 (CONTRACT 11jw). Arcane Recovery and Natural Recovery restore chosen slots within the rule since v26.27 (CONTRACT 11jv). Using a class feature spends the action or bonus action it costs, and druids have Wild Shape (the table had lost it), since v26.26 (CONTRACT 11ju). Stunning Strike (Monk 5), Deflect Missiles (Monk 3) and Uncanny Dodge (Rogue 5) are offered on the attack as it resolves since v26.25, and a stun lasts until the end of the monk's next turn (CONTRACT 11jt). A missile deflected to 0 is caught and can be thrown back for 1 ki since v26.58 (CONTRACT 11la). Bardic Inspiration gives an ally a die it may add to a check, attack roll or save after seeing the d20, since v26.24 (CONTRACT 11js). Rage applies since v26.19: advantage on Strength checks and saves, Rage Damage, resistance to bludgeoning, piercing and slashing, no spellcasting, and it ends after a minute, on falling unconscious, or after a turn without attacking or taking damage (CONTRACT 11jn). Fighting Styles apply since v26.18 (Archery, Defense, Dueling, Great Weapon Fighting, Two-Weapon Fighting; Protection is called by the table) (CONTRACT 11jm). Divine Smite is chosen on a paladin's melee hit and spends a slot for its radiant dice, and Improved Divine Smite adds 1d8 radiant to every melee hit, since v26.23 (CONTRACT 11jr). Ki is spent on Patient Defense and Step of the Wind since v26.21 (CONTRACT 11jp). Flurry of Blows, the Martial Arts bonus strike and the two-weapon off-hand attack are bonus actions in the drawer and the attack flow since v26.22, and a monk strikes with Dexterity when it is better; since v26.45 the Martial Arts die replaces a monk weapon's die when larger (CONTRACT 11jq, 11kn). Cunning Action works since v26.7: Dash, Disengage or Hide as a bonus action from the drawer (CONTRACT 11jb). Evasion applies to every Dexterity save that halves damage since v26.6: the attack cinematic (and so every area spell), a lingering zone's tick, the hazard screen and the quick cast (CONTRACT 11ja). Aura of Protection applies since v26.5 (CONTRACT 11iz). |
| **GM override** | `extraAttacks`, `unarmoredDefense`, `halfProficiency` and `skillProfs` can all be set directly. |

## 19b. Character creation by hand

| | |
| --- | --- |
| **Implemented** | A new character can be rolled (the host's 4d6 pool, background boost, hit-die HP band) or entered by hand. By hand, the player types the final scores, HP, level, class, race and the rest; only ranges are checked (scores 1 to 30, level 1 to 20, HP 1 to 999). The GM approves a new character first, then reviews the whole hand-entered sheet before it is created; the character is marked hand-entered (CONTRACT 11mn). Since v26.130 both routes apply the species' size, darkvision, type, languages, skills and resistances and the class's saving throws (CONTRACT 11nv); since v26.132 choosing a class or species on the sheet offers the same rows as a ticked list (CONTRACT 11nx). |
| **Source** | `manualCharacterProblems`, `newCharacterEntityFrom`, `manualCharacterSubmission`, `characterReviewApproveActions`, `NewCharacterBuilder` |
| **Tests** | `manual-character` (40), `character-creation` |
| **Manual** | Whether the typed numbers are fair is the GM's call in the review. |
| **Limitation** | The review is read only; the GM cannot correct the sheet before approving. |
| **GM override** | The GM can change any field after approval, including clearing `handEntered`. |

## 19c. Who changes a character sheet

| | |
| --- | --- |
| **Implemented** | Since v26.136 (CONTRACT 11ob) each group of sheet fields is Locked or Unlocked in Settings, Sheet locks. Unlocked: the owning player changes it in edit mode. Locked: only the GM does; the player's change is sent as a request. Old saves keep their choices; the GM is told once what is newly locked. |
| **Source** | `SHEET_LOCK_GROUPS`, `sheetLockLocked`, `canPlayerWriteField`, `filterPlayerPatch`, `spellbookGroupVerdict`, `migrateSheetLocks` |
| **Tests** | `sheet-locks` (54), `sheet-lock-requests` (17), `player-permissions`, `player-permissions-ui`, `sheet-modes`, `sheet-readonly-rule` |
| **Manual** | Which groups to lock is the GM's choice. |
| **Limitation** | None known. Since v26.138 the GM can also lock or unlock a group for one character, a locked section shows its lock, and Request change opens it for a request (CONTRACT 11od). |
| **GM override** | The GM writes any field whatever the locks, and accepts or refuses each request. |

## 19d. Character origins (2024)

| | |
| --- | --- |
| **Implemented** | Since v26.149 (CONTRACT 11oo), at a 2024 table: 9 species with lineages, size, speed, darkvision and traits; 4 backgrounds with three abilities (+2/+1 or +1/+1/+1, none above 20), an Origin feat, skills, a tool and equipment or 50 GP; 17 feats in four categories with prerequisites and Repeatable; Fighting Style feats through the class feature; Common and two standard languages. **Counts:** species traits 22 automated, 11 manual; feat parts 18 automated, 15 manual. Each is labelled on the sheet. A character's build follows its own ruleset. |
| **Source** | `modules.origins` in `rulesets.js`, `buildRules`, `SPECIES_2024`, `BACKGROUND_DEFS_2024`, `FEATS_2024`, `featPrereqMet`, `withOriginProgression`, `withOriginPools`, `newCharacterOrigin2024`, `NewCharacterBuilder`, `SpeciesOriginBlock`, `LevelUpPanel` |
| **Tests** | `origins-2024` (41; also in the shared 2024 run), `content-editions`, `ruleset-switch`, `language-worlds`, `initiative-one-source` |
| **Manual** | Species: Draconic Flight, Stonecunning, Fey Ancestry, Trance, Large Form, Powerful Build, Brave, Halfling Nimbleness, Luck, Naturally Stealthy, Otherworldly Presence. Feats: Alert's Initiative Swap, Magic Initiate's spells, Savage Attacker, Grappler's three parts, and the Epic Boon parts that act on a roll (Peerless Aim, Blink Steps, Improve Fate, Overcome Defenses, Overwhelming Strike, Free Casting, Merge with Shadows, Shadowy Form). |
| **Limitation** | See REMAINING-ISSUES "Character origins: what is left". |
| **GM override** | The GM writes `speciesChoices`, `originFeats`, the feats list and any score directly; the build lock group decides what a player may change. |

## 19e. The 2024 martial classes

| | |
| --- | --- |
| **Implemented** | Since v26.150 (CONTRACT 11op), a 2024 character's Barbarian, Fighter, Monk, Paladin, Ranger and Rogue follow SRD 5.2.1: the features and columns of each Features table, Ability Score Improvements with the Epic Boon at 19, weapon mastery (11ol), Fighting Style feats (11oo), Paladin and Ranger spell slots from level 1 and their Prepared Spells column. **Counts:** 105 features; 55 automated, 21 partly, 29 by the table (Barbarian 8/3/7, Fighter 12/0/4, Monk 10/6/8, Paladin 9/4/2, Ranger 6/6/3, Rogue 10/2/5). Each is labelled on the sheet and in the level panel. |
| **Source** | `CLASS_PROGRESSION_2024`, `classDefOf`, `subclassesOf`, `restoreFeatureUses` (`shortRegain`), `martialArtsDie`, `indomitableBonusOf`, `classAbilityBoostOf`, `initiativeAdvantage`, `senseOpsOf`, `saveProficient`, `classCasterKind`, `HALF_CASTER_SLOTS_2024`, `preparedLimitForClass`, `FeatureAppTag` |
| **Tests** | `classes-2024` (32; also in the shared 2024 run), `ruleset-switch`, `content-editions` |
| **Manual** | Barbarian: Reckless Attack, Instinctive Pounce, Brutal Strike and its improvements, Relentless Rage, Indomitable Might; the 2024 Rage duration. Fighter: Tactical Mind, Tactical Shift, Tactical Master, Studied Attacks. Monk: Slow Fall, Empowered Strikes, Acrobatic Movement, Heightened Focus, Self-Restoration, Deflect Energy, Perfect Focus, Superior Defense; Patient Defense and Step of the Wind without a point; the 2024 Stunning Strike duration. Paladin: Abjure Foes, Restoring Touch, Divine Sense, Blessed Warrior. Ranger: Relentless Hunter, Precise Hunter, Foe Slayer, Druidic Warrior, the Deft Explorer languages. Rogue: Steady Aim, Cunning Strike and its improvements, Elusive. |
| **Limitation** | See REMAINING-ISSUES "The 2024 martial classes: what is left". |
| **GM override** | Every pool, score and choice can be set on the sheet; `spellSlotsMax`, `preparedLimit` and `knownLimit` override the tables. |

## 19f. The 2024 caster classes

| | |
| --- | --- |
| **Implemented** | Since v26.151 (CONTRACT 11oq), a 2024 character's Bard, Cleric, Druid, Sorcerer, Warlock and Wizard follow SRD 5.2.1: the features and columns of each Features table (Prepared Spells, Cantrips, Channel Divinity, Wild Shape, Sorcery Points, Eldritch Invocations), subclasses at 3, the Epic Boon at 19. Wild Shape keeps the druid's hit points with temporary hit points equal to the Druid level, from known forms by the Beast Shapes table; Wild Companion; Wild Resurgence; Divine Order and Primal Order; Divine Spark; Turn Undead and Sear Undead; Potent Spellcasting; Magical Secrets; Ritual Adept; Scholar; Creating Spell Slots by Sorcerer level; the 2024 Metamagic costs; Magical Cunning and Eldritch Master; the pacts as invocations. **Counts:** 66 features; 37 automated, 17 partly, 12 by the table (Bard 6/2/3, Cleric 4/3/2, Druid 4/5/2, Sorcerer 4/4/2, Warlock 15/2/0, Wizard 4/1/3). Each is labelled on the sheet and in the level panel. |
| **Source** | `CLASS_PROGRESSION_2024`, `wildShapeLimits`, `wildShapeForms`, `applyWildShape`, `beastHpPool`, `applyHpTransaction`, `WildShapeFormsBlock`, `casterActionProblem`, `applyCasterAction`, `CLASS_ORDER_GRANTS`, `classOrderGrants`, `applyCasterSpellFeatures`, `spellListEligible`, `preparationCheck`, `flexibleCastingProblem`, `metamagicCostOf`, `pactBoonOf`, `knownAsPreparedOf` |
| **Tests** | `casters-2024` (40; also in the shared 2024 run), `classes-2024`, `ruleset-switch`, `wild-shape` (2014) |
| **Manual** | Bard: Countercharm, Superior Inspiration, Words of Creation, a slot spent for a Font of Inspiration use; the 2024 die is offered before the roll, as the 2014 die. Cleric: Divine Strike, Improved Blessed Strikes, Greater Divine Intervention, the Divine Intervention cast, sparing one Undead from Turn Undead. Druid: Speak with Animals always prepared, swapping a known form after a Long Rest, Primal Strike, Improved Elemental Fury, Archdruid, the Beast Spells Material exception, placing the familiar. Sorcerer: Innate Sorcery's DC and Advantage, Sorcerous Restoration's points, Sorcery Incarnate, Arcane Apotheosis, Empowered, Seeking and Transmuted Spell, and Twinned Spell's 2024 reach. Warlock: the invocations the app does not apply, replacing one on a level, the Contact Patron cast. Wizard: the two spells a level, Memorize Spell, Spell Mastery, Signature Spells. |
| **Limitation** | See REMAINING-ISSUES "The 2024 caster classes: what is left". |
| **GM override** | Every pool, score and choice can be set on the sheet; `spellSlotsMax`, `preparedLimit`, `knownLimit` and `cantripsKnownLimit` override the tables; the GM edits `wildShapeKnown` and casts with the override. |

## 19g. The 2024 subclasses

| | |
| --- | --- |
| **Implemented** | Since v26.152 (CONTRACT 11or), a 2024 character's subclass is one of the twelve in SRD 5.2.1: Path of the Berserker, College of Lore, Life Domain, Circle of the Land, Champion, Warrior of the Open Hand, Oath of Devotion, Hunter, Thief, Draconic Sorcery, Fiend Patron, Evoker. Always-prepared spells (domain, circle by land, oath, draconic, fiend) on the Spells tab and outside the prepared count; the land and Fiendish Resilience type chosen after a rest on the Features tab; Land's Aid in the action list; Natural Recovery at Druid 6; Nature's Ward and Mindless Rage immunities; Improved and Superior Critical; Remarkable Athlete, Heroic Warrior, Survivor; Wholeness of Body; Sacred Weapon with no Channel Divinity cost; Second-Story Work and Use Magic Device; Draconic Resilience AC and hit points, Elemental Affinity; Empowered Evocation; Magical Discoveries. **Counts:** 58 features; 21 automated, 11 partly, 26 by the table. Each is labelled on the sheet. |
| **Source** | `SUBCLASSES_2024`, `subclassesOf`, `subclassDefOf`, `alwaysPreparedOf`, `AlwaysPreparedBlock`, `restChoiceOf`, `RestChoicesBlock`, `featureConditionImmunities`, `featureDamageResistances`, `landsAidDice`, `applyCasterAction`, `championTurnStart`, `applyDeathSave`, `prepareWeaponAttack`, `applyCasterSpellFeatures`, `subclassGrantOf` |
| **Tests** | `subclasses-2024` (43; also in the shared 2024 run), `classes-2024`, `ruleset-switch` |
| **Manual** | Disciple of Life, Blessed Healer, Supreme Healing, the free circle spell, Nature's Sanctuary, Athletics Advantage, Frenzy, Retaliation, Open Hand Technique, the Hunter's options, Potent Cantrip, Sculpt Spells, Overchannel, Dark One's Blessing; the creatures in Land's Aid's sphere are ticked by the GM. |
| **Limitation** | See REMAINING-ISSUES "The 2024 subclasses: what is left". |
| **GM override** | `restChoices` and every pool are set on the sheet; the GM may give a 2024 character any subclass. |

## 20. Multiclassing

| | |
| --- | --- |
| **Implemented** | Independent class levels; total character level; prerequisites checked for the class being entered **and every class already held**; the reduced multiclass proficiency package; hit dice pooled by die size preserving spent dice; combined spell slots; Pact Magic separate; per-class spellcasting ability and preparation limits; ASIs per class; **Extra Attack does not stack**. |
| **Source** | `classEntriesOf`, `canMulticlassInto`, `resolveMulticlassProgression` (L3906), `hitDicePoolsForClasses` |
| **Tests** | `multiclass` (90) |
| **Manual** | None. |
| **Limitation** | Migration derives the `classes` array from the existing class and level, so no statistic changes - verified by test. |
| **GM override** | `addClassLevel(..., { force: true })` bypasses prerequisites. |

## 21. Monsters

| | |
| --- | --- |
| **Implemented** | Printed saving-throw and skill totals replacing derived ones (since v26.129 the stat block shows the worked-out total in each box and marks a printed one that differs, with "Use N" to clear it; CONTRACT 11nu); damage vulnerabilities, resistances, immunities; condition immunities; Magic Resistance; recharge abilities **rolled at the start of the turn with the roll reported in full**; Multiattack; legendary actions with per-option costs; legendary resistances; lair actions on an initiative count; regional effects; reactions; death-save eligibility; size, space and reach (one reach rule for the sheet and grapple since v26.129: a printed reach, else 10 ft for Huge and bigger, 5 ft below; one size field, which placed tokens follow, since v26.133, CONTRACT 11ny); innate and standard spellcasting; trait-carried modifiers. Fully editable in `StatblockEditor`. |
| **Source** | `monsterProfile`, `rollRechargeAbilities`, `spendLegendaryAction`, `useLegendaryResistance`, `restoreDailyMonsterUses`, `lairActionsDue`, `MONSTER_ABILITY` (dispatched from the token context menu, and for Legendary Resistance from the attack cinematic), `LEGENDARY_RESISTANCE_DECIDE` and `HAZARD_EVENT_LEGENDARY` for every other save |
| **Tests** | `monsters`, `legendary-resistance` |
| **Manual** | Legendary actions, recharge abilities and innate spells are *offered*, not auto-taken: right-click the monster. Lair actions fire on their initiative count. **Legendary Resistance is offered on any failed save, to the GM only** - on the attack cinematic, on the hazard screen, and for every other save in a prompt that holds the failure until the GM rules (`LegendaryResistancePrompt`). Whether to spend it is the GM's choice for the monster, so it is never spent automatically. |
| **Limitation** | **The printed-save-bonus test is not discriminating** - removing the short-circuit in `savingThrowMod` does not turn the suite red, though the behaviour is correct and verified by hand. Do not treat that one mechanic as regression-protected. **A held failure lands late.** While the GM decides, the rest of the turn carries on; the failure's damage and condition arrive when the ruling is made, not at the moment of the roll. A concentration check applies its damage at once and holds only the concentration. Per-day uses (Legendary Resistance and innate spells) come back **at dawn**, which needs the clock to be advanced (the Environment panel's travel tab), and on a long rest for a creature that takes one; the Long Rest button is offered only to player characters and familiars, so for a monster the dawn is the route (CONTRACT 11iu). |
| **GM override** | Every field is a control in the stat block editor. |

> **Row correction (v24.9).** The Manual line read "Legendary and lair actions
> are *offered*, not auto-taken", which read as though they were offered.
> Lair actions were; legendary actions, recharge abilities and innate spells
> were **not offered anywhere** - `MONSTER_ABILITY` had no dispatcher, so a
> monster could not use its own abilities. The turn boundary already refilled
> them, so the budget refreshed every round and nothing could draw on it, and
> the stat block editor let the GM define legendary actions they could never
> take. Three of the four modes now have a control (CONTRACT 11ij).

## 22. Vision

| | |
| --- | --- |
| **Implemented** | Three light levels and two obscurity states; normal vision, darkvision (darkness→dim, dim→bright, **colourless**), blindsight, tremorsense, truesight; invisibility; hiding. **Vision, line of sight, line of effect and knowledge of location are four separate functions.** Passive Perception with proficiency, expertise, half proficiency, feats, items and the **±5 advantage swing**; passive Insight and Investigation take the same feats and swing since v26.134, and a character's sheet shows every sense with what items add (CONTRACT 11nz). The fog renders bright, dim and darkvision distinctly, and desaturates darkvision areas. Since v26.68 fog zones and magical-darkness zones block sight (magical darkness blocks darkvision too; Devil's Sight, truesight and blindsight see through it), and every weapon attack takes disadvantage when the attacker cannot see its target and advantage when the target cannot see the attacker, for reasons of light, fog, darkness or walls (CONTRACT 11lk); spell attacks read the same rules, with conditions, Bless and Help, cover and ranged-in-melee disadvantage, since v26.69 (CONTRACT 11ll). A creature in fog or magical darkness that none of a player's creatures can see is not sent to that player since v26.70 (CONTRACT 11lm). The host checks a spell's chosen targets (range, sight, line of effect) and a charmed creature cannot target its charmer with an attack, a grapple, a shove or a harmful spell, since v26.71 (CONTRACT 11ln). Fog Cloud and Darkness leave their zone where they are cast, and it ends with the spell (by rounds, by the world clock, or when concentration ends) since v26.75 (CONTRACT 11lr). |
| **Source** | `lightLevelAt` (L4403), `canSeeCreature` (L4451), `knowsLocationOf`, `passivePerceptionOf` (L4544), `computePlayerVisionSources` |
| **Tests** | `lighting` (85), `security-filter`, `cross-system` |
| **Manual** | Whether a specific Perception check depends on sight. |
| **Limitation** | The renderer composites each **viewer's** sources; standalone `state.lights[mapId]` entries not attached to a token affect the rules but are not drawn. |
| **GM override** | `passivePerception` on a stat block replaces the base (but still takes the ±5 swing). |

**Security note.** `filterStateForPlayer` is the boundary that decides what each
client receives. It now honours the sense model, including sending an invisible
creature's token only to a viewer with truesight or blindsight reaching it.
Before v9.05 that token was transmitted to any client whose ordinary vision
radius covered it. Treat changes here as security-relevant. Since v26.77 the
snapshot is an allowlist: every top-level state key needs a rule in
`PLAYER_SNAPSHOT_RULES`, and a key without one is not sent (CONTRACT 11lt).
A new state field must be given a rule there before players receive it.
Since v26.78 a system log line that names a creature the party does not
know of is whispered to the GM, or, when it also names a known creature,
reaches players with that name replaced by "something unseen"; the attack on
screen is redacted the same way (CONTRACT 11lu).
Since v26.79 the GM's notes on a creature reach no player, its owner included,
and no player can write them; `playerDescription` is the shared field
(CONTRACT 11lv).
Since v26.81 a connection that has not been admitted (no `hello` yet, or held
for GM approval) can send only `hello` and is sent only the handshake's
answers; the host's action, intent and cancel handlers refuse it as well
(CONTRACT 11lx).

## 23. Environmental rules

| | |
| --- | --- |
| **Implemented** | Carrying capacity (STR × 15 × size) and push/drag/lift; variant encumbrance behind a campaign switch, reaching `moveBudget`; falling (1d6/10 ft, capped 20d6, lands prone); holding breath and suffocation timing; underwater movement and weapon rules; extreme heat and cold; forced march; food and water; travel pace. **Every hazard resolves through the universal d20 resolver and every point of damage through the central HP pipeline.** All **8** subsystems independently switchable. |
| **Source** | `CAMPAIGN_RULES_DEFAULT`, `resolveHazardSave` (L4795), `applyEnvironmentalDamage` (L4807), `encumbranceOf`, `advanceSuffocation` |
| **Tests** | `environment` (87), `cross-system` |
| **Manual** | **Triggering.** Nothing watches the clock to demand an hourly heat save; the GM applies hazards from the Environment tab. |
| **Limitation** | Since v26.74 a painted difficult zone, and a flood zone for a creature without a swimming speed, cost an extra foot per foot of a move that touches them, and a creature standing in a flood zone attacks under the underwater weapon rules (CONTRACT 11lq). The extra cost applies to the whole move that touches the zone; immersion does not yet grant fire resistance. |
| **GM override** | Every subsystem has an on/off switch; hazards accept an injected `d20`. Since v26.134 the GM can override a creature's carrying capacity on its sheet, and the variant steps move with it; the sheet's Inventory shows carried weight, capacity and the encumbrance step (CONTRACT 11nz). |

## 24. Magic items

| | |
| --- | --- |
| **Implemented** | Equipped and attuned state as a single gate; attunement requirements and the **limit of three** (configurable); charges with dawn/dusk/short/long recharge; consumables; activation costing the declared action, and a potion the action its table's rules name (an action under SRD 5.1, a Bonus Action under SRD 5.2.1, since v26.158, CONTRACT 11ox); six effect kinds - set-scores, AC, saves, advantage, disadvantage-on-others, vision. **5** named items with **11** entries including variants. |
| **Source** | `MAGIC_ITEMS` (L2593), `magicItemActive`, `canAttune`, `resolveArmorClass`, `magicItemSaveBonus` |
| **Tests** | `magic-items` (62), `item-effects`, `timed-effects`, `cross-system`, `items-2024` |
| **Manual** | Identifying items; cursed items. |
| **Limitation** | Item durations record `expiresAtHour` but only expire when the GM advances the clock. |
| **GM override** | `ITEM_ATTUNE` respects the limit; `attunementLimit` on the entity changes it. |

---

## Uncovered critical paths found by this audit

The per-subsystem suites are thorough in isolation; the gaps were all at the
**interactions**. `tests/cross-system.test.js` (26 tests) was added to cover:

- exhaustion against long rest, Aid, hazard saves, layered speed modifiers and the proficiency bonus
- Petrified resistance applied to falling damage; Petrified suppressing Poisoned
- temporary hit points absorbing before hit points and refusing a lower grant
- non-proficient armour hitting STR/DEX saves but **not** a CON hazard save
- multiclass proficiency bonus reaching skills, saves and passive scores alike
- Multiattack overriding the class calculation
- a set-score item raising carrying capacity
- Pact Magic never leaking into standard slots
- Goggles of Night reaching `canSeeCreature`; Blinded + truesight; darkvision leaving Perception at disadvantage
- a live attack composing condition, armour and item modifiers simultaneously

## Confidence

Every mechanical claim above is backed by a passing test, and most subsystems
additionally have **negative controls** recorded in `tests/README.md` - an
injected regression that must turn the suite red. Five times during this project
a negative control revealed something a green suite had hidden; three of those
were weak tests rather than weak code.

The one place where confidence is **lower than the green suite suggests** is the
printed-save-bonus mechanic in §21, which is documented there and in
`tests/README.md` rather than left implied.
