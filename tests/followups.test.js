'use strict';
// ============================================================================
// FOLLOW-UP INTEGRATIONS (v8.93)
// ----------------------------------------------------------------------------
// Five mechanics that were previously computed-but-never-called, recorded in
// the gate report as "helper-only features". Each is now wired to a live path;
// these tests assert the WIRING, not the helper (the helpers already have
// coverage in conditions-matrix / armor).
//
//   1. Mage Armor - the spell exists and sets the flag its AC formula reads
//   2. Stat-block AC - a monster's printed AC is authoritative
//   3. Stand up - Prone costs half your speed to shed
//   4. Condition lapse - conditionAutoEnds runs on movement and turn advance
//   5. Live checks - the four real check sites use the shared resolver
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  reducer, resolveArmorClass, STANDARD_SPELLS,
  autoEndConditionsIn, applyConditionAutoEnds, conditionAutoEnds,
  conditionSpeedProfile, moveBudget, grappleContest, resolveCheckWithConditions,
  ARMOR_PRESETS, baseEconomy,
} = A;

const PX = 10;
const E = (over = {}) => ({
  id: 'e', name: 'Subject', type: 'PC', conditions: [], exhaustion: 0,
  stats: { str: 14, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
  hp: { current: 20, max: 20 }, speeds: { walk: 30 },
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  ...over,
});

// ============================================================================
describe('1. Mage Armor is wired to the spell list', () => {
  const spell = () => STANDARD_SPELLS.find(s => s.name === 'Mage Armor');

  // v25.5: a REAL cast. These tests dispatched `SPELL_MAGE_ARMOR`, a reducer
  // case nothing reached, so "casting it sets the flag" asserted a route no
  // player had. The case is deleted (CONTRACT 11ip); `SPELL_CAST` routes the
  // spell to its `mage-armor` custom resolver, which is what a cast from the
  // spell list has done since v22.8.
  const W = (over = {}) => ({ ...E(), class: 'Wizard', level: 5, spellSlotsUsed: {},
    economy: baseEconomy(), sizeCategory: 'Medium',
    spellbook: [{ ...spell(), id: 'ma', prepared: true }],
    items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }],
    deathSaves: { successes: 0, failures: 0 }, tempHp: 0, ...over });
  const castOn = (entities, targetIds) => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = entities;
    st.tokens = Object.fromEntries(Object.keys(entities).map((id, i) =>
      ['t' + id, { id: 't' + id, entityId: id, mapId: 'm', x: i * 5, y: 0, scale: 1 }]));
    st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
    st.initiative = { active: false };
    const out = reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'e', spellId: 'ma', isDM: true, targetIds } });
    assert.ok(out.lastCastResult?.ok, `the cast was refused: ${JSON.stringify(out.lastCastResult)}`);
    return out;
  };

  test('the spell exists and is a 1st-level Sorcerer/Wizard spell', () => {
    const s = spell();
    assert.ok(s, 'Mage Armor is in STANDARD_SPELLS');
    assert.equal(s.level, 1);
    assert.equal(s.concentration, false);
    assert.equal(s.durationHours, 8);
    assert.deepEqual([...s.classes].sort(), ['Sorcerer', 'Wizard']);
    assert.equal(s.customResolution, 'mage-armor', 'nothing would route the cast');
  });

  test('casting it sets the flag the AC formula reads', () => {
    const st = castOn({ e: W() }, ['e']);
    assert.ok(st.entities.e.mageArmor, 'the flag is set');
    assert.equal(resolveArmorClass(st.entities.e).formulaId, 'mageArmor');
    assert.equal(resolveArmorClass(st.entities.e).ac, 15);      // 13 + dex 2
  });

  test('it refuses a target already wearing armour', () => {
    const st = castOn({ e: W({ armor: { ...ARMOR_PRESETS[1] } }) }, ['e']);
    assert.equal(st.entities.e.mageArmor ?? null, null);
    assert.equal(st.chat.some(m => /wearing armour/i.test(m.text)), true);
  });

  test('it can be ended, restoring the unarmoured formula', () => {
    let st = castOn({ e: W() }, ['e']);
    st = reducer(st, { type: 'MAGE_ARMOR_END', id: 'e', reason: 'dismissed' });
    assert.equal(st.entities.e.mageArmor ?? null, null);
    assert.equal(resolveArmorClass(st.entities.e).formulaId, 'unarmored');
    assert.equal(st.chat.some(m => /dismissed/.test(m.text)), true);
  });

  test('ending it on a creature that never had it is a no-op', () => {
    const s0 = { entities: { e: E() }, chat: [] };
    assert.equal(reducer(s0, { type: 'MAGE_ARMOR_END', id: 'e' }), s0);
  });

  test('it never stacks with worn armour', () => {
    const e = E({ mageArmor: { sourceKey: 'spell:mage-armor' }, armor: { ...ARMOR_PRESETS.find(a => a.name === 'Plate') } });
    const info = resolveArmorClass(e);
    assert.equal(info.formulaId, 'worn');
    assert.equal(info.ac, 18, 'not 18 + 13');
  });

  test('the caster is recorded so it can be tracked', () => {
    const ally = { ...E({ id: 't', name: 'Ally' }), economy: baseEconomy(),
      sizeCategory: 'Medium', deathSaves: { successes: 0, failures: 0 }, tempHp: 0 };
    const st = castOn({ e: W(), t: ally }, ['t']);
    assert.equal(st.entities.t.mageArmor.casterId, 'e');
    assert.equal(st.entities.e.mageArmor ?? null, null, 'the caster armoured itself instead');
  });

  test('cast with no target at all, it armours the caster', () => {
    // the resolver's own default, which the deleted case did not have: it
    // iterated an empty list and silently did nothing
    const st = castOn({ e: W() }, []);
    assert.ok(st.entities.e.mageArmor, 'nobody was armoured');
  });
});

// ============================================================================
describe('2. A monster’s printed AC is authoritative', () => {
  const robin = (over = {}) => ({ id: 'm', name: 'Robin', type: 'Monster', conditions: [], ac: 12, stats: { dex: 16, str: 4 }, ...over });

  test('the stat-block AC wins even when a derived formula would be higher', () => {
    const info = resolveArmorClass(robin());
    assert.equal(info.formulaId, 'explicit');
    assert.equal(info.ac, 12, 'not the unarmoured 13');
  });

  test('a shield still adds on top', () => {
    assert.equal(resolveArmorClass(robin({ shield: null, acOverride: 12, shieldOn: false })).ac, 12);
    const withShield = resolveArmorClass({ ...robin(), acOverride: 12, shield: { name: 'Shield', acBonus: 2 } });
    assert.equal(withShield.ac, 14);
  });

  test('configuring real armour on a creature opts back out of the stat block', () => {
    const info = resolveArmorClass(robin({ armor: { ...ARMOR_PRESETS.find(a => a.name === 'Plate') } }));
    assert.equal(info.formulaId, 'worn');
    assert.equal(info.ac, 18);
  });

  test('a player character’s stored ac field is NOT treated as authoritative', () => {
    // a PC's `ac` is an output of the gear manager, not an input
    const pc = E({ ac: 99 });
    assert.equal(resolveArmorClass(pc).formulaId, 'unarmored');
    assert.equal(resolveArmorClass(pc).ac, 12);
  });

  test('an explicit acOverride beats everything, including on a PC', () => {
    assert.equal(resolveArmorClass(E({ acOverride: 21 })).ac, 21);
  });
});

// ============================================================================
describe('3. Standing up costs half your speed', () => {
  // v26.89: through MOVEMENT_MODE 'stand', the path the movement bar takes.
  // The retired STAND_UP case these tests used to dispatch is gone.
  const prone = (over = {}, combat = false) => ({ entities: { e: E({ conditions: ['Prone'], ...over }) }, chat: [],
    initiative: combat ? { active: true, entries: [{ entityId: 'e', initiative: 10 }], turn: 0, round: 1 } : undefined,
    movement: { entityId: 'e', mode: 'walk', usedFt: 0, dashCount: 0 } });
  const stand = (s) => reducer(s, { type: 'MOVEMENT_MODE', entityId: 'e', mode: 'stand' });

  test('the fraction comes from the condition table', () => {
    assert.equal(conditionSpeedProfile(E({ conditions: ['Prone'] })).standUpCostFraction, 0.5);
  });

  test('standing removes Prone and spends half the speed', () => {
    const st = stand(prone());
    assert.equal(st.entities.e.conditions.includes('Prone'), false);
    assert.equal(st.movement.usedFt, 15);
    assert.equal(st.chat.some(m => /stands up \(15 ft/.test(m.text)), true, 'the success line');
  });

  test('in combat it is refused without enough movement left', () => {
    const s0 = prone({}, true);
    s0.movement.usedFt = 25;
    const st = stand(s0);
    assert.equal(st.entities.e.conditions.includes('Prone'), true, 'still prone');
    assert.equal(st.chat.some(m => /costs 15 ft/.test(m.text)), true);
  });

  test('a creature that cannot move cannot stand', () => {
    const st = stand(prone({ conditions: ['Prone', 'Restrained'] }));
    assert.equal(st.entities.e.conditions.includes('Prone'), true);
    assert.equal(st.chat.some(m => /cannot stand up/.test(m.text)), true);
  });

  test('an unconscious creature cannot stand', () => {
    // Unconscious confers Prone through the implication closure, so the check
    // must recognise it as prone and then refuse on the cannot-move rule
    const st = stand(prone({ conditions: ['Unconscious'] }));
    assert.equal(st.chat.some(m => /cannot stand up/.test(m.text)), true);
  });

  test('a creature that is not prone is told so and unchanged', () => {
    const s0 = { entities: { e: E() }, chat: [], movement: { entityId: 'e', mode: 'walk', usedFt: 0 } };
    const st = stand(s0);
    assert.equal(st.entities, s0.entities);
    assert.equal(st.movement, s0.movement);
    assert.match(st.chat[0].text, /not prone/);
  });

  test('the cost scales with the creature’s actual speed', () => {
    assert.equal(stand(prone({ speeds: { walk: 40 } })).movement.usedFt, 20);
  });

  test('exhaustion 2 halves the speed and therefore the standing cost', () => {
    assert.equal(stand(prone({ exhaustion: 2 })).movement.usedFt, 7);     // floor(15 / 2)
  });
});

// ============================================================================
describe('4. Conditions lapse automatically', () => {
  const grappled = (distFt) => ({
    currentMapId: 'm1',
    entities: {
      g: E({ id: 'g', name: 'Grappler', grapplingId: 'v' }),
      v: E({ id: 'v', name: 'Victim', conditions: ['Grappled'], conditionSources: { Grappled: 'g' } }),
    },
    tokens: {
      t1: { id: 't1', entityId: 'g', mapId: 'm1', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'v', mapId: 'm1', x: distFt * PX, y: 0 },
    },
    maps: { m1: { id: 'm1' } }, chat: [], blockZones: {},
  });

  test('a grapple broken by distance lapses', () => {
    const out = applyConditionAutoEnds(grappled(40));
    assert.equal(out.entities.v.conditions.includes('Grappled'), false);
    assert.equal(out.chat.some(m => /separated beyond reach/.test(m.text)), true);
  });

  test('the grappler’s hold is released too', () => {
    const out = applyConditionAutoEnds(grappled(40));
    assert.equal(out.entities.g.grapplingId ?? null, null);
  });

  test('the recorded source is cleared', () => {
    const out = applyConditionAutoEnds(grappled(40));
    assert.equal(out.entities.v.conditionSources?.Grappled ?? null, null);
  });

  test('an incapacitated grappler loses the grapple', () => {
    const s = grappled(5);
    s.entities.g = { ...s.entities.g, conditions: ['Stunned'] };
    const out = applyConditionAutoEnds(s);
    assert.equal(out.entities.v.conditions.includes('Grappled'), false);
    assert.equal(out.chat.some(m => /grappler is incapacitated/.test(m.text)), true);
  });

  test('a valid grapple is left alone', () => {
    const s = grappled(5);
    assert.equal(applyConditionAutoEnds(s), s, 'state is returned untouched');
    assert.equal(conditionAutoEnds(s, 'v').length, 0);
  });

  test('the pure driver reports what it ended without logging', () => {
    const r = autoEndConditionsIn(grappled(40));
    assert.equal(r.endedConditions.length, 1);
    assert.equal(r.endedConditions[0].condition, 'Grappled');
    assert.equal(r.endedConditions[0].reason, 'removedFromReach');
  });

  test('it runs on turn advance', () => {
    const s = grappled(40);
    s.initiative = { entries: [{ entityId: 'g' }, { entityId: 'v' }], turn: 0, round: 1 };
    const out = reducer(s, { type: 'INIT_ADVANCE' });
    assert.equal(out.entities.v.conditions.includes('Grappled'), false);
  });

  test('conditions with no documented end condition are never auto-removed', () => {
    const s = grappled(40);
    s.entities.v = { ...s.entities.v, conditions: ['Grappled', 'Poisoned', 'Blinded'] };
    const out = applyConditionAutoEnds(s);
    assert.equal(out.entities.v.conditions.includes('Poisoned'), true);
    assert.equal(out.entities.v.conditions.includes('Blinded'), true);
  });
});

// ============================================================================
describe('5. Live checks route through the shared resolver', () => {
  const plate = () => ARMOR_PRESETS.find(a => a.name === 'Plate');
  // proficient with nothing, wearing plate: disadvantage on STR/DEX checks
  const encumbered = (over = {}) => E({
    armorProfs: { light: false, medium: false, heavy: false, shield: false },
    armor: { ...plate() }, stats: { str: 15, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
    ...over,
  });

  test('an ability contest applies both sides’ penalties', () => {
    const r = grappleContest(encumbered({ id: 'a' }), E({ id: 'b' }), {
      aSkill: 'Athletics', bSkill: 'Acrobatics', aD20: 18, bD20: 12,
    });
    assert.equal(r.a.advMode, 'disadvantage', 'the armoured side is penalized');
    assert.equal(r.b.advMode, 'normal');
  });

  test('a contest is unaffected when neither side is penalized', () => {
    const r = grappleContest(E({ id: 'a' }), E({ id: 'b' }), { aSkill: 'Athletics', bSkill: 'Acrobatics' });
    assert.equal(r.a.advMode, 'normal');
    assert.equal(r.b.advMode, 'normal');
  });

  test('the stabilize check is penalized and requires sight', () => {
    const st = { entities: { m: encumbered({ id: 'm' }), d: E({ id: 'd', hp: { current: 0, max: 20 }, conditions: ['Unconscious'] }) }, chat: [] };
    const out = reducer(st, { type: 'MEDICINE_STABILIZE', medicId: 'm', targetId: 'd', d20: 15 });
    assert.ok(out.chat.length > 0, 'the check ran');
    // a blinded medic auto-fails, because the check requires sight
    const blind = { ...st, entities: { ...st.entities, m: E({ id: 'm', conditions: ['Blinded'] }) } };
    const out2 = reducer(blind, { type: 'MEDICINE_STABILIZE', medicId: 'm', targetId: 'd', d20: 20 });
    assert.equal(out2.entities.d.conditions.includes('Stable'), false, 'a blind medic cannot stabilize on sight alone');
  });

  test('the shared resolver is what applies the penalty', () => {
    const st = { entities: { a: encumbered({ id: 'a' }) }, rollModifiers: [] };
    assert.equal(resolveCheckWithConditions(st, 'a', { skill: 'Athletics', dc: 10 }).advMode, 'disadvantage');
    assert.equal(resolveCheckWithConditions(st, 'a', { skill: 'Insight', dc: 10 }).advMode, 'normal');
  });
});
