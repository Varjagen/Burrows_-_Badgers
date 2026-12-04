'use strict';
// ============================================================================
// ONE ICON FAMILY (v12.2)
// ----------------------------------------------------------------------------
// The UI mixes 82 distinct EMOJI (200 uses) with 109 typographic glyphs (601).
// The emoji are the cross-platform problem: they render as Apple, Google or
// Windows artwork, at different weights and baselines, and as tofu wherever a
// font is missing. The geometric characters are consistent enough to leave.
//
// This migrates the primary chrome - the DM toolbar - and provides the family.
// The long tail is a separate pass, recorded in CONTRACT rather than swept.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

const render = (props) => {
  const tree = H.renderTree(get('Icon'), props);
  const json = tree.toJSON();
  tree.unmount();
  return json;
};

// ============================================================================
describe('The icon component', () => {
  test('renders an svg', () => {
    assert.equal(render({ name: 'cog' }).type, 'svg');
  });

  test('draws in currentColor, so it themes with its text', () => {
    // an icon with a baked-in fill is the § 11dj hardcoded-gold bug in a new shape
    const j = render({ name: 'cog' });
    assert.equal(j.props.stroke, 'currentColor');
    assert.equal(j.props.fill, 'none');
  });

  test('is hidden from screen readers when it sits beside a label', () => {
    assert.equal(render({ name: 'cog' }).props['aria-hidden'], 'true');
  });

  test('but is announced when given a title', () => {
    const j = render({ name: 'cog', title: 'Settings' });
    assert.equal(j.props['aria-hidden'], undefined);
    assert.equal(j.props.role, 'img');
  });

  test('an unknown name renders nothing rather than a broken box', () => {
    assert.equal(render({ name: 'nope' }), null);
    assert.equal(render({ name: undefined }), null);
  });

  test('a multi-subpath shape renders as one path, not several', () => {
    // SVG `d` already supports several subpaths; splitting on ' M' broke on
    // shapes whose subpaths abut, like `h.01M15.5`
    const j = render({ name: 'dice' });
    const paths = (j.children || []).filter(c => c && c.type === 'path');
    assert.equal(paths.length, 1);
    assert.match(paths[0].props.d, /M.*M/s, 'the subpaths were lost');
  });

  test('every icon in the set has a drawable path', () => {
    const block = SRC.match(/const ICON_PATHS = \{([\s\S]*?)\n\};/)[1];
    const names = [...block.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)];
    assert.ok(names.length >= 15, `only ${names.length} icons parsed`);
    for (const [, name, d] of names) {
      assert.match(d, /^M/, `${name} does not start with a move command`);
      assert.equal(render({ name }).type, 'svg', `${name} does not render`);
    }
  });

  test('the size is settable, for a bar that needs a bigger one', () => {
    assert.equal(render({ name: 'cog', size: 20 }).props.width, 20);
  });
});

// ============================================================================
describe('The DM toolbar carries no emoji', () => {
  const BAR = (() => {
    const i = SRC.indexOf('<span className="mode-badge dm">');
    return SRC.slice(i, SRC.indexOf('<div className={`main ', i));
  })();

  test('the bar parsed', () => {
    assert.ok(BAR.length > 500);
  });

  test('not one astral-plane character remains', () => {
    const found = [...BAR].filter(ch => ch.codePointAt(0) >= 0x1F000);
    assert.deepEqual(found, [], `emoji left on the toolbar: ${found.join('')}`);
  });

  test('the menus use icons instead', () => {
    for (const [icon, label] of [['map', 'Scene'], ['swords', 'Combat'],
      ['people', 'Players'], ['menu', 'Session']]) {
      assert.match(BAR, new RegExp(`icon="${icon}" label="${label}"`), `${label} has no icon`);
    }
  });

  test('the labels are plain words now', () => {
    assert.equal(/label="[^"]*[\u2300-\u27bf]/.test(BAR), false,
      'a menu label still carries a glyph');
  });

  test('menu items render their icon', () => {
    assert.match(SRC, /\{it\.icon \? <Icon name=\{it\.icon\} \/> : null\}\{it\.label\}/);
  });

  test('the settings cog is an icon on BOTH bars', () => {
    const cogs = SRC.match(/onClick=\{onOpenSettings\}><Icon name="cog"/g) || [];
    assert.equal(cogs.length, 2, 'the player bar still has an emoji cog');
  });

  test('the time of day is an icon, not an emoji', () => {
    assert.match(BAR, /<Icon name=\{timeOfDayIcon\(state\.timeOfDay\)\}/);
    const icon = get('timeOfDayIcon');
    assert.equal(icon(0), 'sun');
    assert.equal(icon(0.5), 'dusk');
    assert.equal(icon(0.9), 'moon');
  });

  test('and it still changes across the day', () => {
    const icon = get('timeOfDayIcon');
    assert.equal(new Set([0, 0.5, 0.9].map(icon)).size, 3);
  });

  test('the icons are styled', () => {
    assert.match(CSS, /\.icon \{/);
    assert.match(CSS, /\.btn > \.icon/);
  });
});
