'use strict';
// ============================================================================
// AUTOMATIC CRITICALS AGAINST A HELPLESS TARGET (v9.78)
// ----------------------------------------------------------------------------
// 5e: "Any attack that hits an incapacitated creature is a critical hit if the
// attacker is within 5 feet of it." Paralyzed and Unconscious carried the
// `crit: { withinFt: 5 }` clause; **Petrified did not**, so a petrified target
// took ordinary damage from a blow that should have been doubled.
//
// NOTE: Stunned is Incapacitated but does NOT grant an automatic critical - the
// 2014 rules give advantage only. A test pins that, because "all incapacitating
// conditions auto-crit" is the obvious wrong generalisation.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const PX = A.PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const SWORD = { id: 'w1', name: 'Sword', kind: 'melee', reach: 5, category: 'martial',
  equipped: true, damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'w2', name: 'Bow', kind: 'ranged', category: 'simple', equipped: true,
  range: { normal: 80, long: 320 }, damage: { count: 1, sides: 6, type: 'Piercing' } };
const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, ac: 13, speeds: { walk: 30 }, skillProfs: {}, saveProfs: {},
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD, BOW], spellbook: [],
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (conds, distFt) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', conditions: conds, weapons: [] }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(distFt), y: 0 } },
  claims: {}, chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
});
// sample a HIT that was not a natural 20, so the auto-crit is the only cause
const hitWithoutNat20 = (conds, distFt, weaponId = 'w1') => {
  const s = world(conds, distFt);
  for (let i = 0; i < 500; i++) {
    const r = A.prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId, isDM: true });
    if (r.ok && r.plan.attack.success && r.plan.attack.rawNat !== 20) return r.plan;
  }
  return null;
};

// ============================================================================
describe('A hit on a helpless creature within 5 ft is a critical', () => {
  for (const cond of ['Paralyzed', 'Unconscious', 'Petrified']) {
    test(`${cond} auto-crits in melee`, () => {
      const plan = hitWithoutNat20([cond], 5);
      assert.ok(plan, `no non-nat20 hit sampled against a ${cond} target`);
      assert.equal(plan.criticalHit, true, `a hit on a ${cond} creature was not a critical`);
    });
    test(`${cond} says why`, () => {
      const plan = hitWithoutNat20([cond], 5);
      assert.match(plan.attack.conditionCrit, new RegExp(cond),
        'the critical is unexplained in the log');
      assert.match(plan.attack.conditionCrit, /within 5 ft/);
    });
    test(`${cond} sets the flag the damage roller reads`, () => {
      // `withCrit` doubles the dice from `nat20`, so the rule must set it
      const plan = hitWithoutNat20([cond], 5);
      assert.equal(plan.attack.nat20, true,
        'the crit is reported but the dice will not be doubled');
    });
  }
  test('the condition rule is declared for all three', () => {
    for (const c of ['Paralyzed', 'Unconscious', 'Petrified']) {
      const p = A.conditionProfile({ conditions: [c] });
      assert.ok(p.crit, `${c} declares no auto-crit rule`);
      assert.equal(p.crit.withinFt, 5);
      assert.equal(p.crit.condition, c);
    }
  });
});

// ============================================================================
describe('The 5 ft limit is real', () => {
  test('a RANGED attack from 30 ft does NOT auto-crit', () => {
    const plan = hitWithoutNat20(['Paralyzed'], 30, 'w2');
    assert.ok(plan, 'no hit sampled at range');
    assert.equal(plan.criticalHit, false,
      'the rule is about reach, and 30 ft is not within 5');
  });
  test('but a ranged attack from WITHIN 5 ft does', () => {
    // the rule says "within 5 feet", not "with a melee weapon"
    const plan = hitWithoutNat20(['Paralyzed'], 5, 'w2');
    if (plan) assert.equal(plan.criticalHit, true, 'a point-blank shot did not crit');
  });
  test('a healthy target never auto-crits', () => {
    const plan = hitWithoutNat20([], 5);
    assert.equal(plan.criticalHit, false);
  });
});

// ============================================================================
describe('Only the right conditions qualify', () => {
  test('PRONE does not auto-crit', () => {
    // prone grants advantage in melee and is NOT incapacitating
    const plan = hitWithoutNat20(['Prone'], 5);
    assert.equal(plan.criticalHit, false,
      'prone was treated as helpless - that doubles a great deal of damage');
  });
  test('but prone DOES still grant advantage', () => {
    const s = world(['Prone'], 5);
    const r = A.prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    assert.equal(r.plan.attack.advMode, 'advantage', 'prone lost its advantage');
  });
  test('STUNNED does not auto-crit', () => {
    // stunned is incapacitated, but the 2014 rules grant advantage only
    const plan = hitWithoutNat20(['Stunned'], 5);
    assert.equal(plan.criticalHit, false,
      '"every incapacitating condition auto-crits" is the wrong generalisation');
  });
  test('though it grants advantage too', () => {
    const s = world(['Stunned'], 5);
    const r = A.prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    assert.equal(r.plan.attack.advMode, 'advantage');
  });
  test('RESTRAINED does not auto-crit', () => {
    const plan = hitWithoutNat20(['Restrained'], 5);
    assert.equal(plan.criticalHit, false);
  });
});

// ============================================================================
describe('The critical actually doubles the damage', () => {
  test('`withCrit` doubles the dice when the flag is set', () => {
    const comps = [{ dice: [{ sides: 8, result: 5 }], modifier: 3 }];
    const out = A.withCrit(comps, 'normal', 20, 20);
    assert.equal(out.crit, true);
    assert.equal(out.components[0].dice.length, 2, 'the dice were not doubled');
  });
  test('and leaves the flat modifier alone', () => {
    const comps = [{ dice: [{ sides: 8, result: 5 }], modifier: 3 }];
    const out = A.withCrit(comps, 'normal', 20, 20);
    assert.equal(out.components[0].modifier, 3, 'a crit doubled the flat bonus too');
  });
  test('an ordinary hit rolls its normal dice', () => {
    const comps = [{ dice: [{ sides: 8, result: 5 }], modifier: 3 }];
    const out = A.withCrit(comps, 'normal', 11, 11);
    assert.equal(out.crit, false);
    assert.equal(out.components[0].dice.length, 1);
  });
  test('the cinematic receives the crit from the plan', () => {
    const s = world(['Paralyzed'], 5);
    let plan = null;
    for (let i = 0; i < 500 && !plan; i++) {
      const r = A.prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
      if (r.ok && r.plan.attack.success && r.plan.attack.rawNat !== 20) plan = r.plan;
    }
    const cine = A.buildWeaponAttackCinematic(s, plan);
    assert.equal(cine.crit, true, 'the cinematic will not double the damage');
  });
});
