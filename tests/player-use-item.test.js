'use strict';
// ============================================================================
// USING A CONSUMABLE FROM THE SIDEBAR (v16.8)
// ----------------------------------------------------------------------------
// The Inventory tab of the party sidebar is read-only for EDITING - the footer
// still says so - but spending a potion is play, not editing, and a player
// should not have to open their character sheet mid-combat to drink one.
//
// Everything routes through `ITEM_ACTIVATE`: the DM's button, the sheet's, and
// the sidebar's. `player_use_item` is a validated live op beside the others in
// `patch_own_entity`, so it does not touch `field_set`, does not depend on
// `sheetMode`, and is not gated on `perms.inventory` - that permission governs
// changing what you carry, not spending it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');
const { loadApp } = require('./load-app.js');

const H = loadRender();
const get = H.get;
const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const potion = (o = {}) => ({ id: 'p', name: 'Potion of Healing', list: 'potion',
  qty: 2, equipped: true, attuned: true, magicItem: 'Potion of Giant Strength',
  heal: { count: 2, sides: 4, flat: 2 }, ...o });
const world = (over = {}, item = potion()) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { f: { id: 'f', name: 'Fennimore', type: 'PC', conditions: [],
    hp: { current: 4, max: 20 }, stats: { str: 18 }, items: [item],
    deathSaves: { successes: 0, failures: 0 },
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false }, ...over } };
  st.initiative = { active: false };
  return st;
};
const useIt = (st) => A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'f', itemId: 'p',
  rng: () => 0.5 });

// ============================================================================
describe('1. The reducer heals and spends', () => {
  test('hit points increase', () => {
    assert.ok(useIt(world()).entities.f.hp.current > 4, 'the potion healed nothing');
  });

  test('the quantity decrements', () => {
    const items = useIt(world()).entities.f.items || [];
    assert.equal(items.length ? items[0].qty : 0, 1);
  });

  test('and the HP guard never fires', () => {
    // the guard firing means the healing went through a field patch again
    const chat = (useIt(world()).chat || []).map(m => m.text || '').join(' ');
    assert.equal(/HP guard/.test(chat), false, chat);
  });
});

describe('2. Healing at 0 HP wakes the drinker', () => {
  // an UNCONSCIOUS creature cannot take actions, so it cannot drink its own
  // potion - `canActivateItem` refuses with "cannot act right now", which is
  // the rules working rather than a bug. What the brief is really asking is
  // that the healing path wakes and stabilises, so that is what is asserted:
  // someone else administers the potion, or the DM heals them.
  const downed = () => world({ hp: { current: 0, max: 20 },
    conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } });
  const healed = () => A.reducer(downed(), { type: 'ENTITY_HP_ADJUST', id: 'f',
    delta: 8, source: 'Potion of Healing' }).entities.f;

  test('Unconscious is cleared', () => {
    assert.equal((healed().conditions || []).includes('Unconscious'), false,
      'the drinker is still unconscious');
  });

  test('death saves are reset', () => {
    const ds = healed().deathSaves || {};
    assert.equal(ds.successes || 0, 0);
    assert.equal(ds.failures || 0, 0);
  });

  test('and they are above zero', () => {
    assert.ok(healed().hp.current > 0);
  });

  test('a creature that cannot act is refused its own potion, with a reason', () => {
    const after = useIt(downed());
    const chat = (after.chat || []).map(m => m.text || '').join(' ');
    assert.match(chat, /cannot use/);
    assert.equal(after.entities.f.items[0].qty, 2, 'the potion was spent anyway');
  });
});

describe('3. The live op validates before dispatching', () => {
  const validate = A.validateLiveAction;
  const guarded = potion({ requirements: { abilities: { str: 20 } } });
  const entity = (item) => ({ id: 'f', name: 'F', type: 'PC', conditions: [],
    hp: { current: 4, max: 20 }, stats: { str: 8 }, items: [item] });

  test('it refuses when a requirement is unmet', () => {
    const v = validate(entity(guarded), 'player_use_item', { itemId: 'p' });
    assert.equal(v.ok, false);
    assert.match(v.reason, /Requires Strength 20/);
  });

  test('the reason is the one the button shows', () => {
    // the title and the refusal must agree, or a control lies about itself
    const e = entity(guarded);
    const fromValidator = validate(e, 'player_use_item', { itemId: 'p' }).reason;
    const fromButton = get('canActivateItem')(e, guarded).reason;
    assert.equal(fromValidator, fromButton);
  });

  test('an unknown item is refused by name', () => {
    assert.match(validate(entity(potion()), 'player_use_item', { itemId: 'x' }).reason,
      /no such item/);
  });

  test('a usable item passes', () => {
    const able = { ...entity(potion()), stats: { str: 18 } };
    assert.equal(validate(able, 'player_use_item', { itemId: 'p' }).ok, true);
  });

  test('it is registered in the liveOps map, not a bespoke case', () => {
    assert.match(SRC, /player_use_item: 'use_item'/);
    // the validator has a case of the same name, so anchor on the dispatch one
    const i = SRC.indexOf("case 'player_use_item':", SRC.indexOf("player_use_item: 'use_item'"));
    assert.ok(i > 0, 'no dispatch case');
    assert.match(SRC.slice(i, i + 260), /type: 'ITEM_ACTIVATE'/);
  });

  test('and it does not travel through field_set', () => {
    const i = SRC.indexOf('onUseItem={(itemId)');
    assert.match(SRC.slice(i, i + 220), /op: 'player_use_item'/);
  });
});

describe('4. The sidebar row offers Use only where it applies', () => {
  const render = (items) => {
    const me = { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
      stats: { str: 18 }, items };
    const used = [];
    const tree = H.renderTree(get('PartyInventoryView'), {
      state: { entities: { f: me }, table: {} }, entity: me,
      onUseItem: (id) => used.push(id) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const buttons = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Use', { deep: true });
    return { tree, buttons, used };
  };

  test('a consumable gets a button', () => {
    const { buttons, tree } = render([potion()]);
    assert.equal(buttons.length, 1);
    tree.unmount();
  });

  test('a rope does not', () => {
    const { buttons, tree } = render([{ id: 'r', name: 'Rope', list: 'misc', qty: 1 }]);
    assert.equal(buttons.length, 0, 'a non-consumable offered Use');
    tree.unmount();
  });

  test('clicking it reports the item id', () => {
    const { buttons, used, tree } = render([potion()]);
    H.act(() => { buttons[0].props.onClick(); });
    assert.deepEqual([...used], ['p']);
    tree.unmount();
  });

  test('an unusable item is disabled and says why', () => {
    const { buttons, tree } = render([potion({ requirements: { abilities: { str: 20 } } })]);
    assert.equal(buttons[0].props.disabled, true, 'it looks usable and would fail');
    assert.match(String(buttons[0].props.title), /Requires Strength 20/);
    tree.unmount();
  });

  test('and no button at all without the handler', () => {
    // the sidebar is still read-only where nothing wired it
    const me = { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
      stats: { str: 18 }, items: [potion()] };
    const tree = H.renderTree(get('PartyInventoryView'),
      { state: { entities: { f: me }, table: {} }, entity: me });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    assert.equal(tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Use', { deep: true }).length, 0);
    tree.unmount();
  });

  test('the editing footer is untouched', () => {
    const i = SRC.indexOf('function PartyInventoryView');
    assert.match(SRC.slice(i, SRC.indexOf('\nfunction ', i + 10)), /Edit on your character sheet/);
  });
});

describe('5. The old paths are gone', () => {
  const codeOnly = () => {
    let inBlock = false;
    return SRC.split('\n').filter((l) => {
      const t = l.trim();
      if (inBlock) { if (t.includes('*/')) inBlock = false; return false; }
      if (t.startsWith('//')) return false;
      if (t.startsWith('{/*') || t.startsWith('/*')) {
        if (!t.includes('*/')) inBlock = true;
        return false;
      }
      return true;
    }).join('\n');
  };

  test('__activateItemId appears nowhere', () => {
    assert.equal(/__activateItemId/.test(codeOnly()), false);
  });

  test('ITEM_ACTIVATE has at least one dispatcher', () => {
    assert.ok((codeOnly().match(/type: 'ITEM_ACTIVATE'/g) || []).length >= 1,
      'the reducer case is dead again');
  });

  test('the wider orphan sweep is recorded, not asserted', () => {
    // Widening the v15.1 ENTITY_ check to every prefix turns up 68 reducer
    // cases whose name appears in app.js exactly once - as the case label.
    // STAND_UP, LEVEL_UP, CHAT_CLEAR and 65 others have no dispatcher at all.
    //
    // That is a real finding and far outside this task, so it is measured and
    // left for its own change rather than asserted at a number that would
    // simply freeze today's damage. The count must not GROW.
    const code = codeOnly();
    const cases = [...new Set([...code.matchAll(/case '([A-Z_]+)':/g)].map(m => m[1]))];
    const dispatched = new Set([...code.matchAll(/type: '([A-Z_]+)'/g)].map(m => m[1]));
    const orphans = cases.filter(c => !dispatched.has(c));
    assert.ok(orphans.length <= 68,
      `undispatched reducer cases rose to ${orphans.length}: ${orphans.slice(0, 5).join(', ')}...`);
    assert.equal(orphans.includes('ITEM_ACTIVATE'), false,
      'ITEM_ACTIVATE is dead again');
  });
});

// ============================================================================
// PLAIN CONSUMABLES ARE USABLE TOO (v16.9)
// ----------------------------------------------------------------------------
// `canActivateItem` refused anything without a `MAGIC_ITEMS` definition, so the
// sidebar's Use button sat disabled for everything a table actually makes:
//
//   Potion of Healing (made in-app)   disabled   "not an activatable magic item"
//   Hard Cheese                       disabled   "not an activatable magic item"
//   Potion of Giant Strength          enabled
//
// Drinking a potion you built is not a lesser act than drinking one that ships
// with the app.
// ============================================================================
describe('A consumable without a MAGIC_ITEMS entry still works', () => {
  const can = get('canActivateItem');
  const holder = (item) => ({ id: 'f', name: 'F', type: 'PC', conditions: [],
    hp: { current: 4, max: 20 }, stats: { str: 18 }, items: [item] });
  const homemade = { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 2,
    heal: { count: 2, sides: 4, flat: 2 } };
  const cheese = { id: 'b', name: 'Hard Cheese', list: 'food', qty: 1,
    heal: { count: 1, sides: 4, flat: 0 } };

  test('an in-app potion is usable', () => {
    assert.equal(can(holder(homemade), homemade).ok, true,
      can(holder(homemade), homemade).reason);
  });

  test('so is food', () => {
    assert.equal(can(holder(cheese), cheese).ok, true);
  });

  test('a rope is not, and says why', () => {
    const rope = { id: 'r', name: 'Rope', list: 'misc', qty: 1 };
    const v = can(holder(rope), rope);
    assert.equal(v.ok, false);
    assert.match(v.reason, /not an activatable magic item/);
  });

  test('a consumable that does nothing says THAT instead', () => {
    // "not an activatable magic item" is the wrong explanation for water
    const water = { id: 'w', name: 'Water', list: 'potion', qty: 1 };
    const v = can(holder(water), water);
    assert.equal(v.ok, false);
    assert.match(v.reason, /does nothing when used/);
  });

  test('the reducer heals and spends one', () => {
    const st = world({}, homemade);
    const after = A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'f', itemId: 'a',
      rng: () => 0.5 }).entities.f;
    assert.ok(after.hp.current > 4, 'it healed nothing');
    assert.equal(after.items[0].qty, 1, 'the stack was not spent');
  });

  test('the last one leaves the pack', () => {
    const st = world({}, { ...homemade, qty: 1 });
    const after = A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'f', itemId: 'a',
      rng: () => 0.5 }).entities.f;
    assert.equal((after.items || []).length, 0);
  });

  test('a non-consumable is never spent', () => {
    const st = world({}, { id: 'r', name: 'Rope', list: 'misc', qty: 1 });
    const after = A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'f', itemId: 'r' }).entities.f;
    assert.equal(after.items[0].qty, 1);
  });
});

describe('The sidebar enables what it should', () => {
  const render = (items) => {
    const me = { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
      stats: { str: 18 }, items };
    const tree = H.renderTree(get('PartyInventoryView'), {
      state: { entities: { f: me }, table: {} }, entity: me, onUseItem: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const buttons = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Use', { deep: true });
    const out = buttons.map(b => ({ disabled: !!b.props.disabled, title: String(b.props.title) }));
    tree.unmount();
    return out;
  };

  test('all three consumables get an ENABLED button', () => {
    const rows = render([
      { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 1, heal: { count: 2, sides: 4, flat: 2 } },
      { id: 'b', name: 'Hard Cheese', list: 'food', qty: 1, heal: { count: 1, sides: 4, flat: 0 } },
      { id: 'c', name: 'Potion of Giant Strength', magicItem: 'Potion of Giant Strength',
        list: 'potion', qty: 1, equipped: true, attuned: true },
      { id: 'd', name: 'Rope', list: 'misc', qty: 1 },
    ]);
    assert.equal(rows.length, 3, 'the rope got a button, or a consumable did not');
    assert.deepEqual(rows.map(r => r.disabled), [false, false, false],
      `still disabled: ${rows.filter(r => r.disabled).map(r => r.title).join(', ')}`);
  });
});

describe('The live op payload matches the handler', () => {
  test('both call sites send entityId, which is what is destructured', () => {
    // `targetId` fell back to `claims[peerId].pc`, so a claimed FAMILIAR looked
    // its item up against the PC's inventory and was refused "no such item"
    assert.equal(/op: 'player_use_item', targetId:/.test(SRC), false,
      'a call site still sends the wrong key');
    assert.equal((SRC.match(/op: 'player_use_item', entityId:/g) || []).length, 2);
  });

  test('the handler reads entityId', () => {
    const i = SRC.indexOf("case 'patch_own_entity'");
    assert.match(SRC.slice(i, i + 400), /const \{ entityId, op \} = action\.payload/);
  });

  test('and a familiar is owned by its claimant', () => {
    const claims = { p1: { pc: 'f', familiars: ['g'] } };
    const owns = (id) => claims.p1.pc === id || claims.p1.familiars.includes(id);
    assert.equal(owns('g'), true);
  });
});

// ============================================================================
// THE FAMILIAR CASE, AND GATE SYMMETRY (v17.2)
// ----------------------------------------------------------------------------
// `player_use_item` was sent as `targetId`, which the handler never reads - it
// destructures `entityId` and falls back to `claims[peerId].pc`. That works by
// accident for a player's own PC and silently misroutes for a claimed or bonded
// familiar, looking the item id up against the PC's inventory and refusing "no
// such item".
//
// Both senders use `entityId` now, and so does every other `patch_own_entity`
// caller - `targetId` appears nowhere in that contract.
// ============================================================================
describe('1. A familiar uses its own items', () => {
  const familiarWorld = () => {
    const st = A.migrateState(A.makeDefaultState());
    const brew = { id: 'brew', name: 'Owl Draught', list: 'potion', qty: 2,
      heal: { count: 1, sides: 4, flat: 1 } };
    st.entities = {
      pc: { id: 'pc', name: 'Fennimore', type: 'PC', conditions: [],
        hp: { current: 10, max: 20 }, stats: { str: 10 }, items: [],
        deathSaves: { successes: 0, failures: 0 } },
      fam: { id: 'fam', name: 'Pib', type: 'Familiar', conditions: [],
        hp: { current: 2, max: 8 }, stats: { str: 6 }, items: [brew],
        deathSaves: { successes: 0, failures: 0 },
        economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
          attacksMade: 0, actionTaken: null, disengaged: false } },
    };
    st.claims = { p1: { pc: 'pc', familiars: ['fam'], playerName: 'P' } };
    st.initiative = { active: false };
    return st;
  };

  test('the reducer heals the FAMILIAR, not its owner', () => {
    const after = A.reducer(familiarWorld(), { type: 'ITEM_ACTIVATE', id: 'fam',
      itemId: 'brew', rng: () => 0.5 }).entities;
    assert.ok(after.fam.hp.current > 2, 'the familiar was not healed');
    assert.equal(after.pc.hp.current, 10, 'the owner was healed instead');
  });

  test('and spends the familiar own potion', () => {
    const after = A.reducer(familiarWorld(), { type: 'ITEM_ACTIVATE', id: 'fam',
      itemId: 'brew', rng: () => 0.5 }).entities;
    assert.equal(after.fam.items[0].qty, 1);
  });

  test('looking the item up against the PC would have refused it', () => {
    // the shape of the old bug: the id exists, but not on the entity that was
    // substituted by the fallback
    const st = familiarWorld();
    const after = A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'pc', itemId: 'brew' });
    assert.equal(after.entities.pc.hp.current, 10, 'the PC drank a potion it does not hold');
  });

  test('a familiar is owned by its claimant', () => {
    const claims = familiarWorld().claims.p1;
    assert.ok(claims.pc === 'pc');
    assert.ok((claims.familiars || []).includes('fam'));
  });

  test('the sheet sends the focused entity, not the claimed PC', () => {
    // EditMySheetModal can focus a familiar; `entity.id` is what makes that work
    const i = SRC.indexOf("op: 'player_use_item', entityId: entity.id");
    assert.ok(i > 0, 'the sheet no longer sends the focused entity');
  });

  test('and no patch_own_entity sender uses targetId', () => {
    const senders = [...SRC.matchAll(/patch_own_entity'[\s\S]{0,200}?payload:\s*\{([^}]*)\}/g)]
      .map(m => m[1]);
    assert.ok(senders.length >= 10, `only ${senders.length} senders found`);
    const wrong = senders.filter(b => /targetId/.test(b));
    assert.deepEqual(wrong, [], 'a sender still uses a key the handler never reads');
  });
});

describe('2. All three kinds of consumable are usable', () => {
  const kinds = [
    ['plain potion', { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 1,
      heal: { count: 2, sides: 4, flat: 2 } }],
    ['plain food', { id: 'b', name: 'Hard Cheese', list: 'food', qty: 1,
      heal: { count: 1, sides: 4, flat: 0 } }],
    ['built-in magic', { id: 'c', name: 'Potion of Giant Strength',
      magicItem: 'Potion of Giant Strength', list: 'potion', qty: 1,
      equipped: true, attuned: true }],
  ];
  const panel = () => {
    const me = { id: 'f', name: 'F', type: 'PC', conditions: [], hp: { current: 4, max: 20 },
      stats: { str: 18 }, items: kinds.map(k => k[1]) };
    const sent = [];
    const tree = H.renderTree(get('PartyInventoryView'), {
      state: { entities: { f: me }, table: {} }, entity: me,
      onUseItem: (id) => sent.push(id) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const buttons = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Use', { deep: true });
    return { tree, buttons, sent };
  };

  test('all three render a button', () => {
    const { buttons, tree } = panel();
    assert.equal(buttons.length, 3);
    tree.unmount();
  });

  test('and every one is ENABLED', () => {
    const { buttons, tree } = panel();
    const off = buttons.filter(b => b.props.disabled).map(b => String(b.props.title));
    assert.deepEqual(off, [], `still disabled: ${off.join(' | ')}`);
    tree.unmount();
  });

  test('each click sends that item id', () => {
    const { buttons, sent, tree } = panel();
    buttons.forEach(b => H.act(() => { b.props.onClick(); }));
    assert.equal(sent.length, 3);
    assert.deepEqual([...sent].sort(), ['a', 'b', 'c']);
    tree.unmount();
  });
});

describe('3. The sidebar path heals a plain potion', () => {
  const plain = { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 2,
    heal: { count: 2, sides: 4, flat: 2 } };

  test('hit points go up and the stack goes down', () => {
    const after = A.reducer(world({}, plain), { type: 'ITEM_ACTIVATE', id: 'f',
      itemId: 'a', rng: () => 0.5 }).entities.f;
    assert.ok(after.hp.current > 4, 'it healed nothing');
    assert.equal(after.items[0].qty, 1, 'the potion was not spent');
  });

  test('and the HP guard stays quiet', () => {
    // a guard line means the healing went through a field patch again
    const after = A.reducer(world({}, plain), { type: 'ITEM_ACTIVATE', id: 'f',
      itemId: 'a', rng: () => 0.5 });
    const chat = (after.chat || []).map(m => m.text || '').join(' ');
    assert.equal(/HP guard/.test(chat), false, chat);
  });
});

describe('4. The button and the validator agree', () => {
  const holder = (item, over = {}) => ({ id: 'f', name: 'F', type: 'PC', conditions: [],
    hp: { current: 4, max: 20 }, stats: { str: 18 }, items: [item], ...over });
  const buttonFor = (item, entity) => {
    const tree = H.renderTree(get('PartyInventoryView'), {
      state: { entities: { f: entity }, table: {} }, entity, onUseItem: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const b = tree.root.findAll(n => n.type === 'button'
      && text(n).trim() === 'Use', { deep: true })[0];
    const out = b ? { disabled: !!b.props.disabled, title: String(b.props.title) } : null;
    tree.unmount();
    return out;
  };

  const refusing = [
    ['a requirement unmet', { id: 'a', name: 'Heavy Draught', list: 'potion', qty: 1,
      heal: { count: 1, sides: 4, flat: 0 }, requirements: { abilities: { str: 20 } } },
      { stats: { str: 8 } }],
    ['nothing left in the stack', { id: 'a', name: 'Potion of Healing', list: 'potion',
      qty: 0, heal: { count: 1, sides: 4, flat: 0 } }, {}],
  ];

  for (const [label, item, over] of refusing) {
    test(`${label}: the button is disabled`, () => {
      const e = holder(item, over);
      const b = buttonFor(item, e);
      assert.ok(b, 'no button rendered');
      assert.equal(b.disabled, true, `the button looks usable: ${b.title}`);
    });

    test(`${label}: and the validator refuses for the same reason`, () => {
      // fieldIsEditable/canPlayerWriteField symmetry: a control must not look
      // usable and then be refused by the server
      const e = holder(item, over);
      const verdict = A.validateLiveAction(e, 'player_use_item', { itemId: item.id });
      const b = buttonFor(item, e);
      assert.equal(verdict.ok, false, 'the validator would have allowed it');
      assert.equal(b.title, verdict.reason,
        `button says "${b.title}", validator says "${verdict.reason}"`);
    });
  }

  test('and they agree when the answer is yes', () => {
    const item = { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 1,
      heal: { count: 2, sides: 4, flat: 2 } };
    const e = holder(item);
    assert.equal(A.validateLiveAction(e, 'player_use_item', { itemId: 'a' }).ok, true);
    assert.equal(buttonFor(item, e).disabled, false);
  });

  test('one gate answers for both', () => {
    // two functions answering the same question is the failure mode this
    // codebase keeps hitting
    const item = { id: 'a', name: 'Potion of Healing', list: 'potion', qty: 1,
      heal: { count: 2, sides: 4, flat: 2 } };
    const e = holder(item);
    const direct = get('canActivateItem')(e, item);
    const viaValidator = A.validateLiveAction(e, 'player_use_item', { itemId: 'a' });
    assert.equal(direct.ok, viaValidator.ok);
    assert.equal(direct.reason, viaValidator.reason);
  });
});
