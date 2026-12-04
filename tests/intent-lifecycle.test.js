'use strict';
// ============================================================================
// PLAYER INTENT LIFECYCLE (v9.10)
// ----------------------------------------------------------------------------
// One lifecycle for every player-initiated action. The invariant that matters
// most is negative: **a success is never announced before acceptance.** The
// notification block asserts that directly.
//
// Coverage per the brief: acceptance, rejection, correction, duplicate
// submission, cancellation, timeout, reconnect and host change.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  INTENT_PROTOCOL_VERSION, TRANSACTION_VERSIONS, INTENT_ACTIONS, INTENT_STATE,
  INTENT_TIMEOUT_MS, IRREVERSIBLE_ACTIONS,
  makePlayerIntent, validateIntentShape, makeIntentResult,
  acceptIntent, rejectIntent, correctIntent,
  makeIntentLedger, ledgerRemember, ledgerLookup, isDuplicateIntent,
  canCancelIntent, intentIsIrreversible,
  initialIntentTracker, intentTrackerReducer, pendingIntents, settledIntents,
  intentRecord, activePreviewFor, intentNotification,
  adjudicateIntent, processIntent, reducer, spellSlotsMaxFor, PX_PER_FOOT,
} = loadApp();

const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 30 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  spellSlotsUsed: {}, hitDicePools: [{ sides: 6, max: 5, used: 0 }],
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
// a campaign where p1 controls pc, standing on a map
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: PC(), ...(over.entities || {}) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], pendingRequests: {},
  initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const intent = (o = {}) => makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'hp', options: { delta: -5 }, ...o });
const run = (...actions) => actions.reduce((t, a) => intentTrackerReducer(t, a), initialIntentTracker());

// ============================================================================
describe('Intent shape', () => {
  test('an intent carries everything the brief requires', () => {
    const i = makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      targets: ['orc'], options: { spellId: 's1' }, expectedCosts: { slotLevel: 1 },
      preview: { ghost: true } });
    for (const k of ['intentId', 'actorId', 'userId', 'action', 'targets', 'options',
      'expectedCosts', 'clientTs', 'txVersion', 'preview']) {
      assert.ok(k in i, `missing ${k}`);
    }
    assert.equal(i.txVersion, TRANSACTION_VERSIONS.spell);
    assert.equal(i.protocolVersion, INTENT_PROTOCOL_VERSION);
  });
  test('ids are unique', () => {
    assert.notEqual(makePlayerIntent({ actorId: 'a', userId: 'u', action: 'hp' }).intentId,
      makePlayerIntent({ actorId: 'a', userId: 'u', action: 'hp' }).intentId);
  });
  test('a single target is normalised to a list', () => {
    assert.deepEqual([...makePlayerIntent({ actorId: 'a', userId: 'u', action: 'hp', targets: 'orc' }).targets], ['orc']);
  });
  test('validation catches every missing field', () => {
    assert.match(validateIntentShape(null).reason, /not an intent/);
    assert.match(validateIntentShape({ ...intent(), actorId: null }).reason, /actor/);
    assert.match(validateIntentShape({ ...intent(), userId: null }).reason, /user/);
    assert.match(validateIntentShape({ ...intent(), action: 'teleport-home' }).reason, /unknown action/);
    assert.match(validateIntentShape({ ...intent(), protocolVersion: 99 }).reason, /protocol version/);
  });
  test('every action type has a transaction version', () => {
    for (const a of INTENT_ACTIONS) assert.ok(Number.isFinite(TRANSACTION_VERSIONS[a]), a);
  });
});

// ============================================================================
describe('Acceptance', () => {
  test('a legal HP change is accepted with an authoritative outcome', () => {
    const { result, apply } = adjudicateIntent(world(), intent());
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(result.outcome.delta, -5);
    assert.equal(result.resourcesSpent.hp, -5);
    assert.equal(apply.length, 1);
    assert.equal(apply[0].type, 'ENTITY_HP_ADJUST');
  });
  test('the result carries an explanation and a log entry', () => {
    const { result } = adjudicateIntent(world(), intent());
    assert.match(result.explanation, /takes 5 damage/);
    assert.ok(result.logEntry?.text);
    assert.ok(Number.isFinite(result.hostTs));
  });
  test('applying the actions produces the stated outcome', () => {
    const w = world();
    const { apply } = adjudicateIntent(w, intent());
    const out = apply.reduce((s, a) => reducer(s, a), w);
    assert.equal(out.entities.pc.hp.current, 25);
  });
  test('a spell that has a slot is accepted and spends it', () => {
    const w = world();
    const i = intent({ action: 'spell', options: { spellId: 's1', spellName: 'Magic Missile' }, expectedCosts: { slotLevel: 1 } });
    const { result, apply } = adjudicateIntent(w, i);
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(result.resourcesSpent.slotLevel, 1);
    const out = apply.reduce((s, a) => reducer(s, a), w);
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1);
  });
  test('a rest is accepted', () => {
    const { result, apply } = adjudicateIntent(world(), intent({ action: 'rest', options: { kind: 'short' } }));
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(apply[0].type, 'SHORT_REST');
  });
  test('a legal condition is accepted', () => {
    const { result } = adjudicateIntent(world(), intent({ action: 'condition', options: { condition: 'Prone' } }));
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
  });
});

// ============================================================================
describe('Rejection', () => {
  test('an unowned creature is refused', () => {
    const { result, apply } = adjudicateIntent(world(), intent({ userId: 'p9' }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /do not control/);
    isEmpty(apply, 'nothing is applied on rejection');
  });
  test('an unknown creature is refused', () => {
    assert.equal(adjudicateIntent(world(), intent({ actorId: 'ghost' })).result.status, INTENT_STATE.REJECTED);
  });
  test('a malformed intent is refused before anything else', () => {
    const { result } = adjudicateIntent(world(), { ...intent(), action: 'nonsense' });
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /unknown action/);
  });
  test('casting without the slot is refused with the reason', () => {
    const max = spellSlotsMaxFor(PC())[1];
    const w = world({ entities: { pc: PC({ spellSlotsUsed: { 1: max } }) } });
    const { result, apply } = adjudicateIntent(w, intent({ action: 'spell', expectedCosts: { slotLevel: 1 }, options: {} }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /no level 1 slots left/);
    isEmpty(apply);
  });
  test('an implausible HP swing is refused', () => {
    const { result } = adjudicateIntent(world(), intent({ options: { delta: -999999 } }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
  });
  test('an unknown condition is refused', () => {
    const { result } = adjudicateIntent(world(), intent({ action: 'condition', options: { condition: 'Invincible' } }));
    assert.equal(result.status, INTENT_STATE.REJECTED);
  });
  test('a rejection rolls the optimistic preview back', () => {
    const i = intent({ preview: { hp: 25 } });
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: rejectIntent(i.intentId, 'no') });
    assert.equal(intentRecord(t, i.intentId).previewApplied, false);
    assert.equal(activePreviewFor(t, 'pc'), null);
  });
});

// ============================================================================
describe('Correction', () => {
  test('a move beyond the budget is CORRECTED, not rejected', () => {
    const w = world();
    const i = intent({ action: 'move', options: { tokenId: 't1', toX: 500 * PX, toY: 0 } });
    const { result, apply } = adjudicateIntent(w, i);
    assert.equal(result.status, INTENT_STATE.CORRECTED);
    assert.ok(apply.length, 'the corrected move is still applied');
  });
  test('the correction records both what was asked and what happened', () => {
    const i = intent({ action: 'move', options: { tokenId: 't1', toX: 500 * PX, toY: 0 } });
    const { result } = adjudicateIntent(world(), i);
    assert.ok(result.correction.requested);
    assert.ok(result.correction.actual);
    assert.notEqual(result.correction.actual.x, result.correction.requested.x);
    assert.match(result.explanation, /as far as your speed allowed/);
  });
  test('a move within the budget is accepted unchanged', () => {
    const i = intent({ action: 'move', options: { tokenId: 't1', toX: 10 * PX, toY: 0 } });
    const { result } = adjudicateIntent(world(), i);
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
  });
  test('a partly-refused sheet edit is CORRECTED with what was kept', () => {
    const i = intent({ action: 'edit', options: { sheetMode: 'edit', patch: { name: 'Wren the Bold', immune: 'fire' } } });
    const { result, apply } = adjudicateIntent(world(), i);
    assert.equal(result.status, INTENT_STATE.CORRECTED);
    assert.deepEqual([...result.correction.actual], ['name']);
    assert.equal('immune' in apply[0].patch, false);
  });
  test('a wholly-refused edit is REJECTED', () => {
    const i = intent({ action: 'edit', options: { sheetMode: 'edit', patch: { immune: 'fire' } } });
    assert.equal(adjudicateIntent(world(), i).result.status, INTENT_STATE.REJECTED);
  });
  test('a fully-legal edit is accepted', () => {
    const i = intent({ action: 'edit', options: { sheetMode: 'edit', patch: { name: 'Wren' } } });
    assert.equal(adjudicateIntent(world(), i).result.status, INTENT_STATE.ACCEPTED);
  });
  test('a version mismatch is flagged so the UI can explain the surprise', () => {
    const i = { ...intent(), txVersion: 999 };
    assert.equal(adjudicateIntent(world(), i).result.versionMismatch, true);
  });
});

// ============================================================================
describe('Duplicate submission', () => {
  test('a repeated intent replays the original result and applies nothing', () => {
    const w = world();
    const i = intent();
    const first = processIntent(w, i, makeIntentLedger());
    assert.equal(first.duplicate, false);
    assert.equal(first.apply.length, 1);
    const second = processIntent(w, i, first.ledger);
    assert.equal(second.duplicate, true);
    isEmpty(second.apply, 'the effect is not applied twice');
    assert.equal(second.result.replayed, true);
    assert.equal(second.result.status, first.result.status);
  });
  test('a double-tap cannot double-spend a slot', () => {
    const w = world();
    const i = intent({ action: 'spell', expectedCosts: { slotLevel: 1 }, options: {} });
    let ledger = makeIntentLedger();
    let state = w;
    for (let n = 0; n < 3; n++) {
      const r = processIntent(state, i, ledger);
      ledger = r.ledger;
      state = r.apply.reduce((s, a) => reducer(s, a), state);
    }
    assert.equal(state.entities.pc.spellSlotsUsed[1], 1, 'spent once, not three times');
  });
  test('the ledger reports what it has seen', () => {
    const l = ledgerRemember(makeIntentLedger(), 'int_1', acceptIntent('int_1'));
    assert.equal(isDuplicateIntent(l, 'int_1'), true);
    assert.equal(isDuplicateIntent(l, 'int_2'), false);
    assert.equal(ledgerLookup(l, 'int_1').status, INTENT_STATE.ACCEPTED);
  });
  test('the ledger is bounded and evicts oldest first', () => {
    let l = makeIntentLedger();
    for (let n = 0; n < 12; n++) l = ledgerRemember(l, `i${n}`, acceptIntent(`i${n}`), 10);
    assert.equal(l.order.length, 10);
    assert.equal(isDuplicateIntent(l, 'i0'), false, 'evicted');
    assert.equal(isDuplicateIntent(l, 'i11'), true);
  });
  test('the tracker refuses to create a second record for the same id', () => {
    const i = intent();
    const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_SUBMIT', intent: i });
    assert.equal(t.order.length, 1);
  });
  test('a second result for a settled intent is ignored', () => {
    const i = intent();
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: acceptIntent(i.intentId, { explanation: 'first' }) },
      { type: 'INTENT_RESULT', result: rejectIntent(i.intentId, 'second') });
    assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.ACCEPTED);
    assert.equal(intentRecord(t, i.intentId).explanation, 'first');
  });
});

// ============================================================================
describe('Cancellation', () => {
  test('a draft may always be cancelled', () => {
    assert.equal(canCancelIntent({ state: INTENT_STATE.DRAFT }).ok, true);
  });
  test('a pending reversible intent may be cancelled', () => {
    const i = intent({ action: 'move' });
    const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId });
    assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.CANCELLED);
  });
  test('an irreversible action cannot be cancelled once sent', () => {
    // asserted against a LITERAL list, not against IRREVERSIBLE_ACTIONS itself -
    // looping over the set would pass vacuously if the set were emptied
    const expected = ['attack', 'spell', 'rest'];
    assert.deepEqual([...IRREVERSIBLE_ACTIONS].sort(), [...expected].sort(),
      'the irreversible set is exactly these three');
    for (const a of expected) {
      assert.equal(intentIsIrreversible({ action: a }), true, a);
      const i = intent({ action: a, options: { kind: 'short' }, expectedCosts: {} });
      const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId });
      assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.PENDING, `${a} should not cancel`);
    }
  });
  test('a reversible action IS cancellable, so the distinction is real', () => {
    for (const a of ['move', 'edit', 'hp']) {
      assert.equal(intentIsIrreversible({ action: a }), false, a);
      const i = intent({ action: a, options: { tokenId: 't1' } });
      const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId });
      assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.CANCELLED, a);
    }
  });
  test('a committed intent cannot be cancelled', () => {
    const r = canCancelIntent({ state: INTENT_STATE.PENDING, committed: true });
    assert.equal(r.ok, false);
    assert.match(r.reason, /already applied/);
  });
  test('a settled intent cannot be cancelled', () => {
    const r = canCancelIntent({ state: INTENT_STATE.ACCEPTED });
    assert.equal(r.ok, false);
    assert.match(r.reason, /already accepted/);
  });
  test('cancelling rolls the preview back', () => {
    const i = intent({ action: 'move', preview: { x: 100 } });
    const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_CANCEL', intentId: i.intentId });
    assert.equal(activePreviewFor(t, 'pc'), null);
  });
});

// ============================================================================
describe('Timeout', () => {
  test('a pending intent expires after the TTL, with a visible status', () => {
    const i = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: i });
    t = intentTrackerReducer(t, { type: 'INTENT_TIMEOUT', now: Date.now() + INTENT_TIMEOUT_MS + 1 });
    const rec = intentRecord(t, i.intentId);
    assert.equal(rec.state, INTENT_STATE.EXPIRED);
    assert.match(rec.explanation, /did not respond/);
    assert.equal(intentNotification(rec).tone, 'warning');
  });
  test('a fresh intent does not expire', () => {
    const i = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: i });
    t = intentTrackerReducer(t, { type: 'INTENT_TIMEOUT', now: Date.now() + 100 });
    assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.PENDING);
  });
  test('expiry rolls the preview back - nothing was applied', () => {
    const i = intent({ preview: { hp: 25 } });
    let t = run({ type: 'INTENT_SUBMIT', intent: i });
    t = intentTrackerReducer(t, { type: 'INTENT_TIMEOUT', now: Date.now() + 99999 });
    assert.equal(activePreviewFor(t, 'pc'), null);
  });
  test('a settled intent is not re-expired', () => {
    const i = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: acceptIntent(i.intentId) });
    t = intentTrackerReducer(t, { type: 'INTENT_TIMEOUT', now: Date.now() + 99999 });
    assert.equal(intentRecord(t, i.intentId).state, INTENT_STATE.ACCEPTED);
  });
});

// ============================================================================
describe('Reconnect and host change', () => {
  test('pending intents are re-sent, settled ones are not', () => {
    const a = intent(), b = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: a }, { type: 'INTENT_SUBMIT', intent: b },
      { type: 'INTENT_RESULT', result: acceptIntent(b.intentId) });
    t = intentTrackerReducer(t, { type: 'INTENT_RESEND_PENDING' });
    assert.equal(intentRecord(t, a.intentId).resends, 1);
    assert.equal(intentRecord(t, b.intentId).resends ?? 0, 0, 'a settled intent is not re-sent');
  });
  test('a resend restarts the timeout clock', () => {
    const i = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: i });
    const before = intentRecord(t, i.intentId).sentTs;
    t = intentTrackerReducer(t, { type: 'INTENT_RESEND_PENDING' });
    assert.ok(intentRecord(t, i.intentId).sentTs >= before);
  });
  test('a new host answering a re-sent intent is safe - the ledger dedupes', () => {
    const w = world();
    const i = intent();
    // the old host processed it and the reply was lost
    const first = processIntent(w, i, makeIntentLedger());
    const applied = first.apply.reduce((s, a) => reducer(s, a), w);
    // the client re-sends to a NEW host, which has the migrated ledger
    const second = processIntent(applied, i, first.ledger);
    assert.equal(second.duplicate, true);
    isEmpty(second.apply, 'not applied a second time');
    assert.equal(applied.entities.pc.hp.current, 25);
  });
  test('a NEW host with no ledger would re-apply - which is why the ledger must migrate', () => {
    const w = world();
    const i = intent();
    const first = processIntent(w, i, makeIntentLedger());
    let state = first.apply.reduce((s, a) => reducer(s, a), w);
    const fresh = processIntent(state, i, makeIntentLedger());   // ledger LOST
    state = fresh.apply.reduce((s, a) => reducer(s, a), state);
    assert.equal(state.entities.pc.hp.current, 20, 'documents the hazard the ledger prevents');
  });
  test('the tracker survives a result arriving for an unknown intent', () => {
    const t = run({ type: 'INTENT_RESULT', result: acceptIntent('int_never_sent') });
    assert.equal(t.order.length, 0);
  });
  test('settled intents can be cleared without disturbing pending ones', () => {
    const a = intent(), b = intent();
    let t = run({ type: 'INTENT_SUBMIT', intent: a }, { type: 'INTENT_SUBMIT', intent: b },
      { type: 'INTENT_RESULT', result: acceptIntent(b.intentId) });
    t = intentTrackerReducer(t, { type: 'INTENT_CLEAR_SETTLED' });
    assert.equal(pendingIntents(t).length, 1);
    assert.equal(settledIntents(t).length, 0);
  });
});

// ============================================================================
describe('Notifications never claim success early', () => {
  test('a pending intent shows a PENDING state, never a success', () => {
    const i = intent();
    const t = run({ type: 'INTENT_SUBMIT', intent: i });
    const n = intentNotification(intentRecord(t, i.intentId));
    assert.equal(n.tone, 'pending');
    assert.notEqual(n.tone, 'success');
    assert.equal(n.dismissible, false, 'it cannot be dismissed while in flight');
  });
  test('success appears ONLY after acceptance', () => {
    const i = intent();
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: acceptIntent(i.intentId, { explanation: 'Moved.' }) });
    assert.equal(intentNotification(intentRecord(t, i.intentId)).tone, 'success');
  });
  test('no lifecycle state other than accepted yields a success tone', () => {
    for (const state of Object.values(INTENT_STATE)) {
      const n = intentNotification({ state });
      if (state === INTENT_STATE.ACCEPTED) assert.equal(n.tone, 'success');
      else if (n) assert.notEqual(n.tone, 'success', state);
    }
  });
  test('a correction is distinguishable from a plain success', () => {
    const i = intent({ action: 'move' });
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: correctIntent(i.intentId, {
        requested: { x: 500 }, actual: { x: 300 }, explanation: 'You moved as far as your speed allowed.' }) });
    const n = intentNotification(intentRecord(t, i.intentId));
    assert.equal(n.tone, 'corrected');
    assert.ok(n.correction, 'the UI can show what changed');
    assert.equal(n.correction.requested.x, 500);
    assert.equal(n.correction.actual.x, 300);
  });
  test('a rejection explains why', () => {
    const i = intent();
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: rejectIntent(i.intentId, 'no level 1 slots left') });
    const n = intentNotification(intentRecord(t, i.intentId));
    assert.equal(n.tone, 'error');
    assert.match(n.text, /no level 1 slots left/);
  });
  test('an expired intent has a visible status of its own', () => {
    const n = intentNotification({ state: INTENT_STATE.EXPIRED });
    assert.equal(n.tone, 'warning');
    assert.notEqual(n.tone, 'error', 'a timeout is not a refusal');
  });
  test('a draft shows nothing at all', () => {
    assert.equal(intentNotification({ state: INTENT_STATE.DRAFT }), null);
  });
});

// ============================================================================
describe('Optimistic preview', () => {
  test('a preview is applied while pending', () => {
    const i = intent({ preview: { hp: 25 } });
    const t = run({ type: 'INTENT_SUBMIT', intent: i });
    assert.deepEqual({ ...activePreviewFor(t, 'pc') }, { hp: 25 });
  });
  // v9.63: a REFUSAL rolls the preview back at once. An ACCEPTANCE does not -
  // the result arrives on its own message, ahead of the state broadcast that
  // carries the change, so dropping the preview here made every accepted move
  // snap back to its old position until the state caught up. The preview is
  // held until `INTENT_RECONCILE` sees the authoritative state agree.
  test('a REFUSAL drops the preview at once', () => {
    // there is no `expireIntent` helper - an expiry is a status on a result
    for (const make of [(id) => rejectIntent(id, 'no'),
      (id) => ({ intentId: id, status: INTENT_STATE.EXPIRED, explanation: 'no answer' })]) {
      const i = intent({ preview: { hp: 25 } });
      const t = run({ type: 'INTENT_SUBMIT', intent: i }, { type: 'INTENT_RESULT', result: make(i.intentId) });
      assert.equal(activePreviewFor(t, 'pc'), null, 'a refused preview was held');
    }
  });
  test('but an ACCEPTANCE holds it until the state catches up', () => {
    const i = intent({ preview: { hp: 25 } });
    const t = run({ type: 'INTENT_SUBMIT', intent: i },
      { type: 'INTENT_RESULT', result: acceptIntent(i.intentId) });
    assert.ok(activePreviewFor(t, 'pc'),
      'the preview was dropped before the authoritative state arrived - the token snaps back');
  });
  test('a preview belongs to its actor only', () => {
    const i = intent({ preview: { hp: 25 } });
    const t = run({ type: 'INTENT_SUBMIT', intent: i });
    assert.equal(activePreviewFor(t, 'someone-else'), null);
  });
  test('an intent with no preview contributes none', () => {
    const t = run({ type: 'INTENT_SUBMIT', intent: intent() });
    assert.equal(activePreviewFor(t, 'pc'), null);
  });
});

// ============================================================================
// v9.12: the lifecycle is now the TRANSPORT. These exercise the host handler
// end to end - the same code path the wire uses - rather than only the pure
// adjudicator.
describe('Wiring: host handling end to end', () => {
  // mirrors the host's onPlayerIntent: stamp the sender, process, apply
  function hostReceive(state, wireIntent, peerId, ledger) {
    const stamped = { ...wireIntent, userId: peerId };
    const r = processIntent(state, stamped, ledger, { isDM: false });
    const next = r.duplicate ? state : r.apply.reduce((s, a) => reducer(s, a), state);
    return { state: next, result: r.result, ledger: r.ledger, duplicate: r.duplicate };
  }

  test('the host stamps the sender - the wire cannot claim another user', () => {
    const w = world();
    // a modified client claims to be the DM's peer, or another player
    const forged = { ...intent(), userId: 'someone-else' };
    const out = hostReceive(w, forged, 'p1', makeIntentLedger());
    assert.equal(out.result.status, INTENT_STATE.ACCEPTED, 'stamped back to the real sender');
    // and the same forgery from a peer who owns nothing is refused
    const stranger = hostReceive(w, forged, 'p9', makeIntentLedger());
    assert.equal(stranger.result.status, INTENT_STATE.REJECTED);
  });
  test('a result is returned even for a duplicate, so a resend is answered', () => {
    const w = world();
    const i = intent();
    const first = hostReceive(w, i, 'p1', makeIntentLedger());
    const second = hostReceive(first.state, i, 'p1', first.ledger);
    assert.equal(second.duplicate, true);
    assert.ok(second.result, 'the client still learns the outcome');
    assert.equal(second.result.status, first.result.status);
    assert.equal(second.state.entities.pc.hp.current, first.state.entities.pc.hp.current);
  });
  test('a reconnect resend does not double-apply', () => {
    const w = world();
    const i = intent({ options: { delta: -10 } });
    let out = hostReceive(w, i, 'p1', makeIntentLedger());
    assert.equal(out.state.entities.pc.hp.current, 20);
    // connection drops before the result arrives; the client re-sends
    out = hostReceive(out.state, i, 'p1', out.ledger);
    assert.equal(out.state.entities.pc.hp.current, 20, 'still 20, not 10');
  });
  test('the client tracker settles on the returned result', () => {
    const w = world();
    const i = intent();
    const sent = run({ type: 'INTENT_SUBMIT', intent: i });
    assert.equal(intentRecord(sent, i.intentId).state, INTENT_STATE.PENDING);
    const { result } = hostReceive(w, i, 'p1', makeIntentLedger());
    const settled = intentTrackerReducer(sent, { type: 'INTENT_RESULT', result });
    assert.equal(intentRecord(settled, i.intentId).state, INTENT_STATE.ACCEPTED);
    assert.equal(intentNotification(intentRecord(settled, i.intentId)).tone, 'success');
  });
  test('a rejection reaches the client with its explanation intact', () => {
    const max = spellSlotsMaxFor(PC())[1];
    const w = world({ entities: { pc: PC({ spellSlotsUsed: { 1: max } }) } });
    const i = intent({ action: 'spell', expectedCosts: { slotLevel: 1 }, options: {} });
    const sent = run({ type: 'INTENT_SUBMIT', intent: i });
    const { result } = hostReceive(w, i, 'p1', makeIntentLedger());
    const settled = intentTrackerReducer(sent, { type: 'INTENT_RESULT', result });
    const n = intentNotification(intentRecord(settled, i.intentId));
    assert.equal(n.tone, 'error');
    assert.match(n.text, /no level 1 slots left/);
  });
  test('a correction round-trips with both sides of the change', () => {
    const w = world();
    const i = intent({ action: 'move', options: { tokenId: 't1', toX: 500 * PX, toY: 0 } });
    const sent = run({ type: 'INTENT_SUBMIT', intent: i, preview: { x: 500 * PX } });
    const { result } = hostReceive(w, i, 'p1', makeIntentLedger());
    const settled = intentTrackerReducer(sent, { type: 'INTENT_RESULT', result });
    const n = intentNotification(intentRecord(settled, i.intentId));
    assert.equal(n.tone, 'corrected');
    assert.ok(n.correction.requested && n.correction.actual);
  });
});

// ============================================================================
// v26.56: the player's tracker kept every intent of a session and walked all
// of them on each state change. It prunes settled records after every result,
// keeping the newest few and any whose preview is still on screen. (11ky)
describe('The intent tracker stays bounded', () => {
  test('keep: the newest settled survive, the pending always', () => {
    let t = initialIntentTracker();
    const ids = [];
    for (let k = 0; k < 6; k++) {
      const i = intent();
      ids.push(i.intentId);
      t = intentTrackerReducer(t, { type: 'INTENT_SUBMIT', intent: i });
      if (k < 5) t = intentTrackerReducer(t, { type: 'INTENT_RESULT', result: acceptIntent(i.intentId) });
    }
    t = intentTrackerReducer(t, { type: 'INTENT_CLEAR_SETTLED', keep: 2 });
    assert.deepEqual([...t.order], [ids[3], ids[4], ids[5]]);
  });
  test('a settled record whose preview still shows is kept', () => {
    const i = intent();
    let t = intentTrackerReducer(initialIntentTracker(), { type: 'INTENT_SUBMIT', intent: { ...i, preview: { kind: 'move', tokenId: 'tk', to: { x: 1, y: 1 } } } });
    t = intentTrackerReducer(t, { type: 'INTENT_RESULT', result: acceptIntent(i.intentId) });
    assert.equal(t.intents[i.intentId].previewApplied, true, 'fixture');
    t = intentTrackerReducer(t, { type: 'INTENT_CLEAR_SETTLED', keep: 0 });
    assert.equal(t.order.length, 1);
    // an explicit clear (no `keep`) drops it, as before
    assert.equal(intentTrackerReducer(t, { type: 'INTENT_CLEAR_SETTLED' }).order.length, 0);
  });
});
