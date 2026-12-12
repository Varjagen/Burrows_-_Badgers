'use strict';
// ============================================================================
// CREATURE TYPE, ALL SENSES, PASSIVES, CARRY WEIGHT (v26.134, CONTRACT 11nz)
// ----------------------------------------------------------------------------
// Sheet step 7, findings 3, 4, 6 and 7 of the sheet review. There was no
// control for a creature's type anywhere, though spells such as Hold Person
// read it. A character's sheet had darkvision and light only, and showed the
// typed range, not what items made it. Passive Insight and Investigation were
// shown without a feat's bonus (Observant's +5) or advantage. Inventory said
// "carrying 85 lb" from its own sum and never showed the capacity or
// encumbrance. Two carrying-capacity formulas disagreed about size.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));

const PC = (o = {}) => ({ ...get('makeEntity')({ type: 'PC', name: 'Wren', class: 'Fighter', level: 1, race: 'Human' }), id: 'pc', ...o });
const goggles = { id: 'gog', name: 'Goggles of Night', list: 'equipment', equipped: true, qty: 1, weight: 0,
  effect: { senses: { darkvision: [{ op: 'min', ft: 60 }] } } };
const stateWith = (entity, rules = null) => {
  const s = A.migrateState(A.makeDefaultState());
  s.entities = { [entity.id]: entity }; s.entityOrder = [entity.id];
  if (rules) s.campaignRules = rules;
  return s;
};
function sheet(entity, { isDM = true, tab = 'combat', rules = null } = {}) {
  const calls = [];
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: isDM ? 'edit' : 'play',
    campaignState: stateWith(entity, rules), initialTab: tab, onField: (p) => calls.push(plain(p)) });
  const all = (p) => t.root.findAll(p, { deep: true });
  return { calls, all, t };
}

describe('Creature type', () => {
  test('a character’s Identity tab has a creature type select that writes `creatureType`', () => {
    const s = sheet(PC(), { tab: 'identity' });
    const sel = s.all(n => n.type === 'select' && n.props['aria-label'] === 'Creature type')[0];
    assert.ok(sel, 'there is a creature type control');
    assert.match(textOf(sel.children[0]), /rules use humanoid/);
    H.act(() => sel.props.onChange({ target: { value: 'undead' } }));
    assert.deepEqual(s.calls.pop(), { creatureType: 'undead' });
    H.act(() => sel.props.onChange({ target: { value: '' } }));
    assert.deepEqual(s.calls.pop(), { creatureType: null });
  });
  test('what it writes is what the rules read', () => {
    assert.equal(get('creatureTypeOf')(PC({ creatureType: 'undead' })), 'undead');
    assert.equal(get('creatureTypeOf')(PC({ creatureType: null })), 'humanoid');
  });
  test('a monster’s stat block has the same control', () => {
    const e = { ...get('makeEntity')({ type: 'Monster', name: 'Ghoul' }), id: 'm', creatureType: 'undead' };
    const s = sheet(e, { tab: 'overview' });
    const sel = s.all(n => n.type === 'select' && n.props['aria-label'] === 'Creature type')[0];
    assert.ok(sel);
    assert.equal(sel.props.value, 'undead');
  });
  test('a player sees it and cannot change it', () => {
    const s = sheet(PC({ creatureType: 'humanoid' }), { isDM: false, tab: 'identity' });
    assert.equal(s.all(n => n.type === 'select' && n.props['aria-label'] === 'Creature type')[0].props.disabled, true);
  });
  test('a custom type typed before keeps its value', () => {
    const s = sheet(PC({ creatureType: 'humanoid (elf)' }), { tab: 'identity' });
    const sel = s.all(n => n.type === 'select' && n.props['aria-label'] === 'Creature type')[0];
    assert.equal(sel.props.value, 'humanoid (elf)');
  });
});

describe('All senses on a character’s sheet', () => {
  const block = (s) => s.all(n => n.props && n.props['data-senses-block'])[0];
  test('four senses and light, each writing its own field', () => {
    const s = sheet(PC());
    const b = block(s);
    assert.ok(b, 'the senses block is on Combat');
    for (const k of ['darkvision', 'blindsight', 'tremorsense', 'truesight', 'lightRadius']) {
      assert.ok(b.find(n => n.type === 'input' && n.props['data-field'] === k), k);
    }
  });
  test('what an item adds is shown, by name, with the total vision uses', () => {
    const e = PC({ items: [goggles] });
    assert.equal(get('effectiveSenses')(e).darkvision, 60);
    const b = block(sheet(e));
    const dv = b.find(n => n.props && n.props['data-derived'] === 'darkvision');
    assert.match(textOf(dv), /now 60 ft: Goggles of Night: at least 60 ft/);
  });
  test('a darkvision that differs from the species is marked, and Use puts the species’ back', () => {
    const e = PC({ race: 'Elf', darkvision: 120 });
    const s = sheet(e);
    const dv = block(s).find(n => n.props && n.props['data-derived'] === 'darkvision');
    assert.equal(dv.props['data-overridden'], 'true');
    assert.match(textOf(dv), /typed \(Elf gives 60\)/);
    const use = dv.find(n => n.type === 'button');
    H.act(() => use.props.onClick());
    assert.deepEqual(s.calls.pop(), { darkvision: 60 });
  });
  test('a familiar, which has no stat block editor, gets all four senses, once', () => {
    const fam = { ...get('makeEntity')({ type: 'Familiar', name: 'Owl' }), id: 'f' };
    const s = sheet(fam, { tab: 'overview' });
    assert.ok(block(s), 'the senses block');
    assert.ok(block(s).find(n => n.type === 'input' && n.props['data-field'] === 'blindsight'), 'blindsight, missing before');
    assert.equal(s.all(n => n.type === 'input' && /^Darkvision in feet/.test(n.props['aria-label'] || '')).length, 1, 'one darkvision box');
  });
  test('a player sees their senses read-only at a default table', () => {
    const b = block(sheet(PC(), { isDM: false }));
    for (const k of ['blindsight', 'tremorsense', 'truesight']) {
      assert.equal(b.find(n => n.type === 'input' && n.props['data-field'] === k).props.readOnly, true, k);
    }
  });
  test('a walking speed that differs from the species is marked', () => {
    const s = sheet(PC({ race: 'Elf', speed: 40, speeds: { walk: 40 } }));
    const mark = s.all(n => n.props && n.props['data-derived'] === 'walk')[0];
    assert.ok(mark);
    assert.match(textOf(mark), /typed \(Elf gives 30\)/);
  });
});

describe('Passive Perception, Insight and Investigation', () => {
  test('Observant’s +5 reaches passive Investigation; before, the sheet left it out', () => {
    const e = get('applyLevelUp')(PC({ class: 'Fighter', level: 3 }), { level: 4, asi: { level: 4, feat: 'Observant' } });
    const plainInv = get('passiveScoreOf')(PC({ class: 'Fighter', level: 4 }), 'Investigation').score;
    assert.equal(get('passiveScoreOf')(e, 'Investigation').score, plainInv + 5);
    assert.match(get('passiveScoreOf')(e, 'Investigation').sources, /feats \+5/);
  });
  test('an item’s passive Perception bonus and a printed passive count for Perception only', () => {
    const e = PC({ passivePerception: 18, items: [{ id: 'x', name: 'Sentinel Charm', equipped: true, effect: { pp: 2 } }] });
    const ins = get('passiveScoreOf')(e, 'Insight');
    assert.equal(ins.score, 10 + get('skillCheckMod')(e, 'Insight'));
    assert.equal(ins.overridden, false);
    assert.equal(get('passiveScoreOf')(e, 'Perception').score, 18);
  });
  test('the Abilities tab shows all three, with Perception’s GM override', () => {
    const s = sheet(PC({ passivePerception: 15 }), { tab: 'abilities' });
    const b = s.all(n => n.props && n.props['data-passives-block'])[0];
    assert.ok(b);
    assert.deepEqual(plain(b.findAll(n => n.props && n.props["data-derived"] && n.props["data-derived"].startsWith("passive")).map(n => n.props["data-derived"])),
      ['passivePerception', 'passiveInsight', 'passiveInvestigation']);
    const pp = b.find(n => n.props && n.props['data-derived'] === 'passivePerception');
    assert.equal(pp.props['data-overridden'], 'true');
    const clear = pp.find(n => n.type === 'button');
    H.act(() => clear.props.onClick());
    assert.deepEqual(s.calls.pop(), { passivePerception: null });
  });
  test('passive Perception has one home: not on Combat any more', () => {
    const s = sheet(PC());
    assert.equal(s.all(n => n.props && n.props['data-derived'] === 'passivePerception').length, 0);
  });
});

describe('Carry weight and encumbrance', () => {
  const pack = (lb) => ({ id: 'p', name: 'Pack', list: 'misc', qty: 1, weight: lb });
  test('the two capacity formulas agree, size included', () => {
    const big = PC({ sizeCategory: 'Large', size: 'Large', stats: { str: 14, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } });
    assert.equal(get('carryCapacity')(big), get('carryingCapacityOf')(big));
    assert.equal(get('carryCapacity')(big), 420);
  });
  test('the GM’s override replaces the capacity and moves the variant steps with it', () => {
    const e = PC({ stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, carryCapacityOverride: 300, items: [pack(120)] });
    const state = stateWith(e, { encumbrance: 'variant' });
    assert.equal(get('carryingCapacityOf')(e), 300);
    const enc = get('encumbranceOf')(e, state);
    assert.equal(enc.tier, 'light', '120 lb is over 100 (5 × 20), under 200');
    assert.deepEqual(plain(enc.thresholds.map(t => t.overLb)), [100, 200]);
    const plainEnc = get('encumbranceOf')({ ...e, carryCapacityOverride: null }, state);
    assert.equal(plainEnc.tier, 'heavy', 'without it, 120 lb is over 100 (10 × 10)');
  });
  test('the GM may write the override; a player may not', () => {
    assert.equal(get('canPlayerWriteField')('carryCapacityOverride', { isDM: true }).ok, true);
    assert.equal(get('canPlayerWriteField')('carryCapacityOverride', { isDM: false, owns: true, sheetMode: 'edit', state: A.migrateState(A.makeDefaultState()) }).ok, false);
  });
  test('Inventory shows carried against capacity, and the variant rule’s status', () => {
    const e = PC({ stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items: [pack(60)] });
    const s = sheet(e, { tab: 'inventory', rules: { encumbrance: 'variant' } });
    const b = s.all(n => n.props && n.props['data-carrying-block'])[0];
    assert.ok(b, 'the carrying block is on Inventory');
    assert.match(textOf(b), /60 lb\s+of\s+150 lb/);
    assert.equal(b.find(n => n.props && n.props['data-encumbrance']).props['data-encumbrance'], 'light');
    assert.match(textOf(b), /speed -10 ft/);
    const cap = b.find(n => n.props && n.props['data-derived'] === 'carryCapacity');
    assert.match(textOf(cap), /STR 10 × 15/);
  });
  test('with the variant rule off, only capacity is judged', () => {
    const e = PC({ stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items: [pack(60)] });
    const b = sheet(e, { tab: 'inventory' }).all(n => n.props && n.props['data-carrying-block'])[0];
    assert.equal(b.find(n => n.props && n.props['data-encumbrance']).props['data-encumbrance'], 'none');
    assert.match(textOf(b), /Variant encumbrance is off/);
  });
  test('a player sees the capacity and cannot override it', () => {
    const b = sheet(PC(), { tab: 'inventory', isDM: false }).all(n => n.props && n.props['data-carrying-block'])[0];
    assert.equal(b.findAll(n => n.type === 'input').length, 0);
  });
});
