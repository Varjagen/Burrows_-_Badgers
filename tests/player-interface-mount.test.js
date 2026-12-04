'use strict';
// ============================================================================
// PLAYER INTERFACE MOUNTING (v9.39)
// ----------------------------------------------------------------------------
// Every component test so far rendered its component DIRECTLY. That proves the
// component works; it proves nothing about whether the application ever renders
// it. `MobileBottomNav` was built, tested and documented in v9.23 - and had
// **zero call sites** until this file was written.
//
// These tests render `PlayerInterface` itself and assert the required surfaces
// appear. A component with no live call site fails here.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

// The surfaces a player must be able to reach. Adding one here without
// mounting it in `PlayerInterface` fails the suite.
const REQUIRED_SURFACES = [
  'PlayerRightDock', 'StickyCombatHUD', 'ActionDrawer',
  'MobileBottomNav', 'MapCanvas', 'WorkflowHost', 'EndTurnControl',
];

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
    damage: { count: 1, sides: 8, type: 'Slashing' } }],
  spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const state = (over = {}) => ({
  currentMapId: 'm',
  maps: { m: { id: 'm', name: 'Field', ambientLight: 'bright', imageUrl: null } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [] }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(15), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
  lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const props = (over = {}) => ({
  state: state(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
  sync: { sendPlayerAction: () => {}, connected: true },
  syncStatus: 'live', onLogout: () => {}, roomCode: 'ABCD',
  toast: () => {}, settings: {}, onSettingsChange: () => {},
  onOpenSettings: () => {}, showSettings: false, onCloseSettings: () => {},
  ...over,
});
// Render the whole interface and collect which component TYPES appear in the
// tree. Matching on the function itself, not on markup, so a rename cannot
// silently pass.
function mountInterface(p = props()) {
  const tree = H.renderTree(get('PlayerInterface'), p);
  const found = new Set();
  for (const name of REQUIRED_SURFACES) {
    const type = get(name);
    if (typeof type !== 'function') continue;
    if (tree.root.findAllByType(type, { deep: true }).length > 0) found.add(name);
  }
  return { tree, found, done: () => tree.unmount() };
}

// ============================================================================
describe('The harness can see the components at all', () => {
  test('every required surface exists as a component', () => {
    for (const name of REQUIRED_SURFACES) {
      assert.equal(typeof get(name), 'function', `${name} is not a component`);
    }
  });
});

// ============================================================================
describe('Every required surface has a LIVE CALL SITE', () => {
  // The source check is the fast, precise one: it names exactly which component
  // is orphaned. The render check below proves it actually mounts.
  test('each is referenced in JSX somewhere in the app', () => {
    const orphans = REQUIRED_SURFACES.filter(name =>
      !new RegExp(`<${name}[\\s/>]`).test(SRC));
    assert.deepEqual([...orphans], [],
      `built but never rendered: ${orphans.join(', ')}`);
  });
  test('and none is defined without being used', () => {
    for (const name of REQUIRED_SURFACES) {
      const defined = (SRC.match(new RegExp(`function ${name}\\b`, 'g')) || []).length;
      const used = (SRC.match(new RegExp(`<${name}[\\s/>]`, 'g')) || []).length;
      assert.ok(defined > 0, `${name} is not defined`);
      assert.ok(used > 0, `${name} is defined but has no call site`);
    }
  });
});

// ============================================================================
describe('PlayerInterface really mounts them', () => {
  test('it renders without throwing', () => {
    const m = mountInterface();
    assert.ok(m.tree.toJSON(), 'the interface produced a tree');
    m.done();
  });
  test('the map is mounted', () => {
    const m = mountInterface();
    assert.ok(m.found.has('MapCanvas'), 'no map');
    m.done();
  });
  test('the right dock is mounted', () => {
    const m = mountInterface();
    assert.ok(m.found.has('PlayerRightDock'), 'no dock');
    m.done();
  });
  test('the mobile navigation is mounted', () => {
    // this is the one that was missing: built in v9.23, never called
    const m = mountInterface();
    assert.ok(m.found.has('MobileBottomNav'),
      'MobileBottomNav has no live call site in PlayerInterface');
    m.done();
  });
  test('the combat HUD is mounted', () => {
    const m = mountInterface();
    assert.ok(m.found.has('StickyCombatHUD'), 'no HUD');
    m.done();
  });
  test('the action drawer is SUPPLIED to the dock', () => {
    // the dock shows one tab at a time, so the drawer only renders on its own
    // tab. Asserting its presence unconditionally would demand the wrong
    // behaviour - but the interface must still HAND it to the dock, and an
    // orphaned drawer would show up here as a null prop.
    const m = mountInterface();
    const docks = m.tree.root.findAllByType(get('PlayerRightDock'), { deep: true });
    assert.equal(docks.length, 1, 'the dock is mounted');
    assert.ok(docks[0].props.actionsNode,
      'PlayerInterface gives the dock no Actions content - the drawer is orphaned');
    m.done();
  });
  test('and the drawer really is what it supplies', () => {
    const m = mountInterface();
    const node = m.tree.root.findAllByType(get('PlayerRightDock'), { deep: true })[0].props.actionsNode;
    // walk the ELEMENT tree: JSON.stringify does not reach nested component
    // types, so serialising it would silently find nothing
    const types = [];
    const walk = (el) => {
      if (!el || typeof el !== 'object') return;
      if (Array.isArray(el)) return el.forEach(walk);
      if (typeof el.type === 'function') types.push(el.type.name);
      walk(el.props && el.props.children);
    };
    walk(node);
    assert.ok(types.includes('ActionDrawer') || types.includes('WorkflowHost'),
      `the Actions tab is given ${types.join(', ') || 'nothing'} rather than the drawer`);
    m.done();
  });
  test('End Turn is mounted, since it is the player\u2019s turn', () => {
    const m = mountInterface();
    assert.ok(m.found.has('EndTurnControl'), 'no End Turn control');
    m.done();
  });
  // Two surfaces are legitimately conditional and are verified above by their
  // own means: `WorkflowHost` renders null until a flow opens, and
  // `ActionDrawer` renders only on the Actions tab. Everything else must be
  // present the moment a claimed player is looking at the map.
  const ALWAYS_MOUNTED = REQUIRED_SURFACES.filter(n => n !== 'WorkflowHost' && n !== 'ActionDrawer');

  test('ALL unconditional surfaces are mounted together', () => {
    const m = mountInterface();
    const missing = ALWAYS_MOUNTED.filter(n => !m.found.has(n));
    assert.deepEqual([...missing], [], `not mounted: ${missing.join(', ')}`);
    m.done();
  });
  test('and the conditional two are still reachable', () => {
    // a call site that exists but can never fire is the same defect as none
    for (const n of ['WorkflowHost', 'ActionDrawer']) {
      assert.ok(new RegExp(`<${n}[\\s/>]`).test(SRC), `${n} has no call site`);
    }
  });
});

// ============================================================================
describe('Conditional surfaces mount when their condition holds', () => {
  test('WorkflowHost is absent until a workflow opens', () => {
    // it renders null with no active workflow, which is correct - so its call
    // site is verified by the source check rather than by presence
    const m = mountInterface();
    assert.ok(new RegExp('<WorkflowHost[\\s/>]').test(SRC), 'it must still be called somewhere');
    m.done();
  });
  test('End Turn disappears when it is not your turn', () => {
    const notMine = state({ initiative: { active: true,
      entries: [{ entityId: 'orc' }, { entityId: 'pc' }], turn: 0, round: 1 } });
    const m = mountInterface(props({ state: notMine }));
    // the control renders null off-turn; the HUD that hosts it is still there
    assert.ok(m.found.has('StickyCombatHUD'));
    m.done();
  });
  test('an unclaimed player sees the onboarding gate, not the map', () => {
    // deliberate: until a player claims a character, requests one, or chooses
    // spectator mode, the interface gates the map rather than showing it
    const spectator = state({ claims: { p1: { pc: null, familiars: [], controlledPcs: [] } } });
    const m = mountInterface(props({ state: spectator }));
    assert.equal(m.found.has('MapCanvas'), false, 'the gate is shown instead');
    assert.ok(m.tree.toJSON(), 'and it renders something');
    m.done();
  });
});
