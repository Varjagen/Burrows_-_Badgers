'use strict';
// ============================================================================
// THE HOST JUDGES A SPELL'S TARGETS; A CHARMED CREATURE SPARES ITS CHARMER
// (v26.71)
// ----------------------------------------------------------------------------
// The cast flow's picker greys out a creature out of range, out of sight or
// behind total cover - and the host checked none of it, so a client could
// name any creature and the slot was spent and the spell resolved. And only
// a weapon attack asked whether its caster was charmed by the target: a spell,
// a grapple or a shove could all be turned on the charmer. (CONTRACT 11ln)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const BOLT = { id: 'bolt', name: 'Bolt', level: 1, prepared: true, targets: 1, range: 60, targetType: 'creature',
  castingTime: { type: 'action', amount: 1, unit: 'action' }, components: { verbal: true, somatic: true, material: false },
  dmg: { on: true, parts: [{ count: 1, sides: 10, flat: 0, type: 'Fire' }], toHit: true }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const MEND = { ...BOLT, id: 'mend', name: 'Mend', range: 5, dmg: { on: false, parts: [] }, heal: { on: true, count: 1, sides: 8 } };
const wiz = (o = {}) => A.applyLevelUp({ id: 'w', name: 'Ilse', type: 'PC', class: 'Wizard', level: 4, conditions: [], hp: { current: 20, max: 20 },
  stats: { int: 16 }, economy: A.baseEconomy(), items: [], spellbook: [BOLT, MEND], spellSlotsUsed: {}, faction: 'party', ...o }, { level: 5 });
const orc = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, ac: 12, stats: {}, economy: A.baseEconomy(), ...o });
const world = ({ w = wiz(), o = orc(), x = 300, walls = [] } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w, o };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.blockZones = { m: walls };
  st.initiative = { active: true, entries: [{ entityId: 'w' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const cast = (st, spellId = 'bolt', o = {}) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId, isDM: true, targetIds: ['o'], ...o } });
const slots = (st) => plain(st.entities.w.spellSlotsUsed || {});

describe('The host refuses a target the picker would', () => {
  test('out of range: refused, and nothing spent', () => {
    const st = cast(world({ x: 1000 }));
    assert.deepEqual(slots(st), {});
    assert.equal(st.activeAttack, null);
    assert.match(st.chat.at(-1).text, /Orc: out of range/);
    assert.equal(A.prepareSpellCast(world({ x: 1000 }), { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] }).reason, 'target-invalid');
  });
  test('in range: cast', () => {
    const st = cast(world());
    assert.deepEqual(slots(st), { 1: 1 });
    assert.ok(st.activeAttack);
  });
  test('out of sight, behind a wall: refused', () => {
    const wall = { id: 'b', type: 'poly', points: [[140, -100], [160, -100], [160, 100], [140, 100]] };
    assert.equal(A.prepareSpellCast(world({ walls: [wall] }), { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] }).ok, false);
  });
  test('the GM may override; a creature off the map is not judged', () => {
    assert.equal(A.prepareSpellCast(world({ x: 1000 }), { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'], override: true }).ok, true);
    const off = world({ x: 1000 }); delete off.tokens.to;
    assert.equal(A.prepareSpellCast(off, { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] }).ok, true);
  });
  test('a touch spell reaches a creature beside you, measured as an attack is', () => {
    assert.equal(A.prepareSpellCast(world({ x: 50 }), { casterId: 'w', spellId: 'mend', isDM: true, targetIds: ['o'] }).ok, true);
    assert.equal(A.prepareSpellCast(world({ x: 35, }), { casterId: 'w', spellId: 'mend', isDM: true, targetIds: ['o'] }).ok, true);
    // 10 ft centre to centre is 5 ft edge to edge: a sword reaches it, so a touch does
    assert.equal(A.prepareSpellCast(world({ x: 100 }), { casterId: 'w', spellId: 'mend', isDM: true, targetIds: ['o'] }).ok, true);
    assert.equal(A.prepareSpellCast(world({ x: 150 }), { casterId: 'w', spellId: 'mend', isDM: true, targetIds: ['o'] }).ok, false);
  });
});

describe('Charmed', () => {
  const charmed = () => wiz({ conditions: ['Charmed'], conditionSources: { Charmed: ['o'] } });
  test('a harmful spell at the charmer is refused; a healing one is not', () => {
    const r = A.prepareSpellCast(world({ w: charmed() }), { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] });
    assert.equal(r.ok, false);
    assert.match(r.explanation, /charmed/);
    assert.equal(A.prepareSpellCast(world({ w: charmed(), x: 50 }), { casterId: 'w', spellId: 'mend', isDM: true, targetIds: ['o'] }).ok, true);
  });
  test('the pickers say so: a weapon, a grapple, a harmful spell', () => {
    const st = world({ w: charmed(), x: 50 });
    const weapon = A.evaluateTarget(st, A.targetingContextForWeapon(st, { attackerId: 'w', weaponId: 'none' }), 'to');
    assert.equal(weapon.valid, false);
    assert.match(weapon.reason, /charmed/);
    const grapple = A.evaluateTarget(st, A.targetingContextForWorkflow(st, { flow: 'contest', props: { kind: 'grapple' }, targets: [] }, { actorId: 'w' }), 'to');
    assert.match(grapple.reason, /charmed/);
    const heal = A.evaluateTarget(st, A.targetingContextForWorkflow(st, { flow: 'cast', props: { spell: MEND }, targets: [] }, { actorId: 'w' }), 'to');
    assert.equal(heal.valid, true);
  });
  test('only the charmer', () => {
    const st = world({ w: wiz({ conditions: ['Charmed'], conditionSources: { Charmed: ['someone-else'] } }) });
    assert.equal(A.prepareSpellCast(st, { casterId: 'w', spellId: 'bolt', isDM: true, targetIds: ['o'] }).ok, true);
  });
});

describe('What counts as harmful', () => {
  test('damage, a condition, a slowing, a penalty - not a heal or a blessing', () => {
    assert.equal(A.spellIsHarmful(BOLT), true);
    assert.equal(A.spellIsHarmful(MEND), false);
    assert.equal(A.spellIsHarmful({ effect: { on: true, condition: 'Prone' } }), true);
    assert.equal(A.spellIsHarmful({ effect: { on: true, speedDelta: -10 } }), true);
    assert.equal(A.spellIsHarmful({ modifiers: [{ effect: { type: 'negDie' } }] }), true);
    assert.equal(A.spellIsHarmful({ modifiers: [{ effect: { type: 'die' } }] }), false);
  });
});
