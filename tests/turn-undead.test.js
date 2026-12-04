'use strict';
// ============================================================================
// CHANNEL DIVINITY: TURN UNDEAD (v26.30)
// ----------------------------------------------------------------------------
// The cleric's Channel Divinity spent a use and printed "choose a Channel
// Divinity option from your domain or oath". Turn Undead, the option every
// cleric has, did nothing; nor did Destroy Undead. Each undead within 30 ft
// that can see or hear the cleric now makes a WIS save; on a failure it is
// Turned for a minute or until it takes damage, or (Cleric 5+, low CR)
// destroyed. (CONTRACT 11jy)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const cleric = (level = 2, o = {}) => A.applyLevelUp({ id: 'c', name: 'Cora', type: 'PC', class: 'Cleric', level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { wis: 16 }, economy: A.baseEconomy(), items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const undead = (id, x, o = {}) => ({ id, name: id, type: 'Monster', creatureType: 'Undead', cr: '1/4', conditions: [],
  hp: { current: 13, max: 13 }, stats: { wis: 8 }, economy: A.baseEconomy(), sizeCategory: 'Medium', _x: x, ...o });
const world = (c = cleric(), foes = [undead('Zombie', 50)], { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { c, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 'c' }, ...foes.map(f => ({ entityId: f.id }))], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const turn = (st, r = 0) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'c', actionId: 'turnUndead', isDM: true, details: {}, rng: () => r });
const turned = (st, id = 'Zombie') => (st.entities[id].conditions || []).includes('Turned');
const cd = (st) => A.featureUsesLeft(st.entities.c, 'channelDivinity');
const last = (st) => st.chat.at(-1).text;

describe('Turn Undead', () => {
  test('an undead that fails is turned; the action and the use are spent', () => {
    const st = turn(world());
    assert.equal(turned(st), true);
    assert.equal(cd(st), 0);
    assert.equal(st.entities.c.economy.action, true);
    assert.match(last(st), /WIS save DC 13: Zombie is turned/);
  });
  test('an undead that saves resists', () => {
    const st = turn(world(), 0.999);
    assert.equal(turned(st), false);
    assert.match(last(st), /Zombie resists/);
  });
  test('only undead, only within 30 ft, only those that can see or hear', () => {
    const st = turn(world(cleric(), [undead('Zombie', 50), undead('Far', 400),
      { ...undead('Orc', 60), creatureType: 'Humanoid' }, undead('Blind', 70, { conditions: ['Blinded', 'Deafened'] })]));
    assert.equal(turned(st), true);
    for (const id of ['Far', 'Orc', 'Blind']) assert.equal(turned(st, id), false, id);
  });
  test('a turned creature cannot react, and cannot approach the cleric', () => {
    const st = turn(world());
    assert.equal(A.canTakeReaction(st.entities.Zombie), false);
    assert.equal(plain(st.entities.Zombie.conditionSources || {}).Turned, 'c');
  });
  test('damage ends it', () => {
    let st = turn(world());
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'Zombie', delta: -3 });
    assert.equal(turned(st), false);
    assert.match(last(st), /no longer turned/);
  });
  test('a minute (ten of the cleric\'s turns) ends it', () => {
    let st = turn(world());
    for (let i = 0; i < 21; i += 1) {
      st = A.reducer(st, { type: 'INIT_ADVANCE' });
      if (i < 20) assert.equal(turned(st), true, `ended early after ${i + 1} advances`);
    }
    assert.equal(turned(st), false);
  });
  test('refused without a use left, or without the feature', () => {
    const c = cleric();
    const out = turn(world({ ...c, featureUses: { ...c.featureUses, channelDivinity: { ...c.featureUses.channelDivinity, used: 1 } } }));
    assert.equal(turned(out), false);
    assert.match(last(out), /no Channel Divinity left/);
    assert.match(last(turn(world(cleric(1)))), /cannot Turn Undead/);
  });
});

describe('Destroy Undead', () => {
  test('from Cleric 5 a failed save by a CR 1/2 or lower undead destroys it', () => {
    const st = turn(world(cleric(5)));
    assert.equal(st.entities.Zombie.hp.current, 0);
    assert.match(last(st), /Zombie is destroyed/);
  });
  test('a higher CR is turned instead; at Cleric 8 CR 1 is destroyed', () => {
    assert.equal(turned(turn(world(cleric(5), [undead('Zombie', 50, { cr: '1' })]))), true);
    assert.equal(turn(world(cleric(8), [undead('Zombie', 50, { cr: '1' })])).entities.Zombie.hp.current, 0);
  });
  test('the CR thresholds', () => {
    assert.deepEqual([2, 5, 8, 11, 14, 17].map(l => get('destroyUndeadCr')(cleric(l))), [null, 0.5, 1, 2, 3, 4]);
    assert.deepEqual(['1/8', '1/2', '3', ''].map(get('crValue')).map(x => (Number.isNaN(x) ? 'NaN' : x)), [0.125, 0.5, 3, 'NaN']);
  });
});

describe('Reached from the app', () => {
  test('a cleric\'s Channel Divinity opens Turn Undead', () => {
    assert.deepEqual(plain(get('workflowForOption')(world(), { id: 'feature:channelDivinity' }, { entityId: 'c' })),
      { flow: 'standard', props: { actionId: 'turnUndead' } });
  });
});

describe('Turn Resistance and Turn Immunity (v26.40)', () => {
  test('a stat block with Turn Immunity is not affected', () => {
    const st = turn(world(cleric(), [undead('Zombie', 50, { abilities: 'Turn Immunity. The vampire spawn cannot be turned.' })]));
    assert.equal(turned(st), false);
    assert.match(last(st), /Zombie is immune to turning/);
  });
  test('Turn Resistance gives advantage on the save', () => {
    // the rng alternates low and high: the first d20 fails, the second succeeds
    let i = 0;
    const seq = [0, 0.999];
    const st = A.reducer(world(cleric(), [undead('Zombie', 50, { abilities: 'Turn Resistance. The ghoul has advantage on saving throws against any effect that turns undead.' })]),
      { type: 'STANDARD_ACTION', entityId: 'c', actionId: 'turnUndead', isDM: true, details: {}, rng: () => seq[i++ % 2] });
    assert.equal(turned(st), false, 'the advantage was not applied');
    assert.equal(turned(turn(world(), 0)), true, 'fixture: the low die alone fails');
  });
  test('a field may say it too', () => {
    assert.equal(get('turnResistanceOf')({ turnResistance: 'immune' }), 'immune');
    assert.equal(get('turnResistanceOf')({ abilities: 'Turn Defiance.' }), 'advantage');
    assert.equal(get('turnResistanceOf')({ abilities: 'Undead Fortitude.' }), null);
  });
});
