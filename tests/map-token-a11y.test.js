'use strict';
// ============================================================================
// TOKEN SELECTION ON THE LIVE MAP (v9.43)
// ----------------------------------------------------------------------------
// `tokenClickIntent`, `tokenVisualStates`, `tokenAccessibleLabel` and the
// keyboard helpers were built and tested in v9.24 - and `MapCanvas` used none
// of them. `TokenView` had accepted `a11yLabel`, `tokenStates` and
// `isFocusable` since then, and NOTHING ever passed them.
//
// Worse: the player interface passed only `onTokenDoubleClick`. Selecting a
// token required a double-click, which is unreachable by keyboard.
//
// These tests render the real interface and check the props arrive.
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
  entities: {
    pc: E(),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], conditions: ['Prone'] }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(10), y: 0, visible: true },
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
  sync: { sendPlayerAction: () => {}, connected: true }, syncStatus: 'live',
  onLogout: () => {}, roomCode: 'ABCD', toast: () => {}, settings: {},
  onSettingsChange: () => {}, onOpenSettings: () => {}, showSettings: false,
  onCloseSettings: () => {}, ...over,
});
function mount(p = props()) {
  const tree = H.renderTree(get('PlayerInterface'), p);
  const map = tree.root.findAllByType(get('MapCanvas'), { deep: true })[0] || null;
  const tokens = tree.root.findAllByType(get('TokenView'), { deep: true });
  const byId = (id) => tokens.find(t => t.props.token?.id === id);
  return { tree, map, tokens, byId, done: () => tree.unmount() };
}

// ============================================================================
describe('REGRESSION: the a11y props actually arrive', () => {
  test('tokens are rendered at all', () => {
    const m = mount();
    assert.ok(m.tokens.length >= 2, 'no tokens on the map');
    m.done();
  });
  test('every token gets a spoken label', () => {
    const m = mount();
    for (const t of m.tokens) {
      assert.ok(t.props.a11yLabel, `${t.props.token?.id} has no a11yLabel`);
      assert.ok(t.props.a11yLabel.length > 4, 'the label is too thin to be spoken');
    }
    m.done();
  });
  test('every token gets its visual states', () => {
    const m = mount();
    for (const t of m.tokens) {
      assert.ok(Array.isArray(t.props.tokenStates),
        `${t.props.token?.id} has no tokenStates`);
    }
    m.done();
  });
  test('exactly one token is focusable, so the map is one tab stop', () => {
    const m = mount();
    assert.equal(m.tokens.filter(t => t.props.isFocusable).length, 1);
    m.done();
  });
  test('the MapCanvas receives the UI state it needs', () => {
    const m = mount();
    assert.ok(m.map.props.uiState, 'no ui state - labels and states cannot be computed');
    assert.equal(m.map.props.myPeerId, 'p1');
    m.done();
  });
});

// ============================================================================
describe('The spoken label describes the token', () => {
  const labelOf = (m, id) => m.byId(id).props.a11yLabel;

  test('it names the creature', () => {
    const m = mount();
    assert.match(labelOf(m, 't1'), /Wren/);
    m.done();
  });
  test('and says whether it is yours', () => {
    const m = mount();
    assert.match(labelOf(m, 't1'), /yours/);
    assert.equal(/yours/.test(labelOf(m, 't2')), false, 'the orc is not yours');
    m.done();
  });
  test('conditions are announced', () => {
    const m = mount();
    assert.match(labelOf(m, 't2'), /Prone/);
    m.done();
  });
  test('the creature taking its turn is announced', () => {
    const m = mount();
    assert.match(labelOf(m, 't1'), /taking its turn/);
    m.done();
  });
  test('0 hit points is announced', () => {
    const s = state();
    s.entities.orc = { ...s.entities.orc, hp: { current: 0, max: 20 } };
    const m = mount(props({ state: s }));
    assert.match(m.byId('t2').props.a11yLabel, /0 hit points/);
    m.done();
  });
  test('the label matches the shared helper exactly', () => {
    // if the map computed its own, the two could drift
    const m = mount();
    const expected = A.tokenAccessibleLabel(state(), {
      tokenId: 't1', peerId: 'p1', ui: m.map.props.uiState, isDM: false });
    assert.equal(m.byId('t1').props.a11yLabel, expected);
    m.done();
  });
});

// ============================================================================
describe('Visual states reach the token', () => {
  test('the creature taking its turn is marked current', () => {
    const m = mount();
    assert.ok(m.byId('t1').props.tokenStates.includes('current'));
    m.done();
  });
  test('a token on another map gets no states', () => {
    const s = state();
    s.tokens.tOther = { id: 'tOther', entityId: 'orc', mapId: 'other', x: 0, y: 0 };
    const m = mount(props({ state: s }));
    assert.equal(m.byId('tOther'), undefined, 'a token from another map was rendered');
    m.done();
  });
  test('the states match the shared helper', () => {
    const m = mount();
    const expected = A.tokenVisualStates(state(), {
      tokenId: 't2', peerId: 'p1', ui: m.map.props.uiState, isDM: false });
    assert.deepEqual([...m.byId('t2').props.tokenStates], [...expected]);
    m.done();
  });
  test('every state the model can produce has a style', () => {
    for (const s of Object.values(A.TOKEN_STATE_STYLE)) {
      assert.ok(s.cls, 'a state with no class cannot be drawn');
    }
  });
});

// ============================================================================
describe('Single click is the primary route', () => {
  test('the player interface passes a single-click handler', () => {
    // it used to pass ONLY onTokenDoubleClick
    const m = mount();
    assert.equal(typeof m.map.props.onTokenSingleClick, 'function',
      'selection still requires a double-click');
    m.done();
  });
  test('double-click survives as an optional shortcut', () => {
    const m = mount();
    assert.equal(typeof m.map.props.onTokenDoubleClick, 'function');
    m.done();
  });
  test('the handler routes through tokenClickIntent', () => {
    assert.match(SRC, /const intent = tokenClickIntent\(state, \{/,
      'the map decides for itself what a click means');
  });
  test('clicking your own token selects it as the actor', () => {
    const r = A.tokenClickIntent(state(), { tokenId: 't1', peerId: 'p1', ui: A.initialPlayerUiState() });
    assert.equal(r.action, 'selectActor');
  });
  test('clicking another creature inspects it', () => {
    const r = A.tokenClickIntent(state(), { tokenId: 't2', peerId: 'p1', ui: A.initialPlayerUiState() });
    assert.equal(r.action, 'inspect');
  });
  test('clicking during targeting chooses a target, NOT a new actor', () => {
    let ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    ui = A.playerUiReducer(ui, { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    const r = A.tokenClickIntent(state(), { tokenId: 't2', peerId: 'p1', ui });
    assert.equal(r.action, 'chooseTarget');
    assert.notEqual(r.action, 'selectActor', 'the actor would be replaced mid-aim');
  });
  test('and the actor really survives choosing a target', () => {
    let ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    ui = A.playerUiReducer(ui, { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    ui = A.playerUiReducer(ui, { type: 'UI_SELECT_TARGET', tokenId: 't2' });
    assert.equal(ui.selectedOwnedTokenId, 't1');
    assert.equal(ui.selectedTargetTokenId, 't2');
  });
  test('the click handler\u2019s chooseTarget branch does NOT re-select the actor', () => {
    // a source check, because the defect would be an EXTRA dispatch inside a
    // closure the tests cannot call directly - and the reducer tests below
    // would pass regardless, since they never go through the handler
    const start = SRC.indexOf("case 'chooseTarget':");
    assert.ok(start > 0, 'the handler has no chooseTarget branch');
    const branch = SRC.slice(start, SRC.indexOf("case 'rejectTarget':", start));
    assert.equal(/UI_SELECT_OWNED/.test(branch), false,
      'choosing a target re-selects the actor - the player would act with the wrong creature');
    assert.match(branch, /UI_SELECT_TARGET/, 'it must still record the target');
  });
  test('an invalid target is rejected with a reason, not ignored', () => {
    let ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    ui = A.playerUiReducer(ui, { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    const r = A.tokenClickIntent(state(), { tokenId: 't1', peerId: 'p1', ui });
    assert.equal(r.action, 'rejectTarget');
    assert.ok(r.reason);
  });
});

// ============================================================================
describe('Keyboard', () => {
  test('the map receives a keyboard-move handler', () => {
    const m = mount();
    assert.equal(typeof m.map.props.onTokenKeyboardMove, 'function');
    m.done();
  });
  test('and an Escape handler', () => {
    const m = mount();
    assert.equal(typeof m.map.props.onTokenEscape, 'function');
    m.done();
  });
  test('arrows traverse current-map tokens only', () => {
    const s = state();
    s.tokens.tOther = { id: 'tOther', entityId: 'orc', mapId: 'other', x: 0, y: 0 };
    const seen = new Set();
    let cur = 't1';
    for (let i = 0; i < 6; i++) { cur = A.tokenKeyboardNavigate(s, cur, 'ArrowRight'); seen.add(cur); }
    assert.equal(seen.has('tOther'), false, 'traversal reached another map');
  });
  test('Home and End work', () => {
    assert.equal(A.tokenKeyboardNavigate(state(), 't2', 'Home'), 't1');
    assert.equal(A.tokenKeyboardNavigate(state(), 't1', 'End'), 't2');
  });
  test('focus is SEPARATE from selection', () => {
    // moving the arrows must not change what you are acting with
    let ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    ui = A.playerUiReducer(ui, { type: 'UI_FOCUS_TOKEN', tokenId: 't2' });
    assert.equal(ui.keyboardTokenId, 't2');
    assert.equal(ui.selectedOwnedTokenId, 't1', 'looking around changed the actor');
  });
  test('Escape unwinds in the documented order', () => {
    let ui = A.playerUiReducer(A.initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' });
    ui = A.playerUiReducer(ui, { type: 'UI_SELECT_TARGET', tokenId: 't2' });
    ui = A.playerUiReducer(ui, { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    const layers = [];
    for (let i = 0; i < 5; i++) {
      const a = A.uiEscapeAction(ui);
      if (!a) break;
      layers.push(a.__layer);
      ui = A.playerUiReducer(ui, a);
    }
    assert.deepEqual([...layers], ['workflow', 'target', 'actor']);
  });
});

// ============================================================================
describe('Touch and drag', () => {
  test('a PLAYER gets a context-menu handler, so long-press works', () => {
    const m = mount();
    for (const t of m.tokens) {
      assert.equal(typeof t.props.onContextMenu, 'function',
        'long-press was gated on the DM, so a phone player could not reach it');
    }
    m.done();
  });
  test('dragging is still possible', () => {
    const m = mount();
    assert.ok(m.tokens.some(t => typeof t.props.onStartDrag === 'function'));
    m.done();
  });
  test('a moved finger is a drag, not a press', () => {
    assert.equal(A.pointerIsDrag({ x: 0, y: 0 }, { x: 60, y: 0 }), true);
    assert.equal(A.pointerIsDrag({ x: 0, y: 0 }, { x: 2, y: 1 }), false);
  });
  test('the slop is a real threshold', () => {
    assert.ok(A.LONG_PRESS_SLOP_PX > 0);
  });
});
