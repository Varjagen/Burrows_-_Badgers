'use strict';
// ============================================================================
// UNIFIED TARGET SELECTION (v9.29)
// ----------------------------------------------------------------------------
// Three targeting paths had grown separately and disagreed at the edges. One
// context now describes what is being aimed and one resolver answers "may I
// target this, and if not why" for every caller.
//
// Selections are TOKEN ids, not entity ids - two identical goblins share a stat
// block but are different creatures, and a spell targeting "three creatures"
// must be able to pick two of them. That distinction has its own block.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  makeTargetingContext, targetsAreAllied, evaluateTarget, evaluateAllTargets,
  addTarget, removeTarget, clearTargets, selectedTargetList, targetingStatus,
  targetingNavigate, targetingContextForWeapon, targetingContextForSpell,
  targetingContextForHelp, STANDARD_SPELLS, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => { const s = STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return s; };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 14, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [], economy: {}, ...o,
});
// pc at 0, ally at 5 ft, orc at 30 ft, a SECOND orc at 35 ft sharing the same
// stat block, and one token on another map
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' }, other: { id: 'other' } },
  entities: {
    pc: E(), ally: E({ id: 'ally', name: 'Brann' }),
    orcA: E({ id: 'orcA', name: 'Orc', type: 'Monster' }),
    orcB: E({ id: 'orcB', name: 'Orc', type: 'Monster' }),
    far: E({ id: 'far', name: 'Rat', type: 'Monster' }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'ally', mapId: 'm', x: 5 * PX, y: 0 },
    t3: { id: 't3', entityId: 'orcA', mapId: 'm', x: 30 * PX, y: 0 },
    t4: { id: 't4', entityId: 'orcB', mapId: 'm', x: 35 * PX, y: 0 },
    tOther: { id: 'tOther', entityId: 'far', mapId: 'other', x: 0, y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn lights: {},
  ...over,
});
const ctx = (o = {}) => makeTargetingContext({ actorId: 'pc', ...o });
const ev = (tokenId, o = {}, s = world()) => evaluateTarget(s, ctx(o), tokenId);

// ============================================================================
describe('The context describes everything', () => {
  test('every field from the brief is present', () => {
    const c = ctx();
    for (const f of ['actorId', 'sourceKind', 'minTargets', 'maxTargets', 'targetKinds',
      'rangeFt', 'reachFt', 'requiresSight', 'requiresLineOfEffect',
      'allowDuplicates', 'allyOnly', 'hostileOnly', 'coverApplies', 'selected']) {
      assert.ok(f in c, `missing ${f}`);
    }
  });
  test('defaults are conservative', () => {
    const c = ctx();
    assert.equal(c.requiresSight, true);
    assert.equal(c.requiresLineOfEffect, true);
    assert.equal(c.allowDuplicates, false);
    assert.equal(c.maxTargets, 1);
  });
  test('selections start empty', () => isEmpty(ctx().selected));
});

// ============================================================================
describe('Token instances, not entity definitions', () => {
  test('two tokens sharing a stat block are DIFFERENT targets', () => {
    let c = ctx({ maxTargets: 3, rangeFt: 60 });
    c = addTarget(world(), c, 't3').ctx;
    const r = addTarget(world(), c, 't4');
    assert.equal(r.ok, true, 'the second orc is a separate creature');
    assert.equal(r.ctx.selected.length, 2);
  });
  test('but the SAME token twice is refused', () => {
    let c = ctx({ maxTargets: 3, rangeFt: 60 });
    c = addTarget(world(), c, 't3').ctx;
    assert.equal(addTarget(world(), c, 't3').ok, false);
  });
  test('the selection stores token ids', () => {
    const c = addTarget(world(), ctx({ rangeFt: 60 }), 't3').ctx;
    assert.deepEqual([...c.selected], ['t3']);
  });
  test('the list resolves each token to its creature', () => {
    let c = ctx({ maxTargets: 2, rangeFt: 60 });
    c = addTarget(world(), c, 't3').ctx;
    c = addTarget(world(), c, 't4').ctx;
    const list = selectedTargetList(world(), c);
    assert.equal(list.length, 2);
    assert.equal(list[0].entityId, 'orcA');
    assert.equal(list[1].entityId, 'orcB');
    assert.equal(list[0].name, list[1].name, 'they look identical, and that is the point');
  });
});

// ============================================================================
describe('Current-map filtering', () => {
  test('a token on another map is invalid', () => {
    const r = ev('tOther', { rangeFt: 999 });
    assert.equal(r.valid, false);
    assert.match(r.reason, /another map/);
  });
  test('it does not appear in the evaluated list', () => {
    const ids = evaluateAllTargets(world(), ctx({ rangeFt: 999 })).map(t => t.tokenId);
    assert.equal(ids.includes('tOther'), false);
  });
  test('nor in keyboard traversal', () => {
    const seen = new Set();
    let cur = 't1';
    for (let i = 0; i < 8; i++) { cur = targetingNavigate(world(), ctx({ rangeFt: 999, maxTargets: 9 }), cur, 'ArrowRight'); seen.add(cur); }
    assert.equal(seen.has('tOther'), false);
  });
  test('scoping follows the CURRENT map', () => {
    const s = { ...world(), currentMapId: 'other' };
    const ids = evaluateAllTargets(s, ctx({ rangeFt: 999 })).map(t => t.tokenId);
    assert.deepEqual([...ids], ['tOther']);
  });
});

// ============================================================================
describe('Range and reach', () => {
  test('within range is valid', () => {
    assert.equal(ev('t3', { rangeFt: 60 }).valid, true);
  });
  test('beyond range is invalid, with both numbers', () => {
    const r = ev('t3', { rangeFt: 15 });
    assert.equal(r.valid, false);
    // v26.71: edge to edge, as the attack measures (CONTRACT 11ln)
    assert.match(r.detail, /25 ft away/);
    assert.match(r.detail, /range is 15 ft/);
  });
  test('reach takes precedence over range when both are set', () => {
    const r = ev('t3', { reachFt: 5, rangeFt: 999 });
    assert.equal(r.valid, false);
    assert.match(r.detail, /reach is 5 ft/);
  });
  test('no limit means no range check', () => {
    assert.equal(ev('t3', {}).valid, true);
  });
  test('the distance is reported either way', () => {
    // v26.71: edge to edge, as the attack measures (CONTRACT 11ln)
    assert.equal(ev('t3', { rangeFt: 15 }).distFt, 25);
    assert.equal(ev('t3', { rangeFt: 60 }).distFt, 25);
  });
});

// ============================================================================
describe('Sight and invisibility', () => {
  test('an invisible creature cannot be targeted', () => {
    const s = world();
    s.entities.orcA = { ...s.entities.orcA, conditions: ['Invisible'] };
    const r = evaluateTarget(s, ctx({ rangeFt: 60 }), 't3');
    assert.equal(r.valid, false);
    assert.match(r.reason, /cannot see/);
  });
  test('unless sight is not required', () => {
    const s = world();
    s.entities.orcA = { ...s.entities.orcA, conditions: ['Invisible'] };
    assert.equal(evaluateTarget(s, ctx({ rangeFt: 60, requiresSight: false }), 't3').valid, true);
  });
  test('darkness blocks targeting without darkvision', () => {
    const dark = world({ maps: { m: { id: 'm', ambientLight: 'darkness' }, other: { id: 'other' } } });
    assert.equal(evaluateTarget(dark, ctx({ rangeFt: 60 }), 't3').valid, false);
  });
  test('you can always target yourself, sight or not', () => {
    const dark = world({ maps: { m: { id: 'm', ambientLight: 'darkness' }, other: { id: 'other' } } });
    assert.equal(evaluateTarget(dark, ctx({ rangeFt: 60 }), 't1').valid, true);
  });
});

// ============================================================================
describe('Cover', () => {
  test('cover is reported on every evaluation', () => {
    const r = ev('t3', { rangeFt: 60 });
    assert.ok(r.cover, 'so a UI can show it on hover');
    assert.equal(typeof r.cover.level, 'string');
  });
  // v25.8: this test was named "with no obstruction there is none", and its own
  // fixture puts the ally `t2` at (5 ft, 0) - squarely on the line from the
  // caster to the orc at (30 ft, 0). A creature in the way gives HALF cover.
  // It passed because `evaluateTarget` called `coverBetween` with the wrong
  // arguments and measured an empty map, so it never saw the ally at all.
  // The premise is made true by moving the ally out of the line, and the
  // rule the old version was hiding is pinned beside it. (CONTRACT 11is)
  test('with no obstruction there is none', () => {
    const clear = world();
    clear.tokens = { ...clear.tokens, t2: { ...clear.tokens.t2, y: 20 * PX } };
    assert.equal(ev('t3', { rangeFt: 60 }, clear).cover.level, 'none');
  });
  test('but an ally standing in the line gives the target half cover', () => {
    const r = ev('t3', { rangeFt: 60 });
    assert.equal(r.cover.level, 'half', 'the ally in the line of fire was not seen');
    assert.equal(r.valid, true, 'half cover does not stop targeting');
  });
  test('cover can be switched off for effects that ignore it', () => {
    const r = ev('t3', { rangeFt: 60, coverApplies: false });
    assert.match(r.cover.reason, /not considered/);
  });
  test('total cover blocks line of effect', () => {
    // a target the cover service reports as untargetable is refused
    // v25.8: despite its name this only ever exercised the UNBLOCKED case - the
    // fixture has no wall, and the broken cover call could not have seen one.
    // The rule itself, with a real wall, is now asserted in
    // cover-blocks-effects.test.js. (CONTRACT 11is)
    const blocked = { ...ctx({ rangeFt: 60 }) };
    const s = world();
    const r = evaluateTarget(s, blocked, 't3');
    // no wall here, so it is targetable; the RULE is what matters
    assert.equal(r.valid, true);
    assert.notEqual(r.cover.targetable, false);
  });
});

// ============================================================================
describe('Ally and hostile restrictions', () => {
  test('two player characters are allies', () => {
    assert.equal(targetsAreAllied(E(), E({ id: 'x', name: 'Y' })), true);
  });
  test('a player character and a monster are not', () => {
    assert.equal(targetsAreAllied(E(), E({ id: 'orc', type: 'Monster' })), false);
  });
  test('faction overrides type', () => {
    assert.equal(targetsAreAllied(E({ faction: 'wolves' }), E({ id: 'x', type: 'Monster', faction: 'wolves' })), true);
    assert.equal(targetsAreAllied(E({ faction: 'a' }), E({ id: 'x', faction: 'b' })), false);
  });
  test('allyOnly refuses an enemy, and says so', () => {
    const r = ev('t3', { rangeFt: 60, allyOnly: true });
    assert.equal(r.valid, false);
    assert.match(r.reason, /not an ally/);
  });
  test('and accepts an ally', () => {
    assert.equal(ev('t2', { rangeFt: 60, allyOnly: true }).valid, true);
  });
  test('hostileOnly refuses an ally', () => {
    const r = ev('t2', { rangeFt: 60, hostileOnly: true });
    assert.equal(r.valid, false);
    assert.match(r.reason, /not an enemy/);
  });
  test('Help is ally-only within 5 feet', () => {
    const help = targetingContextForHelp(world(), { actorId: 'pc' });
    assert.equal(evaluateTarget(world(), help, 't2').valid, true, 'the adjacent ally');
    assert.equal(evaluateTarget(world(), help, 't3').valid, false, 'an enemy');
    const farAlly = world();
    farAlly.tokens.t2 = { ...farAlly.tokens.t2, x: 40 * PX };
    assert.equal(evaluateTarget(farAlly, help, 't2').valid, false, 'too far');
  });
  test('you cannot Help yourself', () => {
    assert.equal(evaluateTarget(world(), targetingContextForHelp(world(), { actorId: 'pc' }), 't1').valid, false);
  });
});

// ============================================================================
describe('Multi-target selection', () => {
  const three = () => ctx({ maxTargets: 3, minTargets: 1, rangeFt: 120 });

  test('targets accumulate in order', () => {
    let c = three();
    for (const t of ['t2', 't3', 't4']) c = addTarget(world(), c, t).ctx;
    assert.deepEqual([...c.selected], ['t2', 't3', 't4']);
  });
  test('the list is ordered and numbered', () => {
    let c = three();
    for (const t of ['t3', 't2']) c = addTarget(world(), c, t).ctx;
    const list = selectedTargetList(world(), c);
    assert.equal(list[0].order, 1);
    assert.equal(list[0].tokenId, 't3', 'selection order, not map order');
    assert.equal(list[1].order, 2);
  });
  test('each entry carries its live distance', () => {
    const c = addTarget(world(), three(), 't3').ctx;
    assert.equal(selectedTargetList(world(), c)[0].distFt, 30);
  });
  test('the status reports progress', () => {
    let c = three();
    assert.equal(targetingStatus(world(), c).canConfirm, false);
    c = addTarget(world(), c, 't2').ctx;
    const st = targetingStatus(world(), c);
    assert.equal(st.chosen, 1);
    assert.equal(st.remaining, 2);
    assert.equal(st.canConfirm, true, 'you may cast at fewer than the maximum');
    assert.match(st.label, /1 of 3/);
  });
  test('a full selection refuses more', () => {
    let c = three();
    for (const t of ['t2', 't3', 't4']) c = addTarget(world(), c, t).ctx;
    assert.equal(targetingStatus(world(), c).full, true);
    const r = addTarget(world(), c, 't1');
    assert.equal(r.ok, false);
    assert.match(r.detail, /you may choose 3/);
  });
  test('a target can be removed', () => {
    let c = three();
    for (const t of ['t2', 't3']) c = addTarget(world(), c, t).ctx;
    const r = removeTarget(c, 't2');
    assert.equal(r.ok, true);
    assert.deepEqual([...r.ctx.selected], ['t3']);
  });
  test('removing lets you choose again', () => {
    let c = three();
    for (const t of ['t2', 't3', 't4']) c = addTarget(world(), c, t).ctx;
    c = removeTarget(c, 't3').ctx;
    assert.equal(addTarget(world(), c, 't1').ok, true);
  });
  test('clearing empties the selection', () => {
    const c = addTarget(world(), three(), 't2').ctx;
    isEmpty(clearTargets(c).selected);
  });
  test('a minimum is enforced for confirmation', () => {
    const c = ctx({ minTargets: 2, maxTargets: 3, rangeFt: 120 });
    const one = addTarget(world(), c, 't2').ctx;
    assert.equal(targetingStatus(world(), one).canConfirm, false);
    assert.match(targetingStatus(world(), one).label, /at least 2/);
    const two = addTarget(world(), one, 't3').ctx;
    assert.equal(targetingStatus(world(), two).canConfirm, true);
  });
});

// ============================================================================
describe('Duplicate prevention', () => {
  test('the same token twice is refused by default', () => {
    const c = addTarget(world(), ctx({ maxTargets: 3, rangeFt: 120 }), 't3').ctx;
    const r = addTarget(world(), c, 't3');
    assert.equal(r.ok, false);
    assert.match(r.reason, /already selected/);
    assert.match(r.detail, /remove it first/);
  });
  test('but allowed when the context permits it', () => {
    const c = addTarget(world(), ctx({ maxTargets: 3, rangeFt: 120, allowDuplicates: true }), 't3').ctx;
    const r = addTarget(world(), c, 't3');
    assert.equal(r.ok, true, 'several Magic Missile darts may strike one creature');
    assert.equal(r.ctx.selected.length, 2);
  });
  test('removing one duplicate leaves the rest', () => {
    let c = ctx({ maxTargets: 3, rangeFt: 120, allowDuplicates: true });
    for (let i = 0; i < 3; i++) c = addTarget(world(), c, 't3').ctx;
    const r = removeTarget(c, 't3');
    assert.equal(r.ctx.selected.length, 2);
  });
});

// ============================================================================
describe('Highlighting and explanations', () => {
  test('every token gets a verdict, valid or not', () => {
    const all = evaluateAllTargets(world(), ctx({ rangeFt: 15, allyOnly: true }));
    assert.ok(all.length >= 3);
    for (const t of all) {
      assert.equal(typeof t.valid, 'boolean');
      if (!t.valid) assert.ok(t.reason, `${t.name} is invalid with no reason`);
    }
  });
  test('valid and invalid are distinguishable in one pass', () => {
    const all = evaluateAllTargets(world(), ctx({ rangeFt: 15 }));
    assert.ok(all.some(t => t.valid));
    assert.ok(all.some(t => !t.valid), 'the distant orc');
  });
  test('the list is ordered nearest first', () => {
    const all = evaluateAllTargets(world(), ctx({ rangeFt: 999 }));
    for (let i = 1; i < all.length; i++) assert.ok(all[i].distFt >= all[i - 1].distFt);
  });
  test('distance and cover are on every entry, for hover or focus', () => {
    for (const t of evaluateAllTargets(world(), ctx({ rangeFt: 999 }))) {
      assert.equal(typeof t.distFt, 'number');
      assert.ok(t.cover);
    }
  });
});

// ============================================================================
describe('Keyboard traversal', () => {
  test('it moves between VALID targets only', () => {
    const c = ctx({ rangeFt: 10, maxTargets: 3 });
    const seen = new Set();
    let cur = 't1';
    for (let i = 0; i < 6; i++) { cur = targetingNavigate(world(), c, cur, 'ArrowRight'); seen.add(cur); }
    assert.equal(seen.has('t3'), false, 'the out-of-range orc is skipped');
  });
  test('Home and End work', () => {
    const c = ctx({ rangeFt: 999, maxTargets: 9 });
    assert.equal(targetingNavigate(world(), c, 't3', 'Home'), 't1');
    assert.ok(targetingNavigate(world(), c, 't1', 'End'));
  });
  test('an unhandled key returns null', () => {
    assert.equal(targetingNavigate(world(), ctx({ rangeFt: 999 }), 't1', 'x'), null);
  });
  test('with no valid targets it returns null', () => {
    // v26.71: an adjacent creature is 0 ft away edge to edge, so range 0
    // reaches it; "only yourself, and not yourself" reaches nobody
    assert.equal(targetingNavigate(world(), ctx({ targetKinds: ['self'], allowSelf: false }), 't1', 'ArrowRight'), null);
  });
});

// ============================================================================
describe('The three callers funnel through one context', () => {
  test('a weapon context uses reach for melee', () => {
    const s = world();
    s.entities.pc = E({ weapons: [{ id: 'w1', name: 'Sword', kind: 'melee', reach: 5 }] });
    const c = targetingContextForWeapon(s, { attackerId: 'pc', weaponId: 'w1' });
    assert.equal(c.reachFt, 5);
    assert.equal(c.maxTargets, 1);
    assert.equal(c.allowSelf, false, 'you cannot attack yourself');
  });
  test('and range for ranged', () => {
    const s = world();
    s.entities.pc = E({ weapons: [{ id: 'w2', name: 'Bow', kind: 'ranged', range: { normal: 150, long: 600 } }] });
    const c = targetingContextForWeapon(s, { attackerId: 'pc', weaponId: 'w2' });
    assert.equal(c.rangeFt, 600);
    assert.equal(c.reachFt, null);
  });
  test('a spell context carries its target count', () => {
    const c = targetingContextForSpell(world(), { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 });
    assert.equal(c.maxTargets, 3);
    assert.equal(c.sourceKind, 'spell');
  });
  test('an area spell becomes a point context', () => {
    const c = targetingContextForSpell(world(), { casterId: 'pc', spell: S('Fireball'), castLevel: 3 });
    assert.ok(c.targetKinds.includes('point'));
  });
  test('a self spell needs no targets', () => {
    const c = targetingContextForSpell(world(), { casterId: 'pc', spell: { name: 'X', level: 1, targetType: 'self' } });
    assert.equal(c.minTargets, 0);
    assert.deepEqual([...c.targetKinds], ['self']);
  });
  test('a repeatable spell allows duplicates', () => {
    const c = targetingContextForSpell(world(), { casterId: 'pc', spell: { ...S('Magic Missile'), allowRepeatTargets: true } });
    assert.equal(c.allowDuplicates, true);
  });
  test('all three produce a context the same resolver accepts', () => {
    const s = world();
    s.entities.pc = E({ weapons: [{ id: 'w1', name: 'Sword', kind: 'melee', reach: 5 }] });
    const contexts = [
      targetingContextForWeapon(s, { attackerId: 'pc', weaponId: 'w1' }),
      targetingContextForSpell(s, { casterId: 'pc', spell: S('Magic Missile'), castLevel: 1 }),
      targetingContextForHelp(s, { actorId: 'pc' }),
    ];
    for (const c of contexts) {
      const r = evaluateTarget(s, c, 't2');
      assert.equal(typeof r.valid, 'boolean', `${c.sourceKind} produced no verdict`);
    }
  });
});
