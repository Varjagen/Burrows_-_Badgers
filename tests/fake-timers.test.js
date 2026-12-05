'use strict';
// ============================================================================
// AN OPT-IN FAKE CLOCK (v22.2)
// ----------------------------------------------------------------------------
// The sandbox passed real timers through, so anything driven by `setTimeout` -
// the attack cinematic, the dice roll, the save grace period - could never
// reach a later phase inside a test. § 11hf found the spell diffs blocked on
// exactly this: a cast queues a cinematic, and the damage lands when the
// cinematic resolves, which needs its controls, which appear on a timer.
//
// Opt-in and always restored, so the 6,000+ tests that rely on real timers are
// untouched.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./load-app.js');
const { loadRender } = require('./load-app-render.js');

const A = loadApp();
const H = loadRender();
const get = H.get;
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const APP_SRC = require('node:fs').readFileSync(
  require('node:path').join(__dirname, '..', 'app.js'), 'utf8');

// ============================================================================
describe('The clock itself', () => {
  test('timers fire only when time is advanced', () => {
    H.withFakeTimers(({ tick }) => {
      const fired = [];
      H.sandbox.setTimeout(() => fired.push('a'), 100);
      assert.deepEqual(fired, [], 'a timer fired without the clock moving');
      tick(50);
      assert.deepEqual(fired, []);
      tick(60);
      assert.deepEqual(fired, ['a']);
    });
  });

  test('they fire in time order, not scheduling order', () => {
    H.withFakeTimers(({ tick }) => {
      const fired = [];
      H.sandbox.setTimeout(() => fired.push('late'), 200);
      H.sandbox.setTimeout(() => fired.push('early'), 10);
      tick(500);
      assert.deepEqual(fired, ['early', 'late']);
    });
  });

  test('a callback may schedule another', () => {
    // a phase machine does exactly this, and a naive loop drops the second
    H.withFakeTimers(({ tick }) => {
      const fired = [];
      H.sandbox.setTimeout(() => {
        fired.push('one');
        H.sandbox.setTimeout(() => fired.push('two'), 10);
      }, 10);
      tick(100);
      assert.deepEqual(fired, ['one', 'two']);
    });
  });

  test('clearTimeout cancels', () => {
    H.withFakeTimers(({ tick, pending }) => {
      const id = H.sandbox.setTimeout(() => { throw new Error('should not fire'); }, 10);
      H.sandbox.clearTimeout(id);
      assert.equal(pending(), 0);
      tick(100);
    });
  });

  test('an interval repeats', () => {
    H.withFakeTimers(({ tick }) => {
      let n = 0;
      const id = H.sandbox.setInterval(() => { n += 1; }, 10);
      tick(35);
      assert.equal(n, 3);
      H.sandbox.clearInterval(id);
      tick(100);
      assert.equal(n, 3);
    });
  });

  test('real timers come back afterwards', () => {
    const before = H.sandbox.setTimeout;
    H.withFakeTimers(() => {
      assert.notEqual(H.sandbox.setTimeout, before, 'the clock was not installed');
    });
    assert.equal(H.sandbox.setTimeout, before, 'the sandbox was left faked');
  });

  test('and come back even when the body throws', () => {
    const before = H.sandbox.setTimeout;
    assert.throws(() => H.withFakeTimers(() => { throw new Error('boom'); }), /boom/);
    assert.equal(H.sandbox.setTimeout, before,
      'a failing test would leave every later test on a fake clock');
  });
});

describe('It drives the attack cinematic, which was the point', () => {
  const mk = (id) => ({ id, name: id, type: 'Monster', hp: { current: 40, max: 40 },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium', ac: 12 });
  const cast = () => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Burning Hands');
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      c: { ...mk('c'), type: 'PC', class: 'Wizard', level: 5, spellSlotsUsed: {},
        spellbook: [{ ...sp, id: 'x', prepared: true }],
        items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
          equipped: true, spellFocus: true }] },
      a: mk('a'),
    };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
  };

  test('a cast leaves a cinematic waiting', () => {
    assert.ok(cast().activeAttack);
  });

  test('its controls do not exist until time passes', () => {
    const state = cast();
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(get('AttackCinematicLayer'),
        { state, dispatch: () => {}, isDM: true, myPeerId: 'dm' });
      const buttons = () => ((JSON.stringify(tree.toJSON()) || '')
        .match(/"type":"button"/g) || []).length;
      assert.equal(buttons(), 0, 'the cinematic opened with its controls already up');
      tick(1000);
      assert.ok(buttons() > 0, 'the cinematic never reached a resolvable phase');
      tree.unmount();
    });
  });

  test('and more appear as it plays out', () => {
    const state = cast();
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(get('AttackCinematicLayer'),
        { state, dispatch: () => {}, isDM: true, myPeerId: 'dm' });
      const buttons = () => ((JSON.stringify(tree.toJSON()) || '')
        .match(/"type":"button"/g) || []).length;
      tick(1000);
      const early = buttons();
      tick(4000);
      assert.ok(buttons() >= early, 'the cinematic went backwards');
      tree.unmount();
    });
  });
});

// ============================================================================
// A CAST, ALL THE WAY TO DAMAGE (v22.3)
// ----------------------------------------------------------------------------
// The chain § 11hf traced, now driven end to end:
//
//   SPELL_CAST -> activeAttack -> AttackCinematicLayer (timers) -> save roll
//   -> ATTACK_UPDATE -> Apply -> ENTITY_HP_ADJUST
//
// Two things were needed and are both here: the § 11hi clock, and a stateful
// host so the cinematic is not REMOUNTED between steps - remounting restarts
// its phases, which is why the first attempt saw no controls after the save.
//
// This is the procedure every remaining spell diff uses.
// ============================================================================
describe('Burning Hands, cast to damage', () => {
  const React = H.React;
  const mk = (id) => ({ id, name: id, type: 'Monster', hp: { current: 40, max: 40 },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium', ac: 12 });
  const afterCast = () => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Burning Hands');
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      c: { ...mk('c'), type: 'PC', class: 'Wizard', level: 5, spellSlotsUsed: {},
        spellbook: [{ ...sp, id: 'x', prepared: true }],
        items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
          equipped: true, spellFocus: true }] },
      a: mk('a'),
    };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
  };
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };

  // drive the cinematic to completion, returning the final state and the
  // control labels seen at each step
  const resolve = () => {
    const initial = afterCast();
    let latest = initial;
    const steps = [];
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'),
        { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 5; i += 1) {
        tick(1500);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        steps.push(buttons.map(b => text(b).trim()).filter(Boolean));
        const next = buttons.find(b => /Roll|Apply|Confirm/i.test(text(b)));
        if (!next) break;
        H.act(() => { next.props.onClick(); });
      }
      tree.unmount();
    });
    return { latest, steps };
  };

  test('the cast leaves a cinematic and spends the slot', () => {
    const st = afterCast();
    assert.ok(st.activeAttack);
    assert.deepEqual(plain(st.entities.c.spellSlotsUsed), { 1: 1 });
  });

  test('the first phase offers the saving throw', () => {
    assert.match(resolve().steps[0].join(' '), /Adv|Disadv|Roll/);
  });

  test('the second offers an Apply with a damage total', () => {
    const label = resolve().steps[1].find(l => /^Apply/.test(l));
    assert.ok(label, 'no Apply control appeared after the save');
    assert.match(label, /Apply \d+/);
  });

  test('and applying it reduces the target', () => {
    // the assertion that was impossible before § 11hi
    const { latest } = resolve();
    assert.ok(latest.entities.a.hp.current < 40,
      'the whole chain ran and the target took nothing');
  });

  test('the damage matches the Apply label', () => {
    const { latest, steps } = resolve();
    const label = (steps[1] || []).find(l => /^Apply \d+/.test(l));
    const shown = Number((label || '').match(/\d+/)[0]);
    assert.equal(40 - latest.entities.a.hp.current, shown,
      'the button promised a different number than it applied');
  });
});

// ============================================================================
// VAMPIRIC TOUCH, DIFFED WITH THE PROCEDURE (v22.4)
// ----------------------------------------------------------------------------
// The first spell diffed using § 11hj end to end rather than by reading.
//
// The generic path gets the attack right: a melee spell attack, a to-hit roll,
// damage applied on a hit. What it did NOT do was heal the caster for half -
// `vampiricTouchHealing`'s only caller was the dead reducer case, exactly as
// `rollMagicMissile`'s was (§ 11hg). v23.0 carried the clause on the cinematic
// and v25.5 made the drain say so in the log, so the title below described the
// gap for two versions after it was closed.
// ============================================================================
describe('Vampiric Touch damages AND feeds the caster', () => {
  const React = H.React;
  const mk = (id, over = {}) => ({ id, name: id, type: 'Monster',
    hp: { current: 40, max: 40 }, conditions: [], deathSaves: { successes: 0, failures: 0 },
    tempHp: 0, stats: { dex: 10, con: 12, wis: 10, int: 10 },
    economy: get('baseEconomy')(), sizeCategory: 'Medium', ac: 5, ...over });
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };

  const resolved = () => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Vampiric Touch');
    let initial = A.migrateState(A.makeDefaultState());
    initial.entities = {
      c: { ...mk('c', { hp: { current: 20, max: 40 } }), type: 'PC', class: 'Wizard',
        level: 9, spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
        items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
          equipped: true, spellFocus: true }] },
      a: mk('a'),
    };
    initial.initiative = { active: false };
    initial = A.reducer(initial, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
    let latest = initial;
    let applied = null;
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'),
        { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let i = 0; i < 8; i += 1) {
        tick(1000);
        const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
        const apply = buttons.find(b => /^Apply/.test(text(b).trim()));
        if (apply) { applied = text(apply).trim(); H.act(() => { apply.props.onClick(); }); break; }
        const roll = buttons.find(b => /Roll/.test(text(b)));
        if (roll) H.act(() => { roll.props.onClick(); });
      }
      tree.unmount();
    });
    return { latest, applied };
  };

  // the to-hit is a real d20 and a natural 1 always misses, so a single run is
  // flaky about 5% of the time. Retry until it connects - the clause under test
  // is the HEALING, not the attack roll.
  const resolvedHit = () => {
    for (let i = 0; i < 20; i += 1) {
      const out = resolved();
      if (/Apply \d+/.test(String(out.applied))) return out;
    }
    throw new Error('twenty casts in a row failed to hit AC 5');
  };

  test('it reaches an Apply and damages the target', () => {
    const { latest, applied } = resolvedHit();
    assert.match(String(applied), /Apply \d+/);
    assert.ok(latest.entities.a.hp.current < 40);
  });

  test('and the caster drinks half of it', () => {
    // v23.0 wired the clause. This asserted the caster was NOT healed while the
    // gap was open; the change is the fix.
    const { latest, applied } = resolvedHit();
    const dealt = Number(String(applied).match(/\d+/)[0]);
    const expected = Math.floor(dealt / 2);
    assert.equal(latest.entities.c.hp.current, 20 + expected,
      `dealt ${dealt}, so the caster should have healed ${expected}`);
  });

  test('the healing is half, rounded down', () => {
    assert.equal(get('vampiricTouchHealing')(15, null), 7);
    assert.equal(get('vampiricTouchHealing')(0, null), 0);
  });

  test('and the cast SAYS the caster drank, rather than moving its bar in silence', () => {
    // v25.5: `ENTITY_HP_ADJUST` logs nothing of its own, so the caster's hit
    // points rose with no line anywhere explaining it - the weapon drain two
    // blocks down in the same function logged its heal and this one did not.
    // The deleted `SPELL_VAMPIRIC_TOUCH` case said it. (CONTRACT 11ip)
    //
    // This used to count `vampiricTouchHealing(` in the source text and assert
    // the number was 3. That told us a caller existed somewhere, not that the
    // caster was fed, and it broke the moment a case was deleted - which is
    // what source-text assertions do instead of failing on real regressions.
    const { latest, applied } = resolvedHit();
    const dealt = Number(String(applied).match(/\d+/)[0]);
    const expected = Math.floor(dealt / 2);
    if (expected === 0) return;                   // 1 point of damage drains nothing
    assert.match((latest.chat || []).map(m => m.text || '').join('\n'),
      new RegExp(`regains ${expected} HP from the necrotic damage dealt`));
  });

  test('the cinematic carries the drain target', () => {
    // a missing flag would heal nobody and look like the clause being ignored
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Vampiric Touch');
    assert.equal(sp.customResolution, 'vampiric-touch');
  });

  test('the engine itself computes half, so only the wiring is missing', () => {
    assert.equal(get('vampiricTouchHealing')(10, {}), 5);
  });
});

// ============================================================================
// SLEEP IGNORES ITS HIT-POINT POOL (v22.5)
// ----------------------------------------------------------------------------
// § 22.1 found Sleep lands at cast time and called the ordering rule
// "unchecked". Checked now: `resolveSleep`'s only caller is the dead
// `SPELL_SLEEP` case, so the generic path applies the condition to EVERY target
// with no pool at all.
//
// Cast at three creatures of 5, 60 and 80 hit points, a 1st-level Sleep (5d8,
// at most 40) puts all three down. The rule is that it works through them in
// ascending hit points until the pool runs out.
// ============================================================================
describe('Sleep applies to everyone, pool or no pool', () => {
  const mk = (id, hp) => ({ id, name: id, type: 'Monster', hp: { current: hp, max: hp },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium', ac: 12 });
  const castAt = (targets) => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Sleep');
    const st = A.migrateState(A.makeDefaultState());
    const entities = { c: { ...mk('c', 40), type: 'PC', class: 'Wizard', level: 9,
      spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }] } };
    for (const [id, hp] of targets) entities[id] = mk(id, hp);
    st.entities = entities;
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'x',
      isDM: true, targetIds: targets.map(([id]) => id) } });
  };
  const asleep = (st, id) => plain(st.entities[id].conditions).includes('Unconscious');

  test('a weak creature falls asleep, which is correct', () => {
    assert.equal(asleep(castAt([['a', 5]]), 'a'), true);
  });

  test('and one far beyond the pool is NOT touched', () => {
    // v22.7 wired the router. This asserted the opposite while the gap was
    // open; the change is the fix, not a regression.
    const st = castAt([['a', 5], ['b', 60], ['d', 80]]);
    assert.equal(asleep(st, 'd'), false, 'the hit-point pool is being ignored again');
    assert.match((st.chat || []).map(m => m.text || '').join(' '), /left in the pool/);
  });

  test('the cast reports the pool it rolled and what went unspent', () => {
    // v25.5: this used to count `resolveSleep(` in the source text and insist
    // on 3 - definition, the dead case, and v22.7's resolver. Deleting the
    // dead case made it 2 and failed a test that was never about behaviour.
    // What the count was standing in for is observable: a real cast now says
    // the pool it rolled, what each sleeper cost it, and what was left, which
    // is the only way a player can check the ordering rule for themselves.
    // (CONTRACT 11ip)
    const log = (st) => (st.chat || []).map(m => m.text || '').join('\n');
    const st = castAt([['a', 5], ['b', 60]]);
    const roll = log(st).match(/rolls 5d8 = (\d+) hit points of Sleep/);
    assert.ok(roll, `no pool was reported:\n${log(st)}`);
    const pool = Number(roll[1]);
    assert.ok(pool >= 5 && pool <= 40, `5d8 cannot total ${pool}`);
    assert.match(log(st), /a falls asleep \(5 HP from the pool\)/);
    const left = log(st).match(/(\d+) hit points of the pool go unused/);
    assert.ok(left, `nothing accounted for the leftover:\n${log(st)}`);
    assert.equal(Number(left[1]), pool - 5, 'the leftover does not reconcile with the roll');
  });

  test('and it would have stopped at the pool', () => {
    // the engine is right; only the wiring is missing
    // candidates are ENTITY-shaped: `hp: { current }`, not a bare number. A
    // bare number read as 0 and put everyone to sleep, which looked like the
    // engine being wrong rather than the call.
    const cand = (id, hp) => ({ id, name: id, hp: { current: hp, max: hp } });
    const res = plain(get('resolveSleep')([cand('a', 5), cand('d', 80)], 40));
    assert.deepEqual(res.asleep.map(x => x.id), ['a']);
    assert.deepEqual(res.skipped.map(x => x.id), ['d']);
    assert.match(res.skipped[0].reason, /only \d+ left in the pool/);
  });
});

// ============================================================================
// THE SPELL FAMILY, FINISHED (v22.6)
// ----------------------------------------------------------------------------
// All ten per-spell cases are now diffed. Two patterns:
//
//   superseded (2)        the generic path does the whole job
//   superseded-except (8) it does most of it, and one clause has no live caller
//
// These pin the two that a player would notice, and the one that proves the
// generic path is not simply inert.
// ============================================================================
describe('What the generic spell path does and does not carry', () => {
  test('healing reaches a target generically', () => {
    // `buildSpellTargetAttack` is called by resolveTargetedSpellCast and puts
    // `spellHeal` on the cinematic, which the layer applies
    // v26.104: the targeted cast and the area screen reach it through ONE
    // caller, `resolveSpell` (CONTRACT 11mv); the live route is checked by name
    assert.match(APP_SRC, /buildSpellTargetAttack\(rolled, caster, ent, saveDc, \{ rng \}\)/,
      'the heal builder lost its live caller');
    assert.match(APP_SRC, /resolveSpell\(state, \{ casterId: caster\.id, spell, targetIds: ids, dc \}\)/,
      'the targeted cast no longer builds through the one resolver');
    assert.match(APP_SRC, /atk\.spellHeal\) dispatch\(\{ type: 'ENTITY_HP_ADJUST'/);
  });

  test('and Mage Armor is granted by a live cast now', () => {
    // `mageArmor:` is written in exactly one place, the dead case. The other
    // mention reads it as null when recomputing AC from worn armour.
    // v22.8 added the library key this test was written to prompt for. The
    // write is still in two places - the dead case and the resolver - but the
    // resolver is now reachable, which is the whole point.
    const spell = get('STANDARD_SPELLS').find(x => x.name === 'Mage Armor');
    assert.equal(spell.customResolution, 'mage-armor');
    assert.ok(get('CUSTOM_RESOLVERS')['mage-armor'],
      'the spell routes to a resolver that does not exist');
  });

  test('and the modifier specs have no live caller either', () => {
    const calls = (APP_SRC.match(/spellModifierSpecs\(/g) || []).length;
    assert.equal(calls, 2, `now ${calls - 1} callers`);
  });

  test('every per-spell case is triaged', () => {
    execFileSync('node', ['tools/list-dead-actions.js'], { cwd: ROOT });
    const doc = fs.readFileSync(path.join(ROOT, 'TRIAGE-DEAD-ACTIONS.md'), 'utf8');
    const rows = doc.split('\n').filter(l => /^\| `SPELL_/.test(l));
    const untriaged = rows.filter(l => /untriaged|needs-diff/.test(l));
    assert.deepEqual(untriaged.map(l => l.slice(0, 32)), [],
      'a spell case slipped back to untriaged');
  });
});

// ============================================================================
// A SLEEPING CREATURE CAN BE WOKEN (v24.0)
// ----------------------------------------------------------------------------
// `magicalSleep` marks WHY a creature is unconscious. Damage clears it, and
// `WAKE_CREATURE` lets an ally shake it awake. § 11hn's resolver set the
// conditions and not the marker, so a creature slept by the LIVE path could not
// be woken by anything - a gap I introduced while closing a different one.
// ============================================================================
describe('Sleep leaves a creature that can wake', () => {
  const mk = (id, hp) => ({ id, name: id, type: 'Monster', hp: { current: hp, max: hp },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  const slept = () => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Sleep');
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: { ...mk('c', 40), type: 'PC', class: 'Wizard', level: 9,
      spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }] }, a: mk('a', 5) };
    st.initiative = { active: false };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
  };
  const asleep = (st) => plain(st.entities.a.conditions).includes('Unconscious');

  test('it is marked as magically asleep, not merely unconscious', () => {
    const fx = plain(slept().entities.a.magicalSleep || null);
    assert.ok(fx, 'nothing can tell this creature apart from one at 0 hit points');
    assert.equal(fx.spellName, 'Sleep');
  });

  test('the marker records who cast it', () => {
    assert.equal(plain(slept().entities.a.magicalSleep).sourceId, 'c');
  });

  test('damage wakes it', () => {
    const hit = A.reducer(slept(), { type: 'ENTITY_HP_ADJUST', id: 'a', delta: -1,
      source: 'a poke' });
    assert.equal(asleep(hit), false, 'it slept through being hit');
  });

  test('and an ally can shake it awake', () => {
    assert.equal(asleep(A.reducer(slept(), { type: 'WAKE_CREATURE', id: 'a' })), false);
  });

  test('but a creature that is not magically asleep is left alone', () => {
    // WAKE_CREATURE must not be a free unconsciousness cure
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { a: { ...mk('a', 0), conditions: ['Unconscious'] } };
    const out = A.reducer(st, { type: 'WAKE_CREATURE', id: 'a' });
    assert.ok(plain(out.entities.a.conditions).includes('Unconscious'));
    assert.match((out.chat || []).map(m => m.text || '').join(' '), /not magically asleep/);
  });
});

// ============================================================================
// SLEEP HAS NO DURATION IN EITHER PATH (v24.1)
// ----------------------------------------------------------------------------
// § 11ia missed `magicalSleep` because I read the dead case clause by clause
// and still skipped a field. So I re-diffed all three cast-time resolvers
// FIELD BY FIELD against their dead originals. Two fields were in the dead
// Sleep case and not in the live one:
//
//   lastSleepResult          written by the dead case, read nowhere
//   magicalSleep.expiresAtRound  written by the dead case, read nowhere
//
// Neither was ported, because porting a write nothing reads moves a dead field
// from one path to the other. The second is worth recording as a RULES gap
// rather than a porting one: Sleep lasts one minute, and NOTHING in either
// path ever ends it on time. A creature stays asleep until it takes damage or
// an ally wakes it. These tests pin that, so the day someone implements the
// duration they find a failing test naming the thing they just fixed rather
// than silence.
// ============================================================================
describe('Sleep has no duration in either path', () => {
  const mk = (id, hp) => ({ id, name: id, type: 'Monster', hp: { current: hp, max: hp },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  const slept = () => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Sleep');
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: { ...mk('c', 40), type: 'PC', class: 'Wizard', level: 9,
      spellSlotsUsed: {}, spellbook: [{ ...sp, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }] }, a: mk('a', 5) };
    // INIT_ADVANCE reads `entries` / `entityId`; an `order` / `id` shape of my
    // own invention would have made every round-advance a silent no-op and this
    // test a tautology.
    st.initiative = { active: true, round: 1, turn: 0,
      entries: [{ entityId: 'a', init: 12 }, { entityId: 'c', init: 10 }] };
    return A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
  };
  const asleep = (st) => plain(st.entities.a.conditions).includes('Unconscious');

  test('the live marker carries no expiry at all', () => {
    const fx = plain(slept().entities.a.magicalSleep);
    assert.ok(fx, 'precondition: the creature is magically asleep');
    assert.equal(fx.expiresAtRound, undefined,
      'something writes an expiry now - if anything ENFORCES it, CONTRACT 11ib and RULES-MATRIX row 18 are wrong');
    // v25.5: this used to also count `magicalSleep.*expiresAtRound` lines in
    // the source text and insist on exactly one - the dead `SPELL_SLEEP` case
    // that wrote the field. Deleting that case took the count to zero and
    // failed the test, which is the whole problem with asserting against
    // source: the assertion broke on a correct change and would not have
    // noticed a reader that read the field under another name. The behavioural
    // half above is the part that could ever catch a regression, and the two
    // tests below prove the absence of enforcement by advancing the clock.
    // (CONTRACT 11ip)
  });

  test('a sleeper survives thirty rounds of the clock advancing', () => {
    let st = slept();
    assert.equal(asleep(st), true, 'precondition: asleep on round 1');
    for (let i = 0; i < 30; i += 1) st = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.ok(Number(st.initiative?.round) > 1, 'the rounds did not advance');
    assert.equal(asleep(st), true,
      'Sleep now expires on its own - good, but CONTRACT 11ib and RULES-MATRIX need updating');
  });

  test('so damage remains the only thing that ends it', () => {
    let st = slept();
    for (let i = 0; i < 12; i += 1) st = A.reducer(st, { type: 'INIT_ADVANCE' });
    const hit = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'a', delta: -1, source: 'a poke' });
    assert.equal(asleep(hit), false, 'it slept through being hit after the clock moved');
  });

  test('lastSleepResult is written by nothing and read by nothing', () => {
    assert.equal(slept().lastSleepResult, undefined,
      'the live path writes lastSleepResult; if a reader exists, this test is stale');
    const hits = APP_SRC.split('\n').filter(l => /lastSleepResult/.test(l));
    assert.equal(hits.length, 1, 'lastSleepResult has gained a second mention - check for a reader');
  });
});

// ============================================================================
// AID REPORTS AN UPCAST HONESTLY (v24.1)
// ----------------------------------------------------------------------------
// `applyHpMaxBonus` returns only the DIFFERENCE when it replaces a weaker Aid.
// The live resolver printed that difference as though it were the whole bonus,
// so recasting Aid at 3rd level on a creature already carrying the 2nd-level
// one said "increase by 5" when the creature gained 5 ON TOP OF 5. The dead
// case said "5 more"; the re-diff found it and it is ported. (CONTRACT 11ib)
// ============================================================================
describe('Aid distinguishes a fresh casting from an upcast', () => {
  const mk = (id, hp) => ({ id, name: id, type: 'Monster', hp: { current: hp, max: hp },
    conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10 }, economy: get('baseEconomy')(),
    sizeCategory: 'Medium' });
  const cast = (st, level) => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === 'Aid');
    const next = { ...st, entities: { ...st.entities,
      c: { ...st.entities.c, spellbook: [{ ...sp, id: 'x', prepared: true }] } } };
    return A.reducer(next, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'], castAtLevel: level } });
  };
  const base = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { c: { ...mk('c', 40), type: 'PC', class: 'Cleric', level: 9,
      spellSlotsUsed: {}, spellbook: [],
      items: [{ id: 'f', name: 'Holy Symbol', list: 'equipment', qty: 1,
        equipped: true, spellFocus: true }] }, a: mk('a', 10) };
    st.initiative = { active: false };
    return st;
  };
  const lines = (st) => (plain(st.chat) || []).map(m => m.text || '').join(' | ');

  test('a first casting reports the whole bonus', () => {
    const out = cast(base(), 2);
    assert.match(lines(out), /increase by 5\./, lines(out));
    assert.doesNotMatch(lines(out), /more/);
  });

  test('an upcast over it reports only what was gained, as "more"', () => {
    const out = cast(cast(base(), 2), 3);
    assert.match(lines(out), /increase by 5 more\./,
      'an upcast reads as though the creature gained only 5 in total');
  });

  test('and the hit points bear that out: 5 then 5 more', () => {
    const once = cast(base(), 2);
    assert.equal(plain(once.entities.a.hp).current, 15);
    const twice = cast(once, 3);
    assert.equal(plain(twice.entities.a.hp).current, 20,
      'the second casting did not stack the difference');
  });

  test('a weaker recast is wasted and says so', () => {
    const out = cast(cast(base(), 3), 2);
    assert.match(lines(out), /already has a stronger Aid/);
    assert.equal(plain(out.entities.a.hp).current, 20, 'the weaker casting changed the hit points');
  });
});

// ============================================================================
// THE OTHER THREE MODIFIER SPELLS (v24.6)
// ----------------------------------------------------------------------------
// § 11if gave the roll-modifier engine a producer and wired only the targets
// resolved DIRECTLY, so Bless worked and Bane, Faerie Fire and Guiding Bolt
// still did nothing: each gates its modifier on a saving throw or an attack
// roll, and that outcome is not known until the cinematic resolves.
//
// Driven with the § 11hj procedure, with two corrections to it:
//
//   1. WAIT for a control rather than assuming one tick reveals it. The 1500ms
//      step that works for Burning Hands leaves Guiding Bolt's to-hit phase
//      mid-animation, and a harness that reads "no buttons" as "finished" makes
//      a working feature look broken. That cost a false diagnosis here.
//   2. RETRY, because the outcome is rolled. A DC of 15 against a -5 save still
//      ties on a natural 20, and a target with AC 1 is still missed by a
//      natural 1 - so a single run is a 5-15% coin flip either way. The § 11hs
//      rule: retry until the case under test occurs, never weaken the assertion
//      to "either outcome is fine".
// (CONTRACT 11ig)
// ============================================================================
describe('A modifier spell that waits on a save or a hit', () => {
  const React = H.React;
  const mk = (id, over = {}) => ({ id, name: id, type: 'Monster',
    hp: { current: 40, max: 40 }, conditions: [],
    deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
    stats: { dex: 10, con: 12, wis: 10, int: 10, cha: 10, str: 10 },
    economy: get('baseEconomy')(), sizeCategory: 'Medium', ac: 12, ...over });
  // the caster class matters: Faerie Fire is not on a cleric's list, and the
  // cast is REFUSED rather than failing quietly, which is how the fixture error
  // announced itself
  const afterCast = (spellName, { cls = 'Cleric', focus = 'Holy Symbol', target = {} } = {}) => {
    const sp = get('STANDARD_SPELLS').find(x => x.name === spellName);
    assert.ok(sp, `${spellName} is not in the library`);
    assert.ok(Array.isArray(sp.modifiers) && sp.modifiers.length,
      `${spellName} has no modifiers block, so this test is aimed at the wrong spell`);
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      c: { ...mk('c'), type: 'PC', class: cls, level: 17, spellSlotsUsed: {},
        stats: { wis: 20, dex: 10, con: 12, int: 10, cha: 20, str: 10 },
        spellbook: [{ ...sp, id: 'x', prepared: true }],
        items: [{ id: 'f', name: focus, list: 'equipment', qty: 1,
          equipped: true, spellFocus: true }] },
      a: mk('a', target),
    };
    st.initiative = { active: false };
    const out = A.reducer(st, { type: 'SPELL_CAST',
      request: { casterId: 'c', spellId: 'x', isDM: true, targetIds: ['a'] } });
    const chat = (plain(out.chat) || []).map(m => m.text || '').join(' | ');
    assert.doesNotMatch(chat, /is not on|cannot cast/, `the cast was refused: ${chat}`);
    return out;
  };
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  const resolve = (initial) => {
    let latest = initial;
    const steps = [];
    const Host = () => {
      const [s, d] = React.useReducer(A.reducer, initial);
      latest = s;
      return React.createElement(get('AttackCinematicLayer'),
        { state: s, dispatch: d, isDM: true, myPeerId: 'dm' });
    };
    H.withFakeTimers(({ tick }) => {
      const tree = H.renderTree(Host, {});
      for (let step = 0; step < 8; step += 1) {
        let next = null;
        let labels = [];
        // wait for the phase to reveal its control instead of assuming it has
        for (let w = 0; w < 10 && !next; w += 1) {
          tick(600);
          const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
          labels = buttons.map(b => text(b).trim()).filter(Boolean);
          // the ACTION first; a miss offers only Dismiss, and a loop that does
          // not click it leaves `activeAttack` set, which reads as "the run
          // never finished" rather than "the attack missed"
          next = buttons.find(b => /Roll|Apply|Confirm|Resolve/i.test(text(b)))
            || buttons.find(b => /Dismiss/i.test(text(b)));
        }
        steps.push(labels);
        if (!next) break;
        H.act(() => { next.props.onClick(); });
      }
      tree.unmount();
    });
    return { latest, steps };
  };
  const modsOn = (st, id) => (plain(st.rollModifiers) || []).filter(m => m.targetId === id);
  // retry until the rolled outcome under test happens
  const until = (make, ok, what, tries = 30) => {
    for (let i = 0; i < tries; i += 1) {
      const out = resolve(make());
      if (ok(out.latest)) return out;
    }
    assert.fail(`${what} did not happen in ${tries} runs`);
  };

  const BANE = { cls: 'Cleric', target: { stats: { cha: 1, dex: 10, con: 12, wis: 10, int: 10, str: 10 } } };
  const FIRE = { cls: 'Druid', focus: 'Druidic Focus',
    target: { stats: { dex: 1, cha: 10, con: 12, wis: 10, int: 10, str: 10 } } };

  test('Bane queues its target for a Charisma save, not a direct resolve', () => {
    const st = afterCast('Bane', BANE);
    const atk = plain(st.activeAttack);
    assert.ok(atk, 'Bane resolved with no cinematic, so there is no save to fail');
    assert.equal(atk.effect?.save?.ability, 'CHA');
    assert.deepEqual(modsOn(st, 'a'), [], 'the modifier landed before the save was rolled');
  });

  test('the queued attack carries the spec, so no spellbook lookup is needed', () => {
    // a monster's spell need not be in anyone's spellbook
    const atk = plain(afterCast('Bane', BANE).activeAttack);
    assert.ok(atk.modifierSpell, 'nothing for the apply step to instantiate');
    assert.equal(atk.modifierSpell.name, 'Bane');
    assert.ok(Array.isArray(atk.modifierSpell.modifiers) && atk.modifierSpell.modifiers.length);
    assert.equal(atk.modifierCasterId, 'c');
  });

  test('a FAILED save leaves Bane on the target', () => {
    const out = until(() => afterCast('Bane', BANE),
      (s) => modsOn(s, 'a').length > 0, 'a failed Bane save');
    const mods = modsOn(out.latest, 'a');
    assert.deepEqual([...new Set(mods.map(m => m.sourceName))], ['Bane']);
    assert.ok(mods.every(m => m.effect.type === 'negDie'),
      `Bane should subtract, not add: ${JSON.stringify(mods.map(m => m.effect.type))}`);
    assert.equal(mods[0].casterId, 'c');
    assert.ok(mods[0].sourceId, 'no source id, so nothing could clear it by source');
    assert.equal(mods[0].concentration, true, 'Bane concentrates; dropping it must clear these');
  });

  test('and the penalty reaches the target’s next save', () => {
    const out = until(() => afterCast('Bane', BANE),
      (s) => modsOn(s, 'a').length > 0, 'a failed Bane save');
    const collected = plain(A.collectRollModifiers(out.latest,
      { kind: 'save', actorId: 'a', ability: 'wis' })) || [];
    assert.ok(collected.length > 0, 'the record exists but no save would collect it');
    const applied = plain(A.applyRollModifiers(collected, { rng: () => 0.99 }));
    assert.ok((applied.diceMods || []).some(d => d.sign === '-'),
      `the penalty did not reach the roll: ${JSON.stringify(applied)}`);
  });

  test('a SUCCESSFUL save leaves nothing - the gate is real', () => {
    // a SEPARATE fixture: at cha 1 the save succeeds only on a natural 20, so
    // retrying for it is a 1-in-20 hunt. A sturdy target saves better than half
    // the time, which is what makes this outcome reachable at all.
    const STURDY = { cls: 'Cleric',
      target: { stats: { cha: 20, dex: 10, con: 12, wis: 10, int: 10, str: 10 } } };
    const out = until(() => afterCast('Bane', STURDY),
      (s) => modsOn(s, 'a').length === 0 && !plain(s.activeAttack),
      'a successful Bane save');
    assert.deepEqual(modsOn(out.latest, 'a'), []);
  });

  test('Faerie Fire does the same on a failed Dexterity save', () => {
    assert.equal(plain(afterCast('Faerie Fire', FIRE).activeAttack).effect?.save?.ability, 'DEX');
    const mods = modsOn(until(() => afterCast('Faerie Fire', FIRE),
      (s) => modsOn(s, 'a').length > 0, 'a failed Faerie Fire save').latest, 'a');
    assert.ok(mods.some(m => m.applies.kind === 'attackedBy'),
      'Faerie Fire should help whoever attacks the lit creature');
    assert.ok(mods.some(m => m.effect.type === 'suppress'),
      'and should suppress the invisibility it reveals');
  });

  test('Guiding Bolt is gated on the HIT, not on a save', () => {
    const st = afterCast('Guiding Bolt', { target: { ac: 1 } });
    const atk = plain(st.activeAttack);
    assert.equal(atk.effect, null, 'Guiding Bolt has no save to gate on');
    assert.ok(atk.toHit != null, 'it should be an attack roll');
    const mods = modsOn(until(() => afterCast('Guiding Bolt', { target: { ac: 1 } }),
      (s) => s.entities.a.hp.current < 40, 'a hit').latest, 'a');
    assert.ok(mods.length > 0, 'a hit left no advantage behind');
    assert.equal(mods[0].effect.type, 'adv');
    assert.equal(mods[0].applies.kind, 'attackedBy');
  });

  test('a MISS leaves nothing - no damage and no advantage', () => {
    // a natural 20 auto-hits whatever the AC, so this retries for the miss
    const out = until(() => afterCast('Guiding Bolt', { target: { ac: 99 } }),
      (s) => s.entities.a.hp.current === 40 && !plain(s.activeAttack), 'a miss');
    assert.deepEqual(modsOn(out.latest, 'a'), [],
      'the modifier applied on a miss, so the gate is not doing anything');
    // and it got there by being DISMISSED, never applied. The apply step is the
    // only thing that instantiates a modifier, so if a miss ever starts calling
    // it, this gate is all that stands between a miss and a free advantage.
    const offered = out.steps.flat().join(' ');
    assert.match(offered, /Dismiss/, `a miss offered: ${JSON.stringify(out.steps)}`);
    assert.doesNotMatch(offered, /^Apply|\bApply \d/, 'a missed attack offered an Apply');
  });
});
