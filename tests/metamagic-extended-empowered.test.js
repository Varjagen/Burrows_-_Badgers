'use strict';
// ============================================================================
// EXTENDED AND EMPOWERED SPELL (v26.59)
// ----------------------------------------------------------------------------
// The last two Metamagic options were the table's to adjudicate. Extended
// Spell doubles every timer the spell carries (a condition's turns, a roll
// modifier's rounds, a lingering zone, a summon, hours), to 24 hours at most,
// for spells of a minute or longer. Empowered Spell is offered on the attack
// screen once the damage is rolled: 1 sorcery point rerolls the lowest damage
// dice, up to the Charisma modifier, and covers every target of the same
// cast. (CONTRACT 11lb)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const React = H.React;
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const BASE = { level: 1, prepared: true, targets: 1, range: 60, castingTime: { type: 'action', amount: 1, unit: 'action' },
  components: { verbal: true, somatic: true, material: false }, dmg: { on: false, parts: [] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const BOLT = { ...BASE, id: 'bolt', name: 'Bolt', dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 0, type: 'Force' }] } };
const BLESSY = { ...BASE, id: 'blessy', name: 'Blessy', concentration: true,
  modifiers: [{ applies: { kind: 'attack' }, effect: { type: 'die', dice: { count: 1, sides: 4 } }, expiresIn: 10 }] };
const HOLD = { ...BASE, id: 'hold', name: 'Hold', effect: { on: true, condition: 'Restrained', ability: 'wis', turns: 10 } };
const BRIEF = { ...BASE, id: 'brief', name: 'Brief', effect: { on: true, condition: 'Restrained', ability: 'wis', turns: 3 } };
const BURN = { ...BASE, id: 'burn', name: 'Burn', targets: 2, dmg: { on: true, parts: [{ count: 4, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', half: true } } };
const sorc = (o = {}) => A.applyLevelUp({ id: 's', name: 'Sol', type: 'PC', class: 'Sorcerer', level: 2, conditions: [],
  hp: { current: 20, max: 20 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [BOLT, BLESSY, HOLD, BRIEF, BURN],
  spellSlotsUsed: {}, faction: 'party',
  featureChoices: { metamagic1: ['Extended Spell', 'Empowered Spell'] }, ...o }, { level: 3 });
const M = (id, x) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 60, max: 60 }, ac: 5, stats: {}, economy: A.baseEconomy(), _x: x });
const world = (s = sorc()) => {
  const st = A.migrateState(A.makeDefaultState());
  const foes = [M('a', 50), M('b', 100)];
  st.entities = { s, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { ts: { id: 'ts', entityId: 's', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { pp: { pc: 's', familiars: [], playerName: 'P' } };
  st.initiative = { active: true, entries: [{ entityId: 's' }, { entityId: 'a' }, { entityId: 'b' }], turn: 0, round: 1 };
  return st;
};
const cast = (st, spellId, metamagic, o = {}) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 's', spellId, isDM: true, metamagic, targetIds: ['a'], ...o } });
const pts = (st) => A.featureUsesLeft(st.entities.s, 'sorceryPoints');
const says = (st) => st.chat.map(m => m.text).join('\n');

describe('Extended Spell', () => {
  test('a roll modifier lasts twice as many rounds, for 1 point', () => {
    const plainCast = cast(world(), 'blessy', []);
    const ext = cast(world(), 'blessy', ['extended']);
    assert.deepEqual(plain(plainCast.rollModifiers.map(m => m.expiresAtRound)), [11]);
    assert.deepEqual(plain(ext.rollModifiers.map(m => m.expiresAtRound)), [21]);
    assert.equal(pts(ext), pts(plainCast) - 1);
    assert.match(says(ext), /Extended Spell: 1 sorcery point/);
  });
  test('a condition lasts twice as many turns', () => {
    assert.equal(cast(world(), 'hold', ['extended']).activeAttack.effect.turns, 20);
    assert.equal(cast(world(), 'hold', []).activeAttack.effect.turns, 10);
  });
  test('only a spell of a minute or longer; nothing is spent when refused', () => {
    for (const id of ['bolt', 'brief']) {
      const r = A.prepareSpellCast(world(), { casterId: 's', spellId: id, isDM: true, metamagic: ['extended'], targetIds: ['a'] });
      assert.equal(r.reason, 'metamagic-ineligible', id);
      assert.match(r.explanation, /1 minute or longer/);
    }
    const st = cast(world(), 'bolt', ['extended']);
    assert.equal(pts(st), pts(world()));
  });
  test('hours, a lingering zone, a summon and the printed duration double; never past 24 hours', () => {
    const am = get('applyMetamagic');
    assert.equal(am({ ...BASE, durationHours: 8 }, ['extended']).durationHours, 16);
    assert.equal(am({ ...BASE, durationHours: 24 }, ['extended']).durationHours, 24);
    assert.equal(am({ ...BASE, area: { shape: 'sphere', size: 10, linger: true, turns: 10 } }, ['extended']).area.turns, 20);
    assert.equal(am({ ...BASE, summon: { duration: { mode: 'turns', turns: 600 } } }, ['extended']).summon.duration.turns, 1200);
    assert.equal(am({ ...BASE, duration: '1 hour', durationHours: 1 }, ['extended']).duration, '2 hours');
    assert.equal(am({ ...BASE, duration: '24 hours', durationHours: 24 }, ['extended']).duration, '24 hours');
    assert.equal(get('spellDurationLabel')(am({ ...BASE, concentration: true, duration: '10 minutes' }, ['extended'])), 'Concentration, up to 20 minutes');
  });
  test('an upcast spell\'s added hours are doubled too', () => {
    const sp = { ...BASE, level: 1, durationHours: 1, scaling: { durationHoursPerSlot: 1 } };
    const scaled = A.scaleSpell(get('applyMetamagic')(sp, ['extended']), { slotLevel: 3 });
    assert.equal(scaled.durationHours, 6);
  });
  test('the picker offers it, and says why not on an instant spell', () => {
    const tree = H.renderTree(get('MetamagicPicker'), { state: world(), casterId: 's', spell: BOLT, castLevel: 1, value: null, onChange: () => {} });
    const b = tree.root.findAll(n => n.type === 'button', { deep: true });
    const ext = b.find(x => /Extended Spell/.test(textOf(x)));
    const emp = b.find(x => /Empowered/.test(textOf(x)));
    const out = [!!ext, ext?.props.disabled, ext?.props['aria-label'], !!emp];
    tree.unmount();
    assert.equal(out[0], true);
    assert.equal(out[1], true);
    assert.match(out[2], /1 minute or longer/);
    assert.equal(out[3], false, 'Empowered is chosen on the damage, not here');
  });
  test('from a player, through the host', () => {
    const r = A.adjudicateIntent(world(), A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'hold', castLevel: 1, mode: 'normal', targets: ['ta'], metamagic: ['extended'] } }), { isDM: false });
    assert.deepEqual(plain(r.apply[0].request.metamagic), ['extended'], r.result.explanation);
  });
});

describe('Empowered Spell', () => {
  const comps = (...results) => [{ dice: results.map(r => ({ sides: 6, result: r })), diceSum: results.reduce((a, b) => a + b, 0), modifier: 0, flat: 0, type: 'Fire' }];
  const atk = (o = {}) => ({ id: 'k1', attackerId: 's', targetId: 'a', attackName: 'Burn', isSpell: true, hit: true, components: comps(1, 2, 5), castTx: 'c1', ...o });
  const armed = (s = sorc(), o = {}, queue = []) => ({ ...world(s), activeAttack: atk(o), attackQueue: queue });
  const use = (st, r = 0.999) => A.reducer(st, { type: 'ATTACK_FEATURE', attackId: st.activeAttack.id, feature: 'empoweredSpell', rng: () => r });
  const offered = (st) => plain(get('attackFeatureOptions')(st, st.activeAttack, 'attacker')).map(o => o.key);
  test('rerolls the dice under average, up to the Charisma modifier, for 1 point', () => {
    const st = armed();
    assert.deepEqual(offered(st), ['empoweredSpell']);
    const out = use(st);
    assert.deepEqual(plain(out.activeAttack.components[0].dice.map(d => d.result)), [6, 6, 5]);
    assert.equal(out.activeAttack.components[0].diceSum, 17);
    assert.equal(pts(out), pts(st) - 1);
    assert.match(says(out), /Sol empowers Burn \(1 sorcery point, \d+ left\): rerolls d6 1 to 6, d6 2 to 6\./);
  });
  test('a +0 Charisma rerolls one die, the lowest', () => {
    const out = use(armed(sorc({ stats: { cha: 10 } }), { components: comps(2, 1, 3) }));
    assert.deepEqual(plain(out.activeAttack.components[0].dice.map(d => d.result)), [2, 6, 3]);
  });
  test('the new roll stands, even when lower', () => {
    const out = use(armed(), 0);
    assert.deepEqual(plain(out.activeAttack.components[0].dice.map(d => d.result)), [1, 1, 5]);
  });
  test('the rest of the same cast is empowered by the same point; another cast is not', () => {
    const q = [atk({ id: 'k2', targetId: 'b', components: comps(1, 1, 1) }), atk({ id: 'k3', castTx: 'other', components: comps(1, 1, 1) })];
    const out = use(armed(sorc(), {}, q));
    assert.match(says(out), /the spell's 1 other target too/);
    // each later target is empowered as it comes up (v26.60, CONTRACT 11lc)
    const next = A.reducer(out, { type: 'ATTACK_CLEAR', rng: () => 0.999 });
    assert.equal(next.activeAttack.id, 'k2');
    assert.deepEqual(plain(next.activeAttack.components[0].dice.map(d => d.result)), [6, 6, 6]);
    assert.deepEqual(offered(next), [], 'offered again on the same cast');
    const third = A.reducer(next, { type: 'ATTACK_CLEAR', rng: () => 0.999 });
    assert.deepEqual(plain(third.activeAttack.components[0].dice.map(d => d.result)), [1, 1, 1], 'another cast was empowered');
  });
  test('refused: twice, without points, unknown, on a weapon, with nothing to gain', () => {
    const once = use(armed());
    assert.deepEqual(offered(once), []);
    const stillLow = use(armed(), 0);                 // the rerolls came up 1s
    assert.deepEqual(offered(stillLow), [], 'used twice on one spell');
    const noPts = armed();
    noPts.entities.s = A.spendFeatureUse(noPts.entities.s, 'sorceryPoints', 3).entity;
    assert.equal(pts(noPts), 0);
    assert.deepEqual(offered(noPts), []);
    assert.deepEqual(offered(armed(sorc({ featureChoices: { metamagic1: ['Extended Spell', 'Quickened Spell'] } }))), []);
    assert.deepEqual(offered(armed(sorc(), { isSpell: false })), []);
    assert.deepEqual(offered(armed(sorc(), { components: comps(4, 5, 6) })), []);
    assert.match(get('attackFeatureCheck')(armed(sorc(), { components: comps(4, 5, 6) }), atk({ components: comps(4, 5, 6) }), 'empoweredSpell').reason, /below its average/);
  });
  test('a real cast tags every target with the cast', () => {
    const st = cast(world(), 'burn', [], { targetIds: ['a', 'b'] });
    assert.ok(st.activeAttack.castTx);
    assert.equal(st.attackQueue[0].castTx, st.activeAttack.castTx);
  });
  test('the host routes it only for the caster\'s owner', () => {
    const st = armed();
    const f = get('hostAttackFeatureActionFor');
    assert.equal(f(st, 'pp', { attackId: 'k1', feature: 'empoweredSpell' })?.feature, 'empoweredSpell');
    assert.equal(f(st, 'other', { attackId: 'k1', feature: 'empoweredSpell' }), null);
  });
  test('on the attack screen, once the damage is shown', () => {
    const initial = armed();
    let latest = initial;
    let seen = false;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'), { state: s, dispatch: (a) => d({ ...a, rng: a.rng || (() => 0.999) }), isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 14 && !seen; i += 1) {
        tick(1000);
        const b = tree.root.findAll(n => n.type === 'button', { deep: true });
        const em = b.find(x => /Empowered Spell \(1 sorcery point, reroll up to 3\)/.test(textOf(x)));
        if (em) { seen = true; H.act(() => em.props.onClick()); break; }
        const r = b.find(x => /Roll to hit|Roll damage|Roll save/.test(textOf(x)));
        if (r) H.act(() => r.props.onClick());
      }
      tree.unmount();
    });
    assert.ok(seen, 'no Empowered Spell button');
    assert.equal(latest.activeAttack.components[0].diceSum, 17);
  });
});
