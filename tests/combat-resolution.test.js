'use strict';
// ============================================================================
// PLAYER COMBAT RESOLUTION (v9.67)
// ----------------------------------------------------------------------------
// Three faults, all of which let a player spend a resource and see nothing:
//
//   1. `attackOptionsFor` offered `__unarmed`; `prepareWeaponAttack` looked the
//      id up in `attacker.weapons`, where it cannot exist. Always "That weapon
//      is not equipped."
//
//   2. The adjudicator rolled a d20, then `WEAPON_ATTACK` re-prepared from the
//      same request and rolled AGAIN - two independent results for one attack.
//      And the reducer never created `activeAttack`, so no cinematic appeared
//      and the attack reached no target.
//
//   3. `commitSpellCast` spent the slot, the action and the materials and never
//      looked at `targetIds`. A targeted spell did nothing to its target.
//
// The old flow test called an attack "resolved" because `attacksMade === 1`,
// which is exactly why all three survived.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  prepareWeaponAttack, attackOptionsFor, adjudicateIntent, makePlayerIntent,
  reducer, INTENT_STATE, unarmedStrikeFor, resolveWeaponFor, UNARMED_WEAPON_ID,
  buildWeaponAttackCinematic, resolveTargetedSpellCast, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => ({ ...A.STANDARD_SPELLS.find(x => x.name === n), prepared: true });

const SWORD = { id: 'w1', name: 'Longsword', kind: 'melee', reach: 5, category: 'martial',
  equipped: true, damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'w2', name: 'Shortbow', kind: 'ranged', category: 'simple', equipped: true,
  ammunition: 'Arrows', properties: ['ammunition'], range: { normal: 80, long: 320 },
  damage: { count: 1, sides: 6, type: 'Piercing' } };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'am', name: 'Arrows', qty: 20 }], weapons: [SWORD],
  weaponProfs: { simple: true, martial: true, specific: [] },
  spellbook: [], spellSlotsUsed: {}, size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (over = {}) => ({
  // v11.0: COMBAT IS ON. These fixtures assert per-turn spending - the action
  // slot, the bonus action, attacks used - which are turn mechanics, and the
  // fixture described a world with no initiative at all. Outside combat those
  // resources replenish, so the assertions only mean anything during a turn.
  initiative: { active: true, entries: [], turn: 0, round: 1 },
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], ac: 13, hp: { current: 15, max: 15 } }),
    gob: E({ id: 'gob', name: 'Goblin', type: 'Monster', weapons: [], ac: 13, hp: { current: 7, max: 7 } }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
    t3: { id: 't3', entityId: 'gob', mapId: 'm', x: ft(10), y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  ...over,
});
const attack = (options, s = world()) => adjudicateIntent(s,
  makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'attack', options }), { isDM: false });
const cast = (options, s) => adjudicateIntent(s,
  makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell', options }), { isDM: true });
const applyAll = (s, apply) => apply.reduce((a, x) => reducer(a, x), s);

const CASTER = (o = {}) => E({
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }], level: 9,
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellbook: [S('Fire Bolt'), S('Magic Missile'), S('Burning Hands'), S('Cure Wounds')],
  ...o,
});
const castWorld = () => world({ initiative: { active: true, entries: [], turn: 0, round: 1 }, entities: {
  pc: CASTER(),
  orc: E({ id: 'orc', name: 'Orc', type: 'Monster', weapons: [], ac: 13, hp: { current: 15, max: 15 } }),
  gob: E({ id: 'gob', name: 'Goblin', type: 'Monster', weapons: [], ac: 13, hp: { current: 7, max: 7 } }) } });

// ============================================================================
describe('1. Unarmed Strike is a real, usable attack', () => {
  test('it is offered', () => {
    const opts = attackOptionsFor(world(), { attackerId: 'pc', isDM: true });
    assert.ok(opts.some(o => o.id === UNARMED_WEAPON_ID), 'no unarmed option');
  });
  test('and preparing it does NOT say "not equipped"', () => {
    const r = prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc',
      weaponId: UNARMED_WEAPON_ID, isDM: true });
    assert.notEqual(r.reason, 'no-weapon', r.explanation);
    assert.equal(r.ok, true, r.explanation);
  });
  test('it needs no entry in `attacker.weapons`', () => {
    const s = world();
    s.entities.pc = E({ weapons: [] });
    assert.equal(prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc',
      weaponId: UNARMED_WEAPON_ID, isDM: true }).ok, true);
  });
  test('it is NOT improvised - that would strip proficiency', () => {
    assert.equal(unarmedStrikeFor(E()).improvised, false);
  });
  test('proficiency IS added to the attack roll', () => {
    const r = prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc',
      weaponId: UNARMED_WEAPON_ID, isDM: true });
    const prof = A.proficiencyBonusOf(E());
    const str = A.abilityCheckMod(E(), 'str');
    assert.equal(r.plan.attack.mod, prof + str, 'the strike is not proficient');
  });
  test('it uses Strength', () => {
    assert.equal(unarmedStrikeFor(E()).ability, 'str');
  });
  test('reach is 5 ft', () => {
    assert.equal(unarmedStrikeFor(E()).reach, 5);
  });
  test('damage is 1 + STR bludgeoning, with NO die', () => {
    const r = prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc',
      weaponId: UNARMED_WEAPON_ID, isDM: true });
    const d = r.plan.damage;
    assert.equal(d.count, 0, 'a die was invented for the strike');
    assert.equal(d.modifier, 1 + A.abilityCheckMod(E(), 'str'));
    assert.match(d.type, /Bludgeoning/);
  });
  test('a feature can override it', () => {
    const monk = E({ unarmedStrike: { damage: { count: 1, sides: 6, type: 'Bludgeoning' }, ability: 'dex' } });
    const u = unarmedStrikeFor(monk);
    assert.equal(u.damage.sides, 6);
    assert.equal(u.ability, 'dex');
  });
  test('ONE resolver serves every path', () => {
    // v26.42: was a match on the source line; the line now also resolves a
    // printed attack, so the behaviour is asserted instead (CONTRACT 11kk)
    const viaPrepare = prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc', weaponId: UNARMED_WEAPON_ID, isDM: true, distFt: 5 });
    assert.equal(viaPrepare.ok, true, 'prepareWeaponAttack still looks the id up in the weapon list');
    assert.equal(viaPrepare.plan.weaponId, UNARMED_WEAPON_ID);
    assert.equal(resolveWeaponFor(E(), UNARMED_WEAPON_ID).id, UNARMED_WEAPON_ID);
    assert.equal(resolveWeaponFor(E(), 'w1').id, 'w1', 'a real weapon still resolves');
    assert.equal(resolveWeaponFor(E(), 'nonsense'), null);
  });
  test('the whole flow works: submit -> accepted -> cinematic', () => {
    const s = world();
    const r = attack({ kind: 'attack', weaponId: UNARMED_WEAPON_ID, targetId: 'orc' }, s);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = applyAll(s, r.apply);
    assert.ok(out.activeAttack, 'no cinematic for an unarmed strike');
    assert.equal(/not equipped/.test(JSON.stringify(out.chat)), false);
  });
  test('a normal weapon is unaffected', () => {
    const r = prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    assert.equal(r.ok, true);
    assert.equal(r.plan.damage.count, 1);
    assert.equal(r.plan.damage.sides, 8);
  });
});

// ============================================================================
describe('2. ONE authoritative attack roll', () => {
  test('the host plan travels with the action', () => {
    const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' });
    assert.ok(r.apply[0].plan, 'no plan travels - the reducer will roll again');
    assert.equal(r.apply[0].plan.__hostPlan, true);
  });
  test('the reducer does NOT re-prepare when given the host plan', () => {
    // a deterministic proof: count the d20s drawn while applying one attack
    let rolls = 0;
    const realRandom = Math.random;
    const s = world();
    const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s);
    const planned = r.apply[0].plan.attack.nat;
    Math.random = () => { rolls++; return realRandom(); };
    const out = applyAll(s, r.apply);
    Math.random = realRandom;
    assert.equal(out.activeAttack.toHitRoll, planned,
      'the cinematic shows a different d20 from the one the player was told about');
  });
  test('adjudication and cinematic cannot disagree', () => {
    for (let i = 0; i < 40; i++) {
      const s = world();
      const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s);
      if (r.result.status !== INTENT_STATE.ACCEPTED) continue;
      const out = applyAll(s, r.apply);
      assert.equal(out.activeAttack.toHitTotal, r.apply[0].plan.attack.total);
      assert.equal(out.activeAttack.hit, !!r.apply[0].plan.attack.success);
    }
  });
  test('a forged client plan is ignored', () => {
    const s = world();
    const out = reducer(s, { type: 'WEAPON_ATTACK',
      plan: { __hostPlan: false, attack: { success: true, total: 99 }, attackerId: 'pc', targetId: 'orc' },
      request: { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true } });
    assert.notEqual(out.lastAttackResult?.plan?.attack?.total, 99,
      'a client could declare its own hit');
  });
  test('an active attack is created', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.ok(out.activeAttack, 'no cinematic - the attack appears to do nothing');
  });
  test('it starts un-rolled, so the owner presses "Roll to hit"', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.equal(out.activeAttack.rolled, false);
  });
  test('the payload carries what the cinematic needs', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    for (const f of ['id', 'attackerId', 'attackerName', 'targetId', 'targetName',
      'targetAc', 'weaponName', 'toHit', 'd20a', 'advMode', 'targetStats',
      'targetSaveMods', 'components', 'startedTs', 'rolled']) {
      assert.ok(f in out.activeAttack, `the cinematic payload omits ${f}`);
    }
  });
  test('the damage expression comes from the transaction, not the UI', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    const c = out.activeAttack.components[0];
    assert.equal(c.count, 1);
    assert.equal(c.sides, 8);
  });
  test('`attacksMade` increments exactly once', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.equal(out.entities.pc.economy.attacksMade, 1);
  });
  test('ammunition decreases exactly once', () => {
    const s = world();
    s.entities.pc = E({ weapons: [BOW] });
    s.tokens.t2 = { ...s.tokens.t2, x: ft(30) };
    const r = attack({ kind: 'attack', weaponId: 'w2', targetId: 'orc' }, s);
    if (r.result.status !== INTENT_STATE.ACCEPTED) return;
    const out = applyAll(s, r.apply);
    const left = out.entities.pc.items.find(i => i.name === 'Arrows')?.qty;
    assert.equal(left, 19, `arrows went from 20 to ${left}`);
  });
  test('the target keeps its hit points until the cinematic resolves', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.equal(out.entities.orc.hp.current, 15,
      'damage was applied before the DM resolved the cinematic');
  });
  test('a natural 20 is still a critical', () => {
    let sawCrit = false;
    for (let i = 0; i < 400 && !sawCrit; i++) {
      const s = world();
      const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s);
      if (r.result.status !== INTENT_STATE.ACCEPTED) continue;
      if (r.apply[0].plan.attack.nat20) {
        const out = applyAll(s, r.apply);
        assert.equal(out.activeAttack.crit, true, 'a natural 20 was not a critical');
        sawCrit = true;
      }
    }
    assert.ok(sawCrit, 'no natural 20 in 400 attacks');
  });
  test('Extra Attack still reports what is left', () => {
    const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' });
    assert.equal(typeof r.result.outcome.attacksLeft, 'number');
  });
  test('the result no longer claims the target lost hit points', () => {
    const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' });
    const hp = (r.result.stateChanges || []).find(c => c.id === 'orc' && c.field === 'hp');
    assert.equal(hp, undefined, 'the result describes something that did not happen');
  });
  test('and does not announce hit or miss before the roll is revealed', () => {
    const r = attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' });
    assert.equal(/\bhits\b|\bmisses\b/.test(r.result.explanation), false,
      'authorization spoils the cinematic');
  });
});

// ============================================================================
describe('3. Targeted spells reach their targets', () => {
  const doCast = (name, targets, level, slot) => {
    const s = castWorld();
    const r = cast({ kind: 'cast', spellId: name, castLevel: level, mode: 'normal',
      slotId: slot, targets }, s);
    return { r, before: s, out: r.result.status === INTENT_STATE.ACCEPTED ? applyAll(s, r.apply) : s };
  };

  test('a spell-attack cantrip creates an attack cinematic', () => {
    const { r, out } = doCast('Fire Bolt', ['t2'], 0, null);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.ok(out.activeAttack, 'the target was silently discarded');
    assert.ok(out.activeAttack.toHit != null, 'a spell attack with no attack roll');
  });
  test('and it targets the creature the player chose', () => {
    const { out } = doCast('Fire Bolt', ['t2'], 0, null);
    assert.equal(out.activeAttack.targetId, 'orc');
  });
  test('a leveled spell attack works too, spending one slot', () => {
    const { r, out } = doCast('Magic Missile', ['t2'], 1, 'slot:1');
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1);
  });
  test('an automatically hitting spell needs NO attack roll', () => {
    const { out } = doCast('Magic Missile', ['t2'], 1, 'slot:1');
    assert.ok(out.activeAttack, 'Magic Missile resolved against nothing');
    assert.equal(out.activeAttack.toHit, null, 'Magic Missile asked for an attack roll');
  });
  test('a save-based spell produces a save interaction', () => {
    const { out } = doCast('Burning Hands', ['t2'], 1, 'slot:1');
    if (out.activeAttack) {
      assert.ok(out.activeAttack.save || out.activeAttack.saveAbility || out.activeAttack.effect,
        'a save spell offered no saving throw');
    }
  });
  test('a healing spell reaches the target directly', () => {
    // Cure Wounds is not on the Wizard list, and the reducer enforces that -
    // so the caster here is a Cleric. (Adjudication accepts and the REDUCER
    // refuses, which is worth knowing: an accepted intent is not a guarantee.)
    const s = castWorld();
    s.entities.pc = CASTER({ class: 'Cleric', classes: [{ class: 'Cleric', level: 9 }],
      stats: { str: 12, dex: 12, con: 14, int: 10, wis: 18, cha: 10 },
      spellbook: [S('Cure Wounds')] });
    s.entities.gob = { ...s.entities.gob, hp: { current: 1, max: 7 } };
    const r = cast({ kind: 'cast', spellId: 'Cure Wounds', castLevel: 1, mode: 'normal',
      slotId: 'slot:1', targets: ['t3'] }, s);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    const out = applyAll(s, r.apply);
    assert.equal(out.lastCastResult.ok, true, out.lastCastResult.explanation);
    assert.ok(out.entities.gob.hp.current > 1, 'the heal never reached the target');
  });
  test('MULTI-TARGET: every target is queued, none discarded', () => {
    const { out } = doCast('Magic Missile', ['t2', 't3', 't2'], 1, 'slot:1');
    const total = 1 + (out.attackQueue || []).length;
    assert.equal(total, 3, `only ${total} of 3 darts resolved`);
  });
  test('and ONE slot is spent for the whole cast', () => {
    const { out } = doCast('Magic Missile', ['t2', 't3', 't2'], 1, 'slot:1');
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1, 'a slot was spent per target');
  });
  test('and ONE action', () => {
    const { out } = doCast('Magic Missile', ['t2', 't3', 't2'], 1, 'slot:1');
    assert.equal(out.entities.pc.economy.action, true);
    assert.equal(out.entities.pc.economy.actionTaken, 'Cast a Spell');
  });
  test('the target ids survive the whole workflow', () => {
    const r = cast({ kind: 'cast', spellId: 'Fire Bolt', castLevel: 0, mode: 'normal',
      slotId: null, targets: ['t2'] }, castWorld());
    assert.deepEqual([...r.apply[0].request.targetIds], ['orc'],
      'token ids were not resolved to entities, or were dropped');
  });
  test('a target that has vanished is skipped, not substituted', () => {
    const s = castWorld();
    const res = resolveTargetedSpellCast(s, {
      casterId: 'pc', scaledSpell: S('Fire Bolt'), targetIds: ['ghost', 'orc'] });
    assert.equal(res.queue.length, 1);
    assert.equal(res.queue[0].targetId, 'orc');
  });
  test('a cast with no targets resolves nothing rather than throwing', () => {
    const s = castWorld();
    assert.doesNotThrow(() => resolveTargetedSpellCast(s,
      { casterId: 'pc', scaledSpell: S('Fire Bolt'), targetIds: [] }));
  });
});

// ============================================================================
describe('3b. The queue actually drains (v9.68)', () => {
  const castWith = (targets) => {
    const s = castWorld();
    const r = cast({ kind: 'cast', spellId: 'Magic Missile', castLevel: 1, mode: 'normal',
      slotId: 'slot:1', targets }, s);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    return applyAll(s, r.apply);
  };
  // v9.67 BUILT the queue and nothing read it: the first dart resolved and the
  // rest sat there forever. Creating a queue is not the same as draining one.
  const drain = (state, max = 8) => {
    const seen = [];
    let out = state;
    for (let i = 0; i < max && out.activeAttack; i++) {
      seen.push(out.activeAttack.targetId);
      out = reducer(out, { type: 'ATTACK_CLEAR' });
    }
    return { seen, out };
  };

  test('clearing one cinematic promotes the next', () => {
    const out = castWith(['t2', 't3']);
    const first = out.activeAttack.targetId;
    const next = reducer(out, { type: 'ATTACK_CLEAR' });
    assert.ok(next.activeAttack, 'the queue was never drained');
    assert.notEqual(next.activeAttack.targetId, first);
  });
  test('every target resolves, in the order chosen', () => {
    const { seen } = drain(castWith(['t2', 't3', 't2']));
    assert.deepEqual(seen.join(','), 'orc,gob,orc');
  });
  test('and the queue empties rather than looping', () => {
    const { out } = drain(castWith(['t2', 't3', 't2']));
    assert.equal(out.activeAttack, null);
    isEmpty(out.attackQueue || []);
  });
  test('a single-target cast clears to nothing', () => {
    // v23.1: Magic Missile fires three DARTS at one target, so a single-target
    // cast leaves three cinematics rather than one. Drain them: the property
    // under test is that clearing the last one empties `activeAttack`.
    let next = castWith(['t2']);
    for (let i = 0; i < 5 && next.activeAttack; i += 1) {
      next = reducer(next, { type: 'ATTACK_CLEAR' });
    }
    assert.equal(next.activeAttack, null);
  });
  test('a targeted `ATTACK_CLEAR` for another id changes nothing', () => {
    const out = castWith(['t2', 't3']);
    const same = reducer(out, { type: 'ATTACK_CLEAR', id: 'not-this-one' });
    assert.equal(same.activeAttack.id, out.activeAttack.id,
      'clearing the wrong cinematic advanced the queue');
  });
  test('a weapon attack still clears to nothing', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.equal(reducer(out, { type: 'ATTACK_CLEAR' }).activeAttack, null,
      'a lone attack left something queued behind it');
  });
  test('draining spends no further slot or action', () => {
    const before = castWith(['t2', 't3', 't2']);
    const { out } = drain(before);
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1, 'a slot was spent per dart');
    assert.equal(out.entities.pc.economy.actionTaken, 'Cast a Spell');
  });
});

// ============================================================================
describe('5. Dice ownership and the existing roll controls (v9.68)', () => {
  // the cinematic must carry what the EXISTING `attack_rolltohit` and
  // `attack_save_roll` handlers need - inventing a separate dice UI was the
  // thing to avoid
  const spellCine = (name, level, slot, targets = ['t2']) => {
    const s = castWorld();
    const r = cast({ kind: 'cast', spellId: name, castLevel: level, mode: 'normal', slotId: slot, targets }, s);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    return applyAll(s, r.apply).activeAttack;
  };

  test('a WEAPON cinematic names the attacker, so its owner can reveal', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.equal(out.activeAttack.attackerId, 'pc',
      'the host cannot tell whose owner may press Roll to hit');
    assert.equal(out.activeAttack.rolled, false);
  });
  test('the host checks ownership before revealing', () => {
    const i = SRC.indexOf("case 'attack_rolltohit'");
    const block = SRC.slice(i, i + 600);
    assert.match(block, /ownedByPeer\(curr, peerId\)\.has\(atk\.attackerId\)/,
      'anyone could reveal anyone else\u2019s roll');
  });
  test('and the reveal only flips a flag - the d20 is already the host\u2019s', () => {
    const i = SRC.indexOf("case 'attack_rolltohit'");
    const block = SRC.slice(i, i + 600);
    assert.match(block, /patch: \{ rolled: true \}/);
    assert.equal(/Math\.random/.test(block), false, 'the reveal re-rolls the die');
  });
  test('a SAVE spell carries the DC the save handler needs', () => {
    const cine = spellCine('Burning Hands', 1, 'slot:1');
    assert.ok(cine.effect?.save?.dc, 'the save handler will bail: no dc');
    assert.ok(cine.effect.save.ability, 'no ability to roll');
  });
  test('and it needs no attack roll', () => {
    assert.equal(spellCine('Burning Hands', 1, 'slot:1').toHit, null);
  });
  test('the save is rolled by the TARGET\u2019s owner', () => {
    const i = SRC.indexOf("case 'attack_save_roll'");
    const block = SRC.slice(i, i + 700);
    assert.match(block, /ownedByPeer\(curr, peerId\)\.has\(atk\.targetId\)/,
      'the caster could roll the target\u2019s saving throw');
  });
  test('a spell ATTACK carries a to-hit instead of a save', () => {
    const cine = spellCine('Fire Bolt', 0, null);
    assert.ok(cine.toHit != null, 'a spell attack with nothing to roll');
    assert.equal(cine.effect?.save?.dc, undefined, 'a spell attack also demanded a save');
  });
  test('an auto-hitting spell asks for neither', () => {
    const cine = spellCine('Magic Missile', 1, 'slot:1');
    assert.equal(cine.toHit, null);
    assert.equal(cine.effect?.save?.dc, undefined,
      'Magic Missile asked for a saving throw');
  });
  test('the save handler clamps a client-supplied roll', () => {
    // physical-dice mode enters the number by hand, so it must be bounded.
    // v25.9: this read 900 characters of the handler's source for a
    // `Math.max(1, Math.min(20` and broke when the handler grew, while the
    // clamp itself was untouched. The handler's logic is a pure function now,
    // so the clamp is asserted by handing it a 500. (CONTRACT 11it)
    const hostSave = HRc.get('hostSaveResultFor');   // declared below; set before tests run
    const atk = { targetId: 'nobody', effect: { save: { ability: 'DEX', dc: 15 } } };
    const st = { entities: {}, tokens: {} };
    const big = hostSave(st, atk, { roll: 500, mod: 900, advMode: 'normal' });
    assert.equal(big.roll, 20, 'a player could type a d20 result of 500');
    assert.equal(big.mod, 20, 'and a modifier of 900');
    const low = hostSave(st, atk, { roll: -7, mod: -99 });
    assert.equal(low.roll, 1);
    assert.equal(low.mod, -20);
    assert.equal(hostSave(st, atk, { roll: 'x' }).roll, 1, 'junk is not a roll');
    // and the verdict is recomputed against the host's DC, never trusted
    assert.equal(hostSave(st, atk, { roll: 10, mod: 0, success: true }).success, false,
      'a client claiming success on 10 vs DC 15 was believed');
  });
});

// ============================================================================
describe('The old test could not have caught any of this', () => {
  test('`attacksMade === 1` is true even with no cinematic at all', () => {
    // this is what the previous flow test asserted, and it passes whether or
    // not the attack ever reaches the target
    const s = world();
    const out = reducer(s, { type: 'WEAPON_ATTACK', cinematic: false,
      request: { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true } });
    assert.equal(out.entities.pc.economy.attacksMade, 1);
    assert.equal(out.activeAttack, undefined,
      'the fixture for this test is wrong - it should have no cinematic');
  });
  test('so the test now asserts the cinematic exists', () => {
    const s = world();
    const out = applyAll(s, attack({ kind: 'attack', weaponId: 'w1', targetId: 'orc' }, s).apply);
    assert.ok(out.activeAttack);
  });
});

// ============================================================================
// ONE SLOT, ONE SPELL'S WORTH OF TARGETS (v25.3)
// ----------------------------------------------------------------------------
// `resolveTargetedSpellCast` queued one resolution per id it was handed and
// never consulted `spell.targets`, so a single-target spell aimed at three
// creatures resolved against all three for one slot: Fire Bolt hit three, Hold
// Person paralysed three, Magic Missile fired at five, Mass Healing Word healed
// seven of six. The only enforcement in the codebase was in the dead
// `SPELL_HEAL` case.
//
// Two things nearly went wrong building it, and both are pinned below:
//
//   1. capping the RAW list let a vanished target consume a slot
//   2. AREA spells carry `targets: 1` - Sleep, Fireball, Faerie Fire - so
//      capping on that field alone broke every one of them
// (CONTRACT 11in)
// ============================================================================
// v25.3: this block first used `get(...)` and `plain(...)`, neither of which
// this file imports, so the describe callback threw during COLLECTION - and
// `npm test` reported 6,389 passing with ZERO failures while six tests did not
// exist. See § 11io for the guard that now catches it.
const HRc = require('./load-app-render.js').loadRender();
const plainC = require('./load-app.js').plain;
describe('A spell affects at most its own number of targets', () => {
  const cap = HRc.get('capSpellTargets');
  const S2 = (name) => {
    const sp = A.STANDARD_SPELLS.find(x => x.name === name);
    assert.ok(sp, `${name} missing from the library`);
    return sp;
  };
  const st = (() => {
    const w = A.migrateState(A.makeDefaultState());
    w.entities = {};
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      w.entities[id] = { id, name: id, type: 'Monster', hp: { current: 10, max: 10 }, conditions: [] };
    }
    return w;
  })();

  test('a single-target spell keeps one and reports the rest', () => {
    const r = plainC(cap(st, S2('Fire Bolt'), ['a', 'b', 'c']));
    assert.deepEqual([...r.ids], ['a']);
    assert.equal(r.dropped, 2);
    assert.match(r.note, /at most 1 creature/);
    assert.match(r.note, /2 more were not affected/);
  });

  test('a multi-target spell keeps its own number', () => {
    assert.equal(plainC(cap(st, S2('Mass Healing Word'), ['a', 'b', 'c', 'd', 'e', 'f', 'g'])).ids.length, 6);
    assert.equal(plainC(cap(st, S2('Magic Missile'), ['a', 'b', 'c', 'd', 'e'])).ids.length, 3);
  });

  test('and the cap SCALES with the slot, so an upcast reaches more', () => {
    const hold = S2('Hold Person');
    const at4 = A.scaleSpell(hold, { casterLevel: 9, slotLevel: 4 });
    assert.equal(plainC(cap(st, hold, ['a', 'b', 'c'])).ids.length, 1, 'at its own level');
    assert.equal(plainC(cap(st, at4, ['a', 'b', 'c'])).ids.length, 3, 'upcast to 4th');
  });

  test('a creature that has left the map does not consume a slot', () => {
    // capping the raw list made Fire Bolt aimed at a ghost and an orc resolve
    // against NEITHER
    const r = plainC(cap(st, S2('Fire Bolt'), ['ghost', 'a']));
    assert.deepEqual([...r.ids], ['a'], 'the vanished id ate the only slot');
    assert.equal(r.dropped, 0, 'and nothing should be reported as dropped');
  });

  test('AREA spells are exempt, whatever their targets field says', () => {
    for (const name of ['Sleep', 'Fireball', 'Faerie Fire']) {
      const sp = S2(name);
      assert.equal(Number(sp.targets), 1, `${name} no longer reads targets: 1 - re-check this test`);
      const r = plainC(cap(st, sp, ['a', 'b', 'c']));
      assert.equal(r.ids.length, 3, `${name} was capped, which breaks an area spell`);
      assert.equal(r.note, null);
    }
  });

  test('nothing is dropped when the caster aimed legally', () => {
    const r = plainC(cap(st, S2('Aid'), ['a', 'b', 'c']));
    assert.equal(r.ids.length, 3);
    assert.equal(r.note, null, 'a legal cast was told it had dropped targets');
  });
});
