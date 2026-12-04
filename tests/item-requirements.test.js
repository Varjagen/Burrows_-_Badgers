'use strict';
// ============================================================================
// ITEM REQUIREMENTS AND ONE ACTIVATION GATE (v12.7)
// ----------------------------------------------------------------------------
// Two faults, one fix.
//
// `activeItemEffects` gated ONLY on `equipped`. `magicItemActive` also required
// attunement. So an unattuned Ring of Protection contributed its basic effect
// bag while its magic-item effects were correctly suppressed: the same item was
// on and off at once, depending which pipeline asked.
//
// And nothing could express "requires Strength 15".
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const evaluate = get('evaluateItemRequirements');
const activation = get('itemActivation');
const isActive = get('itemIsActive');
const reqOf = get('itemRequirements');
const effects = get('activeItemEffects');

const EFFECT = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
  damage: 0, resist: [], immune: [], vulnerable: [], ...o });
const item = (o = {}) => ({ id: 'i1', name: 'Giant Boots', list: 'equipment', slot: 'feet',
  equipped: true, qty: 1, effect: EFFECT({ speed: 10 }), ...o });
const hero = (stats = {}, items = []) => ({ id: 'e', name: 'Wren', type: 'PC',
  stats: { str: 12, dex: 10, con: 10, int: 11, wis: 10, cha: 10, ...stats }, items });

// ============================================================================
describe('The evaluator returns the specified shape', () => {
  const boots = item({ requirements: { abilities: { str: 15 } } });

  test('a failure lists the ability, the requirement and the actual score', () => {
    const v = evaluate(hero({}, [boots]), boots);
    assert.equal(v.ok, false);
    assert.deepEqual({ ...v.failures[0] }, { ability: 'str', required: 15, actual: 12 });
  });

  test('and explains itself in words', () => {
    assert.match(evaluate(hero({}, [boots]), boots).reason, /Requires Strength 15, currently 12/);
  });

  test('a met requirement passes with no failures', () => {
    const v = evaluate(hero({ str: 16 }, [boots]), boots);
    assert.equal(v.ok, true);
    assert.deepEqual([...v.failures], []);
    assert.equal(v.reason, null);
  });

  test('several requirements must ALL be met', () => {
    const both = item({ requirements: { abilities: { str: 15, int: 13 } } });
    const v = evaluate(hero({ str: 16 }, [both]), both);
    assert.equal(v.ok, false, 'meeting one requirement was enough');
    assert.equal(v.failures.length, 1);
    assert.equal(v.failures[0].ability, 'int');
  });

  test('and all failures are reported, not just the first', () => {
    const both = item({ requirements: { abilities: { str: 15, int: 13 } } });
    assert.equal(evaluate(hero({}, [both]), both).failures.length, 2);
  });
});

describe('An item cannot satisfy its own requirement', () => {
  test('not through its own ability bonus', () => {
    // +4 STR on boots that require STR 15, on a STR 12 character
    const boots = item({ effect: EFFECT({ stats: { str: 4 } }), requirements: { abilities: { str: 15 } } });
    const v = evaluate(hero({}, [boots]), boots);
    assert.equal(v.ok, false, 'the item qualified itself');
    assert.equal(v.failures[0].actual, 12, 'its own bonus was counted');
  });

  test('but ANOTHER item\'s bonus does count', () => {
    const belt = item({ id: 'belt', name: 'Belt', effect: EFFECT({ stats: { str: 4 } }) });
    const boots = item({ requirements: { abilities: { str: 15 } } });
    assert.equal(evaluate(hero({}, [belt, boots]), boots).ok, true,
      'a legitimate external bonus was ignored');
  });
});

describe('Requirements gate the purposes they are given', () => {
  test('a requirement scoped to equipping does not block activation', () => {
    const it = item({ requirements: { abilities: { str: 15 }, appliesTo: ['equip'] } });
    assert.equal(evaluate(hero({}, [it]), it, 'equip').ok, false);
    assert.equal(evaluate(hero({}, [it]), it, 'activate').ok, true);
  });

  test('an unscoped requirement applies to all three', () => {
    const it = item({ requirements: { abilities: { str: 15 } } });
    for (const p of ['equip', 'attune', 'activate']) {
      assert.equal(evaluate(hero({}, [it]), it, p).ok, false, `${p} was not gated`);
    }
  });

  test('a nonsense minimum is clamped rather than trusted', () => {
    const it = item({ requirements: { abilities: { str: 999, dex: -4 } } });
    assert.equal(reqOf(it).abilities.str, 30);
    assert.equal(reqOf(it).abilities.dex, undefined, 'a negative minimum should be dropped');
  });
});

// ============================================================================
describe('One gate, asked by every pipeline', () => {
  test('an unequipped item contributes nothing', () => {
    assert.equal(isActive(hero(), item({ equipped: false })), false);
  });

  test('an unattuned item that requires attunement contributes nothing', () => {
    const ring = item({ attunement: true, attuned: false });
    assert.equal(isActive(hero(), ring), false);
  });

  test('THE BUG: its basic effects were still applied', () => {
    // `activeItemEffects` used to filter on `equipped` alone
    const ring = item({ attunement: true, attuned: false, effect: EFFECT({ ac: 2 }) });
    const sum = effects(hero({}, [ring])).reduce((a, e) => a + e.ac, 0);
    assert.equal(sum, 0, 'an unattuned item still granted its AC bonus');
  });

  test('and they apply once it IS attuned', () => {
    const ring = item({ attunement: true, attuned: true, effect: EFFECT({ ac: 2 }) });
    assert.equal(effects(hero({}, [ring])).reduce((a, e) => a + e.ac, 0), 2);
  });

  test('an unqualified item contributes nothing', () => {
    const boots = item({ requirements: { abilities: { str: 15 } } });
    assert.equal(effects(hero({}, [boots])).reduce((a, e) => a + e.speed, 0), 0);
  });

  test('and a qualified one does', () => {
    const boots = item({ requirements: { abilities: { str: 15 } } });
    assert.equal(effects(hero({ str: 16 }, [boots])).reduce((a, e) => a + e.speed, 0), 10);
  });

  test('the gate says WHY, not just no', () => {
    const boots = item({ requirements: { abilities: { str: 15 } } });
    const a = activation(hero({}, [boots]), boots);
    assert.equal(a.active, false);
    assert.match(a.reason, /Strength 15/);
    assert.equal(a.requirement, true);
  });

  test('both pipelines consult it', () => {
    assert.match(SRC, /filter\(i => itemIsActive\(e, i\)\)/);
    assert.match(SRC, /if \(!magicItemActive\(i, entity\)\) continue;/);
  });

  test('temporary effects are unaffected by equip state', () => {
    // a quaffed potion is not an equipped item and must keep working
    const e = { ...hero(), tempEffects: [{ id: 't', name: 'Potion', effect: EFFECT({ speed: 10 }) }] };
    assert.equal(effects(e).reduce((a, x) => a + x.speed, 0), 10);
  });
});

// ============================================================================
describe('Failing a requirement later does not destroy the item', () => {
  const boots = item({ equipped: true, attuned: true, attunement: true,
    requirements: { abilities: { str: 15 } } });
  const weakened = hero({ str: 8 }, [boots]);

  test('the item stays in the inventory', () => {
    assert.equal(weakened.items.length, 1);
  });

  test('it keeps its equipped and attuned state', () => {
    assert.equal(weakened.items[0].equipped, true);
    assert.equal(weakened.items[0].attuned, true);
  });

  test('but its effects are suppressed', () => {
    assert.equal(isActive(weakened, boots), false);
  });

  test('and the row says so', () => {
    assert.match(SRC, /Requirements not met/);
  });

  test('nothing unequips or unattunes it automatically', () => {
    const i = SRC.indexOf('const toggleEquip = (it) =>');
    const block = SRC.slice(i, i + 700);
    assert.match(block, /if \(!it\.equipped\) \{/,
      'requirements should be checked on the way IN only');
  });
});

// ============================================================================
describe('Old saves are unaffected', () => {
  test('an item with no requirements has none', () => {
    const plain = item({});
    assert.deepEqual({ ...reqOf(plain).abilities }, {});
    assert.equal(evaluate(hero({}, [plain]), plain).ok, true);
  });

  test('and is still active', () => {
    assert.equal(isActive(hero(), item({})), true);
  });

  test('a malformed requirements blob does not throw', () => {
    for (const bad of [{ requirements: null }, { requirements: 'x' },
      { requirements: { abilities: null } }, { requirements: { abilities: { str: 'big' } } }]) {
      assert.doesNotThrow(() => evaluate(hero(), item(bad)));
    }
  });

  test('an unknown appliesTo entry is ignored, not obeyed', () => {
    const it = item({ requirements: { abilities: { str: 15 }, appliesTo: ['nonsense'] } });
    assert.deepEqual([...reqOf(it).appliesTo], ['equip', 'attune', 'activate'],
      'an unrecognised scope should fall back to gating everything');
  });
});

// ============================================================================
describe('Skill modifiers are signed and editable', () => {
  test('the control is a number input, not an add-at-plus-one tag', () => {
    assert.match(SRC, /className="inv-skill-val"/);
    assert.equal(/inv-skill-tag">\{k\} \+\{v\}/.test(SRC), false,
      'the read-only +1 tag is still there');
  });

  test('a negative value reaches real skill checks', () => {
    const cloak = item({ effect: EFFECT({ skills: { Stealth: -3 } }) });
    assert.equal(get('itemSkillBonus')(hero({}, [cloak]), 'Stealth'), -3);
  });

  test('a positive one does too', () => {
    const boots = item({ effect: EFFECT({ skills: { Acrobatics: 2 } }) });
    assert.equal(get('itemSkillBonus')(hero({}, [boots]), 'Acrobatics'), 2);
  });

  test('several skills on one item all apply', () => {
    const it = item({ effect: EFFECT({ skills: { Acrobatics: 2, Stealth: -1 } }) });
    const e = hero({}, [it]);
    assert.equal(get('itemSkillBonus')(e, 'Acrobatics'), 2);
    assert.equal(get('itemSkillBonus')(e, 'Stealth'), -1);
  });

  test('and a suppressed item contributes no skill bonus', () => {
    const it = item({ effect: EFFECT({ skills: { Acrobatics: 2 } }),
      requirements: { abilities: { str: 15 } } });
    assert.equal(get('itemSkillBonus')(hero({}, [it]), 'Acrobatics'), 0,
      'an item that is doing nothing still boosted a skill');
  });
});

// ============================================================================
// INVENTORY BADGES (v12.9)
// ----------------------------------------------------------------------------
// A row carried one dense effect string. The facts a player checks mid-turn -
// is it on, is it working, how many charges are left - were either buried in
// that string or nowhere.
// ============================================================================
describe('An inventory row states its facts', () => {
  const row = (it) => {
    const tree = H.renderTree(get('InventoryManager'), {
      entity: hero({}, [it]), canEdit: true, onField: () => {}, onPlace: null });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('equipped and attuned are shown', () => {
    const h = row(item({ equipped: true, attunement: true, attuned: true }));
    assert.match(h, /Equipped/);
    assert.match(h, /Attuned/);
  });

  test('charges remaining are shown as a count', () => {
    const h = row(item({ uses: { max: 3, current: 2, per: 'long' } }));
    assert.match(h, /2\/3 uses/);
  });

  test('a preset is distinguished from a custom item', () => {
    assert.match(row(item({ preset: 'healpotion' })), /Preset/);
    assert.equal(/Preset/.test(row(item({ preset: 'custom' }))), false);
  });

  test('an unmet requirement is a badge, not a hidden fact', () => {
    const h = row(item({ requirements: { abilities: { str: 15 } } }));
    assert.match(h, /Requirements not met/);
  });

  test('and a met one produces no badge at all', () => {
    const tree = H.renderTree(get('InventoryManager'), {
      entity: hero({ str: 18 }, [item({ requirements: { abilities: { str: 15 } } })]),
      canEdit: true, onField: () => {}, onPlace: null });
    assert.equal(/Requirements not met/.test(JSON.stringify(tree.toJSON() ?? '')), false);
    tree.unmount();
  });

  test('an item with nothing to say gets no badge row', () => {
    const h = row({ id: 'p', name: 'Rope', list: 'misc', qty: 1, effect: EFFECT() });
    assert.equal(/inv-badges/.test(h), false, 'an empty badge row is still a row');
  });
});

describe('The effect summary is readable', () => {
  const label = (eff) => {
    const it = item({ effect: EFFECT(eff) });
    const tree = H.renderTree(get('InventoryManager'), {
      entity: hero({}, [it]), canEdit: true, onField: () => {}, onPlace: null });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('abbreviations are spelled out', () => {
    const h = label({ pp: 2, damage: 1 });
    assert.match(h, /Passive Perception/);
    assert.match(h, /damage/);
    assert.equal(/\+2 PP/.test(h), false, 'the abbreviation survives');
  });

  test('signs are always shown, including negative ones', () => {
    assert.match(label({ speed: -10 }), /-10 ft/);
    assert.match(label({ ac: 1 }), /\+1 AC/);
  });

  test('a sense modification is summarised', () => {
    // v12.8 made these expressible and nothing showed them
    assert.match(label({ senses: { darkvision: [{ op: 'add', ft: 60 }] } }), /Darkvision \+60 ft/);
  });

  test('a cap reads as a cap, not as a bonus', () => {
    assert.match(label({ senses: { darkvision: [{ op: 'cap', ft: 30 }] } }), /capped at 30 ft/);
  });

  test('and a skill modifier shows its value', () => {
    assert.match(label({ skills: { Acrobatics: 2 } }), /\+2 Acrobatics/);
  });
});

// ============================================================================
// A USE THAT APPLIED NOTHING (v13.8)
// ----------------------------------------------------------------------------
// The activate path decided whether an item DID anything with a hardcoded list:
// ac, speed, pp, hpMax, damage, stats, skills. Everything else was invisible to
// it, so an item whose only effect was a saving-throw bonus, a sense, a
// resistance, an immunity, a vulnerability, an advantage clause or a condition
// SPENT A USE AND APPLIED NOTHING.
//
// Third time this session for this exact shape: an enumeration of what counts,
// which silently drops whatever is not on it and never fails as the schema
// grows (see also the preset copier and the saving-throw row).
// ============================================================================
describe('Every kind of effect counts as an effect', () => {
  const has = get('itemHasEffects');
  const it = (o) => ({ id: 'x', name: 'Charm', effect: EFFECT(), ...o });

  const kinds = [
    ['an armour bonus', { effect: EFFECT({ ac: 1 }) }],
    ['a speed change', { effect: EFFECT({ speed: -5 }) }],
    ['an ability bonus', { effect: EFFECT({ stats: { str: 1 } }) }],
    ['a skill bonus', { effect: EFFECT({ skills: { Stealth: 2 } }) }],
    ['a SENSE', { effect: EFFECT({ senses: { darkvision: [{ op: 'min', ft: 60 }] } }) }],
    ['a RESISTANCE', { effect: EFFECT({ resist: ['Fire'] }) }],
    ['an IMMUNITY', { effect: EFFECT({ immune: ['Poison'] }) }],
    ['a VULNERABILITY', { effect: EFFECT({ vulnerable: ['Cold'] }) }],
    ['a SAVING THROW bonus', { magicEffects: { saves: { wis: 2 } } }],
    ['ADVANTAGE', { magicEffects: { advantage: [{ kind: 'check' }] } }],
    ['DISADVANTAGE', { magicEffects: { disadvantage: [{ kind: 'check' }] } }],
    ['a CONDITION alone', { applyCondition: 'Frightened' }],
    ['an aura', { aura: { radiusFt: 10, effect: EFFECT({ speed: 5 }) } }],
  ];
  for (const [label, over] of kinds) {
    test(`${label} counts`, () => {
      assert.equal(has(it(over)), true, `${label} was treated as no effect at all`);
    });
  }

  test('and an item with genuinely nothing does not', () => {
    assert.equal(has(it({})), false);
    assert.equal(has(null), false);
  });

  test('an empty container does not count as content', () => {
    // `{ stats: {} }` and `resist: []` are absence, not presence
    assert.equal(has(it({ effect: EFFECT({ stats: {}, skills: {}, resist: [] }) })), false);
    assert.equal(has(it({ magicEffects: { advantage: [], saves: {} } })), false);
  });

  test('the hardcoded list is gone', () => {
    assert.equal(/const meaningful = eff\.ac \|\| eff\.speed/.test(SRC), false);
    assert.match(SRC, /if \(itemHasEffects\(it\) && Number\(it\.duration\?\.turns\) > 0\)/);
  });
});

describe('Using the item applies what it configures', () => {
  const activate = (over) => {
    const item = { id: 'i1', name: 'Charm', list: 'equipment', qty: 1,
      uses: { max: 2, current: 2, per: 'long' }, duration: { turns: 3 },
      effect: EFFECT(), ...over };
    let applied = null;
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'e', name: 'W', type: 'PC', conditions: [], hp: { current: 5, max: 5 },
        stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        items: [item], tempEffects: [] },
      canEdit: true, onPlace: null,
      onField: (p) => { if (p.tempEffects) applied = p.tempEffects; } });
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => String(b.props.children) === 'Activate');
    if (btn) H.act(() => { btn.props.onClick(); });
    tree.unmount();
    return applied;
  };

  test('a saving-throw charm leaves a temp effect', () => {
    const t = activate({ magicEffects: { saves: { wis: 2 } } });
    assert.ok(t && t.length, 'a use was spent and nothing happened');
  });

  test('and the bonus travels with it', () => {
    const t = activate({ magicEffects: { saves: { wis: 2 } } });
    assert.equal(t[0].effect.saves.wis, 2, 'the saves were dropped from the temp effect');
  });

  test('a condition-only charm applies the condition', () => {
    const t = activate({ applyCondition: 'Frightened' });
    assert.equal(t[0].condition, 'Frightened');
  });

  test('a resistance charm applies too', () => {
    const t = activate({ effect: EFFECT({ resist: ['Fire'] }) });
    assert.ok([...t[0].effect.resist].includes('Fire'));
  });

  test('an advantage charm carries its CLAUSES, or they do nothing', () => {
    const t = activate({ magicEffects: { advantage: [{ kind: 'check', skill: 'Stealth' }] } });
    assert.ok(t[0].advantage && t[0].advantage.length,
      'the clause was left behind, so the advantage was never granted');
  });

  test('and that clause reaches the collector', () => {
    const t = activate({ magicEffects: { advantage: [{ kind: 'check', skill: 'Stealth' }] } });
    const holder = { id: 'e', name: 'W', type: 'PC', conditions: [], tempEffects: t, items: [],
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    assert.deepEqual([...get('magicItemClauses')(holder)].map(c => c.rule.grants.mode),
      ['advantage']);
  });

  test('an item that does nothing leaves nothing behind', () => {
    assert.equal(activate({}), null);
  });

  test('the reducer path copies a custom item\u2019s effects too', () => {
    // v19.7: this pinned the SOURCE of the gate - including the
    // `duration?.turns > 0` clause that made a durationless consumable a silent
    // no-op. Asserting the behaviour instead: a custom item's effects arrive.
    const { loadApp: la } = require('./load-app.js');
    const A4 = la();
    const item = { id: 'x', name: 'Brew', list: 'potion', qty: 1,
      effect: { ...EFFECT(), skills: { Acrobatics: 2 } } };
    const st = A4.migrateState(A4.makeDefaultState());
    st.entities = { p: { id: 'p', name: 'W', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { dex: 10 }, items: [item], tempEffects: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    const after = A4.reducer(st, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'x' }).entities.p;
    assert.equal((after.tempEffects || []).length, 1);
  });
});

// ============================================================================
// FOOD COULD NOT BE EATEN (v13.9)
// ----------------------------------------------------------------------------
// The badge, the library facet and the reference card all said a consumable was
// `potion || food`. The Use button said `potion`. So bread was labelled
// Consumable, filtered as Consumable and described as Consumable, and had no
// way to be eaten.
//
// One predicate now answers the question in all four places.
// ============================================================================
describe('Consumable means one thing', () => {
  const isConsumable = get('itemIsConsumable');

  test('a potion is consumable', () => {
    assert.equal(isConsumable({ list: 'potion' }), true);
  });

  test('and so is food', () => {
    assert.equal(isConsumable({ list: 'food' }), true);
  });

  test('a sword is not', () => {
    assert.equal(isConsumable({ list: 'equipment' }), false);
    assert.equal(isConsumable({ list: 'misc' }), false);
    assert.equal(isConsumable(null), false);
  });

  test('no site answers the question its own way any more', () => {
    assert.equal(/list === 'potion'/.test(SRC), false,
      'a hand-rolled potion check survives');
    assert.ok((SRC.match(/itemIsConsumable\(/g) || []).length >= 4,
      'not every site uses the shared predicate');
  });
});

describe('Bread can be eaten', () => {
  const use = (item, tab) => {
    let got = null;
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'e', name: 'W', type: 'PC', conditions: [], hp: { current: 4, max: 10 },
        stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        items: [item], tempEffects: [] },
      canEdit: true, onPlace: null, onField: (p) => { got = p; } });
    const tabs = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-tab'), { deep: true });
    const want = tabs.find(b => String(b.props.children).toLowerCase().includes(tab));
    if (want) H.act(() => { want.props.onClick(); });
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => String(b.props.children) === 'Use');
    const present = !!btn;
    if (btn) H.act(() => { btn.props.onClick(); });
    tree.unmount();
    return { present, got };
  };
  const bread = (o = {}) => ({ id: 'b1', name: 'Bread', list: 'food', qty: 2,
    effect: EFFECT(), heal: { count: 1, sides: 4, flat: 0 }, ...o });

  test('it has a Use button', () => {
    assert.equal(use(bread(), 'food').present, true,
      'food is labelled consumable and cannot be consumed');
  });

  test('eating it reduces the stack', () => {
    const { got } = use(bread(), 'food');
    assert.equal(got.items[0].qty, 1);
  });

  test('and it heals, through the same pipeline a potion uses', () => {
    // v16.6: this asserted `got.hp`, which `ENTITY_PATCH` was stripping all
    // along - the test was reading the patch rather than the outcome, so it
    // passed while nothing healed. The heal is on `onHpAdjust` now.
    const heals = [];
    const item = bread();
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'e', name: 'W', type: 'PC', conditions: [], hp: { current: 4, max: 10 },
        stats: {}, items: [item], tempEffects: [] },
      canEdit: true, onPlace: null, onField: () => {},
      onHpAdjust: (amt) => heals.push(amt) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const tab = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-tab'), { deep: true })
      .find(b => /food/i.test(text(b)));
    if (tab) H.act(() => { tab.props.onClick(); });
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).trim() === 'Use');
    H.act(() => { btn.props.onClick(); });
    tree.unmount();
    assert.equal(heals.length, 1, 'the food healed nothing');
    assert.ok(heals[0] > 0);
  });

  test('a potion is unaffected by the change', () => {
    const potion = { id: 'p1', name: 'Potion', list: 'potion', qty: 1,
      effect: EFFECT(), heal: { count: 2, sides: 4, flat: 2 } };
    assert.equal(use(potion, 'potion').present, true);
  });

  test('food obeys requirements like everything else', () => {
    // a refusal calls onField NOT AT ALL, rather than calling it with a patch
    // that happens to lack `items` - so the assertion is on the whole call
    const guarded = bread({ requirements: { abilities: { str: 18 } } });
    const { got } = use(guarded, 'food');
    assert.equal(got, null, 'an unqualified character ate it anyway');
  });

  test('equipment still has no Use button', () => {
    const sword = { id: 's', name: 'Sword', list: 'equipment', qty: 1, effect: EFFECT() };
    assert.equal(use(sword, 'equip').present, false);
  });
});

describe('Consuming and activating agree about effects', () => {
  test('consume uses the shared evaluator, not its own list', () => {
    // it carried a LONGER enumeration than the one v13.8 replaced, which is how
    // it survived that fix: it listed resistances but still missed saves,
    // senses and clauses
    const i = SRC.indexOf('const consume = (it) =>');
    const block = SRC.slice(i, i + 2200);
    assert.match(block, /if \(itemHasEffects\(it\)\)/);
    assert.equal(/const hasEff = eff\.ac \|\| eff\.speed/.test(block), false);
  });

  test('and builds its temp effect the same way', () => {
    const i = SRC.indexOf('const consume = (it) =>');
    assert.match(SRC.slice(i, i + 2200), /itemTempEffect\(it\)/);
  });
});

// ============================================================================
// HEALING POTIONS DID NOT HEAL (v16.6)
// ----------------------------------------------------------------------------
// `consume()` built `{items, tempEffects, hp, conditions, deathSaves}` and sent
// it through `onField`. For a DM that becomes `ENTITY_PATCH`, whose guard
// strips `hp`, `tempHp` and `deathSaves` unless `viaPipeline` is set:
//
//   potion qty: 1 (was 2)
//   hp after  : {"current":4,"max":20}   (consume() computed 13/20)
//   chat      : HP guard: Blocked a direct edit of hp, deathSaves
//
// The potion was spent and the hit points were not. For a player
// `filterPlayerPatch` refused the same three keys. The guard was right - this
// was the caller that should have used the pipeline.
// ============================================================================
describe('Quaffing a potion heals', () => {
  const potion = (o = {}) => ({ id: 'p', name: 'Potion of Healing', list: 'potion',
    qty: 2, effect: EFFECT(), heal: { count: 2, sides: 4, flat: 2 }, ...o });
  const drink = (item, entityOver = {}) => {
    const ent = { id: 'f', name: 'Fennimore', type: 'PC', conditions: [],
      hp: { current: 4, max: 20 }, stats: {}, items: [item], ...entityOver };
    let patch = null; const heals = []; const conds = [];
    const tree = H.renderTree(get('InventoryManager'), { entity: ent, canEdit: true,
      onPlace: null, onField: (p) => { patch = p; },
      onHpAdjust: (amt, meta) => heals.push([amt, meta && meta.source]),
      onToggleCondition: (c, on) => conds.push([c, on]) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const tab = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-tab'), { deep: true })
      .find(b => /potion/i.test(text(b)));
    if (tab) H.act(() => { tab.props.onClick(); });
    const use = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).trim() === 'Use');
    if (use) H.act(() => { use.props.onClick(); });
    tree.unmount();
    return { patch, heals, conds };
  };

  test('the patch carries none of the guarded keys', () => {
    const { patch } = drink(potion());
    for (const k of ['hp', 'conditions', 'deathSaves']) {
      assert.equal(k in patch, false, `${k} is still in the field patch and will be stripped`);
    }
  });

  test('the heal goes through onHpAdjust instead', () => {
    const { heals } = drink(potion());
    assert.equal(heals.length, 1, 'nothing was healed');
    assert.ok(heals[0][0] >= 4 && heals[0][0] <= 10, `rolled ${heals[0][0]} for 2d4+2`);
    assert.equal(heals[0][1], 'Potion of Healing', 'the heal has no source');
  });

  test('and the potion is still spent', () => {
    assert.equal(drink(potion()).patch.items[0].qty, 1);
  });

  test('an applied condition uses its own channel', () => {
    const { patch, conds } = drink(potion({ applyCondition: 'Frightened', heal: null }));
    assert.equal('conditions' in patch, false);
    assert.deepEqual([...conds[0]], ['Frightened', true]);
  });

  test('an item with no healing calls onHpAdjust not at all', () => {
    assert.equal(drink(potion({ heal: null })).heals.length, 0);
  });
});

describe('The pipeline is what actually restores the HP', () => {
  const { loadApp } = require('./load-app.js');
  const A = loadApp();
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { f: { id: 'f', name: 'Fennimore', type: 'PC', conditions: [],
      hp: { current: 4, max: 20 }, stats: {}, items: [],
      deathSaves: { successes: 0, failures: 0 } } };
    return st;
  };

  test('ENTITY_HP_ADJUST heals and the guard stays quiet', () => {
    const after = A.reducer(world(), { type: 'ENTITY_HP_ADJUST', id: 'f', delta: 9,
      source: 'Potion of Healing' });
    assert.equal(after.entities.f.hp.current, 13);
    assert.equal((after.chat || []).some(m => /HP guard/.test(m.text || '')), false);
  });

  test('while a raw ENTITY_PATCH is still refused, as it should be', () => {
    // the guard is not the bug and must keep working
    const after = A.reducer(world(), { type: 'ENTITY_PATCH', id: 'f',
      patch: { hp: { current: 13, max: 20 } } });
    assert.equal(after.entities.f.hp.current, 4, 'the guard stopped guarding');
  });
});

// ============================================================================
// ONE USE BUTTON, THROUGH THE REDUCER THAT ALREADY WORKED (v16.7)
// ----------------------------------------------------------------------------
// Four faults, one fix.
//
//   - `inventory` is in BUILD_TABS, so opening it flips `sheetMode` to edit and
//     `consume()`'s patch was STAGED into a draft: a player had to press Submit
//     to lose their potion. And `items` is a BUILD field gated on
//     `perms.inventory`, so on a table set to 'request' a healing potion became
//     a GM approval request mid-combat.
//   - `ITEM_ACTIVATE` was 55 lines of correct code that nothing dispatched.
//   - The magic-item Use button wrote `__activateItemId`, a field nothing reads.
//   - Two buttons labelled "Use" sat adjacent with different behaviour, because
//     `itemIsConsumable` and `magicItemDef(...).activation` both hold for a
//     Potion of Giant Strength.
// ============================================================================
describe('Using an item goes through ITEM_ACTIVATE', () => {
  const { loadApp } = require('./load-app.js');
  const A = loadApp();
  const potion = (o = {}) => ({ id: 'p', name: 'Potion of Giant Strength',
    magicItem: 'Potion of Giant Strength', list: 'potion', qty: 1, equipped: true,
    attuned: true, heal: { count: 2, sides: 4, flat: 2 }, ...o });
  const world = (item = potion()) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { f: { id: 'f', name: 'Fennimore', type: 'PC', conditions: [],
      hp: { current: 4, max: 20 }, stats: { str: 18 }, items: [item],
      deathSaves: { successes: 0, failures: 0 },
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    return st;
  };
  const use = (st, over = {}) => A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'f',
    itemId: 'p', rng: () => 0.5, ...over });

  test('it heals, through the HP pipeline', () => {
    assert.ok(use(world()).entities.f.hp.current > 4, 'the potion healed nothing');
  });

  test('it consumes the item', () => {
    const items = use(world()).entities.f.items || [];
    assert.ok(items.length === 0 || items[0].qty === 0);
  });

  test('and says so in the log, including the healing', () => {
    const chat = (use(world()).chat || []).map(m => m.text).join(' ');
    assert.match(chat, /uses Potion of Giant Strength/);
    assert.match(chat, /recovers \d+ HP/);
  });

  test('an applied condition lands too', () => {
    const st = world(potion({ heal: null, applyCondition: 'Frightened' }));
    assert.ok((use(st).entities.f.conditions || []).includes('Frightened'));
  });

  test('a requirement still refuses it', () => {
    const st = world(potion({ requirements: { abilities: { str: 20 } } }));
    assert.equal(use(st).entities.f.items[0].qty, 1, 'an unqualified character drank it');
  });

  test('the action is no longer dead code', () => {
    assert.ok((SRC.match(/type: 'ITEM_ACTIVATE'/g) || []).length >= 1,
      'nothing dispatches ITEM_ACTIVATE');
  });
});

describe('The inventory row offers one Use', () => {
  test('the junk field is gone', () => {
    // the note explaining the removal names it, and sits in a JSX comment whose
    // continuation lines carry no marker - so track the block, do not filter
    // line by line
    let inBlock = false;
    const code = SRC.split('\n').filter((l) => {
      const t = l.trim();
      if (inBlock) { if (t.includes('*/')) inBlock = false; return false; }
      if (t.startsWith('//')) return false;
      if (t.startsWith('{/*') || t.startsWith('/*')) {
        if (!t.includes('*/')) inBlock = true;
        return false;
      }
      return true;
    }).join('\n');
    assert.equal(/__activateItemId/.test(code), false);
  });

  test('a potion that is both consumable and activatable renders ONE button', () => {
    const item = { id: 'p', name: 'Potion of Giant Strength',
      magicItem: 'Potion of Giant Strength', list: 'potion', qty: 1,
      equipped: true, attuned: true, effect: EFFECT() };
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
        stats: { str: 18 }, items: [item] },
      canEdit: true, onField: () => {}, onPlace: null, onActivateItem: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const tab = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-tab'), { deep: true })
      .find(b => /potion/i.test(text(b)));
    if (tab) H.act(() => { tab.props.onClick(); });
    const uses = tree.root.findAll(n => n.type === 'button', { deep: true })
      .filter(b => text(b).trim() === 'Use');
    assert.equal(uses.length, 1, `${uses.length} buttons labelled Use on one row`);
    tree.unmount();
  });

  test('it dispatches rather than patching a build field', () => {
    // a field patch is staged into the draft and gated on perms.inventory
    const item = { id: 'p', name: 'Elixir', magicItem: 'Potion of Giant Strength',
      list: 'potion', qty: 1, equipped: true, attuned: true, effect: EFFECT() };
    let patched = null; const activated = [];
    const tree = H.renderTree(get('InventoryManager'), {
      entity: { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
        stats: { str: 18 }, items: [item] },
      canEdit: true, onField: (p) => { patched = p; }, onPlace: null,
      onActivateItem: (id) => activated.push(id) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const tab = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('inv-tab'), { deep: true })
      .find(b => /potion/i.test(text(b)));
    if (tab) H.act(() => { tab.props.onClick(); });
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).trim() === 'Use');
    H.act(() => { btn.props.onClick(); });
    tree.unmount();
    assert.deepEqual([...activated], ['p'], 'the item was not activated');
    assert.equal(patched, null, 'using an item still writes a build-gated field patch');
  });

  test('both shells route it', () => {
    // v16.8: the player route became the validated live op `player_use_item`
    assert.match(SRC, /onActivateItem=\{\(itemId\) => dispatch\(\{ type: 'ITEM_ACTIVATE'/);
    assert.match(SRC, /op: 'player_use_item'/);
  });

  test('and the host checks the peer owns the creature', () => {
    // v16.8: ownership is `ownedByPeer`, checked once for every live op rather
    // than re-implemented per action
    const i = SRC.indexOf("const liveOps = {");
    assert.match(SRC.slice(Math.max(0, i - 400), i), /ownedByPeer\(curr, peerId\)\.has\(targetId\)/);
  });
});

// ============================================================================
// A CONSUMABLE WITH NO DURATION DID NOTHING (v19.7)
// ----------------------------------------------------------------------------
// Reported: a pint of ale built in the app, granting +2 Acrobatics and
// disadvantage on checks, was drunk and nothing happened.
//
// `ITEM_ACTIVATE` carried a custom item's effects only when
// `Number(item.duration?.turns) > 0`. `consume()` has always applied them
// regardless, and § 11ff routed plain consumables through ITEM_ACTIVATE - so
// the gate turned a working item into a silent no-op. The item was spent and
// left nothing behind.
// ============================================================================
describe('Drinking a built consumable applies its effects', () => {
  const { loadApp } = require('./load-app.js');
  const A3 = loadApp();
  const ale = (over = {}) => {
    let it = { id: 'ale', name: 'Pint of Ale', list: 'potion', qty: 1, ...over };
    it = { ...it, effect: get('modifierRowsToEffect')({},
      [{ type: 'skill', target: 'Acrobatics', value: 2 }]) };
    return get('applyAdvantageRows')(it,
      [{ mode: 'disadvantage', kind: 'check', skill: 'Acrobatics' }]);
  };
  const drink = (item) => {
    const st = A3.migrateState(A3.makeDefaultState());
    st.entities = { p: { id: 'p', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { dex: 14 }, items: [item], tempEffects: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    return A3.reducer(st, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'ale' }).entities.p;
  };

  test('with NO duration it still leaves a temp effect', () => {
    assert.equal((drink(ale()).tempEffects || []).length, 1,
      'the item was spent and applied nothing');
  });

  test('the flat skill bonus reaches the modifier', () => {
    assert.equal(A3.skillCheckMod(drink(ale()), 'Acrobatics'), 4);
  });

  test('and the disadvantage reaches the check', () => {
    const e = drink(ale());
    const r = get('resolveCheckWithConditions')({ entities: { p: e } }, 'p',
      { ability: 'dex', skill: 'Acrobatics' });
    assert.equal(r.advMode, 'disadvantage');
  });

  test('an unrelated skill is untouched', () => {
    const e = drink(ale());
    assert.equal(A3.skillCheckMod(e, 'Stealth'), 2);
    assert.equal(get('resolveCheckWithConditions')({ entities: { p: e } }, 'p',
      { ability: 'dex', skill: 'Stealth' }).advMode, 'normal');
  });

  test('a duration still works when one IS set', () => {
    const e = drink(ale({ duration: { turns: 10 } }));
    assert.equal((e.tempEffects || []).length, 1);
  });

  test('an item with no effects leaves nothing behind', () => {
    // the gate must not be replaced by "always add something"
    const plain = { id: 'ale', name: 'Water', list: 'potion', qty: 1, effect: EFFECT() };
    assert.equal((drink(plain).tempEffects || []).length, 0);
  });
});
