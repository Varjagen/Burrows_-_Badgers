'use strict';
// ============================================================================
// SPELL PLAN PR 10c: 3RD LEVEL, BOTH EDITIONS (v26.156, CONTRACT 11ov)
// ----------------------------------------------------------------------------
// The 3rd level spells of SRD 5.1 and SRD 5.2.1 are built in: one record for
// both rulesets where the two SRDs agree, one per edition where they differ
// (tests/srd-spells-text.test.js holds every record to its printed entry).
// The band needed no new engine part; this file casts a sample of the new
// records through the engine that runs them: Mass Healing Word 2024 (any
// creature type, 2d4 + the modifier), Vampiric Touch 2024 (the drain, again
// on later turns), Call Lightning (again on later turns), Spirit Guardians
// 2024's zone, Slow and Hypnotic Pattern's conditions, Revivify's diamond.
// Each rule is cited to its SRD section beside the test. The file also runs
// at a 2024 table (tests/shared-rules.json).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const HR = require('./load-app-render.js').loadRender();

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const J = (v) => JSON.parse(JSON.stringify(v));
const edOf = (r) => A.contentEditionOf(r);
// the built-in of that name and edition ('2014', '2024' or 'shared')
const REC = (n, ed) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n && (!ed || edOf(x) === ed));
  assert.ok(sp, `${n} (${ed || 'any'}) is not built in`);
  return sp;
};
const LIB = (n, ed) => ({ ...A.spellFromLibrary(REC(n, ed)), id: `${n}:${ed || ''}`, prepared: true });
const CASTER = (cls, level, spells, o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level, class: cls, classes: [{ class: cls, level }],
  proficiencyBonus: 2 + Math.floor((level - 1) / 4),
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 18, cha: 10 }, hp: { current: 40, max: 40 }, ac: 12,
  speeds: { walk: 30 }, skillProfs: {}, items: [{ id: 'f', name: 'Focus', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, tempEffects: [], spellbook: spells, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null }, ...o,
});
const ALLY = (id, o = {}) => ({ id, name: `Bram ${id}`, type: 'PC', conditions: [], tempEffects: [],
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 20, max: 20 }, ac: 12,
  speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [], economy: {}, level: 2, ...o });
// a 2024 record is cast at a 2024 table (a 2014 table refuses it, CONTRACT 11na)
const T24 = { rulesVersion: 'dnd5e-2024' };
const world = (caster, others = [], table = {}) => {
  const entities = { pc: caster }, tokens = { tp: { id: 'tp', entityId: 'pc', mapId: 'm', x: 0, y: 0 } };
  for (const [e, xFt] of others) { entities[e.id] = e; tokens[`t${e.id}`] = { id: `t${e.id}`, entityId: e.id, mapId: 'm', x: ft(xFt), y: 0, visible: true }; }
  return { currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(400), h: ft(400) } }, entities, tokens,
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, chat: [], blockZones: {}, rollModifiers: [], terrainZones: {},
    castTransactions: {}, initiative: { active: true, entries: [], turn: 0, round: 1 }, pendingAreaResolve: null, table };
};
// a player's cast, through the host
const cast = (st, spellId, ids, extra = {}) => {
  const res = A.playerCastActions(st, 'p1', { casterId: 'pc', spellId, parts: [{ targetIds: ids }], ...extra });
  assert.ok(res, 'the host dropped the request');
  return res.ok ? { ok: true, st: res.actions.reduce((s, a) => reducer(s, { ...a, rng: () => 0.5 }), st) } : { ok: false, why: res.explanation };
};
// the GM's own cast, with a fixed roll: every die lands on its middle face
const gmCast = (st, spellId, targetIds = [], extra = {}) =>
  reducer(st, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId, targetIds, isDM: true, ...extra }, rng: () => 0.5 });


const compiled = (n, ed) => A.scaleSpell(LIB(n, ed), { casterLevel: 5, slotLevel: 3 });

describe('a sample of the 3rd level records, cast', () => {
  // SRD 5.2.1, Spells, Mass Healing Word: "Up to six creatures ... regain Hit
  // Points equal to 2d4 plus your spellcasting ability modifier" (no
  // exception for Undead or Constructs). SRD 5.1: "1d4 + your spellcasting
  // ability modifier ... no effect on undead or constructs".
  test('Mass Healing Word (2024): 2d4 + the modifier, up to six, any creature type', () => {
    const sp = compiled('Mass Healing Word', '2024');
    assert.deepEqual([sp.heal.count, sp.heal.sides, sp.targets], [2, 4, 6]);
    const z = ALLY('z', { creatureType: 'undead' });
    assert.equal(A.healingExcluded(z, sp), null);
    assert.equal(A.healingExcluded(z, compiled('Mass Healing Word', '2014')), 'undead');
    const c = CASTER('Cleric', 5, []);
    assert.equal(A.healingSpellAmount(c, sp, { roll: 5 }).total, 9, '5 rolled + 4 (Wisdom 18)');
  });
  // SRD 5.2.1, Spells, Vampiric Touch: "Make a melee spell attack ... On a
  // hit, the target takes 3d6 Necrotic damage, and you regain Hit Points
  // equal to half the amount of Necrotic damage dealt. Until the spell ends,
  // you can make the attack again on each of your turns as a Magic action"
  test('Vampiric Touch (2024): a melee spell attack whose damage drains to the caster, again while concentrating', () => {
    const foe = ALLY('e', { type: 'Monster', faction: 'enemy' });
    const s = gmCast(world(CASTER('Sorcerer', 5, [LIB('Vampiric Touch', '2024')]), [[foe, 5]], T24), 'Vampiric Touch:2024', ['e']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.equal(s.activeAttack.drainToCasterId, 'pc');
    assert.deepEqual(J(s.activeAttack.components.map(c => c.type)), ['Necrotic']);
    assert.equal(s.entities.pc.concentratingOn, 'Vampiric Touch');
    assert.equal(A.sustainedSpellHeld(s, s.entities.pc, s.entities.pc.spellbook[0]), true, 'Attack again is offered');
  });
  // SRD 5.1 and 5.2.1, Spells, Call Lightning: "Each creature within 5 feet of
  // that point ... a Dexterity saving throw ... 3d10 Lightning damage"; "Until
  // the spell ends, you can take a Magic action to call down lightning in
  // that way again"
  test('Call Lightning: 3d10 in a 5-foot sphere, Dexterity for half, and again while concentrating', () => {
    const sp = compiled('Call Lightning', 'shared');
    assert.deepEqual([sp.dmg.parts[0].count, sp.dmg.parts[0].sides, sp.dmg.save.ability, sp.dmg.save.half, sp.area.shape, sp.area.size], [3, 10, 'dex', true, 'sphere', 5]);
    const s = gmCast(world(CASTER('Druid', 5, [LIB('Call Lightning', 'shared')])), 'Call Lightning:shared', [], { center: { x: ft(30), y: 0 }, mapId: 'm' });
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.equal(A.sustainedSpellHeld(s, s.entities.pc, s.entities.pc.spellbook[0]), true);
  });
  // SRD 5.2.1, Spells, Spirit Guardians: "whenever the Emanation enters a
  // creature's space and whenever a creature enters the Emanation or ends its
  // turn there"; SRD 5.1: "enters the area for the first time on a turn or
  // starts its turn there"
  test('Spirit Guardians (2024) hurts on entry and at the end of a turn; the 2014 one at the start', () => {
    const c = CASTER('Cleric', 5, []);
    const zone = (ed) => A.castLingerZones({ spell: compiled('Spirit Guardians', ed), caster: c, center: { x: 0, y: 0 }, mapId: 'm' })[0];
    const z24 = zone('2024'), z14 = zone('2014');
    assert.deepEqual([z24.damage.onEntry, z24.damage.perTurn, z24.damage.endTurn], [true, false, true]);
    assert.deepEqual([z14.damage.onEntry, z14.damage.perTurn, z14.damage.endTurn], [true, true, false]);
    assert.equal(z24.halvesSpeed, true);
  });
  // SRD 5.1 and 5.2.1, Spells, Slow: "Each target must succeed on a Wisdom
  // saving throw"; "repeats the save at the end of each of its turns".
  // Hypnotic Pattern: "a Wisdom saving throw ... Charmed condition".
  test('Slow and Hypnotic Pattern: a Wisdom save against the condition, for 1 minute', () => {
    for (const [n, ed, cond] of [['Slow', '2014', 'Slowed'], ['Slow', '2024', 'Slowed'], ['Hypnotic Pattern', 'shared', 'Charmed']]) {
      const sp = compiled(n, ed);
      assert.deepEqual([sp.effect.condition, sp.effect.ability, sp.effect.turns], [cond, 'wis', 10], `${n} (${ed})`);
    }
    assert.equal(compiled('Slow', '2024').repeatSave.ability, 'wis');
  });
  // SRD 5.1, Spells, Revivify: "diamonds worth 300 gp, which the spell
  // consumes"; SRD 5.2.1: "a diamond worth 300+ GP, which the spell consumes"
  test('Revivify needs a diamond worth 300; a 50 gp one does not do', () => {
    const diamond = (value) => ({ id: 'd', name: 'Diamond', qty: 1, value, materialKey: 'diamond' });
    for (const ed of ['2014', '2024']) {
      const sp = LIB('Revivify', ed);
      assert.equal(A.materialCheck(CASTER('Cleric', 5, [], { items: [diamond(50)] }), sp).ok, false, ed);
      const ok = A.materialCheck(CASTER('Cleric', 5, [], { items: [diamond(300)] }), sp);
      assert.equal(ok.ok, true, ed); assert.equal(ok.consumesItem, 'd', 'consumed');
    }
  });
});
