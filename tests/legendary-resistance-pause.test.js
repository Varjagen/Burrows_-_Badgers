'use strict';
// ============================================================================
// LEGENDARY RESISTANCE OUTSIDE THE ATTACK CINEMATIC (v26.4)
// ----------------------------------------------------------------------------
// "If the creature fails a saving throw, it can choose to succeed instead."
//
// v26.0 let a creature use it on the save the attack cinematic shows. Every
// other save resolved inside one reducer step - a zone's tick, a repeat save
// at the end of a turn, a concentration check, an environmental hazard, the
// quick pick-a-target cast - so the failure had landed before anyone could
// rule on it. A dragon standing in a Cloudkill could not resist it.
//
// Each of those paths now parks the failed save in
// `state.pendingLegendaryResistance` with two action lists, and
// `LEGENDARY_RESISTANCE_DECIDE` runs exactly one of them. Nothing is applied
// and then undone. The hazard screen, which already holds a rolled save for
// the DM to apply, rules in place. (CONTRACT 11iy)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const get = H.get;
const React = H.React;

const creature = (over = {}) => ({ id: 'd', name: 'Dragon', type: 'Monster', conditions: [],
  hp: { current: 200, max: 200 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {},
  economy: A.baseEconomy(), sizeCategory: 'Huge', items: [], ac: 18,
  legendaryResistances: { max: 3, used: 0 }, ...over });
const caster = () => creature({ id: 'c', name: 'Caster', type: 'PC', legendaryResistances: null });

const world = (target = creature()) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { d: target, c: caster() };
  st.tokens = { td: { id: 'td', entityId: 'd', mapId: 'm', x: 0, y: 0, scale: 1 },
    tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 400, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = { active: false, entries: [], round: 0, turn: 0 };
  st.table = { ...(st.table || {}), averageDamage: true };
  return st;
};
const rngFor = (face) => () => (face - 1) / 20;
const lrUsed = (st) => st.entities.d.legendaryResistances.used;
const pending = (st) => st.pendingLegendaryResistance || [];
const chat = (st) => (st.chat || []).map(m => m.text).join('\n');
const decide = (st, use) => A.reducer(st, { type: 'LEGENDARY_RESISTANCE_DECIDE', id: pending(st)[0].id, use, rng: rngFor(10) });

// ------------------------------------------------------------ a zone's tick --
// Cloudkill-shaped: 4d8 poison (average 18, so 9 on a save) and Poisoned on a failure
const zone = (st, extra = {}) => A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'c',
  spellName: 'Cloudkill', mapId: 'm', trigger: 'enterArea',
  points: [[-50, -50], [50, -50], [50, 50], [-50, 50]],
  damage: { count: 4, sides: 8, flat: 0, type: 'Poison' }, condition: 'Poisoned',
  save: { ability: 'CON', dc: 15, half: true }, ...extra } });
const fire = (st, d20) => A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z1', entityId: 'd', d20, rng: rngFor(d20), average: true });

describe('A zone\'s tick waits for the ruling', () => {
  test('a failed save parks: no damage, no condition, no use spent', () => {
    const st = fire(zone(world()), 2);
    assert.equal(pending(st).length, 1, 'the failure was applied without asking');
    assert.equal(st.entities.d.hp.current, 200, 'the damage landed before the ruling');
    assert.ok(!st.entities.d.conditions.includes('Poisoned'), 'the condition landed before the ruling');
    assert.equal(lrUsed(st), 0);
    const rec = pending(st)[0];
    assert.equal(rec.ability, 'CON');
    assert.equal(rec.source, 'Cloudkill');
    assert.match(rec.failedAs, /vs DC 15/);
  });

  test('using it: one use spent, half damage, no condition', () => {
    const st = decide(fire(zone(world()), 2), true);
    assert.equal(lrUsed(st), 1);
    assert.equal(200 - st.entities.d.hp.current, 9, 'the resisted save did not halve the damage');
    assert.ok(!st.entities.d.conditions.includes('Poisoned'));
    assert.equal(pending(st).length, 0);
    assert.match(chat(st), /uses Legendary Resistance.*becomes a success - 2 left/);
  });

  test('declining it: full damage and the condition, no use spent', () => {
    const st = decide(fire(zone(world()), 2), false);
    assert.equal(lrUsed(st), 0);
    assert.equal(200 - st.entities.d.hp.current, 18);
    assert.ok(st.entities.d.conditions.includes('Poisoned'));
  });

  test('the firing counts once: the zone cannot hit again while the ruling waits', () => {
    // EFFECT_FIRE is once per creature per turn; parking must still mark it
    let st = zone(world(), { oncePerTurn: true });
    st = fire(st, 2);
    st = fire(st, 2);
    assert.equal(pending(st).length, 1, 'the same tick parked twice');
    st = decide(st, false);
    assert.equal(200 - st.entities.d.hp.current, 18, 'the resumed firing was stopped by its own once-per-turn key, or ran twice');
  });

  test('a passed save is not offered', () => {
    const st = fire(zone(world()), 20);
    assert.equal(pending(st).length, 0);
    assert.equal(200 - st.entities.d.hp.current, 9);
  });

  test('a creature without Legendary Resistance resolves at once', () => {
    // the negative control: the gate must not stop everyone
    const st = fire(zone(world(creature({ legendaryResistances: null }))), 2);
    assert.equal(pending(st).length, 0);
    assert.equal(200 - st.entities.d.hp.current, 18);
  });

  test('nor does one that has spent them all', () => {
    const st = fire(zone(world(creature({ legendaryResistances: { max: 3, used: 3 } }))), 2);
    assert.equal(pending(st).length, 0);
    assert.equal(200 - st.entities.d.hp.current, 18);
  });

  test('an automatic failure is offered too: Legendary Resistance outranks it', () => {
    let st = zone(world(creature({ conditions: ['Paralyzed'] })), { save: { ability: 'DEX', dc: 2, half: true } });
    st = fire(st, 20);
    assert.equal(pending(st).length, 1, 'a Paralyzed creature was not asked');
    assert.match(pending(st)[0].failedAs, /automatic failure/);
  });
});

// ----------------------------------------------------------- a repeat save --
describe('A repeat save at the end of a turn', () => {
  const held = () => {
    const st = world(creature({ conditions: ['Paralyzed'] }));
    return A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'c', spellName: 'Hold Monster',
      mapId: 'm', trigger: 'enterArea', points: [[-50, -50], [50, -50], [50, 50], [-50, 50]], targetIds: ['d'],
      condition: 'Paralyzed', save: { ability: 'WIS', dc: 15 } } });
  };
  const repeat = (st, d20) => A.reducer(st, { type: 'EFFECT_REPEAT_SAVE', effectId: 'z1', entityId: 'd', d20, rng: rngFor(d20) });

  test('a failure parks and the creature stays held', () => {
    const st = repeat(held(), 3);
    assert.equal(pending(st).length, 1);
    assert.ok(st.entities.d.conditions.includes('Paralyzed'));
    assert.doesNotMatch(chat(st), /fails to shake off/, 'the failure was announced as final');
  });
  test('using it shakes the effect off', () => {
    const st = decide(repeat(held(), 3), true);
    assert.ok(!st.entities.d.conditions.includes('Paralyzed'), 'still Paralyzed after resisting');
    assert.deepEqual(plain(st.scheduledEffects.find(e => e.id === 'z1').targetIds), []);
    assert.equal(lrUsed(st), 1);
  });
  test('declining it keeps it held', () => {
    const st = decide(repeat(held(), 3), false);
    assert.ok(st.entities.d.conditions.includes('Paralyzed'));
    assert.match(chat(st), /fails to shake off Hold Monster/);
  });
});

// ------------------------------------------------------ concentration -------
describe('A concentration check', () => {
  const concentrating = () => {
    const st = world(creature({ concentratingOn: 'Wall of Fire' }));
    return A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'd', delta: -30, dmgType: 'Slashing', concD20: 1 });
  };
  test('the damage lands; the concentration waits', () => {
    const st = concentrating();
    assert.equal(st.entities.d.hp.current, 170);
    assert.equal(pending(st).length, 1);
    assert.ok(st.entities.d.concentratingOn, 'concentration ended before the ruling');
    assert.match(pending(st)[0].source, /concentration on Wall of Fire/);
  });
  test('using it holds concentration', () => {
    const st = decide(concentrating(), true);
    assert.ok(st.entities.d.concentratingOn);
    assert.equal(lrUsed(st), 1);
    assert.match(chat(st), /holds concentration on Wall of Fire/);
  });
  test('declining it ends concentration', () => {
    const st = decide(concentrating(), false);
    assert.ok(!st.entities.d.concentratingOn);
    assert.match(chat(st), /loses concentration on Wall of Fire/);
  });
  test('a late ruling does not end a concentration the creature started since', () => {
    let st = concentrating();
    st = { ...st, entities: { ...st.entities, d: { ...st.entities.d, concentratingOn: 'Fly' } } };
    st = decide(st, false);
    assert.equal(st.entities.d.concentratingOn, 'Fly', 'declining ended the wrong spell');
  });
});

// ------------------------------------------------- an environmental hazard --
describe('An environmental hazard save', () => {
  const hazard = { label: 'Extreme cold', ability: 'con', dc: 10, onFail: { exhaustion: 1 } };
  const save = (st, d20) => A.reducer(st, { type: 'HAZARD_SAVE', id: 'd', hazard, d20, rng: rngFor(d20) });
  test('a failure parks with no exhaustion', () => {
    const st = save(world(), 2);
    assert.equal(pending(st).length, 1);
    assert.equal(Number(st.entities.d.exhaustion) || 0, 0);
  });
  test('declining applies the exhaustion; using it does not', () => {
    assert.equal(Number(decide(save(world(), 2), false).entities.d.exhaustion) || 0, 1);
    assert.equal(Number(decide(save(world(), 2), true).entities.d.exhaustion) || 0, 0);
  });
});

// --------------------------------------------- running out mid-queue --------
describe('Two failures and one use left', () => {
  test('the second ruling cannot resist for free', () => {
    let st = world(creature({ legendaryResistances: { max: 3, used: 2 } }));
    st = zone(st, { oncePerTurn: false });
    st = fire(st, 2);
    st = fire(st, 2);
    assert.equal(pending(st).length, 2, 'both failures were offered while one use was left');
    st = decide(st, true);
    st = decide(st, true);
    assert.equal(lrUsed(st), 3);
    // the first was halved, the second could not be paid for and landed in full
    assert.equal(200 - st.entities.d.hp.current, 9 + 18);
    assert.match(chat(st), /cannot use Legendary Resistance \(no uses left\)/);
  });
});

// ------------------------------------------------------------ the quick cast --
describe('The quick pick-a-target cast', () => {
  // a timed condition, so the decline list carries a timed effect record too
  // Hold Monster is not in the library, so a homebrew stand-in: a timed
  // condition, so the decline list carries a timed effect record too
  const hold = () => ({ id: 'hm', name: 'Hold Monster', level: 5, dmg: { on: false, parts: [] }, heal: { on: false },
    area: { shape: 'none', size: 0 }, effect: { on: true, ability: 'wis', condition: 'Paralyzed', turns: 10 } });
  test('a failed save becomes a parking action whose decline lands the condition', () => {
    const st = world();
    const sp = hold();
    const o = { saveRolled: 4, saved: false, saveAbility: 'wis', saveDc: 15, condition: 'Paralyzed', saveFailedAs: '4 vs DC 15' };
    const park = get('quickCastLegendaryPark')(st, sp, st.entities.d, o);
    assert.equal(park?.type, 'LEGENDARY_RESISTANCE_PARK');
    let out = A.reducer(st, park);
    assert.equal(pending(out).length, 1);
    assert.ok(!out.entities.d.conditions.includes('Paralyzed'));
    const declined = decide(out, false);
    assert.ok(declined.entities.d.conditions.includes('Paralyzed'));
    assert.ok((declined.entities.d.tempEffects || []).length >= 1, 'the timed effect did not come with the condition');
    const used = decide(out, true);
    assert.ok(!used.entities.d.conditions.includes('Paralyzed'));
    assert.equal(lrUsed(used), 1);
  });
  test('no ruling for a passed save or a creature without the trait', () => {
    const st = world(creature({ legendaryResistances: null }));
    const o = { saveRolled: 4, saved: false, saveAbility: 'wis', saveDc: 15, condition: 'Paralyzed' };
    assert.equal(get('quickCastLegendaryPark')(st, hold(), st.entities.d, o), null);
    const st2 = world();
    assert.equal(get('quickCastLegendaryPark')(st2, hold(), st2.entities.d, { ...o, saved: true }), null);
  });
  test('the reducer refuses a parked record for a creature that cannot resist', () => {
    const st = world(creature({ legendaryResistances: null }));
    const out = A.reducer(st, { type: 'LEGENDARY_RESISTANCE_PARK', record: { entityId: 'd', ability: 'wis', dc: 15,
      onUse: [], onDecline: [] } });
    assert.equal(pending(out).length, 0);
  });
  test('rollSpellOutcome says why a save failed', () => {
    const st = world(creature({ conditions: ['Paralyzed'] }));
    const sp = { ...hold(), effect: { ...hold().effect, ability: 'dex', condition: 'Restrained' } };
    const o = A.rollSpellOutcome(sp, st.entities.d, 15, rngFor(20), null, st);
    assert.equal(o.saved, false);
    assert.match(o.saveFailedAs, /automatic failure/);
  });
});

// --------------------------------------------------------- the hazard screen --
describe('The hazard screen rules in place', () => {
  const queued = (over = {}) => {
    const st = world(creature(over));
    st.hazardPending = [{ id: 'hz1', entityId: 'd', entityName: 'Dragon', hazardKind: 'fire', dmgType: 'Fire',
      mapId: 'm', rolled: 20, reason: 'entry', save: { ability: 'dex', dc: 15, roll: 3, total: 3, saved: false, half: true } }];
    return st;
  };
  test('one use turns the failure into a half-damage success', () => {
    const out = A.reducer(queued(), { type: 'HAZARD_EVENT_LEGENDARY', id: 'hz1' });
    assert.equal(lrUsed(out), 1);
    const ev = out.hazardPending[0];
    assert.equal(ev.save.saved, true);
    assert.equal(A.hazardFinalDamage(ev.rolled, 'normal', ev.save), 10);
  });
  test('it cannot be used twice on one event, or with none left', () => {
    let out = A.reducer(queued(), { type: 'HAZARD_EVENT_LEGENDARY', id: 'hz1' });
    out = A.reducer(out, { type: 'HAZARD_EVENT_LEGENDARY', id: 'hz1' });
    assert.equal(lrUsed(out), 1);
    const none = A.reducer(queued({ legendaryResistances: { max: 1, used: 1 } }), { type: 'HAZARD_EVENT_LEGENDARY', id: 'hz1' });
    assert.equal(none.hazardPending[0].save.saved, false);
  });
});

// ------------------------------------------------------------- visibility ----
describe('Players never see the pending ruling', () => {
  test('filterStateForPlayer strips it', () => {
    const st = fire(zone(world()), 2);
    assert.equal(pending(st).length, 1);
    const pv = A.filterStateForPlayer(st, 'peer1');
    assert.deepEqual(plain(pv.pendingLegendaryResistance), []);
  });
  test('and so does the spectator view, which is built separately', () => {
    const st = fire(zone(world()), 2);
    st.claims = { ...(st.claims || {}), spec1: { pc: null, familiars: [], playerName: 'Watcher', spectator: true } };
    const pv = A.filterStateForPlayer(st, 'spec1');
    assert.deepEqual(plain(pv.pendingLegendaryResistance), []);
  });
  test('and a saved campaign keeps it through migration', () => {
    const st = fire(zone(world()), 2);
    const back = A.migrateState(JSON.parse(JSON.stringify(st)));
    assert.equal(back.pendingLegendaryResistance.length, 1);
    assert.equal(decide(back, false).entities.d.conditions.includes('Poisoned'), true,
      'a ruling made after a reload did nothing');
  });
});

// ---------------------------------------------------------------- the prompt --
describe('The DM\'s prompt', () => {
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  const play = (initial, pick) => {
    let latest = initial;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('LegendaryResistancePrompt'), { state: s, dispatch: d });
    };
    const tree = H.renderTree(Host, {});
    const before = label(tree.toJSON());
    const btn = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => pick.test(label(b)));
    assert.ok(btn, `no button matching ${pick} in: ${before}`);
    H.act(() => { btn.props.onClick(); });
    const after = tree.toJSON();
    tree.unmount();
    return { latest, before, after };
  };
  test('it names the creature, the save and the uses left, and the button spends one', () => {
    const { latest, before, after } = play(fire(zone(world()), 2), /Use\s+Legendary\s+Resistance/);
    assert.match(before, /Dragon/);
    assert.match(before, /CON/);
    assert.match(before, /3 of 3 left/);
    assert.equal(lrUsed(latest), 1);
    assert.equal(200 - latest.entities.d.hp.current, 9);
    assert.equal(after, null, 'the prompt stayed open after the ruling');
  });
  test('"Let the save fail" applies the failure', () => {
    const { latest } = play(fire(zone(world()), 2), /Let\s+the\s+save\s+fail/);
    assert.equal(lrUsed(latest), 0);
    assert.ok(latest.entities.d.conditions.includes('Poisoned'));
  });
  test('nothing is shown when nothing is pending', () => {
    const tree = H.renderTree(() => React.createElement(get('LegendaryResistancePrompt'), { state: world(), dispatch: () => {} }), {});
    assert.equal(tree.toJSON(), null);
    tree.unmount();
  });
});
