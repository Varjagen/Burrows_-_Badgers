'use strict';
// ============================================================================
// BREAKING FREE OF WEB AND ENTANGLE (v26.76)
// ----------------------------------------------------------------------------
// Web and Entangle restrain a creature that fails its save, and both let it
// use its action to make a Strength check against the caster's spell save DC
// to free itself. Web carried an `escape` block that nothing read: the
// creature waited out the minute, or the GM untoggled the condition by hand.
// (CONTRACT 11ls)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const LIB = (n) => A.STANDARD_SPELLS.find(x => x.name === n);
// a druid with WIS 18 at level 5: spell save DC 8 + 3 + 4 = 15
const DRUID = { id: 'dr', name: 'Moss', type: 'PC', faction: 'party', conditions: [], level: 5, proficiencyBonus: 3,
  class: 'Druid', classes: [{ class: 'Druid', level: 5 }], stats: { str: 10, dex: 12, con: 12, int: 10, wis: 18, cha: 10 },
  hp: { current: 30, max: 30 }, economy: A.baseEconomy(), spellbook: [] };
const ORC = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], level: 1,
  stats: { str: 16, dex: 12, con: 14, int: 7, wis: 11, cha: 10 }, skillProfs: {},
  hp: { current: 15, max: 15 }, economy: A.baseEconomy(), ...o });
const world = (orc = ORC()) => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st, currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
    entities: { dr: DRUID, o: orc },
    tokens: { td: { id: 'td', entityId: 'dr', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 200, y: 0 } },
    claims: { p1: { pc: 'dr', familiars: [], controlledPcs: [] } },
    initiative: { active: true, entries: [{ entityId: 'o', initiative: 20 }, { entityId: 'dr', initiative: 5 }], turn: 0, round: 1 },
    chat: [], activeSpellEffects: [],
  };
};
// the restraint exactly as the area resolver applies it
const restrain = (s, spellName = 'Entangle') => {
  const acts = A.spellConditionActions(LIB(spellName), s.entities.o, 'Restrained', { state: s, sourceId: 'dr' });
  let out = acts.reduce((a, x) => A.reducer(a, x), s);
  out = { ...out, activeSpellEffects: [...(out.activeSpellEffects || []),
    { id: `fx_${spellName}`, name: spellName, casterId: 'dr', concentration: true, condition: 'Restrained', affectedEntityIds: ['o'] }] };
  return out;
};
const effect = (s, name = 'Entangle') => (s.entities.o.tempEffects || []).find(t => t.name === name);
// rng 0.95 -> d20 20; rng 0 -> d20 1
const breakFree = (s, rng, details = {}) => A.reducer(s, { type: 'STANDARD_ACTION', entityId: 'o', actionId: 'escapeRestraint', details, isDM: true, rng: () => rng });
const last = (s) => s.chat[s.chat.length - 1]?.text || '';

describe('The restraint records how to break free', () => {
  test('a Strength check against the caster\'s spell save DC', () => {
    const t = effect(restrain(world()));
    assert.equal(t.condition, 'Restrained');
    assert.equal(t.escape.ability, 'str');
    assert.equal(t.escape.skill, null, 'the spell says a Strength check, not Athletics');
    assert.equal(t.escape.dc, 15);
    assert.equal(t.escape.sourceId, 'dr');
  });
  test('Web too', () => {
    assert.equal(effect(restrain(world(), 'Web'), 'Web').escape.dc, 15);
  });
  test('a spell with no escape records none', () => {
    const acts = A.spellConditionActions({ ...LIB('Entangle'), escape: undefined }, world().entities.o, 'Restrained', { state: world(), sourceId: 'dr' });
    const rec = acts.find(a => a.type === 'TEMP_EFFECT_ADD').record;
    assert.equal(rec.escape, undefined);
  });
  test('no DC to be had, no escape: no caster and none printed', () => {
    assert.equal(A.spellEscapeSpec(LIB('Entangle'), {}), null);
    assert.equal(A.spellEscapeSpec({ ...LIB('Entangle'), escape: { ability: 'str', dc: 12 } }, {}).dc, 12, 'a printed DC needs no caster');
    assert.equal(A.spellEscapeSpec({ ...LIB('Entangle'), escape: { ability: 'luck' } }, { state: world(), sourceId: 'dr' }), null);
  });
  test('an immune creature gains no condition and no escape', () => {
    const s = world(ORC({ conditionImmunities: ['Restrained'] }));
    const acts = A.spellConditionActions(LIB('Entangle'), s.entities.o, 'Restrained', { state: s, sourceId: 'dr' });
    const rec = acts.find(a => a.type === 'TEMP_EFFECT_ADD')?.record;
    assert.ok(!rec || !rec.escape);
  });
});

describe('The drawer offers it', () => {
  test('to the restrained creature, routed to the form with the effect chosen', () => {
    const s = restrain(world());
    const opts = A.selectActionDrawer(s, { entityId: 'o' }).sections.flatMap(x => x.options);
    const opt = opts.find(o => o.id.startsWith('escapeRestraint:'));
    assert.ok(opt, 'no Break free option');
    assert.equal(opt.label, 'Break free of Entangle');
    assert.match(opt.desc, /Strength check against DC 15/);
    assert.ok(opt.available, opt.reason || 'unavailable');
    const wf = get('workflowForOption')(s, opt, { entityId: 'o' });
    assert.equal(wf.props.actionId, 'escapeRestraint');
    assert.equal(wf.props.details.effectId, effect(s).id);
  });
  test('not once the condition is gone, nor to a creature merely grappled', () => {
    const s = restrain(world());
    const freed = { ...s, entities: { ...s.entities, o: { ...s.entities.o, conditions: [] } } };
    const ids = (st) => A.selectActionDrawer(st, { entityId: 'o' }).sections.flatMap(x => x.options).map(o => o.id);
    assert.equal(ids(freed).some(i => i.startsWith('escapeRestraint:')), false);
    const grappled = world(ORC({ conditions: ['Grappled'] }));
    assert.equal(ids(grappled).some(i => i.startsWith('escapeRestraint:')), false);
  });
  test('the form opens with the chosen spell named and its DC', () => {
    const s = restrain(restrain(world()), 'Web');
    const tree = H.renderTree(get('StandardActionForm'), { state: s, entityId: 'o', actionId: 'escapeRestraint',
      presetDetails: { effectId: effect(s, 'Web').id }, onSubmit: () => {}, onCancel: () => {} });
    const text = JSON.stringify(tree.toJSON());
    tree.unmount();
    assert.match(text, /break free of Web: Strength check against DC 15/, 'the second hold, as chosen in the drawer');
  });
});

describe('Taking the action', () => {
  test('a success ends the restraint and the spell\'s hold on it', () => {
    const out = breakFree(restrain(world()), 0.95);
    const o = out.entities.o;
    assert.equal(o.conditions.includes('Restrained'), false);
    assert.equal(effect(out), undefined);
    assert.equal(o.conditionSources?.Restrained, undefined);
    assert.deepEqual([...out.activeSpellEffects[0].affectedEntityIds], []);
    assert.match(last(out), /Strength check DC 15: 23 \(d20 20\)\. Orc breaks free\./);
    assert.equal(A.normalizeEconomy(o.economy).action, true, 'it used its action');
  });
  test('a failure leaves it restrained and the action spent', () => {
    const out = breakFree(restrain(world()), 0);
    assert.equal(out.entities.o.conditions.includes('Restrained'), true);
    assert.ok(effect(out));
    assert.match(last(out), /DC 15: 4 \(d20 1\)\. Orc is still restrained\./);
    const again = breakFree(out, 0.95);
    assert.equal(again.entities.o.conditions.includes('Restrained'), true, 'no second try this turn');
    assert.match(last(again), /cannot take the Break free action/);
  });
  test('the total meets the DC exactly: free (rng 0.55 -> d20 12, +3 STR = 15)', () => {
    assert.equal(breakFree(restrain(world()), 0.55).entities.o.conditions.includes('Restrained'), false);
    assert.equal(breakFree(restrain(world()), 0.5).entities.o.conditions.includes('Restrained'), true, '14 is short');
  });
  test('held by two spells, breaking one leaves it restrained by the other', () => {
    let s = restrain(restrain(world()), 'Web');
    s = breakFree(s, 0.95, { effectId: effect(s, 'Web').id });
    assert.equal(s.entities.o.conditions.includes('Restrained'), true);
    assert.equal(effect(s, 'Web'), undefined);
    assert.ok(effect(s, 'Entangle'));
  });
  test('a creature not held by a spell cannot take it', () => {
    const out = breakFree(world(ORC({ conditions: ['Restrained'] })), 0.95);
    assert.equal(out.entities.o.conditions.includes('Restrained'), true);
    assert.match(last(out), /held by no spell it can break free of/);
  });
});

describe('Through the player intent', () => {
  const restrainDruid = () => {
    const s = world();
    // a monster's web, with its DC printed
    const web = { ...LIB('Web'), escape: { ability: 'str', dc: 12 } };
    const s2 = A.spellConditionActions(web, s.entities.dr, 'Restrained', { state: s, sourceId: 'o' }).reduce((a, x) => A.reducer(a, x), s);
    return { ...s2, initiative: { ...s2.initiative, turn: 1 } };
  };
  const intent = (s, userId) => A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'dr', userId, action: 'standard',
    options: { actionId: 'escapeRestraint', details: { effectId: s.entities.dr.tempEffects[0].id } } }), { isDM: false });
  test('the owner may; the host rolls it', () => {
    const s = restrainDruid();
    const r = intent(s, 'p1');
    assert.equal(r.result.status, A.INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = r.apply.reduce((a, x) => A.reducer(a, { ...x, rng: () => 0.95 }), s);
    assert.equal(out.entities.dr.conditions.includes('Restrained'), false);
  });
  test('another player may not', () => {
    const r = intent(restrainDruid(), 'p2');
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED);
  });
});
