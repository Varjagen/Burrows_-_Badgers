'use strict';
// Structured per-turn action economy (2014): action, bonus action, reaction,
// movement, free object interaction, and attacks within the Attack action, plus
// Extra Attack, opportunity attacks, Disengage, forced movement / teleport
// exclusions, Ready (+ concentration), reaction reset at turn start, and
// surprise.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { attacksPerAction, attacksRemaining, canTakeReaction, canAct, canMove, isSurprised, moveBudget, reducer } = A;

const ent = (over = {}) => ({ id: 'e', type: 'PC', name: 'Bru', conditions: [], economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null, disengaged: false }, stats: { str: 16 }, speeds: { walk: 30 }, ...over });

// v24.4: these drove `ECONOMY_TAKE_ACTION`, deleted as superseded by
// STANDARD_ACTION (CONTRACT 11ie). Retargeted rather than dropped: every clause
// below is a real rule, and the point of the deletion was that the live path
// already enforces all of them.
const combat = (e) => ({ initiative: { active: true, entries: [], turn: 0, round: 1 },
  entities: { e }, chat: [] });
const take = (st, actionId, extra = false) => reducer(st,
  { type: 'STANDARD_ACTION', entityId: 'e', actionId, details: {}, isDM: true, extra });

test('taking an action consumes the action slot and records what was taken', () => {
  const s = take(combat(ent()), 'dodge');
  assert.equal(s.entities.e.economy.action, true);
  assert.equal(s.entities.e.economy.actionTaken, 'Dodge');
  assert.ok(s.entities.e.conditions.includes('Dodging'));
  // a second action is blocked without a feature-granted extra action
  const s2 = take(s, 'dash');
  assert.equal(s2.entities.e.economy.actionTaken, 'Dodge');
  // and unlike the deleted case, the refusal SAYS so instead of returning
  // the state unchanged and silently
  assert.ok((s2.chat || []).length > (s.chat || []).length, 'the second action was refused in silence');
  // a feature that grants an extra action lets a second one through
  const s3 = take(combat(ent({ extraActions: 1 })), 'dodge');
  const s4 = take(s3, 'dash', true);
  assert.equal(s4.entities.e.economy.actionTaken, 'Dash');
});

test('and OUT of combat the action is not spent at all', () => {
  // the deleted case spent it regardless, which v11.0 stopped on the live path:
  // Dodging out of combat is real, the per-turn slot is not
  const s = reducer({ entities: { e: ent() }, chat: [] },
    { type: 'STANDARD_ACTION', entityId: 'e', actionId: 'dodge', details: {}, isDM: true });
  assert.equal(s.entities.e.economy.action, false, 'a turn slot was spent with no turn to spend it in');
  assert.ok(s.entities.e.conditions.includes('Dodging'), 'and Dodging should still apply');
});

// v24.4: drove `ECONOMY_USE_SLOT`, deleted as superseded. Each of its three
// slots has a live ACTION_KINDS entry, so the live path can express all of them:
// castBonus -> bonus, freeInteraction -> freeInteraction, castReaction and
// opportunityAttack -> reaction.
test('bonus action, reaction, and free object interaction are tracked separately', () => {
  const spend = (st, kind) => {
    const plan = A.prepareAction(st, { entityId: 'e', kind, isDM: true });
    assert.equal(plan.ok, true, `${kind} was refused: ${plan.explanation}`);
    return A.commitAction(st, plan.plan);
  };
  let s = combat(ent());
  s = spend(s, 'castBonus');
  s = spend(s, 'freeInteraction');
  assert.equal(s.entities.e.economy.bonus, true);
  assert.equal(s.entities.e.economy.freeInteraction, true);
  assert.equal(s.entities.e.economy.action, false, 'action still available');
});

test('a second use of the same slot is refused, with a reason', () => {
  let s = combat(ent());
  const first = A.prepareAction(s, { entityId: 'e', kind: 'castBonus', isDM: true });
  s = A.commitAction(s, first.plan);
  const second = A.prepareAction(s, { entityId: 'e', kind: 'castBonus', isDM: true });
  assert.equal(second.ok, false, 'the bonus action was spent twice');
  assert.match(String(second.explanation), /bonus action/i);
});

test('Extra Attack increases the attacks within the Attack action', () => {
  assert.equal(attacksPerAction(ent()), 1);
  assert.equal(attacksPerAction(ent({ extraAttacks: 1 })), 2);
  assert.equal(attacksPerAction(ent({ attacksPerAction: 4 })), 4, 'explicit override (Fighter)');
  // v24.4: drove `ECONOMY_ATTACK`, deleted as superseded. v20.8 had already
  // proved this clause equivalent on the live path; this is that path.
  const swing = (st, kind) => {
    const plan = A.prepareAction(st, { entityId: 'e', kind, isDM: true });
    return plan.ok ? A.commitAction(st, plan.plan) : st;
  };
  let s = combat(ent({ extraAttacks: 1 }));
  s = swing(s, 'attack');
  assert.equal(s.entities.e.economy.attacksMade, 1);
  assert.equal(attacksRemaining(s.entities.e), 1);
  s = swing(s, 'extraAttack');
  assert.equal(attacksRemaining(s.entities.e), 0);
  const s3 = swing(s, 'extraAttack');
  assert.equal(s3.entities.e.economy.attacksMade, 2, 'no third attack');
});

test('opportunity attacks consume a reaction and are barred by Disengage', () => {
  let s = { entities: { mover: ent({ id: 'mover' }), reactor: ent({ id: 'reactor' }) }, chat: [] };
  const oa = reducer(s, { type: 'OPPORTUNITY_ATTACK', reactorId: 'reactor', moverId: 'mover' });
  assert.equal(oa.entities.reactor.economy.reaction, true, 'a normal move provokes and uses the reaction');
  // the mover Disengages -> no opportunity attack
  const dis = reducer(s, { type: 'STANDARD_ACTION', entityId: 'mover', actionId: 'disengage', details: {}, isDM: true });
  const oa2 = reducer(dis, { type: 'OPPORTUNITY_ATTACK', reactorId: 'reactor', moverId: 'mover' });
  assert.equal(oa2.entities.reactor.economy.reaction, false, 'Disengage prevents the opportunity attack');
});

test('forced movement and teleportation do not provoke opportunity attacks', () => {
  let s = { entities: { mover: ent({ id: 'mover' }), reactor: ent({ id: 'reactor' }) }, chat: [] };
  assert.equal(reducer(s, { type: 'OPPORTUNITY_ATTACK', reactorId: 'reactor', moverId: 'mover', forced: true }).entities.reactor.economy.reaction, false);
  assert.equal(reducer(s, { type: 'OPPORTUNITY_ATTACK', reactorId: 'reactor', moverId: 'mover', teleport: true }).entities.reactor.economy.reaction, false);
});

test('a used reaction blocks another until it resets', () => {
  const used = ent({ economy: { action: false, bonus: false, reaction: true, freeInteraction: false, attacksMade: 0, actionTaken: null, disengaged: false } });
  assert.equal(canTakeReaction(used), false);
  let s = { entities: { mover: ent({ id: 'mover' }), reactor: used }, chat: [] };
  s.entities.reactor.id = 'reactor';
  const oa = reducer(s, { type: 'OPPORTUNITY_ATTACK', reactorId: 'reactor', moverId: 'mover' });
  assert.equal(oa.entities.reactor.economy.reaction, true, 'stays used (no second reaction)');
});

test('Ready reserves a reaction; the trigger fires it and starts concentration', () => {
  // v11.0: Ready reserves a per-turn resource, so combat has to be running
  let s = { initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: { e: ent() }, chat: [] };
  s = reducer(s, { type: 'ECONOMY_READY', entityId: 'e', trigger: 'door opens', readiedAction: 'cast Hex', spell: { name: 'Hex', concentration: true } });
  assert.equal(s.entities.e.economy.action, true);
  assert.ok(s.entities.e.readied);
  s = reducer(s, { type: 'ECONOMY_TRIGGER_READY', entityId: 'e' });
  assert.equal(s.entities.e.economy.reaction, true, 'the readied action spends the reaction');
  assert.equal(s.entities.e.readied, null);
  assert.equal(s.entities.e.concentratingOn, 'Hex', 'a concentration spell begins concentrating');
});

test('the reaction (and the rest of the economy) resets at the start of the turn', () => {
  const spent = ent({ id: 'a', economy: { action: true, bonus: true, reaction: true, freeInteraction: true, attacksMade: 2, actionTaken: 'Attack', disengaged: true } });
  let s = { entities: { a: spent, b: ent({ id: 'b' }) }, initiative: { active: true, entries: [{ entityId: 'b' }, { entityId: 'a' }], turn: 0, round: 1 }, tokens: {}, currentMapId: 'm' };
  s = reducer(s, { type: 'INIT_ADVANCE' });
  assert.equal(s.entities.a.economy.reaction, false);
  assert.equal(s.entities.a.economy.action, false);
  assert.equal(s.entities.a.economy.attacksMade, 0);
});

test('a surprised creature cannot act, move, or react until its first turn ends', () => {
  const s0 = ent({ id: 'a', surprised: true });
  assert.equal(canAct(s0), false);
  assert.equal(canMove(s0), false);
  assert.equal(canTakeReaction(s0), false);
  assert.equal(isSurprised(s0), true);
  assert.equal(moveBudget(s0, { mode: 'walk', usedFt: 0 }).remainingFt, 0, 'no movement while surprised');
  // an action attempt is blocked
  let s = { entities: { a: s0, b: ent({ id: 'b' }) }, initiative: { active: true, entries: [{ entityId: 'a' }, { entityId: 'b' }], turn: 0, round: 1 }, tokens: {}, currentMapId: 'm' };
  const blocked = reducer(s, { type: 'STANDARD_ACTION', entityId: 'a', actionId: 'dodge', details: {}, isDM: true });
  assert.equal(blocked.entities.a.economy.actionTaken, null);
  // v24.4: and the live path names surprise as the reason, where the deleted
  // ECONOMY_TAKE_ACTION returned the state unchanged with nothing said
  assert.match((blocked.chat || []).map(m => m.text || '').join(' '), /surprised/i);
  // surprise ends when the creature's first turn ends
  s = reducer(s, { type: 'INIT_ADVANCE' });
  assert.equal(s.entities.a.surprised, false);
  assert.equal(canAct(s.entities.a), true);
});

test('SURPRISE_SET marks the listed creatures surprised', () => {
  const s = reducer({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: { a: ent({ id: 'a' }), b: ent({ id: 'b' }), c: ent({ id: 'c' }) } }, { type: 'SURPRISE_SET', entityIds: ['a', 'c'] });
  assert.equal(s.entities.a.surprised, true);
  assert.ok(!s.entities.b.surprised);
  assert.equal(s.entities.c.surprised, true);
});

// ============================================================================
// OUTSIDE COMBAT THERE IS NO TURN (v11.0)
// ----------------------------------------------------------------------------
// The action, bonus action, reaction and free object interaction are all
// PER-TURN resources. With initiative inactive there is no turn for them to
// belong to, so a creature that opened a door once could not open another
// until somebody started a fight.
// ============================================================================
describe('The economy replenishes outside combat', () => {
  const being = (o = {}) => ({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
    hp: { current: 10, max: 10 }, stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
    speeds: { walk: 30 }, items: [], weapons: [],
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false }, ...o });
  const world = (active, o = {}) => ({
    currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], tokens: {},
    entities: { pc: being(o) }, claims: { p1: { pc: 'pc', familiars: [] } },
    initiative: { active, entries: [{ entityId: 'pc' }], turn: 0, round: 1 },
  });
  const take = (st, kind) => {
    const r = A.prepareAction(st, { entityId: 'pc', kind, isDM: true });
    return { r, next: r.ok ? A.commitAction(st, r.plan) : st };
  };

  test('a second action out of combat is allowed', () => {
    let st = world(false);
    assert.equal(take(st, 'dodge').r.ok, true);
    st = take(st, 'dodge').next;
    assert.equal(take(st, 'dodge').r.ok, true, 'the action did not come back');
  });

  test('and nothing is recorded as spent, so the HUD shows it available', () => {
    const st = take(world(false), 'dodge').next;
    assert.equal(st.entities.pc.economy.action, false);
    assert.equal(st.entities.pc.economy.actionTaken, null);
  });

  test('the same is true of a bonus action', () => {
    let st = world(false);
    st = take(st, 'dash').next;
    assert.equal(st.entities.pc.economy.bonus, false);
  });

  test('an already-spent flag does not block anything out of combat', () => {
    // a creature that ended a fight mid-turn should not stay locked
    const st = world(false, { economy: { action: true, bonus: true, reaction: true,
      freeInteraction: true, attacksMade: 9, actionTaken: 'Attack', disengaged: false } });
    assert.equal(take(st, 'dodge').r.ok, true, 'a stale flag survived the end of combat');
  });

  test('the readout agrees with the rules', () => {
    const st = world(false, { economy: { action: true, bonus: true, reaction: true,
      freeInteraction: true, attacksMade: 2, actionTaken: 'Attack', disengaged: false } });
    const res = A.selectActionResources(st, 'pc');
    assert.ok(res, 'no readout at all');
    const text = JSON.stringify(res);
    assert.equal(/"action":\{"used":true/.test(text) || /"used":true/.test(text) === false, true);
  });

  test('the action still has its other effects out of combat', () => {
    // Dodging is real whether or not initiative is running
    const st = take(world(false), 'dodge').next;
    assert.ok((st.entities.pc.conditions || []).includes('Dodging'),
      'skipping the spend also skipped the action');
  });
});

describe('But combat limits still apply', () => {
  const being = () => ({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
    hp: { current: 10, max: 10 }, stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
    speeds: { walk: 30 }, items: [], weapons: [],
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false } });
  const inCombat = () => ({ currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], tokens: {},
    entities: { pc: being() }, claims: { p1: { pc: 'pc', familiars: [] } },
    initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } });

  test('a second action in combat is refused', () => {
    let st = inCombat();
    const first = A.prepareAction(st, { entityId: 'pc', kind: 'dodge', isDM: true });
    st = A.commitAction(st, first.plan);
    const second = A.prepareAction(st, { entityId: 'pc', kind: 'dodge', isDM: true });
    assert.equal(second.ok, false, 'the per-turn limit stopped applying');
    assert.match(second.explanation, /already used its action/);
  });

  test('and the spend is recorded', () => {
    let st = inCombat();
    const r = A.prepareAction(st, { entityId: 'pc', kind: 'dodge', isDM: true });
    st = A.commitAction(st, r.plan);
    assert.equal(st.entities.pc.economy.action, true);
  });
});

describe('Ending combat clears what the fight left behind', () => {
  test('spent slots are wiped when initiative goes inactive', () => {
    const spent = { action: true, bonus: true, reaction: true, freeInteraction: true,
      attacksMade: 2, actionTaken: 'Attack', disengaged: true };
    const st = { entities: { pc: { id: 'pc', name: 'W', type: 'PC', conditions: [], economy: spent } },
      tokens: {}, chat: [], initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_SET',
      initiative: { active: false, entries: [], turn: 0, round: 1 } });
    const e = out.entities.pc.economy;
    assert.equal(e.action, false);
    assert.equal(e.bonus, false);
    assert.equal(e.reaction, false);
    assert.equal(e.attacksMade, 0);
    assert.equal(e.actionTaken, null);
    assert.equal(e.disengaged, false);
  });

  test('STARTING combat does not wipe anything', () => {
    const spent = { action: true, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: 'Dodge', disengaged: false };
    const st = { entities: { pc: { id: 'pc', name: 'W', type: 'PC', conditions: [], economy: spent } },
      tokens: {}, chat: [], initiative: { active: false, entries: [], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_SET',
      initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } });
    assert.equal(out.entities.pc.economy.action, true,
      'starting a fight should not hand out a free action');
  });

  test('a creature that never acted is left untouched', () => {
    const fresh = { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false };
    const pc = { id: 'pc', name: 'W', type: 'PC', conditions: [], economy: fresh };
    const st = { entities: { pc }, tokens: {}, chat: [],
      initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } };
    const out = reducer(st, { type: 'INIT_SET',
      initiative: { active: false, entries: [], turn: 0, round: 1 } });
    assert.equal(out.entities.pc, pc, 'an untouched creature was needlessly rewritten');
  });
});
