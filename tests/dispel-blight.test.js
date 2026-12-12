'use strict';
// v26.141, Spell 6d: Dispel Magic ends spells on a creature, and Blight's
// plant clause (CONTRACT 11og).
//
// The rules, checked against the SRD text:
//   Dispel Magic  SRD 5.1, Spells, "Dispel Magic": "Any spell of 3rd level or
//                 lower on the target ends. For each spell of 4th level or
//                 higher on the target, make an ability check using your
//                 spellcasting ability. The DC equals 10 + the spell's level.
//                 On a successful check, the spell ends." At higher levels a
//                 spell of the slot's level or lower ends automatically.
//                 SRD 5.2.1 the same ("any ongoing spell").
//   Blight        SRD 5.1, Spells, "Blight": "If you target a plant creature
//                 or a magical plant, it makes the saving throw with
//                 disadvantage, and the spell deals maximum damage to it."
//                 (SRD 5.2.1 has the plant fail the save; the library record
//                 is the 2014 one and is cast as written at both tables.)
// Every test runs under both rulesets, through the table's own context.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), prepared: true });
const FOCUS = { id: 'f', name: 'Orb', type: 'focus', focus: 'arcane focus', equipped: true };
const under = (st, fn) => get('withTableRules')(st, fn);
const face = (n) => () => (n - 1) / 20 + 0.001;

const world = (id) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  const wiz = (eid, name, x) => ({ id: eid, name, type: 'PC', class: 'Wizard', level: 17, classes: [{ class: 'Wizard', level: 17 }],
    stats: { int: 16, dex: 12, wis: 10 }, conditions: [], hp: { current: 40, max: 40 }, spellSlotsUsed: {}, items: [FOCUS],
    economy: A.baseEconomy(), speed: 30,
    spellbook: [LIB('Dispel Magic'), LIB('Hold Person'), LIB('Haste'), LIB('Bless'), LIB('Mage Armor'), LIB('Aid'), LIB('Blight')] });
  st.entities = {
    c: wiz('c', 'Wren', 0),
    m: { ...wiz('m', 'Mage', 0), type: 'NPC' },
    o: { id: 'o', name: 'Bandit', type: 'NPC', creatureType: 'humanoid', conditions: [], hp: { current: 30, max: 30 }, ac: 10,
      stats: { wis: 1, dex: 10, con: 10 }, economy: A.baseEconomy(), speed: 30 },
    p: { id: 'p', name: 'Pell', type: 'PC', creatureType: 'humanoid', conditions: [], hp: { current: 30, max: 30 }, ac: 10,
      stats: { wis: 10, dex: 10, con: 10 }, economy: A.baseEconomy(), speed: 30 },
    v: { id: 'v', name: 'Shambler', type: 'Monster', creatureType: 'plant', conditions: [], hp: { current: 200, max: 200 }, ac: 10,
      stats: { con: 10 }, economy: A.baseEconomy(), speed: 30 },
  };
  st.tokens = {
    tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 }, tm: { id: 'tm', entityId: 'm', mapId: 'm', x: 0, y: 100 },
    to: { id: 'to', entityId: 'o', mapId: 'm', x: 100, y: 0 }, tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 100, y: 100 },
    tv: { id: 'tv', entityId: 'v', mapId: 'm', x: 150, y: 50 },
  };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const spellOf = (st, who, name) => st.entities[who].spellbook.find(s => s.name === name);
const cast = (st, who, name, targetIds = [], extra = {}, rng = face(10)) => A.reducer(st, { type: 'SPELL_CAST',
  // the Mage casts off its list (Bless, Aid) by GM override
  request: { casterId: who, spellId: spellOf(st, who, name).id, isDM: true, targetIds, ...(who === 'm' ? { override: true } : {}), ...extra }, rng });
const dispel = (st, targetId, extra = {}, rng = face(10)) => cast(st, 'c', 'Dispel Magic', [targetId], extra, rng);
const lines = (before, after) => (after.chat || []).slice((before.chat || []).length).map(m => m.text);
// Hold Person by the Mage on the Bandit, at a level, through the direct path
const held = (id, level = 2) => {
  let st = cast(world(id), 'm', 'Hold Person', [], { castAtLevel: level });
  const spell = spellOf(st, 'm', 'Hold Person');
  const acts = under(st, () => A.spellConditionActions(spell, st.entities.o, 'Paralyzed',
    { state: st, sourceId: 'm', instanceId: st.entities.m.concentrationInstanceId }));
  for (const a of acts) st = A.reducer(st, a);
  return st;
};

describe('Dispel Magic', () => {
  test('a spell of 3rd level or lower on the creature ends, and with nothing left of it the caster stops concentrating', () => {
    for (const id of IDS) {
      const st = held(id);
      assert.ok(st.entities.o.conditions.includes('Paralyzed'), id);
      const out = dispel(st, 'o');
      assert.ok(!out.entities.o.conditions.includes('Paralyzed'), id);
      assert.equal(out.entities.m.concentratingOn || null, null, `${id}: the Mage's concentration ends`);
      assert.ok(lines(st, out).some(t => /Hold Person \(level 2\) on Bandit ends/.test(t)), JSON.stringify(lines(st, out)));
    }
  });
  test('a spell on several creatures ends on the target only; the caster keeps concentrating', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'm', 'Bless', ['o', 'p']);
      // the attack screen's apply, as it dispatches it for each creature
      st = A.reducer({ ...st, activeAttack: null, attackQueue: [] }, { type: 'SPELL_APPLY_MODIFIERS', casterId: 'm',
        spell: spellOf(st, 'm', 'Bless'), targetIds: ['o', 'p'], instanceId: st.entities.m.concentrationInstanceId });
      assert.ok((st.rollModifiers || []).some(m => m.targetId === 'o'), id);
      const out = dispel(st, 'o');
      assert.ok(!(out.rollModifiers || []).some(m => m.targetId === 'o'), `${id}: gone from the Bandit`);
      assert.ok((out.rollModifiers || []).some(m => m.targetId === 'p'), `${id}: Pell keeps it`);
      assert.equal(out.entities.m.concentratingOn, 'Bless', id);
    }
  });
  test('Haste ended by Dispel Magic leaves its lethargy', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'm', 'Haste', ['o']);
      assert.ok((st.entities.o.tempEffects || []).some(t => t.name === 'Haste' || t.speedMultiplier === 2), id);
      const out = dispel(st, 'o', {}, face(1));   // level 3: no check, whatever the die
      const fx = out.entities.o.tempEffects || [];
      assert.ok(!fx.some(t => t.speedMultiplier === 2), `${id}: the overlay is gone`);
      assert.ok(fx.some(t => t.condition === 'Incapacitated' && t.speedMultiplier === 0), `${id}: lethargy`);
      assert.equal(out.entities.m.concentratingOn || null, null, id);
    }
  });
  test('a spell above the threshold needs a spellcasting check against DC 10 + its level', () => {
    for (const id of IDS) {
      const st = held(id, 5);
      const low = dispel(st, 'o', {}, face(2));
      assert.ok(low.entities.o.conditions.includes('Paralyzed'), `${id}: a low roll leaves it`);
      assert.ok(lines(st, low).some(t => /Hold Person \(level 5\) on Bandit: Wren's INT check \d+ against DC 15, it holds/.test(t)), JSON.stringify(lines(st, low)));
      const high = dispel(st, 'o', {}, face(19));
      assert.ok(!high.entities.o.conditions.includes('Paralyzed'), `${id}: a high roll ends it`);
      assert.ok(lines(st, high).some(t => /DC 15, it ends/.test(t)), id);
    }
  });
  test('a higher slot ends a spell of its level or lower outright', () => {
    for (const id of IDS) {
      const st = held(id, 5);
      const out = dispel(st, 'o', { castAtLevel: 5 }, face(1));
      assert.ok(!out.entities.o.conditions.includes('Paralyzed'), id);
      assert.ok(lines(st, out).some(t => /Hold Person \(level 5\) on Bandit ends/.test(t)), id);
    }
  });
  test('Mage Armor and Aid end too', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'm', 'Mage Armor', ['o']);
      st = cast(st, 'm', 'Aid', ['o'], { castAtLevel: 2 });
      assert.ok(st.entities.o.mageArmor, id);
      assert.equal(under(st, () => A.effectiveMaxHp(st.entities.o)), 35, id);
      const out = dispel(st, 'o');
      assert.equal(out.entities.o.mageArmor, undefined, id);
      assert.equal(under(out, () => A.effectiveMaxHp(out.entities.o)), 30, id);
    }
  });
  test('a creature with no spell on it: the log says so, and the slot is still spent', () => {
    for (const id of IDS) {
      const st = world(id);
      const out = dispel(st, 'o');
      assert.ok(lines(st, out).some(t => /No spell on Bandit to end/.test(t)), id);
      assert.equal(out.entities.c.spellSlotsUsed['3'], 1, id);
    }
  });
  test('the record drives it: the resolver is chosen by its data, not its name', () => {
    const sp = A.STANDARD_SPELLS.find(s => s.name === 'Dispel Magic');
    assert.equal(A.spellResolverKey(A.spellFromLibrary(sp)), 'end-spells');
    assert.equal(A.spellResolverKey(A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === 'Counterspell'))), null,
      'Counterspell interrupts a casting, which is not this');
  });
});

describe('Blight against a plant creature', () => {
  const blight = (id, target) => {
    const st = cast(world(id), 'c', 'Blight', [target]);
    return { st, atk: [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean)[0] };
  };
  test('maximum damage and disadvantage on the save; any other creature rolls as usual', () => {
    for (const id of IDS) {
      const { atk } = blight(id, 'v');
      assert.deepEqual(J(atk.components[0].dice.map(d => d.result)), Array(8).fill(8), `${id}: every die at its maximum`);
      assert.equal(atk.effect.save.advMode, 'disadvantage', id);
      const plain = blight(id, 'o').atk;
      assert.equal(plain.effect.save.advMode, undefined, id);
    }
  });
  test('the save rolls with disadvantage; the roller\'s advantage cancels it; the screen says why', () => {
    for (const id of IDS) {
      const { st, atk } = blight(id, 'v');
      const r = under(st, () => A.cinematicSaveResult(st, atk, { d20a: 18, d20b: 3 }));
      assert.equal(r.record.advMode, 'disadvantage', id);
      assert.equal(r.record.roll, 3, `${id}: the lower die`);
      const both = under(st, () => A.cinematicSaveResult(st, atk, { d20a: 18, d20b: 3, advMode: 'advantage' }));
      assert.equal(both.record.advMode, 'normal', id);
      const rules = under(st, () => A.cinematicSaveRules(st, atk));
      assert.ok(rules.reasons.some(t => /Shambler is a plant: disadvantage on the save/.test(t)), id);
    }
  });
});
