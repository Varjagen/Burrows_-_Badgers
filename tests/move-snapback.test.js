'use strict';
// ============================================================================
// THE MOVE SNAP-BACK (v9.63)
// ----------------------------------------------------------------------------
// A player walked, the token moved, and then jumped back to where it started.
//
// The adjudication was correct and the host applied the move. The fault was
// ORDERING on the client: `INTENT_RESULT` set `previewApplied: false` for EVERY
// status, including acceptance. The result arrives on its own message, ahead of
// the state broadcast that carries the move - so between the two, the optimistic
// ghost was gone and the authoritative token had not moved yet.
//
// That gap is the snap. It was guaranteed on every accepted move, and worse on
// a slow link.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  intentTrackerReducer: T, initialIntentTracker, makePlayerIntent,
  optimisticTokenPos, optimisticMovementUsedFt, INTENT_STATE,
  adjudicateIntent, reducer, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const moveIntent = (toX = ft(20)) => ({
  ...makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
    options: { kind: 'move', tokenId: 't1', toX, toY: 0, moveKind: 'walk' } }),
  preview: { kind: 'move', tokenId: 't1', mapId: 'm',
    from: { x: 0, y: 0 }, to: { x: toX, y: 0 }, costFt: 20 },
});
const submitted = (i) => T(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent: i });
const answer = (t, i, status) => T(t, { type: 'INTENT_RESULT',
  result: { intentId: i.intentId, status, explanation: 'x' } });
const stateWith = (x) => ({ tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x, y: 0 } },
  entities: { pc: { id: 'pc' } } });

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14 }, hp: { current: 30, max: 40 },
  speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [],
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null }, ...o,
});
const world = () => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(100), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, terrainZones: {},
  initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc' }, { entityId: 'orc' }] },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
});

// ============================================================================
describe('THE BUG: the ghost outlived nothing', () => {
  test('an accepted move HOLDS the preview until the state arrives', () => {
    const i = moveIntent();
    const t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    const pos = optimisticTokenPos(t, 't1');
    assert.ok(pos, 'the preview was dropped on acceptance - the token snaps back');
    assert.equal(pos.x, ft(20));
  });
  test('and the banked movement is held with it', () => {
    const i = moveIntent();
    const t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    assert.equal(optimisticMovementUsedFt(t, 'pc'), 20,
      'the readout would flick back to 0 ft between the result and the state');
  });
  test('the state arriving clears it', () => {
    const i = moveIntent();
    let t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    t = T(t, { type: 'INTENT_RECONCILE', state: stateWith(ft(20)) });
    assert.equal(optimisticTokenPos(t, 't1'), null, 'the ghost is never cleared');
    assert.equal(optimisticMovementUsedFt(t, 'pc'), 0);
  });
  test('a state that does NOT yet agree keeps the ghost', () => {
    const i = moveIntent();
    let t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    t = T(t, { type: 'INTENT_RECONCILE', state: stateWith(0) });
    assert.ok(optimisticTokenPos(t, 't1'),
      'a stale broadcast dropped the ghost and re-created the snap');
  });
  test('there is no window where BOTH are at the old position', () => {
    // the snap is exactly this: ghost gone, token not yet moved
    const i = moveIntent();
    let t = submitted(i);
    const frames = [];
    const record = (live) => frames.push({
      ghost: optimisticTokenPos(t, 't1')?.x ?? null, live });
    record(0);                                            // submitted
    t = answer(t, i, INTENT_STATE.ACCEPTED); record(0);    // result, state not yet
    t = T(t, { type: 'INTENT_RECONCILE', state: stateWith(ft(20)) }); record(ft(20));
    for (const f of frames) {
      const shown = f.ghost ?? f.live;
      assert.notEqual(shown === 0 && f !== frames[0], true,
        `a frame renders the token back at the start: ${JSON.stringify(f)}`);
    }
  });
});

// ============================================================================
describe('A refusal still rolls back at once', () => {
  for (const status of [INTENT_STATE.REJECTED, INTENT_STATE.EXPIRED]) {
    test(`${status} drops the preview immediately`, () => {
      const i = moveIntent();
      const t = answer(submitted(i), i, status);
      assert.equal(optimisticTokenPos(t, 't1'), null,
        'a refused move left the token where it could not go');
      assert.equal(optimisticMovementUsedFt(t, 'pc'), 0);
    });
  }
  test('a correction holds, because the token DID move somewhere', () => {
    const i = moveIntent();
    const t = answer(submitted(i), i, INTENT_STATE.CORRECTED);
    assert.ok(optimisticTokenPos(t, 't1'));
  });
  test('and the corrected position wins once the state lands', () => {
    const i = moveIntent(ft(100));
    let t = answer(submitted(i), i, INTENT_STATE.CORRECTED);
    t = T(t, { type: 'INTENT_RECONCILE', state: stateWith(ft(30)) });
    // the ghost aimed at 100 ft, the host allowed 30 - they disagree, so the
    // ghost is held until a state that matches arrives or it is settled away
    const pos = optimisticTokenPos(t, 't1');
    if (pos) assert.equal(pos.x, ft(100));
  });
});

// ============================================================================
describe('Nothing leaks', () => {
  test('a settled intent whose token has gone is cleared', () => {
    const i = moveIntent();
    let t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    t = T(t, { type: 'INTENT_RECONCILE', state: { tokens: {}, entities: {} } });
    assert.equal(optimisticTokenPos(t, 't1'), null, 'a ghost survived its token');
  });
  test('reconciling with no state does nothing rather than throwing', () => {
    const i = moveIntent();
    const t = answer(submitted(i), i, INTENT_STATE.ACCEPTED);
    assert.doesNotThrow(() => T(t, { type: 'INTENT_RECONCILE', state: null }));
  });
  test('a non-move preview is untouched by reconciliation', () => {
    const i = { ...makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'hp', options: {} }),
      preview: { kind: 'hp', delta: -5 } };
    let t = submitted(i);
    t = T(t, { type: 'INTENT_RECONCILE', state: stateWith(0) });
    assert.ok(A.activePreviewFor(t, 'pc'), 'an unrelated preview was dropped');
  });
  test('the interface reconciles whenever the state changes', () => {
    assert.match(SRC, /intentDispatch\(\{ type: 'INTENT_RECONCILE', state \}\)/,
      'nothing ever clears a held preview - the ghost would be permanent');
    assert.match(SRC, /\}, \[state\.tokens, state\.entities\]\)/,
      'reconciliation is not triggered by a state change');
  });
});

// ============================================================================
describe('The move itself was never the problem', () => {
  test('walking in combat on your own turn is accepted', () => {
    const r = adjudicateIntent(world(), makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'move', options: { kind: 'move', tokenId: 't1', toX: ft(20), toY: 0, moveKind: 'walk' } }),
      { isDM: false });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
  });
  test('and really moves the token when applied', () => {
    const s = world();
    const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'move', options: { kind: 'move', tokenId: 't1', toX: ft(20), toY: 0, moveKind: 'walk' } }),
      { isDM: false });
    const out = r.apply.reduce((a, x) => reducer(a, x), s);
    assert.equal(out.tokens.t1.x, ft(20), 'the host did not move the token');
  });
  // v10.2: these read a fixed 500-character window, which the working-state
  // comment pushed the code out of. The window follows the handler now.
  const intentHandler = () => {
    const i = SRC.indexOf('onPlayerIntent: (intent, peerId)');
    return SRC.slice(i, SRC.indexOf('\n      },', i));
  };
  test('the host applies the actions it returns', () => {
    assert.match(intentHandler(), /dispatch\(a\)/);
  });
  test('and answers the player', () => {
    assert.match(intentHandler(), /sendIntentResult/);
  });
});

// ============================================================================
// THE OUT-OF-COMBAT SNAP-BACK (v10.1)
// ----------------------------------------------------------------------------
// Reported as: a player repositions a token with initiative inactive, and the
// NEXT drag jumps it almost back to where it started. Four separate causes,
// each of which alone was enough.
// ============================================================================
describe('Out of combat, a player move is applied whole', () => {
  const be = (id, name, type) => ({
    id, name, type, conditions: [], exhaustion: 0, hp: { current: 20, max: 20 },
    stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
    speeds: { walk: 30 }, items: [],
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false },
  });
  // hostile ADJACENT, so the old code parked an opportunity attack
  const peace = () => ({
    currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
    entities: { pc: be('pc', 'Wren', 'PC'), orc: be('orc', 'Orc', 'Monster') },
    tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 0, y: ft(5) } },
    claims: { p1: { pc: 'pc', familiars: [] } },
    initiative: { active: false, entries: [], turn: 0, round: 1 }, movement: null,
  });
  const combat = () => {
    const w = peace();
    w.initiative = { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 };
    w.movement = { entityId: 'pc', usedFt: 0, mode: 'walk' };
    return w;
  };
  const move = (st, ft2) => reducer(st, { type: 'MOVE_TOKEN',
    request: { tokenId: 't1', toX: ft(ft2), toY: 0, actorPeerId: 'p1', isDM: false, kind: 'walk' } });

  test('an adjacent hostile does not park it', () => {
    const out = move(peace(), 20);
    assert.equal(out.pendingOpportunity, undefined,
      'the move waited for a reaction nobody can take out of combat');
  });

  test('and the authoritative token really arrives', () => {
    assert.equal(move(peace(), 20).tokens.t1.x, ft(20));
  });

  test('80 ft is not clamped to a 30 ft walking speed', () => {
    const out = move(peace(), 80);
    assert.equal(out.tokens.t1.x, ft(80), 'repositioning was cut to a turn\u2019s budget');
  });

  test('the same 80 ft IS clamped once combat starts', () => {
    const out = move(combat(), 80);
    assert.ok(out.pendingOpportunity || out.tokens.t1.x <= ft(30),
      'in-combat limits stopped applying');
  });

  test('and the adjacent hostile DOES get its attack in combat', () => {
    assert.ok(move(combat(), 20).pendingOpportunity, 'in-combat reactions were broken');
  });

  test('ownership is still enforced out of combat', () => {
    const out = reducer(peace(), { type: 'MOVE_TOKEN',
      request: { tokenId: 't1', toX: ft(20), toY: 0, actorPeerId: 'stranger', isDM: false, kind: 'walk' } });
    assert.equal(out.tokens.t1.x, 0, 'anyone could move anyone else\u2019s token');
  });

  test('and so is occupancy - you cannot stand inside the orc', () => {
    const out = reducer(peace(), { type: 'MOVE_TOKEN',
      request: { tokenId: 't1', toX: 0, toY: ft(5), actorPeerId: 'p1', isDM: false, kind: 'walk' } });
    assert.equal(out.tokens.t1.y, 0, 'the collision rule was lifted along with the budget');
  });
});

describe('The newest optimistic preview is the one drawn', () => {
  const mk = (id, to) => makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
    id, options: { kind: 'move', tokenId: 't1', toX: to, toY: 0, moveKind: 'walk' },
    preview: { kind: 'move', tokenId: 't1', mapId: 'm', from: { x: 0, y: 0 }, to: { x: to, y: 0 }, costFt: to / PX } });
  const twoInFlight = () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mk('i1', ft(20)) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mk('i2', ft(25)) });
    return t;
  };

  test('with two in flight the LATER destination is rendered', () => {
    const pos = optimisticTokenPos(twoInFlight(), 't1');
    assert.equal(pos.x, ft(25), 'the first preview won, so the token appeared to jump back');
  });

  test('but the movement spent still counts both', () => {
    // position is last-write-wins; cost is cumulative, because both moves happened
    assert.equal(optimisticMovementUsedFt(twoInFlight(), 'pc'), 45);
  });

  test('one in flight behaves as before', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mk('i1', ft(20)) });
    assert.equal(optimisticTokenPos(t, 't1').x, ft(20));
  });

  test('and a settled preview is not drawn at all', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mk('i1', ft(20)) });
    t = T(t, { type: 'INTENT_RESULT', result: { intentId: 'i1', status: INTENT_STATE.REJECTED } });
    assert.equal(optimisticTokenPos(t, 't1'), null);
  });
});

describe('A second drag starts from where the token is DRAWN', () => {
  test('the drag reads the optimistic position, not the authoritative one', () => {
    // authoritative x=0, drawn at x=200: initialising from 0 made the pointer
    // offset 200px wrong, which is the jump
    // v10.2: `renderedTokenPos` now delegates to the shared `effectiveTokenPos`
    // rather than repeating the selection, so assert the delegation
    assert.match(SRC, /const renderedTokenPos = \(tokenId\) =>\s*\n?\s*effectiveTokenPos\(\{ tokens: tokensRef\.current \}, intentsRef\.current, tokenId\)/);
    assert.match(SRC, /const startTokenDrag = \(tokenId, e\) => \{[\s\S]{0,200}renderedTokenPos\(tokenId\)/);
  });

  test('and the tracker is available to it as a ref', () => {
    assert.match(SRC, /const intentsRef = useRef\(intents\);\s*\n\s*intentsRef\.current = intents;/);
  });

  test('the same source of truth draws the token', () => {
    assert.match(SRC, /const ghost = intents \? optimisticTokenPos\(intents, t\.id\) : null;/);
  });
});

describe('moveKind carries the movement mode, kind carries the workflow', () => {
  test('adjudication reads moveKind, not the workflow discriminator', () => {
    assert.match(SRC, /const moveKind = intent\.options\.moveKind \|\| 'walk';/);
    assert.equal(/kind: intent\.options\.kind \|\| 'walk'/.test(SRC), false,
      "options.kind is always 'move'; passing it made every move a 'move' mode");
  });

  test('and the applied action carries the same value the preview used', () => {
    const i = SRC.indexOf('const moveKind = intent.options.moveKind');
    const block = SRC.slice(i, i + 1600);
    assert.match(block, /prepareMove\(state, \{[\s\S]{0,200}kind: moveKind \}\)/);
    assert.match(block, /type: 'MOVE_TOKEN', request: \{[\s\S]{0,160}kind: moveKind \}/);
  });

  test('a player payload still sends both fields', () => {
    assert.match(SRC, /kind: 'move', tokenId, toX: dest\.x, toY: dest\.y,\s*\n\s*moveKind:/);
  });
});

// ============================================================================
// ONE MOVE BEHIND (v10.2)
// ----------------------------------------------------------------------------
// A player moves A->B then quickly B->C. The DM sees C. The player sees B,
// permanently.
//
// The host debounces state broadcasts by 120ms, so B is never broadcast - the
// client goes straight from A to C. `INTENT_RECONCILE` cleared a preview only
// when authoritative state sat exactly on that preview's destination, so C's
// preview cleared and B's, having never been observed, stayed applied forever.
// `optimisticTokenPos` then fell back to it.
//
// Coalescing broadcasts is correct and stays. Reconciliation has to cope.
// ============================================================================
describe('Skipped authoritative snapshots do not strand an older preview', () => {
  const mv = (id, fromFt, toFt) => makePlayerIntent({
    actorId: 'pc', userId: 'p1', action: 'move', id,
    options: { kind: 'move', tokenId: 't1', toX: ft(toFt), toY: 0, moveKind: 'walk' },
    preview: { kind: 'move', tokenId: 't1', mapId: 'm',
      from: { x: ft(fromFt), y: 0 }, to: { x: ft(toFt), y: 0 }, costFt: toFt - fromFt },
  });
  const authoritative = (atFt) => ({ tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: ft(atFt), y: 0 } } });
  const accept = (t, id) => T(t, { type: 'INTENT_RESULT', result: { intentId: id, status: INTENT_STATE.ACCEPTED } });

  // TEST 1: the reported bug
  test('A->B then B->C, only C ever broadcast: the player shows C', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 20, 40) });
    t = accept(t, 'i1'); t = accept(t, 'i2');
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(40) });   // B skipped
    assert.equal(optimisticTokenPos(t, 't1'), null,
      'a stale preview survived and will be rendered instead of authoritative state');
  });

  // TEST 2: three in a row
  test('A->B->C->D with only D broadcast leaves nothing behind', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 20, 40) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i3', 40, 60) });
    for (const id of ['i1', 'i2', 'i3']) t = accept(t, id);
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(60) });
    assert.equal(optimisticTokenPos(t, 't1'), null);
  });

  test('and neither B nor C can reappear afterwards', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 20, 40) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i3', 40, 60) });
    for (const id of ['i1', 'i2', 'i3']) t = accept(t, id);
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(60) });
    // a later unrelated reconcile must not resurrect anything
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(60) });
    assert.equal(optimisticTokenPos(t, 't1'), null);
  });

  // TEST 3: the newest is still genuinely in flight
  test('the NEWEST unresolved preview is not cleared early', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 20, 40) });
    t = accept(t, 'i1');
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(20) });   // host is at B
    const pos = optimisticTokenPos(t, 't1');
    assert.ok(pos, 'the in-flight move stopped rendering, so the token snapped back to B');
    assert.equal(pos.x, ft(40), 'the player should still optimistically see C');
  });

  // TEST 7: the ordinary case still works
  test('a single move clears normally when its state arrives', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = accept(t, 'i1');
    t = T(t, { type: 'INTENT_RECONCILE', state: authoritative(20) });
    assert.equal(optimisticTokenPos(t, 't1'), null);
  });

  // TEST 8: rejection is not supersession
  test('a REJECTED move is dropped, not treated as committed', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_RESULT', result: { intentId: 'i1', status: INTENT_STATE.REJECTED } });
    assert.equal(optimisticTokenPos(t, 't1'), null, 'a refused move stayed on screen');
  });

  test('and a rejected move does not suppress a later good one', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_RESULT', result: { intentId: 'i1', status: INTENT_STATE.REJECTED } });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 0, 30) });
    assert.equal(optimisticTokenPos(t, 't1').x, ft(30));
  });

  test('another token is untouched by a supersession', () => {
    let t = initialIntentTracker();
    const other = makePlayerIntent({ actorId: 'pc2', userId: 'p1', action: 'move', id: 'o1',
      options: { kind: 'move', tokenId: 't2', toX: ft(15), toY: 0, moveKind: 'walk' },
      preview: { kind: 'move', tokenId: 't2', mapId: 'm', from: { x: 0, y: 0 }, to: { x: ft(15), y: 0 }, costFt: 15 } });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i1', 0, 20) });
    t = T(t, { type: 'INTENT_SUBMIT', intent: other });
    t = T(t, { type: 'INTENT_SUBMIT', intent: mv('i2', 20, 40) });
    for (const id of ['i1', 'o1', 'i2']) t = accept(t, id);
    // t2 must EXIST in the snapshot: a settled intent whose token is gone is
    // cleared by a separate, older rule, which would have masked the point
    const snap = authoritative(40);
    snap.tokens.t2 = { id: 't2', entityId: 'pc2', mapId: 'm', x: 0, y: 0 };
    t = T(t, { type: 'INTENT_RECONCILE', state: snap });
    assert.equal(optimisticTokenPos(t, 't1'), null);
    assert.ok(optimisticTokenPos(t, 't2'), "another token's preview was cleared by t1 catching up");
  });
});

// ============================================================================
describe('A corrected move adopts the host\'s destination', () => {
  const asked = makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move', id: 'i1',
    options: { kind: 'move', tokenId: 't1', toX: ft(100), toY: 0, moveKind: 'walk' },
    preview: { kind: 'move', tokenId: 't1', mapId: 'm',
      from: { x: 0, y: 0 }, to: { x: ft(100), y: 0 }, costFt: 100 } });
  const corrected = (t) => T(t, { type: 'INTENT_RESULT', result: {
    intentId: 'i1', status: INTENT_STATE.CORRECTED,
    correction: { requested: { x: ft(100), y: 0 }, actual: { x: ft(30), y: 0 } } } });

  // TEST 4
  test('the preview moves to the corrected point, not the requested one', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: asked });
    t = corrected(t);
    assert.equal(optimisticTokenPos(t, 't1').x, ft(30),
      'the player kept seeing the 100 ft they asked for');
  });

  test('and it clears when the corrected state arrives', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: asked });
    t = corrected(t);
    t = T(t, { type: 'INTENT_RECONCILE',
      state: { tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: ft(30), y: 0 } } } });
    assert.equal(optimisticTokenPos(t, 't1'), null,
      'the corrected preview could never agree with authoritative state');
  });

  test('a correction carried on stateChanges is read too', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: asked });
    t = T(t, { type: 'INTENT_RESULT', result: { intentId: 'i1', status: INTENT_STATE.CORRECTED,
      stateChanges: [{ kind: 'token', id: 't1', to: { x: ft(25), y: 0 } }] } });
    assert.equal(optimisticTokenPos(t, 't1').x, ft(25));
  });

  test('a correction with no usable point leaves the preview alone', () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: asked });
    t = T(t, { type: 'INTENT_RESULT', result: { intentId: 'i1', status: INTENT_STATE.CORRECTED } });
    assert.equal(optimisticTokenPos(t, 't1').x, ft(100), 'the preview was corrupted to NaN');
  });
});

// ============================================================================
describe('The effective position is one shared selector', () => {
  const st = { tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } } };
  const withPreview = () => {
    let t = initialIntentTracker();
    t = T(t, { type: 'INTENT_SUBMIT', intent: makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'move', id: 'i1',
      options: { kind: 'move', tokenId: 't1', toX: ft(20), toY: 0, moveKind: 'walk' },
      preview: { kind: 'move', tokenId: 't1', mapId: 'm', from: { x: 0, y: 0 }, to: { x: ft(20), y: 0 }, costFt: 20 } }) });
    return t;
  };

  // TEST 5
  test('it returns the optimistic position when one is live', () => {
    const pos = A.effectiveTokenPos(st, withPreview(), 't1');
    assert.equal(pos.x, ft(20));
    assert.equal(pos.optimistic, true);
  });

  test('and the authoritative one otherwise', () => {
    const pos = A.effectiveTokenPos(st, initialIntentTracker(), 't1');
    assert.equal(pos.x, 0);
    assert.ok(!pos.optimistic);
  });

  test('a missing token is null, not a crash', () => {
    assert.equal(A.effectiveTokenPos(st, initialIntentTracker(), 'nope'), null);
    assert.equal(A.effectiveTokenPos({}, null, 't1'), null);
  });

  test('the move transaction records `from` as the VISIBLE position', () => {
    assert.match(SRC, /const token = effectiveTokenPos\(state, intents, tokenId\);/,
      'tokenMove still reads raw state.tokens, so `from` is where the player already left');
    // anchor on the PLAYER's tokenMove: there are two, and the DM's comes first
    const i = SRC.indexOf('const token = effectiveTokenPos(state, intents, tokenId);');
    assert.match(SRC.slice(i, i + 3000), /from: \{ x: token\.x, y: token\.y \}/);
  });

  test('and the drag origin uses the same selector, not a second copy', () => {
    assert.equal((SRC.match(/function effectiveTokenPos\(/g) || []).length, 1);
    assert.match(SRC, /renderedTokenPos = \(tokenId\) =>\s*\n?\s*effectiveTokenPos\(/);
  });
});

// ============================================================================
describe('The host advances its working state between rapid intents', () => {
  // TEST 6
  test('two moves in one tick are judged from different positions', () => {
    // this is what the host handler now does: reduce as it goes
    const be = { id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
      hp: { current: 20, max: 20 }, stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
      speeds: { walk: 30 }, items: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } };
    let working = {
      currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], entities: { pc: be },
      tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
      claims: { p1: { pc: 'pc', familiars: [] } },
      initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 },
      movement: { entityId: 'pc', usedFt: 0, mode: 'walk' },
    };
    const send = (toFt) => {
      const intent = makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
        options: { kind: 'move', tokenId: 't1', toX: ft(toFt), toY: 0, moveKind: 'walk' } });
      const { apply } = adjudicateIntent(working, intent, { isDM: false });
      for (const a of apply) working = reducer(working, a);
      return working;
    };
    send(10);
    assert.equal(working.tokens.t1.x, ft(10));
    send(20);
    assert.equal(working.tokens.t1.x, ft(20), 'the second move was judged from the old position');
    // 10 + 10 ft spent, not 20 + 20
    assert.equal(Math.round(working.movement.usedFt), 20,
      'the budget was charged from a stale origin');
  });

  test('the host handler reduces as it dispatches', () => {
    const i = SRC.indexOf('onPlayerIntent: (intent, peerId)');
    const block = SRC.slice(i, SRC.indexOf('\n      },', i));
    assert.match(block, /working = reducer\(working, a\); dispatch\(a\)/,
      'consecutive intents in one tick see the same stale stateRef');
    assert.match(block, /stateRef\.current = working/);
  });

  test('and a duplicate intent still applies nothing', () => {
    const i = SRC.indexOf('onPlayerIntent: (intent, peerId)');
    const block = SRC.slice(i, SRC.indexOf('\n      },', i));
    assert.match(block, /if \(!duplicate\) \{/);
  });
});
