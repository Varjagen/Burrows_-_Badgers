'use strict';
// ============================================================================
// WEAPONS THAT DO MORE THAN DAMAGE (v9.98)
// ----------------------------------------------------------------------------
// Four of the five situations asked for were already in the model and the
// editor, which is worth recording so they are not "fixed" again:
//
//   - an effect on a hit            `attack.effect` + optional save
//   - damage AND an effect on a failed save   `mode: 'both'` + `saveDamage`
//   - once per short or long rest   `attack.uses.per`, restored by rests
//   - a poison that ticks and fades `effect.turns` / `tickDamage` / `decay`
//
// Two were not:
//
//   - RECHARGE. `rollRechargeAbilities` already rolled recharges at the start
//     of a turn - for ABILITIES. A weapon attack with "Recharge 5-6" had
//     nowhere to say so, and nothing would have rolled for it: once spent it
//     stayed spent for the rest of the fight.
//   - DRAIN. An attack that heals when it lands could not be expressed at all.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const reducer = get('reducer');

const hasRecharge = get('hasRecharge');
const isCharged = get('isCharged');
const rechargeLabel = get('rechargeLabel');
const rollRecharge = get('rollRecharge');
const unavailable = get('attackUnavailableReason');
const drainAmount = get('drainHealAmount');
const drainTarget = get('drainHealTarget');
const describeAttack = get('attackDescription');
const rechargeAttacksFor = get('rechargeAttacksFor');
const discharge = get('dischargeAttackIn');

const ATK = (o = {}) => ({
  id: 'a1', name: 'Fire Breath', toHit: 5, range: 30,
  damage: [{ count: 4, sides: 6, modifier: 0, type: 'Fire' }],
  uses: { max: 0, current: 0, per: '' }, consumes: { name: '', qty: 1 },
  mode: 'save', save: { ability: 'DEX', dc: 13 }, saveDamage: 'half',
  recharge: null, charged: true, drain: null, ...o,
});
const BEING = (id, atks, o = {}) => ({
  id, name: id, type: 'Monster', conditions: [], exhaustion: 0,
  hp: { current: 20, max: 20 }, stats: { str: 12, dex: 12, con: 12, int: 8, wis: 10, cha: 8 },
  weapons: [{ id: 'w1', name: 'Breath', equipped: true, attacks: atks }],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false }, ...o,
});

// ============================================================================
describe('The four that already worked still do', () => {
  test('an effect on a hit is part of the model', () => {
    const a = ATK({ effect: { condition: 'Poisoned', save: { ability: 'CON', dc: 12 } } });
    assert.match(describeAttack({}, a), /On hit: Poisoned.*CON save DC 12/);
  });

  test('damage AND a save is a resolution mode, not a workaround', () => {
    assert.match(describeAttack({}, ATK({ mode: 'both' })), /DEX save \(DC 13\).*half on a save/);
  });

  test('once per rest is expressible', () => {
    const a = ATK({ uses: { max: 1, current: 1, per: 'short' } });
    assert.match(describeAttack({}, a), /1\/1 uses/);
  });

  test('and a rest really restores it', () => {
    const spent = BEING('d', [ATK({ uses: { max: 2, current: 0, per: 'short' } })]);
    const restored = get('restoreUsesFor')(spent, 'short');
    assert.equal(restored.weapons[0].attacks[0].uses.current, 2,
      'attacks are inside weapons; a rest that only walked the top level would miss them');
  });
});

// ============================================================================
describe('Recharge is not the same thing as limited uses', () => {
  test('an attack can have both at once', () => {
    const a = ATK({ recharge: { min: 5, die: 6 }, uses: { max: 1, current: 1, per: 'long' } });
    assert.equal(hasRecharge(a), true);
    assert.ok(Number(a.uses.max) > 0, 'the uses half is not set');
  });

  test('the label reads the way a stat block does', () => {
    assert.equal(rechargeLabel(ATK({ recharge: { min: 5, die: 6 } })), 'Recharge 5-6');
    assert.equal(rechargeLabel(ATK({ recharge: { min: 6, die: 6 } })), 'Recharge 6');
    assert.equal(rechargeLabel(ATK()), null);
  });

  test('an attack with no recharge is always charged', () => {
    assert.equal(isCharged(ATK()), true);
  });

  test('a spent one is not', () => {
    assert.equal(isCharged(ATK({ recharge: { min: 5, die: 6 }, charged: false })), false);
  });

  test('rolling at or above the number brings it back', () => {
    const a = ATK({ recharge: { min: 5, die: 6 }, charged: false });
    assert.equal(rollRecharge(a, () => 0.99).recharged, true);   // 6
    assert.equal(rollRecharge(a, () => 0.0).recharged, false);   // 1
  });

  test('a roll exactly ON the number succeeds - 5 recharges a 5-6', () => {
    const a = ATK({ recharge: { min: 5, die: 6 }, charged: false });
    const r = rollRecharge(a, () => 0.7);   // 1 + floor(0.7*6) = 5
    assert.equal(r.roll, 5);
    assert.equal(r.recharged, true, 'an off-by-one here silently halves the frequency');
  });

  test('an already-charged attack is not rolled for', () => {
    assert.equal(rollRecharge(ATK({ recharge: { min: 5, die: 6 }, charged: true })), null,
      'a pointless roll would fill the log with noise');
  });
});

// ============================================================================
describe('It rolls at the start of the creature\'s turn', () => {
  const world = (charged) => ({
    currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], tokens: {},
    entities: { d: BEING('d', [ATK({ recharge: { min: 5, die: 6 }, charged })]), h: BEING('h', [ATK()]) },
    initiative: { round: 1, turn: 1, entries: [{ entityId: 'd' }, { entityId: 'h' }] },
  });
  const advance = (st, rng) => reducer(st, { type: 'INIT_ADVANCE', rng });

  test('a good roll recharges it', () => {
    const out = advance(world(false), () => 0.99);
    assert.equal(out.entities.d.weapons[0].attacks[0].charged, true);
  });

  test('a bad roll leaves it spent', () => {
    const out = advance(world(false), () => 0.01);
    assert.equal(out.entities.d.weapons[0].attacks[0].charged, false);
  });

  test('the roll is logged - a rule applied invisibly cannot be checked', () => {
    const out = advance(world(false), () => 0.99);
    const line = out.chat.map(c => c.text).join(' | ');
    assert.match(line, /recharge/i);
    assert.match(line, /d6/, 'the log does not say what was rolled');
  });

  test('an attack that was never spent is left alone', () => {
    const out = advance(world(true), () => 0.01);
    assert.equal(out.entities.d.weapons[0].attacks[0].charged, true,
      'a charged attack was rolled for and lost its charge');
  });

  test('a creature with no recharge attacks is untouched', () => {
    const st = world(false);
    const out = advance(st, () => 0.99);
    assert.deepEqual({ ...out.entities.h.weapons[0].attacks[0] }, { ...st.entities.h.weapons[0].attacks[0] });
  });

  test('using it marks it spent', () => {
    const e = BEING('d', [ATK({ recharge: { min: 5, die: 6 }, charged: true })]);
    const patch = discharge(e, 'a1');
    assert.ok(patch, 'nothing was spent');
    assert.equal(patch.weapons[0].attacks[0].charged, false);
  });

  test('and discharging an attack with no recharge changes nothing', () => {
    assert.equal(discharge(BEING('d', [ATK()]), 'a1'), null);
  });
});

// ============================================================================
describe('Why an attack is unavailable is answered in one place', () => {
  test('a spent recharge says so, in stat-block terms', () => {
    const why = unavailable(ATK({ recharge: { min: 5, die: 6 }, charged: false }), {});
    assert.match(why, /Recharge 5-6/);
  });

  test('exhausted uses name the rest that returns them', () => {
    assert.match(unavailable(ATK({ uses: { max: 1, current: 0, per: 'short' } }), {}), /short rest/);
  });

  test('a missing consumable names what is needed', () => {
    const a = ATK({ consumes: { name: 'Arrow', qty: 3 } });
    assert.match(unavailable(a, { items: [] }), /3 x Arrow/);
  });

  test('an available attack returns null', () => {
    assert.equal(unavailable(ATK(), { items: [] }), null);
  });
});

// ============================================================================
describe('Drain heals when the attack lands', () => {
  test('half rounds down', () => {
    assert.equal(drainAmount(7, { on: true, share: 'half' }), 3);
  });

  test('full is the whole amount', () => {
    assert.equal(drainAmount(7, { on: true, share: 'full' }), 7);
  });

  test('a fixed amount ignores the damage', () => {
    assert.equal(drainAmount(1, { on: true, share: 'fixed', amount: 5 }), 5);
  });

  test('no damage means no drain - a miss heals nobody', () => {
    assert.equal(drainAmount(0, { on: true, share: 'full' }), 0);
    assert.equal(drainAmount(0, { on: true, share: 'half' }), 0);
  });

  test('but a FIXED drain is a flat effect of the hit', () => {
    // deliberate: "heals 5 whenever it deals damage" with 0 dealt is a miss,
    // so this is only reached when the attack connected
    assert.equal(drainAmount(3, { on: true, share: 'fixed', amount: 5 }), 5);
  });

  test('drain that is off heals nothing', () => {
    assert.equal(drainAmount(10, { on: false, share: 'full' }), 0);
    assert.equal(drainAmount(10, null), 0);
  });

  test('negative damage cannot heal', () => {
    assert.equal(drainAmount(-5, { on: true, share: 'full' }), 0);
  });
});

// ============================================================================
describe('Who the drain heals', () => {
  const PX = 10;
  const world = () => ({
    currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
    entities: {
      biter: { ...BEING('biter', [ATK()]), hp: { current: 5, max: 20 } },
      hurt: { ...BEING('hurt', [ATK()]), hp: { current: 2, max: 20 } },
      scratched: { ...BEING('scratched', [ATK()]), hp: { current: 18, max: 20 } },
      foe: { ...BEING('foe', [ATK()]), type: 'PC', hp: { current: 1, max: 20 } },
    },
    tokens: {
      t1: { id: 't1', entityId: 'biter', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'hurt', mapId: 'm', x: 5 * PX, y: 0 },
      t3: { id: 't3', entityId: 'scratched', mapId: 'm', x: 10 * PX, y: 0 },
      t4: { id: 't4', entityId: 'foe', mapId: 'm', x: 5 * PX, y: 5 * PX },
    },
  });

  test("'self' heals the attacker", () => {
    assert.equal(drainTarget(world(), 'biter', { on: true, to: 'self' }), 'biter');
  });

  test("'ally' finds the most wounded friend in range", () => {
    assert.equal(drainTarget(world(), 'biter', { on: true, to: 'ally' }), 'hurt');
  });

  test('it never heals an enemy, however hurt they are', () => {
    // `foe` is on 1 HP and closer than `scratched`
    assert.notEqual(drainTarget(world(), 'biter', { on: true, to: 'ally' }), 'foe');
  });

  test('an ally at full health is not chosen', () => {
    const w = world();
    w.entities.hurt.hp = { current: 20, max: 20 };
    w.entities.scratched.hp = { current: 20, max: 20 };
    assert.equal(drainTarget(w, 'biter', { on: true, to: 'ally' }), 'biter',
      'the heal should fall back to the attacker rather than vanish');
  });

  test('an ally out of range is not chosen', () => {
    const w = world();
    w.tokens.t2.x = 500 * PX;
    assert.equal(drainTarget(w, 'biter', { on: true, to: 'ally' }), 'scratched');
  });

  test('with nobody at all it falls back to the attacker', () => {
    const w = world();
    w.tokens = { t1: { id: 't1', entityId: 'biter', mapId: 'm', x: 0, y: 0 } };
    assert.equal(drainTarget(w, 'biter', { on: true, to: 'ally' }), 'biter');
  });

  test('the choice is deterministic when two allies are equally hurt', () => {
    const w = world();
    w.entities.scratched.hp = { current: 2, max: 20 };
    const a = drainTarget(w, 'biter', { on: true, to: 'ally' });
    const b = drainTarget(w, 'biter', { on: true, to: 'ally' });
    assert.equal(a, b, 'the same board gave two different answers');
  });
});

// ============================================================================
describe('Both are legible without opening the editor', () => {
  test('the summary names the recharge', () => {
    assert.match(describeAttack({}, ATK({ recharge: { min: 5, die: 6 } })), /Recharge 5-6/);
  });

  test('and says when it is currently spent', () => {
    assert.match(describeAttack({}, ATK({ recharge: { min: 5, die: 6 }, charged: false })), /currently spent/);
  });

  test('the summary describes the drain and who gets it', () => {
    const d = describeAttack({}, ATK({ drain: { on: true, share: 'half', to: 'ally' } }));
    assert.match(d, /Heals the most wounded ally in range for half the damage dealt/);
  });

  test('the editor offers both controls', () => {
    assert.match(SRC, /RECHARGE_OPTIONS\.map/);
    assert.match(SRC, /DRAIN_SHARES\.map/);
    assert.match(SRC, /DRAIN_TARGETS\.map/);
  });

  test('and every existing attack keeps its old behaviour', () => {
    // the new fields default to null/true, so an attack written before v9.98
    // is unaffected
    const legacy = { id: 'x', name: 'Old', toHit: 3, range: 5, damage: [] };
    assert.equal(hasRecharge(legacy), false);
    assert.equal(isCharged(legacy), true);
    assert.equal(unavailable(legacy, {}), null);
    assert.equal(get('hasDrain')(legacy), false);
  });
});

// ============================================================================
// THE COSTS ARE ACTUALLY PAID, AND THE DRAIN ACTUALLY HEALS (v10.9)
// ----------------------------------------------------------------------------
// v9.98 added drain, recharge and `attackUnavailableReason`. The orphan audit
// then found all three called from NOWHERE: each appeared exactly once in
// app.js, its own definition. A weapon set to "heals half the damage dealt"
// edited fine, described itself correctly on the card, and healed nobody.
//
// Worse, v10.0 "fixed" the payment by putting it in `ECONOMY_ATTACK` - a
// reducer case nothing dispatches. The fix was itself dead code, and was
// reported as done. These tests assert against the path an attack really takes.
// ============================================================================
describe('An attack pays its own costs when it commits', () => {
  const ATK2 = (o = {}) => ({ id: 'a1', name: 'Breath', toHit: 5, range: 30,
    damage: [{ count: 1, sides: 6, modifier: 0, type: 'Fire' }],
    uses: { max: 2, current: 2, per: 'short' }, consumes: { name: 'Ember', qty: 1 },
    mode: 'toHit', recharge: { min: 5, die: 6 }, charged: true, drain: null, ...o });
  const BEING2 = (id, name, o = {}) => ({ id, name, type: 'Monster', conditions: [], exhaustion: 0,
    hp: { current: 20, max: 20 }, ac: 10, proficiencyBonus: 2,
    stats: { str: 14, dex: 12, con: 12, int: 8, wis: 10, cha: 8 },
    items: [{ id: 'i1', name: 'Ember', qty: 3 }],
    weapons: [{ id: 'w1', name: 'Maw', equipped: true, attacks: [ATK2()] }],
    economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
      attacksMade: 0, actionTaken: null, disengaged: false }, ...o });
  const world = (over = {}) => ({
    currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
    entities: { d: BEING2('d', 'Drake'), h: BEING2('h', 'Hero', { type: 'PC', weapons: [] }) },
    tokens: { t1: { id: 't1', entityId: 'd', mapId: 'm', x: 0, y: 0 },
      t2: { id: 't2', entityId: 'h', mapId: 'm', x: 30, y: 0 } }, ...over });
  const strike = (st) => reducer(st, { type: 'WEAPON_ATTACK',
    request: { attackerId: 'd', targetId: 'h', weaponId: 'w1', attackId: 'a1', isDM: true, distFt: 5 } });
  const atkAfter = (st) => st.entities.d.weapons[0].attacks[0];

  test('a limited use is actually spent', () => {
    assert.equal(atkAfter(strike(world())).uses.current, 1,
      'the counter only ever moved if someone edited it by hand');
  });

  test('a recharge attack is marked spent', () => {
    assert.equal(atkAfter(strike(world())).charged, false);
  });

  test('its components are consumed from the inventory', () => {
    assert.equal(strike(world()).entities.d.items[0].qty, 2);
  });

  // v24.4: a test here read app.js as TEXT to check the payment was not sitting
  // in `ECONOMY_ATTACK`. That case is now deleted (CONTRACT 11ie), so there is
  // one payment site and it is the dispatched one - and the two tests above,
  // which drive a real attack and then read the charge and the inventory, are
  // what actually prove it. A source-text check was never the evidence.

});

describe('An attack that cannot be paid for is refused', () => {
  const mk = (atkOver, entOver = {}) => {
    const a = { id: 'a1', name: 'Drain Bite', toHit: 5, range: 5,
      damage: [{ count: 1, sides: 6, modifier: 2, type: 'Necrotic' }],
      uses: { max: 1, current: 1, per: 'short' }, consumes: { name: '', qty: 1 },
      mode: 'toHit', recharge: null, charged: true, drain: null, ...atkOver };
    const be = (id, name, type, o = {}) => ({ id, name, type, conditions: [], exhaustion: 0,
      hp: { current: 10, max: 20 }, ac: 10, proficiencyBonus: 2, items: [],
      stats: { str: 16, dex: 12, con: 12, int: 8, wis: 10, cha: 8 },
      weapons: [{ id: 'w1', name: 'Fangs', equipped: true, attacks: [a] }],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false }, ...o });
    return { currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
      entities: { v: be('v', 'Vamp', 'Monster', entOver), h: be('h', 'Hero', 'PC', { weapons: [] }) },
      tokens: { t1: { id: 't1', entityId: 'v', mapId: 'm', x: 0, y: 0 },
        t2: { id: 't2', entityId: 'h', mapId: 'm', x: 30, y: 0 } } };
  };
  const prep = (st) => get('prepareWeaponAttack')(st,
    { attackerId: 'v', targetId: 'h', weaponId: 'w1', attackId: 'a1', isDM: true, distFt: 5 });

  test('an available attack is allowed', () => {
    assert.equal(prep(mk({})).ok, true);
  });

  test('a spent recharge blocks it, and says so in stat-block terms', () => {
    const r = prep(mk({ recharge: { min: 5, die: 6 }, charged: false }));
    assert.equal(r.ok, false, 'a spent breath weapon fired again');
    assert.match(r.explanation, /Recharge 5-6/);
  });

  test('exhausted uses block it', () => {
    const r = prep(mk({ uses: { max: 1, current: 0, per: 'short' } }));
    assert.equal(r.ok, false);
    assert.match(r.explanation, /short rest/);
  });

  test('a MISSING component blocks it and names what is needed', () => {
    const r = prep(mk({ consumes: { name: 'Blood Vial', qty: 1 } }));
    assert.equal(r.ok, false, 'the attack fired without the component it requires');
    assert.match(r.explanation, /Blood Vial/);
  });

  test('and having the component allows it', () => {
    const r = prep(mk({ consumes: { name: 'Blood Vial', qty: 1 } },
      { items: [{ id: 'i9', name: 'Blood Vial', qty: 2 }] }));
    assert.equal(r.ok, true, 'a component in the pack was not seen');
  });

  test('too FEW of the component still blocks it', () => {
    const r = prep(mk({ consumes: { name: 'Blood Vial', qty: 3 } },
      { items: [{ id: 'i9', name: 'Blood Vial', qty: 2 }] }));
    assert.equal(r.ok, false);
  });
});

describe('Drain reaches the cinematic, where the damage is known', () => {
  const drainAtk = (drain) => ({ id: 'a1', name: 'Drain Bite', toHit: 5, range: 5,
    damage: [{ count: 1, sides: 6, modifier: 2, type: 'Necrotic' }],
    uses: { max: 0, current: 0, per: '' }, consumes: { name: '', qty: 1 },
    mode: 'toHit', recharge: null, charged: true, drain });
  const world = (drain) => {
    const be = (id, name, type, o = {}) => ({ id, name, type, conditions: [], exhaustion: 0,
      hp: { current: 10, max: 20 }, ac: 10, proficiencyBonus: 2, items: [],
      stats: { str: 16, dex: 12, con: 12, int: 8, wis: 10, cha: 8 },
      weapons: [{ id: 'w1', name: 'Fangs', equipped: true, attacks: [drainAtk(drain)] }],
      economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
        attacksMade: 0, actionTaken: null, disengaged: false }, ...o });
    return { currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [],
      entities: { v: be('v', 'Vamp', 'Monster'), h: be('h', 'Hero', 'PC', { weapons: [] }) },
      tokens: { t1: { id: 't1', entityId: 'v', mapId: 'm', x: 0, y: 0 },
        t2: { id: 't2', entityId: 'h', mapId: 'm', x: 30, y: 0 } } };
  };
  const cinematicFor = (drain) => {
    const st = world(drain);
    const r = get('prepareWeaponAttack')(st,
      { attackerId: 'v', targetId: 'h', weaponId: 'w1', attackId: 'a1', isDM: true, distFt: 5 });
    assert.equal(r.ok, true, r.explanation);
    return get('buildWeaponAttackCinematic')(st, r.plan);
  };

  test('the plan carries the drain config', () => {
    const st = world({ on: true, share: 'half', to: 'self' });
    const r = get('prepareWeaponAttack')(st,
      { attackerId: 'v', targetId: 'h', weaponId: 'w1', attackId: 'a1', isDM: true, distFt: 5 });
    assert.equal(r.plan.drain.share, 'half');
    assert.equal(r.plan.attackId, 'a1', 'nothing downstream can identify the attack');
  });

  test('and so does the cinematic, which is where the total is known', () => {
    assert.equal(cinematicFor({ on: true, share: 'full', to: 'self' }).drain.share, 'full');
  });

  test('an attack with no drain carries none', () => {
    assert.equal(cinematicFor(null).drain, null);
  });

  // v25.5: these three tests used to read 2600 characters of `onApply` out of
  // app.js and match patterns against the text: that `drainHealAmount` was
  // called, that the call sat behind `dmg > 0`, that a "recovers N HP" line was
  // written. Adding eight lines to that function pushed the third pattern past
  // the 2600 and failed a test nothing had broken - and the same window would
  // have passed happily if the drain had healed the wrong creature, or the
  // wrong amount, or nobody at all, since matching source proves only that
  // source exists. All three are now one run through the real cinematic layer,
  // which is where `onApply` is actually reached. (CONTRACT 11ip)
  const React = H.React;
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  // the to-hit is a real d20 against AC 10, so a single run misses sometimes.
  // The clause under test is the DRAIN, not the attack roll.
  const landDrain = (drain) => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      let initial = world(drain);
      const cin = cinematicFor(drain);
      initial = { ...initial, activeAttack: cin, attackQueue: [] };
      let latest = initial; let applied = null;
      const Host = () => {
        const [s, d] = React.useReducer(reducer, initial);
        latest = s;
        return React.createElement(get('AttackCinematicLayer'),
          { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
      };
      H.withFakeTimers(({ tick }) => {
        const tree = H.renderTree(Host, {});
        for (let i = 0; i < 8; i += 1) {
          tick(1000);
          const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
          const apply = buttons.find(b => /^Apply/.test(label(b).trim()));
          if (apply) { applied = label(apply).trim(); H.act(() => { apply.props.onClick(); }); break; }
          const roll = buttons.find(b => /Roll/.test(label(b)));
          if (roll) H.act(() => { roll.props.onClick(); });
        }
        tree.unmount();
      });
      if (/Apply \d+/.test(String(applied))) {
        const dealt = Number(String(applied).match(/\d+/)[0]);
        if (dealt > 0) return { latest, dealt };
      }
    }
    throw new Error('thirty attacks in a row dealt no damage');
  };

  test('the apply path heals from it, by the amount the helpers say', () => {
    const { latest, dealt } = landDrain({ on: true, share: 'half', to: 'self' });
    const expected = get('drainHealAmount')(dealt, { on: true, share: 'half', to: 'self' });
    assert.ok(expected > 0, `a drain of ${dealt} damage should heal something`);
    // the attacker starts at 10/20, so there is room for the heal to show
    assert.equal(latest.entities.v.hp.current, 10 + expected,
      `dealt ${dealt}, so the attacker should sit at ${10 + expected}`);
    // v26.129: hit points stop at 0, so a critical hit that dealt more than
    // the target's 10 left it at 0, not below; this failed about one run in
    // seven on the dice, not on the code.
    assert.equal(latest.entities.h.hp.current, Math.max(0, 10 - dealt), 'the target took the damage');
  });

  test('a full-share drain heals the whole amount', () => {
    const { latest, dealt } = landDrain({ on: true, share: 'full', to: 'self' });
    assert.equal(latest.entities.v.hp.current, Math.min(20, 10 + dealt));
  });

  test('it only heals when damage was actually dealt', () => {
    // a MISS reaches no Apply at all, so the drain cannot fire. Driven by
    // giving the target an unreachable AC rather than by reading the guard.
    const st = world({ on: true, share: 'half', to: 'self' });
    st.entities.h = { ...st.entities.h, ac: 99 };
    // v26.25: the d20 is fixed. It was rolled, and a natural 20 hits any AC,
    // so this failed one run in twenty.
    const r = get('prepareWeaponAttack')(st,
      { attackerId: 'v', targetId: 'h', weaponId: 'w1', attackId: 'a1', isDM: true, distFt: 5, d20a: 10, d20b: 10 });
    assert.equal(r.ok, true, r.explanation);
    const cin = get('buildWeaponAttackCinematic')(st, r.plan);
    assert.equal(cin.hit, false, 'AC 99 was hit, so this proves nothing');
    assert.equal(st.entities.v.hp.current, 10, 'the attacker healed on a miss');
  });

  test('and the table is told', () => {
    const { latest, dealt } = landDrain({ on: true, share: 'half', to: 'self' });
    const expected = get('drainHealAmount')(dealt, { on: true, share: 'half', to: 'self' });
    // "from the attack" is the fallback: this cinematic carries no attackName
    // or weaponName, so neither this line nor the hit line beside it can name
    // the weapon. Asserted as it behaves rather than as it ought to read.
    assert.match((latest.chat || []).map(m => m.text || '').join('\n'),
      new RegExp(`Vamp recovers ${expected} HP from (Drain Bite|Fangs|the attack)`));
  });
});
