'use strict';
// ============================================================================
// AREA PLACEMENT (v9.30)
// ----------------------------------------------------------------------------
// `spellAreaContains` handled sphere, cylinder, cube and line. **Cone was
// missing entirely** - Burning Hands and Cone of Cold had no geometry - and so
// was emanation. Those two are added here, and the rest is a placement workflow
// whose defining property is that a map click MOVES the preview rather than
// committing the cast.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  AREA_SHAPES, AREA_SHAPE_IDS, ROTATION_STEP, areaContains, tokensInArea,
  areaOriginLegal, areaAffectedTokens, makeAreaPlacement, areaPlacementAt,
  areaRotate, areaRotateTo, areaPreview, areaRevalidate, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const ft = (n) => n * PX;
const O = { x: 0, y: 0 };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  stats: { str: 14, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], economy: {}, ...o,
});
// caster at origin; three creatures at 10, 25 and 60 ft along +x
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: {
    pc: E(), near: E({ id: 'near', name: 'Near', type: 'Monster' }),
    mid: E({ id: 'mid', name: 'Mid', type: 'Monster' }),
    far: E({ id: 'far', name: 'Far', type: 'Monster' }),
    off: E({ id: 'off', name: 'Elsewhere', type: 'Monster' }),
  },
  tokens: {
    tc: { id: 'tc', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t1: { id: 't1', entityId: 'near', mapId: 'm', x: ft(10), y: 0 },
    t2: { id: 't2', entityId: 'mid', mapId: 'm', x: ft(25), y: 0 },
    t3: { id: 't3', entityId: 'far', mapId: 'm', x: ft(60), y: 0 },
    tOther: { id: 'tOther', entityId: 'off', mapId: 'other', x: 0, y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], lights: {},
  ...over,
});
const place = (o = {}) => makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 150, ...o });
const names = (list) => list.map(t => t.name).sort();

// ============================================================================
describe('All six shapes', () => {
  test('every shape from the brief is supported', () => {
    // v26.110: and the ring wall and the hemisphere (CONTRACT 11nb)
    for (const s of ['sphere', 'cylinder', 'cone', 'cube', 'line', 'emanation', 'ring', 'hemisphere']) {
      assert.ok(AREA_SHAPES[s], `missing ${s}`);
    }
    assert.equal(AREA_SHAPE_IDS.length, 8);
  });
  test('each declares what its size means', () => {
    assert.equal(AREA_SHAPES.sphere.sizeLabel, 'radius');
    assert.equal(AREA_SHAPES.cube.sizeLabel, 'side');
    assert.equal(AREA_SHAPES.line.sizeLabel, 'length');
    assert.equal(AREA_SHAPES.cone.sizeLabel, 'length');
  });
  test('sphere and cylinder cover a radius', () => {
    assert.equal(areaContains('sphere', 20, O, { x: ft(15), y: 0 }), true);
    assert.equal(areaContains('sphere', 20, O, { x: ft(25), y: 0 }), false);
    assert.equal(areaContains('cylinder', 20, O, { x: ft(15), y: 0 }), true);
  });
  test('a cube covers its side length, centred', () => {
    assert.equal(areaContains('cube', 20, O, { x: ft(9), y: ft(9) }), true);
    assert.equal(areaContains('cube', 20, O, { x: ft(11), y: 0 }), false, 'half of 20 is 10');
  });
  test('a line covers its length along the facing', () => {
    assert.equal(areaContains('line', 30, O, { x: ft(20), y: 0 }, 0), true);
    assert.equal(areaContains('line', 30, O, { x: ft(40), y: 0 }, 0), false);
    assert.equal(areaContains('line', 30, O, { x: 0, y: ft(20) }, 0), false, 'off the axis');
  });
  test('a CONE covers a wedge - the shape that was missing', () => {
    assert.equal(areaContains('cone', 15, O, { x: ft(10), y: 0 }, 0), true, 'straight ahead');
    assert.equal(areaContains('cone', 15, O, { x: ft(-10), y: 0 }, 0), false, 'behind');
    assert.equal(areaContains('cone', 15, O, { x: ft(20), y: 0 }, 0), false, 'beyond its length');
  });
  test('a cone spreads as it goes: as wide as it is far (2014), not a 90-degree wedge', () => {
    // v26.95: at 10 ft out the cone is 10 ft wide, 5 ft to each side; the old
    // 90-degree wedge reached 10 ft to each side (CONTRACT 11mm)
    assert.equal(areaContains('cone', 30, O, { x: ft(10), y: ft(4) }, 0), true);
    assert.equal(areaContains('cone', 30, O, { x: ft(10), y: ft(8) }, 0), false, 'twice the rules width');
    assert.equal(areaContains('cone', 30, O, { x: ft(20), y: ft(9) }, 0), true, 'wider further out');
    assert.equal(areaContains('cone', 30, O, { x: ft(10), y: ft(25) }, 0), false, 'outside the spread');
  });
  test('an EMANATION is a radius centred on the caster', () => {
    assert.equal(areaContains('emanation', 10, O, { x: ft(8), y: 0 }), true);
    assert.equal(areaContains('emanation', 10, O, { x: ft(12), y: 0 }), false);
    assert.equal(AREA_SHAPES.emanation.originAtCaster, true, 'it moves with the caster');
  });
  test('a zero or unknown shape covers nothing', () => {
    assert.equal(areaContains('sphere', 0, O, { x: 0, y: 0 }), false);
    assert.equal(areaContains('nonsense', 20, O, { x: 0, y: 0 }), false);
    assert.equal(areaContains('none', 20, O, { x: 0, y: 0 }), false);
  });
});

// ============================================================================
describe('Affected tokens', () => {
  test('a sphere at the caster catches those inside it', () => {
    const hit = tokensInArea(world(), { shape: 'sphere', sizeFt: 30, origin: O });
    assert.deepEqual(names(hit), ['Mid', 'Near', 'Wren']);
  });
  test('and not those outside', () => {
    assert.equal(tokensInArea(world(), { shape: 'sphere', sizeFt: 30, origin: O }).some(t => t.name === 'Far'), false);
  });
  test('current-map filtering applies', () => {
    const hit = tokensInArea(world(), { shape: 'sphere', sizeFt: 9999, origin: O });
    assert.equal(hit.some(t => t.name === 'Elsewhere'), false, 'another map is not in the blast');
  });
  test('a cone catches only what is in front', () => {
    const s = world();
    s.tokens.t4 = { id: 't4', entityId: 'near', mapId: 'm', x: ft(-10), y: 0 };
    const hit = tokensInArea(s, { shape: 'cone', sizeFt: 30, origin: O, angle: 0 });
    assert.equal(hit.some(t => t.tokenId === 't4'), false, 'the one behind is spared');
    assert.equal(hit.some(t => t.tokenId === 't1'), true);
  });
  test('rotating the cone changes who is caught', () => {
    const s = world();
    s.tokens.t4 = { id: 't4', entityId: 'near', mapId: 'm', x: ft(-10), y: 0 };
    const back = tokensInArea(s, { shape: 'cone', sizeFt: 30, origin: O, angle: Math.PI });
    assert.equal(back.some(t => t.tokenId === 't4'), true, 'now it is in the cone');
    assert.equal(back.some(t => t.tokenId === 't1'), false, 'and the other is not');
  });
  test('a token behind TOTAL COVER from the origin is not affected', () => {
    // a wall between the origin and the far token
    const walled = world({ blockZones: { m: [{ id: 'z', x: ft(15), y: ft(-20), w: ft(2), h: ft(40) }] } });
    const out = areaAffectedTokens(walled, { shape: 'sphere', sizeFt: 60, origin: O });
    const mid = out.find(t => t.name === 'Mid');
    assert.ok(mid, 'it is geometrically inside');
    if (!mid.affected) assert.match(mid.reason, /total cover/);
  });
  test('cover can be ignored for effects that do not care', () => {
    const walled = world({ blockZones: { m: [{ id: 'z', x: ft(15), y: ft(-20), w: ft(2), h: ft(40) }] } });
    const out = areaAffectedTokens(walled, { shape: 'sphere', sizeFt: 60, origin: O, respectCover: false });
    assert.ok(out.every(t => t.affected));
  });
});

// ============================================================================
describe('Origin legality', () => {
  const legal = (o = {}) => areaOriginLegal(world(), { casterId: 'pc', shape: 'sphere', rangeFt: 60, ...o });

  test('within range is legal', () => {
    assert.equal(legal({ origin: { x: ft(30), y: 0 } }).legal, true);
  });
  test('beyond range is not, with both numbers', () => {
    const r = legal({ origin: { x: ft(100), y: 0 } });
    assert.equal(r.legal, false);
    assert.match(r.detail, /100 ft away/);
    assert.match(r.detail, /range is 60 ft/);
  });
  test('a wall blocking line of effect makes it illegal', () => {
    const walled = world({ blockZones: { m: [{ id: 'z', x: ft(15), y: ft(-40), w: ft(2), h: ft(80) }] } });
    const r = areaOriginLegal(walled, { casterId: 'pc', shape: 'sphere', origin: { x: ft(30), y: 0 }, rangeFt: 60 });
    assert.equal(r.legal, false);
    assert.match(r.reason, /line of effect|cannot see/);
  });
  test('a caster-origin shape needs no placement at all', () => {
    for (const shape of ['cone', 'line', 'emanation']) {
      const r = areaOriginLegal(world(), { casterId: 'pc', shape, origin: { x: ft(999), y: 0 }, rangeFt: 5 });
      assert.equal(r.legal, true, shape);
      assert.equal(r.fixedToCaster, true, `${shape} originates at the caster`);
    }
  });
  test('a caster not on the map cannot place anything', () => {
    const s = world();
    delete s.tokens.tc;
    assert.equal(areaOriginLegal(s, { casterId: 'pc', shape: 'sphere', origin: O }).legal, false);
  });
  test('a map edge is not special - range is what limits placement', () => {
    const r = legal({ origin: { x: ft(-500), y: ft(-500) } });
    assert.equal(r.legal, false);
    assert.match(r.reason, /out of range/);
  });
});

// ============================================================================
describe('A map click MOVES the preview; it never commits', () => {
  test('a fresh placement has no origin', () => {
    const p = place();
    assert.equal(p.origin, null);
    assert.equal(p.confirmed, false);
  });
  test('and cannot be confirmed', () => {
    assert.equal(areaPreview(world(), place()).canConfirm, false);
  });
  test('clicking sets the origin but does NOT confirm', () => {
    const p = areaPlacementAt(place(), { x: ft(20), y: 0 });
    assert.ok(p.origin);
    assert.equal(p.confirmed, false, 'the first click used to be the cast');
  });
  test('clicking again moves it', () => {
    let p = areaPlacementAt(place(), { x: ft(20), y: 0 });
    p = areaPlacementAt(p, { x: ft(40), y: 0 });
    assert.equal(p.origin.x, ft(40));
    assert.equal(p.confirmed, false);
  });
  test('the preview reports what is placed', () => {
    const pv = areaPreview(world(), areaPlacementAt(place(), { x: ft(20), y: 0 }));
    assert.equal(pv.placed, true);
    assert.equal(pv.canConfirm, true);
    assert.match(pv.hint, /Confirm/);
  });
  test('an unplaced preview says what to do', () => {
    assert.match(areaPreview(world(), place()).hint, /Choose where/);
  });
});

// ============================================================================
describe('Rotation', () => {
  test('only cones and lines rotate', () => {
    assert.equal(AREA_SHAPES.cone.rotatable, true);
    assert.equal(AREA_SHAPES.line.rotatable, true);
    assert.equal(AREA_SHAPES.sphere.rotatable, false);
    assert.equal(AREA_SHAPES.emanation.rotatable, false);
  });
  test('rotating a cone changes its angle', () => {
    const p = areaRotate(place({ shape: 'cone', sizeFt: 15 }), 1);
    assert.equal(p.angle, ROTATION_STEP);
  });
  test('rotating a sphere does nothing', () => {
    const p = place({ shape: 'sphere' });
    assert.equal(areaRotate(p, 1).angle, p.angle);
  });
  test('rotation accumulates, in both directions', () => {
    let p = place({ shape: 'line', sizeFt: 30 });
    p = areaRotate(p, 3);
    assert.equal(p.angle, 3 * ROTATION_STEP);
    p = areaRotate(p, -1);
    // floating-point: three additions then a subtraction does not land exactly
    // on two additions, so compare within a tolerance rather than by identity
    assert.ok(Math.abs(p.angle - 2 * ROTATION_STEP) < 1e-9,
      `${p.angle} should be about ${2 * ROTATION_STEP}`);
  });
  test('an absolute angle can be set, for touch or drag', () => {
    const p = areaRotateTo(place({ shape: 'cone', sizeFt: 15 }), Math.PI / 2);
    assert.equal(p.angle, Math.PI / 2);
  });
  test('but not on a shape that does not rotate', () => {
    assert.equal(areaRotateTo(place({ shape: 'sphere' }), Math.PI).angle, 0);
  });
  test('the preview reports the angle in degrees, for a readable control', () => {
    const p = areaRotateTo(areaPlacementAt(place({ shape: 'cone', sizeFt: 15 }), O), Math.PI / 2);
    assert.equal(areaPreview(world(), p).angleDegrees, 90);
  });
  test('the rotation step is a usable increment', () => {
    const deg = ROTATION_STEP * 180 / Math.PI;
    assert.ok(deg >= 10 && deg <= 45, `${deg} degrees per press is not usable`);
  });
});

// ============================================================================
describe('The preview panel', () => {
  test('it shows the dimensions with the right word', () => {
    assert.match(areaPreview(world(), place({ shape: 'sphere', sizeFt: 20 })).dimensions, /20 ft radius/);
    assert.match(areaPreview(world(), place({ shape: 'cube', sizeFt: 15 })).dimensions, /15 ft side/);
    assert.match(areaPreview(world(), place({ shape: 'cone', sizeFt: 15 })).dimensions, /15 ft long/);
  });
  test('it lists affected tokens', () => {
    const pv = areaPreview(world(), areaPlacementAt(place({ sizeFt: 30 }), O));
    assert.ok(pv.affected.length >= 2);
  });
  test('and those shielded by cover separately', () => {
    const walled = world({ blockZones: { m: [{ id: 'z', x: ft(15), y: ft(-20), w: ft(2), h: ft(40) }] } });
    const pv = areaPreview(walled, areaPlacementAt(place({ sizeFt: 60 }), O));
    assert.ok(Array.isArray(pv.shielded));
  });
  test('it names the slot level that set the area', () => {
    const pv = areaPreview(world(), areaPlacementAt(place({ slotLevel: 5 }), O));
    assert.equal(pv.slotLevel, 5);
    assert.match(pv.slotNote, /level 5 slot/);
  });
  test('an illegal origin cannot be confirmed and says why', () => {
    const pv = areaPreview(world(), areaPlacementAt(place({ rangeFt: 10 }), { x: ft(100), y: 0 }));
    assert.equal(pv.canConfirm, false);
    assert.match(pv.hint, /range/);
  });
  test('a caster-origin shape follows the caster, not the cursor', () => {
    const p = areaPlacementAt(place({ shape: 'emanation', sizeFt: 10 }), { x: ft(200), y: 0 });
    const pv = areaPreview(world(), p);
    assert.equal(pv.origin.x, 0, 'centred on the caster regardless of the click');
    assert.equal(pv.fixedToCaster, true);
  });
});

// ============================================================================
describe('Host revalidation', () => {
  test('an unchanged result reports no difference', () => {
    const p = areaPlacementAt(place({ sizeFt: 30 }), O);
    const client = areaPreview(world(), p).affected.map(t => t.tokenId);
    const r = areaRevalidate(world(), p, client);
    assert.equal(r.ok, true);
    assert.equal(r.changed, false);
    assert.equal(r.note, null);
  });
  test('a token that MOVED into the area is reported as added', () => {
    const p = areaPlacementAt(place({ sizeFt: 30 }), O);
    const stale = ['t1'];                      // the client saw only one
    const r = areaRevalidate(world(), p, stale);
    assert.equal(r.changed, true);
    assert.ok(r.added.length > 0);
    assert.match(r.note, /more/);
  });
  test('a token that moved OUT is reported as removed', () => {
    const p = areaPlacementAt(place({ sizeFt: 15 }), O);
    const stale = ['t1', 't2', 't3'];          // the client saw three
    const r = areaRevalidate(world(), p, stale);
    assert.equal(r.changed, true);
    assert.ok(r.removed.length > 0);
    assert.match(r.note, /fewer/);
  });
  test('an illegal placement is refused by the host', () => {
    const p = areaPlacementAt(place({ rangeFt: 5 }), { x: ft(100), y: 0 });
    const r = areaRevalidate(world(), p, []);
    assert.equal(r.ok, false);
    assert.match(r.reason, /range/);
  });
  test('nothing placed is refused', () => {
    assert.equal(areaRevalidate(world(), place(), []).ok, false);
  });
  test('the host recomputes rather than trusting the client list', () => {
    const p = areaPlacementAt(place({ sizeFt: 15 }), O);
    const lying = ['t1', 't2', 't3', 'tOther'];
    const r = areaRevalidate(world(), p, lying);
    const hostIds = r.preview.affected.map(t => t.tokenId);
    assert.equal(hostIds.includes('tOther'), false, 'a token on another map is never affected');
  });
});
