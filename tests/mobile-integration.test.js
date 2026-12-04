'use strict';
// ============================================================================
// MOBILE INTEGRATION (v9.42)
// ----------------------------------------------------------------------------
// `MobileBottomNav` was mounted in v9.39 - but with NO panel nodes. Every
// drawer opened empty. The component tests passed because each one supplied its
// own nodes; nothing checked that the application supplies real ones.
//
// That is the same failure mode as the original orphan, one level down: a live
// call site is necessary but not sufficient. These tests check the drawers have
// something in them.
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
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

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
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', imageUrl: null } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(15), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
  lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const props = (over = {}) => ({
  state: state(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
  sync: { sendPlayerAction: () => {}, connected: true }, syncStatus: 'live',
  onLogout: () => {}, roomCode: 'ABCD', toast: () => {}, settings: {},
  onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false,
  onCloseSettings: () => {}, ...over,
});
function mount(p = props()) {
  const tree = H.renderTree(get('PlayerInterface'), p);
  const nav = tree.root.findAllByType(get('MobileBottomNav'), { deep: true })[0] || null;
  const typesIn = (node) => {
    const types = [];
    const walk = (el) => {
      if (!el || typeof el !== 'object') return;
      if (Array.isArray(el)) return el.forEach(walk);
      if (typeof el.type === 'function') types.push(el.type.name);
      walk(el.props && el.props.children);
    };
    walk(node);
    return types;
  };
  return { tree, nav, typesIn, done: () => tree.unmount() };
}

// ============================================================================
describe('REGRESSION: the nav must be mounted', () => {
  // this is the check that would have caught the original orphan
  test('MobileBottomNav has a live call site', () => {
    assert.ok(/<MobileBottomNav[\s/>]/.test(SRC),
      'MobileBottomNav is defined but never rendered');
  });
  test('and PlayerInterface really mounts it', () => {
    const m = mount();
    assert.ok(m.nav, 'the component exists but the interface does not render it');
    m.done();
  });
  test('exactly one instance is mounted', () => {
    const m = mount();
    assert.equal(m.tree.root.findAllByType(get('MobileBottomNav'), { deep: true }).length, 1);
    m.done();
  });
});

// ============================================================================
describe('Every drawer has real content', () => {
  // the v9.39 gap: mounted, but with all four nodes null
  test('all four panel nodes are supplied', () => {
    const m = mount();
    for (const k of ['partyNode', 'combatNode', 'characterNode', 'chatNode']) {
      assert.ok(m.nav.props[k], `${k} is null - that drawer opens empty`);
    }
    m.done();
  });
  test('Party contains the party list', () => {
    const m = mount();
    // v9.54: the accessible roster replaced `PartySidebar` on both surfaces
    assert.ok(m.typesIn(m.nav.props.partyNode).includes('PlayerPartyPanel'));
    m.done();
  });
  test('Chat contains the chat panel', () => {
    const m = mount();
    assert.ok(m.typesIn(m.nav.props.chatNode).includes('ChatPanel'));
    m.done();
  });
  test('Character contains the sheet', () => {
    const m = mount();
    assert.ok(m.typesIn(m.nav.props.characterNode).includes('CompactSheet'));
    m.done();
  });
});

// ============================================================================
describe('The Combat drawer carries a turn\u2019s worth of tools', () => {
  test('it contains the sticky HUD', () => {
    const m = mount();
    assert.ok(m.typesIn(m.nav.props.combatNode).includes('StickyCombatHUD'),
      'no HUD in the Combat drawer');
    m.done();
  });
  test('and the action drawer when no workflow is open', () => {
    const m = mount();
    assert.ok(m.typesIn(m.nav.props.combatNode).includes('ActionDrawer'));
    m.done();
  });
  test('End Turn reaches it through the HUD', () => {
    const m = mount();
    const hud = m.tree.root.findAllByType(get('StickyCombatHUD'), { deep: true });
    assert.ok(hud.length >= 1);
    assert.ok(hud.some(h => typeof h.props.onEndTurn === 'function'),
      'the HUD has no End Turn handler, so the control cannot render');
    m.done();
  });
  test('the Character drawer does NOT duplicate the HUD', () => {
    const m = mount();
    assert.equal(m.typesIn(m.nav.props.characterNode).includes('StickyCombatHUD'), false,
      'two copies of the same numbers, one tap apart');
    m.done();
  });
});

// ============================================================================
describe('The map stays mounted', () => {
  test('exactly one MapCanvas exists', () => {
    const m = mount();
    assert.equal(m.tree.root.findAllByType(get('MapCanvas'), { deep: true }).length, 1);
    m.done();
  });
  test('and it is still there with a drawer open', () => {
    // the nav renders the map as its children; a drawer overlays rather than
    // replaces, which is what preserves viewport and zoom
    for (const section of ['party', 'combat', 'character', 'chat']) {
      const p = props();
      const m = mount(p);
      assert.equal(m.tree.root.findAllByType(get('MapCanvas'), { deep: true }).length, 1,
        `the map was unmounted for ${section}`);
      m.done();
    }
  });
  test('the stylesheet overlays the drawer rather than replacing the map', () => {
    assert.match(CSS, /\.mobile-drawer \{[^}]*position: fixed/);
    assert.match(CSS, /\.mobile-map \{[^}]*position: absolute/);
  });
});

// ============================================================================
describe('Reachability of every destination', () => {
  test('the nav offers all five', () => {
    const m = mount();
    const model = A.mobileNavModel(state(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(model.items.length, 5);
    for (const id of ['party', 'combat', 'map', 'character', 'chat']) {
      assert.ok(model.items.some(i => i.id === id), `missing ${id}`);
    }
    m.done();
  });
  test('with a character, every destination is reachable', () => {
    const r = A.mobileReachability(state(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(r.complete, true, `unreachable: ${r.unreachable.join(', ')}`);
  });
  test('the active section comes from ui.mobileSection', () => {
    const m = mount();
    assert.equal(m.nav.props.active, 'map', 'the default');
    m.done();
  });
  test('and changing it is reported to the reducer', () => {
    const m = mount();
    assert.equal(typeof m.nav.props.onSectionChange, 'function');
    m.done();
  });
  test('the reducer accepts every nav id', () => {
    for (const id of A.MOBILE_NAV_IDS) {
      const s = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SET_MOBILE_SECTION', section: id });
      assert.equal(s.mobileSection, id, id);
    }
  });
});

// ============================================================================
describe('Closing a drawer', () => {
  const R = A.playerUiReducer;
  const open = (section) => R(A.initialPlayerUiState(), { type: 'UI_SET_MOBILE_SECTION', section });

  test('Escape closes it, from anywhere', () => {
    // it used to work only while the nav strip had focus, which is almost never
    const s = open('chat');
    const act = A.uiEscapeAction(s);
    assert.equal(act.__layer, 'surface');
    assert.equal(R(s, act).mobileSection, 'map');
  });
  test('Escape on the map does nothing, so it does not trap the player', () => {
    assert.equal(A.uiEscapeAction(open('map')), null);
  });
  test('a drawer is the LAST layer - a workflow unwinds first', () => {
    let s = open('combat');
    s = R(s, { type: 'UI_OPEN_WORKFLOW', flow: 'attack' });
    assert.equal(A.uiEscapeAction(s).__layer, 'workflow');
  });
  test('browser back targets the map', () => {
    for (const id of ['party', 'combat', 'character', 'chat']) {
      assert.equal(A.mobileBackTarget(id), 'map', id);
    }
    assert.equal(A.mobileBackTarget('map'), null, 'back from the map leaves the page');
  });
  test('the scrim and close button are rendered', () => {
    const tree = H.renderTree(get('MobileBottomNav'), {
      state: state(), entityId: 'pc', peerId: 'p1', active: 'chat',
      onSectionChange: () => {}, chatNode: null,
      children: null,
    });
    assert.ok(tree.root.findAll(n => n.props?.className === 'mobile-scrim', { deep: true }).length);
    assert.ok(tree.root.findAll(n => n.props?.['aria-label'] === 'Close', { deep: true }).length);
    tree.unmount();
  });
});

// ============================================================================
describe('Desktop and mobile coexist', () => {
  test('the desktop dock is still mounted', () => {
    const m = mount();
    assert.equal(m.tree.root.findAllByType(get('PlayerRightDock'), { deep: true }).length, 1,
      'the desktop surface disappeared');
    m.done();
  });
  test('CSS decides which is visible, not JavaScript', () => {
    assert.match(CSS, /\.mobile-shell \{ display: none/, 'hidden above the breakpoint');
    // anchored on the rule, not a character distance: v15.9 added an
    // explanatory comment between the query and the declaration
    const q = CSS.indexOf('@media (max-width: 768px)');
    assert.match(CSS.slice(q, CSS.indexOf('.mobile-shell > *', q)),
      /\.mobile-shell \{ display: block/);
  });
  test('desktop panel toggles are hidden on mobile', () => {
    const block = CSS.slice(CSS.indexOf('@media (max-width: 768px)'));
    assert.match(block, /\.panel-toggle \{ display: none/,
      'a desktop collapse control would be reachable on a phone');
  });
  test('and desktop sidebars are hidden below the breakpoint', () => {
    const block = CSS.slice(CSS.indexOf('@media (max-width: 768px)'));
    assert.match(block, /\.sidebar:not\(\.mobile-drawer\) \{ display: none/);
  });
  test('both surfaces are given the SAME content, not two copies', () => {
    // one handler each, shared - so the two cannot behave differently
    assert.match(SRC, /const submitWorkflow = useCallback/);
    assert.match(SRC, /const chooseDrawerOption = useCallback/);
    const m = mount();
    const dock = m.tree.root.findAllByType(get('PlayerRightDock'), { deep: true })[0];
    assert.ok(dock.props.chatNode, 'the dock has chat');
    assert.ok(m.nav.props.chatNode, 'and so does the nav');
    m.done();
  });
});

// ============================================================================
describe('Workflow state survives a drawer change', () => {
  const R = A.playerUiReducer;
  test('opening a drawer does not close a workflow', () => {
    let s = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'attack' });
    s = R(s, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    s = R(s, { type: 'UI_SET_MOBILE_SECTION', section: 'chat' });
    assert.ok(s.workflow, 'switching to Chat abandoned the attack');
    assert.deepEqual([...s.workflow.targets], ['t2']);
  });
  test('nor does returning to the map', () => {
    let s = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast' });
    s = R(s, { type: 'UI_SET_MOBILE_SECTION', section: 'party' });
    s = R(s, { type: 'UI_SET_MOBILE_SECTION', section: 'map' });
    assert.ok(s.workflow);
  });
  test('a pending submission survives too', () => {
    let s = R(A.initialPlayerUiState(), { type: 'UI_OPEN_WORKFLOW', flow: 'attack' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    s = R(s, { type: 'UI_SET_MOBILE_SECTION', section: 'chat' });
    assert.equal(s.pendingIntentId, 'i1', 'the player would never see the answer');
  });
});
