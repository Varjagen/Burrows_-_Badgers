'use strict';
// ============================================================================
// WORKFLOW ↔ INTENT LIFECYCLE (v9.41)
// ----------------------------------------------------------------------------
// Four confirmed defects:
//
//   * `workflowPending` was declared and NEVER CALLED
//   * a submission was not associated with its resulting intent
//   * the workflow closed the instant it submitted, so a rejection arrived
//     with nowhere to display it and the player's choices were already gone
//   * "Spell cast" was reported before the host had accepted anything
//
// The rule these tests pin: a workflow stays open until the host answers, and
// only ACCEPTANCE closes it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  playerUiReducer: R, initialPlayerUiState: init, INTENT_STATE,
  adjudicateIntent, makePlayerIntent, reducer, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

// a workflow that has submitted and is waiting
const waiting = (flow = 'cast', patch = {}) => {
  let s = R(init(), { type: 'UI_OPEN_WORKFLOW', flow });
  s = R(s, { type: 'UI_WORKFLOW_PATCH', patch: { slotId: 'slot:1', castLevel: 1, ...patch } });
  s = R(s, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
  return R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
};
const answer = (s, status, extra = {}) =>
  R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status, ...extra } });

// ============================================================================
describe('Pending', () => {
  test('submitting records WHICH intent the workflow awaits', () => {
    const s = waiting();
    assert.equal(s.pendingIntentId, 'i1');
  });
  test('the workflow stays open while pending', () => {
    assert.ok(waiting().workflow, 'it closed before the host answered');
  });
  test('and keeps its draft data', () => {
    const s = waiting();
    assert.equal(s.workflow.slotId, 'slot:1');
    assert.deepEqual([...s.workflow.targets], ['t2']);
  });
  test('`workflowPending` is actually SET somewhere - it never used to be', () => {
    assert.match(SRC, /UI_WORKFLOW_PENDING', intentId: intent\.intentId/,
      'nothing associates a submission with its intent');
  });
  test('the submit path does not close the workflow', () => {
    // the defect: `setActiveWorkflow(null)` fired immediately after sending
    const submit = SRC.slice(SRC.indexOf('const intent = sendIntent({ actorId: claimedEntity.id'));
    const upToNextProp = submit.slice(0, submit.indexOf('/>'));
    assert.equal(/setActiveWorkflow\(null\)/.test(upToNextProp), false,
      'the workflow still closes before the host answers');
  });
});

// ============================================================================
describe('Accepted', () => {
  test('acceptance closes the workflow', () => {
    const s = answer(waiting(), INTENT_STATE.ACCEPTED, { explanation: 'Wren casts Magic Missile.' });
    assert.equal(s.workflow, null);
    assert.equal(s.pendingIntentId, null);
  });
  test('and records the authoritative outcome', () => {
    const s = answer(waiting(), INTENT_STATE.ACCEPTED, { explanation: 'Wren casts Magic Missile.' });
    assert.equal(s.lastOutcome.status, INTENT_STATE.ACCEPTED);
    assert.match(s.lastOutcome.explanation, /casts Magic Missile/);
  });
  test('it also clears any targeting or movement', () => {
    let s = waiting('movement');
    s = R(s, { type: 'UI_BEGIN_MOVEMENT', mode: 'walk' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    s = answer(s, INTENT_STATE.ACCEPTED);
    assert.equal(s.movement, null);
  });
});

// ============================================================================
describe('Rejected', () => {
  const rejected = (why = 'no level 1 slots left') =>
    answer(waiting(), INTENT_STATE.REJECTED, { explanation: why });

  test('the workflow STAYS OPEN', () => {
    assert.ok(rejected().workflow, 'the player has nowhere to see the refusal');
  });
  test('and the player\u2019s choices are intact', () => {
    const s = rejected();
    assert.equal(s.workflow.slotId, 'slot:1');
    assert.deepEqual([...s.workflow.targets], ['t2'], 'the targets were thrown away');
  });
  test('the exact rejection is displayed, not a generic message', () => {
    const s = rejected('no level 1 slots left');
    assert.equal(s.workflow.result.status, INTENT_STATE.REJECTED);
    assert.equal(s.workflow.result.explanation, 'no level 1 slots left');
  });
  test('pending clears, so the player can try again', () => {
    assert.equal(rejected().pendingIntentId, null);
  });
  test('it returns to the stage that can FIX the problem', () => {
    assert.equal(rejected('no level 1 slots left').workflow.stage, 'pickSlot');
    assert.equal(rejected('the target is out of range').workflow.stage, 'target');
  });
  test('an unrecognised reason leaves the player where they were', () => {
    let s = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast' });
    s = R(s, { type: 'UI_WORKFLOW_PATCH', patch: { stage: 'review' } });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    s = answer(s, INTENT_STATE.REJECTED, { explanation: 'the GM said no' });
    assert.equal(s.workflow.stage, 'review',
      're-deciding everything to fix one problem is worse than staying put');
  });
});

// ============================================================================
describe('Corrected', () => {
  const corrected = () => answer(waiting('movement'), INTENT_STATE.CORRECTED, {
    explanation: 'You ran out of movement.',
    correction: { requested: { x: ft(100), y: 0 }, actual: { x: ft(30), y: 0 } },
  });

  test('the workflow stays open', () => {
    assert.ok(corrected().workflow);
  });
  test('BOTH values are available to display', () => {
    const r = corrected().workflow.result;
    assert.ok(r.requested, 'what the player asked for');
    assert.ok(r.actual, 'what the table applied');
    assert.notDeepEqual(r.requested, r.actual);
  });
  test('and the reason', () => {
    assert.match(corrected().workflow.result.explanation, /ran out of movement/);
  });
  test('the outcome is recorded as corrected, not accepted', () => {
    assert.equal(corrected().lastOutcome.status, INTENT_STATE.CORRECTED);
  });
});

// ============================================================================
describe('Expired', () => {
  test('an expiry keeps the workflow open', () => {
    const s = answer(waiting(), INTENT_STATE.EXPIRED, { explanation: 'the table did not answer' });
    assert.ok(s.workflow);
    assert.equal(s.workflow.result.status, INTENT_STATE.EXPIRED);
  });
  test('and does NOT read as a refusal', () => {
    const s = answer(waiting(), INTENT_STATE.EXPIRED);
    assert.notEqual(s.workflow.result.status, INTENT_STATE.REJECTED,
      'a timeout must not tell the player the GM said no');
  });
  test('the choices survive, so it can be retried', () => {
    const s = answer(waiting(), INTENT_STATE.EXPIRED);
    assert.deepEqual([...s.workflow.targets], ['t2']);
  });
});

// ============================================================================
describe('Retried', () => {
  test('a refused workflow can submit again', () => {
    let s = answer(waiting(), INTENT_STATE.REJECTED, { explanation: 'no level 1 slots left' });
    s = R(s, { type: 'UI_WORKFLOW_PATCH', patch: { slotId: 'slot:2' } });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i2' });
    assert.equal(s.pendingIntentId, 'i2');
    assert.ok(s.workflow, 'still open');
  });
  test('and the second answer resolves it', () => {
    let s = answer(waiting(), INTENT_STATE.REJECTED, { explanation: 'no slots' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i2' });
    s = R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i2', status: INTENT_STATE.ACCEPTED } });
    assert.equal(s.workflow, null);
  });
  test('a LATE answer to the first attempt is ignored', () => {
    let s = answer(waiting(), INTENT_STATE.REJECTED, { explanation: 'no slots' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i2' });
    s = R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status: INTENT_STATE.ACCEPTED } });
    assert.ok(s.workflow, 'a stale answer closed the current attempt');
    assert.equal(s.pendingIntentId, 'i2');
  });
  test('a result for an abandoned workflow cannot close a new one', () => {
    let s = waiting('cast');
    s = R(s, { type: 'UI_CLOSE_WORKFLOW' });
    s = R(s, { type: 'UI_OPEN_WORKFLOW', flow: 'attack' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i9' });
    s = R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status: INTENT_STATE.ACCEPTED } });
    assert.ok(s.workflow, 'the old cast\u2019s answer closed the new attack');
    assert.equal(s.workflow.flow, 'attack');
  });
});

// ============================================================================
describe('Duplicate confirmation', () => {
  test('a workflow reports itself pending, so the button can disable', () => {
    assert.ok(waiting().pendingIntentId, 'nothing to disable on');
  });
  test('the frame disables Confirm while busy', () => {
    assert.match(SRC, /disabled=\{!canConfirm \|\| busy\}/,
      'a second confirmation could be submitted while the first is in flight');
  });
  test('the host refuses a duplicate intent id outright', () => {
    // belt and braces: even if the UI let a second through
    const { processIntent, makeIntentLedger } = A;
    const world = {
      currentMapId: 'm', maps: { m: {} },
      entities: { pc: { id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
        stats: { str: 16, dex: 14, con: 14 }, hp: { current: 30, max: 40 },
        speeds: { walk: 30 }, items: [], skillProfs: {}, weapons: [], economy: {} } },
      tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
      claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
      chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
    };
    const intent = makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'endTurn', options: {} });
    let ledger = makeIntentLedger();
    const a = processIntent(world, intent, ledger, {});
    const b = processIntent(world, intent, a.ledger, {});
    assert.equal(b.result.intentId, a.result.intentId);
    isEmpty(b.apply, 'a duplicate applied a second time');
  });
});

// ============================================================================
describe('Nothing is reported before the host accepts', () => {
  test('a workflow that has only SUBMITTED has no outcome', () => {
    assert.equal(waiting().lastOutcome, null,
      'an outcome was recorded before the host answered');
  });
  test('a rejected workflow records a rejection, not a success', () => {
    const s = answer(waiting(), INTENT_STATE.REJECTED, { explanation: 'no' });
    assert.notEqual(s.lastOutcome.status, INTENT_STATE.ACCEPTED);
  });
  test('only acceptance yields an accepted outcome', () => {
    for (const st of [INTENT_STATE.REJECTED, INTENT_STATE.CORRECTED, INTENT_STATE.EXPIRED]) {
      assert.notEqual(answer(waiting(), st).lastOutcome.status, INTENT_STATE.ACCEPTED, st);
    }
    assert.equal(answer(waiting(), INTENT_STATE.ACCEPTED).lastOutcome.status, INTENT_STATE.ACCEPTED);
  });
});

// ============================================================================
describe('The newly routed actions are adjudicable', () => {
  const world = () => ({
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
    entities: { pc: A.applyLevelUp({
      id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
      class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
      stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
      hp: { current: 20, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
      weapons: [], economy: {} }, { level: 5 }) },
    tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    chat: [], blockZones: {}, terrainZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
    movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  });
  const submit = (action, options, s = world()) =>
    adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1', action, options }), { isDM: true });

  test('feature use is adjudicable', () => {
    const r = submit('featureUse', { featureId: 'secondWind' });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(r.apply[0].type, 'FEATURE_USE');
  });
  test('a spent feature is REFUSED with its recharge', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, featureUses: { secondWind: {
      id: 'secondWind', name: 'Second Wind', max: 1, recharge: 'short', used: 1 } } };
    const r = submit('featureUse', { featureId: 'secondWind' }, s);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    assert.match(r.result.explanation, /short rest/);
  });
  test('a feature the actor lacks is refused', () => {
    assert.equal(submit('featureUse', { featureId: 'wildShape' }).result.status, INTENT_STATE.REJECTED);
  });
  test('token placement is adjudicable', () => {
    const r = submit('place', { tokenId: 't1', x: ft(10), y: 0 });
    assert.ok([INTENT_STATE.ACCEPTED, INTENT_STATE.CORRECTED].includes(r.result.status));
  });
  test('an unknown token is refused', () => {
    assert.equal(submit('place', { tokenId: 'ghost', x: 0, y: 0 }).result.status, INTENT_STATE.REJECTED);
  });
  test('every action the workflows submit has a case', () => {
    for (const action of ['attack', 'spell', 'contest', 'standard', 'move', 'endTurn', 'featureUse', 'place', 'hp', 'rest']) {
      assert.ok(A.INTENT_ACTIONS.includes(action), `"${action}" is not a registered intent action`);
    }
  });
});
