'use strict';
// ============================================================================
// RESTS TAKE TIME; TIMED SPELL MODIFIERS END ON THE WORLD CLOCK (v26.33)
// ----------------------------------------------------------------------------
// A short rest (an hour) and a long rest (eight) left the world clock where it
// was, so whatever those hours should have ended - a potion's hour, a 10-minute
// Bardic Inspiration, a minute-long spell modifier - outlasted the rest. And a
// spell's timed roll modifier counted rounds only, so cast outside combat it
// never ended. (CONTRACT 11kb)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const pc = (id, cls, level, o = {}) => A.applyLevelUp({ id, name: id, type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const world = (entities) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = Object.fromEntries(entities.map(e => [e.id, e]));
  st.tokens = Object.fromEntries(entities.map((e, i) => [`t${e.id}`, { id: `t${e.id}`, entityId: e.id, mapId: 'm', x: i * 50, y: 0 }]));
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.clockHours = 10;
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};

describe('Rests move the clock', () => {
  test('a short rest is an hour, a long rest eight', () => {
    const st = world([pc('Fen', 'Fighter', 2)]);
    assert.equal(A.reducer(st, { type: 'SHORT_REST', entityIds: ['Fen'] }).clockHours, 11);
    assert.equal(A.reducer(st, { type: 'LONG_REST', entityIds: ['Fen'] }).clockHours, 18);
  });
  test('a caller may opt out', () => {
    assert.equal(A.reducer(world([pc('Fen', 'Fighter', 2)]), { type: 'SHORT_REST', entityIds: ['Fen'], advanceClock: false }).clockHours, 10);
  });
  test('the rest still does its own work', () => {
    let st = world([pc('Fen', 'Fighter', 2)]);
    st = A.reducer(st, { type: 'FEATURE_USE', id: 'Fen', featureId: 'secondWind' });
    st = A.reducer(st, { type: 'SHORT_REST', entityIds: ['Fen'] });
    assert.equal(A.featureUsesLeft(st.entities.Fen, 'secondWind'), 1);
  });
  test('an hour-long effect ends during a short rest', () => {
    const st = world([pc('Fen', 'Fighter', 2, { tempEffects: [{ id: 'x', name: 'Potion of Heroism', durationHours: 1, startedAtHour: 10 }] })]);
    const out = A.reducer(st, { type: 'SHORT_REST', entityIds: ['Fen'] });
    assert.equal(out.entities.Fen.tempEffects.length, 0);
  });
  test('a Bardic Inspiration die does not survive a short rest', () => {
    let st = world([pc('Lute', 'Bard', 5), pc('Fen', 'Fighter', 2)]);
    st = A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'Lute', actionId: 'bardicInspiration', isDM: true, details: { targetId: 'Fen' } });
    assert.ok(get('bardicInspirationOf')(st, 'Fen'), 'fixture: no die');
    st = A.reducer(st, { type: 'SHORT_REST' });
    assert.equal(get('bardicInspirationOf')(st, 'Fen'), null);
  });
});

describe('A spell modifier with a duration in rounds', () => {
  const spell = { id: 'ward', name: 'Ward', level: 1, modifiers: [{ applies: { kind: 'save' }, effect: { type: 'flat', value: 2 }, expiresIn: 10 }] };
  test('cast outside combat, it ends when a minute of world time passes', () => {
    let st = world([pc('Cora', 'Cleric', 3, { spellbook: [spell] }), pc('Fen', 'Fighter', 2)]);
    st = A.reducer(st, { type: 'SPELL_APPLY_MODIFIERS', casterId: 'Cora', spell, targetIds: ['Fen'] });
    const m = st.rollModifiers.find(x => x.sourceName === 'Ward');
    assert.ok(Math.abs(m.expiresAtHour - (10 + 1 / 60)) < 1e-9);
    st = A.reducer(st, { type: 'CLOCK_ADVANCE', hours: 1 / 6 });
    assert.equal(st.rollModifiers.some(x => x.sourceName === 'Ward'), false);
  });
});
