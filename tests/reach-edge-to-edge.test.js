'use strict';
// ============================================================================
// REACH IS MEASURED EDGE TO EDGE - A TABLE DECISION (v26.72)
// ----------------------------------------------------------------------------
// Distance between two creatures is the gap between their footprints (11.3).
// Confirmed by the table in v26.72: two Medium creatures with a 5 ft gap
// between them can hit each other with a 5 ft weapon or a touch spell; a
// 10 ft gap is out of reach. Every path that measures a creature against a
// reach or a range reads the same number, so this pins them together.
// (CONTRACT 11lo)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const TOUCH = { id: 'touch', name: 'Touch', level: 0, prepared: true, targets: 1, range: 5, targetType: 'creature',
  castingTime: { type: 'action', amount: 1, unit: 'action' }, components: { verbal: true, somatic: true, material: false },
  dmg: { on: true, parts: [{ count: 1, sides: 8, flat: 0, type: 'Necrotic' }], toHit: true }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const C = (id, o = {}) => ({ id, name: id, type: id === 'p' ? 'PC' : 'Monster', faction: id === 'p' ? 'party' : 'orcs', conditions: [],
  class: id === 'p' ? 'Wizard' : undefined, level: 5, hp: { current: 30, max: 30 }, ac: 10, stats: { str: 14, int: 16 },
  economy: A.baseEconomy(), weaponProfs: { simple: true, martial: true }, weapons: [SWORD], spellbook: [TOUCH], spellSlotsUsed: {}, ...o });
// PX_PER_FOOT is 10: x = 50 is touching (0 ft gap), 100 a 5 ft gap, 150 a 10 ft gap
const world = (x) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: C('p'), o: C('o') };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const swing = (x) => !!A.reducer(world(x), { type: 'WEAPON_ATTACK', rng: () => 0.5, request: { attackerId: 'p', targetId: 'o', weaponId: 'ls', isDM: true } }).activeAttack;
const touch = (x) => A.prepareSpellCast(world(x), { casterId: 'p', spellId: 'touch', isDM: true, targetIds: ['o'] }).ok;

describe('Two Medium creatures', () => {
  test('touching, and with a 5 ft gap: a 5 ft weapon reaches', () => {
    assert.equal(swing(50), true);
    assert.equal(swing(100), true);
  });
  test('with a 10 ft gap: it does not', () => {
    assert.equal(swing(150), false);
  });
  test('a touch spell agrees with the weapon, both ways', () => {
    assert.deepEqual([touch(50), touch(100), touch(150)], [true, true, false]);
  });
  test('the measure itself: the gap between footprints', () => {
    const t = (x) => ({ x, y: 0 });
    assert.deepEqual([50, 100, 150].map(x => A.tokenEdgeDistanceFt(t(0), t(x), C('p'), C('o'))), [0, 5, 10]);
  });
});
