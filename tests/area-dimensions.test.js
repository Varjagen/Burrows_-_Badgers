'use strict';
// ============================================================================
// AREA SHAPES ARE FREELY SIZED, AND MATCH THE 2014 RULES (v26.95)
// ----------------------------------------------------------------------------
// A spell's area was one number. A line's width was 5 ft in four places (the
// hit test, the placement preview, the cast template and the lingering zone),
// and nothing let the caster or the GM change any dimension. Every shape now
// has named dimensions (radius, height, side, length, width), the spell's
// printed values are the defaults, and the caster's placement step, the GM's
// aiming banner and the GM's resolver can change them. The same dimensions
// reach the host, the targets, the template and the zone.
//
// While there, the shapes were checked against the 2014 PHB: the cone was a
// 90-degree wedge (twice as wide), a lingering cone was a circle, a cone, line
// or Self cube caught its own caster, and six library spells had the wrong
// area. (CONTRACT 11mm)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');
const { loadRender } = require('./load-app-render.js');

const A = loadApp();
const H = loadRender();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const { areaContains, areaGeometry, areaDimsOf, sanitizeAreaDims, tokensInArea, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const O = { x: 0, y: 0 };
const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
const S = (n, o = {}) => ({ ...A.spellFromLibrary(LIB(n)), id: n, prepared: true, ...o });
const J = (x) => JSON.parse(JSON.stringify(x));

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', faction: 'party', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, size: 'Medium', economy: A.baseEconomy(),
  spellbook: ['Lightning Bolt', 'Web', 'Burning Hands', 'Fireball', 'Fog Cloud'].map(n => S(n)), ...o,
});
const MON = (id, o = {}) => ({ id, name: id, type: 'Monster', faction: 'goblins', conditions: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: 30, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: A.baseEconomy(), level: 2, ...o });
const world = (toks = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  const entities = { pc: E() };
  const tokens = { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } };
  for (const [id, pos] of Object.entries(toks)) {
    entities[id] = MON(id, pos.elev != null ? { elevation: pos.elev } : {});
    tokens[`t_${id}`] = { id: `t_${id}`, entityId: id, mapId: 'm', x: pos.x, y: pos.y };
  }
  return { ...st, currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
    entities, tokens, claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', roll: 15 }] } };
};
const caught = (s, o) => tokensInArea(s, o).map(t => t.entityId).sort().join(',');
const playerCast = (s, name, placement, castLevel) => {
  const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
    options: { kind: 'area', spellId: name, castLevel: castLevel || LIB(name).level, mode: 'normal',
      placement, clientAffected: [] } }), { isDM: true });
  return { r, out: r.apply.reduce((a, x) => A.reducer(a, x), s) };
};
const placed = (name, dims, at = O, angle = 0) => A.areaRotateTo(A.areaPlacementAt(A.makeAreaPlacement({
  casterId: 'pc', area: LIB(name).area, dims, rangeFt: 1000, sourceName: name }), at), angle);

// ============================================================================
describe('Every shape has named dimensions, with the printed values as defaults', () => {
  test('one record per shape', () => {
    assert.deepEqual(J(areaDimsOf({ shape: 'sphere', size: 20 })), { radius: 20 });
    assert.deepEqual(J(areaDimsOf({ shape: 'cylinder', size: 10, height: 40 })), { radius: 10, height: 40 });
    assert.deepEqual(J(areaDimsOf({ shape: 'cylinder', size: 10 })), { radius: 10, height: null }, 'no ceiling');
    assert.deepEqual(J(areaDimsOf({ shape: 'cube', size: 15 })), { side: 15 });
    assert.deepEqual(J(areaDimsOf({ shape: 'cone', size: 15 })), { length: 15 });
    assert.deepEqual(J(areaDimsOf({ shape: 'line', size: 100 })), { length: 100, width: 5 }, '5 ft unless printed');
    assert.deepEqual(J(areaDimsOf({ shape: 'line', size: 60, width: 1 })), { length: 60, width: 1 });
  });
  test('an edit is clamped to whole feet from 1 to 1000, and a bad value keeps the default', () => {
    const base = { length: 100, width: 5 };
    assert.deepEqual(J(sanitizeAreaDims('line', { length: 20, width: 15 }, base)), { length: 20, width: 15 });
    assert.deepEqual(J(sanitizeAreaDims('line', { length: 99999, width: 12.4 }, base)), { length: 1000, width: 12 });
    assert.deepEqual(J(sanitizeAreaDims('line', { length: 0, width: 'x' }, base)), base);
    assert.deepEqual(J(sanitizeAreaDims('line', { length: 20, radius: 50, side: 9 }, base)), { length: 20, width: 5 }, 'only this shape');
    assert.deepEqual(J(sanitizeAreaDims('cylinder', { radius: 10, height: '' }, { radius: 5, height: 40 })), { radius: 10, height: null });
  });
  test('the label names each dimension', () => {
    assert.equal(A.areaDimsLabel('line', { length: 20, width: 10 }), '20 ft long, 10 ft wide');
    assert.equal(A.areaDimsLabel('cylinder', { radius: 10, height: 40 }), '10 ft radius, 40 ft high');
  });
});

describe('A line is as wide as it is set, not always 5 ft (the report)', () => {
  test('a 20 ft line 15 ft wide catches a creature 6 ft off its axis; at 5 ft wide it does not', () => {
    const p = { x: ft(10), y: ft(6) };
    assert.equal(areaContains('line', { length: 20, width: 15 }, O, p, 0, 0), true);
    assert.equal(areaContains('line', { length: 20, width: 5 }, O, p, 0, 0), false);
    assert.equal(areaContains('line', 20, O, p, 0, 0), false, 'a bare size keeps the 5 ft default');
  });
  test('every dimension of every shape is editable', () => {
    const W = world({ g: { x: ft(25), y: 0, elev: 30 } });
    const at = (shape, dims, o = {}) => caught(W, { shape, dims, origin: O, angle: 0, ...o });
    assert.equal(at('sphere', { radius: 20 }), 'pc', 'the caster at the centre of a 20 ft sphere; the goblin 25 ft away is clear');
    assert.equal(at('sphere', { radius: 30 }), 'g,pc');
    assert.equal(at('cube', { side: 40 }), 'pc');
    assert.equal(at('cube', { side: 50 }), 'g,pc');
    assert.equal(at('cylinder', { radius: 30, height: 20 }), 'pc', 'the goblin flies above a 20 ft cylinder');
    assert.equal(at('cylinder', { radius: 30, height: 40 }), 'g,pc');
    assert.equal(at('cone', { length: 20 }, { casterId: 'pc' }), '');
    assert.equal(at('cone', { length: 30 }, { casterId: 'pc' }), 'g');
    assert.equal(at('line', { length: 30, width: 5 }, { casterId: 'pc' }), 'g');
  });
});

describe('The 2014 cone: as wide at any point as it is far from the origin', () => {
  test('half-angle atan(1/2), not 45 degrees', () => {
    assert.ok(Math.abs(A.CONE_HALF_ANGLE - Math.atan(0.5)) < 1e-12, `${A.CONE_HALF_ANGLE}`);
  });
  test('at 20 ft out it is 20 ft wide: 9.5 ft aside is in, 10.5 ft is out', () => {
    assert.equal(areaContains('cone', 30, O, { x: ft(20), y: ft(9.5) }, 0, 0), true);
    assert.equal(areaContains('cone', 30, O, { x: ft(20), y: ft(10.5) }, 0, 0), false);
    assert.equal(areaContains('cone', 30, O, { x: ft(20), y: ft(18) }, 0, 0), false, 'the old wedge caught this');
  });
  test('a lingering cone is a triangle, not a circle', () => {
    const poly = A.spellAreaPolygon({ area: { shape: 'cone', size: 30 } }, 0, 0, 0);
    assert.equal(poly.length, 3);
  });
});

describe('The outline drawn is the outline tested', () => {
  // inside the polygon (or circle) exactly when areaContains says so, away
  // from the boundary, for every shape at edited dimensions and angles
  const cases = [
    ['sphere', { radius: 15 }], ['emanation', { radius: 10 }], ['cylinder', { radius: 20, height: null }],
    ['cube', { side: 25 }], ['line', { length: 40, width: 15 }], ['cone', { length: 35 }],
  ];
  for (const [shape, dims] of cases) {
    for (const angle of [0, 0.7, 2.4]) {
      test(`${shape} ${JSON.stringify(dims)} at ${angle} rad`, () => {
        const g = areaGeometry(shape, dims, 0, 0, angle);
        const inG = (x, y) => g.kind === 'circle' ? Math.hypot(x, y) <= g.r : A.pointInPoly(x, y, g.points);
        let n = 0;
        for (let x = -ft(45); x <= ft(45); x += ft(2.5)) {
          for (let y = -ft(45); y <= ft(45); y += ft(2.5)) {
            const shrunk = areaContains(shape, dims, O, { x, y }, angle, -3);
            const grown = areaContains(shape, dims, O, { x, y }, angle, 3);
            if (shrunk !== grown) continue;           // on the edge
            assert.equal(inG(x, y), shrunk, `(${x}, ${y})`);
            n += 1;
          }
        }
        assert.ok(n > 1000);
      });
    }
  }
});

describe('2014 points of origin', () => {
  const W = () => world({ ahead: { x: ft(10), y: 0 }, behind: { x: ft(-10), y: 0 } });
  test('a cone or line does not catch its own caster; a sphere on the caster does', () => {
    assert.equal(caught(W(), { shape: 'cone', dims: { length: 15 }, origin: O, angle: 0, casterId: 'pc' }), 'ahead');
    assert.equal(caught(W(), { shape: 'line', dims: { length: 30, width: 5 }, origin: O, angle: 0, casterId: 'pc' }), 'ahead');
    assert.equal(caught(W(), { shape: 'sphere', dims: { radius: 15 }, origin: O, casterId: 'pc' }), 'ahead,behind,pc');
  });
  test('Thunderwave: a cube that starts at the caster and extends from one face', () => {
    const tw = LIB('Thunderwave').area;
    assert.equal(tw.anchor, 'caster');
    assert.equal(A.areaSpecOf('cube', 'caster').rotatable, true);
    assert.equal(caught(W(), { shape: 'cube', dims: { side: 15 }, anchor: 'caster', origin: O, angle: 0, casterId: 'pc' }), 'ahead');
    assert.equal(caught(W(), { shape: 'cube', dims: { side: 15 }, anchor: 'caster', origin: O, angle: Math.PI, casterId: 'pc' }), 'behind');
  });
  test('Wall of Fire: a 1 ft wide line placed at a point and turned about it', () => {
    const p = placed('Wall of Fire', null, { x: ft(40), y: ft(40) });
    assert.equal(A.areaSpecOf('line', 'point').originAtCaster, false);
    const pv = A.areaPreview(world(), p);
    assert.deepEqual(J(pv.origin), { x: ft(40), y: ft(40) }, 'not moved to the caster');
    const turned = A.areaAimAt(world(), p, { x: ft(40), y: ft(80) });
    assert.ok(Math.abs(turned.angle - Math.PI / 2) < 1e-9);
    assert.deepEqual(J(turned.origin), { x: ft(40), y: ft(40) });
    assert.deepEqual(J(pv.dims), { length: 60, width: 1 });
  });
});

describe('The library spells match their 2014 areas', () => {
  test('cylinders, a 5 ft cube, an aura, a wall', () => {
    assert.deepEqual(J(areaDimsOf(LIB('Flame Strike').area)), { radius: 10, height: 40 });
    assert.equal(LIB('Flame Strike').area.shape, 'cylinder');
    assert.deepEqual(J(areaDimsOf(LIB('Ice Storm').area)), { radius: 20, height: 40 });
    assert.equal(LIB('Moonbeam').area.height, 40);
    // v26.107: Create Bonfire left the built-ins (not SRD 5.1); its 5 ft cube
    // is checked on a saved copy in spell-schema-v3.test.js (CONTRACT 11my)
    assert.equal(LIB('Spirit Guardians').area.shape, 'emanation');
    assert.equal(LIB('Wall of Fire').area.width, 1);
    assert.equal(LIB('Wall of Fire').area.anchor, 'point');
  });
  test('a saved spellbook copy with the old area is corrected; an edited one is not', () => {
    const old = { name: 'Flame Strike', area: { shape: 'sphere', size: 10 } };
    const mine = { name: 'Ice Storm', area: { shape: 'sphere', size: 30 } };
    const e = A.migrateSpellAreas({ spellbook: [old, mine] });
    assert.equal(e.spellbook[0].area.shape, 'cylinder');
    assert.equal(e.spellbook[0].area.height, 40);
    assert.equal(e.spellbook[1], mine, 'a GM edit stays');
  });
  test('migrateState runs it', () => {
    assert.match(SRC, /entities\[id\] = migrateSpellAreas\(entities\[id\]\);/);
  });
  test('the spell editor offers cone and emanation, a line width and a cylinder height', () => {
    const ids = A.SPELL_AREAS.map(x => x[0]);
    assert.ok(ids.includes('cone') && ids.includes('emanation'), ids.join());
    // v26.153: the spell editor sets every dimension through AreaDimsEditor,
    // which offers a line's width and a cylinder's height (11os)
    assert.match(SRC, /\{area && <AreaDimsEditor shape=\{area\.shape\} dims=\{areaDimsOf\(area\)\} onChange=\{\(d\) => commit\(\{ \.\.\.v3, areas: \[areaWithDims\(area, d\)\] \}\)\} \/>\}/);
    assert.deepEqual([...A.AREA_DIM_FIELDS.line], ['length', 'width']);
    assert.ok(A.AREA_DIM_FIELDS.cylinder.includes('height'));
  });
});

describe('The edited dimensions reach the host, the targets, the zone and the template', () => {
  test('a player line 15 ft wide catches who the wider beam covers, on the host', () => {
    const s = world({ g: { x: ft(30), y: ft(6) } });
    const narrow = playerCast(s, 'Lightning Bolt', placed('Lightning Bolt', null));
    const wide = playerCast(s, 'Lightning Bolt', placed('Lightning Bolt', { length: 100, width: 15 }));
    const pend = (x) => x.r.apply.find(a => a.type === 'AREA_RESOLVE_SET')?.pending;
    assert.equal(pend(narrow).areaDims, null, 'an unedited cast keeps the printed size');
    assert.deepEqual(J(pend(wide).areaDims), { length: 100, width: 15 });
    assert.deepEqual(J(A.areaResolvePresetFrom(pend(wide)).areaDims), { length: 100, width: 15 }, 'to the resolver');
    const cast = wide.r.apply.find(a => a.type === 'SPELL_CAST');
    assert.deepEqual(J(cast.request.areaDims), { length: 100, width: 15 }, 'to the cast');
    // the resolver's targets at those dimensions
    const sp = A.spellWithAreaDims(LIB('Lightning Bolt'), pend(wide).areaDims);
    const hit = A.tokensInSpellArea(sp, O, Object.values(s.tokens), 0, { state: s, casterId: 'pc' }).map(t => t.entityId);
    assert.deepEqual(hit, ['g']);
    const hitNarrow = A.tokensInSpellArea(LIB('Lightning Bolt'), O, Object.values(s.tokens), 0, { state: s, casterId: 'pc' });
    assert.equal(hitNarrow.length, 0);
  });
  test('the host takes the shape from its own spell and clamps the size', () => {
    const s = world();
    const bad = { ...placed('Lightning Bolt', { length: 100, width: 15 }), shape: 'sphere', dims: { radius: 99999, length: 99999, width: 99999 } };
    const { r } = playerCast(s, 'Lightning Bolt', bad);
    const pend = r.apply.find(a => a.type === 'AREA_RESOLVE_SET').pending;
    assert.deepEqual(J(pend.areaDims), { length: 1000, width: 1000 });
  });
  test('a zone is placed at the edited size: Web 40 ft on a side', () => {
    const { out } = playerCast(world(), 'Web', placed('Web', { side: 40 }, { x: ft(60), y: 0 }));
    const z = (out.hazards?.m || []).find(h => h.hazardKind === 'difficult');
    const xs = z.points.map(p => p[0]);
    assert.equal(Math.max(...xs) - Math.min(...xs), ft(40));
  });
  test('a lingering zone uses the cast dimensions too', () => {
    const sp = A.spellWithAreaDims(LIB('Wall of Fire'), { length: 30, width: 10 });
    const hz = A.spellLingerHazard(sp, E(), O, 'm', 15, 0);
    const xs = hz.points.map(p => p[0]), ys = hz.points.map(p => p[1]);
    assert.equal(Math.max(...xs) - Math.min(...xs), ft(30));
    assert.equal(Math.max(...ys) - Math.min(...ys), ft(10));
  });
  test('an upcast keeps its scaled size when the caster changes nothing', () => {
    const { out } = playerCast(world(), 'Fog Cloud', placed('Fog Cloud', null, { x: ft(60), y: 0 }), 2);
    const z = (out.hazards?.m || []).find(h => h.hazardKind === 'fog');
    assert.ok(Math.abs(Math.max(...z.points.map(([x, y]) => Math.hypot(x - ft(60), y))) - ft(40)) < 2);
  });
  test('the GM: the aiming banner\'s size reaches the cast and the resolver', () => {
    const s = world();
    const plan = A.dmAreaCastPlan(s, { casterId: 'pc', spellId: 'Fireball', center: { x: ft(60), y: 0 }, angle: 0, mapId: 'm', areaDims: { radius: 35 } });
    assert.ok(plan.ok, plan.explanation);
    assert.deepEqual(J(plan.preset.areaDims), { radius: 35 });
    assert.deepEqual(J(plan.actions[0].request.areaDims), { radius: 35 });
  });
  test('the cast template carries its dimensions and is drawn from them', () => {
    assert.match(SRC, /SPELL_TEMPLATE_SET', template: \{ shape: spell\.area\.shape, size: spell\.area\.size, dims: areaDimsOf\(spell\.area\)/);
    assert.match(SRC, /areaGeometry\(shape, spellTemplate\.dims \|\| spellTemplate\.size/);
  });
  test('the old player aim path clamps its size too', () => {
    const i = SRC.indexOf("case 'cast_area'");
    assert.match(SRC.slice(i, i + 2000), /sanitizeAreaDims\(spell\.area\.shape, action\.payload\.areaDims/);
  });
  test('no renderer keeps its own 5 ft width', () => {
    assert.equal(/2\.5 \* PX_PER_FOOT/.test(SRC), false);
  });
});

describe('The caster edits the size in the placement step, and the map shows it', () => {
  const wf = (o = {}) => ({ flow: 'area', props: { spell: S('Lightning Bolt'), shape: 'line', sizeFt: 100 }, ...o });
  test('the workflow placement carries the edit, the turn and the point', () => {
    const p = A.workflowAreaPlacement(world(), 'pc', wf({ areaDims: { length: 40, width: 20 }, areaAngle: 1 }));
    assert.deepEqual(J(p.dims), { length: 40, width: 20 });
    assert.equal(p.dimsEdited, true);
    assert.equal(p.angle, 1);
    assert.equal(A.workflowAreaPlacement(world(), 'pc', wf()).dimsEdited, false);
  });
  test('the map preview and the panel build the same placement', () => {
    assert.match(SRC, /areaPlacementPreview=\{activeWorkflow\?\.flow === 'area' && claimedEntity\s*\? workflowAreaPlacement\(state, claimedEntity\.id, activeWorkflow\)/);
    const i = SRC.indexOf("    case 'area': {\n      // v9.50");
    assert.match(SRC.slice(i, i + 3000), /const p = workflowAreaPlacement\(state, entityId,/);
  });
  test('the panel has a field per dimension, and Reset once edited', () => {
    const p = A.workflowAreaPlacement(world(), 'pc', wf());
    let got = null;
    const t = H.renderTree(H.get('AreaFlow'), { state: world(), placement: p, onDims: (d) => { got = d; } });
    const inputs = t.root.findAll(n => n.type === 'input' && /area-dims-input/.test(n.props.className || ''));
    assert.deepEqual(inputs.map(n => n.props['aria-label']), ['Length in feet', 'Width in feet']);
    assert.equal(t.root.findAll(n => n.type === 'button' && /Reset/.test(String(n.props.children))).length, 0);
    t.unmount();
    const edited = A.workflowAreaPlacement(world(), 'pc', wf({ areaDims: { length: 40, width: 20 } }));
    const t2 = H.renderTree(H.get('AreaFlow'), { state: world(), placement: edited, onDims: (d) => { got = d; } });
    const reset = t2.root.findAll(n => n.type === 'button' && /Reset/.test(String(n.props.children)));
    assert.equal(reset.length, 1);
    H.act(() => reset[0].props.onClick());
    assert.deepEqual(J(got), { length: 100, width: 5 }, 'back to the printed size');
    t2.unmount();
  });
  test('the GM\'s aiming banner and resolver show the same control', () => {
    const banner = SRC.slice(SRC.indexOf('function DmCastBanner'), SRC.indexOf('function MetamagicPicker'));
    assert.match(banner, /<AreaDimsEditor shape=\{spell\.area\?\.shape\}/);
    const res = SRC.slice(SRC.indexOf('function SpellAreaResolver'), SRC.indexOf('function SpellAreaResolver') + 20000);
    assert.match(res, /<AreaDimsEditor shape=\{spell\.area\.shape\}[\s\S]{0,300}onChange=\{setGmDims\}/);
  });
});
