# Security regression tests

Real, assertion-based tests (Node's built-in `node:test` runner) that guard the
player-facing serialization boundary and the map-image transport. They run the
**built** `app.compiled.js` inside a Node `vm` sandbox with minimal browser
stubs (`load-app.js`) - no browser, no Playwright, no dev server, no ports. Every
check is an explicit `assert`, so the run exits non-zero the instant an
invariant breaks.

## Run
```
npm test                 # builds, then runs every test in tests/
npm run test:security    # just the security suite
```
(`pretest` rebuilds `app.compiled.js` first, so the suite always tests current
source.)

## What is proven
Each test asserts what a specific recipient *receives* from the two outgoing
peer channels - the broadcast state payload (`filterStateForPlayer`) and the
map-image envelopes (`mapImageJobsForPeer`) - and that it contains **only**
authorized data:

- **Player / spectator isolation** - own PC kept, another player's `playerId`
  and DM `notes`, hidden monsters (entity + token + initiative), off-map
  creatures, DM encounter `presets`, homebrew `tokenPresets`, and enemy exact
  HP (under obfuscation) are all withheld.
- **Cross-map leak #1** - `tokens`, `hazards`, `drawings`, `blockZones` and
  `layers` are each scoped to the recipient's effective map; hidden hazards /
  layers on that map are stripped; no other map's data (or secret notes) appears
  anywhere in the payload - for players *and* spectators.
- **Cross-map leak #2** - map-image bytes are computed per peer for the map that
  peer is authorized to see. A force-viewed peer receives their map's image (and
  its non-hidden layers) and never the DM's current-map bytes.
- **Malformed imports** - `migrateState` normalizes junk / partial state without
  throwing, and the result still filters cleanly.
- **Abusive traffic** - the reducer (the single write path) ignores unknown /
  malformed action objects without throwing or mutating state, and refuses to
  delete the last map.

## Negative control
The suite is only useful if it fails when the vulnerability is present. Verified:
reintroducing the cross-map layer leak (making `filterLayersForPlayer` return all
maps) turns 4 tests red and exits non-zero.

---

## The condition matrix (`conditions-matrix.test.js`)

`CONDITION_RULES` makes every mechanical clause of the fourteen core 2014
conditions into data. This suite asserts each clause **through the shared
services** (`conditionProfile`, `conditionRollContext`, `conditionSpeedProfile`,
`prepareWeaponAttack`, `prepareMove`, `moveBudget`, `resolveSaveWithConditions`)
rather than by reading the table back, so a clause that is written down but not
wired up fails here.

One `describe` per condition, one test per clause, plus a cross-cutting block
covering the implication closure, immunity, advantage/disadvantage cancellation,
and the fact that condition effects enter the roll pipeline as ordinary
modifier records.

### Completeness is enforced, not remembered

The final block walks `CONDITION_RULES` and fails if any key of any condition is
not claimed by a test in this file. Adding a clause to the table without
covering it breaks the build.

### Negative control

Verified - the suite is red when the mechanic is absent:

| Injected regression | Result |
| --- | --- |
| Remove Paralyzed's `crit: { withinFt: 5 }` | 1 test red, exit non-zero |
| Remove Restrained's `saves: { disadvantage: ['dex'] }` | 1 test red, exit non-zero |
| Revert `isIncapacitated` to a hardcoded name list | 3 tests red across 2 files |

Note the asymmetry: the completeness check catches a clause added *without* a
test, but not a clause *removed* from the table - the behavioural tests are what
catch that, as the first two rows show.


---

## Exhaustion (`exhaustion.test.js`)

The 2014 six-level ladder, asserted through the same shared services the rest of
the app uses (`conditionProfile`, `moveBudget`, `effectiveMaxHp`,
`resolveSaveWithConditions`, `prepareWeaponAttack`) rather than by reading
`EXHAUSTION_LEVELS` back - so a level that is *described* but not *wired up*
fails here.

Blocks: every level's own effect · cumulativeness (each level keeps those
beneath it, and no level carries a higher one's effect) · level changes
(absolute, relative, clamping, feature-driven) · the hit point maximum applied
and removed safely · long-rest recovery under the food-and-drink proviso ·
death at 6 · migration from the binary label · display data.

### Negative control

Verified - the suite is red when the mechanic is broken:

| Injected regression | Tests red |
| --- | --- |
| Remove level 4's `hp.maxMultiplier` | 11 |
| Make effects non-cumulative (top level only) | 4 |
| Long rest clears exhaustion instead of shedding one level | 6 |
| Forget to clamp current HP when the maximum halves | 3 |


---

## Armour (`armor.test.js`)

The 2014 armour rules, asserted through `resolveArmorClass` and the shared
condition services (`conditionRollContext`, `moveBudget`,
`resolveSaveWithConditions`, `resolveCheckWithConditions`,
`prepareWeaponAttack`, `spellRequirementsCheck`).

Blocks: unarmoured AC · worn armour and the light/medium/heavy Dexterity rules ·
shields · natural armour and stat-block overrides · Mage Armor · Barbarian and
Monk Unarmored Defense · **mutual exclusivity** (exactly one base formula ever
applies) · non-proficiency penalties *without* an equip gate · the heavy-armour
Strength requirement and its feature exemptions · interaction with conditions
and exhaustion.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Let AC formulas stack (sum every eligible base) | 24 |
| Let a Monk keep Unarmored Defense while wielding a shield | 2 |
| Drop the non-proficiency penalties | 9 |
| Ignore the heavy-armour Strength requirement | 7 |
| Treat everyone as armour-proficient | 9 |


---

## Follow-up wiring (`followups.test.js`)

Five mechanics that were previously computed-but-never-called. These tests
assert the **wiring**, not the helpers (those are covered in
`conditions-matrix` and `armor`): the Mage Armor spell, a monster's
authoritative stat-block AC, `STAND_UP`, the automatic condition-lapse tick, and
the four live check sites now routing through `resolveCheckWithConditions`.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Stat-block AC competes on value instead of winning outright | 2 |
| Standing up is free | 4 |
| Never run the condition auto-end tick | 4 |
| Live checks bypass the shared resolver | 1 |
| Mage Armor sets no flag | 3 |


---

## Magic items (`magic-items.test.js`)

The general framework plus one block per corrected named item, asserted through
the shared services (`effectiveStat`, `resolveArmorClass`,
`resolveSaveWithConditions`, `resolveCheckWithConditions`, `effectiveDarkvision`)
rather than by reading `MAGIC_ITEMS` back.

Blocks: equipped/attuned gating · attunement requirements and the limit of three
· activation, charges and recharge windows · Amulet of Health · Cloak of
Elvenkind · Goggles of Night · Potion of Giant Strength (six variants) · Ring of
Protection · a completeness check that all six effect kinds are exercised by a
shipped item.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Set-scores become additive bonuses | 10 |
| Attunement limit not enforced | 2 |
| Items work without attunement | 4 |
| Duplicate set-scores stack | 1 |
| Darkvision always grants, never extends | 2 |
| Ring of Protection's save bonus dropped | 1 |


---

## Backgrounds & proficiencies (`backgrounds.test.js`)

Asserted through the shared calculators (`resolveProficiencies`,
`skillProfLevel`, `skillCheckMod`, `abilityCheckMod`, `passiveCheckOf`,
`resolveCheckWithConditions`) rather than by reading `BACKGROUND_DEFS` back.

Blocks: standard backgrounds (skills, tools, languages, equipment, features) ·
custom backgrounds · grant provenance across race / class / background / manual
· the duplicate-replacement rule · expertise · half proficiency (Jack of All
Trades, Remarkable Athlete) · integration with the d20 resolver and passive
checks · serialization round-trips.

### A note on cross-realm arrays

`assert.deepEqual(someArray, [])` **fails** even when contents match: arrays
built inside the `vm` sandbox have a different `Array` constructor than
host-realm literals, and `deepStrictEqual` compares prototypes. This file
defines `isEmpty` / `sameList` helpers; use them rather than `deepEqual` on
anything returned from the app.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Duplicates stack into expertise | 4 |
| Expertise can create a proficiency you lack | 1 |
| Half proficiency applies even when already proficient | 2 |
| Background grants ignored by `skillProfLevel` | 14 |
| Half proficiency rounds up | 3 |


---

## Timed effects & item wiring (`timed-effects.test.js`)

`CLOCK_ADVANCE` and the loops it closes. Blocks: hour-based expiry (potions,
Mage Armor, Aid's HP maximum) · dawn crossings and `dawnsBetween` · long-rest
recharge · item activation spending the action economy · attunement end to end.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Clock never expires hour-based effects | 4 |
| Mage Armor never expires | 1 |
| Activation costs no action | 2 |
| Long rest does not recharge | 1 |
| `dawnsBetween` always returns zero | 2 |

Each substitution is `assert`ed to have applied before the run - twice in this
project a silently-failed edit produced a false all-clear.


---

## Level progression (`progression.test.js`)

The framework, then one block per representative feature proving it reaches the
live rules through the shared services (`attacksPerAction`,
`resolveArmorClass`, `moveBudget`, `skillProfLevel`, `passivePerception`,
`resolveSaveWithConditions`) rather than by reading `CLASS_PROGRESSION` back.

Blocks: table well-formedness and unique ids · subclass selection · ASIs, feats
and prerequisites · resources and rest recharge · Fighter Extra Attack ·
Action Surge · Rogue Expertise · Sneak Attack · Barbarian Rage · Monk Unarmored
Defense · Eldritch Knight spellcasting · Observant · migration · serialization ·
regression (monsters, level-1 characters, exhaustion interaction).

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Replaced features are not removed (Extra Attack stacks) | 1 |
| Features ignore the level gate | 21 |
| Resource pools reset on resize | 1 |
| Short rest restores long-rest resources | 1 |
| Observant's passive bonus dropped | 1 |
| Migration overwrites existing values | 1 |


---

## Level-up flow (`levelup.test.js`)

The level-up panel is a rendering of `resolveProgression().pending` and the
helpers it calls, so this suite tests **those** - a UI test would assert React;
these assert the behaviour the UI drives. Plus the two features that were
recorded but inert.

Blocks: previewing the next level · step-by-step choice resolution · skipped
choices persisting across levels · the expertise pool · feat prerequisites ·
Sneak Attack (ally adjacency, advantage, disadvantage denial, weapon
requirement, once per turn, scaling) · Reliable Talent (floor after advantage,
proficient checks only, never lowers a roll) · regression.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Sneak Attack ignores disadvantage | 1 |
| Sneak Attack ignores the weapon requirement | 1 |
| Reliable Talent floors every check | 1 |
| The floor is applied before advantage | 3 |


---

## Multiclassing (`multiclass.test.js`)

Asserted through the shared calculators (`totalCharacterLevel`,
`proficiencyBonusOf`, `attacksPerAction`, `spellSlotsMaxFor`,
`preparedLimitOf`) rather than by reading the tables back.

Representative combinations: martial/martial (Fighter + Barbarian), full/full
(Wizard + Cleric), half-caster (Paladin + Fighter), Pact Magic (Warlock +
Paladin), third-caster (Eldritch Knight + Arcane Trickster).

Blocks: independent class levels · prerequisites (both directions) ·
proficiencies on entry · hit dice by class · Extra Attack non-stacking · slot
combination · Pact Magic separation · per-class abilities and preparation ·
ASIs by class level · migration leaving single-class characters unchanged ·
serialization.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Extra Attack stacks across classes | 2 |
| Proficiency bonus uses a class level | 2 |
| Prerequisites not enforced | 4 |
| A new class grants its full starting proficiencies | 2 |
| Subclass caster progression ignored | 2 |
| Hit dice pools do not preserve spent dice | 2 |
| Bard loses Jack of All Trades | 1 |
| Valor bard's Extra Attack stacks | 3 |
| Every class shares one subclass level | 1 |
| Resources use character level, not class level | 2 |

The proficiency-bonus control first reported **0** - the fixture set the legacy
`level` field too, so the fallback still gave the right answer. The test now
leaves `level` at the primary class's level so a fallback is detectably wrong.


---

## Monsters & NPCs (`monsters.test.js`)

Representative fixtures - an ancient red dragon (legendary actions and
resistances, lair, recharge, magic resistance), a green hag (innate
spellcasting), an iron golem (immunities), a knight NPC (named, death saves) and
a plain goblin (the control) - with one block per mechanic, asserted through the
shared services.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Magic Resistance applies to every save | 2 |
| Recharge always succeeds | 2 |
| Legendary action cost ignored | 1 |
| Legendary resistance is unlimited | 1 |
| Multiattack ignored | 1 |
| **Printed save bonuses ignored** | **0 - see below** |

### An unresolved gap

Removing the printed-save short-circuit from `savingThrowMod` does **not** turn
this suite red, even though the edit applies, builds, and the two values
demonstrably differ (16 printed vs 9 derived for the dragon). The product
behaviour is correct - `savingThrowMod(DRAGON(), 'con')` returns 16 - but the
test is evidently not exercising the path the control breaks.

Do not treat the printed-save-bonus mechanic as regression-protected until this
is understood. Everything else in the table above is.


---

## Lighting & senses (`lighting.test.js`)

Blocks: the three light levels and light sources · obscurity · normal vision ·
darkvision (all three of its clauses separately) · blindsight · tremorsense ·
truesight · invisible creatures · hidden creatures · the separation of vision,
line of sight, line of effect and knowledge of location · passive Perception
including the +/-5 swing.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Darkvision turns darkness straight into bright | 4 |
| Darkvision ignores its range | 2 |
| Invisibility does not prevent sight | 4 |
| The +/-5 swing is dropped from the passive score | 6 |
| Heavily obscured no longer blocks sight | 13 |
| Tremorsense detects flying creatures | 1 |
| Invisible creatures sent to every client | 1 |
| Blinded viewers still see | 1 |
| Senses read the raw `darkvision` field again | 2 |
| Light sources emit no dim ring | 1 |
| Darkvision emits a bright source (colour not drained) | 2 |
| Darkvision lights up a bright map too | 1 |
| Blindsight rendered as bright | 1 |

The blindsight control first reported **0** - the assertion also matched the
baseline square source, which is dim on a dark map. It now additionally asserts
that *no* source is bright, which is what actually distinguishes the case.


---

## Adventuring & environment (`environment.test.js`)

Blocks: campaign configuration (including the disabled case for each subsystem)
· carrying capacity and push/drag/lift · variant encumbrance · falling ·
holding breath and suffocation timing · underwater movement and weapons ·
extreme heat and cold · forced march (and the exhaustion it accumulates) ·
food and water · travel pace · hazards through the universal resolver and the
central HP pipeline.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Falling damage uncapped | 1 |
| Variant encumbrance always on | 2 |
| Hold breath ignores the 30-second floor | 1 |
| Underwater melee penalty dropped | 1 |
| Forced march has no eight-hour threshold | 2 |
| Environmental damage ignores resistance | 3 |
| Rule switches do not reach entities | 1 |
| Encumbrance clauses never fire | 3 |
| Campaign rules are not persisted | 1 |


---

## Cross-system regression (`cross-system.test.js`)

Added by the v9.07 audit. Each subsystem is well covered in isolation; these are
the **interactions** - the paths where two individually correct rules could
still combine wrongly, and where a change in one module would break another.

Blocks: exhaustion against long rest, Aid, hazard saves, layered speed modifiers
and the proficiency bonus · conditions against damage and mitigation ·
armour against proficiency and abilities · progression, multiclass and items ·
vision against conditions and items · action economy composing everything at
once.

## Tests corrected by the v9.07 audit

`lingering-zones.test.js` asserted *"Moonbeam: damages only at the end of a turn
(not entry, not start)"*. That is not the 2014 rule - Moonbeam triggers on first
entry **or** at the start of a turn in the area - and it contradicted
`control-spells.test.js`, which had it right. The test was rewritten to describe
the generic end-of-turn zone shape it actually exercised, the spell's
description in `game-data.js` was corrected, and a new test pins the real rule so
the contradiction cannot silently return.

**No other test was found asserting an incorrect mechanic.** The remaining
`endTurn` assertions in the suite are legitimate: Hold Person's repeat save
genuinely is an end-of-turn effect, and the scheduler's `endTurnInArea` trigger
is a real zone kind.


---

## Player UI state model (`player-ui-state.test.js`)

The reducer and selectors are pure, so both are tested directly. The emphasis is
on the **invariants the model exists to enforce** rather than on field storage:
at most one modal, targeting and movement mutually exclusive, changing the
controlled token abandoning the workflow, the request lifecycle refusing illegal
transitions, and ephemeral state never reaching a campaign save.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Targeting and movement no longer exclusive | 2 |
| Changing the owned token keeps the workflow | 1 |
| Terminal requests can be re-resolved | 1 |
| TTL expiry recorded as rejected again | 1 |
| The ephemeral-leak detector disabled | 1 |

The TTL control first reported **0** - the sweep lived inside a component effect
where no unit test could reach it. The decision was extracted into the pure
`expiredRequests` helper, which the effect now calls, and the control bites.


---

## Player field permissions (`player-permissions.test.js`)

Five categories, one decision function, and the invariant that makes the UI
honest: a field is read-only **exactly** when a write would be refused, because
`fieldIsEditable` and the write path call the same function.

Blocks: category exclusivity and total coverage · LIVE fields routed to
dedicated validated transactions · BUILD fields gated on edit mode and campaign
permission · DM fields and explicit delegation · DERIVED fields writable by
nobody · the UI/write-path agreement · **malicious client writes**.

The last block is adversarial: a modified client granting itself damage
immunity, AC 30, Legendary Resistances, Multiattack, truesight, refilled spell
slots or inflated ability scores. Each is refused with an explanation.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| DM fields become player-writable again | 10 |
| Build fields editable in play mode | 2 |
| Live fields patchable again | 7 |
| Slot spending no longer validated | 1 |
| Unknown fields pass through | 2 |


---

## Player intent lifecycle (`intent-lifecycle.test.js`)

One lifecycle for every player-initiated action. Blocks: intent shape and
validation · acceptance · rejection · correction · duplicate submission ·
cancellation · timeout · reconnect and host change · **notifications never
claiming success early** · optimistic preview and rollback.

The notification block is the important one. It asserts not just that a pending
intent shows a pending tone, but that **no lifecycle state other than
`accepted`** can yield a success tone - so the invariant survives someone adding
a state later.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Duplicate intents re-executed | 3 |
| Pending shows a success tone | 2 |
| Irreversible actions become cancellable | 1 |
| A clamped move reported as accepted, not corrected | 2 |
| Previews not rolled back on a result | 2 |

The irreversible-actions control first reported **0**: the test looped over
`IRREVERSIBLE_ACTIONS` itself, so emptying the set made the loop vacuous. It now
asserts against a literal list first, and adds a converse test that reversible
actions *are* cancellable - so the distinction is proven in both directions.


---

## Player combat summary (`combat-summary.test.js`)

The selector is pure, so these "snapshot" tests assert the **shape and the
meaningful values** of the view model rather than a rendered string - a string
snapshot would break on every cosmetic change while proving nothing about the
rules.

One block per scenario from the brief: normal turn · out of turn · 0 HP ·
concentrating · exhausted · multiclass · Extra Attack · no bonus-action options.
Plus condition priority, resources/slots/hit dice, pending actions, the three
densities, and graceful degradation for creatures missing optional fields.

Where a value could be derived two ways, the test asserts the summary **agrees
with the authoritative service** (`resolveArmorClass`, `moveBudget`,
`attacksPerAction`, `effectiveMaxHp`) rather than asserting a literal.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The summary recomputes AC instead of using the service | 1 |
| Uninitialised resource pools read as empty again | 1 |
| Surprise no longer suppresses the economy | 1 |
| Condition priority ordering removed | 1 |
| All densities show everything | 1 |

### Wiring is NOT covered

Two v9.12 controls report **0**: reverting the party card to raw `hp.max`, and
removing the host's sender stamp. Both edits apply and build, and the suite
stays green - they live inside React components the vm-sandbox harness cannot
reach. The summary's behaviour and the host adjudicator's behaviour are both
tested; *that the component calls them* is not. Do not treat the wiring as
regression-protected.

The AC control initially reported 0 - the substitution had failed silently
because `resolveArmorClass(entity)` appears twice in `app.js`. Anchoring on the
preceding comment fixed it. **A control that does not visibly apply proves
nothing**; each is now asserted to have changed the file before the run.


---

## Sticky combat HUD (`combat-hud-render.test.js`)

Rendered with the **real React** through `loadRender`, so a render-time error or
a bad prop throws and fails the build.

Blocks: everything the brief requires is displayed · states distinguishable
without colour · tooltips explaining *why* a resource is unavailable ·
read-only counters and the separate correction menu · desktop / narrow desktop /
tablet · stickiness and section persistence · degradation.

**On the responsive tests.** Layout is CSS media queries, which a string render
cannot exercise. Those tests instead prove the two things a string render can:
that the markup is *identical at every width* (no width-conditional JSX, hence
no viewport-dependent render bug), and that the breakpoints hide only what is
redundant with a surviving glyph or tooltip.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The fourth slot labelled "Free" again | 1 |
| All states share one glyph (colour only) | 1 |
| Pips become clickable buttons | 2 |
| Unavailable tooltips lose their reason | 2 |
| The tablet breakpoint hides the glyph | 2 |
| The HUD loses `position: sticky` | 2 |

The glyph control first reported **0**: the test compared a hardcoded copy of
the glyph list rather than the real one. It now extracts the glyphs from the
**rendered output** of four fixtures in known states - which is both what a
player actually sees and immune to the same mistake.


---

## Turn-resource corrections (`turn-corrections.test.js`)

Corrections bypass the validation that makes spending meaningful, so the tests
focus on the guards: permission by campaign mode, a required reason, value
bounds, the audit trail, undo limits, and the multiplayer case - a modified
client trying to self-authorise.

Blocks: the seven correctable resources · three permission modes · reason
validation · invalid values · the audit trail and host re-validation · undo ·
corrections travelling as intents · **multiplayer rejection**.

One test is worth reading for its shape: *"a client cannot zero its movement to
move again indefinitely"* asserts the attempt **succeeds** in `self` mode - and
then asserts it is logged, attributable and reasoned. In that mode the control
is the audit trail, not a refusal, and the test says so rather than pretending
otherwise.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Reason no longer required | 6 |
| DM-only mode lets players apply | 3 |
| Value bounds removed | 5 |
| Host stops re-validating on apply | 2 |
| REQUEST mode applies directly instead of queueing | 3 |
| Undo deletes the entry instead of marking it | 2 |
| The queue's liveness filter reverts to `'pending'` | 4 |
| Stale corrections applied blindly | 1 |
| The review summary drops the reason | 1 |

### A shipped bug, and why nothing caught it

v9.08 renamed the request status `'pending'` to `'submitted'`; six UI filters
were left comparing against the old literal, so the GM's review queue matched
nothing. All six were inside React components, where the harness cannot reach.

The fix extracts the decision into `liveRequests` / `liveRequestsOfKind`, which
are unit-tested - including that a **legacy** `'pending'` request still appears,
so old saves do not vanish. That control now turns 4 tests red.

Two controls still report 0 (the component's call site, and the
accept-applies-it branch). Recorded rather than hidden.

**On applying negative controls.** NC1 took five attempts: the first three
patched the wrong line, and one patched a *different function* containing an
identical filter expression. Each failure looked like a passing control. Always
verify the edit landed where intended - a `grep -c` on the compiled output is
not sufficient when the same expression appears more than once.


---

## Component call sites (`dm-request-overlay.test.js`)

This file exists because of a mistake worth recording. Four negative controls
across v9.12 and v9.15 reported **0 failures**, and each time the conclusion was
"React components are unreachable from the harness - accepted limitation".

`load-app-render.js` runs the real React with `react-test-renderer`, and had
been in use for the HUD tests since v9.13. **The components were reachable the
whole time.** The gap was that nothing rendered them.

All four controls now bite:

| Injected regression | Tests red |
| --- | --- |
| The component's queue filter reverts to `'pending'` | 12 |
| Accepting a correction no longer applies it | 3 |
| The party card reverts to raw `hp.max` | 2 |
| (the host sender stamp is covered by its own mirror test) | - |

### Two things to know before writing another component test

**Unmount the tree.** `DMRequestsOverlay` starts a `setInterval`; a tree left
mounted keeps the timer alive and `node --test` never exits. The first run of
this file hung.

**`const` is not on the sandbox global** - only hoisted `function` declarations
are. Use the literal value instead, which is the stronger assertion anyway: it
pins the on-the-wire value rather than agreeing with the implementation.

### The general lesson

A negative control reporting 0 has two possible causes: the behaviour is
unprotected, or **the test could not see it**. Four times this project the second
was misdiagnosed as the first. Check whether the code is reachable before
concluding it is untestable.


---

## Action drawer (`action-drawer.test.js`)

The drawer must be **derived, not hardcoded**: an option appears because the
creature has the feature, the weapon or the spell. The suite exercises the five
characters from the brief plus two condition states.

Blocks: structure and the twelve base actions · Fighter · Rogue · Wizard ·
Warlock · incapacitated · surprised · conditions contributing options ·
equipment · spent economy · filtering · workflow dispatch · requirements.

The negative-space tests matter as much as the positive ones: *a Fighter does
NOT get Cunning Action*, *a Rogue below level 2 does not either*, *a Warlock has
no Cunning Action but does have its bonus-action spell*. Those are what prove
the list is derived rather than a union of everything.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Incapacitation stops disabling options | 3 |
| Cunning Action offered to everyone | 4 |
| Spells all lumped under Actions | 3 |
| Disabled options lose their reason | 12 |
| Surprise not distinguished from incapacitation | 1 |
| Filtering matches nothing | 4 |


---

## Action drawer component (`action-drawer-render.test.js`)

Rendered with the real React. The selector's rules live in
`action-drawer.test.js`; this covers what only a rendered component shows - options emitted, workflows dispatched, disabled options inert, and keyboard
focus surviving a list update.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Focus recovery dropped instead of moving to a neighbour | 1 |
| Disabled options become clickable | 1 |
| Roving tabindex removed | 1 |
| Second Wind stops healing | 3 |
| The visible reason element removed | 3 |

### Three tests that were not discriminating

1. **The disabled reason.** Matching the serialized tree passed even with the
   visible element deleted, because the reason also appears in the `title`.
   Now asserts on the `drawer-option-why` element specifically.
2. **Focus preservation.** Spending an action does not change the option *order*,
   so the recovery path never ran. A second test now adds an option (via a
   condition) so the id list really changes.
3. **Focus recovery.** Written as `sel.length <= 1`, which passes whether focus
   lands somewhere or nowhere. Tightened to *"focus must LAND on a surviving
   option"* - and that immediately exposed a real bug: the resolved id was
   derived but never committed, so recovery held for one render only.

That third one is the pattern worth remembering. A permissive assertion is
indistinguishable from a passing one until something forces the question.

### v9.19 controls

| Injected regression | Tests red |
| --- | --- |
| A feature loses its effect entry | 1 |
| The Actions tab removed from the panel enum | 2 |
| The actions branch stops rendering | 1 |
| Wholeness of Body stops healing | 1 |

`featureEffectCoverage()` walks every class, subclass and level and fails the
build when a feature resource has no effect entry. It found seven the
hand-written table had missed. This is the pattern to prefer over a hand-kept
list: a check that enumerates the real space cannot fall out of date.

### Reading rendered text

`props.children` holds React fibers and is circular - `JSON.stringify` throws.
Use the serialized `toJSON()` tree; a `textOf(node)` helper walks it. Note that
`{a} of {b}` renders as three separate children, so a regex must allow the
whitespace the join introduces.


---

## Unified standard actions (`standard-actions.test.js`)

Blocks: all eight actions covered · required details · effects through the rules
services · atomic spending · disabled-state explanations · **multiplayer
equivalence** · validation agreeing with the commit.

The equivalence block is the one the brief asks for: every action is run through
the player path and the DM path and the resulting state compared field by field
(timestamps stripped, since they differ by construction).

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Required details no longer enforced | 3 |
| The alias stops delegating (paths diverge again) | 2 |
| A refused action still spends the slot | 9 |
| Help grants the helper a condition instead of the ally a modifier | 1 |
| Player authorisation dropped | 2 |

### A test that measured the wrong thing

"Each produces specific confirmation text" was first written as
`msg.length > 20`. That failed on *"Wren uses the lever."* - which is perfectly
specific, just short. Length is a proxy for specificity, not a measure of it.

Rewritten to assert each confirmation names a distinct mechanical **consequence**
(`/disadvantage/` for Dodge, `/opportunity attacks/` for Disengage, the chosen
object for Use an Object) and that none falls back to generic
`takes the X action` phrasing - plus that all eight texts differ from each
other.


---

## End Turn (`end-turn.test.js`)

Blocks: visibility · the summary of what is unspent · **warnings never block** ·
the three campaign modes · duplicate submissions · end-of-turn effects through
the scheduler · the next-turn announcement · the keyboard binding · End Turn as
an intent.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Duplicate guard removed | 2 |
| A warning becomes blocking | 2 |
| REQUEST mode advances directly | 2 |
| The turn-ownership check dropped | 2 |
| The binding stops checking modifiers | 1 |
| The end-turn marker is not cleared on advance | **0 - see below** |

### A bug the tests caught

`END_TURN` originally called `fireTurnEffects` *and* delegated to
`INIT_ADVANCE`, which fires them too - **doubling every end-of-turn effect.**
The test that caught it does not assert damage; it compares the *number of
effect firings* against a plain `INIT_ADVANCE`, on the principle that END_TURN
should add no firing path of its own.

An earlier version of that test asserted on hit points and passed, because the
fixture's damage shape was wrong and neither path dealt any. Asserting on the
scheduler being invoked was both more honest and more sensitive.

### A control that correctly reports zero

Removing the `turnEnd: null` clearing turns nothing red - and that is right.
The duplicate guard keys on entity + round + turn, so a stale marker can never
match a later turn. The clearing is housekeeping, not a mechanism. Recorded here
rather than adding a test that would only assert the code exists.


---

## The right dock (`right-dock.test.js`)

Blocks: structure and legacy aliases · **the HUD persisting across every tab** ·
tab switching · the no-character empty state · badges · Actions prominent but
never forced · keyboard navigation · responsive down to tablet.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The HUD moves inside the tab content | 3 |
| Actions auto-selects on your turn | 1 |
| Concentration risk fires without concentration | 1 |
| Keyboard navigation lands on unavailable tabs | 1 |
| Unread counts your own messages | 1 |
| The tablet breakpoint hides the icons too | 1 |

### Two harnesses in one file

`const` declarations are not on the render sandbox global (CONTRACT 11j), so
this file takes the **pure model** from `loadApp` and only **components** from
`loadRender`:

```js
const A = require('./load-app.js').loadApp();
const get = (name) => (H.get(name) !== undefined ? H.get(name) : A[name]);
```

### Two fixtures that were wrong, not two bugs

"A healthy character has no Character badge" failed - because a level 5 Fighter
genuinely owes a subclass and an ASI, so the levelUp badge was correct. And a
level 1 Fighter still owes a Fighting Style. Both fixtures now resolve their
choices explicitly and assert the pending list is empty first, so the test says
what it means.


---

## Mobile bottom navigation (`mobile-nav.test.js`)

This file exists because of a real defect. The mobile CSS relied on a `.open`
class that **nothing ever applied**, so four of five destinations were
unreachable on a phone. The reachability block is the load-bearing one, and it
asserts against the real nav rather than a restatement of it.

Blocks: the dead `.open` class is gone · reachability · the map is primary and
never unmounted · Combat carries the HUD and the turn emphasis · badges ·
browser back · keyboard · portrait, landscape and safe areas.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The dead `.open` rule comes back | 2 |
| The map is replaced by the drawer instead of overlaid | 2 |
| Combat auto-selects on your turn | 1 |
| Back navigation hijacks the map too | 2 |
| Safe-area padding removed | 1 |
| Landscape hides the icons too | 1 |

### A guard the tests forced

The render sandbox supplies a `window` without `addEventListener`. Rather than
stub it in the test, the component now guards the call - an embedded or
server-rendered host may supply neither `history` nor listeners, and a drawer
that cannot register a back handler should still **open** rather than throw.
The test environment surfaced a real robustness gap.


---

## Token selection (`token-selection.test.js`)

Blocks: single click selects · current-map scoping · **targeting preserves the
actor** · target validity · visual states · screen-reader labels · keyboard ·
touch and drag not conflicting.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Map scoping removed | 1 |
| Choosing a target re-selects the actor | 2 |
| All states share one glyph | 1 |
| Labels drop ownership and condition | 3 |
| Escape clears everything at once | 2 |
| Drag slop set to zero | 2 |

### Two harness notes

A CSS rule spanning multiple lines is not matched by `[^}]*` against the whole
stylesheet - slice to the rule first. And comparing a returned object with
`deepEqual` fails across the vm boundary even when the contents match; compare
the field instead. Both cost a diagnostic cycle here.


---

## Radial parity (`radial-parity.test.js`)

The load-bearing block is parity: every category the radial would show must be
reachable **without** it, checked across a Fighter, a Wizard, a Warlock and a
locked object.

Blocks: parity · which categories appear · both routes invoking the same
workflow · placement staying on screen · keyboard · labels and the disable
option.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| A radial action loses its panel route | 5 |
| Radial and drawer workflows diverge | 1 |
| Edge placement removed | 5 |
| The disable option is ignored | 1 |
| Keyboard focus styling removed | 1 |
| Labels become hover-only again | 1 |

### A test that proves the check works

`the parity check DETECTS a gap rather than always passing` temporarily points a
category at a non-existent panel and asserts the gap is reported. Without it,
`complete: true` would be indistinguishable from a check that never looked - the same failure mode as a negative control that does not apply.


---

## The weapon-attack workflow (`attack-workflow.test.js`)

Blocks: the weapon list · valid targets · range bands · the preview · end-to-end
hit/miss/critical · ammunition · Extra Attack · two-weapon fighting · weapon
properties · flow navigation and the separate range preview.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Unusable weapons hidden instead of disabled | 6 |
| Ammunition no longer blocks | 3 |
| Long range stops being a band | 4 |
| Two-weapon fighting stops needing the Attack action | 1 |
| Target validity ignores range | 1 |
| **`preview: true` removed** | **0 - the flag was decorative** |

### Four fixtures that were wrong, and one flag that was fake

The fixture is a level 5 Fighter, so it has **two** attacks - three tests
assumed one. `criticalHit` on the plan is the **condition-driven auto-crit**
(attacking a paralyzed creature), not a natural 20; conflating them would have
been a rules error. `WEAPON_ATTACK` takes a `request` and re-prepares rather
than accepting a client-sent `plan`. And a thrown dagger is `weaponIsRanged:
false` - correctly, since its default attack is melee.

The `preview: true` argument I added was never read by anything. Purity is a
property of `prepareWeaponAttack`, not of a flag - so the control reporting 0
was accurate, and the flag was **removed** rather than left implying a safety
mechanism that does not exist.


---

## Grapple and shove (`grapple-shove.test.js`)

Blocks: eligibility before target selection · consuming one qualifying attack ·
the preview · grapple resolution · shove resolution · escape · dragging ·
**multiplayer with attacker and defender controlled by different users**.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Shove requires a free hand again | 1 |
| A lost contest still applies the condition | 5 |
| The attempt no longer costs an attack | 2 |
| The defender choice never times out | 1 |
| Dragging stops halving speed | 2 |
| The size limit removed | 1 |

### A bug the tests found

Shove was borrowing `canInitiateGrapple`, which checks for a **free hand** - a
grapple requirement only. You may shove with both hands full. Shove now checks
size and reach directly.

### Two fixtures, one weak assertion

The level 5 Fighter fixture has **two** attacks, so "no attacks left" needed
both spent. And an assertion that the defender's Acrobatics beat its Athletics
depended on how `skillProfs` is keyed; rewritten to use a *nimble* defender
(Dex 18, Str 8) so the difference is unambiguous and the test says what it
means.


---

## The casting workflow (`casting-workflow.test.js`)

Blocks: **targeting derived, not defaulted** · selecting targets · slot sources
(standard, upcast, Pact Magic, ritual) · the review · warnings · cast modes ·
stages · what casting actually spends.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Every spell defaults to one target | 7 |
| Duplicate targets allowed everywhere | 1 |
| Scaling reverts to the wrong signature | 1 |
| Concentration replacement not warned | 2 |
| Pact Magic folded into the standard table | 2 |
| Downcasting allowed | 1 |

### A bug the tests found

`scaleSpell` takes `(spell, { slotLevel, casterLevel })`, not `(spell, level)`.
My first version passed a bare number, which silently returned the **unscaled**
spell - so every review would have shown base damage regardless of the slot
used.

The test that caught it compares a base-level review against an upcast one
rather than asserting a literal damage string. A literal would have passed,
because the wrong value was still a *valid-looking* value.


---

## Unified target selection (`targeting.test.js`)

Blocks: the context · **token instances rather than entity definitions** ·
current-map filtering · range and reach · sight and invisibility · cover · ally
and hostile restrictions · multi-target selection · duplicate prevention ·
highlighting and explanations · keyboard traversal · the three callers funnelling
through one context.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Current-map scoping removed | 1 |
| Duplicates always allowed | 2 |
| Ally restriction ignored | 1 |
| Range never checked | 6 |
| Sight never checked | 2 |
| The maximum is not enforced | 1 |

### The fixture that makes the point

The world contains **two orcs sharing a stat block** at different positions.
That is what distinguishes token-instance targeting from entity targeting, and
the test asserting both can be selected would pass trivially against a
one-orc fixture. Where a distinction matters, the fixture has to contain it.


---

## Area placement (`area-placement.test.js`)

Blocks: all six shapes · affected tokens · origin legality · **a click moves the
preview rather than committing** · rotation · the preview panel · host
revalidation.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| A cone becomes a sphere (no facing) | 4 |
| A click commits immediately | 2 |
| Range never limits the origin | 4 |
| Sphere becomes rotatable | 1 |
| The host trusts the client's affected list | 2 |
| Emanation stops following the caster | 3 |

### A float comparison that had to be loosened

`areaRotate(p, 3)` then `areaRotate(p, -1)` does not land on exactly
`2 * ROTATION_STEP` - three additions and a subtraction differ from two
additions in the last bit. The assertion uses a tolerance. Worth remembering
for any accumulated-angle or accumulated-distance test.


---

## The movement workflow (`movement-workflow.test.js`)

Blocks: the readout · movement modes · **the preview never shows an illegal move
as legal** · opportunity warnings · cost by mode · the reachable region · host
correction · optimistic reconciliation · committing.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Previews stop being clamped | 1 |
| A refused move still draws a ghost | 1 |
| Teleport starts costing movement | 3 |
| Reconciliation keeps a mismatched ghost | 1 |
| Flying available without a flying speed | 1 |
| The correction stops explaining itself | 4 |

### Testing a region by comparison, not by literal

"A Dash enlarges the region" counts reachable cells with and without a dash and
asserts the second is larger. Asserting a specific cell count would have pinned
the sampling resolution rather than the behaviour, and broken the moment
`stepFt` changed.


---

## Consolidation (`consolidation.test.js`)

Prompts 17-19 each added a model whose call sites were left unmigrated. This
file locks in the migration so a second implementation cannot creep back.

The tests are about **equivalence and reachability**, not internals - those are
covered in each model's own file. What matters here is that the old entry points
now reach the new implementation.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The area migration reverted (cone loses its geometry) | 4 |
| The targeting migration reverted (no cover reported) | 2 |
| The distance shortcut skips a reachable cell | 2 |
| Truncation drops cells again | 1 |
| The shortcut removed entirely | 1 |

### Verifying a shortcut's premise, not just its output

`reachableRegion` skips cells whose straight-line distance exceeds the budget,
on the reasoning that no path is shorter than a straight line. Rather than
trusting that, a test **runs the real transaction against every skipped cell**
and asserts each is genuinely unreachable. Another compares the whole region
against brute force.

An optimisation is only safe if its premise is tested, not merely its speed.

### A bug the cell-count test caught

The call ceiling originally `continue`d without emitting the cell, which would
have left **holes in the shading** - cells neither reachable nor unreachable,
simply absent. The test that caught it compares cell counts between a
truncated and an untruncated run, which is a property that holds regardless of
where the ceiling falls.


---

## Workflow components (`workflow-components.test.js`)

Blocks: the shared frame · the attack flow · the casting flow · the target list ·
the area flow · the movement flow · the contest flow.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Confirm ignores readiness | 5 |
| Unusable weapons rendered as usable | 1 |
| The target list stops being removable | 1 |
| Rotation controls shown for every shape | 1 |
| Movement modes stop reporting why they are unavailable | 1 |
| The attack flow drops the actor's authority | 1 |

### A bug the tests found

`AttackFlow` never passed `actorPeerId` into `attackPreview`, so every preview
was refused for ownership - *"You do not control that creature"* - before
reaching the rules. **A component that renders a model still has to pass that
model its arguments**, and rendering the refusal correctly is not the same as
working.

### Two harness lessons

**Re-query after every click.** A node captured at mount time is stale once the
tree re-renders: "Unable to find node on an unmounted component". The `byText`
helper now re-queries on each call.

**`textOf` joins children with spaces.** JSX like `{bonus} vs AC {ac}` renders as
four children and reads back as `"+ 6  vs AC  13"`. Assertions on rendered text
need `\s+` where the source has a single space. Five assertions had to be
loosened for this, and none of them indicated a real problem.


---

## The workflow router (`workflow-router.test.js`)

Blocks: **every drawer option accounted for** · spells routing by targeting
shape · the host rendering the routed flow · the standard-action form.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Area spells route to the cast flow | 3 |
| The spell key reverts to the missing id | 6 |
| Attack no longer routes | 4 |
| The detail form stops requiring details | 1 |
| Help offers everyone, not just allies | 1 |
| The host drops Cancel | 2 |

### The test that earns its place

*"Each option either routes to a flow or is a deliberate no-flow"* walks every
option the drawer actually offers and checks it against an **explicit** no-flow
set. A new option that routes nowhere fails here rather than shipping as a dead
button - the same enumerate-the-real-space pattern as `featureEffectCoverage`.

### A bug it found immediately

Library spells carry no `id`, so the drawer built `spell:undefined` for every
standard spell and none could route. Listing an option and being able to **act**
on it are different things, and only a test that consumed the id could tell
them apart.


---

## Flow adjudication (`flow-adjudication.test.js`)

The last link: each flow's payload becoming a reducer action. Blocks: attack ·
cast · area cast · contest · standard actions · **nothing a flow submits is
unadjudicable**.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The contest case removed | 5 |
| The standard case removed | 5 |
| The host stops re-validating a cast | 2 |
| The host trusts the client's affected list | 1 |
| Contest eligibility not checked | 2 |
| Standard-action details not re-validated | 3 |

### Two duplicate cases, and why the tests mattered

`attack` and `spell` already existed further down the switch, so the cases I
added were unreachable - the suite passed while my code did nothing. Only a test
asserting on the *explanation text* revealed which case was running.

Merging them broke four older tests, because the old `spell` case accepted a
bare `expectedCosts.slotLevel` with no known spell - a contract other callers
still use. Those four failures are the reason the merged case handles both
shapes instead of silently dropping support.

**A passing suite after adding code is not evidence the code runs.**


---

## Entry points (`entry-points.test.js`)

Blocks: the radial reaching the same flows as the drawer · the spell picker ·
a map click positioning an area preview.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The radial gets its own mapping | 4 |
| The clicked point is ignored | 6 |
| The spell picker stops listing spells | 3 |
| The map click commits instead of previewing | **0 here - 2 in `area-placement`** |
| Categories with no drawer option start routing | **0 - the guard is redundant** |

Two controls report zero for different reasons, and the distinction matters.
The commit-on-click regression **is** caught, by the file that owns that rule - duplicating it here would add noise, not safety. The guard control reports zero
because the guard genuinely does nothing: `workflowForOption({ id: undefined })`
already returns null. That one is recorded in a comment at the code rather than
covered by a test that would only assert the line exists.

### The assertion that matters most

*"The submitted placement is adjudicable"* takes a payload built by the flow and
feeds it to `adjudicateIntent`, asserting the host does not reject it. A flow
producing payloads the host refuses would pass every component test while being
completely useless - this is the only test that would notice.


---

## The area overlay (`area-overlay.test.js`)

Blocks: each shape drawn as the geometry defines it · the highlight matching
what the rules will hit · the radial opening flows.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| A cone is drawn as a circle | 1 |
| The highlight is re-derived instead of read from the service | 2 |
| An illegal placement is hidden | 1 |
| The overlay eats pointer events | 1 |
| The cube is corner-anchored | 1 |
| Emanation drawn identically to a sphere | 1 |

### Testing a drawing without asserting pixels

*"The ringed set is read from the service"* enlarges the area and asserts the
number of rings **grows**. It never checks a specific count, so the test pins
the relationship - highlight follows geometry - rather than the sampling.

Similarly, emanation is asserted to look **different from** a sphere rather than
to have a specific dash pattern. The requirement is that a player can tell them
apart; the exact styling is free to change.


---

## The movement overlay (`movement-overlay.test.js`)

Blocks: the ghost sitting where the token will land · the reachable region ·
opportunity attacks on the map · overlay behaviour · drag-to-aim.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The ghost is drawn at the cursor | 1 |
| A refused move still draws a ghost | 1 |
| Unknown cells drawn as unreachable | 1 |
| The overlay eats pointer events | 1 |
| Opportunity token ids stop being reported | 3 |
| Aiming rotates a sphere too | **0 - `areaRotateTo` already guards** |

### Two vacuous tests, and the bug behind them

The opportunity assertions were first written as `if (pv.opportunity.risk) {…}`.
The control removing token ids reported **zero**, which is what exposed it: the
fixture never provoked, so the body never ran.

The cause was in `prepareMove`, not the test. It computed **which** creatures a
move leaves behind, reduced that to a boolean with `.some()`, and threw the list
away - so `opportunity` carried no ids and `movePreview`'s provokers array was
always empty. Fixed by filtering instead, with the boolean derived from the list.

Rewritten unconditionally, the tests now assert the fixture *does* provoke
before asserting on the consequence. **A conditional assertion is a test that
might not exist.**

A second fixture problem followed: no move from an adjacent reach-5 creature
stays in reach, so "a move that stays in reach provokes nothing" could never
pass. It uses a reach-10 creature now.


---

## The movement preview producer (`movement-producer.test.js`)

Blocks: producing what the overlay draws · the region being opt-in · respecting
the same rules as everything else.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The region stops being opt-in | 1 |
| The producer swallows a missing point | 1 |
| The preview ignores the aimed position | 4 |
| The region's `mode` is ignored | **0 - accurate, see below** |
| The pointer reporter loses its throttle | **0 - a real gap** |

### Two zeros that mean different things

Changing the region's `mode` turns nothing red because `reachableRegion` derives
its budget from `state.movement` when that transaction belongs to the creature - the parameter only matters without one. That zero is **accurate**, and it is
recorded in a comment at the code.

Removing the pointer throttle also turns nothing red - but because no test
renders `MapCanvas` with a pointer stream. That zero is a **coverage gap**, and
it is recorded as one in the gate report rather than left to look like the first
kind.

Distinguishing the two is the whole value of running the control.


---

## Build reproducibility (`build-reproducibility.test.js`) and mounting (`player-interface-mount.test.js`)

### The mount test exists because a component shipped orphaned

`MobileBottomNav` was built in v9.23, had 47 passing tests, was documented in
CONTRACT - and **was never rendered by the application**. Every one of those
tests rendered the component directly.

Direct component tests prove a component works. They prove nothing about whether
it is reachable. `player-interface-mount.test.js` renders `PlayerInterface` and
looks for each required surface **by component type**, so a rename cannot pass it
either.

Removing the `MobileBottomNav` call site again turns **4 tests red**.

### Two surfaces are conditional, and that is not a loophole

`WorkflowHost` renders null until a flow opens; `ActionDrawer` renders only on
the Actions tab. Asserting their unconditional presence would demand wrong
behaviour. They are covered instead by:

- a source check that a JSX call site exists, and
- an assertion that `PlayerInterface` **supplies** the drawer to the dock - walking the element tree, because `JSON.stringify` does not reach nested
  component types and would have silently found nothing.

### Runtime pinning

`build-reproducibility.test.js` walks `package-lock.json` and fails if any
package excludes the declared engine minimum. One test asserts the **old**
`>=18` declaration would have failed that check - without it, the test could
pass vacuously against a lockfile with no engine constraints at all.


---

## UI consolidation (`ui-consolidation.test.js`)

Blocks: the workflow slot · **only one workflow can be active** · workflow draft
data · Escape unwinding one layer at a time · the duplicate state being gone ·
a rendered exclusivity proof.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Opening a workflow keeps the previous one's drafts | 3 |
| The pointer escapes its workflow | 3 |
| Escape clears everything at once | 2 |
| The UI movement vocabulary drifts again | 3 |
| A patch can change the running flow | 1 |

### The control I had to write three times

"Opening a workflow no longer clears the previous one's drafts" reported **0**
twice before it bit. The first injection used a text replacement that silently
failed; the second merged `Object.assign({}, old, makeUiWorkflow(...))`, where
the fresh workflow's fields still won - so the leak I was trying to inject did
not actually occur.

Only inverting the merge produced a real regression. **A control that does not
change behaviour proves nothing about the test**, and the difference between
"applied" and "took effect" is worth checking every time.

### A source check alongside the behavioural ones

`REMOVED.filter(...)` asserts none of the nine consolidated values is still a
local `useState` in `PlayerInterface`, and that each is instead derived from
`ui`. That catches a reintroduction that behavioural tests would miss, because a
component keeping a shadow copy can still behave correctly until the two diverge.


---

## Workflow lifecycle (`workflow-lifecycle.test.js`)

Blocks: pending · accepted · rejected · corrected · expired · retried ·
duplicate confirmation · nothing reported before acceptance · the newly routed
actions.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The workflow closes on ANY result | 13 |
| A stale result is no longer ignored | 2 |
| A rejection discards the player's targets | 2 |
| A correction hides one of the two values | 1 |
| An expiry reads as a rejection | 2 |
| A spent feature is allowed through | 1 |

### Two tests that assert on the source

Most of this file is behavioural, but two assertions read `app.js` directly:
that something sets `UI_WORKFLOW_PENDING` with a real intent id, and that the
submit path no longer calls `setActiveWorkflow(null)`.

Those are the two defects that were *invisible to behaviour* - the reducer
handled pending correctly all along; nobody called it. A behavioural test would
have passed against the broken code, because the broken part was the absence of
a call.

### The stale-answer test

*"A result for an abandoned workflow cannot close a new one"* opens a cast,
abandons it, opens an attack, then delivers the cast's answer. Without the
intent-id guard the attack closes - a bug that would only appear on a slow link,
and never in manual testing.


---

## Mobile integration (`mobile-integration.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| `MobileBottomNav` unmounted (the original defect) | 13 |
| The drawers mounted with no content (the v9.39 defect) | 7 |
| The Character drawer duplicates the HUD | 1 |
| Escape stops closing a drawer | 1 |
| Desktop toggles reappear on mobile | 1 |
| Switching drawers abandons the workflow | 3 |

### Mounted is not the same as working

v9.39 added a mount test and it passed. The nav was rendered - with all four
panel nodes `null`, so every drawer opened empty.

The component tests could not catch this, because each one **supplied its own
nodes**. They were testing the component, which worked; the application was not
giving it anything.

The lesson generalises past this file: *"is it rendered"* and *"is it given what
it needs"* are separate questions, and a suite that only asks the first will let
an empty panel ship. These tests walk the element tree of each supplied node and
assert the expected component is actually inside it.

### The workflow-survival block

Three tests assert that switching drawers does not abandon an open workflow or a
pending submission. Making `UI_SET_MOBILE_SECTION` clear the workflow turns them
red - which matters because a player checking the chat mid-attack would
otherwise lose the attack, and the answer to a pending intent would arrive with
nowhere to go.


---

## Token selection on the live map (`map-token-a11y.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The a11y props stop being passed (the original defect) | 11 |
| Single click removed, back to double-click only | 1 |
| The player context menu gated on the DM again | 1 |
| Every token becomes focusable | 1 |
| Keyboard focus starts changing the actor | 1 |
| Choosing a target re-selects the actor | **0 at first - see below** |

### The control that exposed a blind spot

Injecting an extra `UI_SELECT_OWNED` into the handler's `chooseTarget` branch
turned **nothing** red. The actor-survival tests exercise the *reducer*, and the
click handler is a closure inside `PlayerInterface` that no test can call.

The defect would have been an extra dispatch inside an unreachable function - invisible to every behavioural test in the file. A source assertion over that
specific branch now catches it, and the control turns 1 red.

This is the third time a defect has been **an extra or missing call rather than
wrong logic**, and each time only a source check found it. Behavioural tests
prove what a function does; they say nothing about whether it is called, or
about what else is called alongside it.


---

## The radial, live (`radial-live.test.js`)

Begins from `PlayerInterface`, not from `RadialTokenMenu` alone - which is how
all four of these defects survived a passing component suite.

### Negative control

| Injected regression | Tests red |
| --- | --- |
| `prefs` stop being passed | 1 |
| The legacy clamp comes back | 2 |
| The keyboard route is removed | 1 |
| The explicit button is removed | 2 |
| A legacy cast path returns | 2 |
| The radial reverts to the selection slot | **0 at first - see below** |

### A test that was too easy on itself

"It has its own state slot" opened the radial on the **same** token it had
selected as the actor. Merging the two slots therefore changed nothing the test
could see.

Rewritten to open the radial on a *different* token, it catches the merge
immediately - because that is the case that matters: inspecting one creature
must not change which one you are acting with.

A test that exercises only the degenerate case proves the degenerate case.


---

## Payload contracts (`payload-contracts.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Movement reverts to the empty payload | 3 |
| The area payload loses its spell | 1 |
| Identity checking stops distinguishing tokens from entities | 2 |
| The spell lookup reverts to id-only | 1 |
| The contest kind collides again | 1 |
| The client-side check is removed | **0 at first - see below** |

### The end-to-end block is the one that matters

Each workflow's payload is fed to the real adjudicator and must be **accepted**,
then applied and asserted to have **changed state**. That last assertion is what
caught two further bugs the acceptance alone hid: a cast that was accepted and
then thrown away by `prepareSpellCast`, and an `isDM` flag that never reached
the reducer.

Acceptance is not the same as effect.

### A source assertion that checked the wrong half

"The submit path checks before sending" asserted the source contains
`checkWorkflowPayload(...)`. Replacing the guard with `if (false)` leaves that
call in place - so the control reported 0.

The test now asserts the **guard** as well as the call. When testing that
something is checked, assert on the branch that acts on the result, not merely
on the check being computed.


---

## Live map targeting (`live-targeting.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The map ignores the workflow context | 6 |
| A contest starts with no context again | 3 |
| Adding a target stops updating the context | 2 |
| An invalid click selects the actor instead of explaining | 1 |
| Keyboard cycling is removed | 2 |
| Help stops being ally-only | 2 |

### A fixture that made the test meaningless

The near orc was placed at **10 ft** and the attack context has a **5 ft**
reach - so "a reachable creature is a valid target" asserted something false,
and four tests failed for the right reason.

Placing a melee fixture out of reach makes every melee target invalid, which
would have looked like a code failure. The fixture now places it adjacent, with
a comment saying why, because the next person to widen that map will otherwise
reintroduce it.


---

## Complete attack and contest (`attack-contest-complete.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Extra Attack no longer keeps the flow open | 5 |
| The sheet button reverts to "Use" | 1 |
| `attacksLeft` stops being reported | 1 |
| Loading read from the flag only | 1 |
| A contest loses its target-picking stage | 1 |
| The push offers no alternates | 1 |
| Weapon modes collapse to one | 1 |

### Testing a die you cannot force

`prepareWeaponAttack` rolls its own d20 - deliberately, since a client that can
pin the die can pin the outcome. The critical-hit tests therefore **roll 400
attacks and assert a natural 20 and a natural 1 both occur**, then check the
consequence.

Forcing the die through a test-only parameter would have been easier and would
have tested a path the game never takes.

### Three fixture corrections worth recording

- `dragPenaltyInfo(state, grapplerId)` takes a plain id, not an options object.
- The free-hand rule reads `freeHands`, not `handsTotal` - the latter is
  capacity, not availability.
- `attackPreview().band` is `{ band, label }`, not `{ id }`.

Each looked like a product bug for a moment. Checking the real signature before
changing the product is the difference between fixing a defect and inventing one.


---

## Spell casting and area (`spell-area-complete.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The Spells tab reverts to the slot grid | 2 |
| Quick cast reverts to the legacy path | 2 |
| Search stops filtering | 2 |
| The area plan loses its cast level | 1 |
| Slot correction becomes the primary UI | 1 |
| The spell list stops grouping by level | 1 |

### Three fixtures that assumed content the library does not have

- **The 46-spell library contains no ritual spell at all.** Fifty tests failed
  on `S('Detect Magic')`. Ritual behaviour is now tested against an explicit
  synthetic fixture, which is honest about what is being exercised.
- **Mage Armor is not self-targeted** - it targets a willing creature at touch
  range, so its kind is `single`. The self-spell test now finds one by asking
  the model rather than by guessing a name.
- **Caster-origin shapes are placed by definition.** A cone, line or emanation
  starts at the caster, so "confirming is refused until placed" is false for
  them. The test now branches on `originAtCaster` instead of asserting one rule
  for six shapes.

Each of these looked like a product failure for a moment. The pattern is the
same every time: **a test that encodes an assumption about the data will fail
loudly and misleadingly when the data differs**, and checking the data first is
much faster than debugging the code.


---

## Movement and drag (`movement-complete.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The optimistic position stops reversing | 2 |
| The workflow stops storing the destination | 2 |
| A mode change becomes an intent | 2 |
| The drag reverts to two optimistic mutations | 1 |
| The drag submits the cursor, not the accepted point | 1 |
| The panel derives its own destination | 1 |

### Two search mistakes worth recording

`SRC.indexOf('const tokenMove = ...')` found the **DM's** handler, not the
player's - the two interfaces both define one, and the DM's comes first. Four
tests failed claiming the drag still bypassed the lifecycle, when the code they
were reading was never changed. `lastIndexOf` fixes it, with a comment saying
why.

And a hand-rolled intent was **silently dropped** by the tracker: it validates
the shape, and a missing `targets` field means `INTENT_SUBMIT` returns the
tracker unchanged. The fixture builds through `makePlayerIntent` now.

Both failures pointed at the product and both were in the test. The tell is the
same in each case: a *newly written* assertion failing against code you just
changed usually means the test is looking in the wrong place.


---

## Dock panels and unread (`dock-panels.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Foes reverts to the nested sidebar | 7 |
| `UI_CHAT_READ` stops being dispatched | 1 |
| Unread counts your own messages | 1 |
| Unread counts messages you cannot see | 1 |
| Chat marks read even when hidden | 1 |
| Foes collapse to one row per creature type | 1 |
| Exact hit points leak to the player | 1 |

### The harness was not running effects

`renderTree` called `TestRenderer.create` **without `act`**, so `useEffect`
never fired in any render test. A component whose entire job happens in an
effect - marking chat read, registering a listener - appeared to do nothing, and
the test asserting it did failed against correct code.

Wrapping the render in `act` fixed it, and **every existing render test still
passes** with effects now firing, which is the reassuring part: nothing had
quietly come to depend on effects being skipped.

This is a harness defect that had been present since v9.16 and would have
silently weakened every effect-driven assertion written since.


---

## Token placement (`token-placement.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Ownership stops being checked | 3 |
| Collision stops being checked | 3 |
| The footprint ignores creature size | 3 |
| The table's permission is ignored | 2 |
| The Place button can never render | 1 |
| The touch target shrinks below 44px | 1 |
| The map stops taking placement taps | 1 |

### The same source-assertion mistake, twice

"The Party card has a Place button" asserted the **markup** exists. Replacing the
render guard with `false` leaves the markup untouched, so the control reported
zero - exactly the failure recorded under prompt 7's `checkWorkflowPayload`
test.

The fix is the same: assert the **guard** as well as the thing it guards. Having
made this error twice now, the rule is worth stating plainly: *when a source
assertion checks that something exists, it must also check that it can run.*

### A reducer shape assumed rather than read

`TOKEN_PLACE` takes `action.token` - a whole token object - not the loose
`entityId, mapId, x, y` I passed it. Four tests failed. Reading the case before
writing the dispatch would have taken ten seconds.


---

## Rosters (`roster-panels.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Identical foes collapse to one row | 6 |
| The listbox loses its roles | 4 |
| Hidden tokens are listed | 2 |
| The condition limit is removed | 2 |
| Exact hit points leak into the foe row | 2 |
| Token scoping crosses maps | 1 |
| Condition visibility is ignored | 1 |

### The leak tests are the ones that matter

Three of these controls simulate a **privacy failure** rather than a broken
feature: listing a hidden creature, showing exact hit points, ignoring
`conditionCanSee`. Each is caught.

The omission rule is worth stating: a hidden token is **left out entirely**, not
rendered with its position blanked. A row that says "something is here but you
cannot see where" has already told the player the thing exists, which is exactly
what hiding it was for.


---

## Player initiative (`player-initiative.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Hidden combatants are listed | 7 |
| Other players' rolls are exposed | 2 |
| Token scoping crosses maps | 2 |
| The live region is removed | 2 |
| The turn sound stops being opt-in | 2 |
| A hidden combatant's turn is named | 2 |
| End Turn shows on everyone's turn | 1 |

### Testing an absence three ways

The hidden-combatant rule is checked at three levels, because each catches a
different mistake: the **model** omits the entry, the **rendered text** never
contains the name, and the **list length** is shorter than the real order.

The third is the one that would catch a future "show hidden entries greyed out"
change - which looks like a feature and is actually a leak, since a greyed row
still tells the player how many creatures are in the fight.

### A structural fix rather than a guarded reuse

Reusing the DM tracker read-only meant safety depended on a `mode === 'dm'`
check at every editable field. The test *"the player component renders NO
editable field"* passes trivially now, because there is nothing to guard - which
is the point. **Removing the capability beats guarding it.**


---

## Sheet sections (`sheet-sections.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Derived values stop showing their source | 3 |
| The duplicate weapon section returns to Spells | 2 |
| PCs see the monster statblock again | 2 |
| The tab aliases stop resolving | 1 |
| Build items move back into Inventory | 1 |
| The ability modifier becomes editable | 1 |

### A comment that matched its own test

*"The Spells section renders no weapon list"* searched the block for
`WeaponAttackSection` - and found it in the **comment explaining that it had
been removed**. The assertion now matches `<WeaponAttackSection`, the JSX
element.

A source assertion searching for a bare identifier will match prose about that
identifier. Anchoring on syntax (`<Component`, `case 'x':`) rather than a word
avoids it.

### Counting call sites is the right shape for a de-duplication

*"The weapon section appears once across the whole sheet"* counts occurrences in
the file rather than checking a particular tab. That catches a duplicate
reappearing **anywhere**, including in a section that does not exist yet.


---

## Beta regressions (`beta-regressions.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Magic Missile forbids repeat darts | 4 |
| The cast commit reverts to an id-only lookup | 3 |
| The placement summary drops the location | 2 |
| The initiative panel uses an unstyled class | 2 |
| `sheetMode` stops travelling with the patch | 1 |
| `build_change` dropped from the allowlist | 1 |
| The reposition control removed | 1 |
| The expiry no longer releases the workflow | 1 |

### Two of my own bugs, one root cause each

**A fix applied to one copy of a duplicated path.** `prepareSpellCast` and
`commitSpellCast` both looked spells up by id. v9.45 fixed the first. The second
kept failing silently for eighteen versions, because its failure mode was a
*guarded block quietly not running* rather than an error. There is now a test
for **both**.

**A class name invented rather than looked up.** `modal-scrim` and `modal` do
not exist in this stylesheet. The test that would have caught it - *"every class the panel uses exists in the stylesheet"* - is now written, and it
generalises: a component naming a class the CSS does not define renders
invisibly and passes every behavioural test.

### An invalid control, recorded

The first attempt at the initiative control injected malformed JSX, so the
**build failed and the tests never ran** - printing no failure count at all. A
control that does not compile proves nothing; it was redone as a valid edit
(swapping to an unstyled class name) before being counted.


---

## Sheet modes (`sheet-modes.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Approval fields are applied directly | 4 |
| Edits bypass the draft | 2 |
| The sheet opens in edit mode | 1 |
| A keystroke becomes its own staged change | 1 |
| Conflicts stop being detected | 1 |
| Submit allowed during a conflict | 1 |
| The mode switch is removed | 1 |

### The test that pins the whole design

*"The UI partition agrees with the HOST filter"* runs the same patch through
`partitionDraft` and `filterPlayerPatch` and asserts they name the same writable
fields. That is the property the modes exist to guarantee: **a control the sheet
offers must be one the host will accept**, and a test comparing the two
implementations catches a drift that testing either alone would miss.

### A hidden flag is worse than a missing feature

v9.57 needed build fields writable to fix a beta bug, and I added
`sheetEditMode = true` rather than the switch. It fixed the symptom and left the
sheet permanently in edit mode with no indication - the state model advertised
two modes and the UI had one. A test now asserts that constant is gone by name.


---

## Live resources (`live-resources.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Clicking a slot box writes the pool | 4 |
| The HP silent fallback returns | 3 |
| Money reinserted from the raw patch | 2 |
| Temp HP through a generic patch | 2 |
| An op the host does not implement | 2 |
| A hit die spends pool and HP together | 1 |
| A long rest refills without asking | 1 |

### The guard found more than it was written for

The source guard was written for the ten fields the prompt lists. It found two
call sites I had not been looking at: **max HP**, which wrote the whole `hp`
object, and the **hit-die spend**, which patched the pool and the hit points
together - the host refused the HP half and applied the pool, so the die was
spent and no healing arrived.

An enumerating guard is worth more than the specific bugs that motivated it.

### Cross-checking names against the implementation

*"Every op named by the sheet EXISTS on the host"* compares every `op: 'player_…'`
in the file against the host's dispatch table. It caught **three invented
names**, one of which (`player_use_slot`) had been dead since v9.49.

This is the fourth time this session a defect has been *a name that was never
looked up*. The pattern is now covered by a test rather than by my remembering.

### A comment that matched its own assertion, again

The test forbidding `raw.money` matched the **comment explaining the fix**. The
source assertions now strip comment lines first. Same trap as prompt 19, and it
will keep recurring while tests search source text - stripping comments is the
general answer.


---

## Send failures (`send-failures.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| `sendIntent` discards the send result | 2 |
| An unsent intent is marked pending | 1 |
| `playerActionSender` stops reporting failures | 1 |
| The placement preview is removed | 1 |
| Build tabs no longer imply edit mode | 1 |
| The spell panel sends a doomed patch | 1 |

### The test that had to drive the real path

*"A dead connection produces a visible error"* first drove the HUD's End Turn - which does not call `sendIntent` - and passed vacuously against broken code. It
now opens the initiative panel and uses **its** End Turn, which does.

A test that exercises a control near the one you mean is not a test of the path
you mean. The `if (endTurn)` guard I originally wrote around it would have
hidden that permanently.

### The generalisable finding

Six unrelated features all "did nothing". Each had a plausible individual cause,
and v9.57 fixed six plausible individual causes. The real fault was the single
transport they shared, returning `false` into a void.

**When several unrelated features fail the same way, test the thing they share
first.**


---

## Character creation (`character-creation.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The level field reverts to a bare number input | 12 |
| Typing clamps on every keystroke | 1 |
| Host values printed rather than revealed | 1 |
| The rendered dice stop matching the total | 1 |
| Assignment appears before anything is revealed | 1 |
| The tap targets shrink | 1 |
| The reveal's total guard removed | **0 - genuinely redundant** |

### Testing the helper was not enough

*"`diceForTotal` reconstructs every total"* passed while the component could
still have rolled its own dice and reported the right number - showing four
faces that do not make the total. A second test now reads the faces **off the
rendered component**. Only that one catches the regression.

### Two harness gaps this exposed

**No `act`.** Firing a click and immediately re-querying read the *pre-click*
render, so four stepper tests failed against correct code. `act` is now exported
from the harness and every interaction goes through it.

**Storage persists across tests.** The builder saves its draft, and the
sandbox's `localStorage` stub lives for the whole process - so a level set to 20
in one test was still there in the next. Each test resets it now. A test that
depends on the order it runs in is not a test.


---

## The build marker (`build-version.test.js`)

### What this round actually found

Two reported issues were already fixed. The tests here **re-verify both** - so
the record shows what was checked rather than what was assumed - and add the
missing piece: a version the interface displays.

### Verify before fixing

The instinct on a bug report is to change code. Both reports described real
past behaviour, and both were already addressed; changing that code again would
have risked breaking a working fix to chase a stale symptom.

Rendering the component and looking cost two minutes. It is the cheapest step
available and the one most easily skipped under pressure to respond.

### A test that fails if you forget to bump

`APP_VERSION` is compared against the highest `v9.x` documented in CONTRACT.md.
Shipping a documented change without bumping the marker turns the suite red,
which is the only way a version stays honest.


---

## The move snap-back (`move-snapback.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The preview drops on acceptance (the original bug) | 5 |
| Reconciliation never clears the ghost | 2 |
| A rejection holds the preview | 1 |
| The interface stops reconciling on state change | 1 |
| Reconciliation ignores whether the state agrees | 1 |

### A test that encoded the bug

`intent-lifecycle.test.js` asserted the preview was *"dropped the moment any
result arrives"* - the exact behaviour causing the snap. It passed throughout,
because it described what the code did rather than what a player should see.

It is now two tests: a refusal drops at once, an acceptance holds. **A test can
be green and wrong**, and one written from the implementation will be.

### Verify the accusation before fixing it

"Walking doesn't work" pointed at movement. Movement was correct: adjudication
accepted it, the host applied it, the token moved. Checking that first meant not
rewriting a working transaction to chase a rendering-order fault three layers
away.


---

## Optimistic rendering (`optimistic-render.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The map ignores the optimistic position (the original bug) | 2 |
| The range readout ignores pending movement | 2 |
| The tracker is not passed to the map | 1 |
| An unsent workflow is marked pending anyway | 1 |
| The memo stops depending on the tracker | 1 |

### Three rounds on the same symptom

v9.51 built the optimistic position. v9.63 fixed *when* it was dropped. Neither
worked, because **nothing had ever drawn it**. Every test I wrote across those
versions exercised the selector directly and passed.

The missing check was one command: `grep -c optimisticTokenPos`. It now has a
test - *"every optimistic selector is consumed somewhere"* - that counts call
sites and fails when a function has only its definition.

### Why unit-testing a selector is not enough

A pure function with good tests can still be dead code. When a fix is "the value
is now computed correctly", the next question must be **who reads it**, and the
answer has to be checked rather than assumed. This is the same failure as the
invented op names in v9.59: something was written, tested in isolation, and
never traced to the place it had to take effect.


---

## The intent pipeline (`sync-pipeline.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The destructuring omits both callbacks (the original shape) | 16 |
| `onPlayerIntent` discarded (the root cause) | 15 |
| `onIntentResult` discarded | 8 |
| A non-function callback stored unguarded | 2 |
| The replay waits for `'connected'` again | 1 |
| `sendIntent`'s failure faked by the caller | 1 |

### Testing across the seam, not up to it

Every existing test drove `adjudicateIntent` and the reducers directly, and all
of them passed while the product was completely broken for players. The bug was
in the **wiring between** the two halves, which nothing crossed.

This file joins two `SyncManager` instances through a stand-in for the peer link
and runs the whole path. It is the test that could have caught this at any point
in the last thirty versions.

### A control that reported zero

*"The caller does not mark an unsent intent pending"* checked that `if (!sent)`
appears before `INTENT_SUBMIT` - so replacing `const sent = sync.sendIntent(…)`
with `const sent = true` left the guard intact and the test green. The assertion
now also requires `sent` to be the **real return value**.

A guard is only as good as the value it guards on, and asserting the guard
without asserting its input is the same class of gap recorded under prompts 7
and 15.


---

## CastFlow targeting (`castflow-targeting.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The payload sends the stale context | 5 |
| Validation reads the stale local context | 4 |
| Review shows Cast again (the dead end) | 3 |
| **Target validation force-disabled** | 2 |
| The target list reads its own context | 1 |
| The picker stops seeding targeting | 1 |
| A level change no longer clears stale targets | 1 |

The fourth row is the important one: it proves the fix did not simply make the
button clickable. Removing target validation entirely **fails**, as it should.

### Testing past the button

The brief warned against stopping once Cast is enabled. The last two tests take
the payload the component actually emitted, feed it to `adjudicateIntent`, apply
the result, and assert the slot and action were spent and the host saw the same
targets shown on screen. A green button that submits the wrong targets would
pass everything above and fail there.

### A helper that asserted where it should have looked

`f.click('Choose a slot')` throws when the control is absent - and the flow
opens on `pickSlot` already, so that control never exists. Writing
`f.click(...) || null` does not soften an assertion inside the helper.


---

## Combat resolution (`combat-resolution.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| No cinematic is created | 9 |
| Unarmed reverts to the weapon-list lookup | 6 |
| Spell targets discarded again | 5 |
| The reducer re-rolls (the double roll) | 3 |
| Unarmed becomes improvised (loses proficiency) | 2 |
| A forged client plan is trusted | 1 |
| Only the first target resolves | 1 |

### The test that let all three through

The previous flow test called an attack "really resolved" because
`economy.attacksMade === 1`. That is true whether or not the attack ever reaches
the target - a test at the end of this file asserts exactly that, by dispatching
`WEAPON_ATTACK` with the cinematic suppressed and showing the old assertion
still passes.

**A resource being spent is not evidence that anything happened.**

### An accepted intent is not a guarantee

The healing test first failed because Cure Wounds is not on the Wizard list - adjudication ACCEPTED the cast and the reducer refused it. Worth recording: the
two validate different things, and a test that only checks the intent result can
miss a refusal one layer down. The test now asserts `lastCastResult.ok` as well.


---

## Queue draining and dice ownership (v9.68 additions)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The queue is never drained (the v9.67 gap) | 2 |
| Clearing the wrong id advances the queue | 1 |
| The reveal re-rolls the die | 1 |
| Anyone may reveal anyone's roll | 1 |
| The caster may roll the target's save | 1 |
| A hand-entered save roll is unclamped | 1 |

### Finishing a reported limitation

v9.67 shipped with "the attack queue is created but not drained" listed as a
known gap. That is the right thing to report and the wrong thing to leave: a
queue nothing reads is indistinguishable from no queue, and the feature it
supports - multi-target spells - was still broken for every target after the
first.

Reported limitations are a record of work outstanding, not a substitute for it.

### Verifying an ownership claim instead of asserting it loosely

The v9.67 save test accepted any of `save` / `saveAbility` / `effect` on the
cinematic - a shape I had not checked, written so it would pass whichever was
true. It now asserts `effect.save.dc` specifically, because that is the field
`attack_save_roll` actually reads and bails without.

An assertion with alternatives is usually a sign the shape was guessed.


---

## Float panel anchoring (`float-panel-anchor.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The anchor is removed (the original bug) | 4 |
| Only a vertical edge is given | 4 |
| The narrow-screen rule is removed | 2 |
| Another panel loses its anchor | 1 |
| The dialog role is dropped | 1 |

### Mounted is not visible

The v9.57 test asserted `PlayerInitiative` mounts, and it did - every time,
while the panel was invisible. Rendering proves a component exists in the tree;
it says nothing about whether a human can see it.

The new tests assert the rendered element carries a `top` **and** a
`left`/`right`, which is the property that makes an absolutely positioned child
of an `overflow: hidden` container visible at all.

### A control that silently never ran

NC3 asserted `count == 1` for a string that occurs three times, so the script
aborted before editing and reported `# fail 0` - reading exactly like a control
that failed to bite. Re-run with `replace(..., 1)`, it turns one test red.

**A control that errors before it applies is not a passing control.** Worth
checking the injection actually landed before believing its result - the same
lesson as the malformed-JSX control in v9.57.


---

## Movement marker visibility (`move-marker-visibility.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The old PC/Familiar-only guard returns | 10 |
| **Monster speeds leak to players** | 4 |
| The ring uses its own calculation, not `moveBudget` | 4 |
| A blanket DM pass (rings an Object) | 2 |
| Another creature's spent movement shrinks this ring | 1 |

The second row is the one that matters: widening visibility for the DM must not
widen it for players, and a control that removes the viewer check is caught.

### Asserting equality with the thing it must match

*"The radius equals `moveBudget().remainingFt` exactly"* compares the drawn ring
against the function the drag clamp uses, at four spend levels. A ring that
merely "shrinks" could still disagree with the restriction; a ring that equals
the budget cannot.

### A class name I had, and a property I guessed

The marker class was right (`move-range-rem`) but I read `props.r`, assuming an
SVG circle. It is a positioned `div` sized by `style.width`, so six tests failed
against correct code.

Getting the selector right is not the same as getting the shape right - the same
habit that has cost time repeatedly this session.


---

## Spell draft staging (`spell-draft-staging.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The projection ignores staged changes | 13 |
| SpellManager reads the live entity (the original bug) | 2 |
| Edit-mode projection leaks into play mode | 1 |
| The rebase reverts to the pre-submit entity | 1 |
| **Conflict detection disabled outright** | 1 |
| Permissions go back to `state: null` | 1 |

The fifth row matters: the brief warned against fixing the false conflict by
switching detection off. Doing so fails.

### A fixture that failed silently

`S(name)` spread `STANDARD_SPELLS.find(...)` without checking it. `Shield` is
not in the 46-spell library, so it produced a **nameless object** - and the
resulting failure read exactly like lost accumulation, pointing at the code I
had just fixed. `S` now asserts.

A helper that returns something plausible for bad input turns a fixture mistake
into a false bug report.

### Escaping through a template literal into a RegExp

`new RegExp(\`<${c} entity=\\{workingEntity\\}\`)` failed against source that
matched. A plain `SRC.includes(...)` is both correct and readable; building a
pattern by string interpolation is worth avoiding when a substring will do.


---

## Area spell lifecycle (`area-spell-lifecycle.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| `AREA_RESOLVE_SET` is not dispatched | 9 |
| The area cast reverts to generic `targetIds` | 3 |
| The level field reverts to `slotLevel` | 2 |
| The level never reaches the resolver | 1 |
| The resolver stops scaling the spell | 1 |
| The resolver matches on `id` only | 1 |
| The client's placement is trusted for the centre | 1 |

### A conditional assertion hiding a real defect

The centre test read `if (chk.preview?.center) { assert... }`. There is no
`preview.center` - the field is `origin` - so the guard was always false and the
assertion **never ran**, while the code it was meant to check was falling back
to the client's own placement.

The conditional made a wrong implementation and a right one indistinguishable.
This is the third time a conditional assertion has been recorded here as
worthless; the rule is worth repeating: **an assertion inside an `if` is a test
that might not exist.**

### When a control legitimately cannot bite

Swapping the host's origin for the client's changes nothing observable, because
for a *legal* placement the two are equal - an illegal one is rejected outright
rather than clamped, so no fixture makes them differ. The value assertion is
therefore a true no-op, and the guarantee is pinned by asserting the **source**
instead. Recorded rather than papered over.


---

## Placement preview (`placement-preview.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The map image is not rendered (the original bug) | 7 |
| An unknown `mapId` blanks the preview | 4 |
| Tokens use their own transform | 2 |
| The host stops validating `mapId` | 2 |
| The artwork uses a different transform from the overlay | 1 |
| A failed image load collapses the preview | 1 |
| The crosshair loses its dark casing | 1 |

### Restating the transform independently

`expectPx()` recomputes the world-to-preview mapping from first principles and
compares it against what the component rendered. Asserting a token is "somewhere
sensible" would pass with a subtly wrong scale; asserting it equals an
independently derived number would not.

### `-0 !== 0`

The crop offset for a focus at the span centre is `-0`, and `assert.equal` is
strict. The fix was to normalise, and to add a second case with a **non-zero**
offset - a test that only ever compares against zero cannot tell a translate
from a missing one.


---

## HUD theming (`hud-theming.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The HUD returns to `var(--panel)` (the original bug) | 8 |
| The mobile drawer reverts to the dark fallback | 4 |
| A token is read but never defined | 3 |
| HP states share one colour | 2 |
| A white wash returns to the pips | 2 |
| A hard-coded hex returns to the HUD | 1 |

### An enumerating guard beats a checklist

The brief named `--panel`, `--panel-2` and `--line`. The test instead extracts
**every** `var(--x)` in the stylesheet and checks each is assigned somewhere - which found `--ink-soft`, `--danger`, `--mono` and `--mobile-nav-h` as well. The
last had no fallback at all, so its rules computed to nothing.

Five tokens are set on elements from JavaScript at runtime and are exempted by
name - with a second test asserting each really is set, so an exemption cannot
quietly become a hole.

### Two false hits from a hand-written pattern

`/var\(--line[,)]/` matched `line-height` inside a `var()` on the same line, and
a theme-sync assertion named a local variable (`effectiveTheme`) that is
actually called `eff`. Both failed against correct code. The `--line` check now
reuses the tokeniser the general guard already builds rather than a bespoke
regex - deriving from one parser beats maintaining a second.

### And one control that reported zero

NC3's replacement string occurred three times, so `assert count == 1` aborted
before editing and printed `# fail 0`. Re-run without the assert it turns two
tests red. Third occurrence of this pattern; the lesson stands: **verify the
injection landed before believing the number.**


---

## Preset modernization (`preset-modernization.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Structured speeds stripped (the original state) | 11 |
| An alternate speed lost | 5 |
| Sizes stripped | 4 |
| Weapon ids become random | 2 |
| Legacy `speed` drifts from `speeds.walk` | 1 |
| Structured weapons removed | 1 |

### Measuring before designing

The first step was counting: 152 presets, 0 with `speeds`, 91 with a parseable
`Speed:` line, 73 with attack text, 74 mentioning a size. That is what made a
pipeline obviously right and hand-editing obviously wrong - and it also revealed
that **no built-in preset uses a manufactured weapon**. They are all beaks,
talons and bites, so the shared-weapon-library link is a correct no-op rather
than a broken feature, and the report says 0 rather than hiding it.

### Cross-realm `deepEqual`, again

Two spawn-path tests failed on identical data because objects returned from the
sandbox are not reference-equal across realms. Comparing serialised values fixes
it. This is the second time in this suite; worth remembering that `deepEqual` is
the wrong tool at the sandbox boundary.


---

## Player rolls (`player-rolls.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Expertise treated as plain proficiency | 2 |
| The surface rolls its own dice | 2 |
| The modifier is not shown before rolling | 1 |
| Manual advantage ignores table permission | 1 |
| A GM-only roll is announced to everyone | 1 |
| DM-requested checks removed | 1 |
| The breakdown loses its source attribution | 1 |

### Testing a rule the engine does not have

My first advantage tests asserted that Restrained disadvantages a DEX save. It
does not - not here: `entitySaveAdvMode` reads `tempEffects` only, and
`conditionProfile('Restrained').saves.disadvantage` is an empty per-source map.

Three tests failed, and the temptation was to "fix" the model to satisfy them.
Checking the engine first showed the tests were describing 5e rather than this
codebase. They now assert the mechanism that exists, with a comment recording
why - a test that encodes a rule the product does not implement is worse than no
test, because it looks like coverage.

### Asserting the sum, not the number

*"The parts sum to the modifier"* runs over all 32 options. A breakdown that
merely looks plausible would pass an eyeball check; one that must add up to the
figure the sheet already computes cannot silently drift from it.


---

## HUD sheet state (`hud-sheet-state.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The unsaved indicator is removed | 10 |
| The HUD computes its own initiative | 4 |
| The status is never reported upward | 1 |
| The count is not cleared on unmount | 1 |
| A conflict looks like an ordinary change | 1 |
| Only one HUD site gets the editing state | 1 |

### The test that describes the actual harm

*"It persists after the sheet is CLOSED"* is the one that matters. Every other
assertion would pass with an indicator that only appears while the modal is
open - which would be useless, because the moment the modal closes is exactly
when the player loses sight of the work.

### Choosing the smaller change

Lifting the whole draft into `PlayerInterface` would have made the state
survive closing outright, but it touches 26 references and moves ownership of
something the modal manages well. Lifting only the *status* gives the HUD what
it needs; a test asserts the draft did **not** move, so the smaller decision is
recorded rather than reversed by accident later.


---

## Helpless auto-crit (`helpless-autocrit.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| Petrified loses its crit clause (the bug) | 4 |
| The auto-crit stops setting `nat20` (dice never double) | 4 |
| Prone treated as helpless | 3 |
| The 5 ft limit dropped | 1 |
| `withCrit` stops doubling | 1 |

The third row is the one worth having: over-applying a rule is as wrong as
missing it, and "prone is basically helpless" would double a great deal of
damage the rules do not.

### An audit finding that was mostly wrong

My earlier audit reported this mechanic as absent. It was not - the test I used
to check it **excluded `nat20`**, which is precisely the flag the auto-crit
sets, so the rule was invisible to the probe that was looking for it.

Only one third of the finding survived contact with the code: Petrified. I began
implementing a general `autoCritAgainst` helper before discovering the existing
`tp.crit` machinery, and reverted it rather than leaving a second implementation
of a rule the codebase already had.

**Check whether a thing exists before building it, and check that your probe can
see it if it does.**


---

## Iconic spells (`iconic-spells.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| `optIn` dropped at construction | 7 |
| The opt-in filter removed | 5 |
| Misty Step loses its teleport clause | 3 |
| Shield loses its reaction trigger | 2 |
| Guidance stops being opt-in | 1 |
| The accepted die never reaches the total | 1 |

### Two existing guards caught the new data

`validate-spells.js` rejected Haste for declaring a material component without a
`materialDesc`, and `cast-level-propagation.test.js` rejected all five leveled
newcomers for not declaring their scaling. Neither was something I had thought
about; both were caught before the data shipped.

Shield and Misty Step now say `scaling: { none: true }` **explicitly** rather
than leaving it blank - the guard requires a statement either way, which is the
right shape: "no benefit at higher levels" is a fact about the spell, not an
omission.

### Double-counting a total the resolver had already computed

`performRoll` recomputed `total` from `nat + modifier`, which silently dropped
the Guidance die (rolled inside `resolveD20`) and double-counted the flat bonus.
Using the resolver's own `total` fixed it.

The habit this reinforces: when a service returns a computed figure, use it
rather than reconstructing it - the reconstruction is a second implementation
that will drift.

### A control that needed a second attempt

NC6 used a regex assuming a trailing comma the generated JSON does not have, so
it reported `# fail 0` while changing nothing. Removed by line instead, it turns
three tests red. Fourth occurrence this session of an injection that silently
did not apply.


---

## Land's Stride (`lands-stride.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The trait applies to everyone | 12 |
| `movementTraits` ignores the progression grant | 3 |
| Druid's grant removed (the bug) | 2 |
| Ranger's grant removed | 1 |

### Assert the ratio, not the number

`Barbarian still pays double` failed at first because I hardcoded 15 ft. A
level 10 Barbarian has **Fast Movement**: 40 ft, so half is 20. The assertion
now compares `throughDifficult(e)` against `normal(e) / 2`, which tests the rule
rather than the speed - and would have passed for every class from the start.

Hardcoding a derived number turns an unrelated correct feature into a test
failure.

### Two controls that reported zero

NC1 and NC4 asserted an occurrence count that was wrong (the string appears
twice, not once), so the scripts aborted **before editing** and printed
`# fail 0`. Re-applied by line index they turn 2 and 1 tests red.

Fourth occurrence of this pattern in the session. The habit that catches it is
simple: a control reporting zero gets re-run before it is believed.


---

## Class features (`class-features.test.js`)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The evasion grant stops being read | 3 |
| Evasion ignores the save ability | 1 |
| The Martial Arts die stops scaling | 1 |
| The monk always punches with Dexterity | 1 |
| Brutal Critical stops replacing its earlier tier | 1 |

### The pattern this keeps finding

Three versions running, the same defect: a `grants:` clause in the progression
table that no consumer reads. Land's Stride (v9.80), then `evasion` and
`martialArts` here. A declared grant looks implemented on the sheet and does
nothing in play.

Worth a standing check: **every key in `grants` should have a reader**, the way
`featureEffectCoverage` already demands one for every resource. That guard is
what caught the new `indomitable` resource immediately, naming it precisely.

### Asserting the rule, not the roll

*"The monk uses Strength when THAT is better"* exists because "use Dexterity
instead of Strength" is an option, not a mandate - a test that only ever checks
a high-Dex monk would pass against `ability: 'dex'` hardcoded.


---

## Range buffer consumption (`range-buffer.test.js`, extended v9.82)

### Negative control

| Injected regression | Tests red |
| --- | --- |
| The buffer is removed entirely | 9 |
| The attack reverts to raw centre-to-centre (the bug) | 5 |
| The buffer becomes a free 5 ft | 5 |
| The distance can go negative | 1 |
| An explicit `distFt` is overwritten | 1 |

The third row matters as much as the second: a buffer that is too generous is a
different bug, not a safer one. Forgiveness of 3 ft makes a diagonal reachable;
5 ft would make a 5 ft weapon reach two squares.

### The recurring shape

Four times this session: `optimisticTokenPos` (v9.64), `grantsBonus` (v9.79),
`evasion` and `martialArts` (v9.81), and now `tokenEdgeDistanceFt`. Each was
written, unit-tested, documented - and never called.

The unit tests were all correct and all green. What none of them asked was
**"does anything use this?"**. The extended file now compares the attack's
measured distance against the helper directly, so the two cannot diverge again.
