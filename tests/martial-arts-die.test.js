'use strict';
// ============================================================================
// THE MARTIAL ARTS DIE FOR MONK WEAPONS (v26.45)
// ----------------------------------------------------------------------------
// "You can roll a d4 in place of the normal damage of your unarmed strike or
// monk weapon" (d6 at 5th, d8 at 11th, d10 at 17th). The unarmed strike had
// the die; a monk weapon never did. The larger of the two dice is now used,
// unarmoured and without a shield. (CONTRACT 11kn)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const monk = (level, o = {}) => A.applyLevelUp({ id: 'm', name: 'Mo', type: 'PC', class: 'Monk', level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 10, dex: 16 }, economy: A.baseEconomy(), items: [], spellbook: [],
  weaponProfs: { simple: true, martial: false, specific: ['Shortsword'] }, ...o }, { level });
const W = (name, sides, o = {}) => ({ id: name, name, category: 'simple', kind: 'melee', damage: { count: 1, sides, type: 'Bludgeoning' }, ...o });
const sides = (e, w) => get('weaponDamage')(e, w, {}).sides;

describe('A monk weapon rolls the Martial Arts die when it is larger', () => {
  test('a dagger at 5th level: d6, not d4', () => assert.equal(sides(monk(5), W('Dagger', 4)), 6));
  test('a quarterstaff at 11th: d8; at 1st it keeps its d6', () => {
    assert.equal(sides(monk(11), W('Quarterstaff', 6)), 8);
    assert.equal(sides(monk(1), W('Quarterstaff', 6)), 6);
  });
  test('a weapon of several dice keeps them', () => {
    const d = get('weaponDamage')(monk(5), { ...W('Flail-staff', 4), damage: { count: 2, sides: 4, type: 'Bludgeoning' } }, {});
    assert.deepEqual([d.count, d.sides], [2, 4]);
  });
  test('a shortsword counts; a greatclub (two-handed) and a bow do not', () => {
    assert.equal(sides(monk(17), W('Shortsword', 6, { category: 'martial' })), 10);
    assert.equal(sides(monk(17), W('Greatclub', 8, { twoHanded: true })), 8);
    assert.equal(sides(monk(17), W('Shortbow', 6, { kind: 'ranged' })), 6);
  });
  test('not in armour or with a shield; not for a non-monk', () => {
    assert.equal(sides(monk(11, { armor: { name: 'Leather', category: 'light', baseAc: 11 } }), W('Dagger', 4)), 4);
    assert.equal(sides(monk(11, { shield: { name: 'Shield', acBonus: 2 } }), W('Dagger', 4)), 4);
    const fighter = A.applyLevelUp({ id: 'f', name: 'F', type: 'PC', class: 'Fighter', level: 10, conditions: [], hp: { current: 9, max: 9 },
      stats: { str: 10, dex: 16 }, economy: A.baseEconomy(), items: [], spellbook: [] }, { level: 11 });
    assert.equal(sides(fighter, W('Dagger', 4)), 4);
    // a strike with no die: the monk rolls the d4, the fighter does not
    const SAP = { id: 'sap', name: 'Sap', category: 'simple', kind: 'melee', damage: { count: 0, sides: 0, flat: 1, type: 'Bludgeoning' } };
    assert.equal(sides(monk(1), SAP), 4);
    assert.equal(sides(fighter, SAP), 0);
  });
  test('an Armoury dagger, through the attack itself', () => {
    const m = monk(5);
    const d = get('weaponFromPreset')(get('allWeaponPresets')().find(p => p.name === 'Dagger'), m);
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { m: { ...m, weapons: [d] }, o: { id: 'o', name: 'Orc', type: 'Monster', conditions: [], hp: { current: 9, max: 9 }, ac: 5, stats: {}, economy: A.baseEconomy() } };
    const r = A.prepareWeaponAttack(st, { attackerId: 'm', targetId: 'o', weaponId: d.id, isDM: true, distFt: 5 });
    assert.equal(r.plan.damage.sides, 6);
  });
});
