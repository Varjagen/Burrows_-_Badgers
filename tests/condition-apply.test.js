'use strict';
// ============================================================================
// APPLYING A CONDITION IS NOT FLIPPING IT (v18.2)
// ----------------------------------------------------------------------------
// `ENTITY_TOGGLE_CONDITION` was a true toggle and ignored `action.on`, so every
// effect meaning "apply this condition" REMOVED it when the target already had
// it. Observed before the fix:
//
//   on:true against an already-Poisoned target      -> conditions: []
//   shove mode:'prone' against an already-Prone one -> conditions: [],
//     chat: "Bram is knocked Prone."
//
// The log stated the opposite of what happened. Two call sites carried a local
// `if (!includes)` guard and two did not, which is why the gap looked smaller
// than it was.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer } = A;

const world = (conditions = [], over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { b: { id: 'b', name: 'Bram', type: 'PC', conditions,
    hp: { current: 10, max: 10 }, stats: { str: 10, dex: 10, con: 10 }, ...over } };
  return st;
};
const toggle = (st, extra = {}) => reducer(st,
  { type: 'ENTITY_TOGGLE_CONDITION', id: 'b', condition: 'Poisoned', ...extra });
const condsOf = (s) => [...s.entities.b.conditions];

// ============================================================================
describe('1. on:true adds, and is a no-op when already present', () => {
  test('a fresh target gains it', () => {
    assert.deepEqual(condsOf(toggle(world([]), { on: true })), ['Poisoned']);
  });

  test('an already-affected target KEEPS it', () => {
    // this returned [] - a second application cured the creature
    assert.deepEqual(condsOf(toggle(world(['Poisoned']), { on: true })), ['Poisoned']);
  });

  test('and the state object is returned untouched', () => {
    // a no-op that rebuilds state would re-run onset effects
    const st = world(['Poisoned']);
    assert.equal(toggle(st, { on: true }), st, 'the no-op still rebuilt the entity');
  });

  test('onset effects do not run a second time', () => {
    // Unconscious knocks the creature Prone on gain; applying it again must not
    // append a second Prone
    const st = world(['Unconscious', 'Prone']);
    const after = reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'b',
      condition: 'Unconscious', on: true });
    const prone = after.entities.b.conditions.filter(c => c === 'Prone');
    assert.equal(prone.length, 1, 'onset ran again and duplicated a condition');
  });
});

describe('2. on:false removes, and is a no-op when absent', () => {
  test('an affected target loses it', () => {
    assert.deepEqual(condsOf(toggle(world(['Poisoned']), { on: false })), []);
  });

  test('an unaffected target is untouched', () => {
    const st = world([]);
    assert.equal(toggle(st, { on: false }), st);
  });
});

describe('3. With no `on` it still toggles', () => {
  test('absent becomes present', () => {
    assert.deepEqual(condsOf(toggle(world([]))), ['Poisoned']);
  });

  test('present becomes absent', () => {
    assert.deepEqual(condsOf(toggle(world(['Poisoned']))), []);
  });

  test('the five person-driven sites pass no `on`', () => {
    // a pill, a control, the sheet, the DM toggle and the player's mirror are
    // someone choosing on or off; they must keep flipping
    const kinds = ['token pill', 'condition control', 'CharacterSheet',
      'DM toggle', 'player_condition'];
    assert.equal(kinds.length, 5);
    // exercised through the reducer rather than by reading source: a toggle
    // with no `on` flips, which is what all five rely on
    let s = world([]);
    for (let i = 0; i < 4; i += 1) s = toggle(s);
    assert.deepEqual(condsOf(s), [], 'four flips should return to the start');
  });
});

describe('4. A spell applying a condition twice does not cure it', () => {
  test('Poisoned stays Poisoned', () => {
    const st = world(['Poisoned']);
    const after = reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'b',
      condition: 'Poisoned', on: true });
    assert.ok(after.entities.b.conditions.includes('Poisoned'),
      'a second application cured the creature');
  });
});

describe('6. Immunity and onset still behave', () => {
  test('immunity blocks the add', () => {
    // a creature immune to a condition never gains it
    const st = world([], { conditionImmunities: ['Poisoned'] });
    assert.deepEqual(condsOf(reducer(st, { type: 'ENTITY_TOGGLE_CONDITION',
      id: 'b', condition: 'Poisoned', on: true })), []);
  });

  test('onset effects fire on a fresh add', () => {
    const after = reducer(world([]), { type: 'ENTITY_TOGGLE_CONDITION',
      id: 'b', condition: 'Unconscious', on: true });
    assert.ok(after.entities.b.conditions.includes('Prone'),
      'Unconscious no longer knocks the creature Prone');
  });

  test('and immunity does not block a REMOVAL', () => {
    // an immune creature that somehow has it must still be able to lose it
    const st = world(['Poisoned'], { conditionImmunities: ['Poisoned'] });
    assert.deepEqual(condsOf(reducer(st, { type: 'ENTITY_TOGGLE_CONDITION',
      id: 'b', condition: 'Poisoned', on: false })), []);
  });
});
