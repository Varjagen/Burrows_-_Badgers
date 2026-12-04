'use strict';
// ============================================================================
// THE LEFT SIDEBAR GETS TABS (v11.4)
// ----------------------------------------------------------------------------
// The right dock has been switchable between Foes, Sheet, Actions and Chat
// since v8; the left one was a fixed party list. So a player checking what they
// were carrying had to open the full character sheet and lose sight of the map.
//
// The inventory view is a GLANCE, not a second editor. `InventoryManager` is
// the sheet's full editor and needs an `onField` writer; giving the sidebar one
// would put item editing in two places, which is how two surfaces drift.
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

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0,
  hp: { current: 10, max: 10 },
  stats: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
  speeds: { walk: 30 }, money: { pp: 0, gp: 12, ep: 0, sp: 3, cp: 0 },
  items: [
    { id: 'i1', name: 'Rope', qty: 1, weight: 10 },
    { id: 'i2', name: 'Torch', qty: 5, weight: 1 },
    { id: 'i3', name: 'Longsword', qty: 1, weight: 3, equipped: true },
    { id: 'i4', name: 'Potion of Healing', qty: 1, weight: 0.5, uses: { max: 3, current: 2, per: '' } },
  ], ...o,
});
const world = (entity = PC()) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, table: {},
  entities: { [entity.id]: entity },
  tokens: { t1: { id: 't1', entityId: entity.id, mapId: 'm', x: 0, y: 0 } },
});
const mount = (props = {}) => {
  const tree = H.renderTree(get('PartySidebar'), {
    state: world(), claimedEntityId: 'pc', currentMapId: 'm', onSelectPC: () => {}, ...props });
  const tabs = () => tree.root.findAll(n => n.type === 'button'
    && /(^|\s)sidebar-tab(\s|$)/.test(String(n.props?.className || '')), { deep: true });
  const textOf = (n) => {
    if (n == null) return '';
    if (typeof n === 'string' || typeof n === 'number') return String(n);
    return (n.children || []).map(textOf).join(' ');
  };
  const body = () => tree.root.findAll(n => typeof n.type === 'string', { deep: true })
    .map(textOf).join(' ');
  return { tree, tabs, body, textOf, done: () => tree.unmount() };
};

// ============================================================================
describe('There are two tabs, and Party is the default', () => {
  test('both tabs render', () => {
    const m = mount();
    assert.equal(m.tabs().length, 2);
    m.done();
  });

  test('they are labelled Party and Inventory', () => {
    const m = mount();
    const labels = m.tabs().map(t => m.textOf(t));
    assert.match(labels[0], /Party/);
    assert.match(labels[1], /Inventory/);
    m.done();
  });

  test('the party list is what shows first', () => {
    const m = mount();
    assert.match(m.body(), /Wren/, 'the sidebar no longer opens on the party');
    m.done();
  });

  test('the tabs are a real tablist for a screen reader', () => {
    const m = mount();
    for (const t of m.tabs()) {
      assert.equal(t.props.role, 'tab');
      assert.equal(typeof t.props['aria-selected'], 'boolean');
    }
    assert.equal(m.tabs()[0].props['aria-selected'], true);
    m.done();
  });
});

describe('Switching to Inventory shows what you carry', () => {
  const inventory = () => {
    const m = mount();
    H.act(() => { m.tabs()[1].props.onClick(); });
    return m;
  };

  test('the items are listed', () => {
    const m = inventory();
    const b = m.body();
    assert.match(b, /Rope/);
    assert.match(b, /Torch/);
    m.done();
  });

  test('equipped items are separated from carried ones', () => {
    const m = inventory();
    const b = m.body();
    assert.match(b, /Equipped/);
    assert.match(b, /Carried/);
    m.done();
  });

  test('a stack shows its quantity', () => {
    const m = inventory();
    assert.match(m.body(), /5/);
    m.done();
  });

  test('a limited-use item shows what is left', () => {
    const m = inventory();
    const b = m.body();
    assert.ok(b.includes('2') && b.includes('3'), 'the remaining uses are not shown');
    m.done();
  });

  test('weight is summarised', () => {
    const m = inventory();
    assert.match(m.body(), /lb/);
    m.done();
  });

  // v11.7: money is a row of COUNTERS now, one per denomination, rather than a
  // summary of only the coins held. A zero should read as zero.
  test('every denomination has a counter', () => {
    const m = inventory();
    const coins = m.tree.root.findAll(n => typeof n.type === 'string'
      && /(^|\s)inv-coin(\s|$)/.test(String(n.props?.className || '').replace(/coin-\w+/g, '')), { deep: true });
    assert.equal(coins.length, 5, `expected five coin counters, got ${coins.length}`);
    m.done();
  });

  test('the amounts are shown', () => {
    const m = inventory();
    const b = m.body();
    assert.match(b, /GP/);
    assert.match(b, /12/);
    m.done();
  });

  test('a denomination the player has none of shows a zero, dimmed', () => {
    const m = inventory();
    const zero = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('is-zero'), { deep: true });
    assert.ok(zero.length > 0, 'an empty purse is indistinguishable from a missing one');
    m.done();
  });

  test('and switching back returns to the party', () => {
    const m = inventory();
    H.act(() => { m.tabs()[0].props.onClick(); });
    assert.match(m.body(), /Wren/);
    m.done();
  });
});

describe('The awkward cases', () => {
  test('a player with no items is told so, not shown an empty box', () => {
    const m = mount({ state: world(PC({ items: [] })) });
    H.act(() => { m.tabs()[1].props.onClick(); });
    assert.match(m.body(), /Carrying nothing/);
    m.done();
  });

  test('a player with no character cannot open the tab', () => {
    const m = mount({ claimedEntityId: null });
    assert.equal(m.tabs()[1].props.disabled, true,
      'the tab opens onto nothing');
    m.done();
  });

  test('and the party tab still works for them', () => {
    const m = mount({ claimedEntityId: null });
    assert.equal(m.tabs()[0].props.disabled, undefined);
    m.done();
  });

  test('being over capacity is flagged', () => {
    // a heavy pack should be visible without opening the sheet
    const heavy = PC({ items: [{ id: 'h', name: 'Anvil', qty: 40, weight: 50 }] });
    const m = mount({ state: world(heavy) });
    H.act(() => { m.tabs()[1].props.onClick(); });
    const over = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('over'), { deep: true });
    assert.ok(over.length > 0, 'an overloaded character looks the same as a light one');
    m.done();
  });

  test('an item with no name still renders a row', () => {
    const m = mount({ state: world(PC({ items: [{ id: 'x', qty: 1 }] })) });
    H.act(() => { m.tabs()[1].props.onClick(); });
    assert.match(m.body(), /Unnamed item/);
    m.done();
  });
});

describe('It reads; it does not become a second editor', () => {
  test('the sidebar is not given an onField writer', () => {
    // v16.8: bounded by the function, and comment-stripped - the note
    // explaining WHY the sidebar has no writer names the prop
    const i = SRC.indexOf('function PartyInventoryView');
    let inBlock = false;
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10))
      .split('\n').filter((l) => {
        const t = l.trim();
        if (inBlock) { if (t.includes('*/')) inBlock = false; return false; }
        if (t.startsWith('//')) return false;
        if (t.startsWith('{/*') || t.startsWith('/*')) {
          if (!t.includes('*/')) inBlock = true;
          return false;
        }
        return true;
      }).join('\n');
    assert.equal(/onField/.test(block), false,
      'item editing now lives in two places, which is how two surfaces drift');
  });

  test('it points the player at the sheet instead', () => {
    const m = mount();
    H.act(() => { m.tabs()[1].props.onClick(); });
    assert.match(m.body(), /character sheet/i);
    m.done();
  });

  test('the full InventoryManager is still mounted only on the sheet', () => {
    assert.equal((SRC.match(/<InventoryManager/g) || []).length, 1);
  });

  test('the tabs are styled like the right dock, not invented afresh', () => {
    assert.match(CSS, /\.sidebar-tab \{/);
    assert.match(CSS, /\.sidebar-tab\.active \{/);
    for (const cls of ['.inv-row', '.inv-summary', '.inv-head']) {
      assert.ok(CSS.includes(`${cls} {`), `${cls} has no rule`);
    }
  });
});
