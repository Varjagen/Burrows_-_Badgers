'use strict';
// ============================================================================
// LEAVING REACH PROVOKED NOTHING (v9.91)
// ----------------------------------------------------------------------------
// `pendingOpportunityFor` existed. `OPPORTUNITY_PENDING`, `OPPORTUNITY_RESOLVE`
// and `OPPORTUNITY_ATTACK` all existed in the reducer. `provokesOpportunityAttack`
// existed and was correct. `prepareMove` even reported "Leaving the reach of X
// provokes an opportunity attack" in its movement preview.
//
// Nothing called any of it. `MOVE_TOKEN` completed the move without asking, so
// walking out of a hostile's reach cost the mover nothing and gave the reactor
// nothing - while the preview said otherwise, which is the worst version: the
// rule was advertised and not enforced.
//
// Third producer-without-a-consumer this session (§ 11ca, § 11ce). These tests
// assert the CONSEQUENCES - the move parks, the reaction is spent, the token
// arrives - rather than that a helper returns a value, because returning the
// right value is exactly what the broken build already did.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const reducer = get('reducer');
const PX = 10; // PX_PER_FOOT - a const, so not visible on the sandbox global

const being = (id, name, type, o = {}) => ({
  id, name, type, conditions: [], exhaustion: 0,
  hp: { current: 20, max: 20 },
  stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
  speeds: { walk: 60 }, items: [],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false },
  ...o,
});

// Hero at the origin, Orc adjacent (5 ft). Hero walks 40 ft away.
function world({ hero = {}, orc = {}, extraFoes = [] } = {}) {
  const entities = { hero: being('hero', 'Hero', 'PC', hero), orc: being('orc', 'Orc', 'Monster', orc) };
  const tokens = {
    t1: { id: 't1', entityId: 'hero', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 0, y: 5 * PX },
  };
  extraFoes.forEach((f, i) => {
    entities[f.id] = being(f.id, f.name, 'Monster', f.props || {});
    tokens[`tx${i}`] = { id: `tx${i}`, entityId: f.id, mapId: 'm', x: f.x, y: f.y };
  });
  return { currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], entities, tokens,
    movement: { entityId: 'hero', usedFt: 0 },
    // v10.1: COMBAT IS ON. These fixtures originally had no `initiative` at
    // all, so every assertion below was really asserting that an opportunity
    // attack fires with initiative INACTIVE - the bug that parked a player's
    // out-of-combat move at its old position while telling them it was
    // accepted. The tests passed because they encoded it.
    initiative: { active: true, entries: [{ entityId: 'hero' }, { entityId: 'orc' }], turn: 0, round: 1 } };
}
const walkAway = (w, req = {}) => reducer(w,
  { type: 'MOVE_TOKEN', request: { tokenId: 't1', toX: 40 * PX, toY: 0, isDM: true, kind: 'walk', ...req } });

// ============================================================================
describe('Leaving a hostile\'s reach parks an opportunity attack', () => {
  test('the move does not silently complete any more', () => {
    const out = walkAway(world());
    assert.ok(out.pendingOpportunity, 'walking out of reach still provokes nothing');
  });

  test('and the token has NOT moved yet - the decision comes first', () => {
    const out = walkAway(world());
    assert.equal(out.tokens.t1.x, 0, 'the move completed before the reaction was offered');
  });

  test('the pending record names both sides', () => {
    const p = walkAway(world()).pendingOpportunity;
    assert.equal(p.reactorId, 'orc');
    assert.equal(p.moverId, 'hero');
    assert.ok(p.id, 'no id to resolve against');
  });
});

describe('Resolving it finishes the move either way', () => {
  test('accepting spends the reactor\'s reaction', () => {
    let out = walkAway(world());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.equal(out.entities.orc.economy.reaction, true, 'the attack cost nothing');
  });

  test('accepting still lets the mover arrive', () => {
    let out = walkAway(world());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.equal(out.tokens.t1.x, 40 * PX, 'the mover was stranded by the reaction');
    assert.equal(out.pendingOpportunity, null);
  });

  test('declining leaves the reaction unspent and still moves', () => {
    let out = walkAway(world());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: false });
    assert.equal(out.entities.orc.economy.reaction, false);
    assert.equal(out.tokens.t1.x, 40 * PX);
  });

  test('the table is told what happened', () => {
    let out = walkAway(world());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.match(out.chat.map(c => c.text).join(' | '), /opportunity attack against Hero/i);
  });

  test('the parked move cannot re-ask the same reactor - no infinite loop', () => {
    let out = walkAway(world());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.equal(out.pendingOpportunity, null,
      'resolving parked the very same attack again');
  });
});

// ============================================================================
describe('Nimble Escape', () => {
  test('an explicit flag suppresses the attack', () => {
    assert.equal(walkAway(world({ hero: { nimbleEscape: true } })).pendingOpportunity, undefined);
  });

  test('and the mover just goes', () => {
    const out = walkAway(world({ hero: { nimbleEscape: true } }));
    assert.equal(out.tokens.t1.x, 40 * PX);
  });

  test('a creature whose PROSE trait block names it is covered too', () => {
    // monster traits in this app are free text - 91 of 152 presets use it - so
    // a structured flag alone would miss every stat block already written
    const prose = { abilities: 'Speed: Walk 30 ft.\n\n• Nimble Escape. The goblin can take the Disengage or Hide action as a bonus action on each of its turns.' };
    assert.equal(walkAway(world({ hero: prose })).pendingOpportunity, undefined);
  });

  test('a structured feature list is read as well', () => {
    const feat = { features: [{ name: 'Nimble Escape', desc: '' }] };
    assert.equal(walkAway(world({ hero: feat })).pendingOpportunity, undefined);
  });

  test('an explicit FALSE overrides prose that merely mentions it', () => {
    const both = { nimbleEscape: false, abilities: 'Fears the Nimble Escape of others.' };
    assert.ok(walkAway(world({ hero: both })).pendingOpportunity,
      'the GM could not turn the trait off');
  });

  test('an unrelated ability is not mistaken for the trait', () => {
    const w = world({ hero: { abilities: 'Nimble. Escape artist. Moves quickly.' } });
    assert.ok(walkAway(w).pendingOpportunity, '"Nimble." and "Escape" matched as one trait');
  });
});

// ============================================================================
describe('Outside combat there are no opportunity attacks', () => {
  // A reaction is a combat resource. With initiative inactive there is no turn
  // to spend one on, and nobody to answer the prompt - so v9.91 parked the move
  // forever and the token stayed where it was.
  const peaceful = () => {
    const w = world();
    w.initiative = { active: false, entries: [], turn: 0, round: 1 };
    w.movement = null;
    return w;
  };

  test('walking out of a hostile\'s reach parks nothing', () => {
    const out = walkAway(peaceful());
    assert.equal(out.pendingOpportunity, undefined,
      'an out-of-combat move waits for a reaction nobody can take');
  });

  test('and the token actually arrives', () => {
    const out = walkAway(peaceful());
    assert.equal(out.tokens.t1.x, 40 * PX,
      'the host held the token while reporting the move accepted');
  });

  test('the preview agrees - it does not advertise an attack that cannot happen', () => {
    const out = walkAway(peaceful());
    assert.equal(out.lastMoveResult.opportunity.provokes, false);
    assert.match(out.lastMoveResult.opportunity.why, /not in combat/);
  });

  test('nobody is even listed as a provoker', () => {
    const provokers = get('opportunityProvokersFor')(
      peaceful(), 'hero', { x: 0, y: 0 }, { x: 40 * PX, y: 0 });
    assert.equal([...provokers].length, 0);
  });

  test('but the same move DOES provoke once combat starts', () => {
    // the exemption must be the initiative flag, not something incidental
    assert.ok(walkAway(world()).pendingOpportunity, 'in-combat attacks were broken instead');
  });
});

// ============================================================================
describe('The existing exemptions still hold', () => {
  test('Disengage suppresses it', () => {
    const disengaged = { economy: { action: false, bonus: false, reaction: false,
      freeInteraction: false, attacksMade: 0, actionTaken: null, disengaged: true } };
    assert.equal(walkAway(world({ hero: disengaged })).pendingOpportunity, undefined);
  });

  test('forced movement does not provoke', () => {
    // `kind: 'forced'` is the canonical marker - `moveRequestForced` sets it and
    // `prepareMove` reads it. An earlier draft of this test asserted on a
    // `forced: true` property that nothing in the app sets, so it passed while
    // a shove was in fact parking for an opportunity attack.
    const out = walkAway(world(), { kind: 'forced' });
    assert.equal(out.pendingOpportunity, undefined, 'a shove provoked an attack');
    assert.equal(out.lastMoveResult.opportunity.provokes, false,
      'the preview and the enforcement must agree');
  });

  test('a teleport does not provoke', () => {
    assert.equal(walkAway(world(), { kind: 'teleport' }).pendingOpportunity, undefined);
  });

  test('a reactor who has already used their reaction cannot attack', () => {
    const spent = { economy: { action: false, bonus: false, reaction: true,
      freeInteraction: false, attacksMade: 0, actionTaken: null, disengaged: false } };
    assert.equal(walkAway(world({ orc: spent })).pendingOpportunity, undefined);
  });

  test('an incapacitated reactor cannot attack', () => {
    assert.equal(walkAway(world({ orc: { conditions: ['Incapacitated'] } })).pendingOpportunity, undefined,
      'an incapacitated creature took a reaction');
  });

  test('an ALLY you walk away from does not attack you', () => {
    const w = world();
    w.entities.orc = { ...w.entities.orc, type: 'PC' };
    assert.equal(walkAway(w).pendingOpportunity, undefined);
  });

  test('moving while STAYING in reach provokes nothing', () => {
    // The hero starts at exactly 5 ft, so a step directly away - even a short
    // one - genuinely leaves reach and SHOULD provoke. This one circles: it
    // ends 3.6 ft from the orc, still inside reach, and not in its space.
    const out = reducer(world(),
      { type: 'MOVE_TOKEN', request: { tokenId: 't1', toX: 3 * PX, toY: 3 * PX, isDM: true, kind: 'walk' } });
    assert.equal(out.lastMoveResult.ok, true, out.lastMoveResult.explanation);
    assert.equal(out.pendingOpportunity, undefined, 'circling within reach provoked an attack');
    assert.equal(out.tokens.t1.x, 3 * PX, 'a harmless step was blocked');
  });
});

// ============================================================================
describe('Two enemies each get their own attack', () => {
  // the original helper returned only the FIRST provoker, so a move past two
  // enemies could offer at most one reaction
  const twoFoes = () => world({ extraFoes: [{ id: 'wolf', name: 'Wolf', x: 5 * PX, y: 0 }] });

  test('both are detected', () => {
    const provokers = get('opportunityProvokersFor')(
      twoFoes(), 'hero', { x: 0, y: 0 }, { x: 40 * PX, y: 0 });
    assert.equal([...provokers].length, 2, `got ${[...provokers].join(',')}`);
  });

  test('the first resolution parks the second', () => {
    let out = walkAway(twoFoes());
    const first = out.pendingOpportunity.reactorId;
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.ok(out.pendingOpportunity, 'the second enemy never got their attack');
    assert.notEqual(out.pendingOpportunity.reactorId, first, 'the same enemy was asked twice');
  });

  test('and the move completes once both have answered', () => {
    let out = walkAway(twoFoes());
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    out = reducer(out, { type: 'OPPORTUNITY_RESOLVE', accept: true });
    assert.equal(out.pendingOpportunity, null);
    assert.equal(out.tokens.t1.x, 40 * PX, 'the mover never arrived');
    assert.equal(out.entities.orc.economy.reaction, true);
    assert.equal(out.entities.wolf.economy.reaction, true);
  });
});

// ============================================================================
describe('The decision can actually be made', () => {
  // the reducer cases existed with no UI: the move would park and never finish
  const mount = (st) => {
    const dispatched = [];
    const tree = H.renderTree(get('OpportunityAttackPrompt'), {
      state: st, dispatch: (a) => dispatched.push(a), toast: () => {} });
    const buttons = tree.root.findAll(n => typeof n.type === 'string'
      && typeof n.props?.onClick === 'function', { deep: true });
    const html = JSON.stringify(tree.toJSON() ?? '');
    return { dispatched, buttons, html, done: () => tree.unmount() };
  };

  test('nothing renders when no attack is pending', () => {
    const m = mount(world());
    assert.equal(m.html, '""', 'the prompt shows with nothing to decide');
    m.done();
  });

  test('a parked attack renders a prompt naming both creatures', () => {
    const m = mount(walkAway(world()));
    assert.match(m.html, /Hero/);
    assert.match(m.html, /Orc/);
    m.done();
  });

  test('it offers exactly two choices', () => {
    const m = mount(walkAway(world()));
    assert.equal(m.buttons.length, 2, 'the GM cannot both take and decline');
    m.done();
  });

  test('each choice dispatches a resolution', () => {
    const m = mount(walkAway(world()));
    for (const b of m.buttons) b.props.onClick();
    const res = m.dispatched.filter(a => a.type === 'OPPORTUNITY_RESOLVE');
    assert.equal(res.length, 2);
    assert.ok(res.some(a => a.accept === true), 'no way to take the attack');
    assert.ok(res.some(a => a.accept === false), 'no way to decline');
    m.done();
  });

  test('a vanished creature still offers a way out - the move is parked', () => {
    const st = walkAway(world());
    delete st.entities.orc;
    const m = mount(st);
    assert.ok(m.buttons.length >= 1, 'the move is stranded with no way to continue');
    m.buttons[0].props.onClick();
    assert.ok(m.dispatched.some(a => a.type === 'OPPORTUNITY_RESOLVE'));
    m.done();
  });
});
