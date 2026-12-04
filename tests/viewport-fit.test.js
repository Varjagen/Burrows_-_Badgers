'use strict';
// ============================================================================
// EVERY MENU AND PANEL STAYS INSIDE THE VIEWPORT (v26.93, CONTRACT 11mk)
// ----------------------------------------------------------------------------
// Players reported the Tools menu running off small screens. Reproduced in two
// browsers: the GM's Combat, Tools, Table, Players and Session menus went off
// the left edge at 320 and 375, and even at 1440 the player's Tools menu sat at
// x = -181. `.tools-menu-pop` is 280px and pinned to its button's right edge;
// the token menu clamped only its right and bottom; floating panels did not
// check at all. One rule now: `fitBoxToViewport`, applied by `useViewportFit`
// (or `viewportFitRef` for an inline popover) after layout.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const R = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const fit = (...a) => get('fitBoxToViewport')(...a);
const bodyOf = (name) => {
  const i = SRC.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `${name} not found`);
  const j = SRC.indexOf('\nfunction ', i + 10);
  return SRC.slice(i, j < 0 ? undefined : j);
};

describe('the rule', () => {
  test('a box that fits is left alone', () => {
    const f = fit(R(100, 100, 280, 200), 1440, 900);
    assert.equal(f.dx, 0); assert.equal(f.dy, 0);
    assert.equal(f.maxWidth, null); assert.equal(f.maxHeight, null);
  });
  test('the reported case: the Tools menu at x = -181 comes back to the margin', () => {
    const f = fit(R(-181, 92, 280, 370), 1440, 900);
    assert.equal(-181 + f.dx, 8);
  });
  test('off the right edge moves left', () => {
    const f = fit(R(300, 50, 280, 200), 375, 667);
    assert.equal(300 + f.dx + 280, 375 - 8);
  });
  test('wider than the screen is capped and pinned to the margin', () => {
    const f = fit(R(-20, 50, 400, 200), 320, 640);
    assert.equal(f.maxWidth, 304);
    assert.equal(-20 + f.dx, 8);
  });
  test('too tall for the room below: capped so it scrolls', () => {
    const f = fit(R(8, 76, 280, 660), 375, 420);
    assert.equal(f.dy, 0);
    assert.equal(76 + f.maxHeight, 420 - 8);
  });
  test('little room below: moves up rather than becoming a sliver', () => {
    const f = fit(R(8, 380, 280, 300), 375, 420);
    assert.ok(f.dy < 0, 'did not move up');
    assert.ok(380 + f.dy >= 8, 'moved above the top');
    assert.ok(380 + f.dy + Math.min(300, f.maxHeight ?? 300) <= 420 - 8 + 0.5, 'still runs off the bottom');
  });
  test('above the top comes down', () => {
    assert.equal(-30 + fit(R(10, -30, 100, 100), 800, 600).dy, 8);
  });
});

describe('every menu, dropdown and panel uses it', () => {
  test('the top-bar menus, the Tools menu, floating panels and the token menu', () => {
    for (const name of ['TopbarMenu', 'ToolsMenu', 'FloatPanel', 'TokenContextMenu']) {
      assert.match(bodyOf(name), /useViewportFit\(/, `${name} does not fit itself`);
    }
  });
  test('the token menu has no private clamp left', () => {
    assert.doesNotMatch(bodyOf('TokenContextMenu'), /window\.innerWidth\s*-\s*r\.width/);
  });
  test('each menu popover is the element that is fitted', () => {
    const pops = [...SRC.matchAll(/<div className="tools-menu-pop"[^>]*>/g)].map(m => m[0]);
    assert.ok(pops.length >= 2);
    for (const p of pops) assert.match(p, /ref=\{popRef\}/, p);
  });
  test('every positioned popover in the stylesheet is fitted where it is rendered', () => {
    // a class the stylesheet positions absolutely or fixed, named as a menu,
    // popover or tooltip: each JSX element carrying it must take a fit ref
    const classes = new Set();
    for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/position:\s*(absolute|fixed)/.test(m[2])) continue;
      for (const sel of m[1].split(',')) {
        const c = sel.trim().match(/^\.([\w-]*(?:menu|pop|tooltip)[\w-]*)$/);
        if (c) classes.add(c[1]);
      }
    }
    assert.ok(classes.size >= 4, [...classes].join());
    let seen = 0;
    for (const c of classes) {
      for (const m of SRC.matchAll(new RegExp(`<div\\s+(?:ref=[^ ]+\\s+)?className="${c}"[^>]*>|<div\\s*\\n\\s*ref=\\{ref\\}[^>]*className="${c}"`, 'g'))) {
        seen++;
        assert.match(m[0], /ref=/, `.${c} is rendered without a viewport fit: ${m[0]}`);
      }
    }
    assert.ok(seen >= 4, 'found too few popovers to trust the scan');
  });
  test('a FloatPanel inside a mobile drawer is not shifted', () => {
    assert.match(bodyOf('FloatPanel'), /useViewportFit\(ref, !inDrawer/);
  });
  test('the hook refits on resize and cleans up', () => {
    const b = bodyOf('useViewportFit');
    assert.match(b, /addEventListener\('resize'/);
    assert.match(b, /removeEventListener\('resize'/);
  });
});
