'use strict';
// ============================================================================
// CHARACTER CREATION (v9.61)
// ----------------------------------------------------------------------------
// Two beta reports:
//
//   * the level field was a bare `type="number"` - spinner arrows a few pixels
//     tall on a phone, and clamping on EVERY keystroke meant clearing the box
//     to type "12" snapped it to 1 the moment it was empty
//   * when the DM pre-rolled the ability pool, the six values appeared as plain
//     text: a character's abilities handed over with no moment at all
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
const { diceForTotal } = A;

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
// clicks must be wrapped in `act`, or the state update does not flush and the
// next query reads the pre-click render
const act = H.act || ((fn) => fn());
// v9.61: the builder PERSISTS its draft via `saveCreation`, and the sandbox's
// storage lives for the whole process - so a level set to 20 in one test was
// still there in the next. Clearing it makes each test independent.
const resetCreation = () => {
  try { H.get('clearCreation')?.(); } catch { /* not exported */ }
  try { H.sandbox?.localStorage?.clear?.(); } catch { /* no stub */ }
};
function builder(over = {}) {
  resetCreation();
  const created = [];
  const tree = H.renderTree(get('NewCharacterBuilder'), {
    playerName: 'Rowan', busy: false, onCancel: () => {},
    onCreate: (p) => created.push(p), onRoll: () => {}, ...over });
  const click = (node) => act(() => node.props.onClick());
  const change = (node, value) => act(() => node.props.onChange({ target: { value } }));
  const blur = (node) => act(() => node.props.onBlur());
  return { tree, created, click, change, blur,
    find: (p) => tree.root.findAll(p, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    byLabel: (s) => tree.root.findAll(n => n.props?.['aria-label'] === s, { deep: true })[0],
    text: () => textOf(tree), done: () => tree.unmount() };
}
function slot(over = {}) {
  const results = [];
  const tree = H.renderTree(get('RollSlot'), {
    label: 'Value 1', value: null, locked: false,
    onResult: (sum, raw) => results.push({ sum, raw }), ...over });
  return { tree, results,
    find: (p) => tree.root.findAll(p, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    text: () => textOf(tree), done: () => tree.unmount() };
}

// ============================================================================
describe('The level control is usable on a phone', () => {
  test('it is no longer a bare number input', () => {
    const i = SRC.indexOf('<label>Starting level</label>');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 1500);
    assert.equal(/<input type="number" min="1" max="20"/.test(block), false,
      'the native spinner is back');
  });
  test('there are real stepper buttons', () => {
    const m = builder();
    assert.ok(m.byLabel('Raise the starting level'), 'no way to step the level up');
    assert.ok(m.byLabel('Lower the starting level'));
    m.done();
  });
  test('stepping up raises the level', () => {
    const m = builder();
    m.click(m.byLabel('Raise the starting level'));
    const field = m.byLabel('Starting level');
    assert.equal(field.props.value, '2');
    m.done();
  });
  test('and stepping down lowers it', () => {
    const m = builder();
    for (let i = 0; i < 3; i++) m.click(m.byLabel('Raise the starting level'));
    m.click(m.byLabel('Lower the starting level'));
    assert.equal(m.byLabel('Starting level').props.value, '3');
    m.done();
  });
  test('it cannot go below 1', () => {
    const m = builder();
    assert.equal(m.byLabel('Lower the starting level').props.disabled, true);
    m.done();
  });
  test('nor above 20', () => {
    const m = builder();
    for (let i = 0; i < 25; i++) m.click(m.byLabel('Raise the starting level'));
    assert.equal(m.byLabel('Starting level').props.value, '20');
    assert.equal(m.byLabel('Raise the starting level').props.disabled, true);
    m.done();
  });
  test('clearing the box to type does NOT snap to 1', () => {
    // the original bug: `Number('') || 1` fired on every keystroke, so the
    // field fought anyone typing a two-digit level
    const m = builder();
    const field = m.byLabel('Starting level');
    m.change(field, '');
    assert.equal(m.byLabel('Starting level').props.value, '',
      'the field snapped back while the player was still typing');
    m.done();
  });
  test('and a two-digit level can be typed', () => {
    const m = builder();
    m.change(m.byLabel('Starting level'), '');
    m.change(m.byLabel('Starting level'), '1');
    m.change(m.byLabel('Starting level'), '12');
    assert.equal(m.byLabel('Starting level').props.value, '12');
    m.done();
  });
  test('letters are ignored', () => {
    const m = builder();
    m.change(m.byLabel('Starting level'), '1a2');
    assert.equal(m.byLabel('Starting level').props.value, '12');
    m.done();
  });
  test('an out-of-range value is clamped on COMMIT, not while typing', () => {
    const m = builder();
    m.change(m.byLabel('Starting level'), '99');
    assert.equal(m.byLabel('Starting level').props.value, '99', 'clamped mid-typing');
    m.blur(m.byLabel('Starting level'));
    assert.equal(m.byLabel('Starting level').props.value, '20');
    m.done();
  });
  test('an empty box commits to 1 rather than staying blank', () => {
    const m = builder();
    m.change(m.byLabel('Starting level'), '');
    m.blur(m.byLabel('Starting level'));
    assert.equal(m.byLabel('Starting level').props.value, '1');
    m.done();
  });
  test('it asks for a numeric keypad on a phone', () => {
    const m = builder();
    assert.equal(m.byLabel('Starting level').props.inputMode, 'numeric');
    m.done();
  });
  test('and the buttons are a tappable size', () => {
    assert.match(CSS, /\.level-step \{[^}]*min-height: 44px/);
    assert.match(CSS, /\.level-value \{[^}]*min-height: 44px/);
  });
});

// ============================================================================
describe('The DM\u2019s pre-rolled values are REVEALED, not printed', () => {
  test('a predetermined value still starts with a Roll button', () => {
    const m = slot({ value: null, reveal: 14 });
    assert.ok(m.buttons().some(b => /Roll/.test(textOf(b))),
      'the value appears with nothing to press');
    m.done();
  });
  test('and the value is not shown before rolling', () => {
    const m = slot({ value: null, reveal: 14 });
    assert.equal(/\b14\b/.test(m.text()), false, 'the number was given away');
    m.done();
  });
  test('rolling reports the HOST\u2019s number, not a fresh roll', async () => {
    const m = slot({ value: null, reveal: 14 });
    act(() => m.buttons().find(b => /Roll/.test(textOf(b))).props.onClick());
    // the animation takes several seconds; the contract is that whatever it
    // reports equals the predetermined total
    // the animation runs 700 + 3x1500 + 350 + 1550 = 7100ms; wait past it
    await new Promise(r => setTimeout(r, 8000));
    assert.equal(m.results.length, 1, 'the roll never resolved');
    assert.equal(m.results[0].sum, 14, 'the reveal invented its own number');
    m.done();
  });
  test('the dice ON SCREEN add up to the revealed total', async () => {
    // testing `diceForTotal` alone is not enough: the component could roll its
    // own dice and still report the right number, showing four faces that do
    // not match the total a player is being told
    const m = slot({ value: null, reveal: 15 });
    act(() => m.buttons().find(b => /Roll/.test(textOf(b))).props.onClick());
    await new Promise(r => setTimeout(r, 5200));   // after every die has halted
    const faces = m.find(n => typeof n.props?.className === 'string'
      && n.props.className.includes('roll-die'))
      .map(n => Number(textOf(n).trim()))
      .filter(n => Number.isFinite(n) && n >= 1 && n <= 6);
    assert.equal(faces.length, 4, `saw ${faces.length} dice faces`);
    const s = [...faces].sort((a, b) => a - b);
    assert.equal(s[1] + s[2] + s[3], 15,
      `the dice shown (${faces.join(',')}) do not make 15`);
    m.done();
  });
  test('`diceForTotal` reconstructs every total', () => {
    // an observant player checks; an animation that lies is worse than none
    for (let t = 3; t <= 18; t++) {
      const raw = diceForTotal(t);
      assert.equal(raw.length, 4, `${t} produced ${raw.length} dice`);
      for (const d of raw) assert.ok(d >= 1 && d <= 6, `${t} produced a d6 of ${d}`);
      const s = [...raw].sort((a, b) => a - b);
      assert.equal(s[1] + s[2] + s[3], t, `${t} reconstructs to ${s[1] + s[2] + s[3]}`);
    }
  });
  test('a value already revealed stays revealed', () => {
    const m = slot({ value: 14, reveal: 14 });
    assert.match(m.text(), /14/);
    isEmpty(m.buttons().filter(b => /Roll/.test(textOf(b))),
      'a revealed value asks to be rolled again');
    m.done();
  });
  test('a normal roll is unaffected', () => {
    const m = slot({ value: null, reveal: null });
    assert.ok(m.buttons().some(b => /Roll/.test(textOf(b))));
    m.done();
  });
  test('the builder passes the host value as a REVEAL, not a result', () => {
    const i = SRC.indexOf('{hostRolled ? (');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 900);
    assert.match(block, /reveal=\{v\}/, 'the host values are printed rather than revealed');
    assert.match(block, /value=\{revealed\[i\] \? v : null\}/,
      'the value is handed over before it is rolled');
  });
  test('the plain-text list is gone', () => {
    const i = SRC.indexOf('{hostRolled ? (');
    const block = SRC.slice(i, i + 900);
    assert.equal(/cc-host-roll-val/.test(block), false, 'the values are still printed');
  });
  test('assignment waits until every value is revealed', () => {
    // `allRolled` was true immediately for a host-rolled pool, so the
    // assignment table appeared before the player had revealed anything
    const i = SRC.indexOf('const allRolled = pool.every');
    assert.ok(i > 0);
    const block = SRC.slice(i, i + 400);
    assert.match(block, /!hostRolled \|\| revealed\.every\(Boolean\)/);
  });
  test('the reveals are saved, so returning does not re-roll', () => {
    assert.match(SRC, /const \[revealed, setRevealed\] = useState\(saved\.revealed/);
    assert.match(SRC, /pool, assign, revealed,/);
  });
});

// ============================================================================
describe('`diceForTotal` is honest and terminates', () => {
  test('it always returns four dice', () => {
    for (let t = 3; t <= 18; t++) assert.equal(diceForTotal(t).length, 4);
  });
  test('an out-of-range total is clamped rather than looping forever', () => {
    for (const t of [0, -5, 99, NaN, null, undefined]) {
      const raw = diceForTotal(t);
      assert.equal(raw.length, 4, `${t} produced no dice`);
      for (const d of raw) assert.ok(d >= 1 && d <= 6);
    }
  });
  test('it varies between calls, so the animation is not identical each time', () => {
    const seen = new Set();
    for (let i = 0; i < 30; i++) seen.add(diceForTotal(12).join(','));
    assert.ok(seen.size > 1, 'every reveal of the same number shows the same dice');
  });
});
