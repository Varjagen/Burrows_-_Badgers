'use strict';
// ============================================================================
// AN ITEM THAT RECHARGES AT DAWN NEVER DID (v18.4)
// ----------------------------------------------------------------------------
// ItemBuilder offers four periods and writes `uses.per`: short | long | dawn |
// never. Observed before the fix, three wands with their uses spent:
//
//   spent             short:0/3  long:0/3  dawn:0/3
//   via SHORT_REST    short:3/3  long:0/3  dawn:0/3
//   via LONG_REST     short:3/3  long:3/3  dawn:0/3
//   via dawn crossing short:0/3  long:0/3  dawn:0/3
//
// `restoreUsesFor` handled only short and long. `rechargeItems`, which DOES
// understand dawn, reads `item.charges` and never looks at `item.uses`, so it
// never saw a builder-made item. The copy compounded it: four sites wrote
// "a ${per} rest", so a dawn item read "no uses left until a dawn rest".
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');
const { loadRender } = require('./load-app-render.js');

const A = loadApp();
const H = loadRender();

const wand = (per) => ({ id: `w_${per}`, name: `Wand ${per}`, list: 'equipment',
  qty: 1, uses: { max: 3, current: 0, per } });
const charged = (recharge) => ({ id: `c_${recharge}`, name: `Wand ${recharge}`,
  list: 'equipment', qty: 1, charges: { max: 7, recharge, regain: '1d6+1' },
  chargesUsed: 6 });

const world = (items) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { e: { id: 'e', name: 'Ember', type: 'PC', conditions: [],
    hp: { current: 10, max: 10 }, stats: {}, items } };
  st.clockHours = 20;                 // before dawn, so +10h crosses it
  return st;
};
const left = (s, id) => {
  const it = s.entities.e.items.find(i => i.id === id);
  return it.uses ? it.uses.current : A.itemChargeState(it).current;
};
const after = (st, action) => A.reducer(st, action);
const SHORT = { type: 'SHORT_REST', entityIds: ['e'] };
const LONG = { type: 'LONG_REST', entityIds: ['e'] };
const DAWN = { type: 'CLOCK_ADVANCE', hours: 10 };

// ============================================================================
describe('1. A dawn item is restored at dawn, and not by a short rest', () => {
  const st = () => world([wand('dawn')]);

  test('the dawn crossing restores it', () => {
    assert.equal(left(after(st(), DAWN), 'w_dawn'), 3,
      'a dawn item is still permanently spent');
  });

  test('a short rest does NOT', () => {
    assert.equal(left(after(st(), SHORT), 'w_dawn'), 0,
      'a short rest restored a dawn item');
  });

  // v18.7 DECIDED the question v18.5 left open: a long rest DOES restore a
  // dawn-recharge thing. Eight hours normally spans a dawn, it is what the
  // charge table and the feature ternary already did, and the alternative
  // strands every dawn item in a table whose DM never advances the clock.
  test('a long rest DOES restore a dawn item', () => {
    assert.equal(left(after(st(), LONG), 'w_dawn'), 3,
      'a long rest no longer restores a dawn item');
  });
});

describe('2. short and long behave exactly as before', () => {
  const st = () => world([wand('short'), wand('long')]);

  test('a short rest restores short only', () => {
    const s = after(st(), SHORT);
    assert.equal(left(s, 'w_short'), 3);
    assert.equal(left(s, 'w_long'), 0);
  });

  test('a long rest restores both', () => {
    const s = after(st(), LONG);
    assert.equal(left(s, 'w_short'), 3);
    assert.equal(left(s, 'w_long'), 3);
  });

  test('and the dawn crossing restores NEITHER', () => {
    // v18.5: this asserted the opposite. Advancing the clock is not taking a
    // rest, and refreshing per-rest uses was a partial rest nobody asked for.
    const s = after(st(), DAWN);
    assert.equal(left(s, 'w_short'), 0, 'a dawn crossing restored a short-rest item');
    assert.equal(left(s, 'w_long'), 0, 'a dawn crossing restored a long-rest item');
  });
});

describe('3. never is never restored', () => {
  for (const [label, action] of [['a short rest', SHORT], ['a long rest', LONG],
    ['a dawn crossing', DAWN]]) {
    test(`${label} leaves it spent`, () => {
      assert.equal(left(after(world([wand('never')]), action), 'w_never'), 0);
    });
  }
});

describe('4. Charge-based magic items are unaffected', () => {
  const st = () => world([charged('dawn')]);

  test('the dawn crossing still restores them', () => {
    assert.equal(left(after(st(), DAWN), 'c_dawn'), 7);
  });

  test('a long rest still does', () => {
    assert.equal(left(after(st(), LONG), 'c_dawn'), 7);
  });

  test('a short rest still does not', () => {
    assert.equal(left(after(st(), SHORT), 'c_dawn'), 1);
  });

  test('and a shortRest-charged item now recharges on a short rest', () => {
    // the window was advertised and never driven: SHORT_REST called
    // rechargeItems at all
    const s = after(world([charged('shortRest')]), SHORT);
    assert.equal(left(s, 'c_shortRest'), 7,
      'the shortRest window is still dead');
  });
});

describe('5. The label for a dawn item does not say "rest"', () => {
  const phrase = H.get('usesPeriodPhrase');

  test('dawn reads as dawn', () => {
    assert.equal(phrase('dawn'), 'dawn');
    assert.equal(/rest/.test(phrase('dawn')), false, 'dawn is not a rest');
  });

  test('the rests still read as rests', () => {
    assert.match(phrase('short'), /short rest/);
    assert.match(phrase('long'), /long rest/);
  });

  test('never reads as never', () => {
    assert.equal(phrase('never'), 'never');
  });

  test('an unknown period falls back to a long rest', () => {
    assert.equal(phrase(undefined), 'a long rest');
  });

  test('and the builder offers the period the engine restores', () => {
    const list = H.get('USES_PER') || [];
    assert.ok(list.some(([v]) => v === 'dawn'),
      'the builder cannot offer a period the engine now honours');
  });
});

describe('6. Old saves still open', () => {
  // nothing was migrated - both shapes are still read where they were - so the
  // test is that an entity carrying BOTH systems survives migrateState intact
  test('an entity with uses and chargesUsed keeps both', () => {
    const st = world([wand('dawn'), charged('dawn')]);
    const migrated = A.migrateState(JSON.parse(JSON.stringify(st)));
    const items = migrated.entities.e.items;
    assert.equal(items.find(i => i.id === 'w_dawn').uses.max, 3);
    assert.equal(items.find(i => i.id === 'c_dawn').chargesUsed, 6);
  });

  test('and its remaining uses survive', () => {
    const st = world([{ ...wand('short'), uses: { max: 3, current: 2, per: 'short' } }]);
    const migrated = A.migrateState(JSON.parse(JSON.stringify(st)));
    assert.equal(migrated.entities.e.items[0].uses.current, 2);
  });
});

// ============================================================================
// ADVANCING THE CLOCK IS NOT TAKING A REST (v18.5)
// ----------------------------------------------------------------------------
// v18.4 gave the dawn window `['dawn', 'long', 'short']`. The containment
// dawn > long > short reads naturally and is wrong: dawn is a magic-item
// recharge convention, long and short are rests a creature has to TAKE.
//
// Observed, one PC with a per-long-rest item use spent:
//
//                       item uses(long)  hp     spellSlotsUsed  pactSlots.used
//   spent               0/3              5/30   {"1":4,"2":2}   2
//   after LONG_REST     3/3              30/30  {}              0
//   after CLOCK_ADVANCE 3/3              5/30   {"1":4,"2":2}   2
//
// A DM advancing time for travel silently refreshed every per-rest item and
// weapon ability for every creature, while everything else stayed spent - a
// partial rest nobody asked for and nobody could see.
// ============================================================================
describe('A dawn crossing restores dawn items and nothing else', () => {
  const rested = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'Ember', type: 'PC', conditions: [],
      hp: { current: 5, max: 30 }, stats: {},
      items: [wand('short'), wand('long'), wand('dawn')],
      spellSlotsUsed: { 1: 4, 2: 2 }, pactSlots: { max: 2, used: 2 },
      featureUses: { secondWind: 1 } } };
    st.clockHours = 20;
    return st;
  };
  const dawn = () => A.reducer(rested(), DAWN);

  test('1. a short-rest item is NOT restored by a dawn crossing', () => {
    assert.equal(left(dawn(), 'w_short'), 0);
  });

  test('2. nor is a long-rest item', () => {
    assert.equal(left(dawn(), 'w_long'), 0);
  });

  test('3. a dawn item still IS - the v18.4 fix stays fixed', () => {
    assert.equal(left(dawn(), 'w_dawn'), 3,
      'the dawn recharge regressed while narrowing the window');
  });

  test('4. rests still restore what they always did', () => {
    const short = A.reducer(rested(), SHORT);
    assert.equal(left(short, 'w_short'), 3);
    assert.equal(left(short, 'w_long'), 0);
    const long = A.reducer(rested(), LONG);
    assert.equal(left(long, 'w_short'), 3);
    assert.equal(left(long, 'w_long'), 3);
  });

  // 5. the explicit ones: the next person widening the dawn window has to
  // argue with a test rather than with a table
  test('5a. hit points are untouched', () => {
    assert.equal(dawn().entities.e.hp.current, 5, 'the clock healed the party');
  });

  test('5b. spell slots are untouched', () => {
    assert.deepEqual({ ...dawn().entities.e.spellSlotsUsed }, { 1: 4, 2: 2 },
      'the clock refunded spell slots');
  });

  test('5c. pact slots are untouched', () => {
    assert.equal(dawn().entities.e.pactSlots.used, 2, 'the clock refunded pact slots');
  });

  test('5d. feature uses are untouched', () => {
    assert.deepEqual({ ...(dawn().entities.e.featureUses || {}) }, { secondWind: 1 },
      'the clock restored a feature use');
  });

  test('5e. and a LONG REST does restore all four, so the contrast is real', () => {
    const e = A.reducer(rested(), LONG).entities.e;
    assert.equal(e.hp.current, 30);
    assert.deepEqual({ ...e.spellSlotsUsed }, {});
    assert.equal(e.pactSlots.used, 0);
  });
});

// ============================================================================
// ONE TABLE, THREE SYSTEMS, SAME ANSWERS (v18.7)
// ----------------------------------------------------------------------------
// Three tables answered "which periods does this window restore" and gave three
// answers. Two items a user would describe identically, on the same long rest:
//
//   uses.per = 'dawn'         -> 0/3   (WINDOW_RESTORES_USES omitted dawn)
//   charges.recharge = 'dawn' -> 3/3   (RECHARGE_WINDOWS included longRest)
//
// and a dawn FEATURE was restored by a long rest via a third answer, an inline
// ternary. Folding also exposed RECHARGE_WINDOWS being INVERTED - written
// window-keyed, read recharge-keyed - so a short rest restored `longRest`
// charges and a long rest did not restore `shortRest` ones.
//
// The table below is the specification. Every system is asserted against the
// SAME expectations.
// ============================================================================
describe('Every system answers the same for every window', () => {
  const featureState = () => ({
    f_short: { recharge: 'short', used: 1 },
    f_long: { recharge: 'long', used: 1 },
    f_dawn: { recharge: 'dawn', used: 1 },
  });
  const charged = (recharge) => ({ id: `c_${recharge}`, name: 'C', list: 'equipment',
    qty: 1, charges: { max: 7, recharge }, chargesUsed: 6 });
  const bench = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { e: { id: 'e', name: 'Ember', type: 'PC', conditions: [],
      hp: { current: 10, max: 10 }, stats: {},
      items: [wand('short'), wand('long'), wand('dawn'),
        charged('dawn'), charged('longRest'), charged('shortRest')],
      featureUses: featureState() } };
    st.clockHours = 20;
    return st;
  };
  const run = (action) => A.reducer(bench(), action);
  const usesOk = (s, per) => left(s, `w_${per}`) === 3;
  const chargeOk = (s, recharge) => {
    const it = s.entities.e.items.find(i => i.id === `c_${recharge}`);
    return A.itemChargeState(it).current === 7;
  };
  const featureOk = (s, per) => (s.entities.e.featureUses[`f_${per}`] || {}).used === 0;

  // window -> which periods it restores, for ALL THREE systems
  const SPEC = [
    ['a short rest', SHORT, { short: true, long: false, dawn: false }],
    ['a long rest', LONG, { short: true, long: true, dawn: true }],
    ['a dawn crossing', DAWN, { short: false, long: false, dawn: true }],
  ];
  // the charge vocabulary spells the same three periods differently
  const CHARGE_NAME = { short: 'shortRest', long: 'longRest', dawn: 'dawn' };

  for (const [label, action, expect] of SPEC) {
    for (const period of ['short', 'long', 'dawn']) {
      const want = expect[period];
      test(`${label}: a ${period} item USE is ${want ? '' : 'not '}restored`, () => {
        assert.equal(usesOk(run(action), period), want);
      });

      test(`${label}: a ${period} item CHARGE is ${want ? '' : 'not '}restored`, () => {
        assert.equal(chargeOk(run(action), CHARGE_NAME[period]), want);
      });

      test(`${label}: a ${period} FEATURE is ${want ? '' : 'not '}restored`, () => {
        assert.equal(featureOk(run(action), period), want);
      });
    }
  }

  test('2. the three dawn things agree on a long rest', () => {
    // the headline symptom: identical to a user, three different answers
    const s = run(LONG);
    assert.deepEqual(
      { use: usesOk(s, 'dawn'), charge: chargeOk(s, 'dawn'), feature: featureOk(s, 'dawn') },
      { use: true, charge: true, feature: true });
  });

  test('and they agree on a dawn crossing too', () => {
    const s = run(DAWN);
    assert.deepEqual(
      { use: usesOk(s, 'dawn'), charge: chargeOk(s, 'dawn'), feature: featureOk(s, 'dawn') },
      { use: true, charge: true, feature: true });
  });

  test('and on a short rest', () => {
    const s = run(SHORT);
    assert.deepEqual(
      { use: usesOk(s, 'dawn'), charge: chargeOk(s, 'dawn'), feature: featureOk(s, 'dawn') },
      { use: false, charge: false, feature: false });
  });

  test('3. a long rest includes a short rest, for charges as well', () => {
    // RECHARGE_WINDOWS read the other way round: a LONG rest left a
    // shortRest-charge item spent, and a SHORT rest refilled a longRest one
    const s = run(LONG);
    assert.equal(chargeOk(s, 'shortRest'), true, 'a long rest skipped a short-rest item');
    assert.equal(chargeOk(run(SHORT), 'longRest'), false,
      'a short rest refilled a long-rest item');
  });
});
