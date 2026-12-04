'use strict';
// 2014 Sleep: a rolled hit-point pool spent from the lowest current HP upward,
// with immunities, insufficient-pool skipping, waking, and upcasting.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, rollSleepPool, sleepPoolDice, resolveSleep, sleepOrder,
  sleepImmune, sleepIgnored, STANDARD_SPELLS } = A;

const mk = (id, hp, over = {}) => ({
  id, name: id, type: 'Monster', hp: { current: hp, max: 30 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, economy: baseEconomy(),
  sizeCategory: 'Medium', ...over,
});
const world = (ents, over = {}) => ({
  entities: ents, chat: [], tokens: {}, currentMapId: 'm', claims: {}, actionTokens: {},
  initiative: { active: true, entries: Object.keys(ents).map(id => ({ entityId: id })), turn: 0, round: 1 },
  rollModifiers: [], scheduledEffects: [], effectFires: {}, table: {}, ...over,
});
// v25.5: casting Sleep the way a player does. `cast` used to dispatch
// `SPELL_SLEEP`, a reducer case nothing reached, so every assertion about a
// cast described a route no game took - the `sleep` custom resolver has done
// the work since v22.7. The case is deleted (CONTRACT 11ip) and this builds a
// real caster, a real map and a real `SPELL_CAST`.
//
// The pool is fixed by handing the host an `rng`, not a total: `rollSleepPool`
// rolls 5d8 (+2d8 per slot above 1st) and `1 + floor(r * 8)` means r =
// (face - 1) / 8 lands exactly on `face`. A function cannot cross the wire, so
// this hook is reachable only from the host's own dispatch.
const d8s = (...faces) => {
  let i = 0;
  return () => {
    assert.ok(i < faces.length, `the pool asked for more than the ${faces.length} dice scripted`);
    return (faces[i++] - 1) / 8;
  };
};
const casterOf = (over = {}) => {
  const sleep = STANDARD_SPELLS.find(s => s.name === 'Sleep');
  return { ...mk('caster', 20), type: 'PC', class: 'Wizard', level: 5,
    stats: { int: 16, dex: 12, con: 12, wis: 10, cha: 10, str: 10 },
    spellSlotsUsed: {}, spellbook: [{ ...sleep, id: 'sl', prepared: true }],
    items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }],
    ...over };
};
// `ents` is the world's entities; `caster` is replaced by a real spellcaster
const cast = (s, targetIds, over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { ...s.entities, caster: casterOf() };
  st.tokens = Object.fromEntries(Object.keys(st.entities).map((id, i) =>
    ['t' + id, { id: 't' + id, entityId: id, mapId: 'm', x: i * 5, y: 0, scale: 1 }]));
  st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
  st.initiative = s.initiative || { active: false };
  const { rng, castAtLevel } = over;
  const out = reducer(st, { type: 'SPELL_CAST', rng,
    request: { casterId: 'caster', spellId: 'sl', isDM: true, targetIds, castAtLevel } });
  assert.ok(out.lastCastResult?.ok, `the Sleep cast was refused: ${JSON.stringify(out.lastCastResult)}`);
  return out;
};
const texts = (s) => s.chat.map(m => m.text).join('\n');
const asleep = (s, id) => (s.entities[id].conditions || []).includes('Unconscious');

test('the pool is 5d8, plus 2d8 per slot level above 1st', () => {
  assert.equal(sleepPoolDice(1).count, 5);
  assert.equal(sleepPoolDice(1).sides, 8);
  assert.equal(sleepPoolDice(2).count, 7, '+2d8 at 2nd');
  assert.equal(sleepPoolDice(5).count, 13, '+8d8 at 5th');
  // rolled totals stay within range
  for (let i = 0; i < 50; i++) {
    const p = rollSleepPool(1);
    assert.ok(p.total >= 5 && p.total <= 40, `5d8 out of range: ${p.total}`);
  }
  const up = rollSleepPool(3);
  assert.ok(up.total >= 9 && up.total <= 72, '9d8 range at 3rd level');
});

test('ORDERING: creatures fall asleep from the lowest current HP upward', () => {
  const res = resolveSleep([mk('big', 12), mk('small', 3), mk('mid', 5)], 20);
  assert.equal(res.asleep.map(a => a.name).join(','), 'small,mid,big', 'ascending by current HP');
  assert.equal(res.remaining, 0, '3 + 5 + 12 = 20 exactly');
});

test('each sleeper\'s current HP is subtracted from the pool', () => {
  const res = resolveSleep([mk('a', 4), mk('b', 6)], 10);
  assert.equal(res.asleep.length, 2);
  assert.equal(res.remaining, 0);
  const partial = resolveSleep([mk('a', 4), mk('b', 6)], 8);
  assert.equal(partial.asleep.map(a => a.name).join(','), 'a', 'only the first fits');
  assert.equal(partial.remaining, 4, '8 - 4 = 4 left, not enough for the 6 HP creature');
});

test('INSUFFICIENT POOL: a creature that does not fit is skipped, with a reason', () => {
  const res = resolveSleep([mk('a', 3), mk('big', 25), mk('c', 2)], 10);
  assert.equal(res.asleep.map(a => a.name).join(','), 'c,a', '2 then 3');
  assert.equal(res.remaining, 5);
  const skip = res.skipped.find(x => x.name === 'big');
  assert.ok(skip, 'the oversized creature was skipped');
  assert.match(skip.reason, /needs 25 HP, only 5 left/);
});

test('TIES resolve deterministically, and the caster may choose the order', () => {
  const tied = [mk('zeta', 5), mk('alpha', 5), mk('mid', 5)];
  // deterministic default: stable id order
  const a = sleepOrder(tied).map(e => e.id).join(',');
  const b = sleepOrder([...tied].reverse()).map(e => e.id).join(',');
  assert.equal(a, b, 'the same set always orders the same way');
  assert.equal(a, 'alpha,mid,zeta');
  // the caster can pick which tied creature goes first
  const chosen = sleepOrder(tied, { tieOrder: ['zeta', 'mid'] }).map(e => e.id).join(',');
  assert.equal(chosen, 'zeta,mid,alpha');
  // and that choice decides who sleeps when the pool only covers one
  const res = resolveSleep(tied, 5, { tieOrder: ['zeta'] });
  assert.equal(res.asleep.map(a2 => a2.name).join(','), 'zeta');
});

test('IMMUNITY: undead and creatures immune to being charmed are unaffected', () => {
  assert.equal(sleepImmune(mk('u', 2, { creatureType: 'Undead' })), 'undead');
  assert.equal(sleepImmune(mk('e', 2, { conditionImmunities: ['Charmed'] })), 'immune to being charmed');
  assert.equal(sleepImmune(mk('f', 2, { immuneToSleep: true })), 'immune to magical sleep');
  assert.equal(sleepImmune(mk('ok', 2)), null);
  // they are skipped and their HP is NOT subtracted from the pool
  const res = resolveSleep([mk('undead', 2, { creatureType: 'Undead' }), mk('elf', 3, { conditionImmunities: ['Charmed'] }), mk('goblin', 7)], 10);
  assert.equal(res.asleep.map(a => a.name).join(','), 'goblin');
  assert.equal(res.remaining, 3, 'only the goblin\'s 7 HP came out of the pool');
  assert.equal(res.skipped.length, 2);
});

test('an ALREADY UNCONSCIOUS creature is ignored entirely', () => {
  assert.equal(sleepIgnored(mk('z', 1, { conditions: ['Unconscious'] })), true);
  const res = resolveSleep([mk('sleeper', 1, { conditions: ['Unconscious'] }), mk('awake', 6)], 8);
  assert.equal(res.asleep.map(a => a.name).join(','), 'awake');
  assert.equal(res.remaining, 2, 'the unconscious creature\'s HP was never subtracted');
});

test('casting applies Unconscious and reports the roll and every outcome', () => {
  const s = cast(world({ caster: mk('caster', 20), a: mk('a', 5), b: mk('b', 3), c: mk('c', 12),
    u: mk('u', 2, { creatureType: 'Undead' }) }), ['a', 'b', 'c', 'u'],
    { rng: d8s(2, 2, 2, 2, 2) });   // 5d8 all 2s = a pool of 10
  assert.ok(asleep(s, 'b') && asleep(s, 'a'), 'the two lowest fell asleep');
  assert.ok(!asleep(s, 'c'), 'the 12 HP creature did not');
  assert.ok(!asleep(s, 'u'), 'the undead did not');
  const log = texts(s);
  // v25.5: the pool roll and the leftover existed only in the dead case, and
  // the per-sleeper line did not say what it cost. Measured before the port: a
  // real cast logged three bare "X falls asleep." lines and no pool at all.
  assert.match(log, /rolls 5d8 = 10 hit points of Sleep/);
  assert.match(log, /b falls asleep \(3 HP from the pool\)/);
  assert.match(log, /a falls asleep \(5 HP from the pool\)/);
  assert.match(log, /u is unaffected: undead/);
  assert.match(log, /c is unaffected: needs 12 HP, only 2 left/);
  assert.match(log, /2 hit points of the pool go unused/);
  // the sleepers carry a marker distinguishing magical sleep
  assert.ok(s.entities.a.magicalSleep, 'marked as magically asleep');
  assert.equal(s.entities.a.magicalSleep.spellName, 'Sleep');
  // and Prone with it, which the deleted case never applied
  assert.ok((s.entities.a.conditions || []).includes('Prone'), 'a sleeper is prone');
});

test('WAKING ON DAMAGE: any damage jolts a sleeper awake', () => {
  let s = cast(world({ caster: mk('caster', 20), a: mk('a', 5) }), ['a'], { rng: d8s(4, 4, 4, 4, 4) });
  assert.ok(asleep(s, 'a'));
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'a', delta: -1 });
  assert.ok(!asleep(s, 'a'), 'damage woke it');
  assert.equal(s.entities.a.magicalSleep ?? null, null, 'the sleep marker is cleared');
  assert.match(texts(s), /jolted awake by the damage/);
});

test('WAKING ON DAMAGE: healing does NOT wake a sleeper by itself', () => {
  let s = cast(world({ caster: mk('caster', 20), a: mk('a', 5) }), ['a'], { rng: d8s(4, 4, 4, 4, 4) });
  s = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'a', delta: 3 });
  // healing above 0 clears Unconscious through the HP pipeline's own rules,
  // but it must not be reported as a damage-wake
  assert.ok(!/jolted awake/.test(texts(s)));
});

test('WAKING BY ACTION: another creature spends its action to shake the sleeper', () => {
  let s = cast(world({ caster: mk('caster', 20), a: mk('a', 5), ally: mk('ally', 20, { type: 'PC' }) }), ['a'], { rng: d8s(4, 4, 4, 4, 4) });
  assert.ok(asleep(s, 'a'));
  s = reducer(s, { type: 'WAKE_CREATURE', id: 'a', wakerId: 'ally', isDM: true });
  assert.ok(!asleep(s, 'a'), 'woken');
  assert.equal(s.entities.ally.economy.action, true, 'the waker spent its action');
  assert.match(texts(s), /ally shakes a awake/);
  // with no action left the attempt is refused and the sleeper stays down
  let t = cast(world({ caster: mk('caster', 20), a: mk('a', 5), ally: mk('ally', 20, { type: 'PC', economy: { ...baseEconomy(), action: true } }) }), ['a'], { rng: d8s(4, 4, 4, 4, 4) });
  t = reducer(t, { type: 'WAKE_CREATURE', id: 'a', wakerId: 'ally', isDM: true });
  assert.ok(asleep(t, 'a'), 'no action, no waking');
});

test('waking a creature that is not magically asleep is refused', () => {
  const s = reducer(world({ a: mk('a', 5, { conditions: ['Unconscious'] }), ally: mk('ally', 20, { type: 'PC' }) }),
    { type: 'WAKE_CREATURE', id: 'a', wakerId: 'ally', isDM: true });
  assert.match(texts(s), /not magically asleep/);
  assert.ok((s.entities.a.conditions || []).includes('Unconscious'), 'ordinary unconsciousness is untouched');
  assert.equal(s.entities.ally.economy.action, false, 'and no action was wasted');
});

test('UPCASTING: a bigger pool puts more creatures to sleep', () => {
  const crowd = ['a', 'b', 'c', 'd'];
  const ents = { caster: mk('caster', 20), a: mk('a', 5), b: mk('b', 6), c: mk('c', 7), d: mk('d', 8) };
  // 1st level with a 12 HP pool: only the two lowest
  const low = cast(world({ ...ents }), crowd, { rng: d8s(1, 2, 3, 4, 2) });        // 5d8 = 12
  assert.equal(crowd.filter(id => asleep(low, id)).length, 2);
  // 3rd level with a 26 HP pool: all four
  const high = cast(world({ ...ents }), crowd,
    { rng: d8s(3, 3, 3, 3, 3, 3, 3, 3, 2), castAtLevel: 3 });                      // 9d8 = 26
  assert.equal(crowd.filter(id => asleep(high, id)).length, 4);
  assert.match(texts(high), /rolls 9d8 = 26 hit points/, 'the dice reflect the slot level');
});

test('the library entry is marked for custom resolution and has no generic scaling', () => {
  const sleep = STANDARD_SPELLS.find(s => s.name === 'Sleep');
  assert.equal(sleep.customResolution, 'sleep');
  assert.equal(sleep.level, 1);
  assert.equal(sleep.area.shape, 'sphere');
  assert.ok(!sleep.dmg?.on, 'Sleep deals no damage');
  assert.ok(!(sleep.scaling && sleep.scaling.damagePerSlot), 'its upcast is the pool, not damage dice');
});

// ============================================================================
// AND A WAY TO SHAKE ONE AWAKE (v25.0)
// ----------------------------------------------------------------------------
// `WAKE_CREATURE` has been complete since § 11ia: it refuses a creature that is
// not magically asleep, spends the WAKER's action through the shared
// transaction, and clears both the condition and the marker. Nothing dispatched
// it, and § 11ia labelled it "unfinished: it works when called; nothing offers
// it" - and then RULES-MATRIX row 18 was edited to tell the GM to end Sleep
// with it, which made the document promise a control that did not exist.
//
// check-orphans now fails on a row claiming unreachable behaviour, and this was
// the first thing it caught. (CONTRACT 11ik)
// ============================================================================
describe('The token menu can shake a sleeper awake', () => {
  const HR = require('./load-app-render.js').loadRender();
  const A2 = require('./load-app.js').loadApp();
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const sleeper = (over = {}) => ({ id: 'slp', name: 'Bram', type: 'Monster',
    hp: { current: 5, max: 5 }, conditions: ['Unconscious', 'Prone'],
    deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { str: 10, dex: 10, con: 10 }, economy: HR.get('baseEconomy')(),
    sizeCategory: 'Medium', magicalSleep: { sourceId: 'c', spellName: 'Sleep' }, ...over });
  const menu = (entity, selectedTokens = []) => {
    const sent = [];
    const tree = HR.renderTree(HR.get('TokenContextMenu'), {
      token: { id: 'ts', entityId: 'slp', visible: true },
      entity, x: 0, y: 0, dispatch: (a) => sent.push(a), onClose: () => {}, selectedTokens });
    const btn = tree.root.findAll(n => n.type === 'button'
      && /Shake awake/.test(text(n)), { deep: true })[0];
    return { sent, tree, btn };
  };

  test('with a waker selected it costs that creature an action', () => {
    const m = menu(sleeper(), [{ id: 'tw', entityId: 'waker' }]);
    assert.ok(m.btn, 'a magically asleep creature cannot be woken by anyone');
    assert.match(String(m.btn.props.title), /Costs the selected creature/);
    assert.match(text(m.btn), /1 action/);
    HR.act(() => { m.btn.props.onClick(); });
    m.tree.unmount();
    assert.deepEqual(m.sent.map(a => a.type), ['WAKE_CREATURE']);
    assert.equal(m.sent[0].id, 'slp');
    assert.equal(m.sent[0].wakerId, 'waker');
  });

  test('with nobody selected it is a GM ruling, and says so', () => {
    const m = menu(sleeper(), []);
    assert.equal(!!m.btn.props.disabled, false, 'the GM should still be able to wake it');
    assert.match(String(m.btn.props.title), /GM ruling/);
    assert.match(text(m.btn), /GM/);
    HR.act(() => { m.btn.props.onClick(); });
    m.tree.unmount();
    assert.equal(m.sent[0].wakerId, null);
  });

  test('and it is not offered to a creature that is merely unconscious', () => {
    assert.equal(menu(sleeper({ magicalSleep: null })).btn, undefined,
      'offered to a creature at 0 hit points, which it cannot help');
  });

  test('the whole chain: the waker spends an action and the sleeper wakes', () => {
    const st = A2.migrateState(A2.makeDefaultState());
    st.entities = { slp: sleeper(),
      waker: { ...sleeper({ magicalSleep: null }), id: 'waker', name: 'Rowan',
        conditions: [], hp: { current: 10, max: 10 } } };
    st.initiative = { active: true, entries: [{ entityId: 'waker' }], turn: 0, round: 1 };
    const out = A2.reducer(st, { type: 'WAKE_CREATURE', id: 'slp', wakerId: 'waker', isDM: true });
    assert.equal(out.entities.slp.conditions.includes('Unconscious'), false, 'it slept on');
    assert.equal(out.entities.slp.magicalSleep ?? null, null, 'the marker was left behind');
    assert.equal(out.entities.waker.economy.action, true, 'waking it cost nothing');
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /Rowan shakes Bram awake/);
  });

  test('a GM ruling names no waker, rather than inventing one', () => {
    const st = A2.migrateState(A2.makeDefaultState());
    st.entities = { slp: sleeper() };
    st.initiative = { active: false };
    const out = A2.reducer(st, { type: 'WAKE_CREATURE', id: 'slp', isDM: true });
    const line = (out.chat || []).map(m => m.text || '').join(' ');
    assert.match(line, /Bram is shaken awake/);
    assert.doesNotMatch(line, /Someone/, 'the log invents a creature that does not exist');
  });
});
