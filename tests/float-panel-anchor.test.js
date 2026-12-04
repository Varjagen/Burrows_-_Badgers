'use strict';
// ============================================================================
// FLOATING PANELS NEED AN ANCHOR (v9.69)
// ----------------------------------------------------------------------------
// The Initiative button "did nothing". The state updated and `PlayerInitiative`
// mounted - the v9.57 test asserting the component exists passed throughout.
//
// `FloatPanel` is `position: absolute`, and `.init-float` defined only width and
// max-height. With no `top` / `left` / `right`, the panel was laid out at the
// container's origin and clipped by `.canvas-container`'s `overflow: hidden`.
//
// It was the ONLY FloatPanel in the app without a position: the other twelve
// all pass `style={{ right: 16, top: 80, ... }}`. That is the check this file
// generalises - a mounted component is not a visible one.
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
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], spellSlotsUsed: {}, handsTotal: 2,
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const state = () => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E() },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, blockZones: {}, rollModifiers: [], terrainZones: {},
  lights: {}, scheduledEffects: [], correctionLog: [], turnEnd: null,
  initiative: { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', roll: 15 }] },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
});
function textOf(node) {
  const out = [];
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.children) walk(x.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}
function mount() {
  const tree = H.renderTree(get('PlayerInterface'), {
    state: state(), dispatch: () => {}, myPeerId: 'p1', playerName: 'Rowan',
    sync: { sendPlayerAction: () => true, sendIntent: () => true, connected: true },
    syncStatus: 'live', onLogout: () => {}, roomCode: 'ABCD', toast: () => {},
    settings: {}, onSettingsChange: () => {}, onOpenSettings: () => {},
    showSettings: false, onCloseSettings: () => {} });
  const buttons = () => tree.root.findAll(n => n.type === 'button', { deep: true });
  return { tree, buttons,
    byText: (s) => buttons().find(b => textOf(b).includes(s)),
    find: (p) => tree.root.findAll(p, { deep: true }),
    done: () => tree.unmount() };
}
// A panel is visible only if it is anchored: a vertical AND a horizontal edge.
const isAnchored = (style = {}) => {
  const v = style.top != null || style.bottom != null;
  const h = style.left != null || style.right != null;
  return v && h;
};

// ============================================================================
describe('The Initiative panel is actually visible', () => {
  test('the button still mounts the component (the v9.57 test, kept)', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    assert.equal(m.tree.root.findAllByType(get('PlayerInitiative'), { deep: true }).length, 1);
    m.done();
  });
  test('and the panel it lives in has a viewport anchor', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    const panel = m.find(n => typeof n.type === 'function'
      && n.type.name === 'FloatPanel'
      && String(n.props?.className || '').includes('init-float'))[0];
    assert.ok(panel, 'the Initiative panel is not a FloatPanel any more');
    assert.ok(isAnchored(panel.props.style || {}),
      'the panel has no top/right - it renders at the container origin and is clipped');
    m.done();
  });
  test('the anchor matches the other floating panels', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    const panel = m.find(n => typeof n.type === 'function' && n.type.name === 'FloatPanel'
      && String(n.props?.className || '').includes('init-float'))[0];
    assert.equal(panel.props.style.top, 80);
    assert.equal(panel.props.style.right, 16);
    m.done();
  });
  test('the rendered element carries the position', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    const el = m.find(n => typeof n.props?.className === 'string'
      && n.props.className.includes('init-float') && typeof n.type === 'string')[0];
    assert.ok(el, 'no rendered element for the panel');
    assert.ok(isAnchored(el.props.style || {}),
      'the style never reaches the DOM element');
    m.done();
  });
  test('it keeps its dialog semantics', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    const dlg = m.find(n => n.props?.role === 'dialog'
      && n.props?.['aria-label'] === 'Initiative')[0];
    assert.ok(dlg, 'the panel is no longer announced as a dialog');
    m.done();
  });
  test('toggling still closes it', () => {
    const m = mount();
    m.byText('Initiative').props.onClick();
    assert.equal(m.tree.root.findAllByType(get('PlayerInitiative'), { deep: true }).length, 1);
    m.byText('Initiative').props.onClick();
    assert.equal(m.tree.root.findAllByType(get('PlayerInitiative'), { deep: true }).length, 0);
    m.done();
  });
});

// ============================================================================
describe('EVERY floating panel is anchored', () => {
  // the general rule: `FloatPanel` is `position: absolute` inside a container
  // with `overflow: hidden`, so one without a position is invisible while
  // mounting perfectly happily
  test('no `<FloatPanel>` is rendered without a position', () => {
    const orphans = [];
    // comment lines mention `<FloatPanel>` while explaining it - the same trap
    // as the `raw.money` assertion in v9.59
    const CODE = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    for (const m of CODE.matchAll(/<FloatPanel(\s[^>]*)?>/g)) {
      const attrs = m[1] || '';
      const line = CODE.slice(0, m.index).split('\n').length;
      const hasInline = /style=\{\{[^}]*\b(top|bottom)\b/.test(attrs)
        && /style=\{\{[^}]*\b(left|right)\b/.test(attrs);
      if (hasInline) continue;
      // otherwise its class must be positioned in the stylesheet
      const cls = (attrs.match(/className="([a-z0-9 _-]+)"/i) || [])[1];
      const styled = cls && cls.split(/\s+/).some(c => {
        const rule = CSS.match(new RegExp(`\\.${c}\\s*\\{[^}]*\\}`));
        return rule && /\b(top|bottom)\s*:/.test(rule[0]) && /\b(left|right)\s*:/.test(rule[0]);
      });
      if (!styled) orphans.push(`line ${line}${cls ? ` (.${cls})` : ''}`);
    }
    isEmpty(orphans, `FloatPanel(s) with no anchor, which render clipped:\n  ${orphans.join('\n  ')}`);
  });
  test('the base class really is absolutely positioned', () => {
    const rule = CSS.match(/\.float-panel \{[^}]*\}/);
    assert.ok(rule, 'the float-panel rule moved');
    assert.match(rule[0], /position: absolute/,
      'if this becomes static or relative, the anchor rule above can be relaxed');
  });
  test('and its container clips', () => {
    const rule = CSS.match(/\.canvas-container[^{]*\{[^}]*\}/);
    if (rule) {
      assert.match(rule[0], /overflow: hidden/,
        'the clipping that made this invisible is what the anchors defend against');
    }
  });
});

// ============================================================================
describe('It survives a narrow screen', () => {
  test('a phone-width rule keeps the panel on screen', () => {
    assert.match(CSS, /@media \(max-width: 480px\) \{\s*\.init-float \{[^}]*left: 8px[^}]*right: 8px/,
      'a 300px panel anchored 16px from the right can sit part-way off a phone');
  });
  test('and gives it a height it can scroll within', () => {
    const narrow = CSS.slice(CSS.indexOf('@media (max-width: 480px)'));
    assert.match(narrow, /max-height: 60vh/);
    assert.match(CSS, /\.init-float \.float-panel-body \{ overflow: auto; \}/);
  });
  test('the shared max-width guard still applies', () => {
    assert.match(CSS, /\.float-panel \{ max-width: calc\(100vw - 16px\); \}/,
      'the existing narrow-screen guard for all panels was removed');
  });
});
