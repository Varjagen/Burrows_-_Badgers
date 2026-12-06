# Legacy register (v26.89)

Everything the v26.89 consolidation removed, kept or classified, with the
reason. Regenerate the raw lists with `node tools/check-orphans.js` and
`node tools/list-dead-actions.js`; this file is the judgement on top of them.

## 1. Removed

| Item | Kind | Verified against | Clauses ported or lost | Tests |
|---|---|---|---|---|
| `SpellCastSection_UNUSED` | component, never mounted | `SpellCastSection` (mounted in the cast panel) | Its one distinct control, a GM caster picker, is covered by the GM acting as any creature. It bypassed the intent pipeline (direct HP, slot and condition writes). | legacy-consolidation |
| `legacySpellsNode` prop and element | prop `PlayerRightDock` never read | the Spells tab (`PlayerSpellsPanel`) | none; `player_spend_slot` stays reachable from the Spells panel and the sheet | legacy-consolidation |
| `RevealedMonstersSidebar` + `.revealed-*`, `.dock-tab` CSS | component, mounted only by tests | `PlayerRightDock` + `PlayerFoesPanel` | map scoping, passive hiding and conditions are in `foeRosterModel`; the description shows on Inspect. Tests retargeted to the live dock. | action-drawer-render, combat-hud-render, legacy-consolidation |
| `STAND_UP` | reducer case, no dispatcher | `MOVEMENT_MODE` 'stand' + `standUpCheck` | success log line PORTED; the diff found `standUpCostFt` using base speed (FIXED); `force` not ported (GM removes Prone) | followups, scoped-actions, legacy-consolidation |
| `SPELL_MAGIC_MISSILE`, `rollMagicMissile` | reducer case + its only helper | the live cast path (`resolveTargetedSpellCast`) | uneven split already live via a repeated target id; per-dart concentration is the live (published) ruling, and the spell's `concentrationRule` text was corrected to match | remaining-spells, scoped-actions |
| `EXHAUSTION_SET` | fall-through label, no dispatcher | `EXHAUSTION_ADJUST` | none; same block | exhaustion |
| `auraClauses` | helper, never called | `auraTempEffectFor` carries the same clauses on the temp effect | none | legacy-consolidation |
| `makeReminder`, `makeBlockZone` | factories, never called | inline construction at the drawing and reminder sites (with poly and circle shapes the factories lacked) | none | legacy-consolidation |
| `rollAbilitySet` | helper, never called | the host's stat pool | the host's inline 4d6 copy now calls `rollAbilityScore` | legacy-consolidation |
| `level1HpForClass` | helper, never called | the character builder's HP step | none | legacy-consolidation |
| `timeOfDayGlyph` | helper, never called | `timeOfDayIcon` (an icon, not an emoji) | none | legacy-consolidation |

`mountMovesOnRiderTurn` was unreferenced while the mover restated its rule
inline; the mover calls it now.

## 2. Kept on purpose

| Item | Why |
|---|---|
| `ITEM_ATTUNE`, `ITEM_UNATTUNE` | Live. The sheet's toggle dispatches them through a ternary; the orphan checker now reads that form. |
| `SPELL_DELAYED_BLAST_DETONATE` | UNFINISHED. No live cast schedules a Delayed Blast Fireball bead, so neither this nor the Hazards panel's Grow button can appear. Deleting it would delete half of a feature that should be built (REMAINING-ISSUES). |
| `SpellSlotGrid` | Used by the sheet; only the dock's ignored copy went. |
| `.spell-cast-section` CSS | Used by the live `SpellCastSection`. |
| `tools/enrich-spells.js` | A one-off generator that rewrites `game-data.js`. Not wired into `package.json` on purpose: running it by accident would overwrite hand edits. |
| Class hooks | 13 classes with no rule by design (SVG layers, modifiers on a styled base). Each has a reason in `CLASS_HOOKS` in `tools/check-orphans.js`. |

## 3. Functions only the tests call (79)

A green test beside a function nobody calls proves only that the function
works. Each is classified below. **"Verified"** means the live counterpart was
read and compared. **"Likely"** means a live counterpart was found by reading
but not diffed clause by clause; per the 11fs lesson, diff before deleting.
**"Engine, no door"** means a rule is implemented and nothing in play reaches
it; most are GM-adjudicated today.


| Bucket | Count |
|---|---|
| Contract auditor | 7 |
| Superseded (verified) | 6 |
| Superseded (likely) | 25 |
| Rule stated, enforced elsewhere | 1 |
| Helper of a test-only helper | 1 |
| Engine, no door | 38 |
| Stage helper (pair of a live one) | 1 |

### Contract auditor

| Function | Line | Note | Tests |
|---|---|---|---|
| `assertNoEphemeralInSave` | 6682 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | player-ui-state.test.js |
| `auditSheetFields` | 7115 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | player-permissions.test.js |
| `featureEffectCoverage` | 8637 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | action-drawer-render.test.js, class-features.test.js |
| `mobileReachability` | 10065 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | mobile-integration.test.js, mobile-nav.test.js |
| `radialPanelParity` | 10329 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | radial-parity.test.js |
| `radialPanelRoute` | 10351 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | radial-parity.test.js |
| `validateSpellLibrary` | 30941 | Kept. It exists so a test can check a whole-app property (every field editable or read-only, every feature has an effect, every destination reachable). Being test-only is its job. | spell-schema.test.js, spell-zones.test.js |

### Superseded (verified)

| Function | Line | Note | Tests |
|---|---|---|---|
| `magicItemVision` | 3424 | folded into effectiveSenses, which handles every sense, not darkvision only. | item-senses.test.js, magic-items.test.js |
| `effectiveDarkvision` | 3439 | effectiveSenses / sensesOf answer the same question live. Classifying it found computeVisionSources reading the raw field; fixed in v26.89 (11mf). | legacy-consolidation.test.js, magic-items.test.js |
| `applyLevelUp` | 4527 | LEVEL_UP uses addClassLevel since v19.4 (CONTRACT 11gg). Tests use it as a fixture builder for a levelled character. Candidate: replace with addClassLevel in fixtures, then delete. | action-drawer-render.test.js, action-drawer.test.js, action-surge-ki.test.js ... |
| `tokenEscapeAction` | 10270 | alias kept "for call sites" that no longer exist. Candidate for deletion with its tests retargeted to the current name. | token-selection.test.js |
| `holdPersonEligible` | 15664 | the live check is spellCreatureTypeRefusal (v26.110, CONTRACT 11nb): the cast, the target picker and the area resolver refuse a creature of a type the spell does not affect, read from the spell's targetRestriction and targetExcludeTypes. Both read the type through creatureTypeOf. | control-spells.test.js |
| `effectFiredThisTurn` | 15616 | live code calls hasEffectFired(state, effectFireKey(...)) directly. | effect-scheduler.test.js |

### Superseded (likely)

| Function | Line | Note | Tests |
|---|---|---|---|
| `exhaustionIsLethal` | 2500 | setExhaustionLevel applies death at 6; this restates the rule. | exhaustion.test.js |
| `exhaustionSpeedMultiplier` | 2511 | the movement profile applies exhaustion speed; this restates it for tests. | exhaustion.test.js |
| `selectPlayerHud` | 6665 | StickyCombatHUD reads its selectors directly. | player-ui-state.test.js |
| `isDuplicateIntent` | 7258 | the host ledger calls `ledgerLookup` directly (two sites); this is a boolean wrapper of it. | intent-lifecycle.test.js |
| `settledIntents` | 7456 | INTENT_CLEAR_SETTLED prunes settled intents in the reducer (11ky). | intent-lifecycle.test.js |
| `intentRecord` | 7457 | tracker internals the reducer inlines. | intent-lifecycle.test.js |
| `activePreviewFor` | 7505 | the map draws the move ghost from the pending intent directly. | intent-lifecycle.test.js, move-snapback.test.js |
| `intentNotification` | 7514 | toasts are raised from results in the session; the rule it states (no success while pending) is held by the intent tests. | intent-lifecycle.test.js |
| `summaryResourcesToShow` | 8284 | the HUD density setting filters resources inline. | combat-summary.test.js |
| `standardActionDisabledReason` | 9664 | the drawer model carries option.reason from the same verdict. | standard-actions.test.js |
| `castTargetState` | 11301 | the spell workflow keeps targets in workflow state; this list model was not adopted. | casting-workflow.test.js |
| `castAddTarget` | 11313 | as castTargetState. Note: the live picker cannot add one creature twice, which an uneven Magic Missile split needs (REMAINING-ISSUES). | casting-workflow.test.js |
| `castRemoveTarget` | 11325 | as castTargetState. | casting-workflow.test.js |
| `clearTargets` | 11519 | as castTargetState. | targeting.test.js |
| `moveReconciliation` | 12442 | the player re-renders from the host snapshot; an optimistic preview is never kept. | movement-workflow.test.js |
| `canMakeOpportunityAttack` | 14591 | opportunityProvokersFor decides opportunity attacks live (v26.86 e2e). Diff the reaction and Disengage clauses before deleting. |  |
| `coverFromAreaOrigin` | 14687 | as above; area cover is measured from the effect origin in EFFECT_FIRE. | cover.test.js |
| `applyCoverToDexSave` | 14695 | EFFECT_FIRE adds cover to Dexterity saves through targetingContext. | cover.test.js, targeting-cover.test.js |
| `moveRequestWalk` | 15909 | movement requests are built at the call sites; these named variants were never adopted. | control-spells.test.js, integration-gate.test.js, live-combat.test.js ... |
| `moveRequestTeleport` | 15911 | as moveRequestWalk. | movement-transaction.test.js, teleport-spells.test.js |
| `moveRequestGroup` | 15912 | as moveRequestWalk. |  |
| `hasPactMagic` | 30037 | live code reads pactSlotsRemaining. Diff before deleting. |  |
| `scaledSpellLabel` | 31803 | the cast review labels the slot itself. | spell-scaling.test.js |
| `passiveCheckOf` | 32455 | live code uses passivePerceptionOf for the one passive the app shows. A general passive (Investigation, Insight) has no surface; decide whether it should. | backgrounds.test.js, proficiencies.test.js |
| `unreadChatFor` | 45670 | the dock badge counts unread through dockTabModel. Diff that the own-message exclusion is there before deleting. | dock-panels.test.js |

### Rule stated, enforced elsewhere

| Function | Line | Note | Tests |
|---|---|---|---|
| `forcedMovementConsumesBudget` | 1436 | forced movement and teleport never spend the budget: true live (MOVE_TOKEN kinds), this restates it. | positioning.test.js |

### Helper of a test-only helper

| Function | Line | Note | Tests |
|---|---|---|---|
| `spellLibraryIndex` | 30935 | called only by migrateSpell. | spell-schema.test.js |

### Engine, no door

| Function | Line | Note | Tests |
|---|---|---|---|
| `feetToSquares` | 1319 | grid conversion; the app measures in feet throughout. | jumping.test.js |
| `tokenScaleForSize` | 1351 | token size scale; tokens size from their own field. | positioning.test.js |
| `canCarry` | 1452 | carrying capacity; encumbrance is not enforced. | positioning.test.js |
| `senseBreakdown` | 3520 | sense provenance for a details panel that does not exist. | item-senses.test.js |
| `toolProficiencies` | 3847 | background and class grants of tools; the builder does not read it. | backgrounds.test.js |
| `knownLanguages` | 3848 | as toolProficiencies, for languages. | backgrounds.test.js |
| `backgroundEquipment` | 3849 | starting equipment by background; the builder does not grant it. | backgrounds.test.js |
| `backgroundFeatures` | 3850 | background features; not shown. | backgrounds.test.js |
| `proficiencyConflicts` | 3852 | duplicate-proficiency replacement (2014 rule); the builder does not check. | backgrounds.test.js |
| `serializeProficiencySelection` | 3860 | round trip for the selection model above. | backgrounds.test.js |
| `applyProficiencySelection` | 3879 | as above. | backgrounds.test.js |
| `hasFeat` | 4476 | no live caller checks a feat by name. Likely superseded by feature lookups. | progression.test.js |
| `serializeProgression` | 4631 | a progression-only save; sessions save whole entities instead. | progression.test.js |
| `applyProgressionState` | 4641 | as serializeProgression. | progression.test.js |
| `primaryClassOf` | 4734 | first-taken class for saves; addClassLevel handles multiclass saves itself. Likely superseded; diff before deleting. | multiclass.test.js |
| `serializeClasses` | 4917 | as serializeProgression. | multiclass.test.js |
| `perceivedObscurity` | 5401 | obscurity after senses; vision uses its own path. | lighting.test.js |
| `knowsLocationOf` | 5498 | knowing a location without seeing (blindsight, noticed) has no consumer. | hiding.test.js, lighting.test.js |
| `canAttemptHide` | 5520 | the Hide action exists; this precondition (unseen or heavily obscured) is not consulted. | lighting.test.js |
| `advanceSuffocation` | 5832 | suffocation (2014) has an engine and no turn hook. The GM rules it. | environment.test.js |
| `resetBreath` | 5850 | as advanceSuffocation. | environment.test.js |
| `underwaterMovementFor` | 5857 | underwater movement cost; the movement budget does not ask. Underwater attack rules are live elsewhere. | environment.test.js |
| `weaponAbilityChoices` | 10477 | finesse STR-or-DEX choice; the attack takes the higher. Correct almost always; no control to choose. | attack-contest-complete.test.js |
| `twoWeaponOption` | 10677 | the off-hand bonus attack option; diff against the drawer before building a door, it may be offered elsewhere. | attack-workflow.test.js, bonus-attacks.test.js |
| `rangePreviewFor` | 10711 | a measure-without-attacking preview; no control. | attack-workflow.test.js |
| `grappleReleaseInfo` | 10837 | what a grapple exposes afterwards; the release and escape are live through other paths. | attack-contest-complete.test.js |
| `makeContestPending` | 11001 | a contest against another player's creature that waits for their skill choice; contests resolve without asking. | grapple-shove.test.js |
| `contestNeedsChoice` | 11010 | as makeContestPending. | grapple-shove.test.js |
| `contestResolvedSkill` | 11025 | as makeContestPending. | grapple-shove.test.js |
| `benefitSuppressed` | 14213 | reads whether a named benefit is suppressed for a roll; no roll path asks. | named-spells.test.js, roll-modifiers.test.js |
| `webCollapse` | 14500 | Web needs two anchors or collapses; nothing asks. The GM rules it. | control-spells.test.js |
| `webBurnDamage` | 14507 | Web burning to fire; nothing applies it. The GM rules it. | control-spells.test.js |
| `effectsContaining` | 15646 | which scheduled areas contain a point; zone entry uses its own test. | effect-scheduler.test.js |
| `migrateSpell` | 30892 | normalises a legacy spellbook entry. migrateState does not call it; a session saved before the spell schema keeps its old records. Decide whether migrateState should. | spell-schema.test.js |
| `improvisedWeapon` | 32810 | no control offers an improvised weapon attack. | weapon-attacks.test.js |
| `canWearArmor` | 33618 | armour proficiency check; equipping does not consult it. |  |
| `canUseShield` | 33622 | as canWearArmor. |  |
| `liveRequestsOfKind` | 41452 | per-kind request list for the sheet; the sheet uses the combined list. | turn-corrections.test.js |

### Stage helper (pair of a live one)

| Function | Line | Note | Tests |
|---|---|---|---|
| `attackFlowNext` | 10705 | the attack form advances its own stages; `attackFlowBack` (its pair) is live. Kept as the stage-order statement the tests read. | attack-workflow.test.js |
