'use strict';
// ============================================================================
// DIVINE SMITE (v26.23)
// ----------------------------------------------------------------------------
// Paladin 2's Divine Smite and Paladin 11's Improved Divine Smite were
// descriptions and nothing else. A paladin's hit now offers the smite on the
// attack's cinematic, the host spends the slot and rolls the radiant dice
// into the attack, and Improved Divine Smite adds its 1d8 to every melee hit.
//
// Found on the way: the attack-flow cinematic never marked an attack melee,
// so the nonlethal knock-out was never offered for one. (CONTRACT 11jr)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'bow', name: 'Longbow', category: 'martial', kind: 'ranged', range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const JAVELIN = { id: 'jv', name: 'Javelin', category: 'simple', kind: 'melee', reach: 5, properties: { thrown: true }, thrownRange: { normal: 30, long: 120 }, damage: { count: 1, sides: 6, type: 'Piercing' } };
const paladin = (level = 2, o = {}) => A.applyLevelUp({ id: 'p', name: 'Aria', type: 'PC', class: 'Paladin', level: level - 1, conditions: [],
  hp: { current: 60, max: 60 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 16, dex: 10, con: 14, int: 8, wis: 10, cha: 16 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], spellSlotsUsed: {}, weaponProfs: { simple: true, martial: true },
  weapons: [SWORD, BOW, JAVELIN], ...o }, { level });

const world = (p = paladin(), target = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, t: { id: 't', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 200, max: 200 }, stats: {}, ac: 5, economy: A.baseEconomy(), ...target } };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.claims = { peer1: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const hit = (st, weaponId = 'ls', d20 = 15, extra = {}) => A.reducer(st, { type: 'WEAPON_ATTACK', rng: () => 0.999,
  request: { attackerId: 'p', targetId: 't', weaponId, isDM: true, d20a: d20, d20b: d20, ...extra } });
const smite = (st, level = 1, rng = () => 0.999) => A.reducer(st, { type: 'ATTACK_SMITE', attackId: st.activeAttack.id, level, rng });
const opts = (st) => plain(get('smiteOptionsFor')(st, st.activeAttack));
const smiteComp = (st) => plain(st.activeAttack.components).find(c => c.label === 'Divine Smite');
const slotsUsed = (st, l) => Number((st.entities.p.spellSlotsUsed || {})[l]) || 0;
const last = (st) => st.chat.at(-1).text;

describe('Divine Smite', () => {
  test('on a melee hit, the slots the paladin has are offered with their dice', () => {
    const o = opts(hit(world()));
    assert.equal(o.ok, true, o.reason);
    assert.deepEqual(o.levels, [{ level: 1, left: 2, dice: 2 }]);
  });
  test('smiting spends the slot and adds 2d8 radiant as a component of its own', () => {
    const st = smite(hit(world()));
    const c = smiteComp(st);
    assert.ok(c, 'no smite component');
    assert.equal(c.type, 'Radiant');
    assert.equal(c.dice.length, 2);
    assert.equal(c.diceSum, 16);
    assert.equal(slotsUsed(st, 1), 1);
    assert.match(last(st), /smites Orc with a level 1 slot: 2d8 radiant \(1 level 1 slot left\)/);
  });
  test('once per attack', () => {
    const st = smite(smite(hit(world())));
    assert.equal(slotsUsed(st, 1), 1);
    assert.equal(plain(st.activeAttack.components).filter(c => c.label === 'Divine Smite').length, 1);
    assert.match(last(st), /already smitten/);
  });
  test('higher slots add a die each, to 5d8; an undead or a fiend adds one more', () => {
    const n = get('smiteDiceCount');
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(l => n(l, {})), [2, 3, 4, 5, 5, 5]);
    assert.equal(n(1, { creatureType: 'Undead' }), 3);
    assert.equal(n(4, { creatureType: 'Fiend (demon)' }), 6);
    assert.equal(smiteComp(smite(hit(world(paladin(), { creatureType: 'Undead' })))).dice.length, 3);
  });
  test('a critical hit doubles the smite dice', () => {
    assert.equal(smiteComp(smite(hit(world(), 'ls', 20))).dice.length, 4);
  });
  test('not on a miss, a bow shot, a thrown javelin, without the feature, or without a slot', () => {
    assert.match(opts(hit(world(), 'ls', 1)).reason, /only on a hit/);
    assert.match(opts(hit(world(), 'bow')).reason, /melee weapon attack/);
    assert.match(opts(hit(world(), 'jv', 15, { thrown: true })).reason, /melee weapon attack/);
    assert.match(opts(hit(world(paladin(1)))).reason, /no Divine Smite/);
    assert.match(opts(hit(world(paladin(2, { spellSlotsUsed: { 1: 2 } })))).reason, /no spell slots left/);
    const refused = smite(hit(world(), 'ls', 1));
    assert.equal(slotsUsed(refused, 1), 0);
    assert.match(last(refused), /cannot smite: only on a hit/);
  });
});

describe('Improved Divine Smite (Paladin 11)', () => {
  const ids = (st) => plain(st.activeAttack.components).map(c => c.label);
  test('every melee weapon hit adds 1d8 radiant', () => {
    const c = plain(hit(world(paladin(11))).activeAttack.components).find(x => x.label === 'Improved Divine Smite');
    assert.ok(c, 'no Improved Divine Smite component');
    assert.equal(c.type, 'Radiant');
    assert.equal(c.dice.length, 1);
  });
  test('not at 10th level, not on a bow shot, not on a miss', () => {
    assert.ok(!ids(hit(world(paladin(10)))).includes('Improved Divine Smite'));
    assert.ok(!ids(hit(world(paladin(11)), 'bow')).includes('Improved Divine Smite'));
    assert.ok(!ids(hit(world(paladin(11)), 'ls', 1)).includes('Improved Divine Smite'));
  });
});

describe('Melee is marked', () => {
  test('a sword hit is melee and may knock out; a bow shot is ranged and may not', () => {
    const sword = hit(world()).activeAttack;
    assert.equal(sword.melee, true);
    assert.equal(get('attackAllowsNonlethal')(sword), true, 'the knock-out was never offered');
    const bow = hit(world(), 'bow').activeAttack;
    assert.equal(bow.ranged, true);
    assert.equal(get('attackAllowsNonlethal')(bow), false);
  });
});

describe('Through the cinematic', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  const run = ({ target = {}, isDM = true, sender = null } = {}) => {
    const first = hit(world(paladin(), target));
    // a player's "Roll to hit" is a message to the host; start revealed
    const initial = isDM ? first : { ...first, activeAttack: { ...first.activeAttack, rolled: true } };
    let latest = initial;
    let smited = false;
    const Host = () => {
      const [s, d] = React.useReducer((st, a) => A.reducer(st, a.type === 'ATTACK_SMITE' ? { ...a, rng: () => 0.999 } : a), initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM, myPeerId: isDM ? 'dm' : 'peer1',
        playerActionSender: sender });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 14; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const sm = b.find(x => /Level 1 slot: 2d8/.test(label(x)));
        if (sm && !smited) { smited = true; H.act(() => sm.props.onClick()); continue; }
        const ap = b.find(x => /^Apply/.test(label(x).trim()));
        if (ap && smited) { H.act(() => ap.props.onClick()); break; }
        const r = b.find(x => /Roll to hit|Roll damage/.test(label(x)));
        if (r) H.act(() => r.props.onClick());
        if (!isDM && smited) break;
      }
      tree.unmount();
    });
    return { latest, smited };
  };
  test('the DM smites from the cinematic, and the hit deals the weapon and the radiant', () => {
    const { latest, smited } = run();
    assert.ok(smited, 'no smite button on the cinematic');
    assert.equal(200 - latest.entities.t.hp.current, 8 + 3 + 16);
  });
  test('a radiant-resistant target halves the smite (the new type gets its resistance pre-set)', () => {
    const { latest } = run({ target: { resist: ['radiant'] } });
    assert.equal(200 - latest.entities.t.hp.current, 8 + 3 + 8);
  });
  test('the paladin\'s player sends the choice to the host', () => {
    const sent = [];
    const { smited } = run({ isDM: false, sender: (m) => sent.push(m) });
    assert.ok(smited, 'the owner was not offered the smite');
    assert.deepEqual(plain(sent.find(m => m.type === 'attack_smite')), { type: 'attack_smite', attackId: sent.find(m => m.type === 'attack_smite').attackId, level: 1 });
  });
});

describe('The host checks a player\'s smite', () => {
  test('only the attacker\'s owner, only on the live attack', () => {
    const st = hit(world());
    st.claims = { ...st.claims, peer2: { pc: 't', familiars: [], playerName: 'Q' } };
    const f = get('hostSmiteActionFor');
    assert.deepEqual(plain(f(st, 'peer1', { attackId: st.activeAttack.id, level: 1 })), { type: 'ATTACK_SMITE', attackId: st.activeAttack.id, level: 1 });
    assert.equal(f(st, 'peer2', { attackId: st.activeAttack.id, level: 1 }), null, 'another player smote with the paladin');
    assert.equal(f(st, 'peer1', { attackId: 'old', level: 1 }), null);
  });
});
