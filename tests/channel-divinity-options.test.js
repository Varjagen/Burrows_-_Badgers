'use strict';
// ============================================================================
// TURN THE UNHOLY, ABJURE ENEMY, AND EVERY CHANNEL DIVINITY OPTION (v26.49)
// ----------------------------------------------------------------------------
// The two oaths' second Channel Divinity options were missing from the class
// table, and the drawer offered one "Channel Divinity" that opened whichever
// option the router found first. Turn the Unholy (Devotion) turns fiends and
// undead; Abjure Enemy (Vengeance) frightens one creature and holds it in
// place, or slows it on a success; both end early when the creature takes
// damage. Each option is its own drawer entry. (CONTRACT 11kr)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const paladin = (oath, o = {}) => A.applyLevelUp({ id: 'p', name: 'Aria', type: 'PC', class: 'Paladin', level: 2, subclass: oath, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium',
  faction: 'party', ...o }, { level: 3 });
const foe = (id, x, o = {}) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 },
  stats: { wis: 10 }, ac: 12, economy: A.baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 }, _x: x, ...o });
const world = (p, foes) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.clockHours = 12;
  st.initiative = { active: true, entries: [{ entityId: 'p' }, ...foes.map(f => ({ entityId: f.id }))], turn: 0, round: 1 };
  return st;
};
const act = (st, actionId, details = {}, r = 0) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'p', actionId, isDM: true, details, rng: () => r });
const has = (st, id, c) => (st.entities[id].conditions || []).includes(c);
const cd = (st) => A.featureUsesLeft(st.entities.p, 'channelDivinity');
const last = (st) => st.chat.at(-1).text;

describe('Turn the Unholy (Oath of Devotion)', () => {
  const devo = () => paladin('Oath of Devotion');
  const party = () => [foe('Imp', 50, { creatureType: 'Fiend' }), foe('Ghoul', 60, { creatureType: 'Undead' }),
    foe('Orc', 70), foe('FarImp', 400, { creatureType: 'Fiend' })];
  test('fiends and undead within 30 ft that fail are turned; others are not', () => {
    const st = act(world(devo(), party()), 'turnTheUnholy');
    assert.deepEqual(['Imp', 'Ghoul', 'Orc', 'FarImp'].map(id => has(st, id, 'Turned')), [true, true, false, false]);
    assert.equal(cd(st), 0);
    assert.equal(st.entities.p.economy.action, true);
    assert.match(last(st), /WIS save DC 13: Imp is turned/);
  });
  test('a save resists; damage ends it', () => {
    assert.equal(has(act(world(devo(), party()), 'turnTheUnholy', {}, 0.999), 'Imp', 'Turned'), false);
    let st = act(world(devo(), party()), 'turnTheUnholy');
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'Imp', delta: -2 });
    assert.equal(has(st, 'Imp', 'Turned'), false);
    assert.equal(has(st, 'Ghoul', 'Turned'), true);
  });
  test('a minute of world time ends it', () => {
    let st = act(world(devo(), party()), 'turnTheUnholy');
    st = A.reducer(st, { type: 'CLOCK_ADVANCE', hours: 1 / 6 });
    assert.equal(has(st, 'Imp', 'Turned'), false);
  });
  test('refused without the oath', () => {
    const st = act(world(paladin('Oath of Vengeance'), party()), 'turnTheUnholy');
    assert.match(last(st), /does not have Turn the Unholy/);
    assert.equal(cd(st), 1);
  });
});

describe('Abjure Enemy (Oath of Vengeance)', () => {
  const venge = () => paladin('Oath of Vengeance');
  test('a failure: frightened and held in place', () => {
    const st = act(world(venge(), [foe('Orc', 300)]), 'abjureEnemy', { foeId: 'Orc' });
    assert.equal(has(st, 'Orc', 'Frightened'), true);
    assert.equal(has(st, 'Orc', 'Abjured'), true);
    assert.equal(A.conditionSpeedProfile(st.entities.Orc).speedOverride, 0);
    assert.equal(plain(st.entities.Orc.conditionSources || {}).Frightened, 'p');
    assert.match(last(st), /Orc fails \(\d+\): frightened, and its speed is 0 for a minute/);
  });
  test('a success: its speed is halved', () => {
    const st = act(world(venge(), [foe('Orc', 300)]), 'abjureEnemy', { foeId: 'Orc' }, 0.999);
    assert.equal(has(st, 'Orc', 'Frightened'), false);
    assert.equal(has(st, 'Orc', 'Abjured (slowed)'), true);
  });
  test('a fiend or undead saves at a disadvantage', () => {
    // the first die succeeds and the second fails; with disadvantage it fails
    let i = 0;
    const seq = [0.999, 0];
    const st = A.reducer(world(venge(), [foe('Imp', 300, { creatureType: 'Fiend' })]),
      { type: 'STANDARD_ACTION', entityId: 'p', actionId: 'abjureEnemy', isDM: true, details: { foeId: 'Imp' }, rng: () => seq[i++ % 2] });
    assert.equal(has(st, 'Imp', 'Abjured'), true);
    let j = 0;
    const st2 = A.reducer(world(venge(), [foe('Orc', 300)]),
      { type: 'STANDARD_ACTION', entityId: 'p', actionId: 'abjureEnemy', isDM: true, details: { foeId: 'Orc' }, rng: () => seq[j++ % 2] });
    assert.equal(has(st2, 'Orc', 'Abjured'), false, 'fixture: the first die alone succeeds');
  });
  test('damage ends it; Frightened from another source stays', () => {
    let st = act(world(venge(), [foe('Orc', 300)]), 'abjureEnemy', { foeId: 'Orc' });
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'Orc', delta: -3 });
    assert.equal(has(st, 'Orc', 'Frightened'), false);
    assert.equal(has(st, 'Orc', 'Abjured'), false);
    assert.match(last(st), /Orc takes damage: .*Abjured \(Abjure Enemy\)/);
    let st2 = act(world(venge(), [foe('Orc', 300)]), 'abjureEnemy', { foeId: 'Orc' });
    const o = st2.entities.Orc;
    st2 = { ...st2, entities: { ...st2.entities, Orc: { ...o, conditionTimers: [...o.conditionTimers, { condition: 'Frightened', sourceId: 'dragon', turnEnds: 5, label: 'Frightful Presence' }] } } };
    st2 = A.reducer(st2, { type: 'ENTITY_HP_ADJUST', id: 'Orc', delta: -3 });
    assert.equal(has(st2, 'Orc', 'Frightened'), true, 'the dragon\'s fear ended too');
    assert.equal(has(st2, 'Orc', 'Abjured'), false);
  });
  test('refused beyond 60 ft, or for a creature the paladin cannot see', () => {
    assert.match(last(act(world(venge(), [foe('Orc', 700)]), 'abjureEnemy', { foeId: 'Orc' })), /not within 60 ft/);
    assert.match(last(act(world(venge(), [foe('Orc', 300, { conditions: ['Invisible'] })]), 'abjureEnemy', { foeId: 'Orc' })), /cannot see Orc/);
  });
});

describe('Each option in the drawer', () => {
  const opts = (p) => A.selectActionDrawer(world(p, [foe('Orc', 50)]), { entityId: 'p' }).sections.flatMap(s => s.options);
  test('a Devotion paladin sees both options, and no bare Channel Divinity', () => {
    const ids = opts(paladin('Oath of Devotion')).map(o => o.id);
    assert.ok(ids.includes('channel:sacredWeapon'));
    assert.ok(ids.includes('channel:turnTheUnholy'));
    assert.equal(ids.includes('feature:channelDivinity'), false);
  });
  test('Vow of Enmity is a bonus action, Abjure Enemy an action', () => {
    const o = opts(paladin('Oath of Vengeance'));
    assert.equal(o.find(x => x.id === 'channel:vowOfEnmity').slot, 'bonus');
    assert.equal(o.find(x => x.id === 'channel:abjureEnemy').slot, 'action');
  });
  test('each opens its own form', () => {
    assert.deepEqual(plain(get('workflowForOption')(world(paladin('Oath of Devotion'), []), { id: 'channel:turnTheUnholy' }, { entityId: 'p' })),
      { flow: 'standard', props: { actionId: 'turnTheUnholy' } });
    assert.equal(get('workflowForOption')(world(paladin('Oath of Devotion'), []), { id: 'channel:nonsense' }, { entityId: 'p' }), null);
  });
  test('a cleric\'s Turn Undead is listed the same way', () => {
    const c = A.applyLevelUp({ id: 'p', name: 'Cora', type: 'PC', class: 'Cleric', level: 1, conditions: [], hp: { current: 9, max: 9 },
      stats: { wis: 16 }, economy: A.baseEconomy(), items: [], spellbook: [] }, { level: 2 });
    assert.ok(opts(c).some(o => o.id === 'channel:turnUndead'));
  });
});
