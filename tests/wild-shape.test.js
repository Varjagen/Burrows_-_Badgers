'use strict';
// ============================================================================
// WILD SHAPE (v26.43)
// ----------------------------------------------------------------------------
// Spending Wild Shape took a use and printed "choose a beast form and swap in
// its statistics": the druid stayed a druid. It now takes the shape of a beast
// within its limits, with the beast's STR, DEX, CON, hit points, AC, speeds,
// senses, size and attacks; it ends by a bonus action, at 0 beast hit points
// (the excess carries over), on falling unconscious, or after half the druid
// level in hours. No spells while shifted until Beast Spells. (CONTRACT 11kl)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const druid = (level = 2, o = {}) => A.applyLevelUp({ id: 'd', name: 'Dara', type: 'PC', class: 'Druid', level: level - 1, conditions: [],
  hp: { current: 15, max: 18 }, ac: 14, stats: { str: 10, dex: 12, con: 14, int: 12, wis: 16, cha: 8 }, speeds: { walk: 30 }, speed: 30,
  darkvision: 60, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium', faction: 'party',
  weapons: [{ id: 'staff', name: 'Quarterstaff', attacks: [{ id: 's', name: 'Strike', toHit: 2, range: 5, damage: [{ count: 1, sides: 6, modifier: 0, type: 'Bludgeoning' }] }] }],
  ...o }, { level });
const foe = () => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 40, max: 40 }, ac: 5,
  stats: {}, economy: A.baseEconomy(), sizeCategory: 'Medium' });
const world = (d = druid(), { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { d, o: foe() };
  st.tokens = { td: { id: 'td', entityId: 'd', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.clockHours = 10;
  st.claims = { pp: { pc: 'd', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'd' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const shape = (st, form, o = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'd', actionId: 'wildShape', isDM: true, details: { form }, ...o });
const revert = (st) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'd', actionId: 'revertWildShape', isDM: true, details: {} });
const hurt = (st, n) => A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'd', delta: -n });
const D = (st) => st.entities.d;
const last = (st) => st.chat.at(-1).text;
const forms = (d) => Object.fromEntries(get('wildShapeForms')(world(d), d).map(f => [f.id, f.ok]));

describe('Which beasts', () => {
  test('Druid 2: CR 1/4, no flying or swimming speed', () => {
    const f = forms(druid(2));
    assert.deepEqual([f['bnb:bank_vole'], f['bnb:house_spider'], f['bnb:robin'], f['bnb:natterjack_toad'], f['bnb:hedgehog']],
      [true, true, false, false, false]);
  });
  test('a swimming beast within the CR waits for Druid 4', () => {
    assert.equal(forms(druid(2))['srd:frog'], false);
    assert.equal(forms(druid(4))['srd:frog'], true);
  });
  test('Druid 4 swims; Druid 8 flies and reaches CR 1', () => {
    assert.deepEqual([forms(druid(4))['bnb:natterjack_toad'], forms(druid(4))['bnb:blue_tit'], forms(druid(4))['bnb:hedgehog']], [true, false, false]);
    assert.deepEqual([forms(druid(8))['bnb:robin'], forms(druid(8))['bnb:hedgehog'], forms(druid(8))['bnb:ferret']], [true, true, false]);
  });
  test('Circle of the Moon: CR 1 from 2nd level, a third of the level from 6th', () => {
    const moon = (l) => druid(l, { subclass: 'Circle of the Moon' });
    assert.equal(forms(moon(2))['bnb:hedgehog'], true);
    assert.equal(forms(moon(2))['bnb:ferret'], false);
    assert.equal(forms(moon(6))['bnb:ferret'], true);
    assert.equal(get('wildShapeLimits')(moon(9)).cr, 3);
  });
  test('each refusal says why', () => {
    const f = get('wildShapeForms')(world(), druid(2));
    assert.match(f.find(x => x.id === 'bnb:hedgehog').why, /CR 1 is above your limit of 1\/4/);
    assert.match(f.find(x => x.id === 'bnb:robin').why, /flying speed/);
    assert.equal(f.some(x => /Orc|Goblin/.test(x.name)), false, 'a humanoid was offered');
  });
  test('a DM\'s own sheet counts when it says it is a beast', () => {
    const st = world();
    st.tokenPresets = { boar: { name: 'Bog Boar', cr: '1/4', entity: { creatureType: 'Beast', hp: { max: 11 }, ac: 11, stats: {} } },
      imp: { name: 'Imp', cr: '1/4', entity: { creatureType: 'Fiend', hp: { max: 10 }, ac: 13, stats: {} } } };
    const ids = get('wildShapeForms')(st, druid(2)).map(x => x.id);
    assert.ok(ids.includes('boar'));
    assert.equal(ids.includes('imp'), false);
  });
});

describe('Taking the shape', () => {
  test('the beast\'s body, the druid\'s mind', () => {
    const st = shape(world(), 'bnb:house_spider');
    const d = D(st);
    assert.deepEqual(plain(d.stats), { str: 4, dex: 14, con: 10, int: 12, wis: 16, cha: 8 });
    assert.deepEqual(plain(d.hp), { current: 7, max: 7 });
    assert.equal(A.resolveArmorClass(d).ac, 12);
    assert.equal(d.ac, 12);
    assert.deepEqual(plain(d.speeds), { walk: 25, climb: 25 });
    assert.equal(d.weapons[0].name, 'Bite');
    assert.equal(d.darkvision, 0);
    assert.equal(d.wildShape.form, 'House Spider');
    assert.match(last(st), /Dara takes the shape of a House Spider for up to 1 hour\. \(1 use left\)/);
  });
  test('the beast\'s printed AC, not one worked out from its Dexterity', () => {
    const d = D(shape(world(), 'bnb:bank_vole'));
    assert.equal(A.resolveArmorClass(d).ac, 11);
  });
  test('it costs the action and a use', () => {
    const st = shape(world(), 'bnb:house_spider');
    assert.equal(D(st).economy.action, true);
    assert.equal(A.featureUsesLeft(D(st), 'wildShape'), 1);
  });
  test('a Circle of the Moon druid uses its bonus action instead', () => {
    const st = shape(world(druid(2, { subclass: 'Circle of the Moon' })), 'bnb:hedgehog');
    assert.ok(D(st).wildShape, last(st));
    assert.equal(D(st).economy.bonus, true);
    assert.equal(D(st).economy.action, false);
  });
  test('the beast attacks with its own bite', () => {
    const st = shape(world(druid(2), { combat: false }), 'bnb:house_spider');
    const r = A.prepareWeaponAttack(st, { attackerId: 'd', targetId: 'o', weaponId: D(st).weapons[0].id, isDM: true, distFt: 5 });
    assert.equal(r.ok, true, r.explanation);
    assert.equal(r.plan.bonus, 3);
    assert.equal(r.plan.extraDamage.length, 1, 'the poison part is missing');
  });
});

describe('Refused, and nothing is spent', () => {
  const refused = (st, re, before = 2) => {
    assert.equal(D(st).wildShape || null, null);
    assert.equal(A.featureUsesLeft(D(st), 'wildShape'), before);
    assert.equal(D(st).economy.action, false, 'the action was spent');
    assert.match(last(st), re);
  };
  test('a beast beyond the limit', () => refused(shape(world(), 'bnb:hedgehog'), /cannot become a Hedgehog - CR 1 is above/));
  test('no beast named', () => refused(shape(world(), ''), /choose a beast|Which beast/));
  test('a creature that is not a beast', () => refused(shape(world(), 'builtin:goblin'), /choose a beast/));
  test('no uses left', () => {
    const d = druid(2);
    refused(shape(world({ ...d, featureUses: { ...d.featureUses, wildShape: { ...d.featureUses.wildShape, used: 2 } } }), 'bnb:bank_vole'), /no Wild Shape left/, 0);
  });
  test('not a druid', () => {
    const st = A.reducer(world({ ...druid(2), class: 'Fighter', classes: [{ class: 'Fighter', level: 2 }] }),
      { type: 'STANDARD_ACTION', entityId: 'd', actionId: 'wildShape', isDM: true, details: { form: 'bnb:bank_vole' } });
    assert.match(last(st), /cannot Wild Shape/);
  });
  test('already shifted: return first', () => {
    const st = shape(shape(world({ ...druid(2) }, { combat: false }), 'bnb:bank_vole'), 'bnb:house_spider');
    assert.equal(D(st).wildShape.form, 'Bank Vole');
    assert.match(last(st), /already a Bank Vole/);
  });
  test('the bare feature, from the sheet or a player, names no beast', () => {
    const st = A.reducer(world(), { type: 'FEATURE_USE', id: 'd', featureId: 'wildShape' });
    assert.equal(A.featureUsesLeft(D(st), 'wildShape'), 2);
    assert.match(last(st), /choose a beast/);
    const r = A.adjudicateIntent(world(), A.makePlayerIntent({ actorId: 'd', userId: 'pp', action: 'featureUse', options: { featureId: 'wildShape' } }), { isDM: false });
    assert.equal(r.apply.length, 0);
    assert.match(r.result.explanation || r.result.reason || '', /choose a beast/);
  });
});

describe('Ending it', () => {
  test('a bonus action restores everything the shape replaced', () => {
    const before = D(world({ ...druid(2) }, { combat: false }));
    let st = shape(world({ ...druid(2) }, { combat: false }), 'bnb:house_spider');
    st = revert(st);
    const d = D(st);
    assert.equal(d.wildShape, null);
    for (const k of ['stats', 'hp', 'ac', 'speeds', 'speed', 'weapons', 'sizeCategory', 'darkvision']) {
      assert.deepEqual(plain(d[k]), plain(before[k]), k);
    }
    assert.equal('acOverride' in d, false, 'the beast\'s AC was left behind');
  });
  test('returning costs the bonus action in combat', () => {
    let st = shape(world(), 'bnb:house_spider');
    st = revert(st);
    assert.equal(D(st).economy.bonus, true);
    assert.match(last(revert(st)), /not in Wild Shape/);
  });
  test('at 0 beast hit points the excess damage carries over', () => {
    let st = hurt(shape(world(), 'bnb:house_spider'), 10);
    assert.equal(D(st).wildShape, null);
    assert.equal(D(st).hp.current, 15 - 3);
    assert.equal(D(st).stats.str, 10);
    assert.ok(st.chat.some(m => /House Spider form drops to 0 hit points .*; 3 damage carries over/.test(m.text)));
  });
  test('exactly 0: the druid returns unhurt; less: the beast takes it', () => {
    assert.equal(D(hurt(shape(world(), 'bnb:house_spider'), 7)).hp.current, 15);
    const st = hurt(shape(world(), 'bnb:house_spider'), 6);
    assert.equal(D(st).wildShape.form, 'House Spider');
    assert.equal(D(st).hp.current, 1);
  });
  test('excess enough to drop the druid drops the druid', () => {
    const st = hurt(shape(world(), 'bnb:house_spider'), 7 + 15);
    assert.equal(D(st).hp.current, 0);
    assert.ok(D(st).conditions.includes('Unconscious'));
  });
  test('concentration is checked against all the damage taken', () => {
    // 30 damage: 7 to the beast, 23 to the druid. DC 15 from the 30, not 11
    let st = shape(world(druid(2, { concentratingOn: 'Faerie Fire', hp: { current: 40, max: 40 } })), 'bnb:house_spider');
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'd', delta: -30, concD20: 20 });
    assert.equal(D(st).hp.current, 17, 'fixture');
    assert.equal(D(st).lastConcentrationSave.dc, 15);
  });
  test('healing in beast form stops at the beast\'s maximum, whatever the druid\'s bonuses', () => {
    let st = hurt(shape(world(druid(2, { hpMaxBonuses: [{ sourceKey: 'aid', amount: 5 }] })), 'bnb:house_spider'), 4);
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'd', delta: 50 });
    assert.equal(D(st).hp.current, 7);
  });
  test('falling unconscious ends it', () => {
    const st = A.reducer(shape(world(), 'bnb:house_spider'), { type: 'ENTITY_TOGGLE_CONDITION', id: 'd', condition: 'Unconscious', on: true });
    assert.equal(D(st).wildShape, null);
    assert.ok(D(st).conditions.includes('Unconscious'));
    assert.equal(D(st).hp.current, 15);
  });
  test('it lasts half the druid level in hours', () => {
    let st = shape(world(druid(4), { combat: false }), 'bnb:bank_vole');
    st = A.reducer(st, { type: 'CLOCK_ADVANCE', hours: 1.5 });
    assert.ok(D(st).wildShape, 'ended early');
    st = A.reducer(st, { type: 'CLOCK_ADVANCE', hours: 0.5 });
    assert.equal(D(st).wildShape, null);
    assert.ok(st.chat.some(m => /Dara returns to their normal form \(Wild Shape is over\)/.test(m.text)));
  });
});

describe('Spells', () => {
  const SPELL = { id: 'pg', name: 'Produce Flame', level: 0, prepared: true, components: { verbal: true, somatic: true, material: false },
    dmg: { on: false }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
  test('no casting in a beast\'s shape', () => {
    const st = shape(world(druid(2, { spellbook: [SPELL] })), 'bnb:bank_vole');
    const r = A.prepareSpellCast(st, { casterId: 'd', spellId: 'pg', isDM: true });
    assert.equal(r.reason, 'wild-shape');
  });
  test('Beast Spells (Druid 18) lifts it', () => {
    const st = shape(world(druid(18, { spellbook: [SPELL] }), { combat: false }), 'bnb:bank_vole');
    assert.ok(D(st).wildShape, last(st));
    assert.notEqual(A.prepareSpellCast(st, { casterId: 'd', spellId: 'pg', isDM: true }).reason, 'wild-shape');
  });
});

describe('Reached from the app, and kept', () => {
  test('the drawer opens Wild Shape, and offers the way back while shifted', () => {
    assert.deepEqual(plain(get('workflowForOption')(world(), { id: 'feature:wildShape' }, { entityId: 'd' })),
      { flow: 'standard', props: { actionId: 'wildShape' } });
    const opts = (st) => A.selectActionDrawer(st, { entityId: 'd' }).sections.flatMap(s => s.options);
    assert.equal(opts(world()).some(o => o.id === 'wildShape:revert'), false);
    const back = opts(shape(world({ ...druid(2) }, { combat: false }), 'bnb:bank_vole')).find(o => o.id === 'wildShape:revert');
    assert.equal(back?.slot, 'bonus');
    assert.deepEqual(plain(get('workflowForOption')(world(), back, { entityId: 'd' })), { flow: 'standard', props: { actionId: 'revertWildShape' } });
    assert.equal(opts(world(druid(2, { subclass: 'Circle of the Moon' }))).find(o => o.id === 'feature:wildShape').slot, 'bonus');
  });
  test('the form lists the beasts, with the ones out of reach disabled', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const tree = H.renderTree(get('StandardActionForm'), { state: world(), entityId: 'd', actionId: 'wildShape', onSubmit: () => {}, onCancel: () => {} });
    const opts = tree.root.findAll(n => n.type === 'option', { deep: true });
    const hedge = opts.find(o => /Hedgehog/.test(label(o)));
    const vole = opts.find(o => /Bank Vole/.test(label(o)));
    assert.equal(hedge.props.disabled, true);
    assert.match(label(hedge), /above your limit/);
    assert.equal(vole.props.disabled, false);
    tree.unmount();
  });
  test('a player\'s request is checked by the host', () => {
    const ok = A.adjudicateIntent(world(), A.makePlayerIntent({ actorId: 'd', userId: 'pp', action: 'standard', options: { actionId: 'wildShape', details: { form: 'bnb:bank_vole' } } }), { isDM: false });
    assert.equal(ok.apply[0]?.type, 'STANDARD_ACTION', ok.result.explanation);
    const no = A.adjudicateIntent(world(), A.makePlayerIntent({ actorId: 'd', userId: 'pp', action: 'standard', options: { actionId: 'wildShape', details: { form: 'bnb:brown_bear' } } }), { isDM: false });
    assert.equal(no.apply.length, 0);
  });
  test('saved and loaded, the druid is still a beast and can still return', () => {
    let st = shape(world({ ...druid(2) }, { combat: false }), 'bnb:house_spider');
    st = A.migrateState(JSON.parse(JSON.stringify(st)));
    assert.equal(D(st).wildShape.form, 'House Spider');
    st = revert(st);
    assert.equal(D(st).hp.current, 15);
    assert.equal(D(st).stats.str, 10);
  });
});

describe('Combat Wild Shape: healing with a spell slot (v26.51)', () => {
  // "While you are transformed by Wild Shape, you can use a bonus action to
  // expend one spell slot to regain 1d8 hit points per level of the slot."
  // The Circle of the Moon's feature described it and nothing did it. (11kt)
  const moon = (o = {}) => druid(2, { subclass: 'Circle of the Moon', ...o });
  const heal = (st, level, r = 0.5) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'd', actionId: 'moonHeal', isDM: true, details: { level }, rng: () => r });
  test('a slot heals the beast 1d8 per level, for the bonus action', () => {
    let st = A.reducer(shape(world(moon(), { combat: false }), 'bnb:hedgehog'), { type: 'ENTITY_HP_ADJUST', id: 'd', delta: -15 });
    assert.equal(D(st).hp.current, 7, 'fixture');
    st = heal(st, 1);                       // 1d8 at 0.5 rolls 5
    assert.equal(D(st).hp.current, 12);
    assert.equal(D(st).spellSlotsUsed[1], 1);
    assert.match(last(st), /Rolled 5; regains 5 hit points/);
  });
  test('no further than the beast\'s maximum', () => {
    const st = heal(A.reducer(shape(world(moon(), { combat: false }), 'bnb:hedgehog'), { type: 'ENTITY_HP_ADJUST', id: 'd', delta: -2 }), 1, 0.999);
    assert.equal(D(st).hp.current, 22);
  });
  test('only shifted, only a Moon druid, only with a slot left', () => {
    assert.match(last(heal(world(moon(), { combat: false }), 1)), /only while in Wild Shape/);
    assert.match(last(heal(shape(world(druid(2), { combat: false }), 'bnb:bank_vole'), 1)), /does not have Combat Wild Shape/);
    const spent = shape(world(moon({ spellSlotsUsed: { 1: 3 } }), { combat: false }), 'bnb:hedgehog');
    const st = heal(spent, 1);
    assert.match(last(st), /no level 1 spell slot left/);
    assert.equal(D(st).spellSlotsUsed[1], 3);
  });
  test('in the drawer while shifted', () => {
    const opts = (st) => A.selectActionDrawer(st, { entityId: 'd' }).sections.flatMap(s => s.options);
    const shifted = shape(world(moon(), { combat: false }), 'bnb:hedgehog');
    const o = opts(shifted).find(x => x.id === 'wildShape:heal');
    assert.equal(o?.slot, 'bonus');
    assert.deepEqual(plain(get('workflowForOption')(shifted, o, { entityId: 'd' })), { flow: 'standard', props: { actionId: 'moonHeal' } });
    assert.equal(opts(world(moon(), { combat: false })).some(x => x.id === 'wildShape:heal'), false);
  });
});
