'use strict';
// ============================================================================
// STANDARD ACTIONS - one execution path (v9.20)
// ----------------------------------------------------------------------------
// Two paths existed and behaved differently. These tests pin the unified one,
// and - the requirement the brief calls out - prove that the player path and
// the DM path produce IDENTICAL state, by running both and comparing.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  STANDARD_ACTION_DEFS, STANDARD_ACTION_KEYS, missingActionDetails,
  validateStandardAction, standardActionConfirmation, standardActionDisabledReason,
  reducer, moveBudget, entityHasCondition, prepareAction, commitAction,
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
  entities: { pc: entity, ally: PC({ id: 'ally', name: 'Brann' }), orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn actionTokens: {},
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const take = (state, actionId, details = {}, opts = {}) =>
  reducer(state, { type: 'STANDARD_ACTION', entityId: 'pc', actionId, details, isDM: true, ...opts });
const lastMsg = (s) => s.chat.at(-1)?.text || '';
const DETAILS = {
  dash: {}, disengage: {}, dodge: {},
  help: { targetId: 'ally', purpose: 'an Athletics check' },
  hide: {}, ready: { trigger: 'if the orc advances', response: 'I attack it' },
  search: { skill: 'Perception' }, useObject: { object: 'the lever' },
};

// ============================================================================
describe('All eight actions are covered', () => {
  test('the eight from the brief exist', () => {
    for (const k of ['dash', 'disengage', 'dodge', 'help', 'hide', 'ready', 'search', 'useObject']) {
      assert.ok(STANDARD_ACTION_DEFS[k], `missing ${k}`);
    }
    assert.equal(STANDARD_ACTION_KEYS.length, 8);
  });
  test('each names an action kind the economy validates', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      const spec = STANDARD_ACTION_DEFS[k];
      const plan = prepareAction(world(), { entityId: 'pc', kind: spec.kind, isDM: true });
      assert.equal(plan.ok, true, `${k} names an unknown kind: ${spec.kind}`);
    }
  });
  test('each produces specific confirmation text, not just its name', () => {
    // "specific" means it names the actor and states a CONSEQUENCE or the
    // detail chosen - not that it is merely long. `Wren uses the lever.` is
    // specific; `Wren takes the Use an Object action.` would not be.
    const consequence = {
      dash: /movement/i, disengage: /opportunity attacks/i,
      dodge: /disadvantage/i, help: /advantage/i, hide: /Stealth|passive Perception/i,
      ready: /if the orc advances/, search: /Perception/, useObject: /the lever/,
    };
    for (const k of STANDARD_ACTION_KEYS) {
      const msg = lastMsg(take(world(), k, DETAILS[k]));
      assert.ok(msg.includes('Wren'), `${k}: no actor named`);
      assert.match(msg, consequence[k], `${k}: says nothing specific - "${msg}"`);
      assert.equal(/takes the .* action\.$/.test(msg), false, `${k}: fell back to generic text`);
    }
  });
  test('the eight confirmations are all different from one another', () => {
    const texts = STANDARD_ACTION_KEYS.map(k => lastMsg(take(world(), k, DETAILS[k])));
    assert.equal(new Set(texts).size, texts.length, 'two actions share confirmation text');
  });
  test('every action writes an event-log entry', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      const out = take(world(), k, DETAILS[k]);
      assert.ok(out.chat.length > 0, k);
      assert.equal(out.chat.at(-1).senderName.includes('Action'), true, k);
    }
  });
  test('every action spends the action slot', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      const out = take(world(), k, DETAILS[k]);
      assert.equal(out.entities.pc.economy.action, true, k);
    }
  });
  test('and records what was taken', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      const out = take(world(), k, DETAILS[k]);
      assert.equal(out.entities.pc.lastAction.actionId, k);
    }
  });
});

// ============================================================================
describe('Required details are collected and validated', () => {
  test('Help needs a target and a purpose', () => {
    const missing = missingActionDetails('help', {});
    assert.equal(missing.length, 2);
    isEmpty(missingActionDetails('help', DETAILS.help));
  });
  test('Ready needs a trigger and a response', () => {
    assert.equal(missingActionDetails('ready', { trigger: 'if it moves' }).length, 1);
    isEmpty(missingActionDetails('ready', DETAILS.ready));
  });
  test('Search needs a skill, and only a real one', () => {
    assert.equal(missingActionDetails('search', {}).length, 1);
    assert.match(missingActionDetails('search', { skill: 'Vibes' }).join(), /Perception or Investigation/);
    isEmpty(missingActionDetails('search', { skill: 'Investigation' }));
  });
  test('Use an Object needs the object', () => {
    assert.equal(missingActionDetails('useObject', {}).length, 1);
  });
  test('Hide\u2019s Stealth result is OPTIONAL', () => {
    isEmpty(missingActionDetails('hide', {}), 'you may roll instead of entering one');
  });
  test('Dash, Disengage and Dodge need nothing', () => {
    for (const k of ['dash', 'disengage', 'dodge']) isEmpty(missingActionDetails(k, {}), k);
  });
  test('whitespace is not a detail', () => {
    assert.equal(missingActionDetails('useObject', { object: '   ' }).length, 1);
  });
  test('an action missing its details is REFUSED, and says what is needed', () => {
    const out = take(world(), 'help', {});
    assert.equal(out.entities.pc.economy.action, false, 'nothing was spent');
    assert.match(lastMsg(out), /still needed/);
    assert.match(lastMsg(out), /Who are you helping/);
  });
});

// ============================================================================
describe('Effects go through the rules services', () => {
  test('Dodge applies its condition through the action transaction', () => {
    const out = take(world(), 'dodge');
    assert.equal(entityHasCondition(out.entities.pc, 'Dodging'), true);
  });
  test('Hide applies Hidden - the old path did not', () => {
    const out = take(world(), 'hide');
    assert.equal(entityHasCondition(out.entities.pc, 'Hidden'), true);
  });
  test('Disengage sets the economy flag, not a condition toggle', () => {
    const out = take(world(), 'disengage');
    assert.equal(out.entities.pc.economy.disengaged, true);
  });
  test('Dash raises the movement budget through the movement service', () => {
    const before = moveBudget(PC(), { mode: 'walk', usedFt: 0, dashCount: 0 }).remainingFt;
    const out = take(world(), 'dash');
    const after = moveBudget(out.entities.pc, out.movement);
    assert.ok(after.remainingFt > before, `${after.remainingFt} should exceed ${before}`);
    assert.equal(out.movement.dashCount, 1);
  });
  test('Help grants the ALLY a modifier, not the helper a condition', () => {
    const out = take(world(), 'help', DETAILS.help);
    assert.equal(out.entities.ally.helpedBy.helperId, 'pc');
    assert.equal(out.entities.ally.helpedBy.note, 'an Athletics check');
    isEmpty(out.entities.pc.conditions, 'the helper gains nothing');
  });
  test('Ready records the trigger and the response', () => {
    const out = take(world(), 'ready', DETAILS.ready);
    assert.equal(out.entities.pc.readied.trigger, 'if the orc advances');
    assert.equal(out.entities.pc.readied.response, 'I attack it');
  });
  test('Hide records the Stealth result when given', () => {
    const out = take(world(), 'hide', { stealth: 18 });
    assert.equal(out.entities.pc.hideCheck, 18);
    assert.match(lastMsg(out), /Stealth check of 18/);
    assert.match(lastMsg(out), /passive Perception/);
  });
  test('Search records which skill was used', () => {
    assert.match(lastMsg(take(world(), 'search', { skill: 'Investigation' })), /using Investigation/);
  });
  test('the confirmation names the object used', () => {
    assert.match(lastMsg(take(world(), 'useObject', { object: 'the rusted lever' })), /the rusted lever/);
  });
});

// ============================================================================
describe('Atomic spending', () => {
  test('a refused action spends nothing and applies nothing', () => {
    const stunned = world(PC({ conditions: ['Stunned'] }));
    const out = take(stunned, 'dodge');
    assert.equal(out.entities.pc.economy.action, false);
    assert.equal(entityHasCondition(out.entities.pc, 'Dodging'), false);
  });
  test('a second action is refused once the first is spent', () => {
    let s = take(world(), 'dodge');
    const before = JSON.stringify(s.entities.pc.economy);
    s = take(s, 'dash');
    assert.equal(JSON.stringify(s.entities.pc.economy), before, 'unchanged');
    assert.match(lastMsg(s), /cannot take the Dash action/);
  });
  test('a feature-granted extra action lets a second through', () => {
    let s = take(world(PC({ extraActions: 1 })), 'dodge');
    s = take(s, 'dash', {}, { extra: true });
    assert.equal(s.entities.pc.economy.actionTaken, 'Dash');
  });
  test('Help with a nonexistent ally spends nothing', () => {
    const out = take(world(), 'help', { targetId: 'nobody', purpose: 'a check' });
    assert.equal(out.entities.pc.economy.action, false);
    assert.match(lastMsg(out), /no such ally/);
  });
  test('you cannot Help yourself', () => {
    const out = take(world(), 'help', { targetId: 'pc', purpose: 'a check' });
    assert.equal(out.entities.pc.economy.action, false);
    assert.match(lastMsg(out), /cannot Help yourself/);
  });
  test('you cannot Help an incapacitated ally', () => {
    const s = world();
    s.entities.ally = { ...s.entities.ally, conditions: ['Unconscious'] };
    const out = take(s, 'help', DETAILS.help);
    assert.equal(out.entities.pc.economy.action, false);
    assert.match(lastMsg(out), /incapacitated/);
  });
});

// ============================================================================
describe('Disabled-state explanations', () => {
  test('an incapacitated creature is told why', () => {
    const r = standardActionDisabledReason(world(PC({ conditions: ['Stunned'] })), { entityId: 'pc', actionId: 'dodge', isDM: true });
    assert.ok(r);
    assert.match(r, /cannot act/);
  });
  test('a surprised creature gets its own explanation', () => {
    const r = standardActionDisabledReason(world(PC({ surprised: true })), { entityId: 'pc', actionId: 'dodge', isDM: true });
    assert.match(r, /surprised/);
  });
  test('a spent action says so', () => {
    const s = take(world(), 'dodge');
    const r = standardActionDisabledReason(s, { entityId: 'pc', actionId: 'dash', isDM: true });
    assert.match(r, /already used its action/);
  });
  test('missing details are reported as a reason', () => {
    const r = standardActionDisabledReason(world(), { entityId: 'pc', actionId: 'ready', isDM: true });
    assert.match(r, /still needed/);
    assert.match(r, /Trigger/);
  });
  test('an available action has no reason', () => {
    assert.equal(standardActionDisabledReason(world(), { entityId: 'pc', actionId: 'dodge', isDM: true }), null);
  });
  test('the reason matches what the commit would say', () => {
    // the explanation cannot go stale, because it comes from the same call
    const s = world(PC({ conditions: ['Stunned'] }));
    const reason = standardActionDisabledReason(s, { entityId: 'pc', actionId: 'dodge', isDM: true });
    const out = take(s, 'dodge');
    assert.ok(lastMsg(out).includes(reason.split(' - ')[1] || reason.split(' - ')[0]));
  });
});

// ============================================================================
describe('Multiplayer: the player path and the DM path agree', () => {
  // The requirement the brief calls out. A player acts through
  // `actorPeerId` + ownership; the DM acts with `isDM`. Both must land on
  // identical state.
  const strip = (s) => {
    // timestamps and message ids differ by construction; compare everything else
    const clone = JSON.parse(JSON.stringify({ entities: s.entities, movement: s.movement }));
    for (const e of Object.values(clone.entities)) {
      if (e.lastAction) delete e.lastAction.ts;
      if (e.readied) delete e.readied.ts;
      if (e.helpedBy) delete e.helpedBy.ts;
    }
    return JSON.stringify(clone);
  };
  // v26.11: Hide now ROLLS Stealth when no result is given (CONTRACT 11jf), so
  // both paths are handed the same die; without it they differ by the roll,
  // not by the path.
  const sameDie = () => 0.5;
  const asPlayer = (actionId, details) => reducer(world(), {
    type: 'STANDARD_ACTION', entityId: 'pc', actionId, details, isDM: false, actorPeerId: 'p1', rng: sameDie });
  const asDM = (actionId, details) => reducer(world(), {
    type: 'STANDARD_ACTION', entityId: 'pc', actionId, details, isDM: true, rng: sameDie });

  test('every action produces identical state by either path', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      assert.equal(strip(asPlayer(k, DETAILS[k])), strip(asDM(k, DETAILS[k])), k);
    }
  });
  test('and identical confirmation text', () => {
    for (const k of STANDARD_ACTION_KEYS) {
      assert.equal(lastMsg(asPlayer(k, DETAILS[k])), lastMsg(asDM(k, DETAILS[k])), k);
    }
  });
  test('a player acting for a creature they do not control is refused', () => {
    const out = reducer(world(), { type: 'STANDARD_ACTION', entityId: 'orc',
      actionId: 'dodge', isDM: false, actorPeerId: 'p1' });
    assert.equal(out.entities.orc.economy.action, false);
    assert.match(lastMsg(out), /do not control/);
  });
  test('but the DM may act for any creature', () => {
    const out = reducer(world(), { type: 'STANDARD_ACTION', entityId: 'orc', actionId: 'dodge', isDM: true });
    assert.equal(out.entities.orc.economy.action, true);
  });
  test('an unauthorised player spends nothing at all', () => {
    const before = world();
    const out = reducer(before, { type: 'STANDARD_ACTION', entityId: 'orc',
      actionId: 'dodge', isDM: false, actorPeerId: 'p1' });
    assert.equal(strip(out), strip(before), 'state is untouched');
  });
  // v24.4: these three tested the `ECONOMY_TAKE_ACTION` alias, deleted as
  // superseded along with the legacy body it fell back to (CONTRACT 11ie). The
  // alias existed so an old call site could not diverge from STANDARD_ACTION;
  // there were no old call sites. What the first two actually asserted - Dodging
  // and Hidden through the unified path - is kept, pointed at that path.
  test('the unified action applies Dodging', () => {
    const out = asDM('dodge', {});
    assert.equal(entityHasCondition(out.entities.pc, 'Dodging'), true);
    assert.equal(out.entities.pc.economy.actionTaken, 'Dodge');
  });
  test('and Hidden, which the deleted alias originally did not', () => {
    const out = asDM('hide', {});
    assert.equal(entityHasCondition(out.entities.pc, 'Hidden'), true);
  });
  test('Attack is not in the standard set - it has its own path', () => {
    // the alias fell back to a legacy body for Attack and Cast a Spell. Both
    // have live paths: WEAPON_ATTACK and SPELL_CAST, each of which records
    // `actionTaken` through commitAction / castingTimeEconomyPatch.
    const plan = prepareAction(world(), { entityId: 'pc', kind: 'attack', isDM: true });
    assert.equal(plan.ok, true, plan.explanation);
    assert.equal(commitAction(world(), plan.plan).entities.pc.economy.actionTaken, 'Attack');
  });
});

// ============================================================================
describe('Validation agrees with the commit', () => {
  test('validate says ok exactly when the commit succeeds', () => {
    const cases = [
      [world(), 'dodge', {}, true],
      [world(PC({ conditions: ['Stunned'] })), 'dodge', {}, false],
      [world(PC({ surprised: true })), 'dodge', {}, false],
      [world(), 'help', {}, false],
      [world(), 'help', DETAILS.help, true],
      [world(), 'search', { skill: 'Vibes' }, false],
    ];
    for (const [s, k, d, expected] of cases) {
      const v = validateStandardAction(s, { entityId: 'pc', actionId: k, details: d, isDM: true });
      assert.equal(v.ok, expected, `${k} validate`);
      const out = reducer(s, { type: 'STANDARD_ACTION', entityId: 'pc', actionId: k, details: d, isDM: true });
      assert.equal(out.entities.pc.economy.action, expected, `${k} commit`);
    }
  });
  test('an unknown action is refused by both', () => {
    assert.equal(validateStandardAction(world(), { entityId: 'pc', actionId: 'teleport', isDM: true }).ok, false);
    const out = take(world(), 'teleport');
    assert.equal(out.entities.pc.economy.action, false);
  });
  test('an unknown creature is refused', () => {
    assert.equal(validateStandardAction(world(), { entityId: 'ghost', actionId: 'dodge', isDM: true }).ok, false);
  });
  test('confirmation text for an unknown action is empty rather than throwing', () => {
    assert.equal(standardActionConfirmation(world(), 'pc', 'teleport', {}), '');
  });
});
