'use strict';
// ============================================================================
// SPELL PLAN PR 10b: 2ND LEVEL, BOTH EDITIONS (v26.155, CONTRACT 11ou)
// ----------------------------------------------------------------------------
// The 2nd level spells of SRD 5.1 and SRD 5.2.1 are built in: one record for
// both rulesets where the two SRDs agree, one per edition where they differ
// (tests/srd-spells-text.test.js holds every record to its printed entry).
// This file casts what the release made the engine do: a spell's damage that
// adds the caster's spellcasting ability modifier (Spiritual Weapon, Flame
// Blade), the 2024 healing spells that heal any creature (SRD 5.2.1 drops
// "no effect on undead or constructs") and the one that adds no modifier
// (Prayer of Healing), and a sample of the new records through the cast:
// Blur, Hold Person, Moonbeam's zone, Warding Bond's two rings. Each rule is
// cited to its SRD section beside the test. The file also runs at a 2024
// table (tests/shared-rules.json).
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


const scaledFor = (caster, sp, slotLevel) => A.applyCasterSpellFeatures(A.scaleSpell(sp, { casterLevel: caster.level, slotLevel }), caster);
// the attack's damage, its dice counted as printed (a critical hit, which
// the cast may roll, doubles them)
const dmgOf = (s) => (s.activeAttack?.components || []).map(d => ({ ...d, dice: s.activeAttack.crit ? d.dice.slice(0, d.dice.length / 2) : d.dice }));

// ============================================================================
describe('damage plus the spellcasting ability modifier', () => {
  // SRD 5.1, Spells, Spiritual Weapon: "the target takes force damage equal to
  // 1d8 + your spellcasting ability modifier". SRD 5.2.1, Spells, Spiritual
  // Weapon: "Force damage equal to 1d8 plus your spellcasting ability
  // modifier"; Flame Blade: "Fire damage equal to 3d6 plus your spellcasting
  // ability modifier" (SRD 5.1's Flame Blade adds none: "3d6 fire damage").
  test('Spiritual Weapon (2014): 1d8 + the Wisdom modifier, +4 at Wisdom 18', () => {
    const foe = ALLY('e', { type: 'Monster', faction: 'enemy' });
    const s = gmCast(world(CASTER('Cleric', 3, [LIB('Spiritual Weapon', '2014')]), [[foe, 10]]), 'Spiritual Weapon:2014', ['e']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.deepEqual(J(dmgOf(s).map(d => [d.dice.length, d.dice[0].sides, d.flat, d.type])), [[1, 8, 4, 'Force']]);
  });
  test('Flame Blade (2024): 3d6 + 4; 4d6 + 4 from a 3rd level slot', () => {
    const c = CASTER('Druid', 5, [LIB('Flame Blade', '2024')]);
    const foe = ALLY('e', { type: 'Monster', faction: 'enemy' });
    const s = gmCast(world(c, [[foe, 5]], T24), 'Flame Blade:2024', ['e']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.deepEqual(J(dmgOf(s).map(d => [d.dice.length, d.dice[0].sides, d.flat, d.type])), [[3, 6, 4, 'Fire']]);
    const up = scaledFor(c, LIB('Flame Blade', '2024'), 3);
    assert.deepEqual(J(up.dmg.parts.map(p => [p.count, p.sides, p.flat])), [[4, 6, 4]]);
  });
  test('Flame Blade (2014) adds none', () => {
    const c = CASTER('Druid', 5, [LIB('Flame Blade', '2014')]);
    assert.equal(scaledFor(c, LIB('Flame Blade', '2014'), 2).dmg.parts[0].flat, 0);
  });
  test('added once, however often the caster\'s features are applied', () => {
    const c = CASTER('Cleric', 3, []);
    const once = scaledFor(c, LIB('Spiritual Weapon', '2024'), 2);
    assert.equal(A.applyCasterSpellFeatures(once, c).dmg.parts[0].flat, 4);
  });
  test('a spell without it gets nothing', () => {
    const c = CASTER('Wizard', 3, []);
    assert.equal(scaledFor(c, LIB('Scorching Ray', 'shared'), 2).dmg.parts[0].flat, 0);
  });
  test('the card says it is added; for the caster it shows the number', () => {
    assert.equal(A.spellDamageLabel(LIB('Spiritual Weapon', '2014').dmg), '1d8 Force + spellcasting modifier');
    assert.equal(A.spellDamageLabel(scaledFor(CASTER('Cleric', 3, []), LIB('Spiritual Weapon', '2014'), 2).dmg), '1d8+4 Force');
  });
  test('the spell editor keeps it on a copy', () => {
    const copy = A.spellFromLibrary(REC('Spiritual Weapon', '2024'));
    assert.equal(copy.dmg.addSpellMod, true);
  });
});

describe('the 2024 healing spells heal any creature', () => {
  // SRD 5.1, Spells, Cure Wounds and Healing Word: "This spell has no effect on
  // undead or constructs." SRD 5.2.1, Spells, Cure Wounds, Healing Word and
  // Prayer of Healing: no such clause.
  const undead = () => ALLY('z', { creatureType: 'undead', hp: { current: 5, max: 20 } });
  test('Cure Wounds (2024) heals an undead ally; the 2014 record does not', () => {
    const z = undead();
    assert.equal(A.healingExcluded(z, LIB('Cure Wounds', '2024')), null);
    assert.equal(A.healingExcluded(z, LIB('Healing Word', '2024')), null);
    assert.equal(A.healingExcluded(z, LIB('Prayer of Healing', '2024')), null);
    assert.equal(A.healingExcluded(z, LIB('Cure Wounds', '2014')), 'undead');
    assert.equal(A.healingExcluded(z, LIB('Prayer of Healing', '2014')), 'undead');
  });
  test('through the cast: the 2024 record heals the undead ally (2d8 + 4); the 2014 record leaves it', () => {
    const s = gmCast(world(CASTER('Cleric', 3, [LIB('Cure Wounds', '2024')]), [[undead(), 5]], T24), 'Cure Wounds:2024', ['z']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    const healed = s.entities.z.hp.current - 5;
    assert.ok(healed >= 2 + 4 && healed <= 16 + 4, `healed ${healed}`);
    const t = gmCast(world(CASTER('Cleric', 3, [LIB('Cure Wounds', '2014')]), [[undead(), 5]]), 'Cure Wounds:2014', ['z']);
    assert.equal(t.entities.z.hp.current, 5);
  });
  // SRD 5.2.1, Spells, Prayer of Healing: "regain 2d8 Hit Points" (no
  // modifier); SRD 5.1: "2d8 + your spellcasting ability modifier"
  test('Prayer of Healing: 2d8 in 2024, 2d8 + the modifier in 2014', () => {
    const c = CASTER('Cleric', 3, []);
    const amt = (ed) => A.healingSpellAmount(c, A.scaleSpell(LIB('Prayer of Healing', ed), { casterLevel: 3, slotLevel: 2 }), { roll: 9 });
    assert.equal(amt('2024').total, 9);
    assert.equal(amt('2014').total, 13);
  });
});

describe('a sample of the new records, cast', () => {
  // SRD 5.1 and 5.2.1, Spells, Blur: "any creature has disadvantage on attack
  // rolls against you", for the duration (concentration)
  test('Blur: attacks against the caster have disadvantage while it lasts', () => {
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('Blur', 'shared')])), 'Blur:shared', ['pc']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    const m = s.rollModifiers.find(x => x.sourceName === 'Blur');
    assert.ok(m, 'no modifier');
    assert.equal(m.targetId, 'pc');
    assert.equal(m.applies.kind, 'attackedBy');
    assert.equal(m.effect.type, 'disadv');
    assert.equal(m.concentration, true);
  });
  test('and from the sheet\'s Cast button, which names no target', () => {
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('Blur', 'shared')])), 'Blur:shared', []);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.deepEqual(J(s.rollModifiers.filter(x => x.sourceName === 'Blur').map(x => [x.targetId, x.effect.type])), [['pc', 'disadv']]);
  });
  // SRD 5.2.1, Spells, Hold Person: "a Wisdom saving throw or have the
  // Paralyzed condition for the duration"
  test('Hold Person (2024): a Wisdom save against Paralyzed, for 1 minute', () => {
    const foe = ALLY('e', { type: 'Monster', creatureType: 'humanoid' });
    const s = gmCast(world(CASTER('Wizard', 3, [LIB('Hold Person', '2024')]), [[foe, 10]], T24), 'Hold Person:2024', ['e']);
    assert.equal(s.lastCastResult.ok, true, s.lastCastResult.explanation);
    assert.equal(s.activeAttack.effect.condition, 'Paralyzed');
    assert.equal(s.activeAttack.effect.save.ability, 'WIS');
    assert.equal(s.activeAttack.effect.turns, 10);
  });
  // SRD 5.2.1, Spells, Moonbeam: "When the Cylinder appears, each creature in
  // it makes a Constitution saving throw ... A creature also makes this save
  // when ... it enters the spell's area or ends its turn there." SRD 5.1:
  // "enters the spell's area for the first time on a turn or starts its turn
  // there".
  test('Moonbeam (2024) leaves a zone that hurts on entry and at the end of a turn; the 2014 one at the start', () => {
    const c = CASTER('Druid', 3, []);
    const zone = (ed) => A.castLingerZones({ spell: A.scaleSpell(LIB('Moonbeam', ed), { casterLevel: 3, slotLevel: 2 }), caster: c, center: { x: 0, y: 0 }, mapId: 'm' })[0].damage;
    const z24 = zone('2024'), z14 = zone('2014');
    assert.deepEqual([z24.onEntry, z24.perTurn, z24.endTurn], [true, false, true]);
    assert.deepEqual([z14.onEntry, z14.perTurn, z14.endTurn], [true, true, false]);
    assert.equal(z24.count, 2); assert.equal(z24.sides, 10); assert.equal(z24.type, 'Radiant');
  });
  // SRD 5.1, Spells, Warding Bond: "a pair of platinum rings worth at least
  // 50 gp each"; SRD 5.2.1: "worth 50+ GP each"
  test('Warding Bond needs the pair of rings', () => {
    const ring = (qty) => ({ id: 'r', name: 'Platinum ring', qty, value: 50, materialKey: 'platinum-ring' });
    const sp = LIB('Warding Bond', '2014');
    assert.equal(A.materialCheck(CASTER('Cleric', 3, [], { items: [ring(1)] }), sp).ok, false);
    assert.equal(A.materialCheck(CASTER('Cleric', 3, [], { items: [ring(2)] }), sp).ok, true);
  });
});
