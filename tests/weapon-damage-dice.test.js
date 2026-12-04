'use strict';
// ============================================================================
// A WEAPON HIT ROLLS ITS DAMAGE DICE; SNEAK ATTACK ADDS ITS OWN (v26.17)
// ----------------------------------------------------------------------------
// `buildWeaponAttackCinematic` turned the attack plan into damage components
// with `count` and `sides` and no `dice`. The cinematic totals damage from
// rolled dice plus modifiers, so every weapon attack made through the attack
// flow (the player's drawer and radial, the DM's attack intent) dealt its
// modifier and nothing else. Measured in v26.16: a longsword (1d8 + 2) hit
// eight times for exactly 2 each time.
//
// Sneak Attack was worked out by the plan (`sneakAttackFor`) and never added,
// and the "used this turn" flag it read was never written. (CONTRACT 11jl)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const LONGSWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const RAPIER = { id: 'w2', name: 'Rapier', category: 'martial', kind: 'melee', reach: 5, properties: { finesse: true }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Fighter', level: 5, conditions: [],
  hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 14, dex: 16, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weaponProfs: { simple: true, martial: true }, weapons: [LONGSWORD, RAPIER], ...o });

// attacker beside the target; `ally` puts a second PC beside the target too
const world = ({ attacker = {}, ally = false, combat = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { a: E('a', { name: 'Ash', ...attacker }), t: E('t', { name: 'Orc', type: 'Monster', faction: 'orcs', ac: 5 }),
    ...(ally ? { b: E('b', { name: 'Bo' }) } : {}) };
  st.tokens = { ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 50, y: 0 },
    ...(ally ? { tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 100, y: 0 } } : {}) };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = combat
    ? { active: true, entries: [{ entityId: 'a' }, { entityId: 't' }, ...(ally ? [{ entityId: 'b' }] : [])], turn: 0, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const attack = (st, { weaponId = 'w1', d20 = 15, rng = Math.random } = {}) => A.reducer(st, { type: 'WEAPON_ATTACK',
  request: { attackerId: 'a', targetId: 't', weaponId, isDM: true, d20a: d20, d20b: d20 }, rng });
const comps = (st) => plain(st.activeAttack.components);
const fresh = (st) => ({ ...st, activeAttack: null, entities: { ...st.entities, a: { ...st.entities.a, economy: A.baseEconomy() } } });

describe('The weapon\'s dice are rolled', () => {
  test('a longsword hit carries one rolled d8 and the +2', () => {
    const c = comps(attack(world()))[0];
    assert.equal(c.dice.length, 1, 'no die was rolled');
    assert.ok(c.dice[0].result >= 1 && c.dice[0].result <= 8);
    assert.equal(c.diceSum, c.dice[0].result);
    assert.equal(c.modifier, 2);
  });
  test('the die is the host\'s: a fixed rng gives a fixed result', () => {
    assert.equal(comps(attack(world(), { rng: () => 0.999 }))[0].diceSum, 8);
    assert.equal(comps(attack(world(), { rng: () => 0 }))[0].diceSum, 1);
  });
  test('a critical hit doubles the dice, not the modifier', () => {
    const c = comps(attack(world(), { d20: 20 }))[0];
    assert.equal(c.dice.length, 2);
    assert.equal(c.modifier, 2);
  });
  test('through the cinematic, the hit deals the dice plus the modifier', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const initial = attack(world(), { rng: () => 0.999 });   // an 8
    let latest = initial;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 12; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const ap = b.find(x => /^Apply/.test(label(x).trim()));
        if (ap) { H.act(() => ap.props.onClick()); break; }
        const r = b.find(x => /Roll to hit|Roll damage/.test(label(x)));
        if (r) H.act(() => r.props.onClick());
      }
      tree.unmount();
    });
    assert.equal(200 - latest.entities.t.hp.current, 10, 'the hit did not deal 8 + 2');
  });
});

describe('Sneak Attack', () => {
  const rogue = (level = 5) => ({ class: 'Rogue', level });     // 3d6 at 5th
  const sneak = (st) => comps(st).find(c => c.label === 'Sneak Attack');
  test('a rapier hit with an ally beside the target adds 3d6', () => {
    const s = sneak(attack(world({ attacker: rogue(), ally: true }), { weaponId: 'w2' }));
    assert.ok(s, 'no Sneak Attack component');
    assert.equal(s.dice.length, 3);
    assert.ok(s.dice.every(d => d.sides === 6));
  });
  test('not without an ally or advantage', () => {
    assert.equal(sneak(attack(world({ attacker: rogue() }), { weaponId: 'w2' })), undefined);
  });
  test('not with a weapon that is neither finesse nor ranged', () => {
    assert.equal(sneak(attack(world({ attacker: rogue(), ally: true }), { weaponId: 'w1' })), undefined);
  });
  test('not on a miss', () => {
    assert.equal(sneak(attack(world({ attacker: rogue(), ally: true }), { weaponId: 'w2', d20: 1 })), undefined);
  });
  test('a crit doubles the Sneak Attack dice too', () => {
    const s = sneak(attack(world({ attacker: rogue(), ally: true }), { weaponId: 'w2', d20: 20 }));
    assert.equal(s.dice.length, 6);
  });
  test('once per turn in combat: the second hit that turn gets none, the next turn gets it again', () => {
    let st = attack(world({ attacker: rogue(), ally: true, combat: true }), { weaponId: 'w2' });
    assert.ok(sneak(st), 'fixture: the first hit had none');
    st = attack(fresh(st), { weaponId: 'w2' });
    assert.equal(sneak(st), undefined, 'Sneak Attack twice in one turn');
    st = A.reducer(fresh(st), { type: 'INIT_ADVANCE' });                 // the orc's turn
    st = attack(fresh(st), { weaponId: 'w2' });                          // e.g. a reaction attack
    assert.ok(sneak(st), 'once per TURN: another creature\'s turn is a new turn');
  });
  test('a fighter has none', () => {
    assert.equal(sneak(attack(world({ ally: true }), { weaponId: 'w2' })), undefined);
  });
});
