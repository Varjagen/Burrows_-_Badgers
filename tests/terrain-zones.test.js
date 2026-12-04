'use strict';
// ============================================================================
// PAINTED TERRAIN AND WATER (v26.74)
// ----------------------------------------------------------------------------
// The GM's "difficult" and "flood" zones were pictures: difficult terrain was a
// button the mover had to press, water cost nothing, and the underwater weapon
// rules were written and read by nothing. (CONTRACT 11lq)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const DAGGER = { id: 'dg', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, properties: ['finesse', 'light', 'thrown'], damage: { count: 1, sides: 4, type: 'Piercing' } };
const BOW = { id: 'bow', name: 'Longbow', category: 'martial', kind: 'ranged', range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const C = (id, o = {}) => ({ id, name: id, type: id === 'p' ? 'PC' : 'Monster', faction: id === 'p' ? 'party' : 'orcs', conditions: [],
  hp: { current: 30, max: 30 }, ac: 5, stats: { str: 14, dex: 14 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  weaponProfs: { simple: true, martial: true }, weapons: [SWORD, DAGGER, BOW], ...o });
const square = (x, y, half = 40) => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
const world = ({ p = C('p'), ox = 50, zones = [], combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, o: C('o') };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: ox, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.hazards = { m: zones.map(([kind, pts], i) => ({ id: `hz${i}`, type: 'polygon', hazardKind: kind, points: pts, visible: true })) };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  st.movement = { entityId: 'p', mode: 'walk', usedFt: 0, dashCount: 0 };
  return st;
};
const move = (st, toX, toY = 200) => A.prepareMove(st, { tokenId: 'tp', toX, toY, isDM: true });

describe('Difficult terrain zones', () => {
  test('a move into one costs double; a move elsewhere does not', () => {
    const into = move(world({ zones: [['difficult', square(0, 100, 60)]] }), 0, 100);
    assert.equal(into.costFt, 20);
    const clear = move(world({ zones: [['difficult', square(300, 300, 40)]] }), 0, 100);
    assert.equal(clear.costFt, 10);
  });
  test('the budget clamps on it: 30 ft of speed carries 15 ft through it', () => {
    const r = move(world({ zones: [['difficult', square(0, 300, 400)]] }), 0, 300);
    assert.equal(r.distanceFt, 15);
  });
  test('a flier passes over it', () => {
    const st = world({ p: C('p', { speeds: { walk: 30, fly: 30 } }), zones: [['difficult', square(0, 100, 60)]] });
    st.movement = { ...st.movement, mode: 'fly' };
    assert.equal(move(st, 0, 100).costFt, 10);
  });
});

describe('Water', () => {
  test('without a swimming speed, every foot costs two; with one, not', () => {
    assert.equal(move(world({ zones: [['flood', square(0, 100, 60)]] }), 0, 100).costFt, 20);
    assert.equal(move(world({ p: C('p', { speeds: { walk: 30, swim: 30 } }), zones: [['flood', square(0, 100, 60)]] }), 0, 100).costFt, 10);
  });
  test('the campaign switch turns it off', () => {
    const st = world({ zones: [['flood', square(0, 100, 60)]] });
    st.campaignRules = { underwater: false };
    assert.equal(move(st, 0, 100).costFt, 10);
  });
  test('a creature in a flood zone is submerged', () => {
    assert.equal(A.isSubmerged(world({ zones: [['flood', square(0, 0)]] }), 'p'), true);
    assert.equal(A.isSubmerged(world({ zones: [['flood', square(300, 300)]] }), 'p'), false);
  });
});

describe('Fighting underwater', () => {
  const atk = (st, weaponId) => A.reducer(st, { type: 'WEAPON_ATTACK', rng: () => 0.5, request: { attackerId: 'p', targetId: 'o', weaponId, isDM: true, d20a: 15, d20b: 4 } }).activeAttack;
  const wet = (o = {}) => world({ zones: [['flood', square(0, 0, 200)]], ...o });
  test('a longsword: disadvantage; a dagger: not', () => {
    assert.equal(atk(wet(), 'ls').advMode, 'disadvantage');
    assert.equal(atk(wet(), 'dg').advMode, 'normal');
  });
  test('a swimmer\'s longsword: not', () => {
    assert.equal(atk(wet({ p: C('p', { speeds: { walk: 30, swim: 30 } }) }), 'ls').advMode, 'normal');
  });
  test('a longbow within its normal range: disadvantage; beyond it: a miss', () => {
    assert.equal(atk(wet({ ox: 500 }), 'bow').advMode, 'disadvantage');
    const far = atk(wet({ ox: 2000 }), 'bow');
    assert.equal(far.hit, false);
  });
  test('the campaign switch turns it off', () => {
    const st = wet(); st.campaignRules = { underwater: false };
    assert.equal(atk(st, 'ls').advMode, 'normal');
  });
  test('on dry land, an ordinary swing', () => {
    assert.equal(atk(world(), 'ls').advMode, 'normal');
  });
});
