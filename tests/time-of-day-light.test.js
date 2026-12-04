'use strict';
// ============================================================================
// THE RULES SEE THE NIGHT THE MAP SHOWS (v26.37)
// ----------------------------------------------------------------------------
// The fog of war darkens a map by the time of day and its "Always dark" flag.
// The rules read the map's `ambientLight`, which only the Environment panel
// sets, so on any map nobody had set it was 'bright' at midnight and in a cave:
// a creature could not hide in the open, darkvision did nothing, nobody was
// unseen. A map with no light set now follows the time of day (2014: dusk is
// dim, outdoors at night is darkness) and "Always dark"; a light the DM sets
// still wins, and the panel can go back to following the clock.
// Found through TIME_OF_DAY_SET, which no test dispatched. (CONTRACT 11kf)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Rogue', level: 5, conditions: [], hp: { current: 30, max: 30 },
  stats: { dex: 16, wis: 10 }, economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [], ...o });
const world = (map = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: E('r', { name: 'Rae' }), orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs' }) };
  st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 0, y: 0, visible: true }, to: { id: 'to', entityId: 'orc', mapId: 'm', x: 300, y: 0, visible: true } };
  st.maps = { m: { id: 'm', name: 'Moor', ...map } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const light = (st) => get('ambientLightOf')(st, 'm');
const tod = (st, value) => A.reducer(st, { type: 'TIME_OF_DAY_SET', value });

describe('Ambient light', () => {
  test('a map with no light set follows the time of day', () => {
    assert.equal(light(tod(world(), 0)), 'bright');
    assert.equal(light(tod(world(), 0.2)), 'bright');
    assert.equal(light(tod(world(), 0.5)), 'dim');
    assert.equal(light(tod(world(), 0.8)), 'darkness');
  });
  test('an "Always dark" map is dark at noon', () => {
    assert.equal(light(world({ alwaysDark: true })), 'darkness');
  });
  test('a light the DM sets wins', () => {
    assert.equal(light(tod(world({ ambientLight: 'bright' }), 1)), 'bright');
    assert.equal(light(world({ ambientLight: 'dim', alwaysDark: true })), 'dim');
  });
});

describe('Through the rules', () => {
  test('at night a rogue in the open can hide from an orc without darkvision', () => {
    const hide = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'r', actionId: 'hide', isDM: true, details: { stealth: 15 } });
    assert.equal(hide(world()).entities.r.conditions.includes('Hidden'), false, 'fixture: hid in daylight');
    assert.equal(hide(tod(world(), 0.8)).entities.r.conditions.includes('Hidden'), true, 'could not hide at night');
  });
  test('when day breaks, a creature hidden only by the dark is found', () => {
    let st = A.reducer(tod(world(), 0.8), { type: 'STANDARD_ACTION', entityId: 'r', actionId: 'hide', isDM: true, details: { stealth: 15 } });
    assert.ok(st.entities.r.conditions.includes('Hidden'), 'fixture');
    st = tod(st, 0);
    assert.equal(st.entities.r.conditions.includes('Hidden'), false, 'still hidden in daylight');
  });
});

describe('The Environment panel', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  const open = (st) => {
    const sent = [];
    const tree = H.renderTree(get('EnvironmentPanel'), { state: st, dispatch: (a) => sent.push(a), onClose: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(label(b)));
    H.act(() => btn(/Light/).props.onClick());
    return { tree, sent, btn };
  };
  test('shows the light the rules use, and says it follows the clock', () => {
    const { tree, btn } = open(tod(world(), 0.8));
    assert.match(btn(/Darkness/).props.className, /primary/);
    assert.match(label(tree.toJSON ? { children: [tree.toJSON()].flat() } : tree), /Following the time of day/);
    tree.unmount();
  });
  test('can go back to following the clock', () => {
    const { tree, sent, btn } = open(world({ ambientLight: 'bright' }));
    H.act(() => btn(/Follow the time of day/).props.onClick());
    tree.unmount();
    assert.equal(sent.at(-1).type, 'MAP_UPSERT');
    assert.equal('ambientLight' in sent.at(-1).map, false);
  });
});
