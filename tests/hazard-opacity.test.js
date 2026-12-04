'use strict';
// ============================================================================
// HAZARD OPACITY (v26.83)
// ----------------------------------------------------------------------------
// The Aesthetic settings had a slider for the movement rings' opacity but none
// for hazards and spell zones, which can cover much of a map (a Fog Cloud, a
// flooded room). Each viewer now sets their own, the same way. (CONTRACT 11lz)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const HAZ = [{ id: 'h1', type: 'polygon', hazardKind: 'fog', visible: true, points: [[0, 0], [100, 0], [100, 100]] }];
const mapProps = (mode, over = {}) => ({
  tokens: {}, entities: {}, map: { id: 'm' }, mode, hazards: HAZ,
  initiative: { active: false, entries: [], round: 0, turn: 0 },
  state: { currentMapId: 'm', maps: { m: { id: 'm' } }, entities: {}, tokens: {}, chat: [], blockZones: {}, hazards: { m: HAZ } },
  ...over,
});
const layer = (p) => {
  const tree = H.renderTree(get('MapCanvas'), p);
  const found = tree.root.findAll(n => String(n.props?.className || '') === 'hazard-layer', { deep: true });
  const out = found[0] ? { opacity: found[0].props.style.opacity, count: found.length } : null;
  tree.unmount();
  return out;
};

describe('On the map', () => {
  test('fully drawn by default, for the GM and a player', () => {
    for (const mode of ['dm', 'player']) assert.equal(layer(mapProps(mode)).opacity, 1, mode);
  });
  test('drawn at the chosen opacity', () => {
    assert.equal(layer(mapProps('player', { hazardOpacity: 0.35 })).opacity, 0.35);
    assert.equal(layer(mapProps('dm', { hazardOpacity: 0.6 })).opacity, 0.6);
  });
  test('0% hides the layer', () => {
    assert.equal(layer(mapProps('player', { hazardOpacity: 0 })), null);
  });
  test('a bad stored value draws in full; out-of-range is clamped', () => {
    assert.equal(layer(mapProps('player', { hazardOpacity: 'abc' })).opacity, 1);
    assert.equal(layer(mapProps('player', { hazardOpacity: 7 })).opacity, 1);
    assert.equal(layer(mapProps('player', { hazardOpacity: -2 })), null);
    assert.equal(A.hazardLayerOpacity(undefined), 1);
    assert.equal(A.hazardLayerOpacity(0.4), 0.4);
  });
  test('the default setting is fully drawn', () => {
    assert.equal(A.DEFAULT_SETTINGS.hazardOpacity, 1);
  });
});

describe('In the Aesthetic settings', () => {
  const open = (settings) => {
    const changes = [];
    const tree = H.renderTree(get('SettingsModal'), { settings, onChange: (p) => changes.push(p), onClose: () => {},
      mode: 'player', mapScale: 1, onMapScaleChange: () => {}, table: {}, onTableChange: () => {} });
    const slider = tree.root.findAll(n => n.type === 'input' && n.props.id === 'hazard-opacity', { deep: true })[0];
    return { tree, slider, changes };
  };
  test('a slider beside the movement one, showing the current value', () => {
    const { tree, slider } = open({ theme: 'dark', hazardOpacity: 0.4 });
    assert.ok(slider, 'no hazard opacity slider on the Aesthetic tab');
    assert.equal(slider.props.type, 'range');
    assert.equal(slider.props.value, 0.4);
    assert.match(JSON.stringify(tree.toJSON()), /"40","%"/);
    tree.unmount();
  });
  test('moving it saves the new opacity', () => {
    const { tree, slider, changes } = open({ theme: 'dark' });
    assert.equal(slider.props.value, 1, 'an unset value shows 100%');
    H.act(() => { slider.props.onChange({ target: { value: '0.25' } }); });
    assert.deepEqual({ ...changes[0] }, { hazardOpacity: 0.25 });
    tree.unmount();
  });
});

describe('From the settings to the map', () => {
  test('the GM\'s session hands the chosen opacity to its map', () => {
    let seen = null;
    H.withFakeTimers(({ tick }) => {
      const props = { auth: { mode: 'dm', roomCode: 'ROOM' }, onLogout() {}, settings: { hazardOpacity: 0.3 },
        onSettingsChange() {}, onTableTheme() {}, showSettings: false, onOpenSettings() {}, onCloseSettings() {} };
      const tree = H.renderTree(() => H.React.createElement(get('ToastProvider'), null, H.React.createElement(get('Session'), props)), {});
      H.act(() => tick(100));
      const maps = tree.root.findAll(n => n.type === get('MapCanvas'), { deep: true });
      seen = maps.map(m => m.props.hazardOpacity);
      tree.unmount();
    });
    assert.ok(seen.length, 'no map rendered');
    assert.deepEqual([...new Set(seen)], [0.3]);
  });
});

describe('On a player\'s table', () => {
  test('the player\'s map uses the player\'s own opacity', () => {
    const PC = { id: 'pc', type: 'PC', name: 'Wren', conditions: [], hp: { current: 10, max: 10 }, level: 1,
      class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      speeds: { walk: 30 }, items: [], weapons: [], spellbook: [], economy: A.baseEconomy() };
    const st = { ...A.migrateState(A.makeDefaultState()), entities: { pc: PC }, currentMapId: 'm', maps: { m: { id: 'm' } },
      tokens: { t: { id: 't', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true } },
      claims: { p1: { pc: 'pc', familiars: [], playerName: 'Rowan' } }, hazards: { m: HAZ } };
    const sync = { sendPlayerAction: () => true, sendIntent: () => true, send: () => true, setIntentReconciler: () => {} };
    const tree = H.renderTree(get('PlayerInterface'), { state: st, dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
      sync, syncStatus: 'connected', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
      settings: { theme: 'dark', hazardOpacity: 0.45 }, onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {} });
    const maps = tree.root.findAll(n => n.type === get('MapCanvas'), { deep: true });
    const layers = tree.root.findAll(n => String(n.props?.className || '') === 'hazard-layer', { deep: true });
    const seen = { props: maps.map(m => m.props.hazardOpacity), drawn: layers.map(l => l.props.style.opacity) };
    tree.unmount();
    assert.ok(seen.props.length, 'no map rendered');
    assert.deepEqual([...new Set(seen.props)], [0.45]);
    assert.deepEqual([...new Set(seen.drawn)], [0.45], 'the fog was not drawn at the player\'s opacity');
  });
});
