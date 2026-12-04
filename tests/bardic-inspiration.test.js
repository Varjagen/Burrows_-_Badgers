'use strict';
// ============================================================================
// BARDIC INSPIRATION IS GIVEN, HELD AND SPENT (v26.24)
// ----------------------------------------------------------------------------
// The drawer's Bardic Inspiration spent a use and logged "give the die to a
// creature within 60 feet". Nobody got a die. Now the bard names a creature
// (a bonus action), which holds one die for 10 minutes and may add it to one
// ability check, attack roll or saving throw - after seeing the d20.
//
// Roll modifiers that the holder must choose (opt-in) were collected by the
// attack and save resolvers as if they were automatic. Nothing opt-in reached
// those kinds before, so it did not show; Bardic Inspiration would have been
// spent on the next attack whether wanted or not. (CONTRACT 11js)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const bard = (level = 5, o = {}) => A.applyLevelUp({ id: 'b', name: 'Lute', type: 'PC', class: 'Bard', level: level - 1, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 10, dex: 12, con: 12, int: 10, wis: 10, cha: 16 }, economy: A.baseEconomy(),
  items: [], spellbook: [], sizeCategory: 'Medium', ...o }, { level });
const fighter = (o = {}) => ({ id: 'f', name: 'Fen', type: 'PC', class: 'Fighter', level: 1, conditions: [], hp: { current: 30, max: 30 },
  stats: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 10 }, weaponProfs: { simple: true, martial: true }, weapons: [SWORD],
  economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });

const world = ({ b = bard(), f = fighter(), fx = 50, combat = true, orcAc = 20 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { b, f, o: { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 50, max: 50 }, stats: {}, ac: orcAc, economy: A.baseEconomy() } };
  st.tokens = { tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 0, y: 0 }, tf: { id: 'tf', entityId: 'f', mapId: 'm', x: fx, y: 0 },
    to: { id: 'to', entityId: 'o', mapId: 'm', x: fx + 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.claims = { pb: { pc: 'b', familiars: [], playerName: 'B' }, pf: { pc: 'f', familiars: [], playerName: 'F' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'b' }, { entityId: 'f' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const inspire = (st, targetId = 'f') => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'b', actionId: 'bardicInspiration', isDM: true, details: { targetId } });
const held = (st, id = 'f') => get('bardicInspirationOf')(st, id);
const uses = (st) => A.featureUsesLeft(st.entities.b, 'bardicInspiration');
const last = (st) => st.chat.at(-1).text;
const swing = (st, d20 = 12) => A.reducer(st, { type: 'WEAPON_ATTACK', rng: () => 0.5,
  request: { attackerId: 'f', targetId: 'o', weaponId: 'ls', isDM: true, d20a: d20, d20b: d20 } });

describe('Giving it', () => {
  test('the die grows with the bard: d6, d8 at 5, d10 at 10, d12 at 15', () => {
    assert.deepEqual([1, 4, 5, 9, 10, 14, 15, 20].map(l => get('bardicDieOf')(bard(l))), [6, 6, 8, 8, 10, 10, 12, 12]);
  });
  test('a bonus action and a use; the ally holds a d8', () => {
    const st = inspire(world());
    const m = held(st);
    assert.ok(m, 'nobody holds a die');
    assert.equal(m.effect.dice.sides, 8);
    assert.equal(uses(st), 2);
    assert.equal(st.entities.b.economy.bonus, true);
    assert.equal(st.entities.b.economy.action, false);
    assert.match(last(st), /Lute inspires Fen: a d8 .* \(2 uses left\)/);
  });
  describe('is refused, spending nothing', () => {
    const refused = (st, why, target = 'f') => {
      const out = inspire(st, target);
      assert.match(last(out), why);
      assert.equal(uses(out), uses(st));
      assert.equal(out.entities.b.economy.bonus, false);
    };
    test('yourself', () => refused(world(), /cannot inspire yourself/, 'b'));
    test('beyond 60 ft', () => refused(world({ fx: 700 }), /Fen is out of range/));
    test('a creature that cannot hear', () => refused(world({ f: fighter({ conditions: ['Deafened'] }) }), /cannot hear you/));
    test('a creature that already holds one', () => {
      const st = { ...inspire(world()), entities: { ...inspire(world()).entities, b: { ...inspire(world()).entities.b, economy: A.baseEconomy() } } };
      refused(st, /already has a Bardic Inspiration die/);
    });
    test('no uses left', () => {
      const b = bard();
      refused(world({ b: { ...b, featureUses: { ...b.featureUses, bardicInspiration: { ...b.featureUses.bardicInspiration, used: 3 } } } }), /no Bardic Inspiration left/);
    });
  });
  test('the drawer opens the form, which offers allies', () => {
    const wf = get('workflowForOption')(world(), { id: 'feature:bardicInspiration' }, { entityId: 'b' });
    assert.deepEqual(plain(wf), { flow: 'standard', props: { actionId: 'bardicInspiration' } });
  });
  test('it lasts 10 minutes', () => {
    const st = inspire(world());
    assert.ok(held(get('tickRollModifiers')(st, 101)));
    assert.equal(held(get('tickRollModifiers')(st, 102)), null);
  });
});

describe('Holding it: offered, never spent for you', () => {
  test('offered on the ally\'s checks and saves', () => {
    const st = inspire(world());
    const opts = A.rollOptionsFor(st, 'f');
    const offered = (id) => plain(opts.find(o => o.id === id).offered.map(x => x.label));
    assert.deepEqual(offered('check:str'), ['Bardic Inspiration (d8)']);
    assert.deepEqual(offered('save:wis'), ['Bardic Inspiration (d8)']);
  });
  test('a check adds the die only when taken', () => {
    const st = inspire(world());
    const opt = A.rollOptionsFor(st, 'f').find(o => o.id === 'save:wis');
    const plainRoll = A.performRoll(st, 'f', opt, { rng: () => 0.5 });
    const withIt = A.performRoll(st, 'f', opt, { rng: () => 0.5, accepted: [held(st).id] });
    assert.equal(withIt.total - plainRoll.total, 5, 'd8 at 0.5 rolls 5');
  });
  test('an attack or a save the resolver makes does not spend it on its own', () => {
    const st = inspire(world());
    const out = swing(st);
    assert.ok(held(out), 'the attack used up the inspiration');
    assert.equal((out.activeAttack.toHit), A.weaponAttackBonus(st.entities.f, SWORD).bonus);
    const save = get('resolveSaveWithConditions')(st, 'f', { ability: 'wis', dc: 10, d20a: 10, d20b: 10 });
    const bare = get('resolveSaveWithConditions')(world(), 'f', { ability: 'wis', dc: 10, d20a: 10, d20b: 10 });
    assert.equal(save.total, bare.total);
  });
});

describe('Spending it after the d20', () => {
  const missed = () => swing(inspire(world()));          // 12 + 5 = 17 vs AC 20
  const use = (st, side = 'attack', r = 0.999) => A.reducer(st, { type: 'ATTACK_INSPIRE', attackId: st.activeAttack.id, side, rng: () => r });
  test('on a missed attack: the die is added, and an 8 turns it into a hit', () => {
    const st = missed();
    assert.equal(st.activeAttack.hit, false, 'fixture: the attack hit');
    const out = use(st);
    assert.equal(out.activeAttack.hit, true);
    assert.deepEqual(plain(out.activeAttack.inspiration), { sides: 8, result: 8 });
    assert.equal(held(out), null, 'the die was not spent');
    assert.match(last(out), /Fen adds Bardic Inspiration: d8 rolls 8, and the attack hits/);
  });
  test('a low roll still misses, and the die is gone', () => {
    const out = use(missed(), 'attack', 0);
    assert.equal(out.activeAttack.hit, false);
    assert.equal(held(out), null);
  });
  test('not on a hit, not twice, not without a die', () => {
    const hitSt = swing(inspire(world({ orcAc: 5 })));
    assert.equal(use(hitSt).activeAttack.inspiration, undefined);
    const once = use(missed(), 'attack', 0);
    assert.equal(use(once).activeAttack.inspiration.result, 1);
    assert.equal(use(swing(world())).activeAttack.inspiration, undefined);
  });
  test('on a failed save the target holds the die for: a failure can become a success', () => {
    let st = inspire(world());
    st = { ...st, activeAttack: { id: 'a1', attackerId: 'o', targetId: 'f', attackerName: 'Orc', targetName: 'Fen',
      effect: { save: { ability: 'WIS', dc: 15 } }, components: [], saveResult: { ability: 'WIS', dc: 15, roll: 9, mod: 0, total: 9, success: false } } };
    const out = use(st, 'save');
    assert.equal(out.activeAttack.saveResult.total, 17);
    assert.equal(out.activeAttack.saveResult.success, true);
    const auto = { ...st, activeAttack: { ...st.activeAttack, saveResult: { ...st.activeAttack.saveResult, auto: 'fail' } } };
    assert.equal(use(auto, 'save').activeAttack.saveResult.inspiration, undefined, 'an automatic failure was rescued');
  });
  test('the host takes a player\'s choice only for their own creature', () => {
    const st = missed();
    const f = get('hostInspireActionFor');
    assert.deepEqual(plain(f(st, 'pf', { attackId: st.activeAttack.id, side: 'attack' })), { type: 'ATTACK_INSPIRE', attackId: st.activeAttack.id, side: 'attack' });
    assert.equal(f(st, 'pb', { attackId: st.activeAttack.id, side: 'attack' }), null);
    assert.equal(f(st, 'pf', { attackId: st.activeAttack.id, side: 'save' }), null, 'the attacker spent the target\'s die');
  });
  test('the cinematic offers it on the miss, and pressing it lands the hit', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const initial = missed();
    let latest = initial;
    let pressed = false;
    const Host = () => {
      const [s, d] = React.useReducer((x, a) => A.reducer(x, a.type === 'ATTACK_INSPIRE' ? { ...a, rng: () => 0.999 } : a), initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 10 && !pressed; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const insp = b.find(x => /Add Bardic Inspiration \(d8\)/.test(label(x)));
        if (insp) { H.act(() => insp.props.onClick()); pressed = true; break; }
        const r = b.find(x => /Roll to hit/.test(label(x)));
        if (r) H.act(() => r.props.onClick());
      }
      tree.unmount();
    });
    assert.ok(pressed, 'the cinematic never offered the die');
    assert.equal(latest.activeAttack.hit, true);
  });
});
