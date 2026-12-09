'use strict';
// ============================================================================
// THE DM TOOLBAR, GROUPED (v11.8)
// ----------------------------------------------------------------------------
// Eighteen controls in one flex row: Maps, Initiative, Presets, Claims, Reveal
// All, Hide All, Layers, Environment, Tools, World, Long Rest, 24h Rest, Short
// Rest, Check, Export, Import, Settings, Exit. Below roughly 1200px it wrapped
// into a second and third row of buttons, eating the map and offering no
// hierarchy - Long Rest, Export and Layers all looked equally important.
//
// The risk in a restructure is not that it looks worse; it is that a command
// quietly disappears. The first suite below is a coverage check: every action
// the old bar could reach must still be reachable.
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

// The DM shell is too large to mount here, so the bar is read from source.
// The parse is asserted first: an empty match would make every check below
// pass vacuously.
const BAR = (() => {
  const i = SRC.indexOf('<span className="mode-badge dm"');
  const j = SRC.indexOf('<div className={`main ', i);
  return SRC.slice(i, j);
})();

describe('The bar parsed at all', () => {
  test('the slice found the toolbar', () => {
    assert.ok(BAR.length > 500, 'the toolbar could not be located in source');
    assert.match(BAR, /TopbarMenu/);
  });
});

// ============================================================================
describe('Every command from the old bar is still reachable', () => {
  const CASES = [
    ['Maps', /setShowMaps\(true\)/],
    ['Initiative', /setShowInit\(v => !v\)/],
    ['Encounter presets', /setShowPresets\(true\)/],
    ['Claims', /setShowClaims\(v => !v\)/],
    ['Reveal all', /revealAllOnMap\(true\)/],
    ['Hide all', /revealAllOnMap\(false\)/],
    ['Layers', /setShowLayers\(v => !v\)/],
    ['Environment', /setShowEnv\(v => !v\)/],
    ['World', /setShowWorld\(v => !v\)/],
    ['Long rest', /onSelect: longRestAll/],
    ['Short rest', /onSelect: shortRestAll/],
    ['Ability check', /setShowCheckPrompt\(true\)/],
    ['Export', /onSelect: exportSession/],
    ['Import', /onSelect: importSession/],
    ['Settings', /onSelect: onOpenSettings/],
    ['Exit', /onSelect: onLogout/],
  ];
  for (const [name, re] of CASES) {
    test(`${name} survived the restructure`, () => {
      assert.match(BAR, re, `${name} is no longer reachable from the toolbar`);
    });
  }

  test('the Tools menu is still mounted whole', () => {
    assert.match(BAR, /<ToolsMenu/);
    assert.match(BAR, /setMeasureMode=\{setMeasureMode\}/);
    // v15.8: the dice and sound props are gone - ToolsMenu renders neither
    // since v14.8 moved them to the Table menu
    assert.match(BAR, /setShowHazards=\{setShowHazards\}/);
  });
});

// ============================================================================
describe('Five destinations, and status stays outside them', () => {
  test('there are exactly five TopbarMenus plus ToolsMenu', () => {
    // v14.8 added Table, for the things the whole room shares
    assert.equal((BAR.match(/<TopbarMenu/g) || []).length, 5);
    assert.equal((BAR.match(/<ToolsMenu/g) || []).length, 1);
  });

  test('they are Scene, Combat, Table, Players and Session', () => {
    for (const label of ['Scene', 'Combat', 'Table', 'Players', 'Session']) {
      assert.ok(BAR.includes(`${label}"`), `no ${label} destination`);
    }
  });

  test('connection status is NOT inside a menu', () => {
    assert.match(BAR, /className="conn-status"/);
    const i = BAR.indexOf('className="conn-status"');
    const j = BAR.lastIndexOf('items={[', i);
    const k = BAR.lastIndexOf('/>', i);
    assert.ok(k > j, 'the connection indicator was folded into a dropdown');
  });

  test('and the active map is shown on the bar', () => {
    assert.match(BAR, /className="topbar-map mono"/);
    assert.match(SRC, /const activeMapName = state\.maps\?\.\[state\.currentMapId\]\?\.name \|\| 'No map'/);
  });

  test('the map name is the first thing dropped when narrow', () => {
    const i = CSS.indexOf('.topbar-map {');
    assert.ok(i > 0, '.topbar-map has no rule');
    assert.match(CSS.slice(i), /@media \(max-width: 900px\)[\s\S]{0,200}\.topbar-map \{ display: none/);
  });
});

// ============================================================================
describe('The menu component behaves', () => {
  const mount = (props = {}) => {
    const picked = [];
    const tree = H.renderTree(get('TopbarMenu'), {
      label: 'Scene', title: 'x',
      items: [
        { key: 'a', label: 'First', onSelect: () => picked.push('a') },
        { separator: true },
        { key: 'b', label: 'Second', active: true, onSelect: () => picked.push('b') },
        { key: 'c', label: 'Disabled', disabled: true, onSelect: () => picked.push('c') },
      ], ...props });
    const trigger = () => tree.root.findAll(n => n.type === 'button', { deep: true })[0];
    const items = () => tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('tools-item'), { deep: true });
    const html = () => JSON.stringify(tree.toJSON() ?? '');
    return { tree, trigger, items, html, picked, done: () => tree.unmount() };
  };

  test('it starts closed', () => {
    const m = mount();
    assert.equal(m.items().length, 0);
    assert.equal(m.trigger().props['aria-expanded'], false);
    m.done();
  });

  test('clicking the trigger opens it', () => {
    const m = mount();
    H.act(() => { m.trigger().props.onClick(); });
    assert.equal(m.items().length, 3, 'the separator should not be a menu item');
    assert.equal(m.trigger().props['aria-expanded'], true);
    m.done();
  });

  test('choosing an item runs it and closes the menu', () => {
    const m = mount();
    H.act(() => { m.trigger().props.onClick(); });
    H.act(() => { m.items()[0].props.onClick(); });
    assert.deepEqual([...m.picked], ['a']);
    assert.equal(m.items().length, 0, 'the menu stayed open after a choice');
    m.done();
  });

  test('an active item is marked', () => {
    const m = mount();
    H.act(() => { m.trigger().props.onClick(); });
    assert.match(String(m.items()[1].props.className), /active/);
    m.done();
  });

  test('a disabled item cannot be chosen', () => {
    const m = mount();
    H.act(() => { m.trigger().props.onClick(); });
    assert.equal(m.items()[2].props.disabled, true);
    m.done();
  });

  test('a badge shows on the trigger', () => {
    const m = mount({ badge: 3 });
    assert.match(m.html(), /topbar-menu-badge/);
    m.done();
  });

  test('falsy items are skipped, so a menu can be built conditionally', () => {
    const m = mount({ items: [null, { key: 'x', label: 'Only' }, false] });
    H.act(() => { m.trigger().props.onClick(); });
    assert.equal(m.items().length, 1);
    m.done();
  });

  test('it is announced as a menu', () => {
    const m = mount();
    assert.equal(m.trigger().props['aria-haspopup'], 'menu');
    m.done();
  });
});

// ============================================================================
describe('The 24h rest switch moved to Campaign Rules', () => {
  test('it is gone from the toolbar', () => {
    assert.equal(/24h Rest/.test(BAR), false,
      'a rules switch still sits between the two rest buttons');
  });

  test('and is a campaign rule now', () => {
    const i = SRC.indexOf('function TableConfigControls');
    const block = SRC.slice(i, i + 4000);
    assert.match(block, /enforceLongRestLimit/);
    assert.match(block, /One long rest per 24 hours/);
  });

  test('the toggle still writes the same flag', () => {
    const changed = [];
    const tree = H.renderTree(get('TableConfigControls'),
      { table: { enforceLongRestLimit: false }, onChange: (p) => changed.push(p) });
    const box = tree.root.findAll(n => n.type === 'input' && n.props.type === 'checkbox', { deep: true })[0];
    H.act(() => { box.props.onChange({ target: { checked: true } }); });
    assert.deepEqual({ ...changed[0] }, { enforceLongRestLimit: true });
    tree.unmount();
  });

  test('the rest buttons themselves are untouched', () => {
    assert.match(BAR, /onSelect: longRestAll/);
    assert.match(BAR, /onSelect: shortRestAll/);
  });
});

// ============================================================================
describe('The time of day survived the fold', () => {
  const label = get('timeOfDayLabel');
  test('it still reads as a time, not a number', () => {
    assert.match(label(0), /Day/);
    assert.match(label(0.5), /Dusk/);
    assert.match(label(0.8), /Night/);
    assert.match(label(0.99), /Deepest/);
  });
  test('and it is shown on the World item', () => {
    assert.match(BAR, /hint: timeOfDayLabel\(state\.timeOfDay\)/);
  });
  test('junk does not break it', () => {
    assert.match(label(undefined), /Day/);
    assert.match(label(NaN), /Day/);
  });
});

// ============================================================================
// ESCAPES DO NOT REACH THE SCREEN (v11.9)
// ----------------------------------------------------------------------------
// The menu labels rendered as literal "\u2316 Scene", and the connection
// readout showed a literal "\u00b7".
//
// JSX does not process \uXXXX in ATTRIBUTE STRINGS or in TEXT CHILDREN - only
// JavaScript string literals do. So `label="\u2316 Scene"` is eight characters
// of backslash-u, while `label: '\u2316 Scene'` inside an items array is the
// glyph. The same escape was correct in one position and broken in the other,
// a few lines apart.
// ============================================================================
describe('No escape sequence reaches the user', () => {
  // an escape inside a JSX attribute value
  const ATTR = /=\s*"[^"]*\\u[0-9a-fA-F{]/;
  // An escape in JSX text: between > and < with no braces around it. The `>`
  // must not be part of `>=`, or every numeric comparison followed by a string
  // escape reads as a leak.
  const TEXT = />(?!=)[^<{}]*\\u[0-9a-fA-F{]/;

  test('the toolbar has none in an attribute', () => {
    const hit = BAR.match(ATTR);
    assert.equal(hit, null, `renders literally: ${hit && hit[0]}`);
  });

  test('the toolbar has none in JSX text', () => {
    const hit = BAR.match(TEXT);
    assert.equal(hit, null, `renders literally: ${hit && hit[0]}`);
  });

  test('the menu labels are real glyphs', () => {
    for (const label of ['Scene', 'Combat', 'Players', 'Session']) {
      const m = BAR.match(new RegExp(`label="([^"]*${label})"`));
      assert.ok(m, `no ${label} menu`);
      assert.equal(/\\u/.test(m[1]), false, `${label} shows an escape sequence`);
    }
  });

  test('the connection readout separator is a real character', () => {
    const m = BAR.match(/conn-sep">([^<]*)<\/span>\{peerCount\}/);
    assert.ok(m);
    assert.equal(/\\u/.test(m[1]), false, 'the online readout shows a literal escape');
  });

  test('and the whole app is clean, not just the bar', () => {
    const lines = SRC.split('\n');
    const bad = [];
    lines.forEach((l, i) => {
      if (ATTR.test(l) || TEXT.test(l)) bad.push(`${i + 1}: ${l.trim().slice(0, 80)}`);
    });
    assert.deepEqual(bad, [], `these render escape sequences literally:\n${bad.join('\n')}`);
  });
});

// ============================================================================
describe('The cog and the time of day sit on the bar', () => {
  test('Settings has its own button, not only a menu entry', () => {
    assert.match(BAR, /className="btn ghost topbar-cog( topbar-wide-only)?"/);
    assert.match(BAR, /onClick=\{onOpenSettings\}/);
  });

  test('and it is still in the Session menu for anyone who looks there', () => {
    assert.match(BAR, /onSelect: onOpenSettings/);
  });

  test('the cog is labelled for a screen reader, since it is icon-only', () => {
    assert.match(BAR, /aria-label="Settings"/);
  });

  test('the time of day shows an icon and a word', () => {
    // v12.2: the emoji became an SVG icon, so it looks the same on every
    // machine at the table
    assert.match(BAR, /<Icon name=\{timeOfDayIcon\(state\.timeOfDay\)\}/);
    assert.match(BAR, /timeOfDayName\(state\.timeOfDay\)/);
  });

  test('it sits beside the map name', () => {
    const map = BAR.indexOf('className="topbar-map mono"');
    const tod = BAR.indexOf('className="topbar-tod');
    assert.ok(map > 0 && tod > map, 'the indicator is not next to the map');
  });

  test('the icon changes across the day', () => {
    const icon = get('timeOfDayIcon');
    assert.equal(new Set([0, 0.5, 0.9].map(icon)).size, 3, 'two times share an icon');
  });

  test('the word is dropped before the glyph when space is short', () => {
    const i = CSS.indexOf('.topbar-tod-label');
    assert.ok(i > 0, '.topbar-tod-label has no rule');
    assert.match(CSS.slice(i), /@media \(max-width: 1200px\)[\s\S]{0,220}\.topbar-tod-label \{ display: none/);
  });

  test('junk time values still render something', () => {
    const icon = get('timeOfDayIcon');
    assert.equal(icon(undefined), 'sun');
    assert.equal(icon(NaN), 'sun');
  });
});
