'use strict';
// ============================================================================
// A TEMPORARY EFFECT YOU COULD NEITHER SEE NOR END (v19.8)
// ----------------------------------------------------------------------------
// Reported alongside § 11gj: "no duration or counter, nor a clear way for the
// DM or player to remove the effects."
//
// Nothing in the app listed `tempEffects` and no action removed one. An effect
// with neither `durationHours` nor `durationTurns` is skipped by the hour
// expiry and has nothing for the turn ticker to count, so drinking a pint of
// ale left a permanent modifier that nobody could see, let alone lift.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./load-app.js');
const { loadRender } = require('./load-app-render.js');

const A = loadApp();
const H = loadRender();
const get = H.get;

const withEffects = (tempEffects) => ({ id: 'p', name: 'Wren', type: 'PC', conditions: [],
  hp: { current: 10, max: 10 }, stats: {}, items: [], weapons: [], spells: [], tempEffects });
const ALE = { id: 't1', name: 'Pint of Ale' };
const BLESS = { id: 't2', name: 'Bless', durationHours: 1 };

const sheet = (entity, onRemoveEffect = null) => {
  const tree = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: true,
    onField: () => {}, sheetMode: 'edit', onRemoveEffect });
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const buttons = tree.root.findAll(n => n.type === 'button'
    && text(n).trim() === 'End', { deep: true });
  return { tree, html: JSON.stringify(tree.toJSON() ?? ''), buttons };
};

// ============================================================================
describe('The sheet shows what is affecting you', () => {
  test('an effect is listed by name', () => {
    const { tree, html } = sheet(withEffects([ALE]));
    assert.match(html, /Pint of Ale/, 'the effect is still invisible');
    tree.unmount();
  });

  test('an open-ended effect says "until removed"', () => {
    // the honest answer: nothing will end it on its own
    const { tree, html } = sheet(withEffects([ALE]));
    assert.match(html, /until removed/);
    tree.unmount();
  });

  test('a timed effect shows its time instead', () => {
    const { tree, html } = sheet(withEffects([BLESS]));
    assert.match(html, /1h/);
    assert.equal(/until removed/.test(html), false);
    tree.unmount();
  });

  test('turns are shown when that is the duration', () => {
    const { tree, html } = sheet(withEffects([{ id: 't3', name: 'Haste', durationTurns: 10 }]));
    assert.match(html, /10 turns/);
    tree.unmount();
  });

  test('no effects means no block at all', () => {
    const { tree, html } = sheet(withEffects([]));
    assert.equal(/Active effects/.test(html), false);
    tree.unmount();
  });
});

describe('And lets someone end it', () => {
  test('each effect gets an End control', () => {
    const { tree, buttons } = sheet(withEffects([ALE, BLESS]), () => {});
    assert.equal(buttons.length, 2);
    tree.unmount();
  });

  test('pressing it names that effect', () => {
    const got = [];
    const { tree, buttons } = sheet(withEffects([ALE, BLESS]), (id) => got.push(id));
    H.act(() => { buttons[0].props.onClick(); });
    tree.unmount();
    assert.deepEqual([...got], ['t1']);
  });

  test('the control has an accessible name, not just a tooltip', () => {
    const { tree, buttons } = sheet(withEffects([ALE]), () => {});
    assert.match(String(buttons[0].props['aria-label']), /Pint of Ale/);
    tree.unmount();
  });

  test('with no handler there is no End button', () => {
    // a read-only sheet shows the effects and offers no lever
    const { tree, buttons, html } = sheet(withEffects([ALE]));
    assert.equal(buttons.length, 0);
    assert.match(html, /Pint of Ale/);
    tree.unmount();
  });
});

describe('EFFECT_REMOVE takes it off', () => {
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: { ...withEffects([ALE, BLESS]) } };
    return st;
  };

  test('the named effect goes', () => {
    const after = A.reducer(world(), { type: 'EFFECT_REMOVE', id: 'p', effectId: 't1' });
    assert.deepEqual(after.entities.p.tempEffects.map(t => t.name), ['Bless']);
  });

  test('and the table is told', () => {
    const after = A.reducer(world(), { type: 'EFFECT_REMOVE', id: 'p', effectId: 't1' });
    assert.match((after.chat || []).map(m => m.text || '').join(' '), /Pint of Ale ends/);
  });

  test('an unknown id changes nothing', () => {
    const st = world();
    assert.equal(A.reducer(st, { type: 'EFFECT_REMOVE', id: 'p', effectId: 'nope' }), st);
  });

  test('the drunk effect can actually be lifted end to end', () => {
    // the reported case: drink, then end it, and the modifier goes with it
    let item = { id: 'ale', name: 'Pint of Ale', list: 'potion', qty: 1 };
    item = { ...item, effect: get('modifierRowsToEffect')({},
      [{ type: 'skill', target: 'Acrobatics', value: 2 }]) };
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: { id: 'p', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { dex: 14 }, items: [item], tempEffects: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    const drunk = A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'ale' });
    assert.equal(A.skillCheckMod(drunk.entities.p, 'Acrobatics'), 4);
    const fx = drunk.entities.p.tempEffects[0];
    const sober = A.reducer(drunk, { type: 'EFFECT_REMOVE', id: 'p', effectId: fx.id });
    assert.equal(A.skillCheckMod(sober.entities.p, 'Acrobatics'), 2,
      'ending the effect left the bonus behind');
  });
});

// ============================================================================
// THE BUILDER SAYS WHAT 0 MEANS (v19.9)
// ----------------------------------------------------------------------------
// The builder has an "Effect duration (turns)" field and the reported ale had
// it at 0. Before § 11gj, 0 meant "apply nothing at all"; it now means "lasts
// until someone ends it". The field said neither, so the one value that
// behaves differently from every other looked like any other number.
// ============================================================================
describe('The duration field explains its own value', () => {
  const EFFECT = () => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
    damage: 0, resist: [], immune: [], vulnerable: [] });
  const builder = (turns) => {
    const item = { id: 'i', name: 'Pint of Ale', list: 'potion', qty: 1,
      effect: EFFECT(), duration: { turns } };
    const tree = H.renderTree(get('ItemBuilder'), { item, onSave: () => {},
      onCancel: () => {},
      entity: { id: 'e', name: 'W', type: 'PC', conditions: [],
        hp: { current: 5, max: 5 }, stats: {}, items: [item] } });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('0 says the effect lasts until someone ends it', () => {
    assert.match(builder(0), /until someone ends it/);
  });

  test('a real duration says when it ends instead', () => {
    const html = builder(3);
    assert.match(html, /Ends after 3 turns/);
    assert.equal(/until someone ends it/.test(html), false);
  });

  test('one turn is not pluralised', () => {
    assert.match(builder(1), /Ends after 1 turn[^s]/);
  });

  test('and the hint agrees with what the sheet will show', () => {
    // the builder and the active-effects list must not describe the same item
    // differently
    const label = get('effectDurationLabel');
    assert.equal(label({ durationTurns: 0 }), 'until removed');
    assert.match(builder(0), /until someone ends it/);
    assert.equal(label({ durationTurns: 3 }), '3 turns');
    assert.match(builder(3), /3 turns/);
  });
});

// ============================================================================
// THE ROLL LIST AND THE RESOLVER NOW AGREE (v20.0)
// ----------------------------------------------------------------------------
// The original report: "when a player uses an item which gives advantage or
// disadvantage on ability checks, nothing happens."
//
// `resolveCheckWithConditions` honoured the clause all along, but
// `entityCheckAdvMode` - which feeds the roll list the player actually clicks -
// read only `t.checkAdv` and never the `{ kind: 'check', skill: ... }` clauses
// the builder writes. So the list said "normal" for a creature the resolver
// gave disadvantage: the number shown and the dice rolled disagreed.
//
// It also pushed `'disadvantage'` where `combineAdvModes` speaks `'disadv'`,
// which contributed nothing - a second silent mismatch behind the first.
// ============================================================================
describe('A drunk creature rolls at disadvantage where it should', () => {
  const drunk = (rows) => {
    let ale = { id: 'ale', name: 'Pint of Ale', list: 'potion', qty: 1,
      effect: get('modifierRowsToEffect')({},
        [{ type: 'skill', target: 'Acrobatics', value: 2 }]) };
    ale = get('applyAdvantageRows')(ale, rows);
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: { id: 'p', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { dex: 14 }, items: [ale], tempEffects: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'ale' });
  };
  const DISADV = [{ mode: 'disadvantage', kind: 'check', skill: 'Acrobatics' }];
  const offerFor = (state, key) => get('rollOptionsFor')(state, 'p', ['skill'])
    .find(o => o.key === key);
  const resolverFor = (state, skill) => get('resolveCheckWithConditions')(state, 'p',
    { ability: 'dex', skill }).advMode;

  test('the roll list shows the disadvantage', () => {
    assert.equal(offerFor(drunk(DISADV), 'Acrobatics').advMode, 'disadvantage',
      'the list still says normal, so the drink looks inert');
  });

  test('and the resolver agrees with it', () => {
    const st = drunk(DISADV);
    assert.equal(offerFor(st, 'Acrobatics').advMode, resolverFor(st, 'Acrobatics'));
  });

  test('an unnamed skill is untouched, in both', () => {
    const st = drunk(DISADV);
    assert.equal(offerFor(st, 'Stealth').advMode, 'normal');
    assert.equal(resolverFor(st, 'Stealth'), 'normal');
  });

  test('advantage works the same way round', () => {
    const st = drunk([{ mode: 'advantage', kind: 'check', skill: 'Acrobatics' }]);
    assert.equal(offerFor(st, 'Acrobatics').advMode, 'advantage');
    assert.equal(resolverFor(st, 'Acrobatics'), 'advantage');
  });

  test('the flat bonus is in the number AND its breakdown', () => {
    // the third report: "unclear whether their bonuses actually apply"
    const o = offerFor(drunk(DISADV), 'Acrobatics');
    assert.equal(o.modifier, 4);
    const labels = (o.breakdown || []).map(p => p.source);
    assert.ok(labels.includes('item'), `no item line in: ${JSON.stringify(o.breakdown)}`);
  });

  test('ending the effect clears both', () => {
    const st = drunk(DISADV);
    const fx = st.entities.p.tempEffects[0];
    const sober = A.reducer(st, { type: 'EFFECT_REMOVE', id: 'p', effectId: fx.id });
    assert.equal(offerFor(sober, 'Acrobatics').advMode, 'normal');
    assert.equal(offerFor(sober, 'Acrobatics').modifier, 2);
  });
});

// ============================================================================
// THE BREAKDOWN WAS TOOLTIP-ONLY (v20.1)
// ----------------------------------------------------------------------------
// The third report: "unclear whether their bonuses to said skill actually
// apply." The roll row carried the full breakdown - but only in `title`, which
// a touch user never sees. On a tablet the answer to "is my +2 applying?" was
// "+4" and nothing else.
//
// The non-ability parts are on the row now, and in the aria-label. The ability
// part is left out: the modifier already reads as that plus these.
// ============================================================================
describe('A roll row shows where its number comes from', () => {
  const surface = (state) => {
    const tree = H.renderTree(get('PlayerRollSurface'),
      { state, entityId: 'p', onRoll: () => {}, kinds: ['skill'] });
    const html = JSON.stringify(tree.toJSON() ?? '');
    const row = (label) => tree.root.findAll(n => n.type === 'button'
      && new RegExp(`Roll ${label},`).test(String(n.props['aria-label'] || '')),
    { deep: true })[0];
    return { tree, html, row };
  };
  const drunkState = () => {
    let ale = { id: 'ale', name: 'Pint of Ale', list: 'potion', qty: 1,
      effect: get('modifierRowsToEffect')({},
        [{ type: 'skill', target: 'Acrobatics', value: 2 }]) };
    ale = get('applyAdvantageRows')(ale,
      [{ mode: 'disadvantage', kind: 'check', skill: 'Acrobatics' }]);
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: { id: 'p', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: { dex: 14 }, items: [ale], tempEffects: [],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false } } };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'ITEM_ACTIVATE', id: 'p', itemId: 'ale' });
  };

  test('the item contribution is visible, not just a tooltip', () => {
    const { tree, html } = surface(drunkState());
    assert.match(html, /Equipment \+2/, 'the breakdown is still hidden in title');
    tree.unmount();
  });

  test('and it is in the spoken label too', () => {
    const { tree, row } = surface(drunkState());
    assert.match(String(row('Acrobatics').props['aria-label']), /Equipment plus 2/);
    tree.unmount();
  });

  test('the spoken label names the advantage state', () => {
    const { tree, row } = surface(drunkState());
    assert.match(String(row('Acrobatics').props['aria-label']), /at disadvantage/);
    tree.unmount();
  });

  test('a skill with nothing but its ability gets no extra line', () => {
    // every row carrying a line would be noise, not information
    const { tree, row } = surface(drunkState());
    const label = String(row('Stealth').props['aria-label']);
    assert.equal(/including/.test(label), false, label);
    tree.unmount();
  });

  test('ending the effect removes the line', () => {
    const st = drunkState();
    const fx = st.entities.p.tempEffects[0];
    const sober = A.reducer(st, { type: 'EFFECT_REMOVE', id: 'p', effectId: fx.id });
    const { tree, html } = surface(sober);
    assert.equal(/Equipment \+2/.test(html), false);
    tree.unmount();
  });

  test('rollExtraParts drops the ability and keeps the rest', () => {
    const parts = get('rollExtraParts')({ breakdown: [
      { source: 'ability', label: 'DEX', value: 3 },
      { source: 'item', label: 'Equipment', value: 2 },
      { source: 'prof', label: 'Proficiency', value: 0 },
    ] });
    assert.deepEqual(parts.map(p => p.label), ['Equipment'],
      'a zero-value part is noise and the ability is already in the total');
  });
});

// ============================================================================
// THE EFFECTS THAT ARE NOT tempEffects (v20.9)
// ----------------------------------------------------------------------------
// § 11gk listed `tempEffects` and gave each an End button. Mage Armor and a
// hit-point-maximum bonus (Aid) live in their OWN fields, so neither appeared:
// invisible, and endable only when their hour came round.
//
// `MAGE_ARMOR_END` and `HP_MAX_BONUS_REMOVE` end them early and were
// unreachable - the feature existed with no door. Triage found them; this is
// the door.
// ============================================================================
describe('Every ongoing effect is listed, whatever field it lives in', () => {
  const loaded = (over = {}) => ({ id: 'p', name: 'Wren', type: 'PC', conditions: [],
    hp: { current: 8, max: 12 }, stats: {}, items: [], weapons: [], spells: [],
    tempEffects: [{ id: 't1', name: 'Pint of Ale' }],
    mageArmor: { expiresAtHour: 999 },
    hpMaxBonuses: [{ sourceKey: 'spell:aid', sourceName: 'Aid', amount: 5, expiresAtHour: 999 }],
    ...over });
  const render = (entity, onRemoveEffect = null) => {
    const tree = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: true,
      onField: () => {}, sheetMode: 'edit', onRemoveEffect });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    return { tree, html: JSON.stringify(tree.toJSON() ?? ''),
      ends: tree.root.findAll(n => n.type === 'button'
        && text(n).trim() === 'End', { deep: true }) };
  };

  test('a temp effect, Mage Armor and Aid all appear', () => {
    const { tree, html } = render(loaded());
    for (const name of ['Pint of Ale', 'Mage Armor', 'Aid']) {
      assert.match(html, new RegExp(name), `${name} is invisible`);
    }
    tree.unmount();
  });

  test('each gets its own End control', () => {
    const { tree, ends } = render(loaded(), () => {});
    assert.equal(ends.length, 3);
    tree.unmount();
  });

  test('and each End names the right kind, so the right action runs', () => {
    const got = [];
    const { tree, ends } = render(loaded(), (id, kind) => got.push(`${kind}:${id}`));
    ends.forEach(b => H.act(() => { b.props.onClick(); }));
    tree.unmount();
    assert.deepEqual([...got], ['temp:t1', 'mageArmor:null', 'hpMaxBonus:spell:aid']);
  });

  test('a creature with none of them shows no block', () => {
    const { tree, html } = render(loaded({ tempEffects: [], mageArmor: null, hpMaxBonuses: [] }));
    assert.equal(/Active effects/.test(html), false);
    tree.unmount();
  });

  test('MAGE_ARMOR_END removes it and says why', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: JSON.parse(JSON.stringify(loaded())) };
    const out = A.reducer(st, { type: 'MAGE_ARMOR_END', id: 'p', reason: 'ended by the GM' });
    assert.equal(!!out.entities.p.mageArmor, false);
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /Mage Armor ends \(ended by the GM\)/);
  });

  test('HP_MAX_BONUS_REMOVE drops the named source only', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: JSON.parse(JSON.stringify(loaded({ hpMaxBonuses: [
      { sourceKey: 'spell:aid', sourceName: 'Aid', amount: 5 },
      { sourceKey: 'spell:other', sourceName: 'Other', amount: 2 },
    ] }))) };
    const out = A.reducer(st, { type: 'HP_MAX_BONUS_REMOVE', id: 'p', sourceKey: 'spell:aid' });
    assert.deepEqual(plain(out.entities.p.hpMaxBonuses).map(b => b.sourceKey), ['spell:other']);
  });

  test('ending a bonus never leaves the creature above its maximum', () => {
    // removeHpMaxBonus is the safe path; the reducer must use it
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { p: JSON.parse(JSON.stringify(loaded({
      hp: { current: 17, max: 17 },
      hpMaxBonuses: [{ sourceKey: 'spell:aid', sourceName: 'Aid', amount: 5 }],
    }))) };
    const after = A.reducer(st, { type: 'HP_MAX_BONUS_REMOVE', id: 'p', sourceKey: 'spell:aid' }).entities.p;
    assert.ok(after.hp.current <= after.hp.max,
      `left at ${after.hp.current}/${after.hp.max}`);
  });
});

// ============================================================================
// SCHEDULED EFFECTS: HALF A SUBSYSTEM (v21.0)
// ----------------------------------------------------------------------------
// Spell areas - Moonbeam, Web, Spike Growth - are created and tick correctly.
// But all 31 references to `scheduledEffects` are in the ENGINE: no UI reads
// them, so `EFFECT_MOVE_AREA` and `EFFECT_ESCAPE` are complete implementations
// with nowhere to be called from. A GM cannot move a Moonbeam; a held creature
// cannot escape a Web.
//
// What IS live is asserted here, so the half that works cannot quietly break
// while the other half waits for a door.
// ============================================================================
describe('A caster losing concentration takes the area with them', () => {
  const casting = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: { id: 'c', name: 'Wren', type: 'PC', conditions: [],
      hp: { current: 30, max: 30 }, stats: { con: 8 }, concentratingOn: 'Moonbeam' } };
    st.scheduledEffects = [
      { id: 'fx1', casterId: 'c', spellName: 'Moonbeam', concentration: true, targetIds: [] },
      { id: 'fx2', casterId: 'other', spellName: 'Web', concentration: true, targetIds: [] },
    ];
    return st;
  };
  const afterBigHit = () => A.reducer(casting(),
    { type: 'ENTITY_HP_ADJUST', id: 'c', delta: -40, source: 'Fireball' });

  test('concentration ends', () => {
    assert.equal(afterBigHit().entities.c.concentratingOn ?? null, null);
  });

  test("and that caster's area goes with it", () => {
    const left = plain(afterBigHit().scheduledEffects || []).map(e => e.id);
    assert.equal(left.includes('fx1'), false, 'the Moonbeam is still burning');
  });

  test("but nobody else's does", () => {
    const left = plain(afterBigHit().scheduledEffects || []).map(e => e.id);
    assert.deepEqual(left, ['fx2'], 'it cleared another caster\'s effect');
  });

  test('the escape engine still works when called directly', () => {
    // unreachable, not broken: this is the evidence for the `unfinished` bucket
    const st = casting();
    st.entities.held = { id: 'held', name: 'Pib', type: 'PC', conditions: ['Restrained'],
      hp: { current: 10, max: 10 }, stats: { str: 18, dex: 10, con: 10 },
      economy: { action: false, actionTaken: null, bonus: false, reaction: false,
        freeInteraction: false, attacksMade: 0, disengaged: false } };
    st.scheduledEffects = [{ id: 'fx2', casterId: 'other', spellName: 'Web',
      condition: 'Restrained', targetIds: ['held'], escapeSkill: 'Athletics' }];
    const out = A.reducer(st, { type: 'EFFECT_ESCAPE', effectId: 'fx2',
      entityId: 'held', skill: 'Athletics', dc: 5, d20: 20 });
    const fx = plain(out.scheduledEffects || []).find(e => e.id === 'fx2');
    assert.ok(fx, 'the effect vanished entirely');
    assert.equal(fx.targetIds.includes('held'), false,
      'the engine did not release the creature');
  });
});

// ============================================================================
// THE ESCAPE DOOR (v21.1)
// ----------------------------------------------------------------------------
// § 11gw found `EFFECT_ESCAPE` complete and unreachable: no surface read
// `scheduledEffects`, so a creature held by a Web had no way out. The sheet
// already receives `campaignState`, so the areas holding THIS creature belong
// in the active-effects list it already renders.
// ============================================================================
describe('A held creature can try to escape', () => {
  const held = () => ({ id: 'p', name: 'Pib', type: 'PC', conditions: ['Restrained'],
    hp: { current: 10, max: 10 }, stats: { str: 18, dex: 10, con: 10 },
    items: [], weapons: [], spells: [], tempEffects: [],
    economy: { action: false, actionTaken: null, bonus: false, reaction: false,
      freeInteraction: false, attacksMade: 0, disengaged: false } });
  const world = (targetIds = ['p']) => ({ entities: { p: held() }, tokens: {}, chat: [],
    scheduledEffects: [{ id: 'fx', spellName: 'Web', condition: 'Restrained',
      targetIds, escapeSkill: 'Athletics' }] });
  const render = (state, onRemoveEffect = null) => {
    const tree = H.renderTree(get('CharacterSheet'), { entity: state.entities.p,
      canEdit: true, isDM: true, onField: () => {}, sheetMode: 'edit',
      campaignState: state, onRemoveEffect });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    return { tree, html: JSON.stringify(tree.toJSON() ?? ''),
      escape: tree.root.findAll(n => n.type === 'button'
        && text(n).trim() === 'Escape', { deep: true }) };
  };

  test('the area holding it is listed by name', () => {
    const { tree, html } = render(world());
    assert.match(html, /Web/, 'the creature cannot see what is holding it');
    tree.unmount();
  });

  test('the control says Escape, not End', () => {
    // ending a Web is not something the creature inside it can do
    const { tree, escape } = render(world(), () => {});
    assert.equal(escape.length, 1);
    tree.unmount();
  });

  test('its name says which check will be rolled', () => {
    const { tree, escape } = render(world(), () => {});
    assert.match(String(escape[0].props['aria-label']), /Athletics/);
    tree.unmount();
  });

  test('pressing it sends the effect, the creature and the skill', () => {
    const got = [];
    const { tree, escape } = render(world(), (id, kind, skill) => got.push([id, kind, skill]));
    H.act(() => { escape[0].props.onClick(); });
    tree.unmount();
    assert.deepEqual(got, [['fx', 'scheduled', 'Athletics']]);
  });

  test('an area holding somebody else is not listed', () => {
    const { tree, html } = render(world(['someone-else']));
    assert.equal(/Web/.test(html), false, 'it listed an area holding another creature');
    tree.unmount();
  });

  test('and the escape frees the creature and clears the condition', () => {
    const out = A.reducer(world(), { type: 'EFFECT_ESCAPE', effectId: 'fx',
      entityId: 'p', skill: 'Athletics', dc: 5, d20: 20 });
    const fx = plain(out.scheduledEffects).find(e => e.id === 'fx');
    assert.equal(fx.targetIds.includes('p'), false, 'still held');
    assert.equal(plain(out.entities.p.conditions).includes('Restrained'), false,
      'freed but still Restrained');
  });

  test('a failed check leaves it held', () => {
    const out = A.reducer(world(), { type: 'EFFECT_ESCAPE', effectId: 'fx',
      entityId: 'p', skill: 'Athletics', dc: 30, d20: 1 });
    assert.equal(plain(out.scheduledEffects).find(e => e.id === 'fx').targetIds.includes('p'), true);
  });
});

// ============================================================================
// MAGE ARMOR ACTUALLY WORKS (v22.8)
// ----------------------------------------------------------------------------
// § 11hm found `mageArmor` written in exactly one place - a reducer case
// nothing dispatches - so casting the spell spent a slot and granted no AC.
// § 11hn added the resolver; the library entry still had no `customResolution`
// key, so nothing routed to it. This adds the key.
//
// It also closes § 11gv: the active-effects list could not show Mage Armor
// because nothing ever set the field.
// ============================================================================
describe('Casting Mage Armor grants the AC', () => {
  const caster = (over = {}) => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Mage Armor');
    return { id: 'c', name: 'Wren', type: 'PC', class: 'Wizard', level: 9,
      conditions: [], hp: { current: 40, max: 40 },
      stats: { dex: 14, con: 12, wis: 10, int: 16 }, economy: get('baseEconomy')(),
      spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }], ...over };
  };
  const cast = (ent) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: ent };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['c'] } });
  };

  test('the library entry routes to a resolver', () => {
    assert.equal(get('STANDARD_SPELLS').find(x => x.name === 'Mage Armor').customResolution,
      'mage-armor');
  });

  test('the caster gains the effect', () => {
    const fx = plain(cast(caster()).entities.c.mageArmor || null);
    assert.ok(fx, 'the spell still grants nothing');
    assert.equal(fx.sourceKey, 'spell:mage-armor');
  });

  test('it lasts eight hours', () => {
    assert.equal(plain(cast(caster()).entities.c.mageArmor).expiresAtHour, 8);
  });

  test('and the armour class reflects it', () => {
    // 13 + DEX 2
    const out = cast(caster());
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /Mage Armor \(AC 15\)/);
  });

  test('the resolver refuses a creature already wearing armour', () => {
    // the rule is "a willing creature who isn't wearing armor". Tested through
    // the resolver, because a non-proficient caster is refused earlier for a
    // different reason and would not exercise this branch.
    const state = { entities: { t: { id: 't', name: 'Pib', armor: { name: 'Chain Shirt', ac: 13 } } },
      chat: [], clockHours: 0 };
    const log = (text) => ({ id: 'm', ts: 0, senderId: 'system', senderName: 'x', text });
    const res = get('CUSTOM_RESOLVERS')['mage-armor'](state,
      { casterId: 't', targetIds: ['t'], log });
    assert.equal(res.state.entities.t.mageArmor ?? null, null);
    assert.match(plain(res.notes).map(n => n.text).join(' '), /wearing armour/);
  });

  test('and the sheet lists it, which § 11gv could not', () => {
    const out = cast(caster());
    const tree = H.renderTree(get('CharacterSheet'), { entity: out.entities.c,
      canEdit: true, isDM: true, onField: () => {}, sheetMode: 'edit',
      onRemoveEffect: () => {} });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    assert.match(html, /Mage Armor/);
  });
});

// ============================================================================
// AID RAISES THE HIT POINT MAXIMUM (v22.9)
// ----------------------------------------------------------------------------
// § 11hm: `aidBonusFor`'s only caller was the dead `SPELL_AID` case, so casting
// Aid spent a slot and did nothing. It routes to a resolver now.
//
// `hp.max` stays at the BASE value by design - `effectiveMaxHp` adds the
// bonuses - so a creature reading 25/20 is correct, not corrupt.
// ============================================================================
describe('Casting Aid', () => {
  const mk = (id) => ({ id, name: id, type: 'PC', hp: { current: 20, max: 20 },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 14, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  // the request field for upcasting is `castAtLevel`; `castLevel` is ignored and
  // the plan falls back to the spell's own level - a silent no-op, like every
  // other wrong key in this codebase
  const cast = (targetIds, castAtLevel = 2) => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Aid');
    const st = A.migrateState(A.makeDefaultState());
    const entities = { c: { ...mk('c'), class: 'Cleric', level: 9, spellSlotsUsed: {},
      spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Holy Symbol', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }] } };
    for (const id of ['a', 'b', 'd', 'e']) entities[id] = mk(id);
    st.entities = entities;
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds, castAtLevel } });
  };

  test('it routes to a resolver', () => {
    assert.equal(get('STANDARD_SPELLS').find(x => x.name === 'Aid').customResolution, 'aid');
  });

  test('each target gains five hit points at 2nd level', () => {
    const out = cast(['a', 'b']);
    for (const id of ['a', 'b']) {
      assert.equal(out.entities[id].hp.current, 25);
      assert.equal(get('effectiveMaxHp')(out.entities[id]), 25);
    }
  });

  test('the base maximum is left alone, which is the design', () => {
    // a creature reading 25/20 is correct: the bonus lives in hpMaxBonuses and
    // `effectiveMaxHp` adds it
    assert.equal(cast(['a']).entities.a.hp.max, 20);
  });

  test('the bonus carries its source, so it can be removed', () => {
    const b = plain(cast(['a']).entities.a.hpMaxBonuses)[0];
    assert.equal(b.sourceKey, 'spell:aid');
    assert.equal(b.amount, 5);
  });

  test('it affects at most three creatures, and says so', () => {
    const out = cast(['a', 'b', 'd', 'e']);
    const boosted = ['a', 'b', 'd', 'e'].filter(id => out.entities[id].hp.current > 20);
    assert.equal(boosted.length, 3);
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /at most 3 creatures/);
  });

  test('and upcasting gives more', () => {
    assert.ok(cast(['a'], 3).entities.a.hp.current > cast(['a'], 2).entities.a.hp.current);
  });

  test('the sheet lists it, and it can be ended', () => {
    const out = cast(['a']);
    const tree = H.renderTree(get('CharacterSheet'), { entity: out.entities.a,
      canEdit: true, isDM: true, onField: () => {}, sheetMode: 'edit',
      onRemoveEffect: () => {} });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    assert.match(html, /Aid/);
  });
});

// ============================================================================
// SPELL AREAS ARE VISIBLE TO THE GM (v23.2)
// ----------------------------------------------------------------------------
// § 11gw found the scheduled-effect subsystem engine-only: all 31 references
// were in the reducer, so a GM could not see a Moonbeam, end one, or grow a
// Delayed Blast Fireball. The Hazards panel is map-scoped and already receives
// `state` and `dispatch`, so the list belongs there.
// ============================================================================
describe('The hazards panel lists spell areas', () => {
  const world = (effects) => ({ currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {}, tokens: {}, chat: [], hazards: {}, scheduledEffects: effects });
  const render = (effects) => {
    const sent = [];
    const tree = H.renderTree(get('HazardsPanel'),
      { state: world(effects), dispatch: (a) => sent.push(a), onClose: () => {} });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    return { tree, sent, html: JSON.stringify(tree.toJSON() ?? ''),
      buttons: tree.root.findAll(n => n.type === 'button'
        && /Grow|End/.test(text(n)), { deep: true }), text };
  };
  const MOONBEAM = { id: 'fx1', mapId: 'm', spellName: 'Moonbeam', turnsLeft: 3 };
  const BEAD = { id: 'fx2', mapId: 'm', spellName: 'Delayed Blast Fireball',
    customResolution: 'delayed-blast-fireball' };

  test('an area on this map is named', () => {
    const { tree, html } = render([MOONBEAM]);
    assert.match(html, /Moonbeam/);
    tree.unmount();
  });

  test('with the turns it has left', () => {
    const { tree, html } = render([MOONBEAM]);
    assert.match(html, /3 turns/);
    tree.unmount();
  });

  test('an open-ended one says so instead', () => {
    const { tree, html } = render([{ id: 'fx', mapId: 'm', spellName: 'Web' }]);
    assert.match(html, /until ended/);
    tree.unmount();
  });

  test('an area on ANOTHER map is not listed', () => {
    const { tree, html } = render([{ id: 'fx', mapId: 'other', spellName: 'Elsewhere' }]);
    assert.equal(/Elsewhere/.test(html), false);
    tree.unmount();
  });

  test('no areas means no section at all', () => {
    const { tree, html } = render([]);
    assert.equal(/Spell areas/.test(html), false);
    tree.unmount();
  });

  test('End unschedules the area it names', () => {
    const { tree, sent, buttons, text } = render([MOONBEAM]);
    const end = buttons.find(b => text(b).trim() === 'End');
    H.act(() => { end.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => `${a.type}:${a.id ?? a.effectId}`), ['EFFECT_UNSCHEDULE:fx1']);
  });

  test('Grow appears only on a delayed blast', () => {
    const plain1 = render([MOONBEAM]);
    assert.equal(plain1.buttons.some(b => plain1.text(b).trim() === 'Grow'), false);
    plain1.tree.unmount();
    const bead = render([BEAD]);
    assert.ok(bead.buttons.some(b => bead.text(b).trim() === 'Grow'));
    bead.tree.unmount();
  });

  test('and Grow dispatches the growth action', () => {
    const { tree, sent, buttons, text } = render([BEAD]);
    const grow = buttons.find(b => text(b).trim() === 'Grow');
    H.act(() => { grow.props.onClick(); });
    tree.unmount();
    assert.deepEqual(sent.map(a => `${a.type}:${a.effectId}`),
      ['SPELL_DELAYED_BLAST_GROW:fx2']);
  });
});
