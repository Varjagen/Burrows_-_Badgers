'use strict';
// ============================================================================
// ONE MANAGER FOR EVERY FLOATING PANEL (v14.1)
// ----------------------------------------------------------------------------
// All twelve DM panels rendered `<FloatPanel style={{ right: 16, top: 80 }}>`.
// Open two and the second landed exactly on the first. No cascade, no collision
// avoidance, and `z-index: 50` flat across all of them with no raise-on-click,
// so stacking order was fixed by DOM order in DMInterface's JSX: Groups always
// covered Initiative however recently you had clicked it.
//
// `useDraggable` also kept its offset in component-local state, so dragging a
// panel aside and closing it threw the position away.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const board = (ids) => {
  const Probe = () => React.createElement(get('PanelManagerProvider'), null,
    ...ids.map(id => React.createElement(get('FloatPanel'), { key: id, id },
      React.createElement('div', { className: 'float-panel-header' }, id))));
  const tree = H.renderTree(Probe, {});
  const panels = () => tree.root.findAll(n => typeof n.type === 'string'
    && /(^|\s)float-panel(\s|$)/.test(String(n.props?.className || '')), { deep: true });
  return { tree, panels, done: () => tree.unmount() };
};

// ============================================================================
describe('New panels cascade instead of stacking', () => {
  const slot = get('cascadeSlot');

  test('the first sits at the base position', () => {
    assert.deepEqual({ ...slot(['a'], 'a') }, { right: 16, top: 80 });
  });

  test('the second is offset from it', () => {
    const s = slot(['a', 'b'], 'b');
    assert.notDeepEqual({ ...s }, { right: 16, top: 80 },
      'the second panel landed exactly on the first');
    assert.equal(s.right, 44);
    assert.equal(s.top, 108);
  });

  test('each further one steps again', () => {
    assert.equal(slot(['a', 'b', 'c'], 'c').top, 136);
  });

  test('it wraps rather than marching off a short window', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
    assert.deepEqual({ ...slot(ids, 'i') }, { right: 16, top: 80 });
  });

  test('an unknown id is placed safely', () => {
    assert.deepEqual({ ...slot([], 'ghost') }, { right: 16, top: 80 });
  });

  test('two rendered panels really do differ', () => {
    const b = board(['initiative-tracker', 'groups']);
    const [p1, p2] = b.panels();
    assert.notEqual(`${p1.props.style.right}/${p1.props.style.top}`,
      `${p2.props.style.right}/${p2.props.style.top}`);
    b.done();
  });
});

// ============================================================================
describe('Stacking follows the last click, not the JSX', () => {
  test('each panel gets its own z-index', () => {
    const b = board(['initiative-tracker', 'groups']);
    const zs = b.panels().map(p => p.props.style.zIndex);
    assert.equal(new Set(zs).size, 2, 'the z-index is still flat');
    b.done();
  });

  test('clicking the lower one raises it above', () => {
    const b = board(['initiative-tracker', 'groups']);
    const before = b.panels().map(p => p.props.style.zIndex);
    assert.ok(before[0] < before[1], 'DOM order should start as the order');
    H.act(() => { b.panels()[0].props.onPointerDown(); });
    const after = b.panels().map(p => p.props.style.zIndex);
    assert.ok(after[0] > after[1],
      'Groups still covers Initiative however recently you clicked it');
    b.done();
  });

  test('raising is idempotent', () => {
    const b = board(['a', 'b']);
    H.act(() => { b.panels()[0].props.onPointerDown(); });
    const once = b.panels().map(p => p.props.style.zIndex);
    H.act(() => { b.panels()[0].props.onPointerDown(); });
    assert.deepEqual(b.panels().map(p => p.props.style.zIndex), once);
    b.done();
  });

  test('it happens on POINTER DOWN, so a drag comes forward as it starts', () => {
    assert.match(SRC, /onPointerDown=\{\(\) => \{ if \(m && id\) m\.raise\(id\); \}\}/);
  });

  test('the flat z-index is gone from the stylesheet rule', () => {
    const i = SRC.indexOf('const PANEL_Z_BASE');
    assert.match(SRC.slice(i, i + 60), /PANEL_Z_BASE = 50/);
  });
});

// ============================================================================
describe('A moved panel remembers where it was put', () => {
  const save = get('savePanelPositions');
  const load = get('loadPanelPositions');

  test('positions round-trip through storage', () => {
    save({ groups: { dx: 120, dy: 40 } });
    assert.deepEqual({ ...load().groups }, { dx: 120, dy: 40 });
    save({});
  });

  test('a missing or corrupt store yields an empty map, not a crash', () => {
    save({});
    assert.deepEqual({ ...load() }, {});
    try { window.localStorage.setItem('bb.panels.v1', 'not json'); } catch { /* no store */ }
    assert.deepEqual({ ...load() }, {});
    save({});
  });

  test('a remembered position beats the cascade slot', () => {
    // v14.9: asserts the PRECEDENCE rather than the exact expression, which
    // gained a caller-placement case and broke this on wording alone
    assert.match(SRC, /const place = saved \|\| \(callerPlaced \? null : slot\) \|\| null;/);
  });

  test('useDraggable can start from a saved offset', () => {
    assert.match(SRC, /useState\(\(\) => opts\.initial \|\| \{ dx: 0, dy: 0 \}\)/);
  });

  test('and reports it once, on release', () => {
    // writing on every pointermove would hit storage a hundred times per drag
    assert.match(SRC, /settleRef\.current\?\.\(offsetRef\.current\);/);
    const i = SRC.indexOf('const onPointerMove = (e)');
    assert.equal(/settleRef/.test(SRC.slice(i, SRC.indexOf('const onPointerUp', i))), false,
      'the position is written mid-drag');
  });

  test('the z-order is NOT persisted', () => {
    // what was on top yesterday should not outrank what you just opened
    const i = SRC.indexOf('function savePanelPositions');
    assert.equal(/order/.test(SRC.slice(i, i + 260)), false);
  });
});

// ============================================================================
describe('Every panel is registered', () => {
  test('each FloatPanel carries an id', () => {
    // strip comment lines first: the explanation of this change quotes the old
    // `<FloatPanel style=...>` markup, and a scan of raw source counts it
    const code = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    const all = code.match(/<FloatPanel\b[^>]*/g) || [];
    const without = all.filter(t => !/\bid=/.test(t));
    assert.deepEqual(without, [], `${without.length} panels have no id`);
    assert.ok(all.length >= 14, `only ${all.length} panels found`);
  });

  test('the ids are distinct, apart from one panel in two states', () => {
    const ids = (SRC.match(/<FloatPanel id="([a-z-]+)"/g) || [])
      .map(t => t.match(/id="([a-z-]+)"/)[1]);
    const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
    // both duplicates are ONE panel rendered in two states (editing or not),
    // which should share a position; two different panels sharing one would not
    assert.deepEqual([...new Set(dupes)].sort(), ['map-manager', 'token-detail'],
      'two different panels share an id, so they would share a position');
  });

  test('the shell mounts the provider', () => {
    const i = SRC.indexOf('function DMInterface({');
    assert.match(SRC.slice(i, i + 40000), /<PanelManagerProvider>/);
  });

  test('a panel with no id still renders, outside a provider', () => {
    const tree = H.renderTree(get('FloatPanel'), {
      children: React.createElement('div', { className: 'float-panel-header' }, 'x') });
    assert.ok(JSON.stringify(tree.toJSON() ?? '').includes('float-panel'));
    tree.unmount();
  });
});

describe('The manager does not loop', () => {
  test('its methods are stable, because identity is the dependency', () => {
    // rebuilding them whenever `order` changed made the registration effect
    // re-run on every raise, which re-registered, which changed the order:
    // "Maximum update depth exceeded"
    assert.match(SRC, /const methodsRef = useRef\(null\);/);
    // v15.8 added `inDrawer`, which is also stable per render path
    assert.match(SRC, /\}, \[m, id, inDrawer\]\);/);
  });

  test('and mounting several panels settles', () => {
    const b = board(['a', 'b', 'c', 'd']);
    assert.equal(b.panels().length, 4);
    b.done();
  });
});

// ============================================================================
// THE MANAGER OVERRODE ITS OWN CALLERS (v14.9)
// ----------------------------------------------------------------------------
// `FloatPanel` merged the manager's values AFTER the caller's style:
//
//   style={{ ...style, ...place, ...drag.style, ...(z ? { zIndex: z } : {}) }}
//
// `TokenDetailPanel` sets `zIndex: 400` precisely to clear the radial menu's
// scrim at 320. It was overwritten with 50. The panel landed BEHIND the dark
// overlay, and clicks meant for it hit the scrim, whose handler closes the
// radial - so HP and Status were unusable from the DM's radial menu.
//
// `PlayerInterface` is not wrapped in the provider, so the player's radial kept
// working, which is why this read as fine in casual testing.
// ============================================================================
describe('A caller that stacks itself deliberately wins', () => {
  const React = H.React;
  const render = (panels) => {
    const tree = H.renderTree(() => React.createElement(get('PanelManagerProvider'), null,
      ...panels.map(([id, style]) => React.createElement(get('FloatPanel'), { key: id, id, style },
        React.createElement('div', { className: 'float-panel-header' }, id)))), {});
    const styles = tree.root.findAll(n => typeof n.type === 'string'
      && /(^|\s)float-panel(\s|$)/.test(String(n.props?.className || '')), { deep: true })
      .map(p => ({ ...p.props.style }));
    tree.unmount();
    return styles;
  };

  test('an explicit zIndex survives the manager', () => {
    const [s] = render([['token-detail', { left: 16, top: 80, width: 340, zIndex: 400 }]]);
    assert.equal(s.zIndex, 400, 'the manager overwrote a deliberate z-index');
  });

  test('which is what clears the radial scrim', () => {
    // the scrim is at 320; anything below it is unclickable
    const [s] = render([['token-detail', { left: 16, top: 80, zIndex: 400 }]]);
    assert.ok(s.zIndex > 320, `z-index ${s.zIndex} is under the radial overlay`);
  });

  test('a left-anchored panel is not also given a right offset', () => {
    // the cascade slot anchors from the right; applying both stretches the
    // panel across the window
    const [s] = render([['token-detail', { left: 16, top: 80, width: 340 }]]);
    assert.equal(s.right, undefined, 'the panel was given two opposing offsets');
    assert.equal(s.left, 16);
  });

  test('and keeps the top its caller asked for', () => {
    const [s] = render([['token-detail', { left: 16, top: 80 }]]);
    assert.equal(s.top, 80);
  });
});

describe('The cascade still works for the managed panels', () => {
  const React = H.React;
  const render = (panels) => {
    const tree = H.renderTree(() => React.createElement(get('PanelManagerProvider'), null,
      ...panels.map(([id, style]) => React.createElement(get('FloatPanel'), { key: id, id, style },
        React.createElement('div', { className: 'float-panel-header' }, id)))), {});
    const styles = tree.root.findAll(n => typeof n.type === 'string'
      && /(^|\s)float-panel(\s|$)/.test(String(n.props?.className || '')), { deep: true })
      .map(p => ({ ...p.props.style }));
    tree.unmount();
    return styles;
  };
  const base = { right: 16, top: 80 };

  test('two right-anchored panels still cascade', () => {
    // all twelve pass the shared right/top anchor; exempting every positioned
    // caller would have disabled the cascade entirely
    const [a, b] = render([['initiative-tracker', base], ['groups', base]]);
    assert.equal(a.right, 16);
    assert.equal(b.right, 44, 'the second panel landed on the first again');
    assert.equal(b.top, 108);
  });

  test('and still stack in order', () => {
    const [a, b] = render([['initiative-tracker', base], ['groups', base]]);
    assert.equal(a.zIndex, 50);
    assert.equal(b.zIndex, 51);
  });

  test('a panel with no style at all still gets a slot', () => {
    const [s] = render([['groups', undefined]]);
    assert.equal(s.right, 16);
    assert.equal(s.top, 80);
  });
});

describe('The real caller is wired the way the test assumes', () => {
  test('TokenDetailPanel still asks for 400 when focused', () => {
    assert.match(SRC, /focusSection \? \{ zIndex: 400 \} : \{\}/);
  });

  test('and the scrim it must clear is still at 320', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
    const m = css.match(/\.radial-overlay[^}]*z-index:\s*(\d+)/);
    assert.ok(m, 'the radial overlay has no z-index any more');
    assert.ok(Number(m[1]) < 400, `the overlay moved to ${m[1]}, above the panel`);
  });

  test('the merge reads the caller first', () => {
    assert.match(SRC, /const z = style\?\.zIndex \?\? managedZ;/);
  });
});

// ============================================================================
// SAVED POSITIONS WERE DRAG DELTAS SPREAD AS CSS (v15.0)
// ----------------------------------------------------------------------------
// `move(id, pos)` stored `offsetRef.current`, which is `{dx, dy}`, and
// `FloatPanel` spread that straight into `style`. The element received
// `dx: 120, dy: 60` - which are not CSS properties and do nothing - so the move
// survived only through the transform.
//
// And because a saved value short-circuited the cascade slot, the base silently
// reverted to the bare `right: 16, top: 80` the caller passes. The transform had
// been measured against a CASCADED base, so a panel opened third and dragged
// reopened 84px (3 x 28) from where it was left, and the drift changed with
// open order.
// ============================================================================
describe('A saved position is an absolute box', () => {
  const React = H.React;
  const KEY = 'bb.panels.v1';
  const store = (map) => {
    const ls = (H.sandbox && H.sandbox.window && H.sandbox.window.localStorage)
      || (global.window && global.window.localStorage);
    if (map === null) ls.removeItem(KEY); else ls.setItem(KEY, JSON.stringify(map));
    return ls;
  };
  const open = (ids, style = { right: 16, top: 80 }) => {
    const tree = H.renderTree(() => React.createElement(get('PanelManagerProvider'), null,
      ...ids.map(id => React.createElement(get('FloatPanel'), { key: id, id, style },
        React.createElement('div', { className: 'float-panel-header' }, id)))), {});
    const styles = tree.root.findAll(n => typeof n.type === 'string'
      && /(^|\s)float-panel(\s|$)/.test(String(n.props?.className || '')), { deep: true })
      .map(p => ({ ...p.props.style }));
    tree.unmount();
    return styles;
  };

  test('what is stored contains no dx or dy', () => {
    // `dx`/`dy` are not CSS and were being spread onto the element
    const i = SRC.indexOf('onSettle: (pos) => {');
    const block = SRC.slice(i, i + 700);
    assert.match(block, /next\.right = Number\(baseBox\.right\) - dx;/);
    assert.match(block, /next\.top = Number\(baseBox\.top\) \+ dy;/);
    assert.equal(/m\.move\(id, pos\)/.test(SRC), false, 'the raw delta is still stored');
  });

  test('a right-anchored panel moving right gets a SMALLER right offset', () => {
    // the sign is the part that is easy to get backwards
    const i = SRC.indexOf('onSettle: (pos) => {');
    assert.match(SRC.slice(i, i + 700), /a right-anchored panel moving right has LESS right offset/);
  });

  test('a stored box is restored verbatim', () => {
    store({ c: { right: -48, top: 196 } });
    const [s] = open(['c']);
    assert.equal(s.right, -48);
    assert.equal(s.top, 196);
    store(null);
  });

  test('and carries no leftover transform', () => {
    // the absolute box already includes the move; a live transform would apply
    // the same drag twice
    store({ c: { right: -48, top: 196 } });
    const [s] = open(['c']);
    assert.equal(s.transform, 'translate(0px, 0px)');
    store(null);
  });

  test('THE DRIFT: the same panel reopens identically whatever the open order', () => {
    store({ c: { right: -48, top: 196 } });
    const alone = open(['c'])[0];
    const third = open(['a', 'b', 'c'])[2];
    assert.equal(alone.right, third.right,
      `reopened ${Math.abs(alone.right - third.right)}px apart depending on open order`);
    assert.equal(alone.top, third.top);
    store(null);
  });

  test('an unsaved panel still cascades by open order', () => {
    store(null);
    const [a, b, c] = open(['a', 'b', 'c']);
    assert.equal(a.right, 16);
    assert.equal(b.right, 44);
    assert.equal(c.right, 72);
  });

  test('a saved panel keeps its box while its neighbours cascade', () => {
    store({ b: { right: 300, top: 300 } });
    const [a, b, c] = open(['a', 'b', 'c']);
    assert.equal(b.right, 300, 'the saved panel was pulled back into the cascade');
    assert.equal(a.right, 16);
    assert.equal(c.right, 72, 'the cascade skipped a slot');
    store(null);
  });

  test('the delta is no longer fed back in as a starting offset', () => {
    assert.equal(/initial: saved/.test(SRC), false,
      'a saved absolute box would be read as a drag delta');
  });

  test('useDraggable can zero its delta once it has been banked', () => {
    assert.match(SRC, /reset: \(\) => \{ offsetRef\.current = \{ dx: 0, dy: 0 \}; setOffset\(\{ dx: 0, dy: 0 \}\); \}/);
    assert.match(SRC, /dragRef\.current\?\.reset\(\);/);
  });
});
