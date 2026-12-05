'use strict';
// ============================================================================
// FLOW ADJUDICATION (v9.34)
// ----------------------------------------------------------------------------
// The last link: `WorkflowHost` submits each flow as an intent, and these are
// the cases that turn one into a reducer action. Before this they were rejected
// as unadjudicable, so every flow was a dead end.
//
// Each case RE-VALIDATES on the host rather than trusting the client's preview.
// The tests that matter most are the forged ones: a payload claiming a slot it
// does not have, a target out of reach, an action already spent.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  adjudicateIntent, makePlayerIntent, INTENT_STATE, reducer,
  entityHasCondition, spellSlotsMaxFor, PX_PER_FOOT, STANDARD_SPELLS,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => { const s = STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return s; };

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };

// v25.7: the spellbook is PREPARED and the caster carries a focus. The cast
// handler's review called `spellRequirementsCheck(state, {...})` against a
// function whose signature is `(caster, spell, opts)`, so it approved
// everything and these fixtures never needed either. With that corrected, a
// bare library record is unprepared and Fireball's material component has
// nothing to pay it - and the tests below are about adjudication, not about
// preparation. A caster who cannot legally cast would make every one of them
// assert the same rejection. (CONTRACT 11ir)
const FOCUS = { id: 'foc', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true };
const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [FOCUS], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD],
  spellbook: [{ ...S('Magic Missile'), prepared: true }, { ...S('Fireball'), prepared: true }],
  spellSlotsUsed: {},
  handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (caster = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: caster,
    ally: E({ id: 'ally', name: 'Brann', spellbook: [], weapons: [] }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', ac: 13, weapons: [], spellbook: [],
      skillProfs: { Acrobatics: true } }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tAlly: { id: 'tAlly', entityId: 'ally', mapId: 'm', x: ft(5), y: ft(5) },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0, visible: true },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {},
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const submit = (action, options, s = world(), ctx = {}) =>
  adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1', action, options }), ctx);
const applyAll = (s, apply) => apply.reduce((acc, a) => reducer(acc, a), s);

// ============================================================================
describe('Attack: the flow reaches the transaction', () => {
  test('a legal attack is accepted', () => {
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(r.apply[0].type, 'WEAPON_ATTACK');
  });
  test('and really resolves when applied', () => {
    const s = world();
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' }, s);
    const out = applyAll(s, r.apply);
    assert.equal(out.entities.pc.economy.attacksMade, 1, 'the attack was spent');
  });
  // v9.67: authorization no longer announces the outcome. The roll is revealed
  // by the cinematic when the owner presses "Roll to hit"; declaring hit or
  // miss here spoiled it, and did so from a roll the cinematic then re-made.
  test('the explanation invites the roll rather than spoiling it', () => {
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' });
    assert.match(r.result.explanation, /roll to hit/i);
  });
  test('and does not claim the target lost hit points', () => {
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' });
    const hp = (r.result.stateChanges || []).find(c => c.field === 'hp' && c.id === 'orc');
    assert.equal(hp, undefined,
      'the result claims an hp change that the reducer never makes');
  });
  test('a target out of reach is REJECTED, not applied', () => {
    const far = world();
    far.tokens.t2 = { ...far.tokens.t2, x: ft(60) };
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' }, far);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    isEmpty(r.apply);
  });
  test('a weapon the actor does not have is rejected', () => {
    const r = submit('attack', { weaponId: 'ghost', targetId: 'orc' });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
  test('a spent action is rejected', () => {
    const spent = world(E({ economy: { action: true, bonus: false, reaction: false, attacksMade: 9, actionTaken: 'Attack' } }));
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' }, spent);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
  // v9.67: the reducer re-preparing from the request was a SECOND independent
  // d20 - the intent could report "hit" while the log said "miss". The host's
  // plan now travels, marked `__hostPlan`, and a plan without that mark is
  // still ignored and re-prepared.
  test('the HOST plan travels, so there is exactly one roll', () => {
    const r = submit('attack', { weaponId: 'w1', targetId: 'orc' });
    assert.ok(r.apply[0].plan, 'no plan travels - the reducer will roll again');
    assert.equal(r.apply[0].plan.__hostPlan, true, 'the plan is not marked as the host\u2019s');
    assert.ok(r.apply[0].request, 'the request is still carried for revalidation');
  });
  test('a client-supplied plan is NOT trusted', () => {
    const A2 = require('./load-app.js').loadApp();
    const forged = { __hostPlan: false, attack: { success: true, total: 99 } };
    const out = A2.reducer(world(), { type: 'WEAPON_ATTACK', plan: forged,
      request: { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true } });
    assert.notEqual(out.lastAttackResult?.plan?.attack?.total, 99,
      'a forged plan was accepted from the wire');
  });
});

// ============================================================================
describe('Cast: the flow reaches the cast transaction', () => {
  test('a legal cast is accepted', () => {
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 1, mode: 'normal', slotId: 'slot:1', targets: ['t2'] });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(r.apply[0].type, 'SPELL_CAST');
  });
  test('it defers to the EXISTING authoritative path', () => {
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 1, slotId: 'slot:1', targets: ['t2'] });
    assert.ok(r.apply[0].request.casterId, 'shaped for prepareSpellCast');
    // v25.6: this asserted `'slotLevel' in request`, and `prepareSpellCast` has
    // never read a field by that name - it reads `castAtLevel`. So the test
    // certified the presence of a key the authoritative path ignores, which is
    // how an upcast through this handler came to be cast at base level for six
    // versions. The field the reader actually reads is the one asserted now.
    // (CONTRACT 11iq)
    assert.ok('castAtLevel' in r.apply[0].request,
      'the request carries a cast level under a name prepareSpellCast does not read');
  });
  test('token ids are resolved to creatures for the transaction', () => {
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 1, slotId: 'slot:1', targets: ['t2'] });
    assert.deepEqual([...r.apply[0].request.targetIds], ['orc']);
  });
  test('an upcast carries the higher level', () => {
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 3, slotId: 'slot:3', targets: ['t2'] });
    assert.equal(r.apply[0].request.castAtLevel, 3);
    assert.match(r.result.explanation, /at level 3/);
  });

  test('and the upcast SURVIVES into the resolution, which it did not', () => {
    // v25.6: the clause this handler was getting wrong. `slotLevel: 3` was
    // passed to an action that reads `castAtLevel`, so the host charged a
    // 3rd-level slot and then resolved the spell at 1st: an upcast Magic
    // Missile paid for five darts and fired three. Asserted through the
    // reducer rather than on the payload, because the payload was the thing
    // that looked right. (CONTRACT 11iq)
    // v25.7: the divergence this comment used to record - the handler accepting
    // a cast `prepareSpellCast` then refused - is fixed, and the shared fixture
    // is legal, so no local override is needed any more. (CONTRACT 11ir)
    const s = world();
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 3, slotId: 'slot:3', targets: ['t2'] }, s);
    const out = reducer(s, r.apply[0]);
    assert.equal(out.lastCastResult?.ok, true, `the cast was refused: ${JSON.stringify(out.lastCastResult)}`);
    assert.equal(out.lastCastResult.plan.castLevel, 3,
      'the slot was charged at 3rd and the spell resolved at a different level');
    // and the slot actually spent is the 3rd-level one, not a 1st
    assert.equal((out.entities.pc.spellSlotsUsed || {})[3], 1, 'a 3rd-level slot was not spent');
  });
  test('a spell the caster does not know is rejected', () => {
    const r = submit('spell', { spellId: 'Meteor Swarm', castLevel: 9 });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    assert.match(r.result.explanation, /do not know/);
  });
  test('a FORGED slot is rejected - the host re-validates', () => {
    const max = spellSlotsMaxFor(E())[1];
    const drained = world(E({ spellSlotsUsed: { 1: max } }));
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 1, slotId: 'slot:1', targets: ['t2'] }, drained);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    isEmpty(r.apply);
  });
  test('a nonexistent slot source is rejected', () => {
    const r = submit('spell', { spellId: 'Magic Missile', castLevel: 1, slotId: 'slot:9', targets: ['t2'] });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
});

// ============================================================================
describe('Area cast: the host recomputes who is caught', () => {
  const placement = (o = {}) => A.areaPlacementAt(
    A.makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 150,
      sourceName: 'Fireball', ...o }), { x: ft(5), y: 0 });

  test('a legal placement is accepted', () => {
    const r = submit('spell', { spellId: 'Fireball', placement: placement(), clientAffected: [] });
    assert.ok([INTENT_STATE.ACCEPTED, INTENT_STATE.CORRECTED].includes(r.result.status));
  });
  test('the affected list comes from the HOST, not the client', () => {
    // v9.72: an area cast carries NO `targetIds` at all - the resolver decides
    // who is caught from the host-validated geometry. A forged client list
    // therefore cannot reach resolution by any route.
    const p = placement();
    const r = submit('spell', { spellId: 'Fireball', placement: p, clientAffected: ['tGhost'] });
    assert.equal(r.apply[0].request.targetIds, undefined,
      'an area cast still sends a generic target list');
    const area = r.apply.find(a => a.type === 'AREA_RESOLVE_SET');
    assert.ok(area, 'no area resolution was dispatched');
    assert.equal(JSON.stringify(area.pending).includes('tGhost'), false,
      'the forged creature reached the resolver');
  });
  test('a difference is CORRECTED rather than silently applied', () => {
    const r = submit('spell', { spellId: 'Fireball', placement: placement(), clientAffected: [] });
    if (r.result.status === INTENT_STATE.CORRECTED) {
      assert.match(r.result.explanation, /more|fewer/);
    }
  });
  test('an out-of-range placement is rejected', () => {
    const far = A.areaPlacementAt(
      A.makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 10 }),
      { x: ft(300), y: 0 });
    const r = submit('spell', { spellId: 'Fireball', placement: far });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    isEmpty(r.apply);
  });
  test('an unplaced area is rejected', () => {
    const r = submit('spell', { spellId: 'Fireball',
      placement: A.makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20 }) });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
});

// ============================================================================
describe('Contest: the flow reaches the resolver', () => {
  test('a legal grapple is accepted', () => {
    const r = submit('contest', { kind: 'grapple', targetId: 'orc' });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(r.apply[0].type, 'CONTEST_RESOLVE');
  });
  test('and really resolves', () => {
    const s = world();
    const r = submit('contest', { kind: 'grapple', targetId: 'orc' }, s);
    // force the attacker to win so the assertion is about ROUTING, not luck
    const out = applyAll(s, r.apply.map(a => ({ ...a, aD20: 20, bD20: 1 })));
    assert.equal(entityHasCondition(out.entities.orc, 'Grappled'), true);
  });
  test('a shove carries its mode', () => {
    const r = submit('contest', { kind: 'shove', targetId: 'orc', mode: 'push' });
    assert.equal(r.apply[0].mode, 'push');
  });
  test('an out-of-reach target is rejected', () => {
    const far = world();
    far.tokens.t2 = { ...far.tokens.t2, x: ft(60) };
    const r = submit('contest', { kind: 'grapple', targetId: 'orc' }, far);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    isEmpty(r.apply);
  });
  test('a target too large is rejected', () => {
    const big = world();
    big.entities.orc = { ...big.entities.orc, size: 'Huge' };
    const r = submit('contest', { kind: 'grapple', targetId: 'orc' }, big);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
  test('the defender\u2019s skill is carried through when supplied', () => {
    const r = submit('contest', { kind: 'grapple', targetId: 'orc', defenderSkill: 'Acrobatics' });
    assert.equal(r.apply[0].defenderSkill, 'Acrobatics');
  });
});

// ============================================================================
describe('Standard actions: the form reaches the transaction', () => {
  test('a complete action is accepted', () => {
    const r = submit('standard', { actionId: 'search', details: { skill: 'Perception' } });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(r.apply[0].type, 'STANDARD_ACTION');
  });
  test('and really resolves', () => {
    const s = world();
    const r = submit('standard', { actionId: 'dodge', details: {} }, s);
    const out = applyAll(s, r.apply);
    assert.equal(entityHasCondition(out.entities.pc, 'Dodging'), true);
  });
  test('the explanation is the action\u2019s own confirmation text', () => {
    const r = submit('standard', { actionId: 'dodge', details: {} });
    assert.match(r.result.explanation, /disadvantage/);
  });
  test('missing details are REJECTED at the host, not just in the form', () => {
    const r = submit('standard', { actionId: 'ready', details: {} });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    assert.match(r.result.explanation, /still needed/);
    isEmpty(r.apply);
  });
  test('Help with a nonexistent ally is rejected', () => {
    const r = submit('standard', { actionId: 'help', details: { targetId: 'ghost', purpose: 'a check' } });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
  test('a spent action is rejected', () => {
    const spent = world(E({ economy: { action: true, bonus: false, reaction: false, attacksMade: 0, actionTaken: 'Dodge' } }));
    const r = submit('standard', { actionId: 'dodge', details: {} }, spent);
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
});

// ============================================================================
describe('Nothing a flow submits is unadjudicable', () => {
  test('every flow action has a case', () => {
    const payloads = {
      attack: { weaponId: 'w1', targetId: 'orc' },
      spell: { spellId: 'Magic Missile', castLevel: 1, slotId: 'slot:1', targets: ['t2'] },
      contest: { kind: 'grapple', targetId: 'orc' },
      standard: { actionId: 'dodge', details: {} },
      move: { toX: ft(10), toY: 0 },
      endTurn: {},
    };
    for (const [action, options] of Object.entries(payloads)) {
      const r = submit(action, options);
      // `assert.notMatch` is unavailable in this Node build
      assert.equal(/not adjudicable|unknown action/.test(r.result.explanation || ''), false,
        `"${action}" is still a dead end: ${r.result.explanation}`);
    }
  });
  test('an unknown action is still refused clearly', () => {
    const r = submit('interpretive_dance', {});
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    assert.match(r.result.explanation, /not adjudicable|unknown action/);
  });
  test('a rejection applies nothing at all', () => {
    const s = world();
    const before = JSON.stringify(s.entities);
    const r = submit('standard', { actionId: 'ready', details: {} }, s);
    const out = applyAll(s, r.apply);
    assert.equal(JSON.stringify(out.entities), before);
  });
});
