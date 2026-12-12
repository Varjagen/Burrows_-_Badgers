'use strict';
// ============================================================================
// THE SHEET FRAME: ONE SIZE, ONE ROW OF TABS, EVERY INPUT NAMED
// (v26.120, CONTRACT 11nl)
// ----------------------------------------------------------------------------
// Findings 9, 17, 18, 19 and 20 of the sheet review: `.modal { max-width:
// 560px }` beat `.csheet-modal`, so the sheet was 560px at 1440; the tab bar
// wrapped to two rows (three on a phone); the window resized and re-centred
// on every tab; targets were 21px; 30 of 41 character inputs and 72 of 84
// monster inputs had no accessible name; a toast covered the tabs on a phone.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const PC = () => A.applyLevelUp({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 3, class: 'Druid',
  classes: [{ class: 'Druid', level: 3 }], race: 'Elf', stats: { str: 8, dex: 14, con: 13, int: 10, wis: 17, cha: 10 },
  hp: { current: 19, max: 24 }, items: [{ id: 'i', name: 'Rope', qty: 1, weight: 10 }], weapons: [], spellbook: [],
  money: { gp: 10 } }, { level: 3 });
const MONSTER = () => ({ ...PC(), id: 'gob', type: 'Monster', name: 'Goblin', classes: [], class: null });
const OBJECT = () => ({ id: 'chest', type: 'Object', name: 'Chest', conditions: [], hp: { current: 5, max: 5 }, items: [] });
// v26.125: a character's Combat, Identity and GM tabs too (11nq)
const TABS = ['overview', 'resources', 'abilities', 'combat', 'spells', 'inventory', 'features', 'identity', 'biography', 'gm', 'interact'];

function render(entity, isDM, tab) {
  const noop = () => {};
  return H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: 'edit',
    campaignState: A.migrateState(A.makeDefaultState()), initialTab: tab,
    onField: noop, onRequest: noop, onHpAdjust: noop, onTempHp: noop, onMaxHp: noop });
}
const named = (n) => {
  if (n.props['aria-label'] || n.props['aria-labelledby'] || n.props.title || n.props.id) return true;
  for (let p = n.parent; p; p = p.parent) if (p.type === 'label') return true;
  return false;
};

describe('every input on the sheet has a name a screen reader can say', () => {
  for (const [kind, make] of [['character', PC], ['monster', MONSTER], ['object', OBJECT]]) {
    for (const isDM of [true, false]) {
      test(`${kind}, ${isDM ? 'GM' : 'player'}: 0 unnamed on every tab`, () => {
        const out = [];
        for (const tab of TABS) {
          const t = render(make(), isDM, tab);
          for (const n of t.root.findAll(x => typeof x.type === 'string' && ['input', 'select', 'textarea'].includes(x.type), { deep: true })) {
            if (n.props.type !== 'hidden' && !named(n)) out.push(`${tab}: ${n.type} ${n.props.placeholder || n.props.className || ''}`);
          }
          t.unmount();
        }
        assert.deepEqual(out, []);
      });
    }
  }
});

describe('the tab row', () => {
  test('is a tablist of tabs, one of them selected and in the tab order', () => {
    const t = render(PC(), true, 'abilities');
    const list = t.root.find(n => n.type === 'div' && n.props.role === 'tablist');
    const tabs = list.findAll(n => n.type === 'button' && n.props.role === 'tab');
    assert.ok(tabs.length >= 6);
    assert.deepEqual(tabs.filter(b => b.props['aria-selected']).map(b => b.props['data-tab']), ['abilities']);
    assert.deepEqual(tabs.filter(b => b.props.tabIndex === 0).map(b => b.props['data-tab']), ['abilities']);
    t.unmount();
  });
  test('the arrow keys, Home and End move along it', () => {
    // v26.123: Resources is a character's first tab (11no)
    const t = render(PC(), true, 'resources');
    const list = () => t.root.find(n => n.type === 'div' && n.props.role === 'tablist');
    const selected = () => list().findAll(n => n.props.role === 'tab' && n.props['aria-selected'])[0].props['data-tab'];
    const press = (key) => H.act(() => list().props.onKeyDown({ key, preventDefault() {}, currentTarget: { querySelector: () => null } }));
    const keys = list().findAll(n => n.props.role === 'tab').map(n => n.props['data-tab']);
    press('ArrowRight'); assert.equal(selected(), keys[1]);
    press('ArrowLeft'); assert.equal(selected(), keys[0]);
    press('ArrowLeft'); assert.equal(selected(), keys[keys.length - 1], 'wraps to the end');
    press('Home'); assert.equal(selected(), keys[0]);
    press('End'); assert.equal(selected(), keys[keys.length - 1]);
    t.unmount();
  });
});

describe('the stylesheet', () => {
  const rule = (sel) => { const m = CSS.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); return m ? m[1] : null; };
  test('the sheet is one fixed size, and .modal no longer caps it at 560px', () => {
    const r = rule('.modal.csheet-modal');
    assert.ok(r, 'no .modal.csheet-modal rule');
    assert.match(r, /width:\s*min\(1120px,\s*94vw\)/);
    assert.match(r, /max-width:\s*none/);
    assert.match(r, /height:\s*min\(820px,\s*88vh\)/);
    assert.match(rule('.modal.csheet-modal > .csheet-scroll'), /overflow-y:\s*auto/);
  });
  test('the tabs keep to one row', () => {
    assert.match(CSS, /\.csheet-tabbar\s*\{[^}]*flex-wrap:\s*nowrap/);
    assert.match(CSS, /\.csheet-tab\s*\{[^}]*white-space:\s*nowrap/);
  });
  test('32px targets on a phone or a coarse pointer', () => {
    const i = CSS.indexOf('@media (max-width: 640px), (pointer: coarse)');
    assert.ok(i > 0);
    assert.match(CSS.slice(i, i + 400), /\.csheet button[^{]*\{[^}]*min-height:\s*32px/);
  });
  test('on a phone a toast goes to the bottom while the sheet is open', () => {
    assert.match(CSS, /body:has\(\.csheet-modal\) \.toast-container\s*\{[^}]*bottom:/);
  });
});
