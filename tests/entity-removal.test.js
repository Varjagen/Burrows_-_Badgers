'use strict';
// ============================================================================
// DELETING A CREATURE CLEANS UP AFTER IT (v26.35)
// ----------------------------------------------------------------------------
// ENTITY_DELETE - the DM's delete - removed the creature, its tokens, its
// order slot and its claims, and nothing else:
//   * the initiative pointer stayed where it was, so deleting someone earlier
//     in the order handed the turn to the next creature (or past the end);
//   * a deleted caster's concentration effects stayed on their targets - a
//     Hold Person held after its caster was gone;
//   * everything that pointed at it stayed pointing (v26.34 fixed this for
//     SUMMON_DISMISS only).
// Both now share `removeEntities`. SPELL_EFFECT_END also stripped a condition
// another active effect still gave the creature. (CONTRACT 11kd)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'Monster', conditions: [], hp: { current: 20, max: 20 }, stats: {}, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { a: E('a'), b: E('b'), c: E('c'), d: E('d', { type: 'PC' }) };
  st.tokens = Object.fromEntries(Object.keys(st.entities).map((id, i) => [`t${id}`, { id: `t${id}`, entityId: id, mapId: 'm', x: i * 50, y: 0 }]));
  st.entityOrder = ['a', 'b', 'c', 'd'];
  st.claims = { p1: { pc: 'd', familiars: [], playerName: 'P' } };
  st.initiative = { active: true, entries: ['a', 'b', 'c', 'd'].map(entityId => ({ entityId })), turn: 2, round: 1 };
  return st;
};
const del = (st, id) => A.reducer(st, { type: 'ENTITY_DELETE', id });
const whoseTurn = (st) => st.initiative.entries[st.initiative.turn]?.entityId;

describe('Deleting a creature', () => {
  test('earlier in the order: the turn stays with the creature whose turn it is', () => {
    assert.equal(whoseTurn(world()), 'c', 'fixture');
    assert.equal(whoseTurn(del(world(), 'a')), 'c');
  });
  test('whose turn it is: the pointer stays in range', () => {
    let st = world();
    st.initiative = { ...st.initiative, turn: 3 };
    st = del(st, 'd');
    assert.ok(st.initiative.turn < st.initiative.entries.length);
  });
  test('its tokens, order slot and claim go too', () => {
    const st = del(world(), 'd');
    assert.equal(st.entities.d, undefined);
    assert.equal(st.tokens.td, undefined);
    assert.deepEqual(plain(st.entityOrder), ['a', 'b', 'c']);
    assert.equal(st.claims.p1.pc, null);
  });
  test('a caster\'s concentration effect ends on its target', () => {
    let st = world();
    st.entities.b = { ...st.entities.b, concentratingOn: 'Hold Person' };
    st.entities.c = { ...st.entities.c, conditions: ['Paralyzed'] };
    st.activeSpellEffects = [{ id: 'fx', casterId: 'b', spellName: 'Hold Person', concentration: true, condition: 'Paralyzed', affectedEntityIds: ['c'] }];
    st = del(st, 'b');
    assert.equal(st.entities.c.conditions.includes('Paralyzed'), false, 'still held by a caster who is gone');
    assert.equal((st.activeSpellEffects || []).length, 0);
  });
  test('what pointed at it is cleared: its grapple, a fear it caused, modifiers on it', () => {
    let st = world();
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Frightened', on: true, sourceId: 'a' });
    st = { ...st, entities: { ...st.entities, b: { ...st.entities.b, grapplingId: 'a' } },
      rollModifiers: [A.makeRollModifier({ id: 'm', targetId: 'a', applies: { kind: 'attack' }, effect: { type: 'adv' } })] };
    st = del(st, 'a');
    assert.equal(st.entities.c.conditions.includes('Frightened'), false);
    assert.equal(st.entities.b.grapplingId, null);
    assert.equal(st.rollModifiers.length, 0);
  });
  test('the movement it was making is closed', () => {
    let st = world();
    st.movement = { entityId: 'c', mode: 'walk', usedFt: 10 };
    assert.equal(del(st, 'c').movement, null);
  });
});

describe('Ending one spell effect', () => {
  test('leaves a condition another active effect still gives', () => {
    let st = world();
    st.entities.c = { ...st.entities.c, conditions: ['Frightened'] };
    st.activeSpellEffects = [
      { id: 'f1', casterId: 'a', condition: 'Frightened', affectedEntityIds: ['c'] },
      { id: 'f2', casterId: 'b', condition: 'Frightened', affectedEntityIds: ['c'] }];
    st = A.reducer(st, { type: 'SPELL_EFFECT_END', id: 'f1' });
    assert.equal(st.entities.c.conditions.includes('Frightened'), true, 'Fear 2 was ended with Fear 1');
    st = A.reducer(st, { type: 'SPELL_EFFECT_END', id: 'f2' });
    assert.equal(st.entities.c.conditions.includes('Frightened'), false);
  });
  test('clears the condition\'s source with it', () => {
    let st = world();
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Charmed', on: true, sourceId: 'a' });
    st.activeSpellEffects = [{ id: 'ch', casterId: 'a', condition: 'Charmed', affectedEntityIds: ['c'] }];
    st = A.reducer(st, { type: 'SPELL_EFFECT_END', id: 'ch' });
    assert.equal(plain(st.entities.c.conditionSources || {}).Charmed, undefined);
  });
});

describe('Ending concentration', () => {
  test('clears the source of the condition it ends', () => {
    let st = world();
    st = A.reducer(st, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Charmed', on: true, sourceId: 'b' });
    st.entities.b = { ...st.entities.b, concentratingOn: 'Charm Person' };
    st.activeSpellEffects = [{ id: 'fx', casterId: 'b', concentration: true, condition: 'Charmed', affectedEntityIds: ['c'] }];
    st = A.reducer(st, { type: 'CONCENTRATION_DROP', casterId: 'b' });
    assert.equal(st.entities.c.conditions.includes('Charmed'), false);
    assert.equal(plain(st.entities.c.conditionSources || {}).Charmed, undefined);
  });
});
