'use strict';
// ============================================================================
// THE LONG REST'S 24 HOURS ARE GAME TIME; A REFUSED REST TAKES NO TIME (v26.46)
// ----------------------------------------------------------------------------
// The one-long-rest-per-24-hours limit compared real time, so a party that
// travelled for days in one evening was refused its second night's rest; and
// a long rest refused for everyone still moved the world clock eight hours.
// (CONTRACT 11ko)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PC = (id, o = {}) => ({ id, name: id, type: 'PC', conditions: [], hp: { current: 5, max: 20 }, stats: {}, economy: A.baseEconomy(), ...o });
const world = (entities, clock = 10) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = Object.fromEntries(entities.map(e => [e.id, e]));
  st.clockHours = clock;
  return st;
};
const rest = (st, o = {}) => A.reducer(st, { type: 'LONG_REST', at: 5000, enforceLimit: true, ...o });
const say = (st) => st.chat.map(m => m.text).join('\n');

describe('A refused rest takes no time', () => {
  test('everyone at 0 HP: the clock stays, and the log says why', () => {
    const st = rest(world([PC('Ash', { hp: { current: 0, max: 20 } })]));
    assert.equal(st.clockHours, 10);
    assert.match(say(st), /Ash did NOT rest: at 0 HP/);
  });
  test('one can rest: eight hours pass', () => {
    const st = rest(world([PC('Ash', { hp: { current: 0, max: 20 } }), PC('Bo')]));
    assert.equal(st.clockHours, 18);
    assert.equal(st.entities.Bo.hp.current, 20);
  });
});

describe('The 24 hours are measured on the world clock', () => {
  test('a second rest straight after is refused, and takes no time', () => {
    let st = rest(world([PC('Bo')]));
    assert.equal(st.entities.Bo.lastLongRestHour, 18);
    st = rest(st, { at: 5000 + 30 * 3600 * 1000 });   // a real day and more later
    assert.equal(st.clockHours, 18);
    assert.match(say(st), /already rested in the last 24 hours \(16h of game time remaining\)/);
  });
  test('after a day of travel the next night\'s rest is allowed, at the same real minute', () => {
    let st = rest(world([PC('Bo')]));
    st = A.reducer(st, { type: 'CLOCK_ADVANCE', hours: 16 });
    st = { ...st, entities: { ...st.entities, Bo: { ...st.entities.Bo, hp: { current: 3, max: 20 } } } };
    st = rest(st);   // the same `at` as the first rest
    assert.equal(st.entities.Bo.hp.current, 20, say(st));
    assert.equal(st.clockHours, 42);
  });
  test('the DM can force it', () => {
    let st = rest(world([PC('Bo')]));
    st = { ...st, entities: { ...st.entities, Bo: { ...st.entities.Bo, hp: { current: 3, max: 20 } } } };
    assert.equal(rest(st, { force: true }).entities.Bo.hp.current, 20);
  });
  test('a rest recorded before v26.46 is judged by its real-time stamp', () => {
    const f = get('longRestBlockReason');
    const old = PC('Bo', { lastLongRestAt: 1000 });
    assert.match(f(old, { enforceLimit: true, at: 1000 + 3600 * 1000, endHour: 99 }), /23h remaining/);
    assert.equal(f(old, { enforceLimit: true, at: 1000 + 25 * 3600 * 1000, endHour: 99 }), null);
    assert.equal(f(old, { enforceLimit: false, at: 1001 }), null);
  });
});
