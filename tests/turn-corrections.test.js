'use strict';
// ============================================================================
// TURN-RESOURCE CORRECTIONS (v9.14)
// ----------------------------------------------------------------------------
// Corrections bypass the validation that makes spending meaningful, so the
// tests focus on the guards: permission by campaign mode, a required reason,
// value bounds, the audit trail, undo limits, and - the multiplayer case - // a modified client that tries to self-authorise.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  CORRECTABLE_RESOURCES, CORRECTABLE_KEYS, CORRECTION_MODE, CORRECTION_MODES,
  CORRECTION_MODE_DEFAULT, correctionMode, canCorrectResource, readResourceValue,
  validateCorrectionValue, validateCorrectionReason, buildCorrection,
  formatCorrectionValue, describeCorrection, correctionUndoable, correctionTurnKey,
  correctionLog, correctionsFor, CORRECTION_REASON_MIN,
  reducer, makeDefaultState, migrateState, adjudicateIntent, processIntent,
  makePlayerIntent, makeIntentLedger, INTENT_STATE, attacksPerAction, applyLevelUp,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 1, actionTaken: 'Attack' },
  ...o,
});
const world = (entity = PC(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity, orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], correctionLog: [], pendingRequests: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 20, dashCount: 0 },
  ...over,
});
const modeWorld = (mode, entity = PC()) => world(entity, { playerPermissions: { turnCorrections: mode } });
const build = (state, o = {}) => buildCorrection(state, { entityId: 'pc', resource: 'action', value: false, reason: 'never spent it', ...o });

// ============================================================================
describe('Correctable resources', () => {
  test('all seven from the brief are correctable', () => {
    for (const k of ['action', 'bonus', 'reaction', 'freeInteraction', 'attacksMade', 'movementUsedFt', 'dashCount']) {
      assert.ok(CORRECTABLE_RESOURCES[k], k);
    }
    assert.equal(CORRECTABLE_KEYS.length, 7);
  });
  test('each declares a kind and a label', () => {
    for (const k of CORRECTABLE_KEYS) {
      const s = CORRECTABLE_RESOURCES[k];
      assert.ok(['slot', 'count'].includes(s.kind), k);
      assert.ok(s.label, k);
    }
  });
  test('current values are read from the right place', () => {
    const w = world();
    assert.equal(readResourceValue(w, 'pc', 'action'), true);
    assert.equal(readResourceValue(w, 'pc', 'attacksMade'), 1);
    assert.equal(readResourceValue(w, 'pc', 'movementUsedFt'), 20, 'from the shared movement transaction');
    assert.equal(readResourceValue(w, 'pc', 'dashCount'), 0);
  });
  test('movement reads 0 when the transaction belongs to someone else', () => {
    const w = world(PC(), { movement: { entityId: 'orc', mode: 'walk', usedFt: 40, dashCount: 0 } });
    assert.equal(readResourceValue(w, 'pc', 'movementUsedFt'), 0);
  });
});

// ============================================================================
describe('Permission modes', () => {
  test('the default is request', () => {
    assert.equal(CORRECTION_MODE_DEFAULT, CORRECTION_MODE.REQUEST);
    assert.equal(correctionMode(world()), 'request');
  });
  test('an unknown mode falls back to the default', () => {
    assert.equal(correctionMode(modeWorld('anarchy')), CORRECTION_MODE_DEFAULT);
  });

  test('DM-ONLY: the GM may apply', () => {
    const r = canCorrectResource(modeWorld(CORRECTION_MODE.DM_ONLY), { isDM: true, entityId: 'pc', resource: 'action' });
    assert.equal(r.ok, true);
    assert.equal(r.via, 'apply');
  });
  test('DM-ONLY: a player may not, and is told why', () => {
    const r = canCorrectResource(modeWorld(CORRECTION_MODE.DM_ONLY), { isDM: false, peerId: 'p1', entityId: 'pc', resource: 'action' });
    assert.equal(r.ok, false);
    assert.match(r.reason, /only the GM/);
  });

  test('REQUEST: a player may ask, not apply', () => {
    const r = canCorrectResource(modeWorld(CORRECTION_MODE.REQUEST), { isDM: false, peerId: 'p1', entityId: 'pc', resource: 'action' });
    assert.equal(r.ok, true);
    assert.equal(r.via, 'request');
    assert.match(r.reason, /GM will review/);
  });
  test('REQUEST: the GM still applies directly', () => {
    assert.equal(canCorrectResource(modeWorld(CORRECTION_MODE.REQUEST), { isDM: true, entityId: 'pc', resource: 'action' }).via, 'apply');
  });

  test('SELF: a player applies their own', () => {
    const r = canCorrectResource(modeWorld(CORRECTION_MODE.SELF), { isDM: false, peerId: 'p1', entityId: 'pc', resource: 'action' });
    assert.equal(r.ok, true);
    assert.equal(r.via, 'apply');
  });
  test('SELF does NOT extend to a creature you do not control', () => {
    const r = canCorrectResource(modeWorld(CORRECTION_MODE.SELF), { isDM: false, peerId: 'p1', entityId: 'orc', resource: 'action' });
    assert.equal(r.ok, false);
    assert.match(r.reason, /do not control/);
  });
  test('every mode refuses an unknown resource', () => {
    for (const m of CORRECTION_MODES) {
      const r = canCorrectResource(modeWorld(m), { isDM: true, entityId: 'pc', resource: 'luck' });
      assert.equal(r.ok, false, m);
    }
  });
});

// ============================================================================
describe('A reason is required', () => {
  test('an empty reason is refused', () => {
    const r = validateCorrectionReason('');
    assert.equal(r.ok, false);
    assert.match(r.reason, /reason is required/);
  });
  test('whitespace is not a reason', () => {
    assert.equal(validateCorrectionReason('   ').ok, false);
  });
  test('undefined is not a reason', () => {
    assert.equal(validateCorrectionReason(undefined).ok, false);
  });
  test('a too-short reason is refused', () => {
    assert.equal(validateCorrectionReason('x'.repeat(CORRECTION_REASON_MIN - 1)).ok, false);
  });
  test('a real reason is accepted and trimmed', () => {
    const r = validateCorrectionReason('  never spent it  ');
    assert.equal(r.ok, true);
    assert.equal(r.text, 'never spent it');
  });
  test('an over-long reason is truncated rather than refused', () => {
    const r = validateCorrectionReason('y'.repeat(500));
    assert.equal(r.ok, true);
    assert.equal(r.text.length, 200);
  });
  test('building without a reason fails', () => {
    assert.equal(build(world(), { reason: '' }).ok, false);
  });
});

// ============================================================================
describe('Invalid values are refused', () => {
  const w = () => world();
  test('negative attacks', () => {
    const r = validateCorrectionValue(w(), 'pc', 'attacksMade', -1);
    assert.equal(r.ok, false);
    assert.match(r.reason, /cannot be less than 0/);
  });
  test('more attacks than the character can make', () => {
    const r = validateCorrectionValue(w(), 'pc', 'attacksMade', 99);
    assert.equal(r.ok, false);
    assert.match(r.reason, /cannot exceed/);
  });
  test('the attack ceiling follows Extra Attack', () => {
    const f5 = applyLevelUp(PC(), { level: 5 });
    assert.equal(attacksPerAction(f5), 2);
    assert.equal(validateCorrectionValue(world(f5), 'pc', 'attacksMade', 2).ok, true);
    assert.equal(validateCorrectionValue(world(f5), 'pc', 'attacksMade', 3).ok, false);
  });
  test('negative movement', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'movementUsedFt', -5).ok, false);
  });
  test('movement beyond a triple Dash', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'movementUsedFt', 5000).ok, false);
  });
  test('movement must move in 5-foot steps', () => {
    const r = validateCorrectionValue(w(), 'pc', 'movementUsedFt', 7);
    assert.equal(r.ok, false);
    assert.match(r.reason, /steps of 5/);
  });
  test('a fractional count', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'attacksMade', 1.5).ok, false);
  });
  test('a non-numeric count', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'attacksMade', 'lots').ok, false);
  });
  test('a slot must be boolean, not a number', () => {
    const r = validateCorrectionValue(w(), 'pc', 'action', 1);
    assert.equal(r.ok, false);
    assert.match(r.reason, /spent or not spent/);
  });
  test('a negative dash count', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'dashCount', -1).ok, false);
  });
  test('an implausible dash count', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'dashCount', 9).ok, false);
  });
  test('valid values pass', () => {
    assert.equal(validateCorrectionValue(w(), 'pc', 'action', false).ok, true);
    assert.equal(validateCorrectionValue(w(), 'pc', 'attacksMade', 0).ok, true);
    assert.equal(validateCorrectionValue(w(), 'pc', 'movementUsedFt', 15).ok, true);
    assert.equal(validateCorrectionValue(w(), 'pc', 'dashCount', 1).ok, true);
  });
  test('a correction to the value it already has is refused as pointless', () => {
    const r = build(world(), { value: true });  // action is already spent
    assert.equal(r.ok, false);
    assert.match(r.reason, /already/);
  });
});

// ============================================================================
describe('The audit trail', () => {
  test('a correction records old, new, user, reason and time', () => {
    const r = build(world(), { userId: 'p1', userName: 'Rowan' });
    assert.equal(r.ok, true);
    const c = r.correction;
    assert.equal(c.oldValue, true);
    assert.equal(c.newValue, false);
    assert.equal(c.userId, 'p1');
    assert.equal(c.userName, 'Rowan');
    assert.equal(c.reason, 'never spent it');
    assert.ok(Number.isFinite(c.ts));
    assert.ok(c.id);
  });
  test('applying it changes the value and appends to the log', () => {
    const w = world();
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction });
    assert.equal(out.entities.pc.economy.action, false);
    assert.equal(out.correctionLog.length, 1);
  });
  test('a movement correction writes the shared transaction', () => {
    const w = world();
    const c = build(w, { resource: 'movementUsedFt', value: 10, reason: 'miscounted the diagonal' }).correction;
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: c });
    assert.equal(out.movement.usedFt, 10);
  });
  test('the change is announced with who and why', () => {
    const w = world();
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w, { userName: 'Rowan' }).correction });
    const msg = out.chat.find(m => /Correction/.test(m.senderName));
    assert.match(msg.text, /Action: spent → available/);
    assert.match(msg.text, /Rowan/);
    assert.match(msg.text, /never spent it/);
  });
  test('the host RE-VALIDATES - a forged value is refused at apply time', () => {
    const w = world();
    const forged = { ...build(w).correction, newValue: 999, resource: 'attacksMade' };
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: forged });
    assert.equal(out.entities.pc.economy.attacksMade, 1, 'unchanged');
    assert.equal(out.chat.some(m => /refused/i.test(m.text)), true);
    isEmpty(out.correctionLog);
  });
  test('a forged reason is refused too', () => {
    const w = world();
    const forged = { ...build(w).correction, reason: '' };
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: forged });
    isEmpty(out.correctionLog);
  });
  test('the log is campaign state and survives migration', () => {
    const migrated = migrateState({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: {}, maps: {}, tokens: {} });
    assert.ok(Array.isArray(migrated.correctionLog));
    assert.ok(Array.isArray(makeDefaultState().correctionLog));
  });
  test('corrections can be listed per creature, newest first', () => {
    let w = world();
    w = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction });
    w = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w, { resource: 'attacksMade', value: 0, reason: 'double counted' }).correction });
    const list = correctionsFor(w, 'pc');
    assert.equal(list.length, 2);
    assert.equal(list[0].resource, 'attacksMade', 'newest first');
    isEmpty(correctionsFor(w, 'orc'));
  });
});

// ============================================================================
describe('Undo', () => {
  const applied = () => {
    const w = world();
    return reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction });
  };
  test('a correction can be undone, restoring the prior value', () => {
    const w = applied();
    const c = w.correctionLog[0];
    assert.equal(correctionUndoable(w, c).ok, true);
    const out = reducer(w, { type: 'CORRECTION_UNDO', correctionId: c.id });
    assert.equal(out.entities.pc.economy.action, true, 'the old value is back');
  });
  test('undo MARKS the entry rather than deleting it', () => {
    const w = applied();
    const out = reducer(w, { type: 'CORRECTION_UNDO', correctionId: w.correctionLog[0].id });
    assert.equal(out.correctionLog.length, 1, 'the record remains');
    assert.equal(out.correctionLog[0].undone, true);
    assert.ok(out.correctionLog[0].undoneTs);
  });
  test('undoing twice is refused', () => {
    let w = applied();
    w = reducer(w, { type: 'CORRECTION_UNDO', correctionId: w.correctionLog[0].id });
    const again = reducer(w, { type: 'CORRECTION_UNDO', correctionId: w.correctionLog[0].id });
    assert.equal(again.chat.some(m => /already undone/.test(m.text)), true);
  });
  test('an out-of-order undo is refused - the newer one must go first', () => {
    let w = world();
    w = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction });
    const first = w.correctionLog[0];
    w = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w, { value: true, reason: 'actually it was spent' }).correction });
    const chk = correctionUndoable(w, first);
    assert.equal(chk.ok, false);
    assert.match(chk.reason, /later correction/);
  });
  test('undo is refused once the turn has moved on', () => {
    const w = world(PC(), { initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 } });
    const applied2 = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction });
    assert.equal(correctionUndoable(applied2, applied2.correctionLog[0]).ok, true, 'same turn: fine');
    const moved = { ...applied2, initiative: { ...applied2.initiative, turn: 1 } };
    const chk = correctionUndoable(moved, moved.correctionLog[0]);
    assert.equal(chk.ok, false);
    assert.match(chk.reason, /turn has moved on/);
  });
  test('an unknown correction cannot be undone', () => {
    assert.equal(correctionUndoable(world(), { id: 'nope' }).ok, false);
  });
  test('the turn key distinguishes rounds and turns', () => {
    const a = correctionTurnKey({ initiative: { entries: [{}], turn: 0, round: 1 } });
    const b = correctionTurnKey({ initiative: { entries: [{}], turn: 0, round: 2 } });
    assert.notEqual(a, b);
    assert.equal(correctionTurnKey({}), 'no-combat');
  });
});

// ============================================================================
describe('Corrections travel as authoritative intents', () => {
  const intent = (o = {}) => makePlayerIntent({
    actorId: 'pc', userId: 'p1', action: 'correction',
    options: { resource: 'action', value: false, reason: 'never spent it', ...o },
  });

  test('a DM correction is applied', () => {
    const w = modeWorld(CORRECTION_MODE.DM_ONLY);
    const { result, apply } = adjudicateIntent(w, intent(), { isDM: true });
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(apply[0].type, 'CORRECTION_APPLY');
    const out = apply.reduce((s, a) => reducer(s, a), w);
    assert.equal(out.entities.pc.economy.action, false);
  });
  test('a player correction in SELF mode is applied', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result, apply } = adjudicateIntent(w, intent());
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(apply[0].type, 'CORRECTION_APPLY');
  });
  test('a player correction in REQUEST mode is QUEUED, not applied', () => {
    const w = modeWorld(CORRECTION_MODE.REQUEST);
    const { result, apply } = adjudicateIntent(w, intent());
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(result.outcome.queued, true);
    assert.equal(apply[0].type, 'REQUEST_ADD');
    assert.match(result.explanation, /sent to the GM/);
    const out = apply.reduce((s, a) => reducer(s, a), w);
    assert.equal(out.entities.pc.economy.action, true, 'not changed yet');
  });
  test('a player correction in DM-ONLY mode is REJECTED', () => {
    const w = modeWorld(CORRECTION_MODE.DM_ONLY);
    const { result, apply } = adjudicateIntent(w, intent());
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /only the GM/);
    isEmpty(apply);
  });
  test('an invalid value is rejected before any permission question matters', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result } = adjudicateIntent(w, intent({ resource: 'attacksMade', value: -3 }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /cannot be less than 0/);
  });
  test('a missing reason is rejected', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result } = adjudicateIntent(w, intent({ reason: '' }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /reason is required/);
  });
  test('a duplicate correction intent is not applied twice', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const i = intent();
    let ledger = makeIntentLedger();
    let state = w;
    for (let n = 0; n < 3; n++) {
      const r = processIntent(state, i, ledger, { isDM: false });
      ledger = r.ledger;
      state = r.apply.reduce((s, a) => reducer(s, a), state);
    }
    assert.equal(state.correctionLog.length, 1, 'logged once, not three times');
  });
});

// ============================================================================
describe('Multiplayer rejection', () => {
  // A modified client can send anything. These are the attempts that matter.
  const send = (w, o = {}, ctx = {}) => adjudicateIntent(w, makePlayerIntent({
    actorId: 'pc', userId: 'p1', action: 'correction',
    options: { resource: 'action', value: false, reason: 'trust me', ...o },
  }), ctx);

  test('a client cannot self-authorise by claiming a mode in the payload', () => {
    const w = modeWorld(CORRECTION_MODE.DM_ONLY);
    const { result } = send(w, { mode: 'self', isDM: true, authorised: true });
    assert.equal(result.status, INTENT_STATE.REJECTED, 'the HOST decides, not the payload');
  });
  test('a client cannot correct a creature it does not control', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result } = adjudicateIntent(w, makePlayerIntent({
      actorId: 'orc', userId: 'p1', action: 'correction',
      options: { resource: 'action', value: false, reason: 'mine now' } }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /do not control/);
  });
  test('an unclaimed peer is refused entirely', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result } = adjudicateIntent(w, makePlayerIntent({
      actorId: 'pc', userId: 'p9', action: 'correction',
      options: { resource: 'action', value: false, reason: 'hello' } }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
  });
  test('a client cannot correct a resource that is not correctable', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result } = send(w, { resource: 'hp' });
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /not a correctable resource/);
  });
  test('a client cannot grant itself unlimited attacks', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result, apply } = send(w, { resource: 'attacksMade', value: -50 });
    assert.equal(result.status, INTENT_STATE.REJECTED);
    isEmpty(apply);
  });
  test('a client cannot zero its movement to move again indefinitely - the value is bounded, and audited', () => {
    const w = modeWorld(CORRECTION_MODE.SELF);
    const { result, apply } = send(w, { resource: 'movementUsedFt', value: 0, reason: 'i did not move' });
    // this IS allowed in SELF mode - but it is recorded, which is the control
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    const out = apply.reduce((s, a) => reducer(s, a), w);
    assert.equal(out.correctionLog.length, 1);
    assert.equal(out.correctionLog[0].userId, 'p1', 'attributable');
    assert.equal(out.correctionLog[0].reason, 'i did not move');
  });
  test('and in REQUEST mode the same attempt reaches the GM instead', () => {
    const w = modeWorld(CORRECTION_MODE.REQUEST);
    const { apply } = send(w, { resource: 'movementUsedFt', value: 0, reason: 'i did not move' });
    assert.equal(apply[0].type, 'REQUEST_ADD');
    assert.equal(apply[0].request.kind, 'turn_correction');
  });
  test('the queued request carries the full correction for the GM to review', () => {
    const w = modeWorld(CORRECTION_MODE.REQUEST);
    const { apply } = send(w, { reason: 'reaction was never used' });
    const payload = apply[0].request.payload;
    assert.equal(payload.oldValue, true);
    assert.equal(payload.newValue, false);
    assert.equal(payload.reason, 'reaction was never used');
    assert.equal(payload.userId, 'p1');
  });
});

// ============================================================================
// v9.15: the GM review path. A queued correction must be reviewable - the GM
// needs to see the before/after and the player's reason - and accepting it must
// actually apply it.
describe('GM review of a queued correction', () => {
  const { requestSummary, REQUEST_STATUS, normalizeRequestStatus, requestStatusIsTerminal } = loadApp();
  const queued = () => {
    const w = modeWorld(CORRECTION_MODE.REQUEST);
    const { apply } = adjudicateIntent(w, makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'correction',
      options: { resource: 'action', value: false, reason: 'reaction was never used' } }));
    return { state: apply.reduce((s, a) => reducer(s, a), w), request: apply[0].request };
  };

  test('the request lands in the queue as a live request', () => {
    const { state, request } = queued();
    assert.equal(request.kind, 'turn_correction');
    assert.equal(requestStatusIsTerminal(normalizeRequestStatus(request.status)), false, 'it is awaiting review');
    assert.ok(state.pendingRequests[request.id]);
  });
  test('the summary shows the before/after, not a raw payload', () => {
    const { state, request } = queued();
    const s = requestSummary(state, state.pendingRequests[request.id]);
    assert.equal(s.title, 'Turn correction');
    assert.match(s.detail, /Wren/);
    assert.match(s.detail, /Action: spent → available/);
  });
  test('and surfaces the player\u2019s stated reason', () => {
    const { state, request } = queued();
    const s = requestSummary(state, state.pendingRequests[request.id]);
    assert.equal(s.because, 'reaction was never used');
  });
  test('a request kind with no reason has no `because` line', () => {
    const w = world();
    assert.equal(requestSummary(w, { kind: 'hp_change', payload: { delta: -3 } }).because, undefined);
  });
  test('accepting it APPLIES the correction', () => {
    const { state, request } = queued();
    const c = state.pendingRequests[request.id].payload;
    assert.equal(state.entities.pc.economy.action, true, 'not yet applied');
    const out = reducer(state, { type: 'CORRECTION_APPLY', correction: c });
    assert.equal(out.entities.pc.economy.action, false, 'now applied');
    assert.equal(out.correctionLog.length, 1);
  });
  test('the applied correction keeps the player as its author', () => {
    const { state, request } = queued();
    const out = reducer(state, { type: 'CORRECTION_APPLY', correction: state.pendingRequests[request.id].payload });
    assert.equal(out.correctionLog[0].userId, 'p1');
    assert.equal(out.correctionLog[0].reason, 'reaction was never used');
  });
  test('a STALE queued correction is refused rather than applied blindly', () => {
    // the player queues "action should be available", then spends it again
    // before the GM gets round to approving
    const { state, request } = queued();
    const moved = { ...state, entities: { ...state.entities,
      pc: { ...state.entities.pc, economy: { ...state.entities.pc.economy, action: false } } } };
    const out = reducer(moved, { type: 'CORRECTION_APPLY', correction: state.pendingRequests[request.id].payload });
    assert.equal(out.correctionLog.length, 0, 'not logged');
    assert.equal(out.chat.some(m => /is now available, not spent/.test(m.text)), true);
    assert.equal(out.chat.some(m => /Make the correction again/.test(m.text)), true);
  });
  test('the GM may force a stale correction through', () => {
    const { state, request } = queued();
    const moved = { ...state, entities: { ...state.entities,
      pc: { ...state.entities.pc, economy: { ...state.entities.pc.economy, attacksMade: 0 } } } };
    const c = { ...state.pendingRequests[request.id].payload, resource: 'attacksMade', oldValue: 1, newValue: 0 };
    const out = reducer(moved, { type: 'CORRECTION_APPLY', correction: c, force: true });
    assert.equal(out.correctionLog.length, 1);
  });
  test('a correction re-anchors its oldValue to what was actually there', () => {
    // so a later undo restores a value that really was current
    const w = modeWorld(CORRECTION_MODE.SELF);
    const c = { ...build(w).correction, oldValue: undefined };
    const out = reducer(w, { type: 'CORRECTION_APPLY', correction: c });
    assert.equal(out.correctionLog[0].oldValue, true, 'the live value, not the claimed one');
  });
  test('rejecting it leaves the resource alone', () => {
    const { state, request } = queued();
    const out = reducer(state, { type: 'REQUEST_RESOLVE', id: request.id, status: 'rejected' });
    assert.equal(out.entities.pc.economy.action, true, 'unchanged');
    assert.equal(out.correctionLog.length, 0);
    assert.equal(out.pendingRequests[request.id].status, 'rejected');
  });
  test('a timed-out correction expires rather than reading as refused', () => {
    const { state, request } = queued();
    const out = reducer(state, { type: 'REQUEST_RESOLVE', id: request.id, status: 'expired' });
    assert.equal(out.pendingRequests[request.id].status, 'expired');
    assert.equal(out.entities.pc.economy.action, true);
  });
});

// ============================================================================
// v9.15: a live bug found while wiring the review UI.
describe('Request status vocabulary is consistent', () => {
  const { normalizeRequestStatus, requestStatusIsTerminal, REQUEST_STATUS } = loadApp();

  test('a newly-created request is NOT the retired literal "pending"', () => {
    // v9.08 renamed 'pending' to 'submitted'; six UI filters were left comparing
    // against the old literal, so the GM's queue matched nothing at all
    assert.notEqual(REQUEST_STATUS.SUBMITTED, 'pending');
    assert.equal(REQUEST_STATUS.SUBMITTED, 'submitted');
  });
  test('the liveness test used by the UI matches a fresh request', () => {
    const fresh = { id: 'r', peerId: 'p1', kind: 'turn_correction', ts: Date.now(), status: REQUEST_STATUS.SUBMITTED };
    assert.equal(requestStatusIsTerminal(normalizeRequestStatus(fresh.status)), false, 'it must show in the queue');
  });
  test('and a legacy "pending" request too', () => {
    const legacy = { id: 'r', peerId: 'p1', kind: 'hp_change', ts: Date.now(), status: 'pending' };
    assert.equal(requestStatusIsTerminal(normalizeRequestStatus(legacy.status)), false);
  });
  test('but not a resolved one', () => {
    for (const st of ['accepted', 'rejected', 'corrected', 'cancelled', 'expired']) {
      assert.equal(requestStatusIsTerminal(normalizeRequestStatus(st)), true, st);
    }
  });
});

// ============================================================================
// v9.15: the queue's liveness filter, extracted so the bug that shipped stays
// covered. Six component-internal filters compared against the retired literal
// 'pending'; a rename silently emptied the GM's queue and nothing caught it.
describe('The GM review queue', () => {
  const { liveRequests, liveRequestsOfKind, REQUEST_STATUS } = loadApp();
  const reqs = {
    a: { id: 'a', peerId: 'p1', kind: 'turn_correction', ts: 3, status: REQUEST_STATUS.SUBMITTED },
    b: { id: 'b', peerId: 'p1', kind: 'hp_change', ts: 1, status: 'pending' },
    c: { id: 'c', peerId: 'p2', kind: 'stat_change', ts: 2, status: REQUEST_STATUS.SUBMITTED },
    d: { id: 'd', peerId: 'p1', kind: 'hp_change', ts: 4, status: 'accepted' },
    e: { id: 'e', peerId: 'p1', kind: 'hp_change', ts: 5, status: 'expired' },
  };

  test('a freshly-created request appears in the queue', () => {
    assert.equal(liveRequests(reqs).some(r => r.id === 'a'), true);
  });
  test('a legacy "pending" request appears too', () => {
    assert.equal(liveRequests(reqs).some(r => r.id === 'b'), true, 'old saves must not vanish');
  });
  test('resolved and expired requests do not', () => {
    const ids = liveRequests(reqs).map(r => r.id);
    assert.equal(ids.includes('d'), false);
    assert.equal(ids.includes('e'), false);
  });
  test('the queue is oldest-first, so nothing waits behind a newer ask', () => {
    assert.deepEqual(liveRequests(reqs).map(r => r.id), ['b', 'c', 'a']);
  });
  test('an empty or absent queue is handled', () => {
    isEmpty(liveRequests({}));
    isEmpty(liveRequests(null));
  });
  test('per-kind filtering is scoped to one peer', () => {
    const mine = liveRequestsOfKind(reqs, 'p1', 'hp_change');
    assert.equal(mine.length, 1);
    assert.equal(mine[0].id, 'b');
    isEmpty(liveRequestsOfKind(reqs, 'p3', 'hp_change'));
  });
  test('and takes an extra predicate', () => {
    const withStat = { ...reqs, f: { id: 'f', peerId: 'p1', kind: 'stat_change', ts: 6, status: 'submitted', payload: { stat: 'str' } } };
    assert.equal(liveRequestsOfKind(withStat, 'p1', 'stat_change', r => r.payload?.stat === 'str').length, 1);
    isEmpty(liveRequestsOfKind(withStat, 'p1', 'stat_change', r => r.payload?.stat === 'dex'));
  });
  test('a queued correction is found by the queue that renders it', () => {
    const w = modeWorld(CORRECTION_MODE.REQUEST);
    const { apply } = adjudicateIntent(w, makePlayerIntent({
      actorId: 'pc', userId: 'p1', action: 'correction',
      options: { resource: 'action', value: false, reason: 'never used it' } }));
    const state = apply.reduce((s, a) => reducer(s, a), w);
    const live = liveRequests(state.pendingRequests);
    assert.equal(live.length, 1, 'the GM can actually see it');
    assert.equal(live[0].kind, 'turn_correction');
  });
});

// ============================================================================
// v26.56: the DM's door to undo. CORRECTION_UNDO and its rules existed and
// nothing offered them; the token menu lists the corrections the DM may
// still undo on that creature. (CONTRACT 11ky)
describe('Undo from the DM\'s token menu', () => {
  const H = require('./load-app-render.js').loadRender();
  const A = loadApp();
  const undoable = (st) => H.get('undoableCorrectionsFor')(st, 'pc');
  const applied = () => { const w = world(); return reducer(w, { type: 'CORRECTION_APPLY', correction: build(w).correction }); };
  test('lists only what can still be undone, newest first', () => {
    let w = applied();
    assert.equal(undoable(w).length, 1);
    w = reducer(w, { type: 'CORRECTION_APPLY', correction: build(w, { resource: 'attacksMade', value: 0, reason: 'double counted' }).correction });
    assert.deepEqual([...undoable(w).map(c => c.resource)], ['attacksMade', 'action']);
    w = reducer(w, { type: 'CORRECTION_UNDO', correctionId: w.correctionLog[1].id });
    assert.deepEqual([...undoable(w).map(c => c.resource)], ['action']);
    // the turn moves on: nothing left to restore
    w = { ...w, initiative: { ...w.initiative, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 1 } };
    assert.equal(undoable(w).length, 0);
  });
  test('the menu offers each, and undoing one dispatches it', () => {
    const w = applied();
    const sent = [];
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    const tree = H.renderTree(H.get('TokenContextMenu'), { token: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 }, entity: w.entities.pc,
      x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {}, onOpenDetails: () => {}, onEditEntity: () => {}, onOpenSheet: () => {},
      corrections: undoable(w) });
    const b = tree.root.findAll(n => n.type === 'button', { deep: true }).find(x => /Undo:/.test(textOf(x)));
    assert.ok(b, 'no undo offered');
    H.act(() => b.props.onClick());
    tree.unmount();
    assert.deepEqual({ type: sent.at(-1).type, correctionId: sent.at(-1).correctionId }, { type: 'CORRECTION_UNDO', correctionId: w.correctionLog[0].id });
    assert.equal(reducer(w, sent.at(-1)).entities.pc.economy.action, true);
  });
  test('nothing to undo, nothing shown', () => {
    const tree = H.renderTree(H.get('TokenContextMenu'), { token: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 }, entity: world().entities.pc,
      x: 0, y: 0, dispatch: () => {}, onClose: () => {}, onOpenDetails: () => {}, onEditEntity: () => {}, onOpenSheet: () => {} });
    const n = tree.root.findAll(x => x.props?.['aria-label'] === 'Undo a correction', { deep: true }).length;
    tree.unmount();
    assert.equal(n, 0);
  });
});
