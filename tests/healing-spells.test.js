'use strict';
// 2014 healing spells + Aid. Healing uses the CASTER'S ACTUAL spellcasting
// modifier (never a value baked into the spell), routes through the central HP
// pipeline, and respects range, action type, target count and creature type.
//
// v25.2: that was true of `healingSpellAmount` and `healingExcluded`, and until
// now those were called ONLY from the dead `SPELL_HEAL` case. A real cast took a
// third, inline path that omitted the modifier and checked nothing - so this
// header described the helpers rather than the game. The tests at the end drive
// the live path. (CONTRACT 11im)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, STANDARD_SPELLS, healingSpellAmount, healingExcluded,
  aidBonusFor, applyHpMaxBonus, removeHpMaxBonus, effectiveMaxHp, spellcastingAbilityOf,
  spellCastingTime, scaleSpell } = A;

const lib = (name) => {
  const s = STANDARD_SPELLS.find(x => x.name === name);
  assert.ok(s, `${name} missing`);
  return s;
};
const cleric = (over = {}) => ({
  id: 'cle', name: 'Cleric', type: 'PC', class: 'Cleric', level: 5, stats: { wis: 18, con: 12 },
  proficiencyBonus: 3, spellbook: [], hp: { current: 30, max: 30 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, economy: baseEconomy(), sizeCategory: 'Medium', ...over,
});
const hurt = (id, cur = 5, max = 30, over = {}) => ({
  id, name: id, type: 'PC', hp: { current: cur, max }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, economy: baseEconomy(), sizeCategory: 'Medium', ...over,
});
const world = (ents, over = {}) => ({
  entities: ents, chat: [], tokens: {}, currentMapId: 'm', claims: {}, actionTokens: {},
  initiative: { active: true, entries: [{ entityId: 'cle' }], turn: 0, round: 1 },
  rollModifiers: [], scheduledEffects: [], effectFires: {}, table: {}, clockHours: 0, ...over,
});
const texts = (s) => s.chat.map(m => m.text).join('\n');

// v25.5: casting the way a player does. `SPELL_HEAL` and `SPELL_AID` were
// deleted as superseded (CONTRACT 11ip) and every test below that dispatched
// one now goes through `SPELL_CAST`: the same route the UI takes, which checks
// requirements, spends the slot, applies the target cap in `capSpellTargets`
// and hands Aid to its custom resolver. Dispatching the dead cases was testing
// arithmetic nobody could reach.
const liveCaster = (spellName, over = {}) => ({
  id: 'cle', name: 'Cleric', type: 'PC', class: 'Cleric', level: 9,
  stats: { wis: 18, dex: 10, con: 12, int: 10, cha: 10, str: 10 },
  proficiencyBonus: 4, hp: { current: 40, max: 40 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, economy: baseEconomy(),
  sizeCategory: 'Medium', spellSlotsUsed: {},
  spellbook: [{ ...lib(spellName), id: 'sp', prepared: true }],
  items: [{ id: 'f', name: 'Holy Symbol', list: 'equipment', qty: 1, equipped: true, spellFocus: true }],
  ...over,
});
const liveWorld = (spellName, patients) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { cle: liveCaster(spellName) };
  st.tokens = { tcle: { id: 'tcle', entityId: 'cle', mapId: 'm', x: 0, y: 0, scale: 1 } };
  Object.entries(patients).forEach(([id, e], i) => {
    st.entities[id] = { stats: { dex: 10, con: 12, wis: 10 }, ...e };
    st.tokens['t' + id] = { id: 't' + id, entityId: id, mapId: 'm', x: 40 + i * 5, y: 0, scale: 1 };
  });
  st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
  st.initiative = { active: false };
  return st;
};
const liveCast = (spellName, patients, req = {}) => {
  const out = reducer(liveWorld(spellName, patients), {
    type: 'SPELL_CAST',
    request: { casterId: 'cle', spellId: 'sp', isDM: true, targetIds: Object.keys(patients), ...req },
  });
  // a cast that was REFUSED silently would make every assertion below vacuous
  assert.ok(out.lastCastResult?.ok, `the ${spellName} cast was refused: ${JSON.stringify(out.lastCastResult)}`);
  return out;
};

// ---------------------------------------------------------------- amounts ---
test('healing uses the CASTER\'S actual spellcasting ability modifier', () => {
  const cw = lib('Cure Wounds');
  assert.equal(cw.heal.flat, 0, 'no hardcoded modifier in the spell record');
  // a WIS 18 Cleric adds +4
  assert.equal(spellcastingAbilityOf(cleric()), 'wis');
  assert.equal(healingSpellAmount(cleric(), cw, { castLevel: 1, roll: 5 }).total, 9, '5 + 4');
  // the same spell from an INT 12 Wizard adds only +1
  const wiz = cleric({ class: 'Wizard', stats: { int: 12 } });
  assert.equal(spellcastingAbilityOf(wiz), 'int');
  assert.equal(healingSpellAmount(wiz, cw, { castLevel: 1, roll: 5 }).total, 6, '5 + 1');
  // and a negative modifier still applies
  const weak = cleric({ stats: { wis: 8 } });
  assert.equal(healingSpellAmount(weak, cw, { castLevel: 1, roll: 5 }).total, 4, '5 - 1');
});

test('the modifier is added ONCE per cast, not once per die', () => {
  const mcw = lib('Mass Cure Wounds');           // 3d8 base
  const amt = healingSpellAmount(cleric(), mcw, { castLevel: 5, roll: 12 });
  assert.equal(amt.mod, 4);
  assert.equal(amt.total, 16, '12 + 4, not 12 + 12');
});

test('base dice and higher-slot scaling are correct for every healing spell', () => {
  const cases = [
    ['Cure Wounds', 1, 1, 8, 1],           // 1d8, +1d8/slot
    ['Healing Word', 1, 1, 4, 1],          // 1d4, +1d4/slot
    ['Mass Healing Word', 3, 1, 4, 1],     // 1d4, +1d4/slot
    ['Mass Cure Wounds', 5, 3, 8, 1],      // 3d8, +1d8/slot
  ];
  for (const [name, lvl, count, sides, per] of cases) {
    const sp = lib(name);
    assert.equal(sp.level, lvl, `${name} level`);
    assert.equal(sp.heal.count, count, `${name} dice count`);
    assert.equal(sp.heal.sides, sides, `${name} die size`);
    assert.equal(sp.scaling.healPerSlot.count, per, `${name} scaling`);
    assert.equal(sp.scaling.healPerSlot.sides, sides, `${name} scaling die`);
    // upcasting two levels adds two dice
    const up = scaleSpell(sp, { slotLevel: lvl + 2 });
    assert.equal(up.heal.count, count + 2, `${name} upcast`);
  }
});

test('range, action type and target count are correct', () => {
  assert.equal(lib('Cure Wounds').range, 5, 'Cure Wounds is touch');
  assert.equal(spellCastingTime(lib('Cure Wounds')).type, 'action');
  assert.equal(lib('Cure Wounds').targets, 1);

  assert.equal(lib('Healing Word').range, 60);
  assert.equal(spellCastingTime(lib('Healing Word')).type, 'bonus', 'Healing Word is a bonus action');
  assert.equal(lib('Healing Word').targets, 1);

  assert.equal(spellCastingTime(lib('Mass Healing Word')).type, 'bonus');
  assert.equal(lib('Mass Healing Word').targets, 6, 'up to six creatures');

  assert.equal(spellCastingTime(lib('Mass Cure Wounds')).type, 'action');
  assert.equal(lib('Mass Cure Wounds').targets, 6);
  assert.equal(lib('Mass Cure Wounds').area.size, 30, 'a 30-foot-radius sphere');
});

// ------------------------------------------------------------- exclusions ---
test('undead and constructs cannot be healed by these spells', () => {
  assert.equal(healingExcluded(hurt('u', 5, 30, { creatureType: 'Undead' })), 'undead');
  assert.equal(healingExcluded(hurt('c', 5, 30, { creatureType: 'Construct' })), 'construct');
  assert.equal(healingExcluded(hurt('ok')), null);
  // and a REAL CAST refuses them, leaving their HP untouched
  const s = liveCast('Cure Wounds', { z: hurt('z', 5, 30, { creatureType: 'Undead' }) });
  assert.equal(s.entities.z.hp.current, 5, 'no healing applied');
  assert.match(texts(s), /is undead and cannot be healed/);
});

// ---------------------------------------------------------------- pipeline --
test('healing flows through the central HP pipeline', () => {
  const s = liveCast('Cure Wounds', { a: hurt('a', 5, 30) });
  const gained = s.entities.a.hp.current - 5;
  assert.ok(gained >= 5 && gained <= 12, `1d8 + 4 WIS is 5..12, got ${gained}`);
  assert.ok(s.entities.a.lastHpTxn, 'the HP pipeline recorded it');
  // v25.5: and it SAYS how much, out of what dice. Measured before the port: a
  // successful cast logged "Cleric casts Cure Wounds as an action" and no
  // amount at all, because only the dead case ever printed one. (CONTRACT 11ip)
  assert.match(texts(s), new RegExp(`regains ${gained} HP \\(1d8 \\+ 4 WIS\\)`));
});

test('the amount logged is what was GAINED, not what was rolled', () => {
  // one point below the maximum: the roll is 5..12 and the gain is exactly 1,
  // so printing the roll would contradict the hit point bar beside it
  const s = liveCast('Cure Wounds', { a: hurt('a', 29, 30) });
  assert.equal(s.entities.a.hp.current, 30, 'clamped to the maximum');
  assert.match(texts(s), /regains 1 HP \(1d8 \+ 4 WIS\)/);
});

test('healing a downed creature wakes it, through the same pipeline', () => {
  const down = hurt('a', 0, 30, { conditions: ['Unconscious'], deathSaves: { successes: 1, failures: 2 } });
  const s = liveCast('Healing Word', { a: down });
  const gained = s.entities.a.hp.current;
  assert.ok(gained >= 5 && gained <= 8, `1d4 + 4 WIS is 5..8, got ${gained}`);
  assert.ok(!s.entities.a.conditions.includes('Unconscious'), 'woken');
  assert.equal(s.entities.a.deathSaves.failures, 0, 'death saves reset');
});

test('target count is enforced', () => {
  const patients = {};
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) patients[id] = hurt(id, 5, 30);
  const s = liveCast('Mass Healing Word', patients);
  const healed = Object.keys(patients).filter(id => s.entities[id].hp.current > 5);
  assert.equal(healed.length, 6, 'only six creatures were healed');
  assert.match(texts(s), /at most 6 creatures/);
});

// -------------------------------------------------------------------- AID ---
test('AID raises current AND maximum hit points, and is NOT temporary HP', () => {
  const aid = lib('Aid');
  assert.equal(aid.level, 2);
  assert.equal(aid.targets, 3, 'up to three creatures');
  assert.equal(aid.durationHours, 8);
  assert.equal(aid.concentration, false);
  assert.ok(!aid.heal?.on, 'Aid is not modelled as healing');
  const s = liveCast('Aid', { a: hurt('a', 10, 30) });
  assert.equal(s.entities.a.hp.current, 15, 'current HP rose by 5');
  assert.equal(effectiveMaxHp(s.entities.a), 35, 'maximum HP rose by 5');
  assert.equal(s.entities.a.tempHp, 0, 'no temporary hit points were granted');
});

test('AID adds another 5 to both values per higher slot', () => {
  assert.equal(aidBonusFor(2), 5);
  assert.equal(aidBonusFor(3), 10);
  assert.equal(aidBonusFor(5), 20);
  // upcast the way the UI does it: the cast level is the SLOT the host picked,
  // validated in `prepareSpellCast`, not a number the caller asserts
  const s = liveCast('Aid', { a: hurt('a', 10, 30) }, { castAtLevel: 4 });
  assert.equal(s.lastCastResult.plan.castLevel, 4, 'the host cast it at 4th');
  assert.equal(s.entities.a.hp.current, 25, '+15 current');
  assert.equal(effectiveMaxHp(s.entities.a), 45, '+15 maximum');
});

test('AID affects at most three creatures', () => {
  const patients = {};
  for (const id of ['a', 'b', 'c', 'd']) patients[id] = hurt(id, 10, 30);
  const s = liveCast('Aid', patients);
  assert.equal(['a', 'b', 'c'].filter(id => s.entities[id].hp.current === 15).length, 3);
  assert.equal(s.entities.d.hp.current, 10, 'the fourth was ignored');
  // v25.3 moved the cap out of Aid's own resolver into `capSpellTargets`, which
  // words it the same way for every spell
  assert.match(texts(s), /at most 3 creatures/);
});

test('AID: a second, stronger casting adds only the difference; a weaker one does nothing', () => {
  // three casts in a row, so this one starts from the live state and recasts
  // into it rather than re-entering through `SPELL_CAST` three times
  let s = liveCast('Aid', { a: hurt('a', 10, 30) });
  assert.equal(s.entities.a.hp.current, 15);
  assert.equal(effectiveMaxHp(s.entities.a), 35);
  const recast = (st, level) => {
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'cle', spellId: 'sp',
      isDM: true, targetIds: ['a'], castAtLevel: level } });
    assert.ok(out.lastCastResult?.ok, `recast at ${level} refused: ${JSON.stringify(out.lastCastResult)}`);
    return out;
  };
  // a 4th-level casting (+15) replaces the +5, granting the 10 difference
  s = recast(s, 4);
  assert.equal(effectiveMaxHp(s.entities.a), 45, 'not 35 + 15 = 50: effects do not stack');
  assert.equal(s.entities.a.hp.current, 25);
  // a weaker casting afterwards is wasted
  s = recast(s, 2);
  assert.equal(effectiveMaxHp(s.entities.a), 45, 'unchanged');
  assert.match(texts(s), /already has a stronger Aid/);
});

test('AID EXPIRING WHILE WOUNDED never leaves illegal hit points', () => {
  // aided to 15/35, then wounded down to 12
  let s = liveCast('Aid', { a: hurt('a', 10, 30) });
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'a', delta: -3 });
  assert.equal(s.entities.a.hp.current, 12);
  // the spell ends: it loses the 5 max HP and 5 current
  s = reducer(s, { type: 'HP_MAX_BONUS_REMOVE', entityIds: ['a'], sourceKey: 'spell:aid' });
  assert.equal(effectiveMaxHp(s.entities.a), 30, 'maximum back to normal');
  assert.equal(s.entities.a.hp.current, 7, '12 - 5');
  assert.ok(s.entities.a.hp.current <= effectiveMaxHp(s.entities.a), 'never above the maximum');
});

test('AID expiring on a creature at FULL aided HP clamps to the new maximum', () => {
  let s = liveCast('Aid', { a: hurt('a', 30, 30) });
  assert.equal(s.entities.a.hp.current, 35, 'full at 35/35');
  s = reducer(s, { type: 'HP_MAX_BONUS_REMOVE', entityIds: ['a'], sourceKey: 'spell:aid' });
  assert.equal(effectiveMaxHp(s.entities.a), 30);
  assert.equal(s.entities.a.hp.current, 30, 'clamped exactly to the new maximum');
});

test('AID expiring on a badly wounded creature never drops below 0', () => {
  let s = liveCast('Aid', { a: hurt('a', 10, 30) });                           // 15/35
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'a', delta: -13 });           // 2/35
  assert.equal(s.entities.a.hp.current, 2);
  s = reducer(s, { type: 'HP_MAX_BONUS_REMOVE', entityIds: ['a'], sourceKey: 'spell:aid' });
  assert.equal(s.entities.a.hp.current, 0, 'floored at 0, not negative');
  assert.equal(effectiveMaxHp(s.entities.a), 30);
});

test('the Aid bonus helpers behave correctly in isolation', () => {
  const base = hurt('x', 20, 40);
  const up = applyHpMaxBonus(base, { sourceKey: 'spell:aid', amount: 5 });
  assert.equal(up.applied, 5);
  assert.equal(up.entity.hp.current, 25);
  assert.equal(effectiveMaxHp(up.entity), 45);
  const down = removeHpMaxBonus(up.entity, 'spell:aid');
  assert.equal(down.removed, 5);
  assert.equal(down.entity.hp.current, 20);
  assert.equal(effectiveMaxHp(down.entity), 40);
  // removing a bonus that was never applied is a no-op
  assert.equal(removeHpMaxBonus(base, 'spell:aid').removed, 0);
});

// ============================================================================
// WHAT A REAL CAST ACTUALLY HEALED (v25.2)
// ----------------------------------------------------------------------------
// `healingSpellAmount` and `healingExcluded` were called only from the dead
// `SPELL_HEAL` case. `buildSpellTargetAttack` - the live path - rolled the
// spell's dice inline and added nothing, so:
//
//   Cure Wounds from a +4 cleric healed 1d8, not 1d8+4: about HALF
//   an Undead or a Construct was healed normally
//
// Measured, not read: `heal: 2` where the helper said 8, and `heal: 7` against
// an Undead where the helper said "undead". Both helpers are correct and were
// correct all along; nothing called them. (CONTRACT 11im)
// ============================================================================
const { describe } = require('node:test');
const HRh = require('./load-app-render.js').loadRender();

describe('A live healing cast', () => {
  const cure = STANDARD_SPELLS.find(s => s.name === 'Cure Wounds');
  const cleric = (over = {}) => ({ id: 'c', name: 'Pell', type: 'PC', class: 'Cleric',
    level: 9, conditions: [], hp: { current: 40, max: 40 },
    deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { wis: 18, dex: 10, con: 12, int: 10, cha: 10, str: 10 },
    economy: baseEconomy(), sizeCategory: 'Medium', spellSlotsUsed: {},
    spellbook: [{ ...cure, id: 'x', prepared: true }],
    items: [{ id: 'f', name: 'Holy Symbol', list: 'equipment', qty: 1, equipped: true, spellFocus: true }],
    ...over });
  const patient = (over = {}) => ({ id: 'a', name: 'Bram', type: 'Monster',
    hp: { current: 5, max: 30 }, conditions: [], deathSaves: { successes: 0, failures: 0 },
    tempHp: 0, stats: { dex: 10, con: 12 }, economy: baseEconomy(),
    sizeCategory: 'Medium', ac: 12, ...over });
  const build = (target, spell = cure) =>
    JSON.parse(JSON.stringify(HRh.get('buildSpellTargetAttack')(spell, cleric(), target, 15)));

  test('adds the caster’s spellcasting modifier, which it did not before', () => {
    const vals = [];
    for (let i = 0; i < 200; i += 1) vals.push(build(patient()).direct.heal);
    // 1d8 + WIS 4 = 5..12. Without the modifier it was 1..8, and a run of 200
    // that never fell below 5 is what distinguishes the two.
    assert.ok(Math.min(...vals) >= 5, `healed as little as ${Math.min(...vals)}; the modifier is missing`);
    assert.ok(Math.max(...vals) <= 12, `healed as much as ${Math.max(...vals)}; something scales twice`);
    assert.ok(vals.some(v => v > 8), 'never exceeded a bare 1d8, so no modifier was added');
  });

  test('and matches the helper that implements the rule', () => {
    const expected = healingSpellAmount(cleric(), cure, { castLevel: 1, average: true });
    const vals = [];
    for (let i = 0; i < 200; i += 1) vals.push(build(patient()).direct.heal);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    assert.ok(Math.abs(mean - expected.total) < 1.5,
      `live mean ${mean.toFixed(2)} against the helper's ${expected.total}`);
  });

  test('an UPCAST scales once, not twice', () => {
    // the trap: `healingSpellAmount` scales internally, so handing it an
    // already-scaled spell with the real cast level turns 3d8 into 5d8
    const scaled = scaleSpell(cure, { casterLevel: 9, slotLevel: 3 });
    assert.equal(scaled.heal.count, 3, 'the fixture is not actually upcast');
    const vals = [];
    for (let i = 0; i < 200; i += 1) vals.push(build(patient(), scaled).direct.heal);
    assert.ok(Math.min(...vals) >= 3 + 4, `minimum ${Math.min(...vals)} is below 3d8+4`);
    assert.ok(Math.max(...vals) <= 24 + 4, `maximum ${Math.max(...vals)} exceeds 3d8+4 - it scaled twice`);
  });

  test('an undead is not healed, and the cast says why', () => {
    const d = build(patient({ creatureType: 'Undead' })).direct;
    assert.equal(d.heal, 0, 'an undead was healed');
    assert.equal(d.healBlocked, 'undead');
  });

  test('nor a construct', () => {
    assert.equal(build(patient({ creatureType: 'Construct' })).direct.healBlocked, 'construct');
  });

  test('but a spell flagged healsAnyType reaches them', () => {
    const any = { ...cure, healsAnyType: true };
    const d = build(patient({ creatureType: 'Undead' }), any).direct;
    assert.equal(d.healBlocked, null);
    assert.ok(d.heal >= 5, 'the override healed nothing');
  });

  test('the whole chain: casting it moves the hit points by the right amount', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: cleric(), a: patient() };
    st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0, scale: 1 },
      ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 40, y: 0, scale: 1 } };
    st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
    st.initiative = { active: false };
    const out = reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
    const healed = out.entities.a.hp.current - 5;
    assert.ok(healed >= 5 && healed <= 12, `a real cast healed ${healed}, outside 1d8+4`);
  });

  test('and casting it on an undead spends the slot but says so', () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: cleric(), a: patient({ creatureType: 'Undead' }) };
    st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0, scale: 1 },
      ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 40, y: 0, scale: 1 } };
    st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
    st.initiative = { active: false };
    const out = reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
    assert.equal(out.entities.a.hp.current, 5, 'the undead was healed');
    assert.match((out.chat || []).map(m => m.text || '').join(' '),
      /Bram is undead and cannot be healed/);
  });
});
