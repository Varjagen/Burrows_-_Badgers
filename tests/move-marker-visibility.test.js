'use strict';
// ============================================================================
// MOVEMENT RANGE FOR DM-CONTROLLED CREATURES (v9.70)
// ----------------------------------------------------------------------------
// `moveMarker` refused to draw for anything but a PC or Familiar. That rule
// exists to keep monster speeds off the PLAYER map - but `MapCanvas` is shared,
// so it blanked the ring for the DM too, who is the one entitled to see it.
//
// Movement LOCKING already worked for those creatures, so the DM was restricted
// by a budget they could not see.
//
// The rule is about the VIEWER, not the creature.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'e1', name: 'Subject', type: 'PC', conditions: [], level: 5,
  stats: { str: 14, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {}, ...o,
});
const props = (mode, type, movement = null, over = {}) => {
  const ent = E({ type });
  return {
    tokens: { tk: { id: 'tk', entityId: 'e1', mapId: 'm', x: 0, y: 0 } },
    entities: { e1: ent }, map: { id: 'm' }, mode,
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'e1' }] },
    movement: movement || { entityId: 'e1', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
    state: { currentMapId: 'm', maps: { m: { id: 'm' } }, entities: { e1: ent },
      tokens: {}, chat: [], blockZones: {} },
    ...over,
  };
};
const render = (p) => {
  const tree = H.renderTree(get('MapCanvas'), p);
  const all = (cls) => tree.root.findAll(
    n => String(n.props?.className || '').includes(cls), { deep: true });
  return { tree, all,
    markers: () => all('move-range'),
    // the ring is a positioned DIV sized by width, not an SVG circle with `r`
    remainingRadius: () => {
      const c = all('move-range-rem')[0];
      if (!c) return null;
      const w = c.props?.style?.width;
      return typeof w === 'number' ? w / 2 : null;
    },
    done: () => tree.unmount() };
};
const markerCount = (mode, type, movement) => {
  const r = render(props(mode, type, movement));
  const n = r.markers().length;
  r.done();
  return n;
};

// ============================================================================
describe('1 & 2. The viewer decides, not the creature', () => {
  test('a player sees NO range for an active Monster', () => {
    assert.equal(markerCount('player', 'Monster'), 0,
      'monster movement speed is exposed on the player map');
  });
  test('the DM DOES see it', () => {
    assert.ok(markerCount('dm', 'Monster') > 0,
      'the DM is restricted by a budget they cannot see');
  });
  test('3. the same holds for an NPC', () => {
    assert.equal(markerCount('player', 'NPC'), 0);
    assert.ok(markerCount('dm', 'NPC') > 0);
  });
  test('and for a Neutral Beast', () => {
    assert.equal(markerCount('player', 'Neutral Beast'), 0);
    assert.ok(markerCount('dm', 'Neutral Beast') > 0);
  });
  test('4. a PC still shows its range in BOTH modes', () => {
    assert.ok(markerCount('player', 'PC') > 0, 'the player lost their own ring');
    assert.ok(markerCount('dm', 'PC') > 0);
  });
  test('and a Familiar does too', () => {
    assert.ok(markerCount('player', 'Familiar') > 0);
    assert.ok(markerCount('dm', 'Familiar') > 0);
  });
  test('an Object gets NO ring, even for the DM', () => {
    // seven entity types exist; a blanket `mode === 'dm'` pass would ring a
    // crate or a map label, which have no movement to show
    assert.equal(markerCount('dm', 'Object'), 0, 'an Object was given a movement ring');
    assert.equal(markerCount('dm', 'Label'), 0);
  });
  test('the guard is written against the viewer', () => {
    assert.match(SRC, /if \(viewerMode !== 'dm' && ent\.type !== 'PC' && ent\.type !== 'Familiar'\) return null;/,
      'the restriction is still applied globally');
  });
  test('and it is an allow-list, not a mode pass', () => {
    assert.match(SRC, /const MOVES = \['PC', 'Familiar', 'Monster', 'NPC', 'Neutral Beast'\];/);
  });
});

// ============================================================================
describe('5. The ring tracks the budget the LOCK uses', () => {
  const mv = (usedFt) => ({ entityId: 'e1', mode: 'walk', usedFt, dashCount: 0, startX: 0, startY: 0 });
  const radiusAt = (usedFt, type = 'Monster') => {
    const r = render(props('dm', type, mv(usedFt)));
    const rad = r.remainingRadius();
    r.done();
    return rad;
  };

  test('a full budget draws the full radius', () => {
    assert.equal(radiusAt(0), ft(30), 'the ring does not match a 30 ft speed');
  });
  test('it SHRINKS as movement is spent', () => {
    assert.equal(radiusAt(10), ft(20));
    assert.equal(radiusAt(20), ft(10));
  });
  test('and disappears when the budget is gone', () => {
    assert.equal(radiusAt(30), null, 'a ring of zero radius is still drawn');
  });
  test('the radius equals `moveBudget().remainingFt` exactly', () => {
    // ONE calculation: the ring and the drag clamp cannot disagree
    for (const used of [0, 5, 10, 20]) {
      const budget = A.moveBudget(E({ type: 'Monster' }), { entityId: 'e1', mode: 'walk', usedFt: used, dashCount: 0 });
      const drawn = radiusAt(used);
      assert.equal(drawn, ft(budget.remainingFt),
        `at ${used} ft spent the ring shows ${drawn / PX} ft, the lock allows ${budget.remainingFt} ft`);
    }
  });
  test('the marker reads `moveBudget`, not a second calculation', () => {
    const i = SRC.indexOf('const moveMarker = (() => {');
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /moveBudget\(ent, movement\)/,
      'the ring computes its own budget and can drift from the lock');
  });
  test('a Dash extends the ring, as it extends the budget', () => {
    const walk = render(props('dm', 'Monster', { entityId: 'e1', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 }));
    const dash = render(props('dm', 'Monster', { entityId: 'e1', mode: 'walk', usedFt: 0, dashCount: 1, startX: 0, startY: 0 }));
    assert.ok(dash.remainingRadius() > walk.remainingRadius(), 'a Dash did not extend the ring');
    walk.done(); dash.done();
  });
});

// ============================================================================
describe('Turn changes and resets', () => {
  test('a creature that is NOT the mover shows its full speed', () => {
    // the movement transaction belongs to someone else this turn
    const r = render(props('dm', 'Monster',
      { entityId: 'someone-else', mode: 'walk', usedFt: 25, dashCount: 0, startX: 0, startY: 0 }));
    assert.ok(r.markers().length > 0);
    assert.equal(r.remainingRadius(), ft(30),
      'another creature\u2019s spent movement shrank this one\u2019s ring');
    r.done();
  });
  test('a fresh turn draws the full ring again', () => {
    const spent = render(props('dm', 'Monster', { entityId: 'e1', mode: 'walk', usedFt: 20, dashCount: 0, startX: 0, startY: 0 }));
    const fresh = render(props('dm', 'Monster', { entityId: 'e1', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 }));
    assert.ok(fresh.remainingRadius() > spent.remainingRadius());
    spent.done(); fresh.done();
  });
  test('no ring at all outside combat', () => {
    const p = props('dm', 'Monster');
    p.initiative = { active: false, entries: [] };
    const r = render(p);
    isEmpty(r.markers(), 'a movement ring outside combat');
    r.done();
  });
  test('and none when the active creature has no token here', () => {
    const p = props('dm', 'Monster');
    p.tokens = {};
    const r = render(p);
    isEmpty(r.markers());
    r.done();
  });
  test('a creature that has left the map does not throw', () => {
    const p = props('dm', 'Monster');
    p.entities = {};
    assert.doesNotThrow(() => { const r = render(p); r.done(); });
  });
});
