'use strict';
// ============================================================================
// TOKEN SELECTION (v9.24)
// ----------------------------------------------------------------------------
// Selecting a token meant double-clicking it: unreachable by keyboard, awkward
// on touch, undiscoverable. The model here separates the ACTOR you act with
// from the TARGET you act upon, and the load-bearing assertion is that choosing
// a target never silently changes who is acting.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  TOKEN_STATES, TOKEN_STATE_STYLE, tokenClickIntent, tokenTargetValidity,
  tokenVisualStates, tokenAccessibleLabel, tokensOnCurrentMap,
  tokenKeyboardNavigate, tokenEscapeAction, pointerIsDrag, LONG_PRESS_SLOP_PX,
  playerUiReducer, initialPlayerUiState, PX_PER_FOOT,
} = A;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  economy: {}, ...o,
});
// pc at origin, ally 10 ft away, orc 30 ft away, and a token on ANOTHER map
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: {
    pc: E(), ally: E({ id: 'ally', name: 'Brann' }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }),
    far: E({ id: 'far', name: 'Distant Rat', type: 'Monster' }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'ally', mapId: 'm', x: 10 * PX, y: 0 },
    t3: { id: 't3', entityId: 'orc', mapId: 'm', x: 30 * PX, y: 0 },
    tOther: { id: 'tOther', entityId: 'far', mapId: 'other', x: 0, y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn blockZones: {}, lights: {},
  ...over,
});
const ui = (...actions) => actions.reduce((s, a) => playerUiReducer(s, a), initialPlayerUiState());
const aiming = (mode = 'weapon', extra = {}) => ui(
  { type: 'UI_SELECT_OWNED', tokenId: 't1' },
  { type: 'UI_BEGIN_TARGETING', mode, payload: extra });
const intent = (tokenId, u = null, o = {}) => tokenClickIntent(world(), { tokenId, peerId: 'p1', ui: u, ...o });

// ============================================================================
describe('Single click selects', () => {
  test('clicking your own token selects it as the actor', () => {
    const r = intent('t1');
    assert.equal(r.action, 'selectActor');
    assert.equal(r.entityId, 'pc');
  });
  test('clicking another creature inspects it, with no workflow running', () => {
    assert.equal(intent('t3').action, 'inspect');
  });
  test('the DM owns everything', () => {
    assert.equal(intent('t3', null, { isDM: true }).action, 'selectActor');
  });
  test('an unknown token does nothing', () => {
    assert.equal(intent('nope').action, 'none');
  });
  test('the reducer applies the selection', () => {
    const s = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.equal(s.selectedOwnedTokenId, 't1');
  });
});

// ============================================================================
describe('Current-map scoping', () => {
  test('a token on another map is not interactable', () => {
    const r = intent('tOther');
    assert.equal(r.action, 'none');
    assert.match(r.reason, /another map/);
  });
  test('it is not a valid target either', () => {
    const v = tokenTargetValidity(world(), { tokenId: 'tOther', ui: aiming(), peerId: 'p1' });
    assert.equal(v.valid, false);
    assert.match(v.reason, /another map/);
  });
  test('it has no visual states', () => {
    isEmpty(tokenVisualStates(world(), { tokenId: 'tOther', peerId: 'p1', ui: aiming() }));
  });
  test('the traversal list contains only current-map tokens', () => {
    const ids = tokensOnCurrentMap(world()).map(t => t.id);
    assert.equal(ids.includes('tOther'), false);
    assert.equal(ids.length, 3);
  });
  test('scoping follows the current map, not a hardcoded id', () => {
    const s = { ...world(), currentMapId: 'other' };
    const ids = tokensOnCurrentMap(s).map(t => t.id);
    assert.deepEqual([...ids], ['tOther']);
  });
});

// ============================================================================
describe('Targeting preserves the actor', () => {
  test('choosing a target does not change the selected actor', () => {
    const before = aiming();
    assert.equal(before.selectedOwnedTokenId, 't1');
    const after = playerUiReducer(before, { type: 'UI_SELECT_TARGET', tokenId: 't3' });
    assert.equal(after.selectedOwnedTokenId, 't1', 'the actor survived');
    assert.equal(after.selectedTargetTokenId, 't3');
  });
  test('clicking an enemy while aiming chooses it as a target', () => {
    const r = intent('t3', aiming());
    assert.equal(r.action, 'chooseTarget');
    assert.equal(r.workflow, 'weapon');
  });
  test('and does NOT re-select the actor', () => {
    assert.notEqual(intent('t3', aiming()).action, 'selectActor');
  });
  test('clicking your own token while aiming a weapon is rejected', () => {
    const r = intent('t1', aiming());
    assert.equal(r.action, 'rejectTarget');
    // v9.31: one vocabulary across every targeting path
    assert.match(r.reason, /cannot target yourself/);
  });
  test('a self-only workflow accepts only the actor', () => {
    const u = aiming('spell', { selfOnly: true });
    assert.equal(tokenTargetValidity(world(), { tokenId: 't1', ui: u, peerId: 'p1' }).valid, true);
    const other = tokenTargetValidity(world(), { tokenId: 't3', ui: u, peerId: 'p1' });
    assert.equal(other.valid, false);
    assert.match(other.reason, /affects only you|only you/);
  });
});

// ============================================================================
describe('Target validity', () => {
  test('a creature in range and in sight is valid', () => {
    assert.equal(tokenTargetValidity(world(), { tokenId: 't3', ui: aiming('spell', { rangeFt: 60 }), peerId: 'p1' }).valid, true);
  });
  test('out of range is invalid, and says by how much', () => {
    const v = tokenTargetValidity(world(), { tokenId: 't3', ui: aiming('spell', { rangeFt: 15 }), peerId: 'p1' });
    assert.equal(v.valid, false);
    assert.match(v.reason, /out of range/);
    // v9.31: the unified resolver puts the numbers in `detail`
    // v26.71: edge to edge, as the attack measures (CONTRACT 11ln)
    assert.match(v.detail, /25 ft away; range is 15 ft/);
  });
  test('a creature you cannot see is invalid', () => {
    const dark = world({ maps: { m: { id: 'm', ambientLight: 'darkness' }, other: { id: 'other' } } });
    const v = tokenTargetValidity(dark, { tokenId: 't3', ui: aiming(), peerId: 'p1' });
    assert.equal(v.valid, false);
  });
  test('but the DM may target anything', () => {
    const dark = world({ maps: { m: { id: 'm', ambientLight: 'darkness' }, other: { id: 'other' } } });
    assert.equal(tokenTargetValidity(dark, { tokenId: 't3', ui: aiming(), isDM: true }).valid, true);
  });
  test('with no workflow, nothing is a target', () => {
    const v = tokenTargetValidity(world(), { tokenId: 't3', ui: initialPlayerUiState(), peerId: 'p1' });
    assert.equal(v.valid, false);
    assert.match(v.reason, /nothing is being aimed/);
  });
  test('an invalid target is REJECTED rather than ignored', () => {
    const r = intent('t3', aiming('spell', { rangeFt: 5 }));
    assert.equal(r.action, 'rejectTarget');
    assert.ok(r.reason, 'the player is told why');
  });
});

// ============================================================================
describe('Visual states', () => {
  test('the five required states exist', () => {
    for (const s of ['selected', 'target', 'validTarget', 'invalidTarget', 'pending']) {
      assert.ok(TOKEN_STATE_STYLE[s], s);
    }
  });
  test('each has a distinct glyph - colour is never the only cue', () => {
    const glyphs = Object.values(TOKEN_STATE_STYLE).map(s => s.glyph);
    assert.equal(new Set(glyphs).size, glyphs.length, `duplicated glyph: ${glyphs.join(' ')}`);
  });
  test('the selected actor is marked selected', () => {
    const st = tokenVisualStates(world(), { tokenId: 't1', peerId: 'p1', ui: ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' }) });
    assert.ok(st.includes('selected'));
  });
  test('a chosen target is marked target', () => {
    const u = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' }, { type: 'UI_SELECT_TARGET', tokenId: 't3' });
    assert.ok(tokenVisualStates(world(), { tokenId: 't3', peerId: 'p1', ui: u }).includes('target'));
  });
  test('while aiming, others are marked valid or invalid', () => {
    const u = aiming('spell', { rangeFt: 15 });
    assert.ok(tokenVisualStates(world(), { tokenId: 't2', peerId: 'p1', ui: u }).includes('validTarget'), 'the ally is in range');
    assert.ok(tokenVisualStates(world(), { tokenId: 't3', peerId: 'p1', ui: u }).includes('invalidTarget'), 'the orc is not');
  });
  test('the actor is not marked as its own target', () => {
    const st = tokenVisualStates(world(), { tokenId: 't1', peerId: 'p1', ui: aiming() });
    assert.equal(st.includes('validTarget'), false);
    assert.equal(st.includes('invalidTarget'), false);
  });
  test('the creature whose turn it is is marked current', () => {
    const s = world({ initiative: { active: true, entries: [{ entityId: 'orc' }], turn: 0, round: 1 } });
    assert.ok(tokenVisualStates(s, { tokenId: 't3', peerId: 'p1' }).includes('current'));
  });
  test('a token can be several states at once', () => {
    const s = world({ initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 } });
    const st = tokenVisualStates(s, { tokenId: 't1', peerId: 'p1', ui: ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' }) });
    assert.ok(st.includes('selected') && st.includes('current'));
  });
  test('an in-flight intent marks its actor pending', () => {
    const tracker = A.intentTrackerReducer(A.initialIntentTracker(), {
      type: 'INTENT_SUBMIT', intent: A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move' }) });
    const st = tokenVisualStates(world(), { tokenId: 't1', peerId: 'p1', ui: { intents: tracker } });
    assert.ok(st.includes('pending'));
  });
  test('the stylesheet gives each state a glyph, not just a border', () => {
    for (const s of Object.values(TOKEN_STATE_STYLE)) {
      assert.match(CSS, new RegExp(`\\.token\\.${s.cls}::after`), `${s.cls} has no glyph rule`);
    }
  });
  test('invalid targets also dim, so the state survives greyscale', () => {
    // the rule spans lines, so the class-scoped slice is what to search
    const rule = CSS.slice(CSS.indexOf('.token.tok-invalid'), CSS.indexOf('.token.tok-invalid::after'));
    assert.match(rule, /opacity: 0\.45/);
  });
});

// ============================================================================
describe('Screen-reader labels', () => {
  test('the label names the creature and that it is yours', () => {
    const l = tokenAccessibleLabel(world(), { tokenId: 't1', peerId: 'p1' });
    assert.match(l, /Wren/);
    assert.match(l, /yours/);
  });
  test('another player\u2019s character is described as such', () => {
    assert.match(tokenAccessibleLabel(world(), { tokenId: 't2', peerId: 'p1' }), /another player/);
  });
  test('a monster is described by its type', () => {
    assert.match(tokenAccessibleLabel(world(), { tokenId: 't3', peerId: 'p1' }), /Monster/);
  });
  test('conditions are announced', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, conditions: ['Prone', 'Poisoned'] };
    const l = tokenAccessibleLabel(s, { tokenId: 't3', peerId: 'p1' });
    assert.match(l, /Prone/);
    assert.match(l, /Poisoned/);
  });
  test('0 hit points is announced', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, hp: { current: 0, max: 10 } };
    assert.match(tokenAccessibleLabel(s, { tokenId: 't3', peerId: 'p1' }), /0 hit points/);
  });
  test('the selection state is announced', () => {
    const u = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.match(tokenAccessibleLabel(world(), { tokenId: 't1', peerId: 'p1', ui: u }), /selected/);
  });
  test('and so is target validity while aiming', () => {
    const u = aiming('spell', { rangeFt: 15 });
    assert.match(tokenAccessibleLabel(world(), { tokenId: 't3', peerId: 'p1', ui: u }), /not a valid target/);
    assert.match(tokenAccessibleLabel(world(), { tokenId: 't2', peerId: 'p1', ui: u }), /a valid target/);
  });
  test('every visual state has a spoken equivalent', () => {
    for (const s of Object.values(TOKEN_STATE_STYLE)) {
      assert.ok(s.label && s.label.length > 2, `${s.cls} has no spoken label`);
    }
  });
  test('an unknown token still produces a label rather than throwing', () => {
    assert.equal(tokenAccessibleLabel(world(), { tokenId: 'nope' }), 'Unknown token');
  });
});

// ============================================================================
describe('Keyboard', () => {
  test('arrows traverse tokens on the current map', () => {
    assert.equal(tokenKeyboardNavigate(world(), 't1', 'ArrowRight'), 't2');
    assert.equal(tokenKeyboardNavigate(world(), 't1', 'ArrowLeft'), 't3', 'wraps');
  });
  test('Home and End jump to the ends', () => {
    assert.equal(tokenKeyboardNavigate(world(), 't2', 'Home'), 't1');
    assert.equal(tokenKeyboardNavigate(world(), 't1', 'End'), 't3');
  });
  test('traversal never reaches another map', () => {
    const seen = new Set();
    let cur = 't1';
    for (let i = 0; i < 8; i++) { cur = tokenKeyboardNavigate(world(), cur, 'ArrowRight'); seen.add(cur); }
    assert.equal(seen.has('tOther'), false);
  });
  test('an unhandled key changes nothing', () => {
    assert.equal(tokenKeyboardNavigate(world(), 't1', 'x'), null);
  });
  test('Escape clears the workflow FIRST', () => {
    // cross-realm: compare the field, not the object identity
    assert.equal(tokenEscapeAction(aiming()).type, 'UI_CANCEL_TARGETING');
  });
  test('then the target', () => {
    const u = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' }, { type: 'UI_SELECT_TARGET', tokenId: 't3' });
    assert.equal(tokenEscapeAction(u).type, 'UI_SELECT_TARGET');
  });
  test('then the actor', () => {
    const u = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' });
    assert.equal(tokenEscapeAction(u).type, 'UI_CLEAR_SELECTION');
  });
  test('one press undoes ONE thing', () => {
    // aiming with a target chosen: the first Escape cancels the aim only
    let u = ui({ type: 'UI_SELECT_OWNED', tokenId: 't1' },
      { type: 'UI_SELECT_TARGET', tokenId: 't3' },
      { type: 'UI_BEGIN_TARGETING', mode: 'weapon' });
    u = playerUiReducer(u, tokenEscapeAction(u));
    assert.equal(u.targeting, null);
    assert.equal(u.selectedTargetTokenId, 't3', 'the target survives the first press');
    assert.equal(u.selectedOwnedTokenId, 't1');
  });
  test('with nothing selected, Escape does nothing', () => {
    assert.equal(tokenEscapeAction(initialPlayerUiState()), null);
  });
});

// ============================================================================
describe('Touch and drag do not conflict', () => {
  test('a still finger is not a drag', () => {
    assert.equal(pointerIsDrag({ x: 10, y: 10 }, { x: 12, y: 11 }), false);
  });
  test('a moved finger is', () => {
    assert.equal(pointerIsDrag({ x: 10, y: 10 }, { x: 60, y: 10 }), true);
  });
  test('the slop is a real threshold, not zero', () => {
    assert.ok(LONG_PRESS_SLOP_PX > 0);
    assert.equal(pointerIsDrag({ x: 0, y: 0 }, { x: LONG_PRESS_SLOP_PX - 1, y: 0 }), false);
    assert.equal(pointerIsDrag({ x: 0, y: 0 }, { x: LONG_PRESS_SLOP_PX + 1, y: 0 }), true);
  });
  test('a missing point is not a drag', () => {
    assert.equal(pointerIsDrag(null, { x: 5, y: 5 }), false);
  });
});
