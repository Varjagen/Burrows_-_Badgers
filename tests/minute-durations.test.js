'use strict';
// ============================================================================
// MINUTE-LONG EFFECTS END OUTSIDE COMBAT TOO (v26.32)
// ----------------------------------------------------------------------------
// Bardic Inspiration (10 minutes), Sacred Weapon, Vow of Enmity and Turn
// Undead (1 minute each) counted rounds, and outside combat there are none, so
// an effect made there never ended. Each now records both clocks; advancing
// the world clock ends what it has passed, with a line in the log. The
// Environment panel can advance it by 10 minutes. (CONTRACT 11ka)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const lvl = (cls, level, o = {}) => A.applyLevelUp({ id: o.id || 'p', name: o.name || 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, wis: 16, cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const world = (entities, { combat = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = Object.fromEntries(entities.map(e => [e.id, e]));
  st.tokens = Object.fromEntries(entities.map((e, i) => [`t${e.id}`, { id: `t${e.id}`, entityId: e.id, mapId: 'm', x: i * 50, y: 0 }]));
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.clockHours = 12;
  st.initiative = combat ? { active: true, entries: entities.map(e => ({ entityId: e.id })), turn: 0, round: 3 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const clock = (st, hours) => A.reducer(st, { type: 'CLOCK_ADVANCE', hours });
const act = (st, entityId, actionId, details = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId, actionId, isDM: true, details, rng: () => 0 });
const says = (st) => st.chat.map(m => m.text).join('\n');

describe('Both clocks', () => {
  test('in combat a minute is ten rounds, and the world time is recorded too', () => {
    assert.deepEqual(plain(get('minutesExpiry')(world([lvl('Fighter', 1)], { combat: true }), 1)), { expiresAtRound: 13, expiresAtHour: 12 + 1 / 60 });
  });
  test('outside combat only the world time counts', () => {
    assert.deepEqual(plain(get('minutesExpiry')(world([lvl('Fighter', 1)]), 10)), { expiresAtRound: null, expiresAtHour: 12 + 10 / 60 });
  });
});

describe('Ended by the world clock', () => {
  test('Bardic Inspiration lasts 10 minutes, not forever', () => {
    let st = act(world([lvl('Bard', 5, { id: 'b', name: 'Lute' }), lvl('Fighter', 1, { id: 'f', name: 'Fen' })]), 'b', 'bardicInspiration', { targetId: 'f' });
    assert.ok(get('bardicInspirationOf')(st, 'f'), 'fixture: no die given');
    st = clock(st, 0.1);
    assert.ok(get('bardicInspirationOf')(st, 'f'), 'ended after 6 minutes');
    st = clock(st, 0.1);
    assert.equal(get('bardicInspirationOf')(st, 'f'), null);
    assert.match(says(st), /Fen: Bardic Inspiration \(d8\) ends\./);
  });
  test('Sacred Weapon ends after a minute of world time', () => {
    let st = act(world([lvl('Paladin', 3, { subclass: 'Oath of Devotion' })]), 'p', 'sacredWeapon');
    assert.equal(st.rollModifiers.filter(m => m.sourceName === 'Sacred Weapon').length, 1);
    st = clock(st, 1 / 6);
    assert.equal(st.rollModifiers.filter(m => m.sourceName === 'Sacred Weapon').length, 0);
  });
  test('a turned undead stops being turned', () => {
    const zombie = { id: 'z', name: 'Zombie', type: 'Monster', creatureType: 'Undead', cr: '1/4', conditions: [], hp: { current: 13, max: 13 }, stats: { wis: 6 }, economy: A.baseEconomy(), sizeCategory: 'Medium' };
    let st = act(world([lvl('Cleric', 2, { id: 'c', name: 'Cora' }), zombie]), 'c', 'turnUndead');
    assert.ok(st.entities.z.conditions.includes('Turned'), 'fixture: not turned');
    st = clock(st, 1 / 6);
    assert.equal(st.entities.z.conditions.includes('Turned'), false);
    assert.equal((st.entities.z.conditionTimers || []).length, 0);
    assert.match(says(st), /Zombie: Turned ends \(Turn Undead is over\)/);
  });
  test('the log says minutes for a span under an hour', () => {
    assert.match(says(clock(world([lvl('Fighter', 1)]), 1 / 6)), /10 minutes pass\./);
  });
});

describe('The Environment panel', () => {
  test('advances the clock by 10 minutes', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const sent = [];
    const tree = H.renderTree(get('EnvironmentPanel'), { state: world([lvl('Fighter', 1)]), dispatch: (a) => sent.push(a), onClose: () => {} });
    const btns = () => tree.root.findAll(n => n.type === 'button', { deep: true });
    H.act(() => btns().find(b => /Travel/.test(label(b))).props.onClick());
    H.act(() => btns().find(b => /Advance 10 minutes/.test(label(b))).props.onClick());
    tree.unmount();
    assert.equal(sent.at(-1).type, 'CLOCK_ADVANCE');
    assert.ok(Math.abs(sent.at(-1).hours - 1 / 6) < 1e-9);
  });
});

describe('Help outside combat (v26.41)', () => {
  test('lasts a round of world time, not until it is used', () => {
    let st = world([lvl('Fighter', 1, { id: 'a', name: 'Ash' }), lvl('Fighter', 1, { id: 'b', name: 'Bo' })]);
    st = A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'a', actionId: 'help', isDM: true, details: { targetId: 'b', purpose: 'lifting the gate', mode: 'an ability check' } });
    const m = st.rollModifiers.find(x => x.sourceId === 'help:a');
    assert.ok(m, `fixture: no Help modifier ${JSON.stringify(says(st))}`);
    assert.ok(Math.abs(m.expiresAtHour - (12 + 6 / 3600)) < 1e-9);
    st = clock(st, 1 / 6);
    assert.equal(st.rollModifiers.some(x => x.sourceId === 'help:a'), false);
  });
});
