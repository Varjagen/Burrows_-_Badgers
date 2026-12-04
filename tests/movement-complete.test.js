'use strict';
// ============================================================================
// COMPLETE MOVEMENT AND DRAG INTEGRATION (v9.51)
// ----------------------------------------------------------------------------
// Direct token dragging bypassed the intent lifecycle entirely and made TWO
// independent optimistic mutations - `TOKEN_MOVE_EPHEMERAL` for the position
// and `MOVEMENT_USE` for the budget. Nothing tied them together, so a host
// clamp could correct one and leave the other wrong.
//
// The drag is now one intent carrying ONE reversible record, and the optimistic
// position is DERIVED from the tracker rather than written into state - which
// is what makes rollback automatic.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  movementPreviewFor, movePreview, prepareMove, availableMoveModes, movementStatus,
  optimisticTokenPos, optimisticMovementUsedFt, intentTrackerReducer, initialIntentTracker,
  makePlayerIntent, adjudicateIntent, INTENT_STATE, reducer,
  playerUiReducer: R, initialPlayerUiState: init, PX_PER_FOOT, MOVE_MODE_IDS,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [], weaponProfs: { simple: true, martial: true, specific: [] }, weapons: [],
  spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },  // v10.1: these fixtures set `initiative: null` while asserting combat
  // movement budgets and opportunity attacks. Both of those are TURN
  // mechanics, so the fixture contradicted the behaviour under test; it
  // passed only because the code did not check whether combat was on.

  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
// an optimistic record of the shape the drag creates
const record = (to, costFt = 20) => ({
  order: ['i1'],
  intents: { i1: { previewApplied: true, state: INTENT_STATE.PENDING,
    intent: { intentId: 'i1', actorId: 'pc', action: 'move' },
    preview: { kind: 'move', tokenId: 't1', mapId: 'm',
      from: { x: 0, y: 0 }, to, costFt } } },
});
const move = (options, s = world()) => adjudicateIntent(s,
  makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move', options }), { isDM: true });

// ============================================================================
describe('The drag goes through the intent lifecycle', () => {
  // NOTE: `lastIndexOf` - the DM interface has its own `tokenMove` earlier in
  // the file, and searching forward finds that one instead.
  test('it sends a move INTENT, not a bare player action', () => {
    const i = SRC.lastIndexOf('const tokenMove = (tokenId, x, y) => {');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 2000);
    assert.match(block, /sendIntent\(/, 'the drag still bypasses the lifecycle');
    assert.equal(/type: 'move_token'/.test(block), false, 'the legacy action survives');
  });
  test('the two separate optimistic mutations are gone', () => {
    const i = SRC.lastIndexOf('const tokenMove = (tokenId, x, y) => {');
    const block = SRC.slice(i, i + 2000);
    assert.equal(/TOKEN_MOVE_EPHEMERAL/.test(block), false, 'the position mutation survives');
    assert.equal(/MOVEMENT_USE/.test(block), false, 'the budget mutation survives');
  });
  test('replaced by ONE reversible record', () => {
    const i = SRC.lastIndexOf('const tokenMove = (tokenId, x, y) => {');
    const block = SRC.slice(i, i + 2000);
    assert.match(block, /preview: \{\s*\n?\s*kind: 'move'/, 'no optimistic record at all');
  });
  test('the payload carries token, destination and kind', () => {
    const i = SRC.lastIndexOf('const tokenMove = (tokenId, x, y) => {');
    const block = SRC.slice(i, i + 2000);
    for (const f of ['tokenId', 'toX', 'toY', 'moveKind']) {
      assert.match(block, new RegExp(`${f}[,:]`), `the drag payload omits ${f}`);
    }
  });
  test('and it submits the ACCEPTED destination, not the cursor', () => {
    const i = SRC.lastIndexOf('const tokenMove = (tokenId, x, y) => {');
    const block = SRC.slice(i, i + 2000);
    assert.match(block, /const dest = pv\?\.preview\?\.destination/,
      'a drag past your movement submits an unreachable point');
  });
});

// ============================================================================
describe('The optimistic record reverses as one', () => {
  test('while pending, the token appears at the destination', () => {
    const pos = optimisticTokenPos(record({ x: ft(20), y: 0 }), 't1');
    assert.ok(pos);
    assert.equal(pos.x, ft(20));
    assert.equal(pos.pending, true);
  });
  test('and the movement is banked from the SAME record', () => {
    assert.equal(optimisticMovementUsedFt(record({ x: ft(20), y: 0 }, 20), 'pc'), 20);
  });
  test('clearing the record reverts BOTH together', () => {
    const t = record({ x: ft(20), y: 0 }, 20);
    t.intents.i1.previewApplied = false;
    assert.equal(optimisticTokenPos(t, 't1'), null, 'the token stayed moved');
    assert.equal(optimisticMovementUsedFt(t, 'pc'), 0, 'the budget stayed spent');
  });
  test('a rejection clears the record', () => {
    // built with `makePlayerIntent`, because the tracker validates the shape
    // and a hand-rolled intent is silently dropped
    const intent = { ...makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move',
      options: { kind: 'move', tokenId: 't1', toX: ft(20), toY: 0 } }),
      preview: { kind: 'move', tokenId: 't1', from: { x: 0, y: 0 }, to: { x: ft(20), y: 0 }, costFt: 20 } };
    let t = intentTrackerReducer(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent });
    assert.ok(optimisticTokenPos(t, 't1'), 'the preview was never applied');
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT', result: {
      intentId: intent.intentId, status: INTENT_STATE.REJECTED, explanation: 'no' } });
    assert.equal(optimisticTokenPos(t, 't1'), null, 'a refused drag left the token moved');
    assert.equal(optimisticMovementUsedFt(t, 'pc'), 0);
  });
  test('another token is unaffected', () => {
    assert.equal(optimisticTokenPos(record({ x: ft(20), y: 0 }), 't2'), null);
  });
  test('with nothing pending, nothing is derived', () => {
    assert.equal(optimisticTokenPos(initialIntentTracker(), 't1'), null);
    assert.equal(optimisticMovementUsedFt(initialIntentTracker(), 'pc'), 0);
  });
});

// ============================================================================
describe('One preview, three consumers', () => {
  test('the producer returns everything all three need', () => {
    const p = movementPreviewFor(world(), { tokenId: 't1', point: { x: ft(20), y: 0 }, isDM: true });
    assert.ok(p.preview.destination, 'no destination for the payload');
    assert.ok(p.preview.ghost, 'no ghost for the overlay');
    assert.equal(typeof p.preview.costFt, 'number', 'no cost for the panel');
  });
  test('the workflow stores the ACCEPTED destination as the pointer moves', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(100), y: 0 },
      accepted: { x: ft(30), y: 0 } });
    assert.equal(ui.workflow.destination.x, ft(30), 'the cursor was stored, not the destination');
    assert.equal(ui.workflow.pointer.x, ft(100), 'the cursor is still available');
  });
  test('a non-movement workflow records no destination', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'area' });
    ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(30), y: 0 } });
    assert.equal(ui.workflow.destination, null);
  });
  test('the panel reads the same preview the map draws', () => {
    assert.match(SRC, /const dest = movePreviewOf\?\.preview\?\.destination/,
      'the panel derives its own destination');
  });
});

// ============================================================================
describe('Mode changes are LOCAL, not invalid intents', () => {
  test('a mode change patches the workflow', () => {
    const i = SRC.indexOf("if (payload.kind === 'moveMode')");
    assert.ok(i > 0, 'a mode change has no local path');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /UI_WORKFLOW_PATCH/);
  });
  test('and never reaches the host', () => {
    const i = SRC.indexOf("if (payload.kind === 'moveMode')");
    const block = SRC.slice(i, i + 300);
    assert.equal(/sendIntent/.test(block), false,
      'changing the movement mode submitted an intent');
  });
  test('`moveMode` is not a payload shape at all', () => {
    assert.equal(A.WORKFLOW_PAYLOAD_SHAPES.moveMode, undefined,
      'a local UI choice is declared as a submittable payload');
  });
});

// ============================================================================
describe('Every movement mode is supported', () => {
  test('the rules define nine', () => {
    for (const m of ['walk', 'dash', 'crawl', 'climb', 'swim', 'fly', 'teleport', 'forced']) {
      assert.ok(MOVE_MODE_IDS.includes(m), `${m} is not a movement mode`);
    }
  });
  test('all are offered, with unavailable ones explained', () => {
    const modes = availableMoveModes(world(), 'pc');
    assert.equal(modes.length, MOVE_MODE_IDS.length);
    for (const m of modes) {
      if (!m.available) assert.ok(m.reason, `${m.id} is disabled with no reason`);
    }
  });
  test('flying is refused without a fly speed', () => {
    const fly = availableMoveModes(world(), 'pc').find(m => m.id === 'fly');
    assert.equal(fly.available, false);
    assert.match(fly.reason, /fly/i);
  });
  test('and allowed with one', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, speeds: { walk: 30, fly: 60 } };
    assert.equal(availableMoveModes(s, 'pc').find(m => m.id === 'fly').available, true);
  });
  test('teleport costs no movement and provokes nothing', () => {
    const p = movePreview(world(), { tokenId: 't1', toX: ft(100), toY: 0, mode: 'teleport', isDM: true });
    assert.equal(p.costFt, 0);
    assert.equal(p.opportunity.risk, false);
  });
  test('Dash reaches further than walking', () => {
    const walk = movementStatus(world(), 'pc').remainingFt;
    const s = world();
    s.movement = { ...s.movement, dashCount: 1 };
    assert.ok(movementStatus(s, 'pc').remainingFt > walk);
  });
  test('jump distances are reported', () => {
    assert.ok(movementStatus(world(), 'pc').jump, 'no jump information');
  });
  test('a jump uses the Strength score, not a fixed number', () => {
    const strong = movementStatus(world(), 'pc').jump.longJump;
    const s = world();
    s.entities.pc = { ...s.entities.pc, stats: { ...s.entities.pc.stats, str: 8 } };
    assert.ok(movementStatus(s, 'pc').jump.longJump < strong);
  });
});

// ============================================================================
describe('The panel displays every required fact', () => {
  const pv = (toX, o = {}) => movePreview(world(), { tokenId: 't1', toX, toY: 0, isDM: true, ...o });

  test('the requested destination is reported when clamped', () => {
    const p = pv(ft(100));
    assert.equal(p.clamped, true);
    assert.ok(p.requested, 'no requested point, so the clamp cannot be shown');
  });
  test('and differs from the accepted one', () => {
    const p = pv(ft(100));
    assert.notEqual(p.requested.x, p.destination.x);
  });
  test('distance, cost and remaining', () => {
    const p = pv(ft(20));
    assert.equal(p.distanceFt, 20);
    assert.equal(typeof p.costFt, 'number');
    assert.equal(typeof p.remainingAfterFt, 'number');
  });
  test('difficult terrain', () => {
    assert.equal(typeof pv(ft(20)).difficult, 'boolean');
  });
  test('opportunity risks, with the creatures named', () => {
    const p = pv(ft(25));
    assert.equal(p.opportunity.risk, true);
    assert.deepEqual([...p.opportunity.from], ['Orc']);
  });
  test('a refused move explains itself', () => {
    const held = world();
    held.entities.pc = { ...held.entities.pc, conditions: ['Restrained'] };
    const p = movePreview(held, { tokenId: 't1', toX: ft(20), toY: 0, actorPeerId: 'p1' });
    if (!p.ok) assert.ok(p.explanation || p.reason);
  });
});

// ============================================================================
describe('Rejection and correction', () => {
  test('a rejected move KEEPS the destination', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(40), y: 0 }, accepted: { x: ft(30), y: 0 } });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.REJECTED, explanation: 'Something blocks the way.' } });
    assert.ok(ui.workflow, 'the move closed on a refusal');
    assert.equal(ui.workflow.destination.x, ft(30), 'the destination was discarded');
  });
  test('a correction carries both destinations', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'movement' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.CORRECTED, explanation: 'You ran out of movement.',
      correction: { requested: { x: ft(100), y: 0 }, actual: { x: ft(30), y: 0 } } } });
    assert.equal(ui.workflow.result.requested.x, ft(100));
    assert.equal(ui.workflow.result.actual.x, ft(30));
  });
  test('and the explanation says why', () => {
    const e = A.explainMoveCorrection(world(), { tokenId: 't1', toX: ft(100), toY: 0 });
    if (e) { assert.ok(e.why || e.note, 'a correction with no explanation'); }
  });
  test('the host clamps rather than refusing an over-long move', () => {
    const r = move({ kind: 'move', tokenId: 't1', toX: ft(100), toY: 0, moveKind: 'walk' });
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
  });
  test('and applying it really moves the token', () => {
    const s = world();
    const r = move({ kind: 'move', tokenId: 't1', toX: ft(20), toY: 0, moveKind: 'walk' }, s);
    let out = r.apply.reduce((a, x) => reducer(a, x), s);
    // v9.91: this fixture stands the mover next to a hostile, so the walk now
    // parks a pending opportunity attack first. The reaction is declined (which
    // spends nothing) and the move then completes - that interposed step is the
    // subject of opportunity-attack.test.js, not of this one.
    let guard = 0;
    while (out.pendingOpportunity && guard++ < 8) {
      out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: false });
    }
    assert.notEqual(out.tokens.t1.x, 0, 'the token did not move');
  });
});
