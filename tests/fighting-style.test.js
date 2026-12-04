'use strict';
// ============================================================================
// FIGHTING STYLES DO WHAT THEY SAY (v26.18)
// ----------------------------------------------------------------------------
// A Fighter (level 1), Paladin (2) or Ranger (2) chose a Fighting Style at
// level-up; it was stored in `featureChoices` and read by nothing, so every
// style did nothing. The automatable ones now apply where the number is made:
// the attack bonus, the damage expression, the dice roller and the AC.
// Protection is a reaction the table calls. (CONTRACT 11jm)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const W = {
  longbow: { id: 'bow', name: 'Longbow', category: 'martial', kind: 'ranged', range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } },
  dagger: { id: 'dag', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5, properties: { finesse: true, light: true, thrown: true },
    thrownRange: { normal: 20, long: 60 }, damage: { count: 1, sides: 4, type: 'Piercing' } },
  longsword: { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, properties: { versatile: '1d10' }, damage: { count: 1, sides: 8, type: 'Slashing' } },
  greatsword: { id: 'gs', name: 'Greatsword', category: 'martial', kind: 'melee', reach: 5, properties: { twoHanded: true, heavy: true }, damage: { count: 2, sides: 6, type: 'Slashing' } },
};
const fighter = (style, o = {}) => ({ id: 'f', name: 'Fen', type: 'PC', class: 'Fighter', level: 1, conditions: [],
  hp: { current: 12, max: 12 }, stats: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
  weaponProfs: { simple: true, martial: true }, weapons: Object.values(W), economy: A.baseEconomy(),
  featureChoices: style ? { fightingStyle: style } : {}, ...o });
const atk = (e, w, opts = {}) => A.weaponAttackBonus(e, W[w], opts).bonus;
const dmg = (e, w, opts = {}) => A.weaponDamage(e, W[w], opts);

describe('Archery', () => {
  test('+2 to attack rolls with a ranged weapon', () => {
    assert.equal(atk(fighter('Archery'), 'longbow') - atk(fighter(null), 'longbow'), 2);
  });
  test('not with a thrown melee weapon', () => {
    assert.equal(atk(fighter('Archery'), 'dagger', { thrown: true }), atk(fighter(null), 'dagger', { thrown: true }));
  });
  test('not with a melee weapon', () => {
    assert.equal(atk(fighter('Archery'), 'longsword'), atk(fighter(null), 'longsword'));
  });
});

describe('Defense', () => {
  const chain = { name: 'Chain Mail', baseAc: 16, dexCap: 0, category: 'heavy' };
  test('+1 AC while wearing armour, named in the breakdown', () => {
    const r = A.resolveArmorClass(fighter('Defense', { armor: chain }));
    assert.equal(r.ac, 17);
    assert.ok(plain(r.parts).some(p => /Defense/.test(p.label) && p.value === 1));
  });
  test('nothing without armour', () => {
    assert.equal(A.resolveArmorClass(fighter('Defense')).ac, A.resolveArmorClass(fighter(null)).ac);
  });
});

describe('Dueling', () => {
  test('+2 damage with a one-handed melee weapon', () => {
    assert.equal(dmg(fighter('Dueling'), 'longsword').modifier - dmg(fighter(null), 'longsword').modifier, 2);
  });
  test('not with a versatile weapon used two-handed', () => {
    assert.equal(dmg(fighter('Dueling'), 'longsword', { twoHanded: true }).modifier, dmg(fighter(null), 'longsword', { twoHanded: true }).modifier);
  });
  test('not with a two-handed weapon, nor a ranged one, nor the off-hand attack', () => {
    assert.equal(dmg(fighter('Dueling'), 'greatsword').modifier, dmg(fighter(null), 'greatsword').modifier);
    assert.equal(dmg(fighter('Dueling'), 'longbow').modifier, dmg(fighter(null), 'longbow').modifier);
    assert.equal(dmg(fighter('Dueling'), 'dagger', { offhand: true }).modifier, dmg(fighter(null), 'dagger', { offhand: true }).modifier);
  });
});

describe('Great Weapon Fighting', () => {
  test('a two-handed weapon, or a versatile one used two-handed, rerolls 1s and 2s', () => {
    assert.equal(dmg(fighter('Great Weapon Fighting'), 'greatsword').rerollAtOrBelow, 2);
    assert.equal(dmg(fighter('Great Weapon Fighting'), 'longsword', { twoHanded: true }).rerollAtOrBelow, 2);
    assert.equal(dmg(fighter('Great Weapon Fighting'), 'longsword').rerollAtOrBelow, undefined, 'a one-handed swing rerolled');
    assert.equal(dmg(fighter(null), 'greatsword').rerollAtOrBelow, undefined);
  });
  test('the reroll happens once, and the new roll stands', () => {
    // a greatsword hit; the dice come up 1 then 6 (reroll), and 2 then 1 (reroll stands even at 1)
    const seq = [0, 0.999, 0.2, 0];
    let i = 0;
    const rng = () => seq[i++ % seq.length];
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { f: fighter('Great Weapon Fighting'), t: { id: 't', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, stats: {}, ac: 5 } };
    st.tokens = { tf: { id: 'tf', entityId: 'f', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 50, y: 0 } };
    st.maps = { m: { id: 'm' } }; st.currentMapId = 'm';
    const out = A.reducer(st, { type: 'WEAPON_ATTACK', rng,
      request: { attackerId: 'f', targetId: 't', weaponId: 'gs', isDM: true, d20a: 15, d20b: 15 } });
    const dice = plain(out.activeAttack.components[0].dice).map(d => d.result);
    assert.deepEqual(dice, [6, 1]);
  });
});

describe('Two-Weapon Fighting', () => {
  test('the off-hand attack adds the ability modifier', () => {
    assert.equal(dmg(fighter('Two-Weapon Fighting'), 'dagger', { offhand: true }).modifier, 3);   // DEX 16 finesse
    assert.equal(dmg(fighter(null), 'dagger', { offhand: true }).modifier, 0);
  });
});

describe('Whose style', () => {
  test('a Paladin\'s style is read from its own choice id', () => {
    const pal = fighter(null, { class: 'Paladin', level: 2, featureChoices: { paladinFightingStyle: 'Dueling' } });
    assert.equal(dmg(pal, 'longsword').modifier, 5);   // STR +3, Dueling +2
  });
  test('a multiclass Fighter 1 / Ranger 2 has both classes\' styles', () => {
    const mc = fighter(null, { level: 3, classes: [{ class: 'Fighter', level: 1 }, { class: 'Ranger', level: 2 }],
      featureChoices: { fightingStyle: 'Dueling', rangerFightingStyle: 'Archery' } });
    assert.deepEqual([...A.fightingStylesOf(mc)].sort(), ['Archery', 'Dueling']);
  });
  test('a style the class does not reach yet does nothing', () => {
    // a 1st-level Paladin has no Fighting Style feature, whatever is stored
    const pal = fighter(null, { class: 'Paladin', level: 1, featureChoices: { paladinFightingStyle: 'Dueling' } });
    assert.equal(dmg(pal, 'longsword').modifier, 3);
  });
  test('through the attack flow: the Dueling +2 is on the cinematic\'s damage', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { f: fighter('Dueling'), t: { id: 't', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, stats: {}, ac: 5 } };
    st.tokens = { tf: { id: 'tf', entityId: 'f', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 50, y: 0 } };
    st.maps = { m: { id: 'm' } }; st.currentMapId = 'm';
    const out = A.reducer(st, { type: 'WEAPON_ATTACK', request: { attackerId: 'f', targetId: 't', weaponId: 'ls', isDM: true, d20a: 15, d20b: 15 } });
    assert.equal(out.activeAttack.components[0].modifier, 5);
  });
});
