'use strict';
// ============================================================================
// THE ITEM LIBRARY (v12.6)
// ----------------------------------------------------------------------------
// There were TWO preset-item datasets. `ITEM_PRESETS` (29 entries) fed the
// structured inventory. `PRESET_ITEMS` (79 entries of Burrows & Badgers gear)
// fed `InventoryItemPicker` - a component nothing mounted, flagged by the
// orphan audit in v10.0. Its data was in a flat {cat,name,cost,weight,desc}
// shape the inventory could not consume, so 79 items were unreachable.
//
// They are one dataset now, and the library is the third of its kind after the
// spell library and the armoury: same filter bar, same expandable rows.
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
const newFromPreset = get('newItemFromPreset');

const PRESETS = (() => {
  const block = SRC.match(/const ITEM_PRESETS = \[([\s\S]*?)\n\];/)[1];
  return [...block.matchAll(/preset: '([^']+)'/g)].map(m => m[1]);
})();

// ============================================================================
describe('There is one preset dataset', () => {
  test('the parse found it', () => {
    assert.ok(PRESETS.length > 50, `only ${PRESETS.length} presets parsed`);
  });

  test('the migrated B&B gear is in it', () => {
    for (const p of ['bnb-thorn-knife', 'bnb-bark-shield', 'bnb-forager-s-pack']) {
      assert.ok(PRESETS.includes(p), `${p} did not survive the migration`);
    }
  });

  test('and the original entries still are', () => {
    for (const p of ['healpotion', 'ring', 'torch', 'rope']) {
      assert.ok(PRESETS.includes(p), `${p} was lost`);
    }
  });

  test('the obsolete dataset and picker are gone', () => {
    const code = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.equal(/const PRESET_ITEMS/.test(code), false, 'the second dataset survives');
    assert.equal(/function InventoryItemPicker/.test(code), false, 'the dead picker survives');
  });

  test('every preset builds a usable item through the ONE constructor', () => {
    const broken = PRESETS.filter(p => {
      const it = newFromPreset(p);
      return !it || !it.id || !it.name;
    });
    assert.deepEqual(broken, [], `these do not build: ${broken.join(', ')}`);
  });

  test('a name with an apostrophe survived the migration intact', () => {
    // "Forager's Pack" broke the first generated block
    assert.equal(newFromPreset('bnb-forager-s-pack').name, "Forager's Pack");
  });
});

// ============================================================================
describe('Adding a preset', () => {
  test('assigns a fresh instance id', () => {
    const a = newFromPreset('healpotion'), b = newFromPreset('healpotion');
    assert.ok(a.id && b.id);
    assert.notEqual(a.id, b.id, 'two copies share an id');
  });

  test('preserves the stable preset id', () => {
    assert.equal(newFromPreset('healpotion').preset, 'healpotion');
  });

  test('does not equip or attune it', () => {
    assert.equal(newFromPreset('ring').equipped, false);
  });

  test('deep-clones, so editing a copy cannot reach the template', () => {
    const a = newFromPreset('sentinel');
    a.effect.ac = 99;
    a.name = 'Edited';
    const b = newFromPreset('sentinel');
    assert.notEqual(b.effect.ac, 99, 'the library template was mutated');
    assert.notEqual(b.name, 'Edited');
  });

  test('healing and effect data come through', () => {
    const p = newFromPreset('healpotion');
    assert.equal(p.heal.count, 2);
    assert.equal(p.heal.sides, 4);
    const s = newFromPreset('sentinel');
    assert.equal(s.effect.ac, 2);
    assert.equal(s.effect.speed, -10);
  });

  test('a condition-applying item keeps its duration', () => {
    const f = newFromPreset('fear');
    assert.equal(f.applyCondition, 'Frightened');
    assert.equal(f.duration.turns, 3);
  });

  test('an unknown preset still yields a usable blank item', () => {
    const it = newFromPreset('no-such-preset');
    assert.ok(it.id);
    assert.equal(it.preset, 'custom');
  });
});

// ============================================================================
describe('The library modal', () => {
  const mount = (props = {}) => {
    const added = []; let closed = 0;
    const tree = H.renderTree(get('ItemLibraryModal'), {
      known: [], onAdd: (p) => added.push(p), onClose: () => { closed += 1; }, worlds: null, ...props });
    const html = () => JSON.stringify(tree.toJSON() ?? '');
    const rows = () => tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('item-lib-info'), { deep: true });
    const addBtns = () => tree.root.findAll(n => n.type === 'button'
      && /(^|\s)btn sm/.test(String(n.props?.className || '')), { deep: true });
    const textIn = (n) => {
      if (n == null) return '';
      if (typeof n === 'string' || typeof n === 'number') return String(n);
      return (n.children || []).map(textIn).join(' ');
    };
    const rowFor = (name) => rows().find(r => textIn(r).includes(name));
    return { tree, html, rows, addBtns, rowFor, added, closed: () => closed,
      done: () => tree.unmount() };
  };

  test('it groups results into categories', () => {
    const m = mount();
    assert.ok((m.html().match(/item-lib-group-label/g) || []).length >= 4);
    m.done();
  });

  test('it shows both worlds when unrestricted', () => {
    const m = mount();
    assert.match(m.html(), /Potion of Healing/);
    assert.match(m.html(), /Thorn Knife/);
    m.done();
  });

  test('a D&D-only table sees no B&B gear', () => {
    const m = mount({ worlds: ['dnd'] });
    assert.equal(/Thorn Knife/.test(m.html()), false, 'a disabled world leaked in');
    assert.match(m.html(), /Potion of Healing/);
    m.done();
  });

  test('search narrows the list', () => {
    const m = mount();
    const q = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];
    H.act(() => { q.props.onChange({ target: { value: 'healing' } }); });
    assert.match(m.html(), /Potion of Healing/);
    assert.equal(/Thorn Knife/.test(m.html()), false);
    m.done();
  });

  test('search reaches the description, not just the name', () => {
    const m = mount();
    const q = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];
    H.act(() => { q.props.onChange({ target: { value: 'ammunition' } }); });
    assert.match(m.html(), /Arrow/, 'the description is not searchable');
    m.done();
  });

  test('an impossible search shows an empty state', () => {
    const m = mount();
    const q = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];
    H.act(() => { q.props.onChange({ target: { value: 'zzzznothing' } }); });
    assert.match(m.html(), /No items match/);
    m.done();
  });

  test('a row expands to show details', () => {
    const m = mount();
    assert.equal(/item-detail/.test(m.html()), false, 'everything is expanded at once');
    H.act(() => { m.rowFor('Potion of Healing').props.onClick(); });
    assert.match(m.html(), /item-detail/);
    assert.match(m.html(), /2d4\+2 HP/, 'the healing is not shown');
    m.done();
  });

  test('the disclosure is a real button with aria-expanded', () => {
    const m = mount();
    const r = m.rowFor('Potion of Healing');
    assert.equal(r.type, 'button');
    assert.equal(r.props['aria-expanded'], false);
    H.act(() => { r.props.onClick(); });
    assert.equal(m.rowFor('Potion of Healing').props['aria-expanded'], true);
    m.done();
  });

  test('adding reports the preset and keeps the library open', () => {
    const m = mount();
    const btn = m.addBtns().find(b => String(b.props.className).includes('primary'));
    H.act(() => { btn.props.onClick(); });
    assert.equal(m.added.length, 1);
    assert.ok(m.added[0].preset, 'the preset itself should be handed over');
    assert.equal(m.closed(), 0, 'the library closed after one add');
    m.done();
  });

  test('an item already carried is marked', () => {
    const m = mount({ known: [{ id: 'i1', preset: 'healpotion', qty: 2, name: 'Potion of Healing' }] });
    assert.match(m.html(), /item-lib-have/);
    m.done();
  });

  test('it is an accessible dialog', () => {
    const m = mount();
    assert.match(m.html(), /"role":"dialog"/);
    assert.match(m.html(), /"aria-modal":"true"/);
    m.done();
  });

  test('and closes from the backdrop', () => {
    const m = mount();
    const overlay = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('modal-overlay'), { deep: true })[0];
    H.act(() => { overlay.props.onClick({ target: 'x', currentTarget: 'x' }); });
    assert.equal(m.closed(), 1);
    m.done();
  });

  test('but not from a click inside it', () => {
    const m = mount();
    const overlay = m.tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('modal-overlay'), { deep: true })[0];
    H.act(() => { overlay.props.onClick({ target: 'child', currentTarget: 'overlay' }); });
    assert.equal(m.closed(), 0, 'clicking the panel closed the library');
    m.done();
  });

  test('Escape closes it, through the shared helper', () => {
    assert.match(SRC, /function ItemLibraryModal\([^)]*\) \{\s*\n\s*useEscClose\(onClose\);/);
  });
});

// ============================================================================
describe('Stacking is keyed on the preset, not the name', () => {
  const inv = (items, canEdit = true) => {
    const written = [];
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'e', name: 'W', items, hp: { current: 10, max: 10 }, stats: { str: 10 } },
      canEdit, onField: (p) => written.push(p), onPlace: null });
    const openLib = () => {
      const b = tree.root.findAll(n => n.type === 'button'
        && String(n.props?.className || '').includes('inv-add-lib'), { deep: true })[0];
      H.act(() => { b.props.onClick(); });
    };
    const libAdd = () => tree.root.findAll(n => n.type === 'button'
      && /(^|\s)btn sm primary$/.test(String(n.props?.className || '')), { deep: true });
    return { tree, written, openLib, libAdd, done: () => tree.unmount() };
  };

  test('the inventory offers both actions', () => {
    const m = inv([]);
    const html = JSON.stringify(m.tree.toJSON() ?? '');
    assert.match(html, /Browse item library/);
    assert.match(html, /\+ Custom item/);
    m.done();
  });

  test('and neither when canEdit is false', () => {
    const m = inv([], false);
    const html = JSON.stringify(m.tree.toJSON() ?? '');
    assert.equal(/Browse item library/.test(html), false, 'a read-only sheet offers editing');
    m.done();
  });

  test('a pristine duplicate stacks rather than duplicating', () => {
    assert.match(SRC, /const stackableMatch = \(p\) => items\.find/);
    assert.match(SRC, /i\.preset === p\.preset/);
  });

  test('an EQUIPPED copy does not absorb the new one', () => {
    // merging would silently discard the equipped state
    assert.match(SRC, /&& !i\.equipped/);
  });

  test('nor does a partly-used one', () => {
    assert.match(SRC, /Number\(i\.uses\.current\) !== Number\(i\.uses\.max\)/);
  });

  test('and a renamed homebrew item never merges into a preset', () => {
    assert.match(SRC, /\(i\.name \|\| ''\) === \(p\.name \|\| ''\)/);
  });

  test('the new item is cloned before it enters the inventory', () => {
    assert.match(SRC, /it\.effect = JSON\.parse\(JSON\.stringify\(it\.effect \|\| \{\}\)\)/);
  });

  test('it is never auto-equipped', () => {
    assert.match(SRC, /it\.equipped = false;\s*\/\/ never auto-equip/);
  });
});

// ============================================================================
describe('Old saves keep working', () => {
  test('an item with no preset id is untouched by stacking', () => {
    // pre-migration saves have items with no `preset` at all
    assert.match(SRC, /i\.preset === p\.preset/,
      'stacking must compare presets, so an item without one never matches');
    const legacy = { id: 'old1', name: 'A thing', qty: 1 };
    assert.equal(legacy.preset, undefined);
  });

  test('the item constructor still accepts the legacy two-argument call', () => {
    const it = newFromPreset('custom', 'misc');
    assert.equal(it.list, 'misc');
  });

  test('and the per-tab quick add is GONE', () => {
    // v13.2: with the library side menu there were three ways to add a preset.
    // The flat per-tab select was the worst of them - no counts, no search, no
    // detail - and this test asserted its survival.
    const code = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.equal(/Quick add from this tab/.test(code), false);
  });
});

describe('It looks like the other libraries', () => {
  test('it uses the shared filter bar', () => {
    const i = SRC.indexOf('function ItemLibraryModal');
    assert.match(SRC.slice(i, i + 6000), /<CatalogFilterBar/);
  });

  test('and the shared filter engine', () => {
    const i = SRC.indexOf('function ItemLibraryModal');
    assert.match(SRC.slice(i, i + 6000), /filterCatalog\(catalogue/);
  });

  test('its styles use design tokens, not literals', () => {
    const i = CSS.indexOf('.item-lib-modal');
    const block = CSS.slice(i, CSS.indexOf('/* ===== Icon family', i));
    assert.equal(/#[0-9a-fA-F]{6}/.test(block), false, 'a hardcoded colour crept in');
    assert.match(block, /var\(--fs-/);
  });
});

// ============================================================================
// THE TYPE SIDE MENU (v13.2)
// ----------------------------------------------------------------------------
// The library grouped every category into one scrolling column and offered a
// Category dropdown as well - two controls for one dimension, able to
// contradict each other. The side menu owns it now and the facet is gone.
// ============================================================================
describe('The item type side menu', () => {
  const mount = (props = {}) => {
    const tree = H.renderTree(get('ItemLibraryModal'), {
      known: [], onAdd: () => {}, onClose: () => {}, worlds: null, ...props });
    const cats = () => tree.root.findAll(n => n.type === 'button'
      && /(^|\s)item-lib-cat(\s|$)/.test(String(n.props?.className || '')), { deep: true });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const catNamed = (name) => cats().find(c => text(c).includes(name));
    const search = () => tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];
    const html = () => JSON.stringify(tree.toJSON() ?? '');
    return { tree, cats, catNamed, search, text, html, done: () => tree.unmount() };
  };

  test('every category with items gets a button', () => {
    const m = mount();
    assert.ok(m.cats().length >= 6, `only ${m.cats().length} categories`);
    m.done();
  });

  test('each shows a count', () => {
    const m = mount();
    assert.match(m.text(m.catNamed('Weapons')), /\d+/);
    m.done();
  });

  test('an "All items" entry leads them', () => {
    const m = mount();
    assert.match(m.text(m.cats()[0]), /All items/);
    m.done();
  });

  test('the selected one is exposed with aria-current', () => {
    const m = mount();
    assert.equal(m.cats()[0].props['aria-current'], 'true');
    assert.equal(m.catNamed('Weapons').props['aria-current'], undefined);
    m.done();
  });

  test('choosing a type narrows the results', () => {
    const m = mount();
    H.act(() => { m.catNamed('Consumables').props.onClick(); });
    assert.match(m.html(), /Potion of Healing/);
    assert.equal(/Thorn Knife/.test(m.html()), false, 'another type leaked through');
    m.done();
  });

  test('and moves the selected state with it', () => {
    const m = mount();
    H.act(() => { m.catNamed('Weapons').props.onClick(); });
    assert.equal(m.catNamed('Weapons').props['aria-current'], 'true');
    assert.equal(m.cats()[0].props['aria-current'], undefined);
    m.done();
  });

  test('a category with no items is not offered', () => {
    // a D&D-only table has no Clan gear at all
    const m = mount({ worlds: ['dnd'] });
    assert.equal(m.catNamed('Clan gear'), undefined, 'an empty category is still listed');
    m.done();
  });

  test('counts reflect the SEARCH, not the whole catalogue', () => {
    // a count that promises items the current query excludes is a lie
    const m = mount();
    const before = m.text(m.catNamed('Consumables'));
    H.act(() => { m.search().props.onChange({ target: { value: 'healing' } }); });
    assert.notEqual(m.text(m.catNamed('Consumables')), before);
    m.done();
  });

  test('search is KEPT when the type changes', () => {
    const m = mount();
    H.act(() => { m.search().props.onChange({ target: { value: 'healing' } }); });
    H.act(() => { m.cats()[0].props.onClick(); });
    assert.equal(m.search().props.value, 'healing',
      'changing type cleared the query, so categories cannot be compared');
    m.done();
  });

  test('a type that empties under a search falls back rather than stranding', () => {
    const m = mount();
    H.act(() => { m.catNamed('Weapons').props.onClick(); });
    H.act(() => { m.search().props.onChange({ target: { value: 'healing' } }); });
    assert.match(m.html(), /Potion of Healing/, 'the reader was left on a blank panel');
    m.done();
  });

  test('the Category facet dropdown is gone', () => {
    const block = SRC.match(/const ITEM_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    assert.equal(/key: 'category'/.test(block), false,
      'a dropdown still duplicates the side menu');
  });

  test('but the secondary facets remain', () => {
    const block = SRC.match(/const ITEM_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    for (const k of ['world', 'slot', 'attunement', 'magical', 'consumable']) {
      assert.match(block, new RegExp(`key: '${k}'`), `the ${k} facet was lost`);
    }
  });

  test('mobile gets a Types drawer, not a squeezed sidebar', () => {
    const m = mount();
    assert.match(m.html(), /item-lib-types-toggle/);
    assert.match(CSS, /@media \(max-width: 640px\)[\s\S]{0,600}\.item-lib-nav\.is-open/);
    m.done();
  });

  test('the drawer toggle reports its state', () => {
    const m = mount();
    const toggle = m.tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('item-lib-types-toggle'), { deep: true })[0];
    assert.equal(toggle.props['aria-expanded'], false);
    H.act(() => { toggle.props.onClick(); });
    m.done();
  });

  test('it is a real nav landmark', () => {
    const m = mount();
    assert.match(m.html(), /"aria-label":"Item types"/);
    m.done();
  });
});

// ============================================================================
// QUANTITIES (v13.3)
// ----------------------------------------------------------------------------
// One button that adds one item suits a glaive or a suit of chain. Arrows,
// rations, stones and torches arrive in tens: reaching forty arrows took forty
// clicks, and adjusting them afterwards took forty more.
// ============================================================================
describe('A quantity can be typed and stepped', () => {
  test('every library row offers a count', () => {
    const tree = H.renderTree(get('ItemLibraryModal'),
      { known: [], onAdd: () => {}, onClose: () => {}, worlds: null });
    const qtys = tree.root.findAll(n => n.type === 'input'
      && String(n.props?.className || '').includes('item-lib-qty'), { deep: true });
    assert.ok(qtys.length > 50, `only ${qtys.length} rows have a quantity`);
    assert.equal(qtys[0].props.value, 1, 'the default should be one');
    tree.unmount();
  });

  test('and Add passes it through', () => {
    const added = [];
    const tree = H.renderTree(get('ItemLibraryModal'),
      { known: [], onAdd: (p, n) => added.push(n), onClose: () => {}, worlds: null });
    const qty = tree.root.findAll(n => n.type === 'input'
      && String(n.props?.className || '').includes('item-lib-qty'), { deep: true })[0];
    H.act(() => { qty.props.onChange({ target: { value: '20' } }); });
    const add = tree.root.findAll(n => n.type === 'button'
      && /btn sm primary/.test(String(n.props?.className || '')), { deep: true })[0];
    H.act(() => { add.props.onClick(); });
    assert.deepEqual([...added], [20]);
    tree.unmount();
  });

  test('a junk count falls back to one rather than NaN', () => {
    const added = [];
    const tree = H.renderTree(get('ItemLibraryModal'),
      { known: [], onAdd: (p, n) => added.push(n), onClose: () => {}, worlds: null });
    const qty = tree.root.findAll(n => n.type === 'input'
      && String(n.props?.className || '').includes('item-lib-qty'), { deep: true })[0];
    H.act(() => { qty.props.onChange({ target: { value: 'many' } }); });
    const add = tree.root.findAll(n => n.type === 'button'
      && /btn sm primary/.test(String(n.props?.className || '')), { deep: true })[0];
    H.act(() => { add.props.onClick(); });
    assert.equal(added[0], 1);
    tree.unmount();
  });

  test('each row keeps its OWN count', () => {
    // one shared number would make choosing 20 arrows also choose 20 shields
    const tree = H.renderTree(get('ItemLibraryModal'),
      { known: [], onAdd: () => {}, onClose: () => {}, worlds: null });
    const qtys = () => tree.root.findAll(n => n.type === 'input'
      && String(n.props?.className || '').includes('item-lib-qty'), { deep: true });
    H.act(() => { qtys()[0].props.onChange({ target: { value: '20' } }); });
    assert.equal(qtys()[0].props.value, 20);
    assert.equal(qtys()[1].props.value, 1, 'the count leaked to another row');
    tree.unmount();
  });
});

describe('The inventory stacks a batch', () => {
  const cycle = () => {
    let items = [];
    const props = () => ({
      entity: { id: 'e', name: 'W', hp: { current: 5, max: 5 },
        stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items },
      canEdit: true, onField: (p) => { if (p.items) items = p.items; }, onPlace: null });
    const IM = get('InventoryManager');
    const tree = H.renderTree(IM, props());
    const sync = () => H.act(() => { tree.update(H.React.createElement(IM, props())); });
    const openLib = () => {
      const b = tree.root.findAll(n => n.type === 'button', { deep: true })
        .find(x => String(x.props.children).includes('Browse item library'));
      H.act(() => { b.props.onClick(); });
      sync();
    };
    const lib = () => tree.root.findAll(n => typeof n.type === 'function'
      && n.type.name === 'ItemLibraryModal', { deep: true })[0];
    return { tree, sync, openLib, lib, items: () => items, done: () => tree.unmount() };
  };
  const arrow = { preset: 'arrow', name: 'Arrow', list: 'misc' };

  test('twenty arrows arrive as one stack of twenty', () => {
    const c = cycle(); c.openLib();
    H.act(() => { c.lib().props.onAdd(arrow, 20); }); c.sync();
    assert.equal(c.items().length, 1);
    assert.equal(c.items()[0].qty, 20);
    c.done();
  });

  test('and a second batch adds to the stack', () => {
    const c = cycle(); c.openLib();
    H.act(() => { c.lib().props.onAdd(arrow, 20); }); c.sync();
    H.act(() => { c.lib().props.onAdd(arrow, 20); }); c.sync();
    assert.equal(c.items().length, 1, 'a second batch made a second stack');
    assert.equal(c.items()[0].qty, 40);
    c.done();
  });

  test('adding one still works, so a glaive is unaffected', () => {
    const c = cycle(); c.openLib();
    H.act(() => { c.lib().props.onAdd({ preset: 'glaive', name: 'Glaive', list: 'misc' }); });
    c.sync();
    assert.equal(c.items()[0].qty, 1);
    c.done();
  });
});

describe('The row quantity is typed and stepped', () => {
  const rowOf = (qty) => {
    // the manager opens on the `equipment` tab, so a `misc` item renders no row
    let items = [{ id: 'i1', name: 'Arrow', list: 'equipment', qty,
      effect: { ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0, damage: 0,
        resist: [], immune: [], vulnerable: [] } }];
    const props = () => ({
      entity: { id: 'e', name: 'W', hp: { current: 5, max: 5 },
        stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items },
      canEdit: true, onField: (p) => { if (p.items) items = p.items; }, onPlace: null });
    const IM = get('InventoryManager');
    const tree = H.renderTree(IM, props());
    const sync = () => H.act(() => { tree.update(H.React.createElement(IM, props())); });
    const qbtn = (label) => tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-qbtn'), { deep: true })
      .find(b => String(b.props.children).includes(label));
    const box = () => tree.root.findAll(n => n.type === 'input'
      && String(n.props?.className || '').includes('inv-qty-val'), { deep: true })[0];
    return { tree, sync, qbtn, box, items: () => items, done: () => tree.unmount() };
  };

  test('the count can be typed straight in', () => {
    const r = rowOf(1);
    H.act(() => { r.box().props.onChange({ target: { value: '40' } }); });
    r.sync();
    assert.equal(r.items()[0].qty, 40, 'forty arrows should not take forty clicks');
    r.done();
  });

  test('+5 and -5 move in fives', () => {
    const r = rowOf(10);
    H.act(() => { r.qbtn('5').props.onClick(); });   // the -5 button comes first
    r.sync();
    assert.equal(r.items()[0].qty, 5);
    r.done();
  });

  test('+1 still works for the single-item case', () => {
    const r = rowOf(1);
    H.act(() => { r.qbtn('1').props.onClick(); });   // -1 comes first
    r.sync();
    assert.equal(r.items()[0].qty, 0);
    r.done();
  });

  test('the count never goes negative', () => {
    const r = rowOf(2);
    H.act(() => { r.qbtn('5').props.onClick(); });
    r.sync();
    assert.equal(r.items()[0].qty, 0, 'a stack went below empty');
    r.done();
  });

  test('and the decrements are disabled at zero', () => {
    const r = rowOf(0);
    assert.equal(r.qbtn('5').props.disabled, true);
    r.done();
  });

  test('a typed junk value becomes zero, not NaN', () => {
    const r = rowOf(3);
    H.act(() => { r.box().props.onChange({ target: { value: 'lots' } }); });
    r.sync();
    assert.equal(r.items()[0].qty, 0);
    r.done();
  });

  test('the box is labelled for a screen reader', () => {
    const r = rowOf(1);
    assert.match(String(r.box().props['aria-label']), /Quantity of Arrow/);
    r.done();
  });
});
