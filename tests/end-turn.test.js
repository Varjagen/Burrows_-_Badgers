'use strict';
// ============================================================================
// END TURN (v9.21)
// ----------------------------------------------------------------------------
// Ending a turn gives up everything unspent, so the control must SAY what is
// being given up - and then let the player do it anyway. The central assertion
// here is negative: no warning ever blocks.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  END_TURN_MODE, END_TURN_MODES, END_TURN_MODE_DEFAULT, endTurnMode,
  END_TURN_BINDING_DEFAULT, endTurnBinding, endTurnBindingLabel, endTurnBindingMatches,
  endTurnSummary, canShowEndTurn, endTurnPlan, alreadyEndedTurn,
  reducer, adjudicateIntent, makePlayerIntent, INTENT_STATE,
  initialPlayerUiState, playerUiReducer, initialPlayerUiPrefs,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = PC(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity, orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, scheduledEffects: [], turnEnd: null,
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const modeWorld = (mode, entity = PC(), over = {}) =>
  world(entity, { playerPermissions: { endTurn: mode }, ...over });
const endTurn = (s, o = {}) => reducer(s, { type: 'END_TURN', entityId: 'pc', peerId: 'p1', ...o });
const lastMsg = (s) => s.chat.at(-1)?.text || '';
const sum = (s, ui = null) => endTurnSummary(s, { entityId: 'pc', peerId: 'p1', ui });

// ============================================================================
describe('Visibility', () => {
  test('the control shows on your own turn', () => {
    assert.equal(canShowEndTurn(world(), { entityId: 'pc', peerId: 'p1' }).show, true);
  });
  test('and NOT on someone else\u2019s', () => {
    const s = world(PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    const v = canShowEndTurn(s, { entityId: 'pc', peerId: 'p1' });
    assert.equal(v.show, false);
    assert.match(v.reason, /waiting for Orc/);
  });
  test('nor out of combat', () => {
    const v = canShowEndTurn(world(PC(), { initiative: null }), { entityId: 'pc', peerId: 'p1' });
    assert.equal(v.show, false);
    assert.match(v.reason, /not in combat/);
  });
});

// ============================================================================
describe('The summary lists what is unspent', () => {
  test('a full turn warns about everything', () => {
    const w = sum(world()).warnings.map(x => x.id);
    for (const id of ['action', 'bonus', 'movement']) assert.ok(w.includes(id), `missing ${id}`);
  });
  test('a spent action is not warned about', () => {
    const spent = PC({ economy: { action: true, bonus: true, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: 'Dodge' } });
    const w = sum(world(spent)).warnings.map(x => x.id);
    assert.equal(w.includes('action'), false);
    assert.equal(w.includes('bonus'), false);
  });
  test('remaining movement is reported with its distance', () => {
    const s = world(PC(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 10, dashCount: 0 } });
    const mv = sum(s).warnings.find(x => x.id === 'movement');
    assert.match(mv.text, /20 ft/);
  });
  test('no movement left produces no warning', () => {
    const s = world(PC(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 30, dashCount: 0 } });
    assert.equal(sum(s).warnings.some(x => x.id === 'movement'), false);
  });
  test('remaining attacks are reported only mid-Attack', () => {
    const mid = PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 1, actionTaken: 'Attack' } });
    assert.equal(sum(world(mid)).warnings.some(x => x.id === 'attacks'), true);
    assert.equal(sum(world()).warnings.some(x => x.id === 'attacks'), false, 'not before attacking');
  });
  test('an unfinished target selection is reported', () => {
    const ui = playerUiReducer(initialPlayerUiState(), { type: 'UI_BEGIN_TARGETING', mode: 'spell' });
    const t = sum(world(), ui).warnings.find(x => x.id === 'targeting');
    assert.ok(t);
    assert.match(t.detail, /cancel it/);
  });
  test('a Ready with no trigger is reported as unfinished', () => {
    const readied = PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: 'Ready' } });
    const r = sum(world(readied)).warnings.find(x => x.id === 'ready');
    assert.ok(r);
    assert.match(r.detail, /wasted/);
  });
  test('a Ready WITH a trigger is not', () => {
    const readied = PC({ readied: { trigger: 'if it moves', response: 'I strike' },
      economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: 'Ready' } });
    assert.equal(sum(world(readied)).warnings.some(x => x.id === 'ready'), false);
  });
  test('pending GM requests are reported', () => {
    const s = world(PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', ts: Date.now(), status: 'submitted' } } });
    const r = sum(s).warnings.find(x => x.id === 'requests');
    assert.ok(r);
    assert.match(r.detail, /stay pending/);
  });
  test('a clean turn produces no warnings at all', () => {
    const done = PC({ economy: { action: true, bonus: true, reaction: false, freeInteraction: true, attacksMade: 0, actionTaken: 'Dodge' } });
    const s = world(done, { movement: { entityId: 'pc', mode: 'walk', usedFt: 30, dashCount: 0 } });
    isEmpty(sum(s).warnings);
  });
});

// ============================================================================
describe('Warnings never block', () => {
  test('no warning is marked blocking', () => {
    for (const w of sum(world()).warnings) assert.equal(w.blocking, false, w.id);
  });
  test('canEnd is true even with everything unspent', () => {
    const s = sum(world());
    assert.ok(s.warnings.length > 0, 'there are warnings');
    assert.equal(s.canEnd, true);
    isEmpty(s.blocking);
  });
  test('and the turn really does end', () => {
    const out = endTurn(modeWorld(END_TURN_MODE.DIRECT), { isDM: true });
    assert.equal(out.initiative.turn, 1, 'initiative advanced');
  });
  test('even with a pending request outstanding', () => {
    const s = modeWorld(END_TURN_MODE.DIRECT, PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'check', ts: Date.now(), status: 'submitted' } } });
    const out = endTurn(s, { isDM: true });
    assert.equal(out.initiative.turn, 1);
    assert.ok(out.pendingRequests.r1, 'the request survives the boundary');
  });
});

// ============================================================================
describe('Campaign modes', () => {
  test('the default is request', () => {
    assert.equal(END_TURN_MODE_DEFAULT, END_TURN_MODE.REQUEST);
    assert.equal(endTurnMode(world()), 'request');
  });
  test('an unknown mode falls back to the default', () => {
    assert.equal(endTurnMode(modeWorld('anarchy')), END_TURN_MODE_DEFAULT);
  });

  test('DIRECT advances initiative', () => {
    const out = endTurn(modeWorld(END_TURN_MODE.DIRECT));
    assert.equal(out.initiative.turn, 1);
    assert.match(lastMsg(out), /Orc is up/);
  });
  test('REQUEST queues for the GM and does NOT advance', () => {
    const out = endTurn(modeWorld(END_TURN_MODE.REQUEST));
    assert.equal(out.initiative.turn, 0, 'still their turn');
    const req = Object.values(out.pendingRequests).find(r => r.kind === 'end_turn');
    assert.ok(req, 'a request was queued');
    assert.match(lastMsg(out), /asks to end their turn/);
  });
  test('READY marks and does not advance', () => {
    const out = endTurn(modeWorld(END_TURN_MODE.READY));
    assert.equal(out.initiative.turn, 0);
    assert.equal(out.entities.pc.readyToEndTurn, true);
    isEmpty(Object.values(out.pendingRequests), 'no request is queued');
    assert.match(lastMsg(out), /ready to end their turn/);
  });
  test('the GM advances directly in every mode', () => {
    for (const mode of END_TURN_MODES) {
      const out = endTurn(modeWorld(mode), { isDM: true });
      assert.equal(out.initiative.turn, 1, mode);
    }
  });
  test('each mode describes itself for the UI', () => {
    for (const mode of END_TURN_MODES) {
      const p = endTurnPlan(modeWorld(mode), { entityId: 'pc', peerId: 'p1' });
      assert.equal(p.mode, mode);
      assert.ok(p.label && p.pendingLabel && p.note, mode);
    }
  });
  test('the three modes give three different labels', () => {
    const notes = END_TURN_MODES.map(m => endTurnPlan(modeWorld(m), { entityId: 'pc', peerId: 'p1' }).note);
    assert.equal(new Set(notes).size, 3);
  });
  test('the ready flag clears when the turn advances', () => {
    let out = endTurn(modeWorld(END_TURN_MODE.READY));
    assert.equal(out.entities.pc.readyToEndTurn, true);
    out = reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(out.entities.pc.readyToEndTurn, false);
  });
});

// ============================================================================
describe('Duplicate submissions', () => {
  test('a second End Turn in the same turn is refused', () => {
    let out = endTurn(modeWorld(END_TURN_MODE.READY));
    const before = JSON.stringify(out.entities);
    out = endTurn(out);
    assert.equal(JSON.stringify(out.entities), before, 'nothing changed');
    assert.match(lastMsg(out), /already ended this turn/);
  });
  test('a duplicate in REQUEST mode does not queue twice', () => {
    let out = endTurn(modeWorld(END_TURN_MODE.REQUEST));
    out = endTurn(out);
    assert.equal(Object.values(out.pendingRequests).filter(r => r.kind === 'end_turn').length, 1);
  });
  test('a duplicate in DIRECT mode does not advance twice', () => {
    let out = endTurn(modeWorld(END_TURN_MODE.DIRECT), { isDM: true });
    assert.equal(out.initiative.turn, 1);
    // the marker was cleared by the advance, but it is no longer this creature's
    // turn, so a resend is refused on that ground instead
    out = endTurn(out);
    assert.equal(out.initiative.turn, 1, 'not advanced a second time');
  });
  test('the marker is scoped to one turn', () => {
    let out = endTurn(modeWorld(END_TURN_MODE.READY));
    assert.equal(alreadyEndedTurn(out, 'pc'), true);
    out = reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(alreadyEndedTurn(out, 'pc'), false, 'a later turn can be ended');
  });
  test('a creature cannot end a turn that is not theirs', () => {
    const s = world(PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    const out = endTurn(s);
    assert.equal(out.initiative.turn, 0);
    assert.match(lastMsg(out), /not theirs/);
  });
});

// ============================================================================
describe('End-of-turn effects go through the scheduler', () => {
  const withEffect = () => modeWorld(END_TURN_MODE.DIRECT, PC(), {
    scheduledEffects: [{ id: 'fx1', trigger: 'casterEndTurn', casterId: 'pc',
      name: 'Searing Brand', targetIds: ['pc'], damage: { parts: [{ count: 1, sides: 4, flat: 0, type: 'Fire' }] } }],
  });
  const fired = (s) => s.chat.filter(m => /Effect triggers/.test(m.text)).length;

  test('a caster end-of-turn effect fires before the advance', () => {
    const out = endTurn(withEffect(), { isDM: true });
    assert.equal(fired(out) > 0, true, 'the scheduler ran the effect');
    assert.equal(out.initiative.turn, 1, 'and the turn still advanced');
  });
  test('effects fire through the SCHEDULER, not a separate End Turn path', () => {
    // END_TURN must add no firing path of its own: a plain INIT_ADVANCE fires
    // the same effect the same number of times
    const viaAdvance = reducer(withEffect(), { type: 'INIT_ADVANCE' });
    const viaEndTurn = endTurn(withEffect(), { isDM: true });
    assert.equal(fired(viaEndTurn), fired(viaAdvance),
      'END_TURN fired the effect a different number of times than INIT_ADVANCE');
  });
  test('no effects means a clean advance', () => {
    const out = endTurn(modeWorld(END_TURN_MODE.DIRECT), { isDM: true });
    assert.equal(fired(out), 0);
    assert.equal(out.entities.pc.hp.current, 30);
  });
});

// ============================================================================
describe('The next turn is announced', () => {
  test('the confirmation names who is up', () => {
    assert.match(lastMsg(endTurn(modeWorld(END_TURN_MODE.DIRECT))), /Orc is up/);
  });
  test('and names the creature ending its turn', () => {
    assert.match(lastMsg(endTurn(modeWorld(END_TURN_MODE.DIRECT))), /Wren ends their turn/);
  });
  test('every mode logs something', () => {
    for (const mode of END_TURN_MODES) {
      const out = endTurn(modeWorld(mode));
      assert.ok(out.chat.length > 0, mode);
    }
  });
});

// ============================================================================
describe('Keyboard binding', () => {
  test('the default is Alt+E', () => {
    assert.equal(END_TURN_BINDING_DEFAULT.key, 'e');
    assert.equal(END_TURN_BINDING_DEFAULT.alt, true);
    assert.equal(endTurnBindingLabel(null), 'Alt+E');
  });
  test('it is configurable', () => {
    const prefs = { endTurnBinding: { key: 't', ctrl: true, alt: false, shift: false } };
    assert.equal(endTurnBinding(prefs).key, 't');
    assert.equal(endTurnBindingLabel(prefs), 'Ctrl+T');
  });
  test('a malformed binding falls back to the default', () => {
    assert.equal(endTurnBinding({ endTurnBinding: { key: '' } }).key, 'e');
    assert.equal(endTurnBinding({}).key, 'e');
  });
  test('the matcher is strict about modifiers', () => {
    assert.equal(endTurnBindingMatches({ key: 'e', altKey: true }, null), true);
    assert.equal(endTurnBindingMatches({ key: 'e', altKey: true, ctrlKey: true }, null), false,
      'Ctrl+Alt+E is not Alt+E');
    assert.equal(endTurnBindingMatches({ key: 'e' }, null), false, 'E alone is not Alt+E');
  });
  test('it is case-insensitive on the key', () => {
    assert.equal(endTurnBindingMatches({ key: 'E', altKey: true }, null), true);
  });
  test('a null event does not match', () => {
    assert.equal(endTurnBindingMatches(null, null), false);
  });
  test('the preference tier carries the binding', () => {
    assert.ok('endTurnBinding' in initialPlayerUiPrefs());
  });
});

// ============================================================================
describe('End Turn as an intent', () => {
  const intent = (o = {}) => makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'endTurn', options: {}, ...o });

  test('it is accepted on your own turn', () => {
    const { result, apply } = adjudicateIntent(modeWorld(END_TURN_MODE.DIRECT), intent());
    assert.equal(result.status, INTENT_STATE.ACCEPTED);
    assert.equal(apply[0].type, 'END_TURN');
  });
  test('and refused on someone else\u2019s', () => {
    const s = modeWorld(END_TURN_MODE.DIRECT, PC(), { initiative: { active: true, entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    const { result } = adjudicateIntent(s, intent());
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /not your turn/);
  });
  test('a duplicate intent is refused', () => {
    const ended = endTurn(modeWorld(END_TURN_MODE.READY));
    const { result } = adjudicateIntent(ended, intent());
    assert.equal(result.status, INTENT_STATE.REJECTED);
    assert.match(result.explanation, /already ended/);
  });
  test('the explanation reflects the campaign mode', () => {
    const texts = END_TURN_MODES.map(m => adjudicateIntent(modeWorld(m), intent()).result.explanation);
    assert.equal(new Set(texts).size, 3, 'each mode says something different');
  });
});
