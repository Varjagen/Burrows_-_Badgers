'use strict';
// ============================================================================
// A READIED ACTION LASTS UNTIL THE START OF THE READIER'S NEXT TURN (v26.14)
// ----------------------------------------------------------------------------
// The Ready form (`STANDARD_ACTION` ready) stores { trigger, response }. Two
// faults, measured in v26.13:
//   * nothing ended it. Two turns later, in the next round, it was still held,
//     the initiative flag still showed it, and the GM could still unleash it;
//   * unleashing it logged "unleashes a readied action": the trigger case read
//     `readied.action`, which only the old readied-spell path wrote, so what
//     the player had readied ("I shoot it") never appeared. (CONTRACT 11ji)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', conditions: [], hp: { current: 30, max: 30 }, stats: {},
  economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });

// Rae, then the orc, then the goblin; Rae's turn
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: E('r', { name: 'Rae' }), o: E('o', { type: 'Monster', name: 'Orc' }), g: E('g', { type: 'Monster', name: 'Goblin' }) };
  st.initiative = { active: true, entries: [{ entityId: 'r' }, { entityId: 'o' }, { entityId: 'g' }], turn: 0, round: 1 };
  return st;
};
const ready = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'r', actionId: 'ready', isDM: true,
  details: { trigger: 'the orc opens the door', response: 'I shoot it' } });
const next = (st) => A.reducer(st, { type: 'INIT_ADVANCE' });
const say = (st) => (st.chat || []).map(m => m.text).join('\n');

describe('How long it is held', () => {
  test('through the other creatures\' turns', () => {
    let st = ready(world());
    st = next(st);               // the orc
    st = next(st);               // the goblin
    assert.ok(st.entities.r.readied, 'it lapsed before Rae\'s next turn');
  });
  test('and no longer once Rae\'s next turn starts, with a line in the log', () => {
    let st = ready(world());
    st = next(next(next(st)));   // round 2, Rae
    assert.equal(st.initiative.entries[st.initiative.turn].entityId, 'r', 'fixture');
    assert.equal(st.entities.r.readied ?? null, null, 'still held a round later');
    assert.match(say(st), /Rae's readied action lapses unused: I shoot it\./);
  });
  test('another creature\'s turn starting does not end it', () => {
    let st = ready(world());
    st = next(st);
    assert.doesNotMatch(say(st), /lapses unused/);
  });
  test('a held spell lapses with its concentration, and the log says the spell is lost', () => {
    let st = world();
    st.entities.r = { ...st.entities.r, concentratingOn: 'Hold Person',
      readied: { trigger: 't', action: 'Hold Person', spell: { name: 'Hold Person', concentration: true } } };
    st = next(next(next(st)));
    assert.equal(st.entities.r.concentratingOn ?? null, null, 'the held spell kept its concentration');
    assert.match(say(st), /the held spell is lost/);
  });
  test('concentration on a DIFFERENT spell is not touched', () => {
    let st = world();
    st.entities.r = { ...st.entities.r, concentratingOn: 'Bless', readied: { trigger: 't', response: 'I attack' } };
    st = next(next(next(st)));
    assert.equal(st.entities.r.concentratingOn, 'Bless');
  });
});

describe('Unleashing it says what was readied', () => {
  test('the log names the response', () => {
    let st = ready(world());
    st = A.reducer(st, { type: 'ECONOMY_TRIGGER_READY', entityId: 'r' });
    assert.match(say(st), /Rae unleashes a readied I shoot it \(trigger: the orc opens the door\)/);
    assert.equal(st.entities.r.economy.reaction, true);
  });
  test('and so does the GM\'s control', () => {
    const st = ready(world());
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const tree = H.renderTree(get('TokenContextMenu'), { token: { id: 't', entityId: 'r', visible: true },
      entity: st.entities.r, x: 0, y: 0, dispatch: () => {}, onClose: () => {} });
    const btn = tree.root.findAll(n => n.type === 'button' && /Unleash readied/.test(label(n)), { deep: true })[0];
    assert.ok(btn);
    assert.match(label(btn), /I\s+shoot\s+it/);
    tree.unmount();
  });
});
