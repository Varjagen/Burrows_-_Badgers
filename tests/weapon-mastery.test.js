'use strict';
// v26.146, R7: weapon mastery (CONTRACT 11ol).
//
// The rules, from SRD 5.2.1 (text as published; the section is named):
//   Equipment, Weapons, "Mastery Properties": "Each weapon has a mastery
//     property, which is usable only by a character who has a feature, such
//     as Weapon Mastery, that unlocks the property for the character."
//   Cleave: "If you hit a creature with a melee attack roll using this weapon,
//     you can make a melee attack roll with the weapon against a second
//     creature within 5 feet of the first that is also within your reach. On
//     a hit, the second creature takes the weapon's damage, but don't add your
//     ability modifier to that damage unless that modifier is negative. You
//     can make this extra attack only once per turn."
//   Graze: "If your attack roll with this weapon misses a creature, you can
//     deal damage to that creature equal to the ability modifier you used to
//     make the attack roll. This damage is the same type dealt by the weapon".
//   Nick: "When you make the extra attack of the Light property, you can make
//     it as part of the Attack action instead of as a Bonus Action. You can
//     make this extra attack only once per turn."
//   Push: "you can push the creature up to 10 feet straight away from
//     yourself if it is Large or smaller."
//   Sap: "that creature has Disadvantage on its next attack roll before the
//     start of your next turn."
//   Slow: "If you hit a creature with this weapon and deal damage to it, you
//     can reduce its Speed by 10 feet until the start of your next turn. If
//     the creature is hit more than once by weapons that have this property,
//     the Speed reduction doesn't exceed 10 feet."
//   Topple: "you can force the creature to make a Constitution saving throw
//     (DC 8 plus the ability modifier used to make the attack roll and your
//     Proficiency Bonus). On a failed save, the creature has the Prone
//     condition."
//   Vex: "If you hit a creature with this weapon and deal damage to the
//     creature, you have Advantage on your next attack roll against that
//     creature before the end of your next turn."
//   Weapon Tables: the Mastery column (Greataxe Cleave, Dagger Nick, ...).
//   Classes, "Level 1: Weapon Mastery": Barbarian "two kinds of Simple or
//     Martial Melee weapons", 3 at level 4, 4 at 10; Fighter "three kinds of
//     Simple or Martial weapons", 4 at 4, 5 at 10, 6 at 16; Paladin, Ranger
//     and Rogue "two kinds of weapons of your choice with which you have
//     proficiency". A Barbarian or Fighter can "change one of those weapon
//     choices" when it finishes a Long Rest; a Paladin, Ranger or Rogue "can
//     change the kinds of weapons you chose".
// SRD 5.1 has no mastery: at a 2014 table nothing here applies, and every
// test checks that too.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const under = (st, fn) => get('withTableRules')(st, fn);
const FT = 10;

const W = (id, name, o = {}) => ({ id, name, kind: 'melee', reach: 5, category: 'martial', damage: { count: 1, sides: 8, type: 'Slashing' }, ...o });
const WEAPONS = [
  W('ga', 'Greataxe', { properties: { twoHanded: true, heavy: true }, damage: { count: 1, sides: 12, type: 'Slashing' } }),
  W('ss', 'Shortsword', { properties: { finesse: true, light: true }, damage: { count: 1, sides: 6, type: 'Piercing' } }),
  W('dg', 'Dagger', { category: 'simple', properties: { finesse: true, light: true }, damage: { count: 1, sides: 4, type: 'Piercing' } }),
  W('mc', 'Mace', { category: 'simple', damage: { count: 1, sides: 6, type: 'Bludgeoning' } }),
  W('wh', 'Warhammer +1', { damage: { count: 1, sides: 8, type: 'Bludgeoning' } }),
  W('qs', 'Quarterstaff', { category: 'simple', damage: { count: 1, sides: 6, type: 'Bludgeoning' } }),
  W('cl', 'Club', { category: 'simple', properties: { light: true }, damage: { count: 1, sides: 4, type: 'Bludgeoning' } }),
  W('gl', 'Glaive', { damage: { count: 1, sides: 10, type: 'Slashing' } }),
  W('ra', 'Rapier', { properties: { finesse: true }, damage: { count: 1, sides: 8, type: 'Piercing' } }),
  W('lb', 'Longbow', { kind: 'ranged', ranged: true, range: 150, damage: { count: 1, sides: 8, type: 'Piercing' } }),
];
const pc = (o = {}) => ({ id: 'p', name: 'Bryn', type: 'PC', class: 'Fighter', level: 5, classes: [{ class: 'Fighter', level: 5 }],
  faction: 'party', conditions: [], hp: { current: 40, max: 40 }, tempHp: 0, deathSaves: { successes: 0, failures: 0 },
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 }, speed: 30, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], weaponProfs: { simple: true, martial: true }, weapons: WEAPONS, ...o });
const foe = (id, o = {}) => ({ id, name: id === 'o' ? 'Orc' : id === 'g' ? 'Goblin' : id, type: 'Monster', faction: 'orcs', conditions: [],
  hp: { current: 60, max: 60 }, stats: { str: 10, dex: 10, con: 10 }, ac: 5, economy: A.baseEconomy(), speed: 30, speeds: { walk: 30 },
  sizeCategory: 'Medium', weapons: [W('ow', 'Scimitar', { damage: { count: 1, sides: 6, type: 'Slashing' } })], ...o });
// Bryn at (0,0); the Orc 5 ft east; the Goblin 5 ft south of the Orc.
const world = (id, { p = {}, o = {}, combat = true, goblin = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = { p: pc(p), o: foe('o', o), ...(goblin ? { g: foe('g') } : {}) };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 5 * FT, y: 0, visible: true },
    ...(goblin ? { tg: { id: 'tg', entityId: 'g', mapId: 'm', x: 5 * FT, y: 5 * FT, visible: true } } : {}) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { peer1: { pc: 'p', familiars: [], playerName: 'Ann' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }, ...(goblin ? [{ entityId: 'g' }] : [])], turn: 0, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const master = (st, kinds) => A.reducer(st, { type: 'WEAPON_MASTERY_SET', entityId: 'p', kinds, isDM: true });
const attack = (st, weaponId, extra = {}) => A.reducer({ ...st, activeAttack: null, attackQueue: [] }, { type: 'WEAPON_ATTACK',
  request: { attackerId: 'p', targetId: 'o', weaponId, isDM: true, d20a: 15, d20b: 15, ...extra }, rng: () => 0.5 });
const offered = (st) => under(st, () => A.attackFeatureOptions(st, st.activeAttack, 'attacker')).map(o => o.key + (o.userId ? `:${o.userId}` : ''));
const use = (st, feature, extra = {}) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature, ...extra });
const lastLine = (st) => (st.chat || []).at(-1)?.text || '';
const slots = (st, e) => under(st, () => A.weaponMasterySlotsOf(e));
const usable = (st, w) => under(st, () => A.masteryUsableWith(st.entities.p, w));

describe('Every weapon has its mastery property', () => {
  test('the Weapon Tables’ Mastery column; the Net has none', () => {
    const P = A.WEAPON_PRESETS;
    const by = Object.fromEntries(P.map(p => [p.name, p.mastery || null]));
    assert.equal(by.Greataxe, 'Cleave');
    assert.equal(by.Dagger, 'Nick');
    assert.equal(by.Greatclub, 'Push');
    assert.equal(by.Quarterstaff, 'Topple');
    assert.equal(by.Mace, 'Sap');
    assert.equal(by.Club, 'Slow');
    assert.equal(by.Glaive, 'Graze');
    assert.equal(by.Rapier, 'Vex');
    assert.equal(by['Heavy Crossbow'], 'Push');
    assert.equal(by.Net, null);
    assert.equal(P.filter(p => p.mastery).length, P.length - 1);
    assert.ok(P.every(p => !p.mastery || A.WEAPON_MASTERY_PROPERTIES.includes(p.mastery)));
  });
  test('a weapon record is its kind by name ("Warhammer +1"), its base weapon, or its own homebrew mastery', () => {
    assert.equal(A.weaponKindOf({ name: 'Warhammer +1' }), 'Warhammer');
    assert.equal(A.weaponMasteryProperty({ name: 'Warhammer +1' }), 'Push');
    assert.equal(A.weaponKindOf({ name: 'Heavy Crossbow' }), 'Heavy Crossbow');
    assert.equal(A.weaponKindOf({ name: 'Grandfather’s blade', baseWeapon: 'Longsword' }), 'Longsword');
    assert.equal(A.weaponMasteryProperty({ name: 'Grandfather’s blade', baseWeapon: 'Longsword' }), 'Sap');
    assert.equal(A.weaponKindOf({ name: 'Moon Sickle of Ash', mastery: 'Topple' }), 'Sickle');
    assert.equal(A.weaponMasteryProperty({ name: 'Moon Sickle of Ash', mastery: 'Topple' }), 'Topple', 'its own beats its kind’s');
    assert.equal(A.weaponKindOf({ name: 'Thornlash', mastery: 'Slow' }), 'Thornlash', 'homebrew');
    assert.equal(A.weaponKindOf({ name: 'Thornlash' }), null);
  });
});

describe('Who has mastery, and how many', () => {
  test('none at a 2014 table, whatever the class or the choices', () => {
    const st = master(world('2024'), ['Greataxe']);
    const t14 = { ...st, table: { ...st.table, rulesVersion: rv('2014') } };
    assert.equal(slots(t14, t14.entities.p), 0);
    assert.equal(usable(t14, WEAPONS[0]), null);
    assert.equal(attack(t14, 'ga').activeAttack.mastery, undefined);
    assert.match(lastLine(master(world('2014'), ['Greataxe'])), /not part of this table/);
  });
  test('the class tables at a 2024 table', () => {
    const st = world('2024');
    const at = (cls, level, o = {}) => slots(st, { classes: [{ class: cls, level }], ...o });
    assert.deepEqual([1, 3, 4, 9, 10, 15, 16, 20].map(l => at('Fighter', l)), [3, 3, 4, 4, 5, 5, 6, 6]);
    assert.deepEqual([1, 4, 9, 10, 20].map(l => at('Barbarian', l)), [2, 3, 3, 4, 4]);
    assert.deepEqual(['Paladin', 'Ranger', 'Rogue'].map(c => at(c, 9)), [2, 2, 2]);
    assert.deepEqual(['Wizard', 'Cleric', 'Monk'].map(c => at(c, 9)), [0, 0, 0]);
    assert.equal(at('Wizard', 3, { weaponMasteryCount: 1 }), 1, 'the GM’s count beats the class');
    assert.equal(at('Fighter', 3, { weaponMasteryCount: 0 }), 0);
    assert.equal(at('Fighter', 3, { classes: [{ class: 'Rogue', level: 3 }, { class: 'Fighter', level: 4 }] }), 4, 'the best of the classes');
  });
  test('what each class may choose: a Barbarian melee only, a Rogue only what it is proficient with', () => {
    const st = world('2024');
    const opts = (e) => under(st, () => A.weaponMasteryOptions(e));
    const ok = (e, kind) => opts(e).find(o => o.kind === kind).allowed;
    const barb = pc({ classes: [{ class: 'Barbarian', level: 1 }] });
    assert.equal(ok(barb, 'Greataxe'), true);
    assert.equal(ok(barb, 'Longbow'), false);
    assert.equal(ok(pc(), 'Longbow'), true, 'a Fighter: any Simple or Martial weapon');
    const rogue = pc({ classes: [{ class: 'Rogue', level: 1 }], weaponProfs: { simple: true, martial: false, specific: ['Rapier', 'Shortsword'] } });
    assert.equal(ok(rogue, 'Rapier'), true);
    assert.equal(ok(rogue, 'Greataxe'), false);
    const brew = pc({ weapons: [...WEAPONS, W('tl', 'Thornlash', { mastery: 'Slow' })] });
    assert.equal(opts(brew).find(o => o.kind === 'Thornlash')?.mastery, 'Slow', 'a homebrew weapon with a mastery is a kind to choose');
  });
});

describe('Choosing, and changing after a long rest', () => {
  const asPlayer = (st, kinds) => A.reducer(st, { type: 'WEAPON_MASTERY_SET', entityId: 'p', kinds, isDM: false });
  test('a player fills empty choices, within the count and the class', () => {
    let st = asPlayer(world('2024'), ['Greataxe', 'Mace']);
    assert.deepEqual(J(st.entities.p.weaponMasteries), ['Greataxe', 'Mace']);
    st = asPlayer(st, ['Greataxe', 'Mace', 'Dagger', 'Quarterstaff']);
    assert.deepEqual(J(st.entities.p.weaponMasteries), ['Greataxe', 'Mace', 'Dagger', 'Quarterstaff'], 'a level 5 Fighter has 4');
    const over = asPlayer(st, ['Greataxe', 'Mace', 'Dagger', 'Quarterstaff', 'Club']);
    assert.equal(over.entities.p.weaponMasteries.length, 4);
    assert.match(lastLine(over), /can use the mastery of 4 kinds/);
    const barb = asPlayer(world('2024', { p: { classes: [{ class: 'Barbarian', level: 1 }] } }), ['Longbow']);
    assert.equal(barb.entities.p.weaponMasteries, undefined);
    assert.match(lastLine(barb), /does not cover Longbow/);
  });
  test('a choice made is changed only after a long rest: one for a Fighter, all for a Rogue', () => {
    let st = asPlayer(world('2024'), ['Greataxe', 'Mace']);
    const swapped = asPlayer(st, ['Greataxe', 'Club']);
    assert.deepEqual(J(swapped.entities.p.weaponMasteries), ['Greataxe', 'Mace'], 'refused');
    assert.match(lastLine(swapped), /after a long rest/);
    st = A.reducer(st, { type: 'LONG_REST', entityIds: ['p'], at: 1, force: true });
    assert.equal(st.entities.p.masterySwaps, 1);
    st = asPlayer(st, ['Greataxe', 'Club']);
    assert.deepEqual(J(st.entities.p.weaponMasteries), ['Greataxe', 'Club']);
    assert.equal(st.entities.p.masterySwaps, 0);
    assert.deepEqual(J(asPlayer(st, ['Dagger', 'Club']).entities.p.weaponMasteries), ['Greataxe', 'Club'], 'one change per rest');
    let rogue = asPlayer(world('2024', { p: { classes: [{ class: 'Rogue', level: 3 }] } }), ['Rapier', 'Dagger']);
    rogue = A.reducer(rogue, { type: 'LONG_REST', entityIds: ['p'], at: 1, force: true });
    assert.equal(rogue.entities.p.masterySwaps, 2);
    assert.deepEqual(J(asPlayer(rogue, ['Shortsword', 'Club']).entities.p.weaponMasteries), ['Shortsword', 'Club']);
  });
  test('a long rest at a 2014 table gives no changes', () => {
    const st = A.reducer(world('2014'), { type: 'LONG_REST', entityIds: ['p'], at: 1, force: true });
    assert.equal(st.entities.p.masterySwaps, undefined);
  });
  test('the GM sets any kinds within the count, and the count', () => {
    let st = master(world('2024'), ['Longbow', 'Club']);
    st = master(st, ['Greataxe']);
    assert.deepEqual(J(st.entities.p.weaponMasteries), ['Greataxe'], 'no long rest needed');
    st = A.reducer(st, { type: 'ENTITY_PATCH', id: 'p', patch: { weaponMasteryCount: 5 } });
    st = master(st, ['Greataxe', 'Mace', 'Dagger', 'Quarterstaff', 'Club']);
    assert.equal(st.entities.p.weaponMasteries.length, 5);
  });
  test('a player cannot write the choices, the changes or the count as plain fields', () => {
    for (const field of ['weaponMasteries', 'masterySwaps', 'weaponMasteryCount']) {
      const v = A.canPlayerWriteField(field, { owns: true, isDM: false, state: world('2024'), entity: pc() });
      assert.equal(v.ok, false, field);
    }
    const live = A.canPlayerWriteField('weaponMasteries', { owns: true, isDM: false, state: world('2024'), entity: pc() });
    assert.equal(live.action, 'weapon_mastery_set', 'the choices go through their own request');
  });
  test('only the first choices up to the count work, if the GM lowers the count', () => {
    let st = A.reducer(world('2024'), { type: 'ENTITY_PATCH', id: 'p', patch: { weaponMasteryCount: 3 } });
    st = master(st, ['Mace', 'Greataxe', 'Rapier']);
    assert.equal(usable(st, WEAPONS[0]), 'Cleave');
    st = A.reducer(st, { type: 'ENTITY_PATCH', id: 'p', patch: { weaponMasteryCount: 1 } });
    assert.equal(usable(st, WEAPONS[3]), 'Sap', 'the first choice');
    assert.equal(usable(st, WEAPONS[0]), null, 'past the count');
  });
});

describe('The properties on the attack (2024)', () => {
  const armed = (kinds, opts) => master(world('2024', opts), kinds);
  test('the attack carries the property only for a chosen kind', () => {
    const st = armed(['Warhammer']);
    const rec = attack(st, 'wh').activeAttack.mastery;
    assert.equal(rec.property, 'Push');
    assert.equal(rec.kind, 'Warhammer');
    assert.equal(rec.dc, 14, '8 + STR 3 + PB 3');
    assert.equal(attack(st, 'mc').activeAttack.mastery, undefined, 'the Mace is not chosen');
  });
  test('Push: a hit pushes a Large or smaller creature 10 ft straight away, once', () => {
    let st = attack(armed(['Warhammer']), 'wh');
    assert.ok(offered(st).includes('masteryPush'));
    st = use(st, 'masteryPush');
    assert.equal(st.tokens.to.x, 15 * FT);
    assert.match(lastLine(st), /Orc is pushed 10 ft/);
    assert.equal(offered(st).includes('masteryPush'), false, 'once');
    const huge = attack(armed(['Warhammer'], { o: { sizeCategory: 'Huge' } }), 'wh');
    assert.equal(offered(huge).includes('masteryPush'), false);
    const miss = attack(armed(['Warhammer']), 'wh', { d20a: 1, d20b: 1 });
    assert.equal(offered(miss).includes('masteryPush'), false);
  });
  test('Topple: a CON save against 8 + modifier + PB, or Prone', () => {
    let st = attack(armed(['Quarterstaff']), 'qs');
    assert.ok(offered(st).includes('masteryTopple'));
    st = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'masteryTopple', rng: () => 0.2 });
    assert.ok(st.entities.o.conditions.includes('Prone'), lastLine(st));
    assert.match(lastLine(st), /CON save \d+ against DC 14 - Orc is Prone/);
    let up = attack(armed(['Quarterstaff']), 'qs');
    up = A.reducer(up, { type: 'ATTACK_FEATURE', attackId: up.activeAttack.id, feature: 'masteryTopple', rng: () => 0.99 });
    assert.equal(up.entities.o.conditions.includes('Prone'), false);
    assert.match(lastLine(up), /stays standing/);
  });
  test('Sap: on a hit, the creature’s next attack roll has disadvantage until the start of the attacker’s next turn', () => {
    const st = attack(armed(['Mace']), 'mc');
    let out = A.reducer(st, { type: 'WEAPON_MASTERY_APPLY', mastery: st.activeAttack.mastery, attackerId: 'p', targetId: 'o', landed: true, dealt: 4 });
    assert.match(lastLine(out), /Orc has disadvantage on its next attack roll/);
    const orcAttack = (s) => under(s, () => A.prepareWeaponAttack(s, { attackerId: 'o', targetId: 'p', weaponId: 'ow', isDM: true, d20a: 10, d20b: 10 }));
    assert.equal(orcAttack(out).plan.advMode, 'disadvantage');
    assert.equal(orcAttack(st).plan.advMode, 'normal');
    out = A.reducer(out, { type: 'INIT_ADVANCE' });
    out = A.reducer(out, { type: 'INIT_ADVANCE' });
    out = A.reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(orcAttack(out).plan.advMode, 'normal', 'gone at the start of Bryn’s next turn');
    const miss = A.reducer(st, { type: 'WEAPON_MASTERY_APPLY', mastery: st.activeAttack.mastery, attackerId: 'p', targetId: 'o', landed: false, dealt: 0 });
    assert.equal((miss.rollModifiers || []).length, (st.rollModifiers || []).length);
  });
  test('Vex: a hit that deals damage gives advantage on the next attack against it, until the end of the attacker’s next turn', () => {
    const st = attack(armed(['Rapier']), 'ra');
    const vex = (s, dealt) => A.reducer(s, { type: 'WEAPON_MASTERY_APPLY', mastery: s.activeAttack.mastery, attackerId: 'p', targetId: 'o', landed: true, dealt });
    const next = (s) => under(s, () => A.prepareWeaponAttack({ ...s, entities: { ...s.entities, p: { ...s.entities.p, economy: A.baseEconomy() } } },
      { attackerId: 'p', targetId: 'o', weaponId: 'ra', isDM: true, d20a: 10, d20b: 10 })).plan.advMode;
    assert.equal(next(vex(st, 0)), 'normal', 'no damage, no Vex');
    let out = vex(st, 5);
    assert.equal(next(out), 'advantage');
    for (let i = 0; i < 3; i++) out = A.reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(next(out), 'advantage', 'still there on Bryn’s next turn');
    out = A.reducer(out, { type: 'INIT_ADVANCE' });
    assert.equal(next(out), 'normal', 'gone at the end of it');
  });
  test('Slow: -10 ft until the start of the attacker’s next turn, never more than 10 ft', () => {
    let st = attack(armed(['Club']), 'cl');
    assert.ok(offered(st).includes('masterySlow'));
    st = use(st, 'masterySlow');
    const speed = (s) => under(s, () => A.moveBudget(s.entities.o, { mode: 'walk' })).budgetFt;
    assert.equal(speed(st), 20);
    // a second slowing hit from another creature does not add
    const two = { ...st, entities: { ...st.entities, o: { ...st.entities.o, tempEffects: [...st.entities.o.tempEffects,
      { ...st.entities.o.tempEffects[0], id: 'x', sourceId: 'g' }] } } };
    assert.equal(speed(two), 20);
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.equal(speed(st), 30, 'gone at the start of Bryn’s next turn');
  });
  test('Graze: a miss deals the ability modifier as the weapon’s damage', () => {
    let st = attack(armed(['Glaive']), 'gl', { d20a: 1, d20b: 1 });
    assert.equal(st.activeAttack.hit, false);
    assert.ok(offered(st).includes('masteryGraze'));
    st = use(st, 'masteryGraze');
    assert.equal(st.entities.o.hp.current, 57, 'STR 16: 3');
    assert.match(lastLine(st), /grazes Orc for 3 slashing damage/);
    const hit = attack(armed(['Glaive']), 'gl');
    assert.equal(offered(hit).includes('masteryGraze'), false);
    const weak = attack(armed(['Glaive'], { p: { stats: { str: 10, dex: 10 } } }), 'gl', { d20a: 1, d20b: 1 });
    assert.equal(offered(weak).includes('masteryGraze'), false, 'a modifier of 0 adds nothing');
  });
  test('Cleave: a second attack on a creature next to the first and in reach, without the ability modifier, once a turn', () => {
    let st = attack(armed(['Greataxe']), 'ga');
    assert.deepEqual(J(offered(st).filter(k => k.startsWith('masteryCleave'))), ['masteryCleave:g']);
    st = use(st, 'masteryCleave', { userId: 'g' });
    const second = st.attackQueue[0];
    assert.equal(second.targetId, 'g');
    assert.equal(second.components[0].modifier, 0, 'no STR on the second');
    assert.equal(st.activeAttack.components[0].modifier, 3, 'the first keeps it');
    assert.equal(st.entities.p.economy.cleaveUsed, true);
    assert.equal(st.entities.p.economy.attacksMade, 1, 'the Cleave is not one of the Attack action’s attacks');
    const again = attack(st, 'ga', { extraAttack: true });
    assert.equal(offered(again).some(k => k.startsWith('masteryCleave')), false, 'once per turn');
    const far = attack(master(world('2024'), ['Greataxe']), 'ga');
    const moved = { ...far, tokens: { ...far.tokens, tg: { ...far.tokens.tg, x: 5 * FT, y: 20 * FT } } };
    assert.equal(offered(moved).some(k => k.startsWith('masteryCleave')), false, 'the Goblin is too far');
    const behind = { ...far, tokens: { ...far.tokens, tg: { ...far.tokens.tg, x: -10 * FT, y: 0 } } };
    assert.equal(offered(behind).some(k => k.startsWith('masteryCleave')), false, 'in reach of Bryn (the app measures edge to edge), but 10 ft from the Orc');
  });
  test('Nick: the Light extra attack is part of the Attack action, once a turn', () => {
    let st = armed(['Dagger']);
    st = attack(st, 'ss');
    st = attack(st, 'dg', { bonusAttack: 'offhand', mainWeaponId: 'ss' });
    assert.ok(st.activeAttack, st.lastAttackResult?.explanation);
    assert.equal(st.entities.p.economy.bonus, false, 'the bonus action is kept');
    assert.equal(st.entities.p.economy.nickUsed, true);
    const plain = attack(attack(master(world('2024'), ['Mace']), 'ss'), 'dg', { bonusAttack: 'offhand', mainWeaponId: 'ss' });
    assert.equal(plain.entities.p.economy.bonus, true, 'without Nick it is the bonus action');
  });
  test('the attack screen offers nothing at a 2014 table', () => {
    const st14 = master(world('2014'), ['Warhammer']);
    const forced = { ...st14, entities: { ...st14.entities, p: { ...st14.entities.p, weaponMasteries: ['Warhammer'] } } };
    const st = attack(forced, 'wh');
    assert.equal(offered(st).some(k => k.startsWith('mastery')), false);
    const nick = attack(attack({ ...forced, entities: { ...forced.entities, p: { ...forced.entities.p, weaponMasteries: ['Dagger'] } } }, 'ss'),
      'dg', { bonusAttack: 'offhand', mainWeaponId: 'ss' });
    assert.equal(nick.entities.p.economy.bonus, true);
  });
});

describe('The door on the sheet', () => {
  const render = (st, isDM) => {
    const e = st.entities.p;
    return get('withTableRules')(st, () => H.renderToString(get('WeaponMasteryPanel'),
      { entity: e, isDM, canEdit: true, onSet: () => {}, onCount: isDM ? () => {} : null }));
  };
  test('it shows the choices, the count and the changes left', () => {
    const st = master(world('2024'), ['Greataxe', 'Mace']);
    const html = render(st, false);
    assert.match(html, /Weapon Mastery/);
    assert.match(html, /2 of 4 chosen/);
    assert.match(html, /change them after a long rest/);
    assert.match(html, /Greataxe/);
    assert.match(render(st, true), /wm-count-p/, 'the GM sets the count');
  });
});
