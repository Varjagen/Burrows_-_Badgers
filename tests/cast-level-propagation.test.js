'use strict';
// The cast level actually spent must flow through EVERY path: previews, damage,
// healing, effects, areas and chat. Nothing may recompute the level after the
// slot is spent, and previews must come from the same computation as resolution.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { prepareSpellCast, previewSpellCast, previewSpellCastFor, reducer, baseEconomy,
  spellDamageLabel, STANDARD_SPELLS, totalCharacterLevel } = A;
// v26.107: `rollSpellOutcome` served the two cast paths that now go through
// SPELL_CAST, and is deleted; these read the live per-target resolver,
// `buildSpellTargetAttack`, instead (CONTRACT 11my)
const HR = require('./load-app-render.js').loadRender();
const buildSpellTargetAttack = HR.get('buildSpellTargetAttack');

const spell = (over = {}) => ({
  id: 'sp', name: 'Test', level: 3, prepared: true,
  components: { verbal: false, somatic: false, material: false },
  dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], save: { on: false } },
  heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 },
  scaling: { damagePerSlot: { count: 1, sides: 6 } }, ...over,
});
const wiz = (over = {}) => ({
  id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 9, stats: { int: 16 },
  conditions: [], hp: { current: 30, max: 30 }, spellSlotsUsed: {}, items: [],
  spellbook: [spell()], economy: baseEconomy(), ...over,
});
const world = (c = wiz()) => ({ entities: { [c.id]: c }, table: {}, chat: [], claims: {}, castTransactions: {}, initiative: { active: false }, tokens: {} });

test('the transaction returns castLevel, slotSource, slotIndex/resourceId, scaledSpell and transactionId', () => {
  const r = prepareSpellCast(world(), { casterId: 'c', spellId: 'sp', isDM: true });
  assert.equal(r.ok, true);
  const p = r.plan;
  assert.equal(p.castLevel, 3);
  assert.equal(p.slotSource, 'standard');
  assert.equal(p.slotIndex, 3, 'the standard-slot level');
  assert.equal(p.resourceId, 'slot:3');
  assert.ok(p.transactionId && String(p.transactionId).length > 0);
  assert.ok(p.scaledSpell && p.scaledSpell.dmg, 'scaled spell returned');
});

test('base-level casting resolves the base dice', () => {
  const r = prepareSpellCast(world(), { casterId: 'c', spellId: 'sp', isDM: true });
  assert.equal(spellDamageLabel(r.plan.scaledSpell.dmg), '8d6 Fire');
});

test('upcasting resolves the dice for the slot actually spent', () => {
  const r = prepareSpellCast(world(), { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 5 });
  assert.equal(r.plan.castLevel, 5);
  assert.equal(r.plan.slotIndex, 5);
  assert.equal(spellDamageLabel(r.plan.scaledSpell.dmg), '10d6 Fire');
  // and the slot that gets spent is the same one
  const s = reducer(world(), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 5 } });
  assert.equal(s.entities.c.spellSlotsUsed[5], 1, 'the 5th-level slot was spent');
  assert.equal(s.lastCastResult.plan.castLevel, 5);
});

test('a user-selected upcast is validated against the slots actually available', () => {
  // a level-9 Wizard has no 9th-level... it does; use an exhausted level instead
  const drained = wiz({ spellSlotsUsed: { 5: 1 } }); // one 5th-level slot, now used
  const r = prepareSpellCast(world(drained), { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 5 });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'upcast-unavailable');
  // below the spell's own level is refused
  assert.equal(prepareSpellCast(world(), { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 1 }).reason, 'upcast-too-low');
  // above 9th is refused
  assert.equal(prepareSpellCast(world(), { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 10 }).reason, 'upcast-invalid');
});

test('cantrips scale on TOTAL character level, never on a slot', () => {
  const cantrip = spell({ id: 'cn', level: 0, dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], save: { on: false } }, scaling: null });
  for (const [lvl, expected] of [[4, '1d10 Fire'], [5, '2d10 Fire'], [11, '3d10 Fire'], [17, '4d10 Fire']]) {
    const c = wiz({ level: lvl, spellbook: [cantrip] });
    const r = prepareSpellCast(world(c), { casterId: 'c', spellId: 'cn', isDM: true });
    assert.equal(spellDamageLabel(r.plan.scaledSpell.dmg), expected, `character level ${lvl}`);
    assert.equal(r.plan.castLevel, 0);
    assert.equal(r.plan.slotSource, 'cantrip');
  }
  // a multiclass caster uses the TOTAL level
  const multi = wiz({ level: undefined, classes: [{ class: 'Wizard', level: 3 }, { class: 'Sorcerer', level: 2 }], spellbook: [cantrip] });
  assert.equal(totalCharacterLevel(multi), 5);
  const rm = prepareSpellCast(world(multi), { casterId: 'c', spellId: 'cn', isDM: true });
  assert.equal(spellDamageLabel(rm.plan.scaledSpell.dmg), '2d10 Fire');
});

test('Pact Magic keeps its identity and scales to the pact level', () => {
  const warlock = wiz({ class: 'Warlock', level: 9, stats: { cha: 16 }, pactSlots: { used: 0 } });
  const r = prepareSpellCast(world(warlock), { casterId: 'c', spellId: 'sp', isDM: true });
  assert.equal(r.plan.slotSource, 'pact');
  assert.equal(r.plan.castLevel, 5, 'a level-9 Warlock has 5th-level pact slots');
  assert.equal(r.plan.slotIndex, null, 'pact slots are not standard-slot indices');
  assert.equal(r.plan.resourceId, 'pact:5', 'the pact pool is identifiable');
  assert.equal(spellDamageLabel(r.plan.scaledSpell.dmg), '10d6 Fire');
  const s = reducer(world(warlock), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'sp', isDM: true } });
  assert.equal(s.entities.c.pactSlots.used, 1);
  assert.equal(Object.keys(s.entities.c.spellSlotsUsed || {}).length, 0, 'standard slots untouched');
});

test('a multiclass caster can choose pact or standard, and they stay distinguishable', () => {
  const multi = wiz({ class: 'Wizard', level: 5, warlockLevel: 5, pactSlots: { used: 0 } });
  const usingPact = prepareSpellCast(world(multi), { casterId: 'c', spellId: 'sp', isDM: true, usePact: true });
  assert.equal(usingPact.plan.slotSource, 'pact');
  assert.equal(usingPact.plan.resourceId, 'pact:3');
  const usingStd = prepareSpellCast(world(multi), { casterId: 'c', spellId: 'sp', isDM: true, usePact: false });
  assert.equal(usingStd.plan.slotSource, 'standard');
  assert.equal(usingStd.plan.resourceId, 'slot:3');
  // spending one never touches the other
  const sp = reducer(world(multi), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'sp', isDM: true, usePact: true } });
  assert.equal(sp.entities.c.pactSlots.used, 1);
  assert.equal(Object.keys(sp.entities.c.spellSlotsUsed || {}).length, 0);
  const ss = reducer(world(multi), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'sp', isDM: true, usePact: false } });
  assert.equal(ss.entities.c.spellSlotsUsed[3], 1);
  assert.equal(ss.entities.c.pactSlots.used, 0);
});

test('previews come from the SAME computation as resolution', () => {
  const w = world();
  for (const level of [3, 4, 5]) {
    const pv = previewSpellCast(w, { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: level });
    const cast = prepareSpellCast(w, { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: level });
    assert.equal(pv.castLevel, cast.plan.castLevel, `level ${level}`);
    assert.equal(spellDamageLabel(pv.scaledSpell.dmg), spellDamageLabel(cast.plan.scaledSpell.dmg));
    assert.equal(pv.slotSource, cast.plan.slotSource);
  }
  // the entity-only preview used by components agrees too
  const forEntity = previewSpellCastFor(wiz(), 'sp', { castAtLevel: 5 });
  assert.equal(spellDamageLabel(forEntity.scaledSpell.dmg), '10d6 Fire');
});

test('a preview never spends anything', () => {
  const c = wiz();
  previewSpellCast(world(c), { casterId: 'c', spellId: 'sp', isDM: true, castAtLevel: 5 });
  previewSpellCastFor(c, 'sp', { castAtLevel: 5 });
  assert.equal(Object.keys(c.spellSlotsUsed).length, 0, 'no slot spent by previewing');
  assert.equal(c.economy.action, false, 'no action spent by previewing');
});

test('healing scales with the slot actually spent', () => {
  const cure = spell({ id: 'cw', level: 1, dmg: { on: false, parts: [] }, heal: { on: true, count: 1, sides: 8, flat: 0 }, scaling: { healPerSlot: { count: 1, sides: 8 } } });
  const c = wiz({ spellbook: [cure] });
  const base = prepareSpellCast(world(c), { casterId: 'c', spellId: 'cw', isDM: true });
  assert.equal(base.plan.scaledSpell.heal.count, 1);
  const up = prepareSpellCast(world(c), { casterId: 'c', spellId: 'cw', isDM: true, castAtLevel: 4 });
  assert.equal(up.plan.castLevel, 4);
  assert.equal(up.plan.scaledSpell.heal.count, 4, '+3 slots = +3d8');
});

test('area spells scale, and the scaled spell drives resolution', () => {
  const web = spell({ id: 'wb', level: 2, dmg: { on: false, parts: [] }, area: { shape: 'cube', size: 20 }, scaling: { sizePerSlot: 5 } });
  const c = wiz({ spellbook: [web] });
  const up = prepareSpellCast(world(c), { casterId: 'c', spellId: 'wb', isDM: true, castAtLevel: 5 });
  assert.equal(up.plan.scaledSpell.area.size, 35, '+3 slots = +15 ft');
  // resolution reads the scaled record
  const out = buildSpellTargetAttack(up.plan.scaledSpell, c, { id: 't', name: 'T', hp: { current: 50, max: 50 }, stats: { dex: 10 }, conditions: [] }, 14);
  assert.ok(out, 'the scaled spell resolves');
});

test('a saving-throw spell resolves at the spent level', () => {
  const saveSpell = spell({ id: 'sv', dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 15, half: true } } });
  const c = wiz({ spellbook: [saveSpell] });
  // a level-9 Wizard's highest slot is 5th, so cast there (validation would
  // refuse a 6th-level request, which is itself the point)
  assert.equal(prepareSpellCast(world(c), { casterId: 'c', spellId: 'sv', isDM: true, castAtLevel: 6 }).reason, 'upcast-unavailable');
  const up = prepareSpellCast(world(c), { casterId: 'c', spellId: 'sv', isDM: true, castAtLevel: 5 });
  assert.equal(spellDamageLabel(up.plan.scaledSpell.dmg), '10d6 Fire');
  const target = { id: 't', hp: { current: 100, max: 100 }, stats: { dex: 10 }, conditions: [] };
  let min = Infinity, max = 0;
  for (let i = 0; i < 120; i++) {
    const comp = buildSpellTargetAttack(up.plan.scaledSpell, c, { ...target, name: 'T' }, 15).attack.components[0];
    assert.equal(comp.dice.length, 10, 'ten dice at 5th level');
    const dmg = comp.diceSum + (Number(comp.flat) || 0);
    min = Math.min(min, dmg); max = Math.max(max, dmg);
  }
  assert.ok(max <= 60, '10d6 cannot exceed 60');
  assert.ok(max > 10, 'and it is genuinely rolling 10 dice');
});

test('an attack-roll (cinematic) spell exposes the scaled parts used for the reveal', () => {
  const bolt = spell({ id: 'gb', level: 1, dmg: { on: true, parts: [{ count: 4, sides: 6, flat: 0, type: 'Radiant' }], toHit: true, save: { on: false } }, scaling: { damagePerSlot: { count: 1, sides: 6 } } });
  const c = wiz({ spellbook: [bolt] });
  const up = prepareSpellCast(world(c), { casterId: 'c', spellId: 'gb', isDM: true, castAtLevel: 4 });
  const parts = up.plan.scaledSpell.dmg.parts;
  assert.equal(parts[0].count, 7, '4d6 + 3 slots = 7d6 in the damage reveal');
  assert.equal(up.plan.scaledSpell.dmg.toHit, true, 'the attack flag survives scaling');
});

test('the cast level is never recomputed after the slot is spent', () => {
  // spend the only 4th-level slots, then cast: the plan level and the spent slot agree
  const c = wiz({ spellSlotsUsed: { 3: 3 } }); // all 3rd-level slots gone
  const r = prepareSpellCast(world(c), { casterId: 'c', spellId: 'sp', isDM: true });
  assert.equal(r.plan.castLevel, 4, 'rolled up to the next available slot');
  const s = reducer(world(c), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'sp', isDM: true } });
  assert.equal(s.entities.c.spellSlotsUsed[4], 1, 'the 4th-level slot was spent');
  assert.equal(s.lastCastResult.plan.castLevel, 4, 'and the recorded level matches');
  assert.equal(spellDamageLabel(s.lastCastResult.plan.scaledSpell.dmg), '9d6 Fire', 'scaled to the spent slot');
});

test('every leveled standard spell declares generic scaling or is marked for custom work', () => {
  const leveled = STANDARD_SPELLS.filter(s => s.level > 0);
  const unclassified = leveled.filter(s => !s.scaling && !s.customResolution);
  assert.equal(unclassified.length, 0, `unclassified: ${unclassified.map(s => s.name).join(', ')}`);
  // spells with no higher-level benefit say so EXPLICITLY
  const none = leveled.filter(s => s.scaling && s.scaling.none === true);
  assert.ok(none.length >= 3, 'no-benefit spells are marked explicitly, not left blank');
  // and cantrips are never given slot scaling
  for (const s of STANDARD_SPELLS.filter(s => s.level === 0)) {
    assert.ok(!(s.scaling && s.scaling.damagePerSlot), `${s.name}: a cantrip must not scale on slots`);
  }
});
