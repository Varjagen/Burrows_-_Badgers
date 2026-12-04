'use strict';
// ============================================================================
// THE RADIAL, LIVE (v9.44)
// ----------------------------------------------------------------------------
// The routing was built in v9.35 and the call site switched in v9.36 - but the
// integration was still broken in four ways:
//
//   * the player passed no `prefs`, so the disable preference did nothing
//   * `radialPlacement` was computed and then DISCARDED for a legacy clamp
//   * long-press was gated on the DM (fixed in v9.43)
//   * v9.40 made the radial open on every actor selection, because its subject
//     was derived from the selection slot - the opposite of a secondary shortcut
//
// These tests begin from `PlayerInterface`, not from `RadialTokenMenu` alone.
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
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => A.STANDARD_SPELLS.find(x => x.name === n);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
    damage: { count: 1, sides: 8, type: 'Slashing' } }],
  spellbook: [S('Magic Missile'), S('Fireball')], spellSlotsUsed: {},
  handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const state = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', imageUrl: null } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], spellbook: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(10), y: 0, visible: true } },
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
  const map = tree.root.findAllByType(get('MapCanvas'), { deep: true })[0] || null;
  const radial = tree.root.findAllByType(get('RadialTokenMenu'), { deep: true })[0] || null;
  const huds = tree.root.findAllByType(get('StickyCombatHUD'), { deep: true });
  return { tree, map, radial, huds, done: () => tree.unmount() };
}

// ============================================================================
describe('The disable preference actually works', () => {
  test('the player passes prefs to the radial', () => {
    // the radial is correctly CLOSED on a fresh interface (asserted below), so
    // the prop is checked at the call site rather than on a mounted instance
    assert.match(SRC, /<RadialTokenMenu[\s\S]{0,400}prefs=\{uiPrefs\}/,
      'no prefs - the disable preference has no effect');
  });
  test('the component honours a disabled preference', () => {
    assert.equal(A.radialEnabled({ radialMenu: false }), false);
    assert.equal(A.radialEnabled({}), true, 'enabled by default');
  });
  test('and returns null when disabled', () => {
    const tree = H.renderTree(get('RadialTokenMenu'), {
      state: state(), token: state().tokens.t1, entity: E(), mode: 'player',
      prefs: { radialMenu: false }, claimedEntityId: 'pc', myPeerId: 'p1',
      onClose: () => {},
    });
    assert.equal(tree.toJSON(), null, 'a disabled radial still rendered');
    tree.unmount();
  });
});

// ============================================================================
describe('Placement is the computed one', () => {
  test('the legacy clamp is gone', () => {
    assert.equal(/const clampedX = Math\.min\(Math\.max\(pos\.x/.test(SRC), false,
      'the legacy clamp is still what positions the ring');
  });
  test('the rendered position comes from radialPlacement', () => {
    assert.match(SRC, /const clampedX = placed\.x/);
    assert.match(SRC, /const clampedY = placed\.y/);
  });
  test('placement nudges away from an edge', () => {
    const p = A.radialPlacement({ x: 5, y: 5, radius: 100, viewportW: 400, viewportH: 400 });
    assert.equal(p.nudgedX, true);
    assert.equal(p.nudgedY, true);
    assert.ok(p.x >= 100 && p.y >= 100);
  });
  test('and centres when the ring cannot fit', () => {
    const p = A.radialPlacement({ x: 10, y: 10, radius: 300, viewportW: 200, viewportH: 200 });
    assert.equal(p.fits, false);
    assert.equal(p.x, 100, 'centred rather than pinned to an edge');
  });
});

// ============================================================================
describe('The radial is SECONDARY, not the result of a click', () => {
  test('it is closed on a fresh interface', () => {
    const m = mount();
    assert.equal(m.radial, null, 'the radial opened before anything was chosen');
    m.done();
  });
  test('it has its own state slot, separate from actor selection', () => {
    const R = A.playerUiReducer;
    let s = R(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.equal(s.radialTokenId, null,
      'selecting an actor opened the radial - the opposite of secondary');
    // open it on a DIFFERENT token: if the two slots were one, this would
    // silently change who the player is acting with
    s = R(s, { type: 'UI_OPEN_RADIAL', tokenId: 't2' });
    assert.equal(s.radialTokenId, 't2');
    assert.equal(s.selectedOwnedTokenId, 't1',
      'inspecting another creature changed the acting token');
  });
  test('closing it does not clear the actor', () => {
    const R = A.playerUiReducer;
    let s = R(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    s = R(s, { type: 'UI_OPEN_RADIAL', tokenId: 't1' });
    s = R(s, { type: 'UI_CLOSE_RADIAL' });
    assert.equal(s.radialTokenId, null);
    assert.equal(s.selectedOwnedTokenId, 't1');
  });
});

// ============================================================================
describe('Four ways to open it', () => {
  test('touch long-press: the map gets a context handler', () => {
    const m = mount();
    assert.equal(typeof m.map.props.onTokenContextMenu, 'function');
    m.done();
  });
  test('double-click: the map gets a double-click handler', () => {
    const m = mount();
    assert.equal(typeof m.map.props.onTokenDoubleClick, 'function');
    m.done();
  });
  test('and double-click opens the RADIAL, not a selection', () => {
    assert.match(SRC, /const tokenDoubleClick = \(tokenId\) => openRadial\(tokenId\)/);
  });
  test('keyboard: the ContextMenu key and Shift+F10 are handled', () => {
    assert.match(SRC, /e\.key === 'ContextMenu' \|\| \(e\.shiftKey && e\.key === 'F10'\)/,
      'a keyboard user has no way to open it');
  });
  test('an explicit button exists in the HUD', () => {
    const m = mount();
    const btn = m.tree.root.findAll(n => n.props?.className === 'hud-radial-btn', { deep: true });
    assert.ok(btn.length >= 1, 'a gesture-only shortcut is undiscoverable');
    m.done();
  });
  test('the button names what it opens', () => {
    const m = mount();
    const btn = m.tree.root.findAll(n => n.props?.className === 'hud-radial-btn', { deep: true })[0];
    assert.match(String(btn.props['aria-label']), /Contextual actions/);
    m.done();
  });
});

// ============================================================================
describe('Every category routes through the workflow router', () => {
  const s = () => state();
  test('Attack, Move, Cast and Interact all route', () => {
    for (const key of ['attack', 'move', 'cast', 'interact']) {
      assert.ok(A.workflowForRadialCategory(s(), key, { entityId: 'pc' }), `${key} routes nowhere`);
    }
  });
  test('Grapple and Shove reach the contest flow', () => {
    for (const id of ['grapple', 'shove']) {
      const wf = A.workflowForOption(s(), { id }, { entityId: 'pc' });
      assert.equal(wf.flow, 'contest', id);
    }
  });
  test('End Turn is deliberately not a flow', () => {
    // it is a single authoritative action, not a multi-stage workflow
    assert.equal(A.workflowForRadialCategory(s(), 'endTurn', { entityId: 'pc' }), null);
    assert.ok(A.INTENT_ACTIONS.includes('endTurn'), 'but it IS an intent');
  });
  test('the radial and the drawer agree for every category', () => {
    for (const key of A.RADIAL_CATEGORY_KEYS) {
      const cat = A.RADIAL_CATEGORIES[key];
      if (!cat.drawerOption) continue;
      const viaRadial = A.workflowForRadialCategory(s(), key, { entityId: 'pc' });
      const viaDrawer = A.workflowForOption(s(), { id: cat.drawerOption }, { entityId: 'pc' });
      assert.equal(viaRadial?.flow, viaDrawer?.flow, `${key} diverged`);
    }
  });
});

// ============================================================================
describe('The legacy cast paths are gone', () => {
  test('all four callbacks route through one workflow opener', () => {
    for (const cb of ['onCastTarget', 'onCastSelf', 'onCastSummon', 'onCastArea']) {
      const i = SRC.lastIndexOf(`${cb}={({ casterId, spellId })`);
      assert.ok(i > 0, `${cb} still uses its legacy handler`);
    }
  });
  test('none of them still sets castTargeting or aimingSpell', () => {
    // find the player's block of cast callbacks
    const i = SRC.lastIndexOf('onCastTarget={({ casterId, spellId })');
    const block = SRC.slice(i, i + 600);
    assert.equal(/setCastTargeting\(|setAimingSpell\(/.test(block), false,
      'a legacy cast path survives');
  });
  test('the opener exists and uses the router', () => {
    assert.match(SRC, /const openSpellWorkflow = useCallback/);
    assert.match(SRC, /workflowForOption\(state, \{ id: `spell:\$\{spellId\}`/);
  });
  test('a targeted spell reaches the cast flow', () => {
    assert.equal(A.workflowForOption(state(), { id: 'spell:Magic Missile', spellId: 'Magic Missile' },
      { entityId: 'pc' }).flow, 'cast');
  });
  test('an area spell reaches the area flow', () => {
    assert.equal(A.workflowForOption(state(), { id: 'spell:Fireball', spellId: 'Fireball' },
      { entityId: 'pc' }).flow, 'area');
  });
  test('a self spell reaches the cast flow with no target stage', () => {
    const self = { name: 'Mage Armor', level: 1, targetType: 'self' };
    assert.equal(A.spellTargeting(self).kind, 'self');
    assert.equal(A.castStagesFor(self).includes('target'), false);
  });
});

// ============================================================================
describe('HP and conditions stay inline, and stay validated', () => {
  test('neither routes to a workflow', () => {
    for (const key of ['hp', 'conditions']) {
      assert.equal(A.workflowForRadialCategory(state(), key, { entityId: 'pc' }), null,
        `${key} should keep its inline panel`);
    }
  });
  test('an HP change must be a DELTA, not an arbitrary value', () => {
    // the transaction takes a delta precisely so a player cannot write a total
    const bad = A.validateLiveAction(E(), 'player_hp', { hp: { current: 999, max: 40 } });
    assert.equal(bad.ok, false, 'a player could set any hit points they liked');
    assert.match(bad.reason, /must be a number/);
  });
  test('and a legal delta is accepted', () => {
    assert.equal(A.validateLiveAction(E(), 'player_hp', { delta: -5 }).ok, true);
  });
  test('HP is also available as an intent', () => {
    assert.ok(A.INTENT_ACTIONS.includes('hp'));
    assert.ok(A.INTENT_ACTIONS.includes('condition'));
  });
});
