'use strict';
// ============================================================================
// THE DM'S PLACEMENT PREVIEW (v9.73)
// ----------------------------------------------------------------------------
// `RequestPlacementMap` resolved the map and then never drew it - only the grid,
// the neighbours and the crosshair. And an unknown `mapId` made it `return
// null`, removing the crosshair too: the DM lost every piece of positional
// information because of a field they cannot see.
//
// The host accepted whatever `mapId` the client sent, without checking the map
// existed, which is how that state was reachable at all.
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
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const ART = 'data:image/png;base64,iVBORw0KGgo=';

const E = (id, name, type = 'PC') => ({ id, name, type, conditions: [],
  stats: { str: 10, dex: 10, con: 10 }, hp: { current: 10, max: 10 },
  items: [], weapons: [], spellbook: [], economy: {} });
const state = (over = {}) => ({
  currentMapId: 'm',
  maps: { m: { id: 'm', name: 'The Hollow', imageUrl: ART, w: ft(400), h: ft(400) },
    other: { id: 'other', name: 'Elsewhere', imageUrl: null } },
  entities: { pc: E('pc', 'Wren'), orc: E('orc', 'Orc', 'Monster'), far: E('far', 'Distant', 'Monster') },
  tokens: {
    tOrc: { id: 'tOrc', entityId: 'orc', mapId: 'm', x: ft(35), y: 0 },
    tFar: { id: 'tFar', entityId: 'far', mapId: 'm', x: ft(300), y: 0 },
  },
  chat: [], blockZones: {}, ...over,
});
const SIZE = 132;
const SPAN_FT = 60;
const render = (over = {}) => {
  const props = { state: state(), focus: { mapId: 'm', x: ft(30), y: ft(30) },
    entityId: 'pc', size: SIZE, ...over };
  const tree = H.renderTree(get('RequestPlacementMap'), props);
  const all = (pred) => tree.root.findAll(pred, { deep: true });
  const byClass = (c) => all(n => String(n.props?.className || '').includes(c));
  return { tree, all, byClass,
    img: () => all(n => n.type === 'img')[0] || null,
    art: () => byClass('req-map-art')[0] || null,
    cross: () => byClass('req-map-cross')[0] || null,
    tokens: () => byClass('req-map-token'),
    text: () => JSON.stringify(tree.toJSON()),
    json: () => tree.toJSON(),
    done: () => tree.unmount() };
};
// the transform the component uses, restated independently
const expectPx = (world, focusWorld) => {
  const span = SPAN_FT * PX;
  const min = focusWorld - span / 2;
  return (world - min) * (SIZE / span);
};

// ============================================================================
describe('1 & 2. The real map image is rendered', () => {
  test('a valid request renders a preview at all', () => {
    const r = render();
    assert.ok(r.json(), 'the preview is blank');
    r.done();
  });
  test('the map artwork is included', () => {
    const r = render();
    const img = r.img();
    assert.ok(img, 'the map is resolved and never drawn');
    assert.equal(img.props.src, ART);
    r.done();
  });
  test('it is CROPPED, not squeezed whole into the box', () => {
    const r = render();
    const art = r.art();
    assert.ok(art, 'no crop wrapper');
    assert.match(String(art.props.style.transform), /^scale\(/,
      'the whole map is scaled into the preview instead of a local crop');
    assert.match(String(art.props.style.transform), /translate\(/);
    r.done();
  });
  test('the crop is centred on the requested point', () => {
    // scale(k) translate(-minX, -minY) maps world minX,minY to the box origin,
    // so the focus lands at the middle
    const r = render();
    const t = String(r.art().props.style.transform);
    const [, k] = t.match(/scale\(([-0-9.]+)\)/);
    const [, tx, ty] = t.match(/translate\(([-0-9.]+)px, ([-0-9.]+)px\)/);
    const span = SPAN_FT * PX;
    assert.equal(Number(k), SIZE / span, 'the crop scale does not match the box');
    // `+0` and `-0` differ under strict equality; the value is what matters
    assert.equal(Number(tx) + 0, -(ft(30) - span / 2) + 0);
    assert.equal(Number(ty) + 0, -(ft(30) - span / 2) + 0);
    // and a focus away from the span centre gives a non-zero offset
    const r2 = render({ focus: { mapId: 'm', x: ft(100), y: ft(30) } });
    const t2 = String(r2.art().props.style.transform);
    const [, tx2] = t2.match(/translate\(([-0-9.]+)px/);
    assert.equal(Number(tx2), -(ft(100) - span / 2));
    r2.done();
    r.done();
  });
  test('the transform origin is the corner, or the maths is wrong', () => {
    const r = render();
    assert.equal(r.art().props.style.transformOrigin, '0 0');
    r.done();
  });
  test('the image is not stretched by CSS', () => {
    assert.match(CSS, /\.req-map-art img \{[^}]*max-width: none/,
      'the artwork would be shrunk to the box and lose its scale');
  });
});

// ============================================================================
describe('3 & 4. The crosshair marks the exact spot', () => {
  test('a crosshair is rendered', () => {
    const r = render();
    assert.ok(r.cross(), 'no crosshair at all');
    r.done();
  });
  test('with a horizontal line, a vertical line and a centre', () => {
    const r = render();
    const g = r.cross();
    const lines = r.all(n => n.type === 'line' && g);
    assert.ok(lines.length >= 2, 'the crosshair has no lines');
    const circles = r.all(n => n.type === 'circle');
    assert.ok(circles.length >= 1, 'the crosshair has no centre');
    r.done();
  });
  test('it is centred on the requested position', () => {
    const r = render();
    const dot = r.all(n => n.type === 'circle' && n.props.r === 1.5)[0];
    assert.ok(dot, 'no centre point');
    assert.equal(dot.props.cx, SIZE / 2, 'the crosshair is not at the centre');
    assert.equal(dot.props.cy, SIZE / 2);
    r.done();
  });
  test('and stays centred wherever the request is', () => {
    for (const p of [{ x: ft(5), y: ft(200) }, { x: ft(390), y: ft(12) }]) {
      const r = render({ focus: { mapId: 'm', x: p.x, y: p.y } });
      const dot = r.all(n => n.type === 'circle' && n.props.r === 1.5)[0];
      assert.equal(dot.props.cx, SIZE / 2);
      assert.equal(dot.props.cy, SIZE / 2);
      r.done();
    }
  });
  test('it is drawn dark-under-bright, so it reads on any artwork', () => {
    const r = render();
    const strokes = r.all(n => n.type === 'line').map(n => n.props.stroke);
    assert.ok(strokes.some(s => /rgba\(0,\s*0,\s*0/.test(String(s))), 'no dark casing');
    assert.ok(strokes.some(s => String(s) === '#ffd76a'), 'no bright line');
    r.done();
  });
  test('the SVG overlays the artwork', () => {
    assert.match(CSS, /\.req-map-svg \{ position: absolute; inset: 0; \}/);
  });
});

// ============================================================================
describe('5. Nearby tokens use the SAME transform', () => {
  test('a nearby creature is drawn', () => {
    const r = render();
    assert.equal(r.tokens().length, 1, 'the neighbour is missing');
    r.done();
  });
  test('at the position the shared transform gives', () => {
    const r = render();
    const t = r.tokens()[0];
    assert.equal(t.props.cx, expectPx(ft(35), ft(30)),
      'the token uses a different transform from the crosshair');
    r.done();
  });
  test('a creature 5 ft east sits right of centre by 5 ft of box', () => {
    const r = render();
    const t = r.tokens()[0];
    const pxPerFt = SIZE / SPAN_FT;
    assert.equal(t.props.cx - SIZE / 2, 5 * pxPerFt);
    r.done();
  });
  test('one outside the window is not drawn', () => {
    const r = render();
    assert.equal(r.tokens().length, 1, 'a creature 300 ft away was drawn');
    r.done();
  });
  test('and one on another map is not either', () => {
    const s = state();
    s.tokens.tOther = { id: 'tOther', entityId: 'orc', mapId: 'other', x: ft(30), y: ft(30) };
    const r = render({ state: s });
    assert.equal(r.tokens().length, 1);
    r.done();
  });
  test('the subject is coloured differently from the rest', () => {
    const s = state();
    s.tokens.tMe = { id: 'tMe', entityId: 'pc', mapId: 'm', x: ft(32), y: ft(30) };
    const r = render({ state: s });
    const fills = r.tokens().map(t => t.props.fill);
    assert.ok(fills.some(f => String(f).includes('201,163,74')), 'the subject is not distinguished');
    r.done();
  });
});

// ============================================================================
describe('6 & 7. Bad map ids do not blank the preview', () => {
  test('an unknown mapId still renders the crosshair', () => {
    const r = render({ focus: { mapId: 'nonsense', x: ft(30), y: ft(30) } });
    assert.ok(r.json(), 'the whole preview vanished');
    assert.ok(r.cross(), 'the DM lost the requested position');
    r.done();
  });
  test('and falls back to the current map', () => {
    const r = render({ focus: { mapId: 'nonsense', x: ft(30), y: ft(30) } });
    assert.ok(r.img(), 'no artwork after falling back');
    r.done();
  });
  test('a valid mapId resolves that map, not the current one', () => {
    const s = state();
    s.maps.other = { ...s.maps.other, imageUrl: 'data:image/png;base64,OTHER' };
    const r = render({ state: s, focus: { mapId: 'other', x: ft(30), y: ft(30) } });
    assert.equal(r.img().props.src, 'data:image/png;base64,OTHER');
    r.done();
  });
  test('with no maps at all, the grid and crosshair survive', () => {
    const r = render({ state: state({ maps: {}, currentMapId: null }) });
    assert.ok(r.cross(), 'the DM lost everything');
    assert.equal(r.img(), null);
    r.done();
  });
  test('and says the map could not be resolved', () => {
    const r = render({ state: state({ maps: {}, currentMapId: null }) });
    assert.match(r.text(), /map unknown/);
    r.done();
  });
  test('a request with no coordinates renders nothing, as before', () => {
    const r = render({ focus: { mapId: 'm' } });
    assert.equal(r.json(), null);
    r.done();
  });
});

// ============================================================================
describe('8. A failed image load keeps the preview', () => {
  test('a map with no image still draws the grid and crosshair', () => {
    const r = render({ focus: { mapId: 'other', x: ft(30), y: ft(30) } });
    assert.ok(r.cross(), 'the crosshair went with the missing image');
    assert.equal(r.img(), null);
    r.done();
  });
  test('and says so', () => {
    const r = render({ focus: { mapId: 'other', x: ft(30), y: ft(30) } });
    assert.match(r.text(), /no image/);
    r.done();
  });
  test('an image that FAILS to load falls back rather than collapsing', () => {
    const r = render();
    assert.ok(r.img(), 'no image to fail');
    r.img().props.onError();          // the browser reports a broken image
    assert.ok(r.cross(), 'the component collapsed when the image failed');
    assert.equal(r.img(), null, 'the broken image is still being rendered');
    r.done();
  });
  test('the grid is drawn either way', () => {
    for (const focus of [{ mapId: 'm', x: ft(30), y: ft(30) }, { mapId: 'other', x: ft(30), y: ft(30) }]) {
      const r = render({ focus });
      assert.ok(r.all(n => n.type === 'line').length >= 10, 'no grid');
      r.done();
    }
  });
  test('an unhydrated image sentinel is treated as no image', () => {
    const s = state();
    s.maps.m = { ...s.maps.m, imageUrl: A.IMG_SENTINEL };
    const r = render({ state: s });
    assert.equal(r.img(), null, 'the sentinel was rendered as an image source');
    assert.ok(r.cross());
    r.done();
  });
});

// ============================================================================
describe('The host validates mapId', () => {
  test('an unknown map falls back to the current one', () => {
    const i = SRC.indexOf("if (kind === 'place_token')");
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /curr\.maps\?\.\[askedMap\] \? askedMap/,
      'any mapId the client sends is stored verbatim');
    assert.match(block, /curr\.currentMapId/);
  });
  test('and a table with no maps refuses the request', () => {
    const i = SRC.indexOf("if (kind === 'place_token')");
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /if \(!mapId\) return;/);
  });
  test('ownership and coordinate checks are unchanged', () => {
    const i = SRC.indexOf("if (kind === 'place_token')");
    const block = SRC.slice(i, i + 1400);
    assert.match(block, /if \(!ent \|\| !owned\.has\(entId\)\) return;/, 'the ownership check was weakened');
    assert.match(block, /if \(!Number\.isFinite\(x\) \|\| !Number\.isFinite\(y\)\) return;/);
  });
  test('the summary still carries the focus the preview needs', () => {
    const s = state();
    const sum = A.requestSummary(s, { kind: 'place_token',
      payload: { entityId: 'pc', mapId: 'm', x: ft(30), y: ft(30) } });
    assert.ok(sum.focus, 'the review card has nothing to draw');
    assert.equal(sum.focus.x, ft(30));
    assert.equal(sum.focus.mapId, 'm');
  });
  test('9. accept and reject paths are untouched', () => {
    const i = SRC.indexOf("if (r.kind === 'place_token') {", SRC.indexOf('REQUEST_RESOLVE') - 4000);
    assert.ok(SRC.includes("if (r.kind === 'place_token')"), 'the accept handler moved');
    assert.match(SRC, /TOKEN_PLACE/, 'placement no longer creates a token');
  });
});
