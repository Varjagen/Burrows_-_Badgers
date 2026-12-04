'use strict';
// ============================================================================
// THE OPTIMISTIC POSITION WAS NEVER DRAWN (v9.64)
// ----------------------------------------------------------------------------
// Movement still snapped back after v9.63, and the range readout never moved.
//
// The reason: `optimisticTokenPos` and `optimisticMovementUsedFt` have existed
// since v9.51 and **nothing consumed them**. The map built its token list
// straight from `state.tokens`, so a move showed nothing at all until the
// host's broadcast arrived. Holding the preview longer (v9.63) could not
// possibly help while nothing drew it.
//
// A `grep -c` for the consumer would have found this in v9.51. I wrote the
// producer, tested the producer, and never checked that anyone called it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  optimisticTokenPos, optimisticMovementUsedFt, intentTrackerReducer,
  initialIntentTracker, makePlayerIntent, INTENT_STATE, movementStatus, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const moveIntent = (toX = ft(20), costFt = 20) => ({
  ...makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
    options: { kind: 'move', tokenId: 't1', toX, toY: 0, moveKind: 'walk' } }),
  preview: { kind: 'move', tokenId: 't1', mapId: 'm',
    from: { x: 0, y: 0 }, to: { x: toX, y: 0 }, costFt },
});
const withPending = (i) => intentTrackerReducer(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent: i });
// the exact mapping the map's memo performs
const render = (tokens, intents) => Object.values(tokens).map(t => {
  const ghost = intents ? optimisticTokenPos(intents, t.id) : null;
  return ghost ? { ...t, x: ghost.x, y: ghost.y, __optimistic: true } : t;
});
const TOKENS = { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
  t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(50), y: 0 } };

// ============================================================================
describe('THE BUG: a producer with no consumer', () => {
  test('the map applies the optimistic position', () => {
    assert.match(SRC, /const ghost = intents \? optimisticTokenPos\(intents, t\.id\)/,
      'tokens are still drawn straight from state - every move snaps back');
  });
  test('and the tracker actually reaches the map', () => {
    const sites = (SRC.match(/intents=\{intents\}/g) || []).length;
    assert.ok(sites >= 2, `the tracker is passed to ${sites} place(s); the map needs it`);
  });
  test('the memo re-runs when the tracker changes', () => {
    // without `intents` in the dependency list the ghost would appear only when
    // something else happened to invalidate the memo
    const i = SRC.indexOf('const visibleTokens = useMemo');
    const block = SRC.slice(i, i + 1200);
    assert.match(block, /viewerPassivePerception, intents\]/,
      'the memo does not depend on the tracker');
  });
  test('the movement readout counts pending movement', () => {
    assert.match(SRC, /const pendingFt = intents \? optimisticMovementUsedFt\(intents, entityId\)/,
      'the range readout ignores movement already spent');
  });
});

// ============================================================================
describe('What the player now sees', () => {
  test('a pending move draws the token at its destination', () => {
    const out = render(TOKENS, withPending(moveIntent()));
    const me = out.find(t => t.id === 't1');
    assert.equal(me.x, ft(20), 'the token is drawn where it started');
    assert.equal(me.__optimistic, true);
  });
  test('other tokens are untouched', () => {
    const out = render(TOKENS, withPending(moveIntent()));
    const other = out.find(t => t.id === 't2');
    assert.equal(other.x, ft(50));
    assert.equal(other.__optimistic, undefined);
  });
  test('with nothing pending the state position is used', () => {
    const out = render(TOKENS, initialIntentTracker());
    assert.equal(out.find(t => t.id === 't1').x, 0);
  });
  test('an ACCEPTED move keeps drawing the destination until the state lands', () => {
    const i = moveIntent();
    let t = withPending(i);
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT',
      result: { intentId: i.intentId, status: INTENT_STATE.ACCEPTED } });
    assert.equal(render(TOKENS, t).find(x => x.id === 't1').x, ft(20),
      'the gap between the result and the broadcast is the snap');
  });
  test('and the real position takes over once it agrees', () => {
    const i = moveIntent();
    let t = withPending(i);
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT',
      result: { intentId: i.intentId, status: INTENT_STATE.ACCEPTED } });
    const moved = { t1: { ...TOKENS.t1, x: ft(20) }, t2: TOKENS.t2 };
    t = intentTrackerReducer(t, { type: 'INTENT_RECONCILE', state: { tokens: moved } });
    const out = render(moved, t).find(x => x.id === 't1');
    assert.equal(out.x, ft(20));
    assert.equal(out.__optimistic, undefined, 'the ghost outlived its purpose');
  });
  test('a REFUSED move is drawn back at the start immediately', () => {
    const i = moveIntent();
    let t = withPending(i);
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT',
      result: { intentId: i.intentId, status: INTENT_STATE.REJECTED, explanation: 'no' } });
    assert.equal(render(TOKENS, t).find(x => x.id === 't1').x, 0,
      'a refused move left the token where it could not go');
  });
});

// ============================================================================
describe('The range readout', () => {
  const world = () => ({
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: { pc: { id: 'pc', name: 'W', type: 'PC', conditions: [], level: 5,
      class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
      stats: { str: 16, dex: 14, con: 14 }, hp: { current: 30, max: 40 },
      speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [], economy: {} } },
    tokens: TOKENS, claims: {}, chat: [], blockZones: {}, terrainZones: {},
    movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  });
  // the exact adjustment MovementFlow performs
  const shown = (state, intents) => {
    const raw = movementStatus(state, 'pc');
    const pendingFt = intents ? optimisticMovementUsedFt(intents, 'pc') : 0;
    return raw && pendingFt > 0
      ? { ...raw, usedFt: raw.usedFt + pendingFt, remainingFt: Math.max(0, raw.remainingFt - pendingFt) }
      : raw;
  };

  test('a full budget before moving', () => {
    assert.equal(shown(world(), initialIntentTracker()).remainingFt, 30);
  });
  test('a pending 20 ft step reduces it AT ONCE', () => {
    const s = shown(world(), withPending(moveIntent(ft(20), 20)));
    assert.equal(s.remainingFt, 10, 'the range sat unchanged after a step');
    assert.equal(s.usedFt, 20);
  });
  test('two pending steps accumulate', () => {
    let t = withPending(moveIntent(ft(10), 10));
    const i2 = moveIntent(ft(20), 10);
    t = intentTrackerReducer(t, { type: 'INTENT_SUBMIT', intent: i2 });
    assert.equal(shown(world(), t).remainingFt, 10);
  });
  test('it never goes negative', () => {
    assert.equal(shown(world(), withPending(moveIntent(ft(200), 200))).remainingFt, 0);
  });
  test('a refused step gives the movement back', () => {
    const i = moveIntent(ft(20), 20);
    let t = withPending(i);
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT',
      result: { intentId: i.intentId, status: INTENT_STATE.REJECTED, explanation: 'no' } });
    assert.equal(shown(world(), t).remainingFt, 30, 'a refused move still cost movement');
  });
});

// ============================================================================
// v26.52: the whole `submitWorkflow` callback, to its dependency list. A fixed
// 3200-character window stopped short once the callback grew (11ku).
const submitWorkflowSrc = () => {
  const i = SRC.indexOf('const submitWorkflow = useCallback');
  const end = SRC.indexOf('\n  }, [', i);
  return SRC.slice(i, end > i ? end : i + 3200);
};
describe('A workflow never waits on an unsent intent', () => {
  test('`submitWorkflow` checks whether the intent left the browser', () => {
    const block = submitWorkflowSrc();
    assert.match(block, /if \(intent\?\.__unsent\)/,
      'a workflow is marked pending even when nothing was sent - the hang');
  });
  test('and reports it rather than spinning', () => {
    const block = submitWorkflowSrc();
    assert.match(block, /did not reach the table/);
  });
  test('the guard comes BEFORE the pending dispatch', () => {
    const block = submitWorkflowSrc();
    const guard = block.indexOf('__unsent');
    const pending = block.indexOf("UI_WORKFLOW_PENDING");
    assert.ok(guard > 0 && guard < pending, 'the workflow is marked pending first');
  });
});

// ============================================================================
describe('The lesson, as a test', () => {
  // every optimistic selector must have a caller. A producer nobody calls is
  // indistinguishable from a missing feature, and passes all its own tests.
  test('every optimistic selector is consumed somewhere', () => {
    const orphans = [];
    for (const name of ['optimisticTokenPos', 'optimisticMovementUsedFt']) {
      const uses = (SRC.match(new RegExp(`\\b${name}\\(`, 'g')) || []).length;
      // one is the definition itself
      if (uses <= 1) orphans.push(name);
    }
    isEmpty(orphans, `defined but never called: ${orphans.join(', ')}`);
  });
});
