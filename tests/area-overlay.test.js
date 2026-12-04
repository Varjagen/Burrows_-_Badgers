'use strict';
// ============================================================================
// THE AREA OVERLAY AND THE RADIAL CALL SITE (v9.36)
// ----------------------------------------------------------------------------
// The panel described the area in text and a click positioned it, but nothing
// DREW it. And the radial's routing was built but its segment handler still
// opened inline panels.
//
// The overlay's defining property: the shape drawn and the tokens ringed come
// from the SAME services the rules use, so what is highlighted is what will be
// hit rather than a second approximation.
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
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], spellbook: [], economy: {}, size: 'Medium', ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: E(), near: E({ id: 'near', name: 'Near', type: 'Monster' }),
    far: E({ id: 'far', name: 'Far', type: 'Monster' }),
  },
  tokens: {
    tc: { id: 'tc', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t1: { id: 't1', entityId: 'near', mapId: 'm', x: ft(10), y: 0 },
    t2: { id: 't2', entityId: 'far', mapId: 'm', x: ft(80), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], lights: {},
  ...over,
});
const BOUNDS = { OFF: 500, W: 3000, H: 3000 };
const place = (o = {}) => get('areaPlacementAt')(
  get('makeAreaPlacement')({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 150, ...o }),
  o.at || { x: 0, y: 0 });

function mount(placement, s = world()) {
  const tree = H.renderTree(get('AreaPreviewOverlay'), { state: s, placement, bounds: BOUNDS });
  const json = JSON.stringify(tree.toJSON() ?? '');
  const nodes = (type) => tree.root.findAll(n => n.type === type, { deep: true });
  return { tree, json, nodes, done: () => tree.unmount() };
}

// ============================================================================
describe('Each shape is drawn as the geometry defines it', () => {
  test('a sphere draws a circle of its radius', () => {
    const m = mount(place({ shape: 'sphere', sizeFt: 20 }));
    const circle = m.nodes('circle').find(c => c.props.r === 20 * PX);
    assert.ok(circle, 'a circle of the right radius');
    m.done();
  });
  // v26.95: every shape but a circle is one polygon from `areaGeometry`, the
  // outline `areaContains` tests (CONTRACT 11mm)
  const pts = (m) => String(m.nodes('polygon')[0]?.props.points || '').split(' ').filter(Boolean).map(p => p.split(',').map(Number));
  test('a cube draws a square of its side, centred', () => {
    const m = mount(place({ shape: 'cube', sizeFt: 20 }));
    const p = pts(m);
    assert.equal(p.length, 4);
    assert.equal(Math.min(...p.map(q => q[0])), -10 * PX, 'centred, not corner-anchored');
    assert.equal(Math.max(...p.map(q => q[0])), 10 * PX);
    m.done();
  });
  test('a line draws a beam of its length, 5 ft wide by default', () => {
    const m = mount(place({ shape: 'line', sizeFt: 30 }));
    const p = pts(m);
    assert.equal(Math.min(...p.map(q => q[0])), 0, 'it starts at the origin');
    assert.equal(Math.max(...p.map(q => q[0])), 30 * PX);
    assert.equal(Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])), 5 * PX);
    m.done();
  });
  test('a cone draws a triangle as wide at its end as it is long, not a circle', () => {
    const m = mount(place({ shape: 'cone', sizeFt: 15 }));
    const p = pts(m);
    assert.equal(p.length, 3, 'a triangle');
    assert.equal(Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])), 15 * PX, 'width = length');
    isEmpty(m.nodes('circle').filter(c => c.props.r === 15 * PX));
    m.done();
  });
  test('an emanation is distinguished from a sphere', () => {
    const sphere = mount(place({ shape: 'sphere', sizeFt: 20 }));
    const eman = mount(place({ shape: 'emanation', sizeFt: 20 }));
    const dashOf = (m) => m.nodes('circle').find(c => c.props.r === 20 * PX)?.props.strokeDasharray;
    assert.notEqual(dashOf(sphere), dashOf(eman), 'they must not look identical');
    sphere.done(); eman.done();
  });
  test('a rotated shape carries its rotation', () => {
    const flat = mount(place({ shape: 'cone', sizeFt: 15 }));
    const turned = mount(get('areaRotate')(place({ shape: 'cone', sizeFt: 15 }), 3));
    const a = flat.nodes('polygon')[0].props.points, b = turned.nodes('polygon')[0].props.points;
    assert.notEqual(a, b, 'a real angle moves the outline');
    flat.done(); turned.done();
  });
  test('an unplaced area draws nothing', () => {
    const m = mount(get('makeAreaPlacement')({ casterId: 'pc', shape: 'sphere', sizeFt: 20 }));
    assert.equal(m.json, JSON.stringify(''), 'nothing to draw yet');
    m.done();
  });
  test('a missing placement draws nothing', () => {
    const m = mount(null);
    assert.equal(m.json, JSON.stringify(''));
    m.done();
  });
});

// ============================================================================
describe('The highlight matches what the rules will hit', () => {
  test('tokens inside the area are ringed', () => {
    const p = place({ sizeFt: 30 });
    const m = mount(p);
    const affected = get('areaPreview')(world(), p).affected;
    assert.ok(affected.length > 0, 'something is caught');
    for (const t of affected) {
      const tok = world().tokens[t.tokenId];
      assert.ok(m.nodes('circle').some(c => c.props.cx === tok.x && c.props.cy === tok.y),
        `${t.name} is caught but not ringed`);
    }
    m.done();
  });
  test('tokens outside it are NOT', () => {
    const p = place({ sizeFt: 20 });
    const m = mount(p);
    const outside = world().tokens.t2;   // 80 ft away
    assert.equal(m.nodes('circle').some(c => c.props.cx === outside.x), false);
    m.done();
  });
  test('the ringed set is read from the SERVICE, not re-tested', () => {
    // enlarging the area must enlarge the highlight, because both come from
    // the same call
    const small = mount(place({ sizeFt: 15 }));
    const big = mount(place({ sizeFt: 100 }));
    const rings = (m) => m.nodes('circle').filter(c => c.props.fill === 'none').length;
    assert.ok(rings(big) > rings(small), `${rings(big)} should exceed ${rings(small)}`);
    small.done(); big.done();
  });
  test('an illegal placement is drawn in warning colours, not hidden', () => {
    const p = place({ rangeFt: 5, at: { x: ft(400), y: 0 } });
    const m = mount(p);
    assert.notEqual(m.json, JSON.stringify(''), 'still drawn, so the player sees where they aimed');
    assert.match(m.json, /var\(--critical\)/, 'in a refusal colour');
    m.done();
  });
  test('a legal placement is drawn in the normal colour', () => {
    const j = mount(place()).json;
    assert.match(j, /var\(--accent\)/);
    assert.equal(/--critical/.test(j), false);
  });
  test('the origin is marked', () => {
    const m = mount(place({ at: { x: ft(30), y: 0 } }));
    assert.ok(m.nodes('circle').some(c => c.props.r === 4 && c.props.cx === ft(30)));
    m.done();
  });
  test('the overlay never intercepts pointer events', () => {
    const m = mount(place());
    const svg = m.nodes('svg')[0];
    assert.equal(svg.props.style.pointerEvents, 'none', 'it must not eat the map click');
    m.done();
  });
  test('and is hidden from screen readers, since the panel says it in words', () => {
    assert.equal(mount(place()).nodes('svg')[0].props['aria-hidden'], 'true');
  });
});

// ============================================================================
describe('The radial opens flows', () => {
  const S = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
  const caster = () => E({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
    weapons: [{ id: 'w1', name: 'Sword', kind: 'melee', reach: 5, category: 'martial' }],
    spellbook: [S('Magic Missile')], spellSlotsUsed: {},
    weaponProfs: { simple: true, martial: true, specific: [] }, handsTotal: 2,
    economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null } });

  test('a category with a flow resolves to one', () => {
    const s = world({ entities: { ...world().entities, pc: caster() } });
    assert.ok(get('workflowForRadialCategory')(s, 'attack', { entityId: 'pc' }));
  });
  test('a category without one resolves to null, keeping its inline panel', () => {
    const s = world({ entities: { ...world().entities, pc: caster() } });
    for (const key of ['hp', 'conditions']) {
      assert.equal(get('workflowForRadialCategory')(s, key, { entityId: 'pc' }), null,
        `${key} should stay inline`);
    }
  });
  test('the radial and the drawer produce the SAME flow for the same action', () => {
    const s = world({ entities: { ...world().entities, pc: caster() } });
    const viaRadial = get('workflowForRadialCategory')(s, 'attack', { entityId: 'pc' });
    const opt = get('selectActionDrawer')(s, { entityId: 'pc' })
      .sections.flatMap(x => x.options).find(o => o.label === 'Attack');
    const viaDrawer = get('workflowForOption')(s, opt, { entityId: 'pc' });
    assert.equal(viaRadial.flow, viaDrawer.flow);
  });
  test('every category is either a flow or deliberately inline', () => {
    const s = world({ entities: { ...world().entities, pc: caster() } });
    const inline = new Set(['hp', 'conditions', 'endTurn']);
    for (const key of get('RADIAL_CATEGORY_KEYS')) {
      const wf = get('workflowForRadialCategory')(s, key, { entityId: 'pc' });
      assert.ok(wf || inline.has(key), `"${key}" neither opens a flow nor is a known inline panel`);
    }
  });
});
