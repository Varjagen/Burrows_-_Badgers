'use strict';
// ============================================================================
// CONSOLIDATION (v9.31)
// ----------------------------------------------------------------------------
// Prompts 17, 18 and 19 each added a complete model whose call sites were left
// unmigrated. This file locks in the migration, so a later change cannot
// silently reintroduce a second implementation.
//
// The tests are deliberately about EQUIVALENCE and REACHABILITY rather than
// about the new code's internals - those are covered in their own files. What
// matters here is that the old entry points now reach the new implementation.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  spellAreaContains, tokensInSpellArea, areaContains, AREA_SHAPE_IDS,
  tokenTargetValidity, evaluateTarget, makeTargetingContext,
  reachableRegion, prepareMove, playerUiReducer, initialPlayerUiState,
  PX_PER_FOOT, TOKEN_HIT_BUFFER,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 14, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], economy: {}, ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  // v10.1: `reachableRegion` is the in-combat movement overlay and is checked
  // here against `prepareMove`. With initiative inactive there is no movement
  // budget to bound a region WITH, so the two legitimately disagree; the
  // comparison only means anything during a turn.
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t3: { id: 't3', entityId: 'orc', mapId: 'm', x: ft(30), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, terrainZones: {}, lights: {}, rollModifiers: [],
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});

// ============================================================================
describe('Area geometry has ONE implementation', () => {
  const mk = (shape, size) => ({ area: { shape, size } });

  test('the cast path now reaches CONE - it previously had no geometry', () => {
    assert.equal(spellAreaContains(mk('cone', 15), 0, 0, ft(10), 0, 0), true, 'ahead');
    assert.equal(spellAreaContains(mk('cone', 15), 0, 0, ft(-10), 0, 0), false, 'behind');
  });
  test('and EMANATION', () => {
    assert.equal(spellAreaContains(mk('emanation', 10), 0, 0, ft(8), 0), true);
    // beyond the radius PLUS the token-size buffer, which every shape gets
    assert.equal(spellAreaContains(mk('emanation', 10), 0, 0, ft(15), 0), false);
  });
  test('the shapes that already worked behave identically', () => {
    const cases = [
      ['sphere', 20, ft(15), 0, true], ['sphere', 20, ft(25), 0, false],
      ['cube', 20, ft(9), ft(9), true], ['cube', 20, ft(20), 0, false],
      ['line', 30, ft(20), 0, true], ['line', 30, 0, ft(20), false],
      ['cylinder', 20, ft(15), 0, true],
    ];
    for (const [shape, size, x, y, expected] of cases) {
      assert.equal(spellAreaContains(mk(shape, size), 0, 0, x, y, 0), expected, `${shape} at ${x / PX},${y / PX}`);
    }
  });
  test('the legacy entry point AGREES with the unified one, shape by shape', () => {
    for (const shape of AREA_SHAPE_IDS) {
      for (const d of [0, 5, 12, 25, 40]) {
        const legacy = spellAreaContains(mk(shape, 20), 0, 0, ft(d), 0, 0);
        const unified = areaContains(shape, 20, { x: 0, y: 0 }, { x: ft(d), y: 0 }, 0, TOKEN_HIT_BUFFER);
        assert.equal(legacy, unified, `${shape} disagreed at ${d} ft`);
      }
    }
  });
  test('the token-list helper follows the same geometry', () => {
    const tokens = [{ id: 'a', x: ft(10), y: 0 }, { id: 'b', x: ft(50), y: 0 }];
    const hit = tokensInSpellArea(mk('cone', 30), { x: 0, y: 0 }, tokens, 0);
    assert.deepEqual(hit.map(t => t.id), ['a']);
  });
});

// ============================================================================
describe('Targeting has ONE resolver', () => {
  const aiming = (mode = 'weapon', payload = {}) => playerUiReducer(
    playerUiReducer(initialPlayerUiState(), { type: 'UI_SELECT_OWNED', tokenId: 't1' }),
    { type: 'UI_BEGIN_TARGETING', mode, payload });

  test('the click path now reports COVER, which it never used to', () => {
    const v = tokenTargetValidity(world(), { tokenId: 't3', ui: aiming('spell', { rangeFt: 60 }), peerId: 'p1' });
    assert.ok(v.cover, 'the unified resolver attaches it');
  });
  test('and distance', () => {
    const v = tokenTargetValidity(world(), { tokenId: 't3', ui: aiming('spell', { rangeFt: 60 }), peerId: 'p1' });
    // v26.71: edge to edge, as the attack measures (CONTRACT 11ln): 30 ft centre to centre is 25
    assert.equal(v.distFt, 25);
  });
  test('the click path AGREES with a directly-built context', () => {
    const s = world();
    const viaClick = tokenTargetValidity(s, { tokenId: 't3', ui: aiming('spell', { rangeFt: 15 }), peerId: 'p1' });
    const viaContext = evaluateTarget(s, makeTargetingContext({
      actorId: 'pc', rangeFt: 15, requiresSight: true, requiresLineOfEffect: true, allowSelf: true }), 't3');
    assert.equal(viaClick.valid, viaContext.valid);
    assert.equal(viaClick.reason, viaContext.reason);
    assert.equal(viaClick.detail, viaContext.detail);
  });
  test('map scoping still holds through the migrated path', () => {
    const s = world();
    s.tokens.tOther = { id: 'tOther', entityId: 'orc', mapId: 'other', x: 0, y: 0 };
    const v = tokenTargetValidity(s, { tokenId: 'tOther', ui: aiming(), peerId: 'p1' });
    assert.equal(v.valid, false);
    assert.match(v.reason, /another map/);
  });
  test('with nothing aimed it still refuses early', () => {
    const v = tokenTargetValidity(world(), { tokenId: 't3', ui: initialPlayerUiState(), peerId: 'p1' });
    assert.equal(v.valid, false);
    assert.match(v.reason, /nothing is being aimed/);
  });
  test('one vocabulary: the same refusal wording from either entry point', () => {
    const s = world();
    const a1 = tokenTargetValidity(s, { tokenId: 't3', ui: aiming('spell', { rangeFt: 5 }), peerId: 'p1' }).reason;
    const a2 = evaluateTarget(s, makeTargetingContext({ actorId: 'pc', rangeFt: 5 }), 't3').reason;
    assert.equal(a1, a2);
  });
});

// ============================================================================
describe('The reachable region is bounded without changing a verdict', () => {
  test('cells provably out of reach need no transaction', () => {
    const r = reachableRegion(world(), { tokenId: 't1', stepFt: 5, maxRings: 12 });
    assert.ok(r.calls < r.cells.length, `${r.calls} calls for ${r.cells.length} cells - nothing was skipped`);
    assert.ok(r.cells.some(c => c.byDistance), 'some were ruled out by arithmetic');
  });
  test('and every skipped cell really IS unreachable', () => {
    // the claim is that no path is shorter than the straight line; verify each
    // skipped cell against the real transaction rather than trusting it
    const s = world();
    const r = reachableRegion(s, { tokenId: 't1', stepFt: 5, maxRings: 12 });
    for (const c of r.cells.filter(x => x.byDistance)) {
      const res = prepareMove(s, { tokenId: 't1', toX: c.x, toY: c.y, mode: 'walk', isDM: true, kind: 'walk' });
      const truly = res.ok && Math.abs(res.destination.x - c.x) < 0.5 && Math.abs(res.destination.y - c.y) < 0.5;
      assert.equal(truly, false, `a skipped cell at ${c.x / PX},${c.y / PX} was actually reachable`);
    }
  });
  test('the optimisation changes NO verdict anywhere', () => {
    const s = world();
    const r = reachableRegion(s, { tokenId: 't1', stepFt: 5, maxRings: 8 });
    let checked = 0;
    for (const c of r.cells) {
      const res = prepareMove(s, { tokenId: 't1', toX: c.x, toY: c.y, mode: 'walk', isDM: true, kind: 'walk' });
      const truth = res.ok && Math.abs(res.destination.x - c.x) < 0.5 && Math.abs(res.destination.y - c.y) < 0.5;
      assert.equal(c.reachable, truth, `disagreement at ${c.x / PX},${c.y / PX}`);
      checked++;
    }
    assert.ok(checked > 50, 'the comparison covered a real region');
  });
  test('a call ceiling is reported rather than silently truncating', () => {
    const r = reachableRegion(world(), { tokenId: 't1', stepFt: 5, maxRings: 12, maxCalls: 5 });
    assert.equal(r.truncated, true);
    assert.ok(r.calls <= 5);
  });
  test('an untruncated region says so', () => {
    assert.equal(reachableRegion(world(), { tokenId: 't1', stepFt: 10, maxRings: 3 }).truncated, false);
  });
  test('the region is still complete - every cell is present either way', () => {
    const a1 = reachableRegion(world(), { tokenId: 't1', stepFt: 5, maxRings: 6 });
    const a2 = reachableRegion(world(), { tokenId: 't1', stepFt: 5, maxRings: 6, maxCalls: 10 });
    assert.equal(a1.cells.length, a2.cells.length, 'truncation must not drop cells from the shading');
  });
});
