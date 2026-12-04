'use strict';
// ============================================================================
// THE ITEM BUILDER (v13.0)
// ----------------------------------------------------------------------------
// The inline `inv-editor` put every field into dense rows of abbreviations -
// "AC", "PP", "Dmg" - and expanded UNDERNEATH the row it belonged to, so the
// list reflowed while you typed in it.
//
// The builder is a modal with a LOCAL DRAFT. Nothing reaches the inventory
// until Save, which is what makes Cancel mean something.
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
const rowsOf = get('itemModifierRows');
const toEffect = get('modifierRowsToEffect');
const rowLabel = get('modifierRowLabel');

const EFFECT = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
  damage: 0, resist: [], immune: [], vulnerable: [], ...o });
const boots = (o = {}) => ({ id: 'i1', name: 'Boots', list: 'equipment', qty: 1,
  weight: 1, effect: EFFECT({ speed: 10 }), ...o });
const owner = (items, stats = {}) => ({ id: 'e', name: 'Wren', hp: { current: 5, max: 5 },
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...stats }, items });

// ============================================================================
describe('Modifier rows are the effect bag, seen sideways', () => {
  const eff = EFFECT({ ac: 2, speed: -10, stats: { str: 1 }, skills: { Stealth: -2 },
    senses: { darkvision: [{ op: 'add', ft: 30 }] } });

  test('every kind of effect becomes a row', () => {
    const types = [...rowsOf(eff).map(r => r.type)].sort();
    assert.deepEqual(types, ['ac', 'sense', 'skill', 'speed', 'stat']);
  });

  test('and the rows round-trip back losslessly', () => {
    const back = toEffect({}, rowsOf(eff));
    assert.equal(back.ac, 2);
    assert.equal(back.speed, -10);
    assert.deepEqual({ ...back.stats }, { str: 1 });
    assert.deepEqual({ ...back.skills }, { Stealth: -2 });
    assert.deepEqual([...back.senses.darkvision].map(o => ({ ...o })), [{ op: 'add', ft: 30 }]);
  });

  test('removing every row CLEARS the bag rather than leaving stale keys', () => {
    const empty = toEffect(eff, []);
    assert.equal(empty.ac, 0);
    assert.deepEqual({ ...empty.stats }, {});
    assert.equal('senses' in empty, false, 'an emptied senses key was left behind');
  });

  test('an empty effect has no rows', () => {
    assert.equal([...rowsOf(EFFECT())].length, 0);
    assert.equal([...rowsOf(undefined)].length, 0);
  });

  test('a row with no target is dropped rather than written as undefined', () => {
    const out = toEffect({}, [{ type: 'skill', value: 2 }, { type: 'sense', op: 'min', value: 30 }]);
    assert.deepEqual({ ...out.skills }, {});
    assert.equal('senses' in out, false);
  });

  test('two senses on one item both survive', () => {
    const out = toEffect({}, [
      { type: 'sense', target: 'darkvision', op: 'min', value: 60 },
      { type: 'sense', target: 'truesight', op: 'min', value: 30 },
    ]);
    assert.equal(out.senses.darkvision.length, 1);
    assert.equal(out.senses.truesight.length, 1);
  });
});

describe('Every row explains itself with a sign', () => {
  const cases = [
    [{ type: 'ac', value: 1 }, '+1 Armor Class'],
    [{ type: 'speed', value: -10 }, '-10 Walking speed ft'],
    [{ type: 'pp', value: 2 }, '+2 Passive Perception'],
    [{ type: 'stat', target: 'str', value: -1 }, '-1 STR'],
    [{ type: 'skill', target: 'Acrobatics', value: 2 }, '+2 Acrobatics'],
    [{ type: 'sense', target: 'darkvision', op: 'add', value: 60 }, 'Darkvision +60 ft'],
    [{ type: 'sense', target: 'darkvision', op: 'cap', value: 30 }, 'Darkvision capped at 30 ft'],
    [{ type: 'sense', target: 'truesight', op: 'min', value: 30 }, 'Truesight at least 30 ft'],
    [{ type: 'sense', target: 'blindsight', op: 'set', value: 10 }, 'Blindsight set to 10 ft'],
  ];
  for (const [row, expected] of cases) {
    test(expected, () => { assert.equal(rowLabel(row), expected); });
  }

  test('the four sense operations read differently, not as one signed number', () => {
    const labels = ['min', 'add', 'set', 'cap']
      .map(op => rowLabel({ type: 'sense', target: 'darkvision', op, value: 30 }));
    assert.equal(new Set(labels).size, 4, 'two operations read the same');
  });
});

// ============================================================================
describe('The builder edits a draft, not the item', () => {
  const mount = (item, ent) => {
    let saved = null, cancelled = 0;
    const tree = H.renderTree(get('ItemBuilder'), { item, entity: ent,
      onSave: (v) => { saved = v; }, onCancel: () => { cancelled += 1; } });
    const btn = (label) => tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => String(b.props.children) === label);
    const html = () => JSON.stringify(tree.toJSON() ?? '');
    return { tree, btn, html, saved: () => saved, cancelled: () => cancelled,
      done: () => tree.unmount() };
  };

  test('it is an accessible dialog with sections', () => {
    const m = mount(boots(), owner([boots()]));
    assert.match(m.html(), /"role":"dialog"/);
    assert.ok((m.html().match(/ib-heading/g) || []).length >= 4, 'the sections are missing');
    m.done();
  });

  test('typing changes nothing until Save', () => {
    const m = mount(boots(), owner([boots()]));
    const name = m.tree.root.findAll(n => n.type === 'input' && n.props.type === 'text', { deep: true })[0];
    H.act(() => { name.props.onChange({ target: { value: 'Renamed' } }); });
    assert.equal(m.saved(), null, 'the edit escaped the draft');
    m.done();
  });

  test('Save commits the whole draft', () => {
    const m = mount(boots(), owner([boots()]));
    const name = m.tree.root.findAll(n => n.type === 'input' && n.props.type === 'text', { deep: true })[0];
    H.act(() => { name.props.onChange({ target: { value: 'Renamed' } }); });
    H.act(() => { m.btn('Save changes').props.onClick(); });
    assert.equal(m.saved().name, 'Renamed');
    m.done();
  });

  test('and preserves effects the builder did not touch', () => {
    const m = mount(boots(), owner([boots()]));
    H.act(() => { m.btn('Save changes').props.onClick(); });
    assert.equal(m.saved().effect.speed, 10, 'an untouched modifier was dropped on save');
    m.done();
  });

  test('Cancel reports without saving', () => {
    const m = mount(boots(), owner([boots()]));
    H.act(() => { m.btn('Cancel').props.onClick(); });
    assert.equal(m.cancelled(), 1);
    assert.equal(m.saved(), null);
    m.done();
  });

  test('a requirement can be added and shows whether it is met', () => {
    const m = mount(boots({ requirements: { abilities: { str: 15 } } }), owner([boots()]));
    assert.match(m.html(), /Requires Strength 15, currently 10/);
    m.done();
  });

  test('and reads as met when it is', () => {
    const it = boots({ requirements: { abilities: { str: 15 } } });
    const m = mount(it, owner([it], { str: 16 }));
    assert.match(m.html(), /Met/);
    m.done();
  });

  test('a modifier can be added, and lands in the saved effect', () => {
    const m = mount(boots(), owner([boots()]));
    H.act(() => { m.btn('+ Add modifier').props.onClick(); });
    H.act(() => { m.btn('Save changes').props.onClick(); });
    assert.equal(m.saved().effect.ac, 1, 'the new modifier did not reach the item');
    m.done();
  });
});

// ============================================================================
describe('Creating and abandoning a custom item', () => {
  const cycle = () => {
    let items = [];
    const props = () => ({
      entity: owner(items), canEdit: true,
      onField: (p) => { if (p.items) items = p.items; }, onPlace: null });
    const IM = get('InventoryManager');
    const tree = H.renderTree(IM, props());
    const btn = (txt) => tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => String(b.props.children).includes(txt));
    const sync = () => H.act(() => { tree.update(React.createElement(IM, props())); });
    return { tree, btn, sync, items: () => items,
      html: () => JSON.stringify(tree.toJSON() ?? ''), done: () => tree.unmount() };
  };

  test('+ Custom item creates one and opens the builder', () => {
    const c = cycle();
    H.act(() => { c.btn('Custom item').props.onClick(); });
    c.sync();
    assert.equal(c.items().length, 1);
    assert.match(c.html(), /item-builder/);
    c.done();
  });

  test('cancelling it leaves NO placeholder behind', () => {
    const c = cycle();
    H.act(() => { c.btn('Custom item').props.onClick(); });
    c.sync();
    H.act(() => { c.btn('Cancel').props.onClick(); });
    c.sync();
    assert.equal(c.items().length, 0, 'a blank "Custom item" was left in the inventory');
    c.done();
  });

  test('but saving it keeps it', () => {
    const c = cycle();
    H.act(() => { c.btn('Custom item').props.onClick(); });
    c.sync();
    H.act(() => { c.btn('Save changes').props.onClick(); });
    c.sync();
    assert.equal(c.items().length, 1);
    c.done();
  });

  test('and cancelling an EXISTING item never deletes it', () => {
    // only an item created blank in this session is undone by Cancel
    let items = [boots()];
    const props = () => ({ entity: owner(items), canEdit: true,
      onField: (p) => { if (p.items) items = p.items; }, onPlace: null });
    const IM = get('InventoryManager');
    const tree = H.renderTree(IM, props());
    const edit = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.title || '') === 'Edit effects', { deep: true })[0];
    H.act(() => { edit.props.onClick(); });
    H.act(() => { tree.update(React.createElement(IM, props())); });
    const cancel = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => String(b.props.children) === 'Cancel');
    H.act(() => { cancel.props.onClick(); });
    H.act(() => { tree.update(React.createElement(IM, props())); });
    assert.equal(items.length, 1, 'cancelling an edit deleted the item');
    tree.unmount();
  });
});

describe('The cramped inline editor is gone', () => {
  test('no inv-editor block remains', () => {
    const code = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.equal(/className="inv-editor"/.test(code), false);
  });

  test('and its abbreviated labels went with it', () => {
    // the labels live in ITEM_MODIFIER_TYPES, which is declared ABOVE the
    // component, so the window starts there
    const i = SRC.indexOf('const ITEM_MODIFIER_TYPES');
    const block = SRC.slice(i, SRC.indexOf('function ItemBuilder') + 9000);
    assert.match(block, /Passive Perception/);
    assert.match(block, /Armor Class/);
    assert.equal(/<label>Dmg</.test(SRC), false, 'an abbreviation survives');
  });

  test('the builder is mounted once, not once per row', () => {
    assert.equal((SRC.match(/<ItemBuilder /g) || []).length, 1);
  });
});

// ============================================================================
// ADVANTAGE AND DISADVANTAGE (v13.1)
// ----------------------------------------------------------------------------
// An item could grant advantage to its bearer, or disadvantage to someone
// rolling AGAINST them - but NOT disadvantage to its bearer. Cursed or clanking
// gear had no way to say "disadvantage on Stealth".
//
// The consumer already pushed `g.mode` generically, so it never assumed
// advantage; only `magicItemClauses` did. The builder writes the same
// `magicEffects` vocabulary MAGIC_ITEMS use, so an item built here is
// indistinguishable from a built-in one to the resolver.
// ============================================================================
const advRowsOf = get('itemAdvantageRows');
const applyAdv = get('applyAdvantageRows');
const clausesOf = get('magicItemClauses');
const resolveCheck = get('resolveCheckWithConditions');

const wearer = (items) => ({ id: 'e', name: 'Wren', type: 'PC', conditions: [],
  stats: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
  items, hp: { current: 9, max: 9 }, skillProfs: {} });
const world = (e) => ({ entities: { e }, tokens: {}, chat: [], rollModifiers: [],
  initiative: { active: false } });
const worn = (name, rows) => applyAdv({ id: name, name, equipped: true,
  list: 'equipment', slot: 'back' }, rows);

describe('Advantage rows round-trip through magicEffects', () => {
  test('an advantage clause is written where the resolver reads', () => {
    const it = worn('Cloak', [{ mode: 'advantage', kind: 'check', skill: 'Stealth' }]);
    assert.deepEqual([...it.magicEffects.advantage].map(x => ({ ...x })),
      [{ kind: 'check', skill: 'Stealth' }]);
  });

  test('a disadvantage clause has its own list', () => {
    const it = worn('Boots', [{ mode: 'disadvantage', kind: 'check', skill: 'Stealth' }]);
    assert.equal(it.magicEffects.advantage, undefined);
    assert.equal(it.magicEffects.disadvantage.length, 1);
  });

  test('and both come back as rows', () => {
    const it = worn('Odd', [
      { mode: 'advantage', kind: 'check', skill: 'Stealth' },
      { mode: 'disadvantage', kind: 'save', ability: 'wis' },
    ]);
    const rows = [...advRowsOf(it)].map(r => ({ ...r }));
    assert.equal(rows.length, 2);
    assert.equal(rows[0].mode, 'advantage');
    assert.equal(rows[1].mode, 'disadvantage');
  });

  test('removing every row clears magicEffects rather than leaving {}', () => {
    const it = worn('Cloak', [{ mode: 'advantage', kind: 'check' }]);
    assert.equal(applyAdv(it, []).magicEffects, undefined);
  });

  test('an empty context note is not stored', () => {
    const it = worn('Cloak', [{ mode: 'advantage', kind: 'check', note: '' }]);
    assert.equal('note' in it.magicEffects.advantage[0], false);
  });

  test('and a real one is', () => {
    const it = worn('Cloak', [{ mode: 'advantage', kind: 'check', note: 'while hiding' }]);
    assert.equal(it.magicEffects.advantage[0].note, 'while hiding');
  });
});

describe('The clauses reach a real check', () => {
  const cloak = worn('Shadow Cloak', [{ mode: 'advantage', kind: 'check', skill: 'Stealth' }]);
  const boots = worn('Clanking Boots', [{ mode: 'disadvantage', kind: 'check', skill: 'Stealth' }]);
  const mode = (items) => resolveCheck(world(wearer(items)), 'e',
    { skill: 'Stealth', ability: 'dex' }).advMode;

  test('with nothing worn the check is normal', () => {
    assert.equal(mode([]), 'normal');
  });

  test('advantage on a named skill applies', () => {
    assert.equal(mode([cloak]), 'advantage');
  });

  test('DISADVANTAGE on a named skill applies, which it could not before', () => {
    assert.equal(mode([boots]), 'disadvantage');
  });

  test('and the two cancel, rather than one silently winning', () => {
    assert.equal(mode([cloak, boots]), 'normal');
  });

  test('a clause for another skill does not leak', () => {
    const other = worn('Gloves', [{ mode: 'advantage', kind: 'check', skill: 'Acrobatics' }]);
    assert.equal(mode([other]), 'normal');
  });

  test('an unequipped item grants nothing', () => {
    assert.equal(mode([{ ...cloak, equipped: false }]), 'normal');
  });

  test('the collector handles both directions', () => {
    const it = worn('Both', [
      { mode: 'advantage', kind: 'check', skill: 'Stealth' },
      { mode: 'disadvantage', kind: 'check', skill: 'Perception' },
    ]);
    const modes = [...clausesOf(wearer([it]))].map(c => c.rule.grants.mode).sort();
    assert.deepEqual(modes, ['advantage', 'disadvantage']);
  });
});

describe('The builder offers the rows', () => {
  test('an advantage section exists', () => {
    // v13.5: the window follows the function rather than guessing a length -
    // the builder grew and a fixed 14,000 characters stopped reaching this
    const i = SRC.indexOf('function ItemBuilder');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /Advantage and disadvantage/);
    assert.match(block, /\+ Add advantage rule/);
  });

  test('and says plainly that a context note is not evaluated', () => {
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /not evaluated automatically/);
  });

  test('it writes the SAME vocabulary as built-in magic items', () => {
    // not a second advantage resolver
    assert.match(SRC, /const advantage = \(rows \|\| \[\]\)\.filter/);
    assert.match(SRC, /for \(const d of \(e\.disadvantage \|\| \[\]\)\)/);
  });
});

// ============================================================================
// THREE REGRESSIONS (v13.5)
// ----------------------------------------------------------------------------
// 1. `newItemFromPreset` ENUMERATED the fields to copy, so it silently dropped
//    every field not on that list. A Ring of Protection added from the library
//    arrived as a plain ring.
// 2. `canActivateItem` and `canAttune` never asked the requirements evaluator,
//    so a STR 10 character could drink a potion requiring STR 15. The rule
//    existed; two of its four doors had no lock.
// 3. The builder that replaced the inline editor could not set resistance,
//    immunity, vulnerability, conditions, healing dice, recharge period, saving
//    throws or requirement scopes. Replacing an editor with one that does less
//    is the worst kind of redesign.
// ============================================================================
const fromPreset = get('newItemFromPreset');

describe('A preset keeps its whole self', () => {
  test('the structured fields survive', () => {
    const it = fromPreset('bnb-thorn-knife');
    for (const k of ['category', 'cost', 'source', 'world', 'tags']) {
      assert.ok(it[k] !== undefined, `${k} was dropped on the way in`);
    }
  });

  test('magic-item identity and attunement survive', () => {
    const ring = fromPreset('ring');
    assert.equal(ring.magicItem, 'Ring of Protection');
    assert.equal(ring.attunement, true);
  });

  test('a fresh copy is never worn or attuned', () => {
    const ring = fromPreset('ring');
    assert.equal(ring.equipped, false);
    assert.equal(ring.attuned, false);
    assert.equal(ring.qty, 1);
  });

  test('it is a DEEP clone, so editing it cannot reach the library', () => {
    const a = fromPreset('bnb-thorn-knife');
    a.tags.push('edited');
    assert.equal(fromPreset('bnb-thorn-knife').tags.includes('edited'), false);
  });

  test('the copy uses a deny-list, so new preset fields survive by default', () => {
    // an allow-list has to be updated as the schema grows, and nothing fails
    // when it is not - the data just disappears
    assert.match(SRC, /const ITEM_INSTANCE_FIELDS = /);
    assert.match(SRC, /const clone = JSON\.parse\(JSON\.stringify\(p\)\)/);
  });

  test('an unknown preset still yields a usable item', () => {
    const it = fromPreset('no-such-thing');
    assert.ok(it.id);
    assert.equal(it.preset, 'custom');
  });
});

describe('Every door checks the requirements', () => {
  const evaluate = get('evaluateItemRequirements');
  const potion = (o = {}) => ({ id: 'p1', name: 'Potion of Giant Strength',
    magicItem: 'Potion of Giant Strength', list: 'potion', qty: 1,
    equipped: true, attuned: true, requirements: { abilities: { str: 15 } }, ...o });
  const at = (str) => ({ id: 'e', name: 'W', type: 'PC', conditions: [], hp: { current: 5, max: 10 },
    stats: { str, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items: [potion()] });

  test('ACTIVATE is refused for an unqualified character', () => {
    const v = get('canActivateItem')(at(10), potion());
    assert.equal(v.ok, false, 'a STR 10 character drank a STR 15 potion');
    assert.match(v.reason, /Requires Strength 15/);
  });

  test('and allowed for a qualified one', () => {
    assert.equal(get('canActivateItem')(at(18), potion()).ok, true);
  });

  test('ATTUNE is refused too', () => {
    const ring = potion({ attunement: true, attuned: false, magicItem: 'Ring of Protection' });
    const v = get('canAttune')(at(10), ring);
    assert.equal(v.ok, false);
    assert.match(v.reason, /Requires Strength 15/);
  });

  test('the reducer path refuses as well, not just the gate', () => {
    const st = { entities: { e: at(10) }, tokens: {}, chat: [], initiative: { active: false } };
    const out = get('reducer')(st, { type: 'ITEM_ACTIVATE', id: 'e', itemId: 'p1' });
    assert.equal(out.entities.e.items.length, 1, 'the potion was consumed anyway');
    assert.match(String(out.chat[out.chat.length - 1].text), /Requires Strength 15/);
  });

  test('and the inventory Activate button checks before firing', () => {
    const i = SRC.indexOf('const activateItem = (it) =>');
    assert.match(SRC.slice(i, i + 500), /evaluateItemRequirements\(entity, it, 'activate'\)/);
  });

  test('an item with no requirements is unaffected everywhere', () => {
    const plain = potion({ requirements: undefined });
    assert.equal(get('canActivateItem')(at(10), plain).ok, true);
    assert.equal(evaluate(at(10), plain).ok, true);
  });
});

describe('The builder can set everything the inline editor could', () => {
  const rowsOf2 = get('itemModifierRows');
  const toEffect2 = get('modifierRowsToEffect');
  const label2 = get('modifierRowLabel');

  test('resistance, immunity and vulnerability round-trip', () => {
    const eff = { resist: ['Fire'], immune: ['Poison'], vulnerable: ['Cold'] };
    const back = toEffect2({}, rowsOf2(eff));
    assert.deepEqual([...back.resist], ['Fire']);
    assert.deepEqual([...back.immune], ['Poison']);
    assert.deepEqual([...back.vulnerable], ['Cold']);
  });

  test('a damage type is not duplicated', () => {
    const back = toEffect2({}, [
      { type: 'resist', target: 'Fire' }, { type: 'resist', target: 'Fire' }]);
    assert.equal(back.resist.length, 1);
  });

  // v13.7: this test USED to assert that a save row round-tripped through the
  // effect bag, and it passed while the feature did nothing at all: the builder
  // wrote `effect.saves` and `magicItemSaveBonus` reads `magicEffects.saves`.
  // A round trip proves serialization, not behaviour. It rolls a save now.
  test('a saving throw row is stored where the ENGINE reads it', () => {
    const it = get('saveRowsToMagicEffects')({ id: 'i', name: 'Amulet' },
      [{ type: 'save', target: 'wis', value: 2 }]);
    assert.deepEqual({ ...it.magicEffects.saves }, { wis: 2 });
    assert.equal(it.effect, undefined, 'the effect bag should not also carry it');
  });

  test('and it changes a REAL saving throw', () => {
    const amulet = get('saveRowsToMagicEffects')(
      { id: 'i', name: 'Amulet', list: 'equipment', equipped: true, qty: 1 },
      [{ type: 'save', target: 'wis', value: 2 }]);
    const hero = (items) => ({ id: 'e', name: 'W', type: 'PC', conditions: [], items,
      hp: { current: 9, max: 9 }, skillProfs: {},
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } });
    const world = (items) => ({ entities: { e: hero(items) }, tokens: {}, chat: [],
      rollModifiers: [], initiative: { active: false } });
    const roll = (items) => get('resolveSaveWithConditions')(world(items), 'e',
      { ability: 'wis', dc: 10, d20a: 10, d20b: 10 }).total;
    assert.equal(roll([amulet]) - roll([]), 2, 'the modifier did not reach the roll');
  });

  test('it reaches the engine helper too', () => {
    const amulet = get('saveRowsToMagicEffects')(
      { id: 'i', name: 'Amulet', list: 'equipment', equipped: true, qty: 1 },
      [{ type: 'save', target: 'wis', value: 2 }]);
    const e = { id: 'e', name: 'W', type: 'PC', conditions: [], items: [amulet],
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.equal(get('magicItemSaveBonus')(e, 'wis'), 2);
    assert.equal(get('magicItemSaveBonus')(e, 'str'), 0, 'it leaked to another ability');
  });

  test('a negative one works, and only on its own ability', () => {
    const cursed = get('saveRowsToMagicEffects')(
      { id: 'c', name: 'Cursed Band', list: 'equipment', equipped: true, qty: 1 },
      [{ type: 'save', target: 'wis', value: -1 }]);
    const e = { id: 'e', name: 'W', type: 'PC', conditions: [], items: [cursed],
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.equal(get('magicItemSaveBonus')(e, 'wis'), -1);
  });

  test('reopening the builder shows the row again', () => {
    const it = get('saveRowsToMagicEffects')({ id: 'i', name: 'Amulet' },
      [{ type: 'save', target: 'wis', value: 2 }]);
    const rows = [...rowsOf2(it)].map(r => ({ ...r }));
    assert.deepEqual(rows, [{ type: 'save', target: 'wis', value: 2 }]);
  });

  test('removing the row clears it rather than leaving an empty map', () => {
    const it = get('saveRowsToMagicEffects')({ id: 'i', name: 'A',
      magicEffects: { saves: { wis: 2 } } }, []);
    assert.equal(it.magicEffects, undefined);
  });

  test('and an unrelated magicEffects key survives the write', () => {
    const it = get('saveRowsToMagicEffects')(
      { id: 'i', name: 'A', magicEffects: { advantage: [{ kind: 'check' }] } },
      [{ type: 'save', target: 'wis', value: 2 }]);
    assert.equal(it.magicEffects.advantage.length, 1, 'another clause was destroyed');
    assert.deepEqual({ ...it.magicEffects.saves }, { wis: 2 });
  });

  test('an unequipped item grants no save bonus', () => {
    const amulet = get('saveRowsToMagicEffects')(
      { id: 'i', name: 'Amulet', list: 'equipment', equipped: false, qty: 1 },
      [{ type: 'save', target: 'wis', value: 2 }]);
    const e = { id: 'e', name: 'W', type: 'PC', conditions: [], items: [amulet],
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.equal(get('magicItemSaveBonus')(e, 'wis'), 0);
  });

  test('the effect bag no longer carries saves at all', () => {
    // one canonical home, or the two drift apart again
    const back = toEffect2({ saves: { wis: 9 } }, []);
    assert.equal(back.saves, undefined);
  });

  test('they read as words, not as signed blanks', () => {
    assert.equal(label2({ type: 'resist', target: 'Fire' }), 'Resistance to Fire');
    assert.equal(label2({ type: 'save', target: 'wis', value: -1 }), '-1 WIS saves');
  });

  test('healing dice have a section', () => {
    const i = SRC.indexOf('function ItemBuilder');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /<h4 className="ib-heading">Healing<\/h4>/);
    assert.match(block, /Die size/);
  });

  test('the recharge period is settable', () => {
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /Uses recharge on/);
  });

  test('but only once the item HAS uses', () => {
    // an empty period on a permanent item is a control that cannot do anything
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /\(draft\.uses\?\.max \|\| 0\) > 0 && field\('Uses recharge on'/);
  });

  test('the applied condition came back', () => {
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /Condition applied when used/);
  });

  test('requirement scopes are settable', () => {
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /Applies when/);
  });

  test('and a scope list can never be emptied', () => {
    // a requirement that guards nothing is a requirement that does nothing
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /next\.length \? next : \[purpose\]/);
  });

  test('a resistance row shows no meaningless number box', () => {
    const i = SRC.indexOf('function ItemBuilder');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /t\.kind !== 'damageType'\s*\n?\s*&& num\(/);
  });
});

// ============================================================================
// EVERY ROW TYPE REACHES AN ENGINE (v13.7)
// ----------------------------------------------------------------------------
// The saving-throw row proved that "the builder offers it" and "the game uses
// it" are separate claims, and that a serialization test cannot tell them
// apart. This sweep makes the second claim for EVERY row type, by reading the
// value back out of the engine that consumes it rather than out of the item.
//
// If a new row type is added and wired to nothing, this fails.
// ============================================================================
describe('Every modifier row changes a real number', () => {
  // `toEffect2` is scoped to an earlier describe; bind it here rather than
  // reaching across blocks
  const toEffect = get('modifierRowsToEffect');
  const wearing = (rows, over = {}) => {
    const it = { id: 'i', name: 'Thing', list: 'equipment', equipped: true, qty: 1,
      effect: toEffect({}, rows), ...over };
    return { id: 'e', name: 'W', type: 'PC', conditions: [], skillProfs: {},
      hp: { current: 9, max: 9 }, speeds: { walk: 30 },
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items: [it] };
  };

  const cases = [
    ['ac', [{ type: 'ac', value: 2 }], (e) => get('sumEffect')(e, 'ac'), 2],
    ['walking speed', [{ type: 'speed', value: 2 }], (e) => get('itemSpeedDelta')(e), 2],
    ['maximum HP', [{ type: 'hpMax', value: 2 }], (e) => get('sumEffect')(e, 'hpMax'), 2],
    ['damage', [{ type: 'damage', value: 2 }], (e) => get('sumEffect')(e, 'damage'), 2],
    ['passive perception', [{ type: 'pp', value: 2 }], (e) => get('sumEffect')(e, 'pp'), 2],
    ['ability score', [{ type: 'stat', target: 'str', value: 2 }],
      (e) => get('itemStatBoosts')(e).str, 2],
    ['skill', [{ type: 'skill', target: 'Stealth', value: 2 }],
      (e) => get('itemSkillBonus')(e, 'Stealth'), 2],
    ['sense range', [{ type: 'sense', target: 'darkvision', op: 'min', value: 60 }],
      (e) => get('effectiveSenses')(e).darkvision, 60],
  ];
  for (const [label, rows, read, expected] of cases) {
    test(`${label} reaches its engine`, () => {
      assert.equal(read(wearing(rows)), expected,
        `a ${label} row is wired to nothing`);
    });
  }

  test('damage resistance reaches the effect list', () => {
    const effs = get('activeItemEffects')(wearing([{ type: 'resist', target: 'Fire' }]));
    assert.ok([...effs].some(x => [...(x.resist || [])].includes('Fire')));
  });

  test('a saving throw reaches its engine, which is where this began', () => {
    const amulet = get('saveRowsToMagicEffects')(
      { id: 'i', name: 'A', list: 'equipment', equipped: true, qty: 1 },
      [{ type: 'save', target: 'wis', value: 2 }]);
    const e = { id: 'e', name: 'W', type: 'PC', conditions: [], items: [amulet],
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.equal(get('magicItemSaveBonus')(e, 'wis'), 2);
  });

  test('every declared row type is covered by this sweep', () => {
    // the sweep is only worth anything if it keeps pace with the list
    const block = SRC.match(/const ITEM_MODIFIER_TYPES = \[([\s\S]*?)\n\];/)[1];
    const declared = [...block.matchAll(/\{ key: '(\w+)'/g)].map(m => m[1]);
    const covered = new Set([...cases.map(c => c[1][0].type), 'resist', 'immune',
      'vulnerable', 'save']);
    const missing = declared.filter(k => !covered.has(k));
    assert.deepEqual(missing, [], `no engine test for: ${missing.join(', ')}`);
  });
});

// ============================================================================
// A CUSTOM ITEM CAN BE AN ACTION (v14.0)
// ----------------------------------------------------------------------------
// `drawerEquipmentOptions` skipped any item that did not resolve to a built-in
// `MAGIC_ITEMS` entry with `activation` metadata, and `canActivateItem` refused
// one outright. So a Smoke Bomb built in the app - three uses, a speed penalty,
// plainly a thing you DO on your turn - never appeared in Actions at all.
// ============================================================================
describe('An item can declare its own activation', () => {
  const spec = get('itemActivationSpec');
  const EFF = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
    damage: 0, resist: [], immune: [], vulnerable: [], ...o });
  const bomb = (over = {}) => ({ id: 'sb', name: 'Smoke Bomb', list: 'misc', qty: 1,
    uses: { max: 3, current: 3, per: 'long' }, effect: EFF({ speed: -10 }),
    activation: { action: 'action', target: 'point', uses: 1 }, ...over });
  const holder = (items) => ({ id: 'e', name: 'W', type: 'PC', conditions: [], items,
    hp: { current: 9, max: 9 },
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false } });
  const options = (items) => get('drawerEquipmentOptions')(
    { entities: {}, tokens: {}, chat: [] }, holder(items)).map(o => o.label);

  test('a custom item with an activation appears in Actions', () => {
    assert.ok(options([bomb()]).includes('Smoke Bomb'),
      'the only option was the basic object interaction');
  });

  test('an ordinary carried item does not', () => {
    assert.equal(options([{ id: 'r', name: 'Rope', list: 'misc', qty: 1 }]).includes('Rope'), false);
  });

  test('nor does one the author kept out', () => {
    assert.equal(options([bomb({ activation: { action: 'action', inActions: false } })])
      .includes('Smoke Bomb'), false);
  });

  test('the action cost places it in the right section', () => {
    const opt = (action) => get('drawerEquipmentOptions')({ entities: {} },
      holder([bomb({ activation: { action, target: 'self' } })]))
      .find(o => o.label === 'Smoke Bomb');
    assert.equal(opt('action').section, 'action');
    assert.equal(opt('bonus').section, 'bonus');
    assert.equal(opt('reaction').section, 'reaction');
  });

  test('the targeting is the one the author chose', () => {
    const flow = (target) => get('drawerEquipmentOptions')({ entities: {} },
      holder([bomb({ activation: { action: 'action', target } })]))
      .find(o => o.label === 'Smoke Bomb').workflow;
    assert.equal(flow('self'), 'selfOnly');
    assert.equal(flow('creature'), 'targetCreature');
    assert.equal(flow('point'), 'targetPoint');
    assert.equal(flow('area'), 'targetArea');
  });

  test('a junk cost or target falls back rather than breaking the drawer', () => {
    const s = spec(bomb({ activation: { action: 'nonsense', target: 'nonsense' } }));
    assert.equal(s.action, 'action');
    assert.equal(s.target, 'self');
  });

  test('a built-in magic item still works', () => {
    assert.ok(options([{ id: 'g', name: 'Goggles of Night',
      magicItem: 'Goggles of Night', list: 'equipment', equipped: true, qty: 1 }]).length >= 1);
  });

  test('an item\u2019s own activation overrides the built-in one', () => {
    const s = spec({ magicItem: 'Goggles of Night', activation: { action: 'bonus', target: 'self' } });
    assert.equal(s.action, 'bonus');
  });
});

describe('The gate accepts a custom activation', () => {
  const EFF = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
    damage: 0, resist: [], immune: [], vulnerable: [], ...o });
  const bomb = (over = {}) => ({ id: 'sb', name: 'Smoke Bomb', list: 'misc', qty: 1,
    uses: { max: 3, current: 3, per: 'long' }, effect: EFF(),
    activation: { action: 'action', target: 'point', uses: 1 }, ...over });
  const who = (items, str = 10) => ({ id: 'e', name: 'W', type: 'PC', conditions: [], items,
    stats: { str, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 9, max: 9 } });

  test('it is allowed', () => {
    assert.equal(get('canActivateItem')(who([bomb()]), bomb()).ok, true,
      'a custom item was refused as "not an activatable magic item"');
  });

  test('and refused when its uses are spent', () => {
    const spent = bomb({ uses: { max: 3, current: 0, per: 'long' } });
    const v = get('canActivateItem')(who([spent]), spent);
    assert.equal(v.ok, false);
    assert.match(v.reason, /no uses left/);
  });

  test('requirements still gate it', () => {
    const guarded = bomb({ requirements: { abilities: { str: 18 } } });
    assert.equal(get('canActivateItem')(who([guarded]), guarded).ok, false);
  });

  test('an item with no activation at all is still refused', () => {
    const rope = { id: 'r', name: 'Rope', list: 'misc', qty: 1 };
    assert.equal(get('canActivateItem')(who([rope]), rope).ok, false);
  });

  test('the drawer marks an unusable option rather than hiding it', () => {
    // a spent bomb should still be visible, with a reason
    const spent = bomb({ uses: { max: 3, current: 0, per: 'long' } });
    const opt = get('drawerEquipmentOptions')({ entities: {} }, who([spent]))
      .find(o => o.label === 'Smoke Bomb');
    assert.ok(opt, 'the option vanished instead of explaining itself');
    assert.equal(opt.preChecked.available, false);
    assert.match(opt.preChecked.detail, /no uses left/);
  });
});

describe('The builder offers the activation fields', () => {
  test('all five', () => {
    const i = SRC.indexOf('function ItemBuilder');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /Show in Actions/);
    assert.match(block, /Action cost/);
    assert.match(block, /Targets/);
    assert.match(block, /Uses consumed/);
    assert.match(block, /Charges consumed/);
  });

  test('and the fields only appear once it is switched on', () => {
    const i = SRC.indexOf('function ItemBuilder');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /\{draft\.activation && \(/);
  });
});
