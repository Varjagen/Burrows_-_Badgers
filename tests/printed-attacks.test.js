'use strict';
// ============================================================================
// A WEAPON FROM THE SHEET ATTACKS AS WRITTEN (v26.42)
// ----------------------------------------------------------------------------
// The sheet's weapon editor, its Armoury and every built-in creature describe
// a weapon by its printed attacks (`attacks: [{ toHit, range, damage: [...] }]`).
// The authoritative attack path read only `damage`, `kind`, `range` and
// `category`, which none of them carry, so through the action drawer an
// Armoury longsword (+5, 1d8 + 3 slashing) hit at +3 for 1d4 + 3 bludgeoning,
// a bow could not shoot past 5 ft, and a spider's poison was never dealt. An
// Armoury weapon also lost its properties: no Sneak Attack with a rapier, no
// off-hand attack with two short swords. (CONTRACT 11kk)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');
const G = require('../game-data.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const preset = (name) => get('allWeaponPresets')().find(p => p.name === name);
const PC = (cls, level, o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, dex: 16, con: 14 }, economy: A.baseEconomy(), items: [], spellbook: [],
  sizeCategory: 'Medium', faction: 'party', ...o }, { level });
const armoury = (name, who) => get('weaponFromPreset')(preset(name), who);
const foe = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 40, max: 40 }, ac: 5,
  stats: { str: 10, dex: 10 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const world = (attacker, { distFt = 5, target = foe(), combat = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { [attacker.id]: attacker, o: target };
  st.tokens = { ta: { id: 'ta', entityId: attacker.id, mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: distFt * 10, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: attacker.id }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const prep = (st, attackerId, weaponId, o = {}) => A.prepareWeaponAttack(st, { attackerId, targetId: 'o', weaponId, isDM: true, rng: () => 0.5, ...o });
const dmgOf = (r) => { const d = plain(r.plan.damage); return `${d.count}d${d.sides}+${d.modifier} ${d.type}`; };

describe('The printed numbers are the numbers rolled', () => {
  test('an Armoury longsword: +5 to hit, 1d8 + 3 slashing', () => {
    const f = PC('Fighter', 1);
    const sword = armoury('Longsword', f);
    const r = prep(world({ ...f, weapons: [sword] }), 'p', sword.id);
    assert.equal(r.ok, true, r.explanation);
    assert.equal(r.plan.bonus, 5);
    assert.equal(dmgOf(r), '1d8+3 Slashing');
  });
  test('the attack picker shows the same', () => {
    const f = PC('Fighter', 1);
    const sword = armoury('Longsword', f);
    const o = A.attackOptionsFor(world({ ...f, weapons: [sword] }), { attackerId: 'p' }).find(x => x.id === sword.id);
    assert.equal(o.attackBonus, 5);
    assert.equal(o.damage, '1d8 + 3 (1d10 two-handed)');
    assert.equal(o.damageType, 'Slashing');
  });
  test('a built-in creature\'s bite: a Mink at +5 for 2d8 + 3 piercing', () => {
    const m = JSON.parse(JSON.stringify(G.BUILTIN_TOKEN_PRESETS.find(p => p.id === 'bnb:mink').entity));
    const r = prep(world({ ...m, id: 'm', conditions: [], economy: A.baseEconomy() }), 'm', m.weapons[0].id);
    assert.equal(r.plan.bonus, 5);
    assert.equal(dmgOf(r), '2d8+3 Piercing');
  });
  test('a second damage part is dealt as its own component', () => {
    const s = JSON.parse(JSON.stringify(G.BUILTIN_TOKEN_PRESETS.find(p => p.id === 'bnb:house_spider').entity));
    const st = world({ ...s, id: 's', conditions: [], economy: A.baseEconomy() });
    const r = prep(st, 's', s.weapons[0].id, { d20a: 15 });
    assert.equal(r.plan.attack.success, true, 'fixture: missed');
    const cine = get('buildWeaponAttackCinematic')(st, r.plan, () => 0.5);
    assert.deepEqual([...cine.components].map(c => `${c.count}d${c.sides} ${c.type}`), ['1d4 Piercing', '1d4 Poison']);
    assert.ok(cine.components.every(c => (c.dice || []).length === 1), 'a part was not rolled');
  });
  test('a weapon that declares `damage` is unchanged: ability and proficiency, live', () => {
    const f = PC('Fighter', 1, { weaponProfs: { simple: true, martial: true } });
    const W = { id: 'w', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' },
      attacks: [{ id: 'a', name: 'Slash', toHit: 99, range: 5, damage: [{ count: 9, sides: 9, modifier: 9, type: 'Fire' }] }] };
    const r = prep(world({ ...f, weapons: [W] }), 'p', 'w');
    assert.equal(r.plan.bonus, 5);
    assert.equal(dmgOf(r), '1d8+3 Slashing');
  });
});

describe('Range and reach from the printed attack', () => {
  const bowman = () => { const f = PC('Fighter', 1); return { ...f, weapons: [armoury('Shortbow', f)] }; };
  test('a bow shoots at range, and is refused beyond it', () => {
    const b = bowman();
    assert.equal(prep(world(b, { distFt: 60 }), 'p', b.weapons[0].id).ok, true);
    const far = prep(world(b, { distFt: 120 }), 'p', b.weapons[0].id);
    assert.equal(far.ok, false);
    assert.match(far.explanation, /beyond long range/);
    assert.equal(A.attackOptionsFor(world(b), { attackerId: 'p' })[0].rangeFt.normal, 80);
  });
  test('a hand-made weapon with a long printed range is a ranged weapon; up to 15 ft is reach', () => {
    const f = PC('Fighter', 1);
    const sling = { id: 'sl', name: 'Stone', equipped: true, attacks: [{ id: 'a', name: 'Sling', toHit: 4, range: 30, damage: [{ count: 1, sides: 4, modifier: 2, type: 'Bludgeoning' }] }] };
    const lash = { id: 'tl', name: 'Tail', equipped: true, attacks: [{ id: 'b', name: 'Tail Lash', toHit: 3, range: 10, damage: [{ count: 1, sides: 6, modifier: 0, type: 'Bludgeoning' }] }] };
    const st = world({ ...f, weapons: [sling, lash] });
    assert.equal(prep(st, 'p', 'sl', { distFt: 25 }).ok, true, 'the sling was a melee weapon');
    assert.equal(prep(st, 'p', 'tl', { distFt: 10 }).ok, true);
    assert.equal(prep(st, 'p', 'tl', { distFt: 15 }).ok, false, 'a 10 ft lash reached 15 ft');
    const kinds = Object.fromEntries(A.attackOptionsFor(world({ ...f, weapons: [sling, lash,
      { ...lash, id: 'tt', attacks: [{ ...lash.attacks[0], id: 'c', range: 15 }] }] }), { attackerId: 'p' }).map(o => [o.id, o.kind]));
    assert.deepEqual([kinds.sl, kinds.tl, kinds.tt], ['ranged', 'melee', 'melee']);
  });
  test('a glaive reaches 10 ft, not 15', () => {
    const f = PC('Fighter', 1);
    const g = armoury('Glaive', f);
    assert.equal(prep(world({ ...f, weapons: [g] }), 'p', g.id, { distFt: 10 }).ok, true);
    assert.equal(prep(world({ ...f, weapons: [g] }), 'p', g.id, { distFt: 15 }).ok, false);
  });
  test('a dagger throws with its thrown attack', () => {
    const f = PC('Rogue', 1);
    const d = armoury('Dagger', f);
    assert.equal(prep(world({ ...f, weapons: [d] }, { distFt: 15 }), 'p', d.id).ok, false, 'stabbed at 15 ft');
    const r = prep(world({ ...f, weapons: [d] }, { distFt: 15 }), 'p', d.id, { thrown: true });
    assert.equal(r.ok, true, r.explanation);
    assert.match(r.plan.attackName, /thrown/);
  });
});

describe('Live features still apply on top', () => {
  test('Archery: +2 to a printed ranged attack', () => {
    const f = PC('Fighter', 1, { featureChoices: { fightingStyle: 'Archery' } });
    assert.ok(get('fightingStylesOf')(f).has('Archery'), 'fixture: no Archery');
    const bow = armoury('Shortbow', f);
    assert.equal(prep(world({ ...f, weapons: [bow] }, { distFt: 30 }), 'p', bow.id).plan.bonus, 5 + 2);
  });
  test('Rage adds its damage to a printed melee attack', () => {
    const b = PC('Barbarian', 1);
    const axe = armoury('Greataxe', b);
    const raging = { ...b, weapons: [axe], conditions: ['Raging'] };
    assert.equal(prep(world(raging), 'p', axe.id).plan.damage.modifier, 3 + 2);
    assert.equal(prep(world({ ...raging, conditions: [] }), 'p', axe.id).plan.damage.modifier, 3);
  });
});

describe('An Armoury weapon keeps what it is', () => {
  test('a rapier is finesse: Sneak Attack applies', () => {
    const r = PC('Rogue', 1);
    const rapier = armoury('Rapier', r);
    assert.equal(rapier.finesse, true);
    const plan = prep(world({ ...r, weapons: [rapier] }), 'p', rapier.id, { advMode: 'advantage' }).plan;
    assert.equal(plan.sneakAttack?.eligible, true);
  });
  test('two short swords offer the off-hand attack', () => {
    const f = PC('Fighter', 1);
    const opts = A.selectActionDrawer(world({ ...f, weapons: [armoury('Shortsword', f), { ...armoury('Shortsword', f), id: 'w2' }] }, { combat: true }), { entityId: 'p' })
      .sections.flatMap(s => s.options);
    assert.ok(opts.some(o => o.id === 'bonusAttack:offhand'), 'no off-hand attack');
  });
  test('rules from the preset: category, kind, properties', () => {
    const f = PC('Fighter', 1);
    const xbow = armoury('Light Crossbow', f);
    assert.deepEqual([xbow.kind, xbow.category, xbow.loading, xbow.twoHanded], ['ranged', 'simple', true, true]);
    const ls = armoury('Longsword', f);
    assert.deepEqual(plain(ls.versatile), { count: 1, sides: 10, type: 'Slashing' });
    assert.equal(ls.kind, 'melee');
  });
});

describe('An older save', () => {
  test('an Armoury weapon with only its attacks regains its rules on load', () => {
    const f = PC('Rogue', 1);
    const { props, kind, finesse, light, thrown, category, ...old } = armoury('Dagger', f);
    assert.equal(old.finesse, undefined, 'fixture');
    const st = A.migrateState({ ...A.makeDefaultState(), entities: { p: { ...f, weapons: [old] } } });
    const w = st.entities.p.weapons[0];
    assert.deepEqual([w.finesse, w.light, w.thrown, w.category], [true, true, true, 'simple']);
    assert.deepEqual(plain(w.attacks), plain(old.attacks), 'the printed attacks changed');
  });
  test('a hand-made weapon, or one that declares damage, is left alone', () => {
    const mig = get('migrateArmouryWeapons');
    const custom = { id: 'c', name: 'Grandad\'s Pan', attacks: [{ id: 'a', toHit: 2, range: 5, damage: [] }] };
    const declared = { id: 'd', name: 'Dagger', damage: { count: 1, sides: 4, type: 'Piercing' }, attacks: [{ id: 'a', toHit: 4, range: 5, damage: [] }] };
    const e = { weapons: [custom, declared] };
    assert.equal(mig(e), e);
  });
});
