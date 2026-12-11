'use strict';
// ============================================================================
// STAT BLOCK TOTALS AND REACH: WORKED OUT, PRINTED, MARKED (v26.129, 11nu)
// ----------------------------------------------------------------------------
// Sheet step 4b. A stat block's saving throw and skill boxes were blank with a
// "-" placeholder, so the GM could not see what the sheet would roll without a
// printed total, nor which printed totals differ from it. Reach showed the
// typed value or a size default the rules did not use: the sheet said a Large
// creature reaches 10 ft while grapple and shove used 5.
// Now each box shows the worked-out total, a printed total that differs is
// marked with "Use N" to go back, and the sheet and the rules read one reach.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));

const GOBLIN = (o = {}) => ({ id: 'g', type: 'Monster', name: 'Goblin', size: 'Small', sizeCategory: 'Small', cr: '1/4',
  stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 }, hp: { current: 7, max: 7 }, conditions: [],
  saveBonuses: {}, skillBonuses: { Stealth: 6 }, ...o });

function block(entity, { canEdit = true } = {}) {
  const calls = [];
  const t = H.renderTree(get('StatblockEditor'), { entity, canEdit, onField: (p) => calls.push(plain(p)) });
  const cell = (key) => t.root.find(n => n.props && n.props['data-derived'] === key);
  return { t, calls, cell };
}

describe('Saving throw boxes show the worked-out total', () => {
  test('a blank box has the worked-out total as its placeholder and in its name', () => {
    const { cell } = block(GOBLIN());
    const inp = cell('save-dex').find(n => n.type === 'input');
    assert.equal(inp.props.placeholder, '+2');
    assert.equal(inp.props['aria-label'], 'DEX saving throw total, worked out +2');
    assert.equal(cell('save-dex').props['data-overridden'], 'false');
  });
  test('a printed total that differs is marked, and "Use N" clears only that one', () => {
    const { cell, calls, t } = block(GOBLIN({ saveBonuses: { dex: 6, wis: -1 } }));
    assert.equal(cell('save-dex').props['data-overridden'], 'true');
    assert.match(cell('save-dex').props.className, /\bis-override\b/);
    assert.equal(cell('save-wis').props['data-overridden'], 'false', 'a printed -1 equals the worked-out -1');
    const use = cell('save-dex').find(n => n.type === 'button');
    assert.equal(use.props['aria-label'], 'Clear the printed DEX saving throw and use the worked-out +2');
    H.act(() => use.props.onClick());
    assert.deepEqual(calls.pop(), { saveBonuses: { wis: -1 } });
    assert.equal(t.root.findAll(n => n.type === 'button' && /Clear the printed WIS/.test(n.props['aria-label'] || '')).length, 0);
  });
  test('the worked-out total includes save proficiency', () => {
    const { cell } = block(GOBLIN({ saveProfs: { dex: true }, proficiencyBonus: 2 }));
    assert.equal(cell('save-dex').find(n => n.type === 'input').props.placeholder, '+4');
  });
});

describe('Skill boxes show the worked-out total', () => {
  test('the goblin’s printed Stealth +6 is marked against the worked-out +2', () => {
    const { cell } = block(GOBLIN());
    const c = cell('skill-Stealth');
    assert.equal(c.props['data-overridden'], 'true');
    assert.equal(c.find(n => n.type === 'input').props['aria-label'], 'Stealth total, worked out +2');
    assert.match(textOf(c), /Use\s+\+2/);
    assert.equal(cell('skill-Perception').find(n => n.type === 'input').props.placeholder, '-1');
  });
  test('clearing a printed skill writes the list without it', () => {
    const { cell, calls } = block(GOBLIN({ skillBonuses: { Stealth: 6, Perception: 3 } }));
    H.act(() => cell('skill-Stealth').find(n => n.type === 'button').props.onClick());
    assert.deepEqual(calls.pop(), { skillBonuses: { Perception: 3 } });
  });
  test('a reader with no write gets the marks but no clear button', () => {
    const { cell } = block(GOBLIN(), { canEdit: false });
    assert.equal(cell('skill-Stealth').props['data-overridden'], 'true');
    assert.equal(cell('skill-Stealth').findAll(n => n.type === 'button').length, 0);
  });
});

describe('Reach: one rule for the sheet and the rules', () => {
  test('a Large creature with no printed reach reaches 5 ft on the sheet and in grapple', () => {
    const ogre = GOBLIN({ name: 'Ogre', size: 'Large', sizeCategory: 'Large', skillBonuses: {} });
    assert.equal(A.creatureReachFt(ogre), 5);
    assert.equal(A.grappleReachFt(ogre), 5);
    assert.equal(A.monsterProfile(ogre).reachFt, 5);
  });
  test('a Huge creature reaches 10 ft by default in both', () => {
    const giant = GOBLIN({ size: 'Huge', sizeCategory: 'Huge' });
    assert.equal(A.creatureReachFt(giant), 10);
    assert.equal(A.grappleReachFt(giant), 10);
  });
  test('a printed reach wins in both, and is marked on the sheet', () => {
    const dragon = GOBLIN({ size: 'Large', sizeCategory: 'Large', reach: 10 });
    assert.equal(A.grappleReachFt(dragon), 10);
    const { cell, calls } = block(dragon);
    const r = cell('reach');
    assert.equal(r.props['data-overridden'], 'true');
    assert.match(textOf(r), /printed\s+\(size gives 5\)/);
    const use = r.find(n => n.type === 'button');
    assert.equal(use.props['aria-label'], 'Clear the printed reach and use 5 ft from size');
    H.act(() => use.props.onClick());
    assert.deepEqual(calls.pop(), { reach: null });
  });
  test('the reach box shows the value the rules use, not a blank or a stale default', () => {
    const { cell } = block(GOBLIN({ size: 'Huge', sizeCategory: 'Huge' }));
    const inp = cell('reach').find(n => n.type === 'input');
    assert.equal(String(inp.props.value), '10');
    assert.equal(inp.props['aria-label'], 'Reach in feet, 10 ft from size');
    assert.equal(cell('reach').props['data-overridden'], 'false');
  });
  test('typing the size’s own reach stores no override', () => {
    const { cell, calls } = block(GOBLIN({ size: 'Large', sizeCategory: 'Large', reach: 10 }));
    const inp = () => cell('reach').find(n => n.type === 'input');
    H.act(() => inp().props.onChange({ target: { value: '5' } }));
    H.act(() => inp().props.onBlur({ target: { value: '5' } }));
    assert.deepEqual(calls.pop(), { reach: null });
    H.act(() => inp().props.onChange({ target: { value: '15' } }));
    H.act(() => inp().props.onBlur({ target: { value: '15' } }));
    assert.deepEqual(calls.pop(), { reach: 15 });
  });
});
