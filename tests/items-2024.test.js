'use strict';
// ============================================================================
// RULESET R12b: ITEMS, WEAPONS AND ARMOUR UNDER THE 2024 RULES (v26.158,
// CONTRACT 11ox)
// ----------------------------------------------------------------------------
// Every built-in item, weapon and armour is checked against both SRDs' text:
// one record serves both where they read alike, and a 2024 record sits beside
// the 2014 one where they differ (SRD 5.2.1, Equipment, the weapon and armor
// tables, "Rope", the Ammunition table; Magic Items, "Cloak of Elvenkind").
// A copy a character carries names its edition, so the host can hold what a
// player adds. Drinking a potion costs an action under SRD 5.1 (Equipment,
// "Potion of Healing": "Drinking or administering a potion takes an action")
// and a Bonus Action under SRD 5.2.1 (Magic Items, "Potions", "Using a
// Potion"). The file also runs at a 2024 table (tests/shared-rules.json):
// every test names its table.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const under = (st, fn) => get('withTableRules')(st, fn);
const table = (id, extra = {}) => ({ table: { rulesVersion: rv(id), ...extra } });
const edOf = (r) => get('contentEditionOf')(r);
const srcOf = (r) => get('contentSourceOf')(r);
const W = () => get('WEAPON_PRESETS');
const named = (list, name, ed) => list.find(p => p.name === name && edOf(p) === ed);
const die = (p) => `${p.atk.dmg[0][0]}d${p.atk.dmg[0][1]}`;

describe('the weapons: one record for both where the SRDs agree, a 2024 record where they differ', () => {
  test('five weapons differ, the Net is 2014 only, and the Musket and Pistol are new', () => {
    const only14 = W().filter(p => edOf(p) === '2014').map(p => p.name);
    const only24 = W().filter(p => edOf(p) === '2024').map(p => p.name);
    assert.deepEqual(J(only14), ['Lance', 'Trident', 'War Pick', 'Warhammer', 'Net']);
    assert.deepEqual(J(only24), ['Lance', 'Trident', 'War Pick', 'Warhammer', 'Musket', 'Pistol']);
    for (const p of W()) {
      const want = { '2014': 'srd-5.1', '2024': 'srd-5.2.1', shared: 'srd-both' }[edOf(p)];
      assert.equal(srcOf(p), want, p.name);
    }
    assert.equal(W().filter(p => edOf(p) === 'shared').length, 32);
  });
  test('the numbers are the printed ones (SRD 5.2.1, Equipment, Martial weapon tables)', () => {
    const lance = named(W(), 'Lance', '2024');
    assert.deepEqual([die(lance), lance.hands, lance.weight, lance.mastery], ['1d10', 2, 6, 'Topple']);
    assert.deepEqual(J(lance.props), ['heavy', 'reach', 'two-handed']);
    assert.equal(die(named(W(), 'Lance', '2014')), '1d12', 'SRD 5.1 keeps its 1d12');
    const tri = named(W(), 'Trident', '2024');
    assert.deepEqual([die(tri), tri.versatile[1], tri.thrownRange], ['1d8', 10, 20]);
    assert.deepEqual([die(named(W(), 'Trident', '2014')), named(W(), 'Trident', '2014').versatile[1]], ['1d6', 8]);
    assert.deepEqual([named(W(), 'Warhammer', '2024').weight, named(W(), 'Warhammer', '2014').weight], [5, 2]);
    assert.deepEqual(J([named(W(), 'War Pick', '2024').versatile, named(W(), 'War Pick', '2014').versatile || null]), [[1, 10], null]);
    const musket = named(W(), 'Musket', '2024');
    assert.deepEqual([die(musket), musket.atk.range, musket.hands, musket.weight, musket.cost, musket.mastery], ['1d12', 40, 2, 10, '500 gp', 'Slow']);
    assert.deepEqual(J(musket.props), ['ammunition', 'loading', 'two-handed']);
    const pistol = named(W(), 'Pistol', '2024');
    assert.deepEqual([die(pistol), pistol.atk.range, pistol.hands, pistol.weight, pistol.cost, pistol.mastery], ['1d10', 30, 1, 3, '250 gp', 'Vex']);
  });
  test('a lookup by name that names no edition still finds the 2014 record, so old saves read as before', () => {
    assert.equal(edOf(get('weaponPresetNamed')('Lance')), '2014');
    assert.equal(edOf(get('weaponPresetNamed')('Warhammer +1')), '2014');
  });
  test('each kind of weapon is one mastery row, whatever its editions', () => {
    const st = table('2024');
    const rows = under(st, () => get('weaponMasteryOptions')({ type: 'PC', class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], ruleset: '2024' }));
    const kinds = rows.map(r => r.kind);
    assert.equal(kinds.length, new Set(kinds).size, 'no kind twice');
    assert.ok(kinds.includes('Musket') && kinds.includes('Lance'));
  });
  test('every armour is one record for both: the AC, Strength and Stealth of the SRD 5.2.1 Armor table', () => {
    for (const a of get('ARMOR_PRESETS')) { assert.equal(edOf(a), 'shared', a.name); assert.equal(srcOf(a), 'srd-both', a.name); }
    const plate = get('ARMOR_PRESETS').find(a => a.name === 'Plate');
    assert.deepEqual([plate.baseAc, plate.strReq, plate.stealthDis], [18, 15, true]);
  });
});

describe('the gear and the magic items', () => {
  const I = () => get('ITEM_PRESETS');
  const P = (id) => { const p = I().find(x => x.preset === id); assert.ok(p, id); return p; };
  test('each built-in item names an edition and a source that is true of it', () => {
    for (const id of ['ring', 'amulet', 'goggles', 'healpotion', 'greaterheal', 'giantstr-hill', 'giantstr-storm', 'torch', 'lantern', 'rations', 'arrow']) {
      assert.deepEqual([edOf(P(id)), srcOf(P(id))], ['shared', 'srd-both'], id);
    }
    for (const id of ['cloak', 'rope']) assert.deepEqual([edOf(P(id)), srcOf(P(id))], ['2014', 'srd-5.1'], id);
    for (const id of ['cloak-2024', 'rope-2024', 'firearm-bullet']) assert.deepEqual([edOf(P(id)), srcOf(P(id))], ['2024', 'srd-5.2.1'], id);
    // modelled in this app's own way: this setting's, for both
    for (const id of ['boots', 'headband', 'lockpicks', 'sentinel', 'fear', 'stone', 'custom']) assert.deepEqual([edOf(P(id)), srcOf(P(id))], ['shared', 'bnb'], id);
    assert.equal(I().filter(p => srcOf(p) === 'srd-5.1').length, 2, 'only the cloak and the hempen rope are SRD 5.1 alone');
  });
  test('the 2024 Rope and Cloak of Elvenkind are the SRD 5.2.1 ones', () => {
    assert.deepEqual([P('rope-2024').weight, P('rope').weight], [5, 10]);
    const def24 = get('magicItemDef')(P('cloak-2024'));
    assert.equal(def24.name, 'Cloak of Elvenkind (2024)');
    assert.equal(def24.effects.advantage[0].note, undefined, 'every Stealth check, not only one made to hide');
    assert.equal(get('magicItemDef')(P('cloak')).effects.advantage[0].note, 'made to hide');
    assert.deepEqual([edOf(get('MAGIC_ITEMS')['Cloak of Elvenkind (2024)']), edOf(get('MAGIC_ITEMS')['Cloak of Elvenkind']), edOf(get('MAGIC_ITEMS')['Ring of Protection'])], ['2024', '2014', 'shared']);
  });
  test('a 2014 table lists none of the 2024 gear; a 2024 table lists none of the 2014-only gear', () => {
    const v14 = get('contentViewOf')('2014', null, false, 'item');
    const v24 = get('contentViewOf')('2024', null, false, 'item');
    const show = get('contentShownFor');
    for (const p of [...I(), ...W()]) {
      const ed = edOf(p);
      assert.equal(show(v14, p), ed !== '2024', `${p.name} at 2014`);
      assert.equal(show(v24, p), ed !== '2014', `${p.name} at 2024`);
    }
    assert.equal(v24.fallback, null, 'the items no longer fall back to 2014');
  });
  test('a 2014 character at a 2024 table sees one record of each name: its own', () => {
    const v = get('contentViewOf')('2024', { type: 'PC', ruleset: '2014' }, false, 'item');
    const shown = get('contentOnePerName')(W().filter(p => get('contentShownFor')(v, p)), v);
    assert.equal(edOf(shown.find(p => p.name === 'Lance')), '2014');
    assert.equal(shown.filter(p => p.name === 'Lance').length, 1);
    const v24 = get('contentViewOf')('2024', { type: 'PC', ruleset: '2024' }, false, 'item');
    const s24 = get('contentOnePerName')(W().filter(p => get('contentShownFor')(v24, p)), v24);
    assert.equal(edOf(s24.find(p => p.name === 'Lance')), '2024');
  });
});

describe('a copy a character carries names its edition', () => {
  test('an item from the library', () => {
    const it = get('newItemFromPreset')('rope-2024');
    assert.deepEqual([it.edition, it.source, it.name], ['2024', 'srd-5.2.1', 'Rope']);
    assert.deepEqual([get('newItemFromPreset')('torch').edition, get('newItemFromPreset')('rope').edition], ['shared', '2014']);
    assert.equal(get('newItemFromPreset')('custom').edition, undefined, 'a blank custom item is the table\'s own');
  });
  test('a weapon from the armoury', () => {
    const w = get('weaponFromPreset')(named(W(), 'Musket', '2024'), { stats: { dex: 14 }, proficiencyBonus: 2 });
    assert.deepEqual([w.edition, w.source], ['2024', 'srd-5.2.1']);
    assert.equal(get('weaponFromPreset')(named(W(), 'Lance', '2014'), null).edition, '2014');
  });
  test('the host refuses a 2024-only item from a 2014 character at a 2014 table, and takes a shared one', () => {
    const st = get('migrateState')({ ...get('makeDefaultState')(), table: { rulesVersion: 'dnd5e-2014' },
      entities: { p: { id: 'p', name: 'Pip', type: 'PC', ruleset: '2014', items: [], weapons: [], hp: { current: 5, max: 5 } } } });
    const ent = st.entities.p;
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: st, entity: ent };
    const bad = get('filterPlayerPatch')({ items: [get('newItemFromPreset')('rope-2024')] }, ctx);
    assert.ok(bad.refused.some(r => r.field === 'items' && r.edition), 'the 2024 Rope is refused');
    const ok = get('filterPlayerPatch')({ items: [get('newItemFromPreset')('torch')] }, ctx);
    assert.ok('items' in ok.allowed, 'a torch is for both');
    const gun = get('filterPlayerPatch')({ weapons: [get('weaponFromPreset')(named(W(), 'Pistol', '2024'), ent)] }, ctx);
    assert.ok(gun.refused.some(r => r.field === 'weapons' && r.edition), 'and the Pistol');
  });
});

describe('drinking a potion: an action under SRD 5.1, a Bonus Action under SRD 5.2.1', () => {
  const potion = (o = {}) => ({ id: 'p', name: 'Potion of Healing', list: 'potion', qty: 2, heal: { count: 2, sides: 4, flat: 2 }, effect: {}, ...o });
  const ent = (items) => ({ id: 'f', name: 'Fen', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items,
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null, disengaged: false } });
  const world = (id, items = [potion()]) => get('migrateState')({ ...get('makeDefaultState')(), table: { rulesVersion: rv(id) },
    entities: { f: ent(items) }, initiative: { active: true, entries: [{ entityId: 'f' }], turn: 0, round: 1 } });
  const drink = (st, itemId = 'p') => get('reducer')(st, { type: 'ITEM_ACTIVATE', id: 'f', itemId, rng: () => 0.5 });
  test('the module says so in each ruleset', () => {
    assert.equal(get('rulesetById')('2014').modules.potions.cost, 'action');
    assert.equal(get('rulesetById')('2024').modules.potions.cost, 'bonus');
    assert.ok(get('RULE_MODULE_REPORTED').includes('potions'), 'the switch report names it');
  });
  test('what is a potion: the potions list, but not a scroll, an oil or food', () => {
    const is = get('itemIsPotion');
    assert.equal(is(potion()), true);
    assert.equal(is(potion({ name: 'Scroll of Vicious Mockery' })), false);
    assert.equal(is(potion({ name: 'Oil of Slipperiness' })), false);
    assert.equal(is({ name: 'Tankard of Ale', list: 'food' }), false);
    assert.equal(is(potion({ potion: false })), false, 'an item can say so outright');
  });
  test('at a 2014 table drinking spends the action, heals, and leaves the bonus action', () => {
    const out = drink(world('2014'));
    const f = out.entities.f;
    assert.ok(f.hp.current > 4, 'it healed');
    assert.equal(f.items[0].qty, 1, 'one drunk');
    assert.equal(!!f.economy.action || !!f.economy.actionTaken, true, 'the action is spent');
    assert.equal(f.economy.bonus, false);
  });
  test('at a 2024 table it spends the Bonus Action and leaves the action', () => {
    const out = drink(world('2024'));
    const f = out.entities.f;
    assert.ok(f.hp.current > 4, 'it healed');
    assert.equal(f.economy.bonus, true, 'the Bonus Action is spent');
    assert.equal(!!f.economy.action, false, 'the action is left');
    const again = drink(out);
    assert.equal(again.entities.f.items[0].qty, 1, 'a second potion waits for the next turn');
  });
  test('a built-in potion with its own definition follows the table too (Potion of Giant Strength)', () => {
    const gs = { ...get('newItemFromPreset')('giantstr-hill'), id: 'g' };
    assert.equal(under(table('2024'), () => get('itemActivationCost')(gs)), 'bonus');
    assert.equal(under(table('2014'), () => get('itemActivationCost')(gs)), 'action');
  });
  test('an activation the item builder wrote stands: the author\'s word beats the derived one', () => {
    const own = potion({ activation: { action: 'action', target: 'self' } });
    assert.equal(under(table('2024'), () => get('itemActivationCost')(own)), 'action');
  });
  test('the doors: the Actions drawer lists a potion under the section its cost names, and the sheet\'s Use goes through the reducer', () => {
    const at = (id) => under(table(id), () => get('drawerEquipmentOptions')(world(id), ent([potion()])).find(o => o.label === 'Potion of Healing'));
    assert.equal(at('2014').section, 'action');
    assert.equal(at('2024').section, 'bonus');
    assert.equal(at('2024').kind, 'castBonus');
    // a potion whose definition names an action (Potion of Giant Strength) is listed by the table's cost too
    const gs = { ...get('newItemFromPreset')('giantstr-hill'), id: 'g' };
    const gsAt = (id) => under(table(id), () => get('drawerEquipmentOptions')(world(id, [gs]), ent([gs])).find(o => o.itemId === 'g'));
    assert.deepEqual([gsAt('2014').section, gsAt('2024').section], ['action', 'bonus']);
    let used = null;
    under(table('2024'), () => {
      const tree = H.renderTree(get('InventoryManager'), { entity: ent([potion()]), canEdit: true, onPlace: null,
        onField: () => {}, onActivateItem: (id) => { used = id; } });
      const tab = tree.root.findAll(n => n.type === 'button' && String(n.props?.className || '').includes('inv-tab'), { deep: true })
        .find(b => String(b.props.children).toLowerCase().includes('potion'));
      H.act(() => tab.props.onClick());
      const btn = tree.root.findAll(n => n.type === 'button' && n.props.children === 'Use')[0];
      H.act(() => btn.props.onClick());
    });
    assert.equal(used, 'p', 'the potion went to ITEM_ACTIVATE, which spends the cost');
  });
  test('the rule follows the table, not the process default: a 2024 table read from a 2014 default', () => {
    const st = table('2024');
    assert.equal(under(st, () => get('activeRules')().modules.potions.cost), 'bonus');
    assert.equal(under(table('2014'), () => get('activeRules')().modules.potions.cost), 'action');
  });
});
