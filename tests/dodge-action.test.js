'use strict';
// ============================================================================
// THE DODGE ACTION (v26.10)
// ----------------------------------------------------------------------------
// 2014: "Until the start of your next turn, any attack roll made against you
// has disadvantage if you can see the attacker, and you make Dexterity saving
// throws with advantage. You lose this benefit if you are incapacitated or if
// your speed drops to 0."
//
// Taking Dodge spent the action and added the marker 'Dodging'. Nothing read
// the marker and nothing removed it: measured in v26.9, an orc's attack on a
// Dodging creature rolled normally, its DEX save rolled normally, and it was
// still Dodging after its next turn began. (CONTRACT 11je)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } }], ...o });

// Dee then the orc, in combat, Dee's turn
const world = (dee = {}, orc = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { d: E('d', { name: 'Dee', ...dee }), orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs', ...orc }) };
  st.tokens = { td: { id: 'td', entityId: 'd', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'orc', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'd' }, { entityId: 'orc' }], turn: 0, round: 1 };
  st.movement = { entityId: 'd', mode: 'walk', usedFt: 0, dashCount: 0 };
  return st;
};
const dodge = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'd', actionId: 'dodge', isDM: true, details: {} });
// add a condition to Dee after Dodging, as play would
const withCond = (st, c) => ({ ...st, entities: { ...st.entities, d: { ...st.entities.d, conditions: [...st.entities.d.conditions, c] } } });
const attackOnDee = (st) => get('prepareWeaponAttack')(st, { attackerId: 'orc', targetId: 'd', weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 }).plan.attack;
const deeSave = (st, ability = 'dex') => get('resolveSaveWithConditions')(st, 'd', { ability, dc: 10, d20a: 3, d20b: 17 });

describe('While Dodging', () => {
  test('attacks against the dodger have disadvantage', () => {
    assert.equal(attackOnDee(world()).advMode, 'normal', 'fixture: disadvantage before Dodge');
    assert.equal(attackOnDee(dodge(world())).advMode, 'disadvantage');
  });
  test('and it makes Dexterity saves with advantage, saying why', () => {
    const r = deeSave(dodge(world()));
    assert.equal(r.advMode, 'advantage');
    assert.ok(r.conditionReasons.some(x => /Dodging/.test(x)));
  });
  test('but not other saves', () => {
    assert.equal(deeSave(dodge(world()), 'wis').advMode, 'normal');
  });
  test('nor does it touch the dodger\'s own attacks', () => {
    // a fresh economy: Dodge spent this turn's action
    const st = dodge(world());
    st.entities.d = { ...st.entities.d, economy: A.baseEconomy() };
    const r = get('prepareWeaponAttack')(st, { attackerId: 'd', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 });
    assert.equal(r.plan.attack.advMode, 'normal');
  });
});

describe('It is lost when the dodger cannot benefit', () => {
  test('incapacitated', () => {
    // plain Incapacitated, which leaves the speed alone - Stunned would also
    // zero the speed and so pass on the speed clause instead
    const st = withCond(dodge(world()), 'Incapacitated');
    const plan = get('prepareWeaponAttack')(st, { attackerId: 'orc', targetId: 'd', weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 }).plan;
    assert.ok(!(plan.reasons || []).some(x => /Dodging/.test(x)), 'an incapacitated creature still Dodges');
    assert.notEqual(deeSave(st).advMode, 'advantage');
  });
  test('speed 0 (Grappled)', () => {
    const st = withCond(dodge(world()), 'Grappled');
    assert.equal(attackOnDee(st).advMode, 'normal');
    assert.equal(deeSave(st).advMode, 'normal');
  });
  test('an attacker the dodger cannot see gets no disadvantage from it', () => {
    // an invisible orc: Invisible already gives the orc advantage; Dodge must
    // not cancel it, because the dodger cannot see where the blow comes from
    const st = dodge(world({}, { conditions: ['Invisible'] }));
    assert.equal(attackOnDee(st).advMode, 'advantage');
  });
});

describe('It lasts until the start of the dodger\'s next turn', () => {
  test('through the orc\'s turn, gone when Dee\'s begins', () => {
    let st = dodge(world());
    st = A.reducer(st, { type: 'INIT_ADVANCE' });                  // the orc's turn
    assert.equal(attackOnDee(st).advMode, 'disadvantage', 'Dodge ended before the orc attacked');
    st = A.reducer(st, { type: 'INIT_ADVANCE' });                  // Dee again
    assert.ok(!st.entities.d.conditions.includes('Dodging'), 'still Dodging on the next turn');
    assert.equal(attackOnDee(st).advMode, 'normal');
  });
  test('the orc\'s own turn starting does not end Dee\'s Dodge', () => {
    let st = dodge(world());
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.ok(st.entities.d.conditions.includes('Dodging'));
  });
});
