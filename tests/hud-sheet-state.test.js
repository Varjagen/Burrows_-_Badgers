'use strict';
// ============================================================================
// THE HUD REFLECTS THE SHEET'S NEW STATES (v9.77)
// ----------------------------------------------------------------------------
// The sheet gained staged editing (v9.58/v9.71) and one-click rolls (v9.76).
// The HUD - the one surface a player always sees - knew about none of it.
//
// The consequence was not merely cosmetic: `draft` lives inside
// `EditMySheetModal`, so a player could stage six spell changes, close the
// sheet, and have them vanish with no indication anywhere that they existed.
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
  class: 'Rogue', classes: [{ class: 'Rogue', level: 5 }],
  stats: { str: 10, dex: 18, con: 14, int: 12, wis: 13, cha: 8 },
  hp: { current: 20, max: 30 }, ac: 15, speeds: { walk: 30 },
  skillProfs: {}, saveProfs: {}, items: [], weapons: [], spellbook: [],
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (ent = E()) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, entities: { pc: ent },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn table: {},
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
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
const CLEAN = { open: false, sheetMode: 'play', dirtyCount: 0, conflicts: [] };
function hud(over = {}) {
  const rolled = [];
  const opened = [];
  const tree = H.renderTree(get('StickyCombatHUD'), {
    state: world(), peerId: 'p1', entityId: 'pc',
    onRoll: (o, opts) => rolled.push({ o, opts }),
    onOpenSheet: (tab) => opened.push(tab),
    edit: CLEAN, ...over });
  const all = (p) => tree.root.findAll(p, { deep: true });
  return { tree, rolled, opened, all,
    // JSX splits text nodes, so assertions allow flexible whitespace
    text: () => textOf(tree),
    byLabel: (s) => all(n => String(n.props?.['aria-label'] || '').includes(s))[0],
    cls: (c) => all(n => String(n.props?.className || '').includes(c)),
    done: () => tree.unmount() };
}

// ============================================================================
describe('Unsaved build changes are visible', () => {
  test('a clean sheet shows no indicator', () => {
    const h = hud();
    isEmpty(h.cls('hud-edit'), 'an indicator with nothing staged');
    h.done();
  });
  test('staged changes are announced', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 3, conflicts: [] } });
    assert.match(h.text(), /3\s+unsaved\s+change/,
      'a player closing the sheet would lose them with no warning');
    h.done();
  });
  test('the count is singular for one', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 1, conflicts: [] } });
    assert.match(h.text(), /1\s+unsaved\s+change(?!\s*s)/);
    h.done();
  });
  test('and it persists after the sheet is CLOSED', () => {
    // this is the point: the draft lives in the modal, so without the HUD there
    // is no surface at all showing that unsubmitted work exists
    const h = hud({ edit: { open: false, sheetMode: 'edit', dirtyCount: 2, conflicts: [] } });
    assert.match(h.text(), /2\s+unsaved/, 'closing the sheet hides the staged changes');
    h.done();
  });
  test('it is a button that reopens the sheet', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 2, conflicts: [] } });
    const btn = h.byLabel('unsaved change');
    assert.ok(btn, 'the indicator is not actionable');
    btn.props.onClick();
    assert.equal(h.opened.length, 1, 'clicking it does not reopen the sheet');
    h.done();
  });
  test('and it opens the BUILD tab, where the changes are', () => {
    const h = hud({ edit: { open: false, sheetMode: 'edit', dirtyCount: 1, conflicts: [] } });
    h.byLabel('unsaved change').props.onClick();
    assert.equal(h.opened[0], 'build');
    h.done();
  });
  test('it is labelled for a screen reader', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 4, conflicts: [] } });
    assert.match(h.byLabel('unsaved').props['aria-label'], /4 unsaved changes/);
    h.done();
  });
});

// ============================================================================
describe('A conflict is escalated, not just counted', () => {
  test('a clash is called out', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 2, conflicts: ['spellbook'] } });
    assert.match(h.text(), /conflict/, 'a conflict looks like an ordinary unsaved change');
    h.done();
  });
  test('it is styled differently', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 2, conflicts: ['spellbook'] } });
    assert.ok(h.cls('clash').length, 'a conflict is not distinguished');
    h.done();
  });
  test('and the field is named in the tooltip', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 2, conflicts: ['spellbook'] } });
    assert.match(h.byLabel('unsaved').props.title, /spellbook/);
    h.done();
  });
  test('the wording does not blame the GM', () => {
    // v9.71: nothing here knows who changed it
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 1, conflicts: ['items'] } });
    assert.equal(/The GM changed/.test(h.byLabel('unsaved').props.title), false);
    h.done();
  });
  test('no conflict, no clash styling', () => {
    const h = hud({ edit: { open: true, sheetMode: 'edit', dirtyCount: 1, conflicts: [] } });
    isEmpty(h.cls('clash'));
    h.done();
  });
});

// ============================================================================
describe('Initiative is one tap from the HUD', () => {
  test('it is offered', () => {
    const h = hud();
    assert.ok(h.byLabel('Roll initiative'), 'the HUD offers no initiative roll');
    h.done();
  });
  test('with its modifier shown before rolling', () => {
    const h = hud();
    assert.match(h.text(), /Init\s+\+\s*4/, 'the modifier is not displayed');
    h.done();
  });
  test('and the modifier matches the roll model', () => {
    const expected = A.rollOptionsFor(world(), 'pc', { kinds: ['initiative'] })[0].modifier;
    const h = hud();
    assert.match(h.byLabel('Roll initiative').props['aria-label'],
      new RegExp(`${Math.abs(expected)}`));
    h.done();
  });
  test('it uses the SAME model as the sheet, not its own maths', () => {
    const i = SRC.indexOf('const initiativeOption =');
    assert.ok(i > 0, 'the HUD computes initiative some other way');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /rollOptionsFor\(state, entityId, \{ kinds: \['initiative'\] \}\)/);
  });
  test('clicking it rolls publicly', () => {
    const h = hud();
    h.byLabel('Roll initiative').props.onClick();
    assert.equal(h.rolled.length, 1);
    assert.equal(h.rolled[0].o.kind, 'initiative');
    assert.equal(h.rolled[0].opts.visibility, 'public');
    h.done();
  });
  test('the breakdown is in the tooltip', () => {
    const h = hud();
    assert.match(h.byLabel('Roll initiative').props.title, /DEX/);
    h.done();
  });
  test('and it is absent when no roll handler is supplied', () => {
    const h = hud({ onRoll: null });
    assert.equal(h.byLabel('Roll initiative'), undefined,
      'a control with nothing behind it');
    h.done();
  });
});

// ============================================================================
describe('The wiring', () => {
  test('the sheet reports its editing status upward', () => {
    assert.match(SRC, /onEditStatus\?\.\(\{/, 'the sheet keeps its state to itself');
    const i = SRC.indexOf('onEditStatus?.({');
    const block = SRC.slice(i, i + 300);
    for (const f of ['sheetMode', 'dirtyCount', 'conflicts']) {
      assert.match(block, new RegExp(f), `the status omits ${f}`);
    }
  });
  test('and clears it on unmount, so a stale count cannot linger', () => {
    const i = SRC.indexOf('onEditStatus?.({');
    const block = SRC.slice(i, i + 500);
    assert.match(block, /return \(\) => onEditStatus\?\.\(\{ open: false[^}]*dirtyCount: 0/,
      'closing the sheet leaves the HUD showing a count that no longer exists');
  });
  test('the interface holds the status where the HUD can read it', () => {
    assert.match(SRC, /const \[editStatus, setEditStatus\] = useState\(/);
    assert.match(SRC, /onEditStatus=\{setEditStatus\}/);
  });
  test('BOTH HUD mount sites receive it', () => {
    const sites = (SRC.match(/edit=\{editStatus\}/g) || []).length;
    assert.equal(sites, 2, `only ${sites} HUD mount site(s) get the editing state`);
  });
  test('and both receive the roll handler', () => {
    assert.equal((SRC.match(/onRoll=\{performPlayerRoll\}/g) || []).length >= 2, true);
  });
  test('the draft itself was NOT lifted out of the modal', () => {
    // only the STATUS is lifted; moving the draft would have been a far larger
    // change with 26 call sites, and the modal remains its owner
    const i = SRC.indexOf('function EditMySheetModal');
    const block = SRC.slice(i, i + 3000);
    assert.match(block, /const \[draft, setDraft\] = useState\(null\)/,
      'the draft moved, which is a much bigger change than this fix needs');
  });
});

// ============================================================================
describe('The HUD still does its old job', () => {
  test('hit points, AC and movement survive', () => {
    const h = hud();
    const t = h.text();
    assert.match(t, /20\s*\/\s*30/, 'hit points vanished');
    assert.match(t, /AC/);
    assert.match(t, /Move/);
    h.done();
  });
  test('the action pips survive', () => {
    const h = hud();
    assert.match(h.text(), /Action/);
    assert.match(h.text(), /Bonus/);
    h.done();
  });
  test('and the new rows are themed, not hard-coded', () => {
    const rule = CSS.match(/\.hud-edit-btn \{[^}]*\}/);
    assert.ok(rule, 'the indicator is unstyled');
    assert.equal(/#[0-9a-f]{6}/i.test(rule[0]), false, 'a hard-coded colour in a themed HUD');
    assert.match(rule[0], /var\(--/);
  });
  test('the initiative control is a tappable size on a phone', () => {
    assert.match(CSS, /@media \(max-width: 768px\) \{ \.hud-init \{ min-height: 34px/);
  });
});
