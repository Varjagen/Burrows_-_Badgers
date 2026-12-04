'use strict';
// ============================================================================
// THE MOVEMENT OVERLAY AND DRAG-TO-AIM (v9.37)
// ----------------------------------------------------------------------------
// `movePreview` reported the clamped destination and `reachableRegion` the
// cells, but nothing drew either - a player read "clamped to 30 ft" without
// seeing where that was.
//
// The defining property, same as the area overlay: the ghost sits at the
// preview's ACCEPTED destination, so a clamp is visible rather than the token
// silently stopping short.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], economy: {}, size: 'Medium', ...o,
});
const world = (entity = E(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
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
const BOUNDS = { OFF: 500, W: 3000, H: 3000 };
const preview = (toX, o = {}, s = world()) =>
  get('movePreview')(s, { tokenId: 't1', toX, toY: 0, isDM: true, ...o });

function mount(props, s = world()) {
  const tree = H.renderTree(get('MovementOverlay'), { state: s, tokenId: 't1', bounds: BOUNDS, ...props });
  const json = JSON.stringify(tree.toJSON() ?? '');
  const nodes = (type) => tree.root.findAll(n => n.type === type, { deep: true });
  return { tree, json, nodes, done: () => tree.unmount() };
}

// ============================================================================
describe('The ghost sits where the token will land', () => {
  test('a legal move draws a ghost at the destination', () => {
    const pv = preview(ft(20));
    const m = mount({ preview: pv });
    const ghost = m.nodes('circle').find(c => c.props.className === 'mv-ghost');
    assert.ok(ghost);
    assert.equal(ghost.props.cx, pv.destination.x);
    m.done();
  });
  test('a CLAMPED move draws the ghost short, not at the cursor', () => {
    const pv = preview(ft(100));
    assert.equal(pv.clamped, true, 'the fixture really is clamped');
    const m = mount({ preview: pv });
    const ghost = m.nodes('circle').find(c => c.props.className === 'mv-ghost');
    assert.equal(ghost.props.cx, pv.destination.x);
    assert.notEqual(ghost.props.cx, ft(100), 'not where the player aimed');
    m.done();
  });
  test('and marks where they DID aim, so the clamp is visible', () => {
    const m = mount({ preview: preview(ft(100)) });
    assert.ok(m.nodes('circle').some(c => c.props.cx === ft(100)),
      'the requested point is shown as well');
    m.done();
  });
  test('an unclamped move marks nothing extra', () => {
    const m = mount({ preview: preview(ft(10)) });
    const rings = m.nodes('circle').filter(c => c.props.strokeDasharray === '3 3');
    isEmpty(rings, 'no phantom aim marker');
    m.done();
  });
  test('a REFUSED move draws no ghost at all', () => {
    const held = world(E({ conditions: ['Restrained'] }));
    const pv = get('movePreview')(held, { tokenId: 't1', toX: ft(20), toY: 0, actorPeerId: 'p1' });
    if (!pv.ok) {
      const m = mount({ preview: pv }, held);
      isEmpty(m.nodes('circle').filter(c => c.props.className === 'mv-ghost'),
        'a refusal must not be drawn as a move');
      m.done();
    }
  });
  test('no preview draws no ghost', () => {
    const m = mount({ preview: null });
    isEmpty(m.nodes('circle').filter(c => c.props.className === 'mv-ghost'));
    m.done();
  });
  test('a missing token draws nothing at all', () => {
    const m = mount({ tokenId: 'ghost', preview: preview(ft(20)) });
    assert.equal(m.json, JSON.stringify(''));
    m.done();
  });
});

// ============================================================================
describe('The reachable region is shaded', () => {
  const region = (o = {}) => get('reachableRegion')(world(), { tokenId: 't1', stepFt: 10, maxRings: 3, ...o });

  test('every cell the model reports is drawn', () => {
    const r = region();
    const m = mount({ region: r });
    assert.equal(m.nodes('rect').length, r.cells.length);
    m.done();
  });
  test('reachable and unreachable are distinguished', () => {
    const m = mount({ region: region() });
    const classes = new Set(m.nodes('rect').map(x => x.props.className));
    assert.ok(classes.has('mv-reach'));
    assert.ok(classes.has('mv-unreach'));
    m.done();
  });
  test('a truncated cell is UNKNOWN, not unreachable', () => {
    const r = region({ maxCalls: 2 });
    assert.equal(r.truncated, true, 'the fixture really truncates');
    const m = mount({ region: r });
    assert.ok(m.nodes('rect').some(x => x.props.className === 'mv-unknown'),
      'truncation must not read as a wall');
    m.done();
  });
  test('a Dash shades more ground', () => {
    const walking = mount({ region: region() });
    const dashed = mount({ region: get('reachableRegion')(
      world(E(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 1 } }),
      { tokenId: 't1', stepFt: 10, maxRings: 6 }) });
    const reach = (m) => m.nodes('rect').filter(x => x.props.className === 'mv-reach').length;
    assert.ok(reach(dashed) > reach(walking), `${reach(dashed)} should exceed ${reach(walking)}`);
    walking.done(); dashed.done();
  });
  test('no region shades nothing', () => {
    isEmpty(mount({ preview: preview(ft(20)) }).nodes('rect'));
  });
});

// ============================================================================
describe('Opportunity attacks are shown on the map', () => {
  // these were once wrapped in `if (risk)` and never ran - the transaction
  // reported no provokers at all. Unconditional now, which is what caught it.
  test('a move out of reach really does provoke', () => {
    const pv = preview(ft(25));
    assert.equal(pv.opportunity.risk, true, 'the fixture must actually provoke');
  });
  test('the preview reports token ids as well as names', () => {
    const pv = preview(ft(25));
    assert.deepEqual([...pv.opportunity.from], ['Orc'], 'names for the panel');
    assert.deepEqual([...pv.opportunity.fromTokenIds], ['t2'], 'ids for the map');
  });
  test('a provoking move rings the creature', () => {
    const m = mount({ preview: preview(ft(25)) });
    const tok = world().tokens.t2;
    assert.ok(m.nodes('circle').some(c => c.props.cx === tok.x && c.props.cy === tok.y),
      'the creature that would strike is ringed');
    m.done();
  });
  test('a move that stays in reach provokes nothing', () => {
    // sideways rather than forwards: moving ONTO the orc's square is refused
    // for occupancy, which would give no preview to assert against
    // a REACH-10 creature: a 5 ft step stays inside it. From an adjacent
    // reach-5 creature every legal move leaves reach, so there would be no
    // in-reach case to test at all.
    const s = world();
    s.entities.orc = { ...s.entities.orc, reach: 10 };
    const pv = get('movePreview')(s, { tokenId: 't1', toX: 0, toY: ft(5), isDM: true });
    assert.equal(pv.ok, true, 'the fixture produces a preview');
    assert.equal(pv.opportunity.risk, false, 'still within the orc\u2019s reach');
    isEmpty(pv.opportunity.fromTokenIds);
  });
  test('teleporting rings nobody', () => {
    const pv = preview(ft(25), { mode: 'teleport' });
    assert.equal(pv.opportunity.risk, false);
    isEmpty(pv.opportunity.fromTokenIds);
  });
});

// ============================================================================
describe('The overlay behaves like an overlay', () => {
  test('it never intercepts pointer events', () => {
    const m = mount({ preview: preview(ft(20)) });
    assert.equal(m.nodes('svg')[0].props.style.pointerEvents, 'none');
    m.done();
  });
  test('and is hidden from screen readers', () => {
    assert.equal(mount({ preview: preview(ft(20)) }).nodes('svg')[0].props['aria-hidden'], 'true');
  });
  test('it sits below the area overlay, so a placed area reads on top', () => {
    const m = mount({ preview: preview(ft(20)) });
    assert.ok(m.nodes('svg')[0].props.style.zIndex < 9);
    m.done();
  });
});

// ============================================================================
describe('Drag-to-aim rotates a cone', () => {
  const cone = () => get('makeAreaPlacement')({ casterId: 'pc', shape: 'cone', sizeFt: 15 });

  test('aiming south faces the cone south', () => {
    const aimed = get('areaAimAt')(world(), cone(), { x: 0, y: ft(10) });
    assert.equal(Math.round(aimed.angle * 180 / Math.PI), 90);
  });
  test('aiming west faces it west', () => {
    const aimed = get('areaAimAt')(world(), cone(), { x: ft(-10), y: 0 });
    assert.equal(Math.abs(Math.round(aimed.angle * 180 / Math.PI)), 180);
  });
  test('the origin snaps to the caster, since a cone starts there', () => {
    const aimed = get('areaAimAt')(world(), cone(), { x: ft(40), y: ft(40) });
    assert.equal(aimed.origin.x, 0);
    assert.equal(aimed.origin.y, 0);
  });
  test('a non-rotatable shape is untouched', () => {
    const sphere = get('makeAreaPlacement')({ casterId: 'pc', shape: 'sphere', sizeFt: 20 });
    assert.equal(get('areaAimAt')(world(), sphere, { x: ft(40), y: 0 }).angle, 0);
  });
  test('aiming at the caster itself changes nothing - a zero vector has no direction', () => {
    const before = get('areaRotate')(cone(), 2);
    const after = get('areaAimAt')(world(), before, { x: 0, y: 0 });
    assert.equal(after.angle, before.angle);
  });
  test('a caster not on the map cannot be aimed from', () => {
    const s = world();
    delete s.tokens.t1;
    const before = cone();
    assert.equal(get('areaAimAt')(s, before, { x: ft(10), y: 0 }), before);
  });
  test('aiming really changes who is caught', () => {
    const s = world();
    s.tokens.t2 = { id: 't2', entityId: 'orc', mapId: 'm', x: ft(10), y: 0 };
    const east = get('areaAimAt')(s, get('makeAreaPlacement')({ casterId: 'pc', shape: 'cone', sizeFt: 30 }), { x: ft(10), y: 0 });
    const west = get('areaAimAt')(s, get('makeAreaPlacement')({ casterId: 'pc', shape: 'cone', sizeFt: 30 }), { x: ft(-10), y: 0 });
    const caught = (p) => get('areaPreview')(s, p).affected.some(t => t.tokenId === 't2');
    assert.equal(caught(east), true, 'the orc is east');
    assert.equal(caught(west), false, 'and not west');
  });
});
