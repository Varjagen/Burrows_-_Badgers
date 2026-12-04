'use strict';
// ============================================================================
// SPELL ATTACKS FOLLOW THE ATTACK RULES (v26.69)
// ----------------------------------------------------------------------------
// A spell attack was one bare d20 + the spell attack bonus against AC. No
// condition (a Prone target, a Blinded caster), no Bless or Help, no
// ranged-in-melee disadvantage, no darkness or fog - every one of which a
// weapon attack reads. And a timed effect's "advantage / disadvantage on
// attacks / saves" preset a form toggle and reached no roll at all.
// (CONTRACT 11ll)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const BOLT = { id: 'bolt', name: 'Bolt', level: 0, prepared: true, targets: 1, range: 120, targetType: 'creature',
  castingTime: { type: 'action', amount: 1, unit: 'action' }, components: { verbal: true, somatic: true, material: false },
  dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], toHit: true }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const TOUCH = { ...BOLT, id: 'touch', name: 'Touch', range: 5 };
const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const wiz = (o = {}) => A.applyLevelUp({ id: 'w', name: 'Ilse', type: 'PC', class: 'Wizard', level: 4, conditions: [], hp: { current: 20, max: 20 },
  stats: { int: 16, dex: 12, str: 10 }, economy: A.baseEconomy(), items: [], spellbook: [BOLT, TOUCH], spellSlotsUsed: {}, faction: 'party',
  weaponProfs: { simple: true, martial: true }, weapons: [SWORD], ...o }, { level: 5 });
const orc = (id, o = {}) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, ac: 12, stats: {}, economy: A.baseEconomy(), ...o });
const world = ({ w = wiz(), foes = { o: [orc('o'), 300] } } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w, ...Object.fromEntries(Object.entries(foes).map(([k, [e]]) => [k, e])) };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(Object.entries(foes).map(([k, [, x]]) => [`t${k}`, { id: `t${k}`, entityId: k, mapId: 'm', x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'w' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const roll = (st, o = {}) => A.spellAttackRollFor(st, { casterId: 'w', targetId: 'o', spell: BOLT, toHit: 6, d20a: 15, d20b: 4, rng: () => 0.5, ...o });

describe('Conditions reach a spell attack', () => {
  test('a Prone target: disadvantage from range, advantage from 5 ft', () => {
    assert.equal(roll(world({ foes: { o: [orc('o', { conditions: ['Prone'] }), 300] } })).patch.advMode, 'disadvantage');
    assert.equal(roll(world({ foes: { o: [orc('o', { conditions: ['Prone'] }), 50] } }), { spell: TOUCH }).patch.advMode, 'advantage');
  });
  test('a Blinded caster: disadvantage; the reasons travel with the attack', () => {
    const r = roll(world({ w: wiz({ conditions: ['Blinded'] }) }));
    assert.equal(r.patch.advMode, 'disadvantage');
    assert.ok(r.patch.advReasons.some(x => /Blinded/.test(x)), r.patch.advReasons.join(' | '));
  });
  test('a plain cast is a plain roll', () => {
    const r = roll(world());
    assert.equal(r.patch.advMode, 'normal');
    assert.equal(r.patch.toHitRoll, 15);
    assert.equal(r.patch.hit, true);
  });
});

describe('Ranged spell attacks in melee', () => {
  test('a hostile within 5 ft: disadvantage on a ranged spell, not on a touch spell', () => {
    const st = world({ foes: { o: [orc('o'), 300], near: [orc('near'), 50] } });
    assert.equal(roll(st).patch.advMode, 'disadvantage');
    assert.ok(roll(st).patch.advReasons.some(x => /within 5 ft/.test(x)));
    assert.equal(A.spellAttackRollFor(st, { casterId: 'w', targetId: 'near', spell: TOUCH, toHit: 6, d20a: 15, d20b: 4 }).patch.advMode, 'normal');
  });
});

describe('Roll modifiers reach a spell attack', () => {
  const withMod = (st, m) => ({ ...st, rollModifiers: [A.makeRollModifier(m)] });
  test('Bless adds its die', () => {
    const st = withMod(world(), { sourceName: 'Bless', targetId: 'w', applies: { kind: 'attack' }, effect: { type: 'die', dice: { count: 1, sides: 4 } } });
    const r = roll(st, { rng: () => 0.999 });
    assert.equal(r.patch.toHit, 6 + 4);
    assert.ok(r.patch.advReasons.some(x => /Bless/.test(x)));
  });
  test('Help\'s advantage, spent by the roll', () => {
    const help = { id: 'help1', sourceName: 'Help', targetId: 'w', applies: { kind: 'attack', againstId: 'o' }, effect: { type: 'adv' }, consume: 'once' };
    const st = withMod(world(), help);
    const r = roll(st);
    assert.equal(r.patch.advMode, 'advantage');
    assert.deepEqual(plain(r.modifierIds), ['help1']);
    const acts = A.spellAttackSetActions(st, { id: 'a', attackerId: 'w', targetId: 'o', toHit: 6, components: [], isSpell: true }, { spell: BOLT });
    assert.deepEqual(plain(acts.map(a => a.type)), ['ATTACK_SET', 'MODIFIER_REMOVE']);
    assert.equal(acts[0].attack.advMode, 'advantage');
  });
});

describe('Crits follow the die that counts', () => {
  const atk = { id: 'a', attackerId: 'w', targetId: 'o', toHit: 6, isSpell: true,
    components: [{ dice: [{ sides: 10, result: 3 }, { sides: 10, result: 7, crit: true }], diceSum: 10, flat: 0, modifier: 0, type: 'Fire' }] };
  test('a natural 20 doubles the dice; a 20 lost to disadvantage does not', () => {
    const crit = A.applySpellAttackRoll(atk, roll(world(), { d20a: 20, d20b: 20 }));
    assert.equal(crit.crit, true);
    assert.equal(crit.components[0].dice.length, 2);
    const blind = world({ w: wiz({ conditions: ['Blinded'] }) });
    const lost = A.applySpellAttackRoll(atk, roll(blind, { d20a: 20, d20b: 5 }));
    assert.equal(lost.crit, false);
    assert.deepEqual(plain(lost.components[0].dice.map(d => d.result)), [3]);
  });
});

describe('Through the real cast', () => {
  test('a cast at a Prone creature 30 ft away is rolled at disadvantage', () => {
    const st = A.reducer(world({ foes: { o: [orc('o', { conditions: ['Prone'] }), 300] } }),
      { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] } });
    assert.equal(st.activeAttack.advMode, 'disadvantage');
    assert.ok((st.activeAttack.advReasons || []).some(x => /Prone/.test(x)));
  });
});

describe('Timed effects reach every roll', () => {
  const slowed = (k) => ({ id: 't1', name: 'Hexed', turnsLeft: 3, [k]: 'disadv' });
  test('a weapon attack under "disadvantage on attacks"', () => {
    const st = world({ w: wiz({ tempEffects: [slowed('attackAdv')] }), foes: { o: [orc('o'), 50] } });
    const out = A.reducer(st, { type: 'WEAPON_ATTACK', rng: () => 0.5, request: { attackerId: 'w', targetId: 'o', weaponId: 'ls', isDM: true, d20a: 15, d20b: 4 } });
    assert.equal(out.activeAttack.advMode, 'disadvantage');
  });
  test('a spell attack too', () => {
    assert.equal(roll(world({ w: wiz({ tempEffects: [slowed('attackAdv')] }) })).patch.advMode, 'disadvantage');
  });
  test('a save under "disadvantage on saves"', () => {
    const st = world({ w: wiz({ tempEffects: [slowed('saveAdv')] }) });
    assert.equal(A.resolveSaveWithConditions(st, 'w', { ability: 'dex', dc: 10, d20a: 15, d20b: 4 }).advMode, 'disadvantage');
  });
});
