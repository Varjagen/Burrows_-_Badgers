#!/usr/bin/env node
'use strict';
// Regenerates TRIAGE-DEAD-ACTIONS.md: every reducer `case` whose action name is
// never dispatched. 67 of 254 when this was written - 26%.
//
// The point is not the list. It is that 45 of them are referenced from tests,
// so the suite was certifying dead code as working. That is the mechanism by
// which 5,743 green tests coexisted with ITEM_ACTIVATE being dead for four
// versions. (CONTRACT 11fs)
const fs = require('fs');
const path = require('path');

// v26.89: DEAD_ACTIONS_ROOT points the tool at a fixture project. The rules
// it applies (comment-stripped counts, shared fall-through labels) were
// tested against the live table, and the live table emptied out: one dead
// action left, no shared label, no comment mention. A rule with no specimen
// left still needs a test, so the test now builds its own. (CONTRACT 11mf)
const ROOT = process.env.DEAD_ACTIONS_ROOT || path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

function codeOnly(src) {
  let inBlock = false;
  return src.split('\n').filter((l) => {
    const t = l.trim();
    if (inBlock) { if (t.includes('*/')) inBlock = false; return false; }
    if (t.startsWith('//')) return false;
    if (t.startsWith('{/*') || t.startsWith('/*')) {
      if (!t.includes('*/')) inBlock = true;
      return false;
    }
    return true;
  }).join('\n');
}

const code = codeOnly(APP);
const cases = [...new Set([...code.matchAll(/case '([A-Z][A-Z_0-9]+)':/g)].map(m => m[1]))];
// v19.2: a dispatch is not always `type: 'X'` - it can be
// `type: on ? 'ITEM_ATTUNE' : 'ITEM_UNATTUNE'`. But matching every quoted name
// is too loose the other way: `action.type === 'ITEM_UNATTUNE'` is the reducer
// READING its own label, not a dispatch, and counting it calls a dead action
// live. So: names quoted within a `type:` VALUE, which `=== 'X'` is not.
// (CONTRACT 11ge)
const dispatched = new Set();
for (const m of code.matchAll(/\btype:\s*([^,;\n}]{0,120})/g)) {
  for (const q of m[1].matchAll(/'([A-Z][A-Z_0-9]{3,})'/g)) dispatched.add(q[1]);
}

// fall-through blocks: `case 'A': case 'B': { ... }` is one block with two
// names, so a label whose sibling is dispatched is SHARED, not dead.
const blocks = [];
{
  const lines = code.split('\n');
  let run = [];
  for (const line of lines) {
    const m = line.match(/^\s*case '([A-Z][A-Z_0-9]+)':\s*(\{)?\s*$/);
    if (m) {
      run.push(m[1]);
      if (m[2]) { blocks.push(run); run = []; }
    } else if (run.length) {
      blocks.push(run); run = [];
    }
  }
  if (run.length) blocks.push(run);
}
const blockOf = new Map();
for (const b of blocks) for (const name of b) blockOf.set(name, b);
const sharedWithLive = (a) => (blockOf.get(a) || [])
  .some(other => other !== a && dispatched.has(other));

const dead = cases.filter(c => !dispatched.has(c)).sort();

const testFiles = {};
for (const f of fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.js'))) {
  testFiles[f] = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8');
}
// v18.5: evidence from CODE, not comments. This substring-matched the whole
// test file, so a comment SAYING an action is dead was recorded as a test
// certifying it alive - `CHAT_CLEAR`'s only appearance was a line reading
// "STAND_UP, LEVEL_UP, CHAT_CLEAR and 65 others have no dispatcher", and it
// credited all three. The bucket label is derived from this column, so the rows
// that looked most load-bearing were the least. (CONTRACT 11fx)
const testCode = {};
for (const [f, src] of Object.entries(testFiles)) testCode[f] = codeOnly(src);
// a test must DISPATCH it, not merely name it
const testsFor = (a) => Object.entries(testCode)
  .filter(([, s]) => new RegExp(`type:\\s*['"\`]${a}['"\`]`).test(s))
  .map(([f]) => f);

// A bucket is a DECISION someone made, so it is written here rather than
// guessed: superseded (delete it and its tests), unfinished (build the door),
// internal (dispatched by another case, keep).
const BUCKET = {
  // v26.89: ITEM_ATTUNE / ITEM_UNATTUNE dropped - the sheet's attune toggle
  // dispatches both through one ternary, so neither is unreachable.
  // v19.4: LEVEL_UP is LIVE - the Build tab dispatches it (CONTRACT 11gg).
  // v20.8: diffed clause by clause against prepareAction + commitAction, the
  // live path, and EQUIVALENT on all three clauses: it spends the action, it
  // implies "Attack" as the action taken, and it refuses when the action went
  // elsewhere. The first entry to come through the § 11fx method with nothing
  // missing. Tests pin the equivalence; migrating its two test files onto the
  // live path is what remains before deleting. (CONTRACT 11gu)
  // v24.4: ECONOMY_ATTACK's entry lived here and was DELETED with the case. An
  // entry for an action that no longer exists is a verdict nobody can check,
  // and nothing noticed it for a version - the same silent rot as the stale
  // integration-gate condition (§ 11ic) and the slack ratchet (§ 11id). The
  // check below now fails on one. (CONTRACT 11ih)
  //
  // v24.5/24.6: the roll-modifier family, triaged in § 11if. MODIFIER_CONSUME's
  // entry was written here and then DELETED with its case in the same pass -
  // and the new check below caught that I had left it behind, minutes after
  // adding the check. A deleted case needs no bucket; CONTRACT 11ih holds the
  // reasoning.
  // v25.1: the engine is complete - `correctionUndoable` even encodes what undo
  // CANNOT do - and the button exists, correctly gated on `isDM && onUndo`. It
  // can never render for TWO independent reasons: nothing supplies `onUndo`, and
  // `TurnCorrectionMenu` renders only inside StickyCombatHUD, which both call
  // sites construct with `isDM={false}`. The DM has no correction surface at
  // all, so the door is a new panel rather than a wiring change.
  CORRECTION_UNDO: ['unfinished-needs-dm-surface',
    'undo is DM-only by design and the DM has no correction menu to put it in'],
  // v21.0: the scheduled-effect subsystem is HALF reachable. Areas are created
  // (EFFECT_SCHEDULE) and tick (EFFECT_FIRE, 5 dispatchers), but nothing in the
  // UI reads `scheduledEffects` at all - all 31 references are in the engine -
  // so a GM cannot move a Moonbeam and a creature cannot escape a Web. The
  // engines are complete; the doors were never built. (CONTRACT 11gw)
  // v21.6: the nine per-spell cases. `SPELL_CAST` is the live generic path (6
  // dispatchers) and routes through prepareSpellCast / commitSpellCast, and
  // each of these spells is known to the engine elsewhere (Magic Missile 10
  // mentions, Sleep 19, Mage Armor 15, Aid 16, Vampiric Touch 3). So they are
  // PROBABLY superseded - but § 11fd and § 11ge were "probably superseded" too
  // and each was missing a clause. Each needs its own rule checked against the
  // generic path before deletion: auto-hit darts, Sleep's ascending-HP order,
  // Vampiric Touch's half-healing, Aid's max-HP bonus, Mage Armor's AC.
  // (CONTRACT 11hc)
  // v21.7: diffed. `customResolution` ('magic-missile', 'sleep', ... 12 keys) is
  // VALIDATED by the spell schema and read by nothing else - no router sends a
  // cast to a custom resolver. So the generic SPELL_CAST cannot express darts,
  // and `rollMagicMissile`'s only caller is this dead case. NOT superseded:
  // the dart rules are unreachable from the app. (CONTRACT 11hd)
  // v21.8: the § 11hd verdict was half right and is narrowed. SOLID:
  // `customResolution` is validated and read by nothing, and rollMagicMissile's
  // only caller is this case - so the DART rules are unreachable. NOT solid:
  // "the spell does nothing". Sleep casts and applies Unconscious + Prone
  // through the live path, and a plain Burning Hands dealt no damage in the
  // same fixture, so damage needs a step the fixture lacks. (CONTRACT 11he)
  // v22.0: DIFFED in full. The generic path auto-hits correctly and matches
  // Fire Bolt's cinematic shape, so nothing is broken. The one thing it cannot
  // express is dart ASSIGNMENT: darts scale into targets, so three darts at one
  // enemy queue one cinematic. Superseded except that clause, which is a real
  // rules gap and the reason not to delete yet. (CONTRACT 11hg)
  // v23.1: darts are dealt round-robin over the chosen targets, so all three
  // reach one enemy. An uneven split still needs a per-dart picker.
  // v26.89: deleted with rollMagicMissile; the live path accepts repeated
  // target ids, so an uneven split resolves there too. (CONTRACT 11mf)
  // v22.6: `spellModifierSpecs`'s only caller is this case.
  SPELL_APPLY_MODIFIERS: ['superseded-except', 'spellModifierSpecs has no live caller'],
  // v22.6: commitSpellCast spends materials on every live cast (§ 11hf).
  // v22.5: `delayedBlastGrow`'s only caller is this case.
  SPELL_DELAYED_BLAST_GROW: ['superseded-except', 'delayedBlastGrow has no live caller'],
  // v22.6: pairs with SPELL_DELAYED_BLAST_GROW, whose engine has no live
  // caller - so a bead that never grows cannot meaningfully detonate either.
  // v26.89: re-checked. GROW has a door (the Hazards panel), but that button
  // renders only for a scheduled effect carrying customResolution
  // 'delayed-blast-fireball', and no live cast schedules one: the spell
  // resolves at once like any area spell. So the bead is UNFINISHED end to
  // end, not superseded - building it means scheduling the bead on cast and
  // detonating on concentration end, touch, or expiry. (CONTRACT 11mf)
  SPELL_DELAYED_BLAST_DETONATE: ['unfinished', 'no live cast schedules a bead, so neither Grow nor Detonate can appear'],
  CHAT_CLEAR: ['unfinished', 'nothing in the UI offers to clear the log'],
  // v23.8: MOVE_TOKEN computes pending opportunity attacks inline via
  // `pendingOpportunityFor` (nine readers, called from the move handler), so
  // this case has no work left to do. (CONTRACT 11hy)
  // v24.0: the marker it needs is set again (§ 11ia), so the engine works -
  // damage wakes a sleeper and this would let an ally do it. No door offers it.
  WAKE_CREATURE: ['unfinished', 'works when called; nothing offers to shake a sleeper awake'],
  // v23.9: settled. The fixture was at fault (MOVEMENT_MODE needs `entityId`),
  // and the diff then found the live path missing the can-move guard - a
  // Paralyzed creature could stand. That clause is ported, so what remains is
  // only the chat log on a successful stand. (CONTRACT 11hz)
  // v26.89: deleted after the success log was ported to MOVEMENT_MODE 'stand'
  // and the clause diff found standUpCostFt reading the base speed. (CONTRACT 11mf)

  // v23.5: the UI reducer is LIVE - 22 of its 36 actions are dispatched. These
  // are individual operations inside it. (CONTRACT 11hv)
  //
  // The draft trio is a feature with a READER and no writer: `draftRequest` is
  // folded into `selectPendingRequests` (five callers), so a locally composed
  // request would appear in the player's list - but nothing composes one.
  UI_DRAFT_REQUEST: ['unfinished', 'composes a local draft; nothing offers to'],
  UI_SUBMIT_DRAFT: ['unfinished', 'submits the draft nothing composes'],
  UI_DISCARD_DRAFT: ['unfinished', 'discards the draft nothing composes'],
  // `lastFocusedElementId` is set by UI_OPEN_MODAL and by this, and READ
  // nowhere - § 11fk's Modal restores focus itself, so the field is vestigial.
  // v21.4: the intent tracker. Five of its eight actions are dispatched;
  // these three are not, and all three WORK when called - verified against the
  // tracker with `makePlayerIntent`. `canCancelIntent` exists and its only
  // caller is the dead case, so no surface offers to withdraw a request.
  // (CONTRACT 11ha)
  // v26.65: INTENT_CANCEL has its wire message (`intent_cancel`, which the
  // host honours through its ledger) and its door, the HUD's Withdraw;
  // INTENT_FORGET is deleted. Both buckets are gone. (CONTRACT 11lh)
  INTENT_CLEAR_SETTLED: ['unfinished', 'prunes settled intents; nothing calls it'],
  // v21.3: RESOLVED. `INIT_ADVANCE` resets the incoming creature's economy
  // inline (`entities[activeId].economy = baseEconomy()`), so turn start is
  // covered and this case is superseded. The § 11gy "possible bug" was a
  // FIXTURE error: initiative entries are keyed `entityId` and the probe used
  // `id`, so `entries[nextTurn]?.entityId` was undefined and the reset silently
  // did nothing. (CONTRACT 11gz)
  // v23.3: the scheduler now carries Moonbeam's movableByAction/moveRangeFt,
  // which it silently dropped - the action refused EVERY area, so this looked
  // like a missing control when it was a missing field. The control is still
  // missing. (CONTRACT 11ht)
  // v23.4: the Hazards panel offers four nudges on a movable area.
  EFFECT_MOVE_AREA: ['live', 'moved from the hazards panel'],
  EFFECT_ESCAPE: ['unfinished', 'a held creature escapes an area; same missing surface'],
  ENTITY_TEMP_HP_SET: ['internal', 'applied by rest and spell effects'],
  ENTITY_TEMP_HP_GRANT: ['internal', 'granted by spell effects'],
  ENTITY_RESURRECT: ['unfinished', 'no control exists yet'],
  ENTITY_REPAIR: ['unfinished', 'no control exists yet'],
  // v18.1: GRAPPLE_ATTEMPT and SHOVE_ATTEMPT were bucketed UNFINISHED here -
  // "engine, no door" - and that was wrong. The Actions drawer reaches both
  // through CONTEST_RESOLVE. They were SUPERSEDED, and have been deleted. The
  // lesson for this table: check for a sibling path before choosing a bucket.
};

// v24.4: a BUCKET entry for an action that no longer has a case. Fatal, because
// a verdict nobody can check is worse than no verdict: it reads as triaged work
// and cannot be re-examined. ECONOMY_ATTACK sat here for a version after its
// case was deleted. (CONTRACT 11ih)
const caseSet = new Set(cases);
const staleBuckets = Object.keys(BUCKET).filter(a => !caseSet.has(a));

const rows = dead.map((a) => {
  // comment mentions inflated this too: ECONOMY_ATTACK read 2 because a comment
  // notes it is a case nothing dispatches, so a reader treating 1 as "just the
  // case label" skipped rows that are equally dead
  const inApp = (code.match(new RegExp(`\\b${a}\\b`, 'g')) || []).length;
  const tests = testsFor(a);
  let [bucket, why] = BUCKET[a] || [];
  if (!bucket && sharedWithLive(a)) {
    const live = (blockOf.get(a) || []).filter(o => o !== a && dispatched.has(o));
    bucket = 'shared';
    why = `falls through with ${live.join(', ')}, which is dispatched - the block is live`;
  }
  return { a, inApp, tests, bucket, why };
});

// v19.6: a second question, from the same sources. An action can be reachable
// from the app and still never dispatched by a test - the suite exercises its
// HELPER instead. That is how § 11gh happened: `LEVEL_UP` dropped `action.asi`
// and nothing failed, because every ASI test called `applyLevelUp` directly and
// none went through the reducer. (CONTRACT 11gi)
const testDispatched = new Set();
for (const src of Object.values(testCode)) {
  for (const m of src.matchAll(/\btype:\s*([^,;\n}]{0,120})/g)) {
    for (const q of m[1].matchAll(/'([A-Z][A-Z_0-9]{3,})'/g)) testDispatched.add(q[1]);
  }
}
const liveCases = cases.filter(c => dispatched.has(c)).sort();
const untested = liveCases.filter(c => !testDispatched.has(c));

const out = ['# Unreachable reducer actions', '',
  `${dead.length} of ${cases.length} reducer cases are never dispatched.`, '',
  'A `case` with no dispatcher is a feature with an engine and no door. Most',
  'appear in app.js exactly once - as the case label - and are referenced only',
  'from tests, which means **the suite certifies them as working**.', '',
  'Unreachable is not the same as missing: some are superseded by a path that',
  'does the same job.', '',
  '## Three lessons this table has already cost', '',
  '**Check for a sibling path before choosing a bucket.** GRAPPLE_ATTEMPT and',
  'SHOVE_ATTEMPT were bucketed "unfinished - engine, no door". The Actions',
  'drawer reached both through CONTEST_RESOLVE. Building the recommended door',
  'would have made a third path to grappling.', '',
  '**Before deleting a superseded case, diff it against the survivor CLAUSE BY',
  'CLAUSE, not test by test.** The deleted grapple and shove paths had four',
  'advantages over the live one. Retargeting their tests found two, because',
  'only two had tests: the live path also applied conditions as a TOGGLE (so a',
  'second application removed them) and ignored a refused economy spend (so a',
  'creature that had used its action could grapple for free). Both shipped, and',
  'both were found by a reader, not by the port. A green suite after a',
  'retarget means the clauses that had tests survived. It says nothing about',
  'the ones that did not.', '',
  '**The clauses that go missing are the ones that TELL THE PLAYER.** All five',
  'superseded spell cases deleted in v25.5 had correct arithmetic on both',
  'sides; what only the dead case had was the sentence in the log. A heal that',
  'printed no amount, a Sleep that printed neither its rolled pool nor its',
  'leftover, a drain that moved the caster\'s hit point bar in silence. No test',
  'had caught any of them, because a test that checks the hit points does not',
  'notice that nobody was told. When diffing a case, read its `log(` lines',
  'first: they are the clauses the survivor is most likely to be missing, and',
  'the ones a player notices first.', '',
  'Regenerate with `node tools/list-dead-actions.js`.', '',
  '| action | in app.js | referenced by tests | bucket |', '|---|---|---|---|'];
for (const r of rows) {
  const bucket = r.bucket ? `**${r.bucket}** - ${r.why}`
    : (r.tests.length ? 'untriaged (tests certify it)' : 'untriaged (no tests)');
  out.push(`| \`${r.a}\` | ${r.inApp} | ${r.tests.join(', ') || '-'} | ${bucket} |`);
}
const counts = rows.reduce((m, r) => {
  const k = r.bucket || 'untriaged';
  m[k] = (m[k] || 0) + 1; return m;
}, {});
out.push('', '## Live actions no test dispatches', '',
  `${untested.length} of ${liveCases.length} reachable actions are never`,
  'dispatched by any test. They may be covered through a helper - which is how a',
  'reducer can silently drop a field while the suite stays green.', '',
  ...untested.map(a => `- \`${a}\``), '');

out.push('', '## Progress', '',
  Object.entries(counts).map(([k, n]) => `- ${k}: ${n}`).join('\n'), '');

fs.writeFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), out.join('\n'));
if (staleBuckets.length) {
  console.error(`TRIAGE FAILED: ${staleBuckets.length} BUCKET entr${staleBuckets.length === 1 ? 'y' : 'ies'} `
    + 'for action(s) with no reducer case left - delete the entry with the case:');
  for (const a of staleBuckets) console.error(`      - ${a}`);
  process.exit(1);
}
console.log(`OK: ${dead.length} unreachable of ${cases.length} cases, `
  + Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(', ')
  + `; ${untested.length} live actions no test dispatches`);
