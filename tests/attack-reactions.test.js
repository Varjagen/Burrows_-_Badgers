'use strict';
// ============================================================================
// STUNNING STRIKE, UNCANNY DODGE, DEFLECT MISSILES (v26.25)
// ----------------------------------------------------------------------------
// Three features used on an attack as it resolves. Uncanny Dodge (Rogue 5),
// Deflect Missiles (Monk 3) and Stunning Strike (Monk 5) were missing from the
// class tables altogether, and the attack cinematic had no way to change the
// damage it dealt or to stun its target. A "stunned until the end of your next
// turn" also needed a clock: conditions now carry timers that count their
// source's turn ends. (CONTRACT 11jt)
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
const pc = (cls, level, o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 60, max: 60 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 16, con: 12, int: 10, wis: 14, cha: 10 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], weaponProfs: { simple: true, martial: true }, weapons: [SWORD], ...o }, { level });
const orc = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 100, max: 100 },
  stats: { str: 16, dex: 10, con: 10 }, ac: 5, economy: A.baseEconomy(), weaponProfs: { simple: true, martial: true }, weapons: [SWORD, BOW], ...o });

const world = (p, { o = orc(), combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, o };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = combat ? { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const strike = (st, attackerId, targetId, weaponId, d20 = 15) => A.reducer({ ...st, activeAttack: null }, { type: 'WEAPON_ATTACK', rng: () => 0.999,
  request: { attackerId, targetId, weaponId, isDM: true, d20a: d20, d20b: d20 } });
const use = (st, feature, r = 0) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature, rng: () => r });
const offered = (st, side) => plain(get('attackFeatureOptions')(st, st.activeAttack, side)).map(o => o.key);
const ki = (st) => A.featureUsesLeft(st.entities.p, 'ki');
const stunned = (st) => (st.entities.o.conditions || []).includes('Stunned');
const last = (st) => st.chat.at(-1).text;
const U = '__unarmed';

describe('In the class tables', () => {
  const has = (e, id) => get('hasPaladinFeature')(e, id);
  test('Monk 3 Deflect Missiles, Monk 5 Stunning Strike, Rogue 5 Uncanny Dodge', () => {
    assert.equal(has(pc('Monk', 3), 'monk:deflect-missiles'), true);
    assert.equal(has(pc('Monk', 4), 'monk:stunning-strike'), false);
    assert.equal(has(pc('Monk', 5), 'monk:stunning-strike'), true);
    assert.equal(has(pc('Rogue', 4), 'rogue:uncanny-dodge'), false);
    assert.equal(has(pc('Rogue', 5), 'rogue:uncanny-dodge'), true);
  });
});

describe('Stunning Strike', () => {
  const monkHit = (o) => strike(world(pc('Monk', 5), o), 'p', 'o', U);
  test('offered after a melee hit with its DC (8 + proficiency + WIS)', () => {
    const st = monkHit();
    assert.deepEqual(offered(st, 'attacker'), ['stunningStrike']);
    assert.equal(get('kiSaveDc')(st.entities.p), 13);
  });
  test('a failed CON save stuns; the ki is spent', () => {
    const st = use(monkHit(), 'stunningStrike', 0);
    assert.equal(stunned(st), true);
    assert.equal(ki(st), 4);
    assert.equal(st.activeAttack.stunningStrike.applied, true);
    assert.match(last(st), /Stunning Strike: Orc rolls CON \d+ vs DC 13 and fails: stunned/);
  });
  test('a successful save resists, and the ki is still spent', () => {
    const st = use(monkHit(), 'stunningStrike', 0.999);
    assert.equal(stunned(st), false);
    assert.equal(ki(st), 4);
    assert.match(last(st), /and resists/);
  });
  test('a creature immune to being stunned is not stunned', () => {
    const st = use(monkHit({ o: orc({ conditionImmunities: ['Stunned'] }) }), 'stunningStrike', 0);
    assert.equal(stunned(st), false);
    assert.match(last(st), /fails, but is not stunned \(.*immune/i);
  });
  test('not on a miss, a ranged hit, without ki, or twice on one hit', () => {
    assert.deepEqual(offered(strike(world(pc('Monk', 5)), 'p', 'o', U, 1), 'attacker'), []);
    assert.deepEqual(offered(strike(world(pc('Monk', 5, { weapons: [BOW] })), 'p', 'o', 'bow'), 'attacker'), []);
    const dry = pc('Monk', 5);
    const noKi = { ...dry, featureUses: { ...dry.featureUses, ki: { ...dry.featureUses.ki, used: 5 } } };
    assert.deepEqual(offered(strike(world(noKi), 'p', 'o', U), 'attacker'), []);
    const twice = use(use(monkHit(), 'stunningStrike', 0.999), 'stunningStrike', 0);
    assert.equal(ki(twice), 4);
    assert.match(last(twice), /already used on this hit/);
  });
  test('the stun lasts until the end of the monk\'s NEXT turn', () => {
    let st = use(monkHit(), 'stunningStrike', 0);       // on the monk's turn
    const adv = (x) => A.reducer({ ...x, activeAttack: null }, { type: 'INIT_ADVANCE' });
    st = adv(st);                                         // the monk's turn ends
    assert.equal(stunned(st), true, 'it ended at the end of THIS turn');
    st = adv(st);                                         // the orc's turn ends
    assert.equal(stunned(st), true);
    st = adv(st);                                         // the monk's next turn ends
    assert.equal(stunned(st), false, 'it never ended');
    assert.match(st.chat.map(m => m.text).join('\n'), /Orc: Stunned ends \(Stunning Strike is over\)/);
  });
});

describe('Uncanny Dodge', () => {
  const orcHitsRogue = (p = pc('Rogue', 5)) => strike(world(p), 'o', 'p', 'ls');
  test('the rogue halves the hit with its reaction', () => {
    const st = orcHitsRogue();
    assert.deepEqual(offered(st, 'target'), ['uncannyDodge']);
    const out = use(st, 'uncannyDodge');
    assert.equal(out.entities.p.economy.reaction, true);
    assert.equal(get('attackReactionTotal')(out.activeAttack, 15), 7);
    assert.deepEqual(offered(out, 'target'), [], 'a second reaction');
  });
  test('once per attack outside combat too, where reactions are not counted', () => {
    const out = use(strike(world(pc('Rogue', 5), { combat: false }), 'o', 'p', 'ls'), 'uncannyDodge');
    assert.equal(out.activeAttack.reaction.halve, true);
    assert.deepEqual(offered(out, 'target'), []);
  });
  test('not when blinded to the attacker, without a reaction, or on a miss', () => {
    assert.deepEqual(offered(orcHitsRogue(pc('Rogue', 5, { conditions: ['Blinded'] })), 'target'), []);
    assert.deepEqual(offered(orcHitsRogue(pc('Rogue', 5, { economy: { ...A.baseEconomy(), reaction: true } })), 'target'), []);
    assert.deepEqual(offered(strike(world(pc('Rogue', 5)), 'o', 'p', 'ls', 1), 'target'), []);
    assert.deepEqual(offered(orcHitsRogue(pc('Rogue', 4)), 'target'), []);
  });
});

describe('Deflect Missiles', () => {
  test('a ranged weapon hit is reduced by 1d10 + DEX + monk level', () => {
    const st = use(strike(world(pc('Monk', 3)), 'o', 'p', 'bow'), 'deflectMissiles', 0.999);
    assert.equal(st.activeAttack.reaction.reduce, 10 + 3 + 3);
    assert.equal(get('attackReactionTotal')(st.activeAttack, 12), 0);
    assert.equal(get('attackReactionTotal')(st.activeAttack, 20), 4);
  });
  test('not against a melee hit', () => {
    assert.deepEqual(offered(strike(world(pc('Monk', 3)), 'o', 'p', 'ls'), 'target'), []);
  });
});

describe('Through the cinematic and the host', () => {
  const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
  test('the DM uses Uncanny Dodge on the cinematic, and the rogue takes half', () => {
    const initial = strike(world(pc('Rogue', 5)), 'o', 'p', 'ls');     // 1d8 rolls 8, +3: 11
    let latest = initial;
    let used = false;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 14; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const ud = b.find(x => /Uncanny Dodge/.test(label(x)));
        if (ud && !used) { used = true; H.act(() => ud.props.onClick()); continue; }
        const ap = b.find(x => /^Apply/.test(label(x).trim()));
        if (ap && used) { H.act(() => ap.props.onClick()); break; }
        const r = b.find(x => /Roll to hit|Roll damage/.test(label(x)));
        if (r) H.act(() => r.props.onClick());
      }
      tree.unmount();
    });
    assert.ok(used, 'no Uncanny Dodge button');
    assert.equal(60 - latest.entities.p.hp.current, 5);
  });
  test('the host accepts a player\'s feature only for the side they control', () => {
    const st = strike(world(pc('Rogue', 5)), 'o', 'p', 'ls');
    const f = get('hostAttackFeatureActionFor');
    assert.deepEqual(plain(f(st, 'pp', { attackId: st.activeAttack.id, feature: 'uncannyDodge' })),
      { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'uncannyDodge' });
    assert.equal(f(st, 'pp', { attackId: st.activeAttack.id, feature: 'stunningStrike' }), null, 'the target used the attacker\'s feature');
    assert.equal(f(st, 'other', { attackId: st.activeAttack.id, feature: 'uncannyDodge' }), null);
  });
});

describe('Catching a deflected missile and throwing it back (v26.58)', () => {
  // A monk who reduces a missile's damage to 0 catches it, and can spend 1 ki
  // to throw it back as a monk-weapon attack (range 20/60). Nothing caught or
  // threw it; the deflection simply ended. (CONTRACT 11la)
  const deflected = (r = 0.999, p = pc('Monk', 3), x = 50) => {
    const w = world(p); w.tokens.to.x = x;
    return use(strike(w, 'o', 'p', 'bow'), 'deflectMissiles', r);
  };
  const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
  const throwBack = (st, rng) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'deflectThrow', rng });
  test('a deflection to nothing catches it, and the throw is offered', () => {
    const st = deflected();
    assert.equal(st.activeAttack.reaction.caught, true);
    assert.match(last(st), /to nothing - and catches it/);
    assert.deepEqual(offered(st, 'target'), ['deflectThrow']);
  });
  test('no catch when damage gets through, or with no free hand', () => {
    const partial = deflected(0);
    assert.equal(partial.activeAttack.reaction.caught, false);
    assert.deepEqual(offered(partial, 'target'), []);
    const full = deflected(0.999, pc('Monk', 3, { freeHands: 0 }));
    assert.equal(full.activeAttack.reaction.caught, false);
    assert.deepEqual(offered(full, 'target'), []);
  });
  test('the throw spends 1 ki and deals the Martial Arts die + modifier to the attacker', () => {
    const st = deflected();
    const out = throwBack(st, seq(0.5, 0.999));                // d20 11, d4 4
    assert.equal(ki(out), ki(st) - 1);
    assert.equal(st.entities.o.hp.current - out.entities.o.hp.current, 4 + 3);
    assert.match(last(out), /Pell throws the missile back at Orc: 16 vs AC 5 - hits for 7 piercing \(1d4 4 \+ 3\)/);
    assert.equal(out.activeAttack.reaction.thrown, true);
    assert.deepEqual(offered(out, 'target'), [], 'thrown twice');
    assert.equal(throwBack(out, () => 0.5).entities.o.hp.current, out.entities.o.hp.current);
  });
  test('a miss spends the ki and deals nothing', () => {
    const st = deflected(0.999, pc('Monk', 3), 50);
    const out = throwBack({ ...st, entities: { ...st.entities, o: { ...st.entities.o, ac: 30 } } }, () => 0.5);
    assert.equal(ki(out), ki(st) - 1);
    assert.equal(out.entities.o.hp.current, 100);
    assert.match(last(out), /- misses\./);
  });
  test('beyond 20 ft at disadvantage; beyond 60 ft not at all', () => {
    const near = throwBack(deflected(0.999, pc('Monk', 3), 250), seq(0.999, 0, 0.5));
    assert.match(last(near), /: 25 vs AC/, 'normal range took the lower die');
    const far = throwBack(deflected(0.999, pc('Monk', 3), 300), seq(0.999, 0, 0.5));
    assert.match(last(far), /: 6 vs AC 5/, 'long range did not take the lower die');
    const tooFar = deflected(0.999, pc('Monk', 3), 700);
    assert.deepEqual(offered(tooFar, 'target'), []);
    assert.match(get('attackFeatureCheck')(tooFar, tooFar.activeAttack, 'deflectThrow').reason, /beyond 60 ft/);
  });
  test('no ki, no throw', () => {
    const st = deflected();
    const p = st.entities.p;
    const spent = { ...st, entities: { ...st.entities, p: { ...p, featureUses: { ...(p.featureUses || {}), ki: { ...(p.featureUses?.ki || {}), used: 99 } } } } };
    if (ki(spent) === 0) assert.deepEqual(offered(spent, 'target'), []);
    else assert.fail('could not spend the ki in the fixture');
  });
  test('on the cinematic: Deflect Missiles, then Throw it back (1 ki)', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const initial = strike(world(pc('Monk', 3)), 'o', 'p', 'bow');
    let latest = initial;
    const clicked = [];
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: (a) => d({ ...a, rng: a.rng || (() => 0.999) }), isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 16; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const pick = (re) => b.find(x => re.test(label(x)));
        const dm = pick(/Deflect Missiles/); const tb = pick(/Throw it back \(1 ki\)/);
        if (dm && !clicked.includes('dm')) { clicked.push('dm'); H.act(() => dm.props.onClick()); continue; }
        if (tb && !clicked.includes('tb')) { clicked.push('tb'); H.act(() => tb.props.onClick()); continue; }
        const r = pick(/Roll to hit|Roll damage/);
        if (r) H.act(() => r.props.onClick());
        else if (clicked.includes('tb')) break;
      }
      tree.unmount();
    });
    assert.deepEqual(clicked, ['dm', 'tb']);
    assert.ok(latest.entities.o.hp.current < 100, 'the throw did not land');
  });
  test('the host routes it only for the monk\'s owner', () => {
    const st = deflected();
    const f = get('hostAttackFeatureActionFor');
    assert.equal(f(st, 'pp', { attackId: st.activeAttack.id, feature: 'deflectThrow' })?.feature, 'deflectThrow');
    assert.equal(f(st, 'other', { attackId: st.activeAttack.id, feature: 'deflectThrow' }), null);
  });
});

describe('Stunning Strike against Legendary Resistance (v26.47)', () => {
  // The stun waited on nobody: a dragon was stunned on a failed save it could
  // have chosen to succeed. It now waits on the DM's ruling. (CONTRACT 11kp)
  const boss = () => orc({ legendaryResistances: { max: 3, used: 0 } });
  const hit = () => strike(world(pc('Monk', 5), { o: boss() }), 'p', 'o', U);
  const decide = (st, use) => A.reducer(st, { type: 'LEGENDARY_RESISTANCE_DECIDE', id: st.pendingLegendaryResistance[0].id, use });
  test('the failure waits: not stunned yet, a ruling pending, the ki spent', () => {
    const st = use(hit(), 'stunningStrike', 0);
    assert.equal(stunned(st), false);
    assert.equal(st.pendingLegendaryResistance.length, 1);
    assert.equal(st.activeAttack.stunningStrike.pending, true);
    assert.equal(ki(st), 4);
  });
  test('resisting: not stunned, one use spent', () => {
    const st = decide(use(hit(), 'stunningStrike', 0), true);
    assert.equal(stunned(st), false);
    assert.equal(st.entities.o.legendaryResistances.used, 1);
    assert.equal(st.activeAttack.stunningStrike.pending, false);
    assert.equal(st.activeAttack.stunningStrike.resisted, true);
  });
  test('declining: stunned, with its timer', () => {
    const st = decide(use(hit(), 'stunningStrike', 0), false);
    assert.equal(stunned(st), true);
    assert.ok((st.entities.o.conditionTimers || []).some(t => t.condition === 'Stunned' && t.label === 'Stunning Strike'));
    assert.equal(st.activeAttack.stunningStrike.applied, true);
  });
  test('with no uses left the stun lands at once', () => {
    const st = use(strike(world(pc('Monk', 5), { o: orc({ legendaryResistances: { max: 3, used: 3 } }) }), 'p', 'o', U), 'stunningStrike', 0);
    assert.equal(stunned(st), true);
    assert.equal((st.pendingLegendaryResistance || []).length, 0);
  });
});
