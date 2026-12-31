'use strict';
// ============================================================================
// SIX ICONIC SPELLS AND THE MECHANICS THEY INTRODUCE (v9.79)
// ----------------------------------------------------------------------------
// Counterspell, Shield, Misty Step, Haste, Dispel Magic and Guidance were all
// missing. Between them they need four things the library had never expressed:
//
//   * REACTION casting with a trigger        (Shield, Counterspell)
//   * TELEPORTATION as a granted movement    (Misty Step)
//   * an INTERRUPT with a level threshold    (Counterspell, Dispel Magic)
//   * an OPT-IN bonus die the holder spends  (Guidance)
//
// The last is the interesting one: Guidance is a d4 the player adds to ONE
// ability check before the spell ends, and *choosing when* is the whole
// decision. A modifier that applied itself to the next check would spend the
// spell on the player's behalf.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const G = require(path.join(__dirname, '..', 'game-data.js'));
const fs = require('fs');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const SPELLS = G.STANDARD_SPELLS;
const spell = (n) => {
  const s = SPELLS.find(x => x.name === n);
  assert.ok(s, `${n} is not in the standard library`);
  return s;
};
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const NEW = ['Counterspell', 'Shield', 'Misty Step', 'Haste', 'Dispel Magic', 'Guidance'];

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Cleric', classes: [{ class: 'Cleric', level: 5 }],
  stats: { str: 10, dex: 14, con: 14, int: 12, wis: 18, cha: 10 },
  hp: { current: 30, max: 40 }, ac: 14, speeds: { walk: 30 },
  skillProfs: { Perception: 'proficient' }, saveProfs: {}, items: [], weapons: [],
  spellbook: [], spellSlotsUsed: {}, economy: {}, ...o,
});
const world = (mods = []) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, entities: { pc: E() },
  tokens: {}, claims: {}, chat: [], blockZones: {}, table: {}, rollModifiers: mods,
});
const guidance = (over = {}) => A.makeRollModifier({
  id: 'mod_guidance', sourceName: 'Guidance', targetId: 'pc', optIn: true,
  consume: 'once', applies: { kind: 'check' },
  effect: { type: 'die', dice: { count: 1, sides: 4 } }, ...over });
const bless = () => A.makeRollModifier({
  id: 'mod_bless', sourceName: 'Bless', targetId: 'pc',
  applies: { kind: 'check' }, effect: { type: 'die', dice: { count: 1, sides: 4 } } });

// ============================================================================
describe('All six are in the shared library', () => {
  for (const n of NEW) {
    test(`${n} exists`, () => assert.ok(spell(n)));
  }
  test('the library grew from 46 to 52 (and has grown since)', () => {
    assert.ok(SPELLS.length >= 52, `the library shrank to ${SPELLS.length}`);
  });
  test('every one satisfies the schema', () => {
    // `tools/validate-spells.js` runs in pretest; this pins the count
    for (const n of NEW) {
      const s = spell(n);
      assert.equal(s.schemaVersion, 3, `${n} is not on the current schema`);   // v26.107: schema v3
      assert.ok(s.classes.length, `${n} belongs to no class list`);
      assert.ok(s.description.length > 20, `${n} has no description`);
    }
  });
  // v26.154: one record per edition: a spell the two SRDs word differently
  // has a 2014 and a 2024 record of one name (Spell plan PR 10a, 11ot)
  test('names are unique within an edition', () => {
    const ed = (s) => s.edition || s.rulesVersion;
    const names = SPELLS.map(s => `${ed(s)}:${s.name}`);
    assert.equal(new Set(names).size, names.length, 'a duplicate spell name');
    for (const s of SPELLS.filter(x => ed(x) === 'shared')) assert.equal(SPELLS.filter(x => x.name === s.name).length, 1, `${s.name} is for both rulesets and has no other record`);
  });
});

// ============================================================================
describe('MECHANIC: reaction casting', () => {
  test('Shield is cast as a reaction', () => {
    assert.equal(spell('Shield').castingTime.type, 'reaction');
  });
  test('and states its trigger', () => {
    assert.match(spell('Shield').reactionTrigger, /hit by an attack/);
  });
  test('Counterspell too', () => {
    assert.equal(spell('Counterspell').castingTime.type, 'reaction');
    assert.match(spell('Counterspell').reactionTrigger, /casts a spell/);
  });
  test('a reaction spell without a trigger would be unusable', () => {
    const bad = SPELLS.filter(s => s.castingTime.type === 'reaction' && !s.reactionTrigger);
    isEmpty(bad.map(s => s.name), 'reaction spells with no stated trigger');
  });
  test('the casting-time model already understood reactions', () => {
    // `castingTimeEconomyPatch` is the shared economy service
    const patch = A.castingTimeEconomyPatch(E(), spell('Shield'), {});
    assert.equal(patch.reaction, true, 'a reaction spell did not spend the reaction');
    assert.equal(patch.action, false, 'it spent the action as well');
  });
  test('Misty Step spends the BONUS action, not the action', () => {
    const patch = A.castingTimeEconomyPatch(E(), spell('Misty Step'), {});
    assert.equal(patch.bonus, true);
    assert.equal(patch.action, false);
  });
});

// ============================================================================
describe('MECHANIC: teleportation', () => {
  test('Misty Step declares a teleport', () => {
    const t = spell('Misty Step').teleport;
    assert.ok(t, 'Misty Step has no teleport clause');
    assert.equal(t.rangeFt, 30);
  });
  test('it moves the caster, not a target', () => {
    assert.equal(spell('Misty Step').teleport.self, true);
  });
  test('it needs a visible, unoccupied space', () => {
    const t = spell('Misty Step').teleport;
    assert.equal(t.requiresSight, true);
    assert.equal(t.requiresUnoccupied, true);
  });
  test('the movement system already knows teleport as a mode', () => {
    assert.ok(A.MOVE_MODE_IDS.includes('teleport'),
      'the spell grants a movement the engine cannot express');
  });
  test('and a teleport costs no movement and provokes nothing', () => {
    const s = { currentMapId: 'm', maps: { m: {} },
      entities: { pc: E(), orc: E({ id: 'orc', type: 'Monster' }) },
      tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
        t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 5 * A.PX_PER_FOOT, y: 0 } },
      claims: {}, chat: [], blockZones: {}, terrainZones: {},
      movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 } };
    const p = A.movePreview(s, { tokenId: 't1', toX: 30 * A.PX_PER_FOOT, toY: 0,
      mode: 'teleport', isDM: true });
    assert.equal(p.costFt, 0);
    assert.equal(p.opportunity.risk, false);
  });
});

// ============================================================================
describe('MECHANIC: interrupts with a level threshold', () => {
  test('Counterspell declares its threshold', () => {
    const i = spell('Counterspell').interrupt;
    assert.ok(i, 'Counterspell has no interrupt clause');
    assert.equal(i.autoBelowLevel, 3, 'a level 3 slot should stop level 3 and below');
    assert.equal(i.checkDc, '10+level');
  });
  test('and that it uses the caster\u2019s spellcasting ability', () => {
    assert.equal(spell('Counterspell').interrupt.checkAbility, 'spellcasting');
  });
  test('Dispel Magic works the same way on an ongoing effect', () => {
    const i = spell('Dispel Magic').interrupt;
    assert.equal(i.kind, 'ongoing');
    assert.equal(i.autoBelowLevel, 3);
  });
  test('both scale with the slot', () => {
    for (const n of ['Counterspell', 'Dispel Magic']) {
      assert.equal(spell(n).interrupt.scalesWithSlot, true);
      assert.equal(spell(n).scaling.autoBelowSlotLevel, true,
        `${n} does not record that a higher slot raises its threshold`);
    }
  });
});

// ============================================================================
describe('MECHANIC: granted bonuses', () => {
  test('Shield grants +5 AC until the start of your next turn', () => {
    const g = spell('Shield').grantsBonus;
    assert.equal(g.stat, 'ac');
    assert.equal(g.value, 5);
    assert.equal(g.duration, 'startOfNextTurn');
  });
  test('and applies only to the caster', () => {
    assert.equal(spell('Shield').grantsBonus.selfOnly, true);
  });
  test('Haste grants +2 AC, doubled speed and DEX save advantage', () => {
    const g = spell('Haste').grantsBonus;
    assert.equal(g.value, 2);
    assert.equal(g.speedMultiplier, 2);
    assert.equal(g.saveAdv.ability, 'dex');
  });
  test('neither Shield nor Haste is opt-in - they simply apply', () => {
    assert.equal(spell('Shield').grantsBonus.optIn, false);
    assert.equal(spell('Haste').grantsBonus.optIn, false);
  });
  test('Guidance IS opt-in, and once only', () => {
    const g = spell('Guidance').grantsBonus;
    assert.equal(g.optIn, true, 'Guidance would be spent for the player');
    assert.equal(g.consume, 'once');
    assert.equal(g.dice.sides, 4);
    assert.equal(g.applies, 'check');
  });
  test('Guidance is a cantrip and concentrates', () => {
    assert.equal(spell('Guidance').level, 0);
    assert.equal(spell('Guidance').concentration, true);
  });
});

// ============================================================================
describe('OPT-IN: the player decides, per roll', () => {
  const ctx = { kind: 'check', actorId: 'pc' };

  test('an opt-in modifier is COLLECTED', () => {
    assert.equal(A.collectRollModifiers(world([guidance()]), ctx).length, 1);
  });
  test('but NOT applied unless accepted', () => {
    isEmpty(A.activeRollModifiers(world([guidance()]), ctx),
      'Guidance applied itself without being chosen');
  });
  test('and IS applied when accepted', () => {
    const act = A.activeRollModifiers(world([guidance()]), ctx, ['mod_guidance']);
    assert.equal(act.length, 1);
  });
  test('it is offered to the UI as a choice', () => {
    const off = A.offeredRollModifiers(world([guidance()]), ctx);
    assert.equal(off.length, 1);
    assert.equal(off[0].sourceName, 'Guidance');
  });
  test('a NON-opt-in modifier applies automatically', () => {
    // Bless is not a choice: it is on until concentration drops
    const act = A.activeRollModifiers(world([bless()]), ctx);
    assert.equal(act.length, 1, 'Bless required the player to arm it');
  });
  test('and is not offered as a choice', () => {
    isEmpty(A.offeredRollModifiers(world([bless()]), ctx),
      'an automatic bonus was presented as optional');
  });
  test('the two coexist: Bless applies, Guidance waits', () => {
    const s = world([guidance(), bless()]);
    assert.deepEqual(A.activeRollModifiers(s, ctx).map(m => m.sourceName), ['Bless']);
    assert.equal(A.activeRollModifiers(s, ctx, ['mod_guidance']).length, 2);
  });
  test('the dice reach the roll only when accepted', () => {
    const s = world([guidance()]);
    const declined = A.applyRollModifiers(A.activeRollModifiers(s, ctx));
    const accepted = A.applyRollModifiers(A.activeRollModifiers(s, ctx, ['mod_guidance']));
    isEmpty(declined.diceMods, 'a declined Guidance still added its die');
    assert.equal(accepted.diceMods.length, 1);
    assert.equal(accepted.diceMods[0].sides, 4);
  });
  test('it applies to a CHECK, not to a save or an attack', () => {
    const s = world([guidance()]);
    isEmpty(A.collectRollModifiers(s, { kind: 'save', actorId: 'pc' }),
      'Guidance offered itself on a saving throw');
    isEmpty(A.collectRollModifiers(s, { kind: 'attack', actorId: 'pc' }),
      'Guidance offered itself on an attack roll');
  });
  test('and only to the creature it was cast on', () => {
    isEmpty(A.collectRollModifiers(world([guidance()]), { kind: 'check', actorId: 'someone-else' }));
  });
});

// ============================================================================
describe('OPT-IN through the roll surface', () => {
  const opt = (s, id) => {
    const o = A.rollOptionsFor(s, 'pc').find(x => x.id === id);
    assert.ok(o, `no option ${id}`);
    return o;
  };
  const pinned = (n) => () => (n - 1) / 20 + 0.001;

  test('a skill roll OFFERS an armed Guidance', () => {
    const o = opt(world([guidance()]), 'skill:Perception');
    assert.equal(o.offered.length, 1, 'the player is never shown the choice');
    assert.equal(o.offered[0].label, 'Guidance');
    assert.equal(o.offered[0].dice, '1d4');
  });
  test('with nothing on offer the list is empty', () => {
    isEmpty(opt(world(), 'skill:Perception').offered);
  });
  test('declining leaves the total unchanged', () => {
    const s = world([guidance()]);
    const o = opt(s, 'skill:Perception');
    const r = A.performRoll(s, 'pc', o, { rng: pinned(10) });
    assert.equal(r.total, 10 + o.modifier, 'a declined Guidance was added anyway');
  });
  test('accepting adds the die', () => {
    const s = world([guidance()]);
    const o = opt(s, 'skill:Perception');
    const r = A.performRoll(s, 'pc', o, { rng: pinned(10), accepted: ['mod_guidance'] });
    assert.ok(r.total > 10 + o.modifier, 'the accepted die never reached the total');
    assert.ok(r.total <= 10 + o.modifier + 4, 'a d4 added more than 4');
  });
  test('the result reports what was spent, so it can be consumed', () => {
    const s = world([guidance()]);
    const r = A.performRoll(s, 'pc', opt(s, 'skill:Perception'),
      { rng: pinned(10), accepted: ['mod_guidance'] });
    assert.deepEqual([...r.usedModifierIds], ['mod_guidance']);
  });
  test('and a declined one is NOT reported as spent', () => {
    const s = world([guidance()]);
    const r = A.performRoll(s, 'pc', opt(s, 'skill:Perception'), { rng: pinned(10) });
    isEmpty(r.usedModifierIds, 'a declined Guidance would be consumed');
  });
  test('consuming it removes it, so it cannot be spent twice', () => {
    const s = world([guidance()]);
    const after = A.consumeRollModifiers(s, ['mod_guidance']);
    isEmpty(A.collectRollModifiers(after, { kind: 'check', actorId: 'pc' }),
      'a once-only bonus survived being spent');
  });
  test('the surface arms it per roll, not globally', () => {
    const SRC = require('fs').readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    assert.match(SRC, /accepted\[`\$\{o\.id\}:\$\{m\.id\}`\]/,
      'arming a bonus for one roll arms it for every roll');
  });
  test('and disarms a spent one afterwards', () => {
    const SRC = require('fs').readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    const i = SRC.indexOf('const roll = (o) => {');
    assert.match(SRC.slice(i, i + 900), /if \(ids\.length\)/,
      'a spent one-shot stays armed and would be offered again');
  });
});
