'use strict';
// ============================================================================
// FIVE SRD SPELLS THAT RESOLVED WITH NO TEST (v26.107, CONTRACT 11my)
// ----------------------------------------------------------------------------
// Poison Spray, Ray of Frost, Inflict Wounds, Shatter and Chain Lightning are
// built in and resolve through the shared cast, and no test cast them. Each is
// cast here from its built-in record through SPELL_CAST (or, for Shatter's
// area, the shared resolver both area casts use), and the roll the engine
// sets up is checked against the spell's printed rules.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const HR = require('./load-app-render.js').loadRender();

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const J = (v) => JSON.parse(JSON.stringify(v));
const LIB = (n) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `${n} is not built in`);
  return { ...A.spellFromLibrary(sp), id: n, prepared: true };
};
const CASTER = (cls, level, spells) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level, class: cls, classes: [{ class: cls, level }],
  proficiencyBonus: 2 + Math.floor((level - 1) / 4),
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 18, cha: 10 }, hp: { current: 40, max: 40 }, ac: 12,
  speeds: { walk: 30 }, skillProfs: {}, items: [{ id: 'f', name: 'Focus', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {}, tempEffects: [], spellbook: spells.map(LIB), size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
});
const MON = (id, hp = 60) => ({ id, name: `Goblin ${id.toUpperCase()}`, type: 'Monster', conditions: [], tempEffects: [],
  stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 }, hp: { current: hp, max: hp }, ac: 13,
  speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [], economy: {}, level: 2 });
const world = (caster, placed) => {
  const entities = { pc: caster }, tokens = { tp: { id: 'tp', entityId: 'pc', mapId: 'm', x: 0, y: 0 } };
  for (const [id, xFt, yFt] of placed) {
    entities[id] = MON(id);
    tokens[`t${id}`] = { id: `t${id}`, entityId: id, mapId: 'm', x: ft(xFt), y: ft(yFt || 0), visible: true };
  }
  return { currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } }, entities, tokens,
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } }, chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, castTransactions: {},
    initiative: { active: true, entries: [], turn: 0, round: 1 }, pendingAreaResolve: null };
};
// a player's cast: the host checks range and sight (the GM's own is not checked)
const cast = (st, spellId, ids, extra = {}) => {
  const res = A.playerCastActions(st, 'p1', { casterId: 'pc', spellId, parts: [{ targetIds: ids }], ...extra });
  assert.ok(res, 'the host dropped the request');
  return res.ok ? { ok: true, st: res.actions.reduce((s, a) => reducer(s, a), st) } : { ok: false, why: res.explanation };
};
const attacks = (st) => [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean);
// the spell's own dice; a natural 20 adds crit dice, marked, which are not counted
const dice = (atk) => (atk.components || []).flatMap(c => (c.dice || []).filter(d => !d.crit).map(d => d.sides));
const typeOf = (atk) => (atk.components || [])[0]?.type;
const castAt = (st, spellId, level, ids) => {
  const r = cast(st, spellId, ids, { castAtLevel: level });
  assert.equal(r.ok, true, r.why);
  return r.st;
};

describe('Poison Spray', () => {
  test('a CON save against 1d12 poison, nothing on a success', () => {
    const r = cast(world(CASTER('Wizard', 1, ['Poison Spray']), [['a', 10]]), 'Poison Spray', ['a']);
    assert.equal(r.ok, true, r.why);
    const [atk] = attacks(r.st);
    assert.equal(atk.targetId, 'a');
    assert.deepEqual(J(atk.effect.save), { ability: 'CON', dc: 14 });
    assert.equal(atk.effect.saveForHalf, false, 'no half damage on a save');
    assert.deepEqual(dice(atk), [12]);
    assert.equal(typeOf(atk), 'Poison');
    assert.deepEqual(J(r.st.entities.pc.spellSlotsUsed), {}, 'a cantrip spends no slot');
  });
  test('two dice at 5th level', () => {
    const r = cast(world(CASTER('Wizard', 5, ['Poison Spray']), [['a', 10]]), 'Poison Spray', ['a']);
    assert.deepEqual(dice(attacks(r.st)[0]), [12, 12]);
  });
  test('a range of 10 feet', () => {
    const r = cast(world(CASTER('Wizard', 1, ['Poison Spray']), [['a', 20]]), 'Poison Spray', ['a']);
    assert.equal(r.ok, false);
    assert.match(r.why, /range|reach|far/i);
  });
});

describe('Ray of Frost', () => {
  test('a ranged spell attack for 1d8 cold that slows by 10 feet', () => {
    const r = cast(world(CASTER('Wizard', 1, ['Ray of Frost']), [['a', 50]]), 'Ray of Frost', ['a']);
    assert.equal(r.ok, true, r.why);
    const [atk] = attacks(r.st);
    assert.equal(atk.toHit, 6, 'proficiency 2 + INT 4');
    assert.deepEqual(dice(atk), [8]);
    assert.equal(typeOf(atk), 'Cold');
    assert.equal(atk.effect.speedDelta, -10);
    assert.equal(atk.effect.turns, 1);
  });
  test('two dice at 5th level, three at 11th', () => {
    assert.deepEqual(dice(attacks(cast(world(CASTER('Wizard', 5, ['Ray of Frost']), [['a', 50]]), 'Ray of Frost', ['a']).st)[0]), [8, 8]);
    assert.deepEqual(dice(attacks(cast(world(CASTER('Wizard', 11, ['Ray of Frost']), [['a', 50]]), 'Ray of Frost', ['a']).st)[0]), [8, 8, 8]);
  });
});

describe('Inflict Wounds', () => {
  test('a melee spell attack for 3d10 necrotic, one slot', () => {
    const r = cast(world(CASTER('Cleric', 1, ['Inflict Wounds']), [['a', 5]]), 'Inflict Wounds', ['a']);
    assert.equal(r.ok, true, r.why);
    const [atk] = attacks(r.st);
    assert.deepEqual(dice(atk), [10, 10, 10]);
    assert.equal(typeOf(atk), 'Necrotic');
    assert.ok(atk.toHit != null, 'an attack roll, not a save');
    assert.equal(r.st.entities.pc.spellSlotsUsed[1], 1);
  });
  test('one more d10 per slot level above 1st', () => {
    const st = castAt(world(CASTER('Cleric', 5, ['Inflict Wounds']), [['a', 5]]), 'Inflict Wounds', 3, ['a']);
    assert.deepEqual(dice(attacks(st)[0]), [10, 10, 10, 10, 10]);
    assert.equal(st.entities.pc.spellSlotsUsed[3], 1);
  });
  test('touch: a creature 30 feet away is out of reach', () => {
    assert.equal(cast(world(CASTER('Cleric', 1, ['Inflict Wounds']), [['a', 30]]), 'Inflict Wounds', ['a']).ok, false);
  });
});

describe('Shatter', () => {
  const caster = () => CASTER('Wizard', 5, ['Shatter']);
  // a 10 ft sphere centred 40 ft away: two goblins inside, one outside
  const st = () => world(caster(), [['a', 40], ['b', 45, 5], ['c', 70]]);
  test('the shared area resolver: everyone in the 10 ft sphere makes a CON save for half of 3d8 thunder', () => {
    const s = st();
    const res = A.resolveSpell(s, { casterId: 'pc', spell: s.entities.pc.spellbook[0], area: { center: { x: ft(40), y: 0 }, mapId: 'm', angle: 0 } });
    assert.deepEqual(J(res.proposals.map(p => p.entityId)).sort(), ['a', 'b']);
    for (const p of res.proposals) {
      assert.deepEqual(J(p.res.attack.effect.save), { ability: 'CON', dc: 15 });
      assert.equal(p.res.attack.effect.saveForHalf, true);
      assert.deepEqual(dice(p.res.attack), [8, 8, 8]);
      assert.equal(typeOf(p.res.attack), 'Thunder');
    }
  });
  test('cast at 3rd level: one slot of 3rd, 4d8', () => {
    const s = st();
    const prep = A.prepareSpellCast(s, { casterId: 'pc', spellId: 'Shatter', isDM: true, castAtLevel: 3 });
    assert.equal(prep.ok, true, prep.explanation);
    const res = A.resolveSpell(s, { casterId: 'pc', spell: prep.plan.scaledSpell, area: { center: { x: ft(40), y: 0 }, mapId: 'm' } });
    assert.deepEqual(dice(res.proposals[0].res.attack), [8, 8, 8, 8]);
  });
});

describe('Chain Lightning', () => {
  const st = () => world(CASTER('Wizard', 11, ['Chain Lightning']), [['a', 60], ['b', 70], ['c', 80], ['d', 90], ['e', 100]]);
  test('up to four creatures, each a DEX save for half of 10d8 lightning, one 6th-level slot', () => {
    const r = cast(st(), 'Chain Lightning', ['a', 'b', 'c', 'd']);
    assert.equal(r.ok, true, r.why);
    const list = attacks(r.st);
    assert.deepEqual(J(list.map(a => a.targetId)), ['a', 'b', 'c', 'd']);
    for (const atk of list) {
      assert.deepEqual(J(atk.effect.save), { ability: 'DEX', dc: 16 });
      assert.equal(atk.effect.saveForHalf, true);
      assert.deepEqual(dice(atk), Array(10).fill(8));
      assert.equal(typeOf(atk), 'Lightning');
    }
    assert.deepEqual(J(r.st.entities.pc.spellSlotsUsed), { 6: 1 });
  });
  test('a fifth creature is beyond the spell at 6th level', () => {
    const r = cast(st(), 'Chain Lightning', ['a', 'b', 'c', 'd', 'e']);
    assert.equal(r.ok, true, r.why);
    assert.deepEqual(J(attacks(r.st).map(a => a.targetId)), ['a', 'b', 'c', 'd'], 'the fifth is dropped');
    assert.ok(r.st.chat.some(m => /at most 4 creatures/.test(m.text)), 'and the log says so');
  });
  test('one more creature per slot level above 6th', () => {
    const big = world({ ...CASTER('Wizard', 13, ['Chain Lightning']) }, [['a', 60], ['b', 70], ['c', 80], ['d', 90], ['e', 100]]);
    const r = cast(big, 'Chain Lightning', ['a', 'b', 'c', 'd', 'e'], { castAtLevel: 7 });
    assert.equal(r.ok, true, r.why);
    assert.equal(attacks(r.st).length, 5);
  });
});

// v26.107: `spellAttackSetActions` is deleted (it served the two client cast
// paths). What it guarded, a spent advantage leaving with the roll, is held
// here on the shared cast that replaced them.
describe('The shared cast spends a one-roll advantage', () => {
  test('Help\'s advantage is used by a spell attack and removed', () => {
    const st = world(CASTER('Wizard', 1, ['Ray of Frost']), [['a', 30]]);
    st.rollModifiers = [{ id: 'help1', sourceName: 'Help', targetId: 'pc', applies: { kind: 'attack', againstId: 'a' }, effect: { type: 'adv' }, consume: 'once' }];
    const r = cast(st, 'Ray of Frost', ['a']);
    assert.equal(r.ok, true, r.why);
    assert.equal(attacks(r.st)[0].advMode, 'advantage');
    assert.deepEqual(J(r.st.rollModifiers.map(m => m.id)), [], 'the advantage was not spent');
  });
});
