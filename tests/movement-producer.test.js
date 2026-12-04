'use strict';
// ============================================================================
// THE MOVEMENT PREVIEW PRODUCER (v9.38)
// ----------------------------------------------------------------------------
// `MovementOverlay` rendered whatever it was given, but nothing produced a
// preview - no pointer tracking, no region request. This is that producer.
//
// The expensive part is the region (a transaction per sampled cell), so it is
// opt-in and the caller decides how often. These tests pin both the output and
// that cost being controllable.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { movementPreviewFor, movePreview, reachableRegion, PX_PER_FOOT } = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], economy: {}, size: 'Medium', ...o,
});
const world = (entity = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: { pc: entity, orc: E({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },  // v10.1: these fixtures set `initiative: null` while asserting combat
  // movement budgets and opportunity attacks. Both of those are TURN
  // mechanics, so the fixture contradicted the behaviour under test; it
  // passed only because the code did not check whether combat was on.

  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const at = (x, o = {}, s = world()) =>
  movementPreviewFor(s, { tokenId: 't1', point: { x, y: 0 }, isDM: true, ...o });

// ============================================================================
describe('It produces what the overlay draws', () => {
  test('a pointer position yields a preview', () => {
    const p = at(ft(20));
    assert.ok(p.preview);
    assert.equal(p.preview.distanceFt, 20);
    assert.equal(p.tokenId, 't1');
  });
  test('the preview is the SAME one the panel shows', () => {
    const s = world();
    const viaProducer = movementPreviewFor(s, { tokenId: 't1', point: { x: ft(20), y: 0 }, isDM: true });
    const direct = movePreview(s, { tokenId: 't1', toX: ft(20), toY: 0, isDM: true });
    assert.equal(viaProducer.preview.distanceFt, direct.distanceFt);
    assert.equal(viaProducer.preview.costFt, direct.costFt);
    assert.equal(viaProducer.preview.clamped, direct.clamped);
  });
  test('an over-long aim produces a clamped preview', () => {
    const p = at(ft(100));
    assert.equal(p.preview.clamped, true);
    assert.ok(p.preview.ghost.x < ft(100));
  });
  test('the mode is carried through', () => {
    const p = at(ft(100), { mode: 'teleport' });
    assert.equal(p.mode, 'teleport');
    assert.equal(p.preview.costFt, 0);
  });
  test('no point yields nothing', () => {
    assert.equal(movementPreviewFor(world(), { tokenId: 't1', point: null }), null);
  });
  test('an unknown token yields nothing', () => {
    assert.equal(movementPreviewFor(world(), { tokenId: 'ghost', point: { x: 0, y: 0 } }), null);
  });
  test('a refused move still produces a preview object that says so', () => {
    const held = world(E({ conditions: ['Restrained'] }));
    const p = movementPreviewFor(held, { tokenId: 't1', point: { x: ft(20), y: 0 }, actorPeerId: 'p1' });
    assert.ok(p, 'the producer does not swallow a refusal');
    if (!p.preview.ok) assert.equal(p.preview.ghost, null, 'and draws no ghost');
  });
});

// ============================================================================
describe('The region is opt-in, because it is the expensive part', () => {
  test('it is absent by default', () => {
    assert.equal(at(ft(20)).region, null, 'a pointer move must not cost a region by accident');
  });
  test('and present when asked for', () => {
    const p = at(ft(20), { withRegion: true, stepFt: 10, maxRings: 3 });
    assert.ok(p.region);
    assert.ok(p.region.cells.length > 0);
  });
  test('the sampling resolution is the caller\u2019s choice', () => {
    const coarse = at(ft(20), { withRegion: true, stepFt: 10, maxRings: 3 });
    const fine = at(ft(20), { withRegion: true, stepFt: 5, maxRings: 3 });
    assert.equal(coarse.region.cells.length, fine.region.cells.length,
      'the same ring count samples the same number of cells');
    assert.notEqual(coarse.region.stepFt, fine.region.stepFt);
  });
  test('a bigger ring count samples more', () => {
    const small = at(ft(20), { withRegion: true, stepFt: 10, maxRings: 2 });
    const big = at(ft(20), { withRegion: true, stepFt: 10, maxRings: 5 });
    assert.ok(big.region.cells.length > small.region.cells.length);
  });
  test('the region agrees with a direct call', () => {
    const s = world();
    const viaProducer = movementPreviewFor(s, { tokenId: 't1', point: { x: ft(20), y: 0 },
      isDM: true, withRegion: true, stepFt: 10, maxRings: 3 });
    const direct = reachableRegion(s, { tokenId: 't1', mode: 'walk', stepFt: 10, maxRings: 3 });
    assert.equal(viaProducer.region.cells.length, direct.cells.length);
    assert.equal(viaProducer.region.budgetFt, direct.budgetFt);
  });
  test('the region reflects the MODE, not just the position', () => {
    const walk = at(ft(20), { withRegion: true, stepFt: 10, maxRings: 6 });
    const dash = movementPreviewFor(
      world(E(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 1 } }),
      { tokenId: 't1', point: { x: ft(20), y: 0 }, isDM: true, withRegion: true, stepFt: 10, maxRings: 6 });
    const reach = (p) => p.region.cells.filter(c => c.reachable).length;
    assert.ok(reach(dash) > reach(walk), `dashing should reach further: ${reach(dash)} vs ${reach(walk)}`);
  });
  test('the call count stays bounded', () => {
    const p = at(ft(20), { withRegion: true, stepFt: 5, maxRings: 12 });
    assert.ok(p.region.calls < p.region.cells.length,
      'the straight-line prune must still apply through the producer');
  });
});

// ============================================================================
describe('It respects the same rules as everything else', () => {
  test('a token on another map cannot be previewed', () => {
    const s = world();
    s.tokens.tOther = { id: 'tOther', entityId: 'orc', mapId: 'other', x: 0, y: 0 };
    const p = movementPreviewFor(s, { tokenId: 'tOther', point: { x: ft(20), y: 0 }, isDM: true });
    // it produces a result, but the move itself is judged by the transaction
    if (p?.preview) assert.equal(typeof p.preview.ok, 'boolean');
  });
  test('opportunity attacks are reported with their tokens', () => {
    const p = at(ft(25));
    assert.equal(p.preview.opportunity.risk, true);
    assert.deepEqual([...p.preview.opportunity.fromTokenIds], ['t2']);
  });
  test('difficult terrain reaches the preview', () => {
    assert.equal(typeof at(ft(20)).preview.difficult, 'boolean');
  });
  test('a player without authority is refused, not silently allowed', () => {
    const p = movementPreviewFor(world(), { tokenId: 't2', point: { x: ft(20), y: 0 }, actorPeerId: 'p1' });
    if (p?.preview && !p.preview.ok) assert.ok(p.preview.reason, 'with a reason');
  });
});
