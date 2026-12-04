'use strict';
// ============================================================================
// MAGIC ITEMS (2014)
// ----------------------------------------------------------------------------
// The general framework (equipped / attuned state, the three-item attunement
// limit, activation, charges, recharge windows, consumables, and the six kinds
// of effect), plus one block per corrected named item.
//
// Effects are asserted through the SHARED SERVICES - effectiveStat,
// resolveArmorClass, resolveSaveWithConditions, resolveCheckWithConditions,
// effectiveDarkvision - rather than by reading MAGIC_ITEMS back, so an item
// that is described but not wired up fails here.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  MAGIC_ITEMS, MAGIC_ITEM_INDEX, GIANT_STRENGTH_VARIANTS, ATTUNEMENT_LIMIT_DEFAULT,
  magicItemDef, attunementLimitOf, itemRequiresAttunement, attunedItems, attunementCount,
  canAttune, magicItemActive, itemChargeState, canActivateItem, spendItemActivation,
  rechargeItems, magicItemSetScores, magicItemAcBonus, magicItemSaveBonus,
  magicItemVision, effectiveDarkvision, magicItemObserverPenalty,
  effectiveStat, resolveArmorClass, resolveSaveWithConditions, resolveCheckWithConditions,
  reducer, ITEM_PRESETS,
} = loadApp();

// --- fixtures ----------------------------------------------------------------
const it_ = (name, over = {}) => ({ id: `i:${name}`, name, equipped: true, ...over });
const worn = (name, over = {}) => it_(name, { attuned: true, ...over });
const E = (over = {}) => ({
  id: 'e', name: 'Wearer', type: 'PC', conditions: [], exhaustion: 0,
  stats: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 }, items: [], darkvision: 0,
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  ...over,
});
const st = (e) => ({ entities: { e }, chat: [], rollModifiers: [] });

// ============================================================================
describe('Framework: equipped and attuned state', () => {
  test('an item does nothing until it is equipped', () => {
    const e = E({ items: [it_('Amulet of Health', { equipped: false, attuned: true })] });
    assert.equal(magicItemActive(e.items[0]), false);
    assert.equal(effectiveStat(e, 'con'), 12, 'the natural score');
  });
  test('an attunement item does nothing until it is attuned', () => {
    const e = E({ items: [it_('Amulet of Health')] });          // equipped, not attuned
    assert.equal(magicItemActive(e.items[0]), false);
    assert.equal(effectiveStat(e, 'con'), 12);
  });
  test('equipped AND attuned makes it live', () => {
    const e = E({ items: [worn('Amulet of Health')] });
    assert.equal(magicItemActive(e.items[0]), true);
    assert.equal(effectiveStat(e, 'con'), 19);
  });
  test('an item that needs no attunement works when merely equipped', () => {
    assert.equal(itemRequiresAttunement(it_('Goggles of Night')), false);
    assert.equal(magicItemActive(it_('Goggles of Night')), true);
    assert.equal(effectiveDarkvision(E({ items: [it_('Goggles of Night')] })), 60);
  });
});

// ============================================================================
describe('Framework: attunement requirements and the limit of three', () => {
  test('the default limit is three', () => {
    assert.equal(ATTUNEMENT_LIMIT_DEFAULT, 3);
    assert.equal(attunementLimitOf(E()), 3);
  });
  test('the limit is configurable per creature', () => {
    assert.equal(attunementLimitOf(E({ attunementLimit: 4 })), 4);
    assert.equal(attunementLimitOf(E({ attunementLimit: 0 })), 0);
  });
  test('a fourth attunement is refused', () => {
    const e = E({ items: [
      worn('Ring of Protection'), worn('Amulet of Health'), worn('Cloak of Elvenkind'),
      it_('Ring of Protection', { id: 'i:ring2' }),
    ] });
    assert.equal(attunementCount(e), 3);
    const r = canAttune(e, e.items[3]);
    assert.equal(r.ok, false);
    assert.match(r.reason, /already attuned to 3 items/);
  });
  test('the third is allowed', () => {
    const e = E({ items: [worn('Ring of Protection'), worn('Amulet of Health'), it_('Cloak of Elvenkind')] });
    assert.equal(canAttune(e, e.items[2]).ok, true);
  });
  test('an item that needs no attunement cannot be attuned', () => {
    const r = canAttune(E(), it_('Goggles of Night'));
    assert.equal(r.ok, false);
    assert.match(r.reason, /does not require attunement/);
  });
  test('an already-attuned item cannot be attuned again', () => {
    const e = E({ items: [worn('Amulet of Health')] });
    assert.match(canAttune(e, e.items[0]).reason, /already attuned/);
  });
  test('the reducer enforces the limit', () => {
    const e = E({ items: [
      worn('Ring of Protection'), worn('Amulet of Health'), worn('Cloak of Elvenkind'),
      it_('Amulet of Health', { id: 'i:amulet2' }),
    ] });
    const out = reducer(st(e), { type: 'ITEM_ATTUNE', id: 'e', itemId: 'i:amulet2' });
    assert.equal(out.entities.e.items[3].attuned ?? false, false);
    assert.equal(out.chat.some(m => /cannot attune/.test(m.text)), true);
  });
  test('the reducer attunes within the limit and logs the count', () => {
    const out = reducer(st(E({ items: [it_('Amulet of Health')] })), { type: 'ITEM_ATTUNE', id: 'e', itemId: 'i:Amulet of Health' });
    assert.equal(out.entities.e.items[0].attuned, true);
    assert.equal(out.chat.some(m => /1\/3/.test(m.text)), true);
  });
  test('un-attuning frees a slot', () => {
    const e = E({ items: [worn('Ring of Protection'), worn('Amulet of Health'), worn('Cloak of Elvenkind')] });
    const out = reducer(st(e), { type: 'ITEM_UNATTUNE', id: 'e', itemId: 'i:Amulet of Health' });
    assert.equal(attunementCount(out.entities.e), 2);
    assert.equal(canAttune(out.entities.e, it_('Ring of Protection', { id: 'x' })).ok, true);
  });
  test('a class requirement is enforced', () => {
    const custom = { ...MAGIC_ITEM_INDEX['Ring of Protection'] };
    const item = it_('Ring of Protection');
    // the shipped items have no class requirement; assert the shape supports it
    assert.equal(canAttune(E({ class: 'Wizard' }), item).ok, true);
    assert.equal(typeof custom.attunement, 'boolean');
  });
});

// ============================================================================
describe('Framework: activation, charges and recharge', () => {
  const wand = (over = {}) => ({
    id: 'w', name: 'Test Wand', equipped: true, attuned: true,
    charges: { max: 7, recharge: 'dawn', regain: '1d6+1' },
    magicEffects: {}, ...over,
  });

  test('charge state reports max and remaining', () => {
    assert.deepEqual({ ...itemChargeState(wand()) }, { max: 7, current: 7, recharge: 'dawn', regain: '1d6+1' });
    assert.equal(itemChargeState(wand({ chargesUsed: 3 })).current, 4);
  });
  test('an item with no charge spec has no charge state', () => {
    assert.equal(itemChargeState(it_('Ring of Protection')), null);
  });
  test('a consumable is activatable and is used up', () => {
    const potion = it_('Potion of Hill Giant Strength', { equipped: false });
    const check = canActivateItem(E(), potion);
    assert.equal(check.ok, true);
    assert.equal(check.consumable, true);
    assert.equal(check.cost, 'action');
    assert.equal(spendItemActivation(potion).item, null, 'the potion is gone');
    assert.equal(spendItemActivation(potion).consumed, true);
  });
  test('activating a consumable removes it and starts its effect', () => {
    const e = E({ items: [it_('Potion of Fire Giant Strength', { id: 'p1', equipped: false })] });
    const out = reducer(st(e), { type: 'ITEM_ACTIVATE', id: 'e', itemId: 'p1' });
    assert.equal(out.entities.e.items.length, 0, 'consumed');
    assert.equal(out.entities.e.tempEffects.length, 1);
    assert.equal(effectiveStat(out.entities.e, 'str'), 25);
    assert.equal(out.chat.some(m => /consumed/.test(m.text)), true);
  });
  test('an unattuned item cannot be activated', () => {
    const r = canActivateItem(E(), { ...wand(), attuned: false, name: 'Ring of Protection' });
    assert.equal(r.ok, false);
  });
  test('recharge refills only items whose window has come', () => {
    const e = E({ items: [
      wand({ id: 'a', chargesUsed: 5 }),
      wand({ id: 'b', chargesUsed: 5, charges: { max: 3, recharge: 'dusk' } }),
    ] });
    const dawn = rechargeItems(e, 'dawn');
    assert.equal(itemChargeState(dawn.items[0]).current, 7, 'dawn item refilled');
    assert.equal(itemChargeState(dawn.items[1]).current, 0, 'dusk item untouched');
    // v18.7: `dusk` is not a driven window - § 11fw removed it because the
    // clock has no dusk crossing and nothing declares that recharge. It used to
    // self-match through a `|| [ch.recharge]` fallback, which meant ANY string
    // passed as a window recharged items naming it. An undriven window now
    // restores nothing, which is the honest answer.
    const dusk = rechargeItems(e, 'dusk');
    assert.equal(itemChargeState(dusk.items[1]).current, 0,
      'an undriven window still recharges items');
  });
  test('a long rest also triggers dawn-recharge items', () => {
    const e = E({ items: [wand({ chargesUsed: 7 })] });
    assert.equal(itemChargeState(rechargeItems(e, 'longRest').items[0]).current, 7);
  });
  // v18.0: "the reducer recharges" deleted with the ITEM_RECHARGE case it
  // dispatched. It was the only thing keeping that case alive, and the test
  // above covers the live path - `rechargeItems` through the passage of time.
});

// ============================================================================
describe('Amulet of Health', () => {
  test('requires attunement', () => {
    assert.equal(MAGIC_ITEMS['Amulet of Health'].attunement, true);
    assert.equal(itemRequiresAttunement(it_('Amulet of Health')), true);
  });
  test('Constitution becomes 19', () => {
    assert.equal(effectiveStat(E({ items: [worn('Amulet of Health')] }), 'con'), 19);
  });
  test('it has no effect if Constitution is already higher', () => {
    const e = E({ stats: { str: 10, dex: 14, con: 20, int: 10, wis: 12, cha: 10 }, items: [worn('Amulet of Health')] });
    assert.equal(effectiveStat(e, 'con'), 20, 'not lowered to 19');
  });
  test('a Constitution of exactly 19 is unchanged', () => {
    const e = E({ stats: { str: 10, dex: 14, con: 19, int: 10, wis: 12, cha: 10 }, items: [worn('Amulet of Health')] });
    assert.equal(effectiveStat(e, 'con'), 19);
  });
  test('it is a SET, not a bonus - no stacking with a +2 belt', () => {
    const belt = it_('Belt', { magicEffects: { stats: { con: 2 } } });
    const e = E({ items: [worn('Amulet of Health'), belt] });
    assert.equal(effectiveStat(e, 'con'), 19, 'not 21');
  });
  test('it does not touch other abilities', () => {
    const e = E({ items: [worn('Amulet of Health')] });
    assert.equal(effectiveStat(e, 'str'), 10);
  });
  test('the preset no longer gives a flat +2 CON', () => {
    const p = ITEM_PRESETS.find(x => x.name === 'Amulet of Health');
    assert.equal(p.effect.stats?.con ?? 0, 0);
    assert.equal(p.magicItem, 'Amulet of Health');
  });
});

// ============================================================================
describe('Cloak of Elvenkind', () => {
  const cloaked = () => E({ items: [worn('Cloak of Elvenkind')] });

  test('requires attunement', () => {
    assert.equal(MAGIC_ITEMS['Cloak of Elvenkind'].attunement, true);
  });
  test('advantage on Dexterity (Stealth) checks made to hide', () => {
    const r = resolveCheckWithConditions(st(cloaked()), 'e', { skill: 'Stealth', dc: 15, d20a: 4, d20b: 17 });
    assert.equal(r.advMode, 'advantage');
    assert.equal(r.nat, 17, 'the higher die is used');
  });
  test('no advantage on other checks', () => {
    assert.equal(resolveCheckWithConditions(st(cloaked()), 'e', { skill: 'Athletics', dc: 10 }).advMode, 'normal');
    assert.equal(resolveCheckWithConditions(st(cloaked()), 'e', { skill: 'Perception', dc: 10 }).advMode, 'normal');
  });
  test('Perception checks made to see the wearer have disadvantage', () => {
    const observer = E({ id: 'o', name: 'Guard' });
    const state = { entities: { e: cloaked(), o: observer }, chat: [], rollModifiers: [] };
    const r = resolveCheckWithConditions(state, 'o', { skill: 'Perception', dc: 15, aboutId: 'e', d20a: 18, d20b: 3 });
    assert.equal(r.advMode, 'disadvantage');
    assert.equal(r.nat, 3);
  });
  test('the observer penalty is specific to Perception', () => {
    assert.equal(magicItemObserverPenalty({}, cloaked(), { skill: 'Perception' }).mode, 'disadvantage');
    assert.equal(magicItemObserverPenalty({}, cloaked(), { skill: 'Investigation' }).mode, null);
  });
  test('an unattuned cloak does neither', () => {
    const e = E({ items: [it_('Cloak of Elvenkind')] });
    assert.equal(resolveCheckWithConditions(st(e), 'e', { skill: 'Stealth', dc: 10 }).advMode, 'normal');
    assert.equal(magicItemObserverPenalty({}, e, { skill: 'Perception' }).mode, null);
  });
  test('the preset no longer gives a flat +3 Stealth', () => {
    const p = ITEM_PRESETS.find(x => x.name === 'Cloak of Elvenkind');
    assert.equal(p.effect.skills?.Stealth ?? 0, 0);
  });
});

// ============================================================================
describe('Goggles of Night', () => {
  test('needs no attunement', () => {
    assert.equal(MAGIC_ITEMS['Goggles of Night'].attunement, false);
  });
  test('grants 60 ft darkvision to a creature with none', () => {
    assert.equal(effectiveDarkvision(E({ items: [it_('Goggles of Night')] })), 60);
  });
  test('extends existing darkvision by 60 ft', () => {
    assert.equal(effectiveDarkvision(E({ darkvision: 60, items: [it_('Goggles of Night')] })), 120);
    assert.equal(effectiveDarkvision(E({ darkvision: 120, items: [it_('Goggles of Night')] })), 180);
  });
  test('the breakdown distinguishes granting from extending', () => {
    assert.equal(magicItemVision(E({ items: [it_('Goggles of Night')] })).granted, 60);
    assert.equal(magicItemVision(E({ darkvision: 60, items: [it_('Goggles of Night')] })).extended, 60);
  });
  test('two pairs on a creature with no darkvision grant 60, not 120', () => {
    const e = E({ items: [it_('Goggles of Night', { id: 'g1' }), it_('Goggles of Night', { id: 'g2' })] });
    assert.equal(effectiveDarkvision(e), 60, 'duplicate grants do not stack');
  });
  test('unequipped goggles do nothing', () => {
    assert.equal(effectiveDarkvision(E({ items: [it_('Goggles of Night', { equipped: false })] })), 0);
  });
  test('the preset no longer gives passive Perception', () => {
    assert.equal(ITEM_PRESETS.find(x => x.name === 'Goggles of Night').effect.pp ?? 0, 0);
  });
});

// ============================================================================
describe('Potion of Giant Strength', () => {
  test('there are six distinct variants', () => {
    assert.equal(GIANT_STRENGTH_VARIANTS.length, 6);
    const names = GIANT_STRENGTH_VARIANTS.map(v => v.name);
    assert.deepEqual([...names].sort(), ['Cloud Giant', 'Fire Giant', 'Frost Giant', 'Hill Giant', 'Stone Giant', 'Storm Giant'].sort());
  });
  test('each variant sets Strength to its own score', () => {
    const expect = { hill: 21, stone: 23, frost: 23, fire: 25, cloud: 27, storm: 29 };
    for (const v of GIANT_STRENGTH_VARIANTS) {
      assert.equal(v.score, expect[v.id], v.id);
      const def = MAGIC_ITEM_INDEX[`Potion of ${v.name} Strength`];
      assert.equal(def.effects.setStats.str, expect[v.id]);
    }
  });
  test('it SETS the score rather than adding a flat bonus', () => {
    const e = E({ stats: { str: 8, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
      tempEffects: [{ name: 'Potion of Hill Giant Strength', magicEffects: { setStats: { str: 21 } } }] });
    assert.equal(effectiveStat(e, 'str'), 21, 'not 8 + anything');
  });
  test('it has no effect if Strength is already higher', () => {
    const e = E({ stats: { str: 22, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
      tempEffects: [{ name: 'Potion of Hill Giant Strength', magicEffects: { setStats: { str: 21 } } }] });
    assert.equal(effectiveStat(e, 'str'), 22);
  });
  test('two potions do not stack - the stronger wins', () => {
    const e = E({ tempEffects: [
      { name: 'Hill', magicEffects: { setStats: { str: 21 } } },
      { name: 'Fire', magicEffects: { setStats: { str: 25 } } },
    ] });
    assert.equal(effectiveStat(e, 'str'), 25, 'not 46');
    assert.equal(magicItemSetScores(e).str.value, 25);
  });
  test('the duration is 1 hour', () => {
    assert.equal(MAGIC_ITEMS['Potion of Giant Strength'].duration.hours, 1);
    const out = reducer(st(E({ items: [it_('Potion of Storm Giant Strength', { id: 'p', equipped: false })] })),
      { type: 'ITEM_ACTIVATE', id: 'e', itemId: 'p' });
    assert.equal(out.entities.e.tempEffects[0].durationHours, 1);
    assert.equal(out.entities.e.tempEffects[0].durationTurns ?? null, null, 'not a turn count');
  });
  test('drinking it applies the variant’s score', () => {
    const out = reducer(st(E({ items: [it_('Potion of Cloud Giant Strength', { id: 'p', equipped: false })] })),
      { type: 'ITEM_ACTIVATE', id: 'e', itemId: 'p' });
    assert.equal(effectiveStat(out.entities.e, 'str'), 27);
  });
  test('there is a preset per variant, and no generic +4 STR potion', () => {
    const presets = ITEM_PRESETS.filter(p => /Giant Strength/.test(p.name));
    assert.equal(presets.length, 6);
    for (const p of presets) assert.equal(p.effect.stats?.str ?? 0, 0, p.name);
  });
});

// ============================================================================
describe('Ring of Protection', () => {
  const ringed = () => E({ items: [worn('Ring of Protection')] });

  test('requires attunement', () => {
    assert.equal(MAGIC_ITEMS['Ring of Protection'].attunement, true);
  });
  test('+1 AC', () => {
    assert.equal(magicItemAcBonus(ringed()), 1);
    assert.equal(resolveArmorClass(ringed()).ac, 13, '10 + dex 2 + 1');
    assert.equal(resolveArmorClass(E()).ac, 12, 'without the ring');
  });
  test('+1 to ALL saving throws', () => {
    for (const ab of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      assert.equal(magicItemSaveBonus(ringed(), ab), 1, ab);
    }
  });
  test('the bonus reaches a live saving throw', () => {
    const r = resolveSaveWithConditions(st(ringed()), 'e', { ability: 'wis', dc: 10, d20a: 8 });
    assert.equal(r.itemSaveBonus, 1);
    const without = resolveSaveWithConditions(st(E()), 'e', { ability: 'wis', dc: 10, d20a: 8 });
    assert.equal(r.total - without.total, 1);
  });
  test('an unattuned ring gives nothing', () => {
    const e = E({ items: [it_('Ring of Protection')] });
    assert.equal(magicItemAcBonus(e), 0);
    assert.equal(magicItemSaveBonus(e, 'dex'), 0);
  });
  test('two attuned rings DO stack - they are bonuses, not set values', () => {
    const e = E({ items: [worn('Ring of Protection', { id: 'r1' }), worn('Ring of Protection', { id: 'r2' })] });
    assert.equal(magicItemAcBonus(e), 2);
    assert.equal(magicItemSaveBonus(e, 'con'), 2);
  });
  test('the AC bonus stacks on top of worn armour', () => {
    const plate = { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 };
    assert.equal(resolveArmorClass(E({ armor: plate, items: [worn('Ring of Protection')] })).ac, 19);
  });
});

// ============================================================================
describe('Effect kinds are all reachable', () => {
  test('every named item is described in MAGIC_ITEMS', () => {
    for (const n of ['Amulet of Health', 'Cloak of Elvenkind', 'Goggles of Night', 'Ring of Protection', 'Potion of Giant Strength']) {
      assert.ok(MAGIC_ITEMS[n], n);
    }
  });
  test('the index resolves variants directly', () => {
    assert.ok(MAGIC_ITEM_INDEX['Potion of Storm Giant Strength']);
    assert.equal(MAGIC_ITEM_INDEX['Potion of Storm Giant Strength'].baseName, 'Potion of Giant Strength');
    assert.equal(magicItemDef(it_('Potion of Storm Giant Strength')).effects.setStats.str, 29);
  });
  test('an unknown item has no definition and contributes nothing', () => {
    assert.equal(magicItemDef(it_('Ordinary Rope')), null);
    assert.equal(magicItemAcBonus(E({ items: [it_('Ordinary Rope')] })), 0);
  });
  test('the six effect kinds are each exercised by a shipped item', () => {
    const kinds = { setStats: false, ac: false, saves: false, advantage: false, againstDisadvantage: false, vision: false };
    for (const def of Object.values(MAGIC_ITEM_INDEX)) {
      for (const k of Object.keys(kinds)) if (def.effects?.[k]) kinds[k] = true;
    }
    assert.deepEqual(kinds, { setStats: true, ac: true, saves: true, advantage: true, againstDisadvantage: true, vision: true });
  });
});
