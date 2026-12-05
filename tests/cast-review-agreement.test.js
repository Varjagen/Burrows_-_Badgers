'use strict';
// ============================================================================
// THE CAST PANEL AND THE ADJUDICATOR MUST GIVE ONE ANSWER (v25.7)
// ----------------------------------------------------------------------------
// `castReview` is what the player sees before casting: a list of warnings, some
// blocking, and a `canCast` verdict that enables or greys the Cast button. It
// feeds TWO readers - the cast panel and the cast intent handler, which
// accepts or rejects a player's cast on the host.
//
// `prepareSpellCast` is the authoritative adjudicator. It decides what actually
// happens.
//
// They disagreed, because `castReview` asked its requirements question with the
// wrong signature:
//
//     spellRequirementsCheck(state, { casterId, spell, castLevel, mode })
//     function spellRequirementsCheck(caster, spell, opts = {})
//
// The whole state arrived as `caster` and an options object as `spell`, so all
// eight sub-checks looked for fields that were not there and returned ok. The
// review's requirements check was a NO-OP from the day it was written.
//
// What that cost, measured through the intent handler before the fix: an
// unprepared spell, a material component with no focus, and a cast with the
// action already spent were all ACCEPTED, each reporting "Wren casts Magic
// Missile" to the player, and each then refused by `prepareSpellCast` so that
// no slot was spent and nothing happened.
//
// Three further gaps in the same review, all the same shape - a rule announced
// in the interface and enforced only by the thing that had already reported
// success:
//
//   - the consumer read `req.reason` / `req.explanation`, which that function
//     has never returned (it returns `failures: [{ reason, explanation }]`), so
//     even a corrected call would have shown the bare fallback "you cannot cast
//     that now" for eight different rules
//   - the casting time was hand-rolled from one clause of the bonus-action
//     rule, so a spent action, a spent bonus action, a used reaction, a
//     ten-minute cast mid-turn and a caster who cannot act were all approved
//   - the slot check was gated entirely on `slotSourceId`, which comes FROM
//     THE CLIENT: a player out of slots who named one was refused, and the same
//     player who omitted the field was accepted
//
// This file is the ratchet. It does not test either function's internals: for
// each situation it asks BOTH and asserts they agree. (CONTRACT 11ir)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { castReview, prepareSpellCast, adjudicateIntent, makePlayerIntent, reducer,
  INTENT_STATE, STANDARD_SPELLS, baseEconomy, spellRequirementsCheck } = A;

const S = (n) => {
  const s = STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(s, `the library has no "${n}"`);
  return s;
};
const FOCUS = { id: 'foc', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true };

// a caster who CAN legally cast, so each case below changes exactly one thing
const legal = (spellName, over = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', class: 'Wizard', level: 9,
  classes: [{ class: 'Wizard', level: 9 }], conditions: [], exhaustion: 0,
  stats: { str: 10, dex: 14, con: 12, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, speeds: { walk: 30 },
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  spellSlotsUsed: {}, economy: baseEconomy(), sizeCategory: 'Medium',
  items: [FOCUS],
  extraSpellLists: ['Cleric', 'Wizard', 'Sorcerer', 'Bard', 'Druid'],
  spellbook: [{ ...S(spellName), prepared: true }],
  ...over,
});
const world = (caster, inCombat = true) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { pc: caster,
    orc: { id: 'orc', name: 'Orc', type: 'Monster', ac: 13, conditions: [],
      hp: { current: 20, max: 20 }, stats: { dex: 10, con: 12 },
      economy: baseEconomy(), sizeCategory: 'Medium' } };
  st.tokens = { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0, scale: 1 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 50, y: 0, scale: 1, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { p1: { pc: 'pc', familiars: [], controlledPcs: [] } };
  st.initiative = inCombat
    ? { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 }
    : { active: false };
  return st;
};

// Ask both, for one situation, and report what each said.
const bothSay = (spellName, { caster = null, inCombat = true, slotId = 'slot:1',
  castLevel = null, point = { x: 10, y: 0 } } = {}) => {
  const c = caster || legal(spellName);
  const spell = (c.spellbook || []).find(s => s.name === spellName);
  assert.ok(spell, `${spellName} is not in this fixture's spellbook`);
  const st = world(c, inCombat);
  const level = castLevel ?? spell.level;
  const review = castReview(st, { casterId: 'pc', spell, castLevel: level,
    mode: 'normal', slotSourceId: slotId });
  const plan = prepareSpellCast(st, { casterId: 'pc', spellId: spell.id || spell.name,
    isDM: true, targetIds: ['orc'], castAtLevel: level > spell.level ? level : undefined, point });
  return { review, plan, state: st,
    reviewOk: !!review?.canCast, engineOk: !!plan.ok,
    blocking: (review?.warnings || []).filter(w => w.blocking).map(w => w.text) };
};

// And through the handler the player actually goes through.
const viaIntent = (spellName, { caster = null, inCombat = true, options = {} } = {}) => {
  const c = caster || legal(spellName);
  const spell = (c.spellbook || []).find(s => s.name === spellName);
  const st = world(c, inCombat);
  const intent = makePlayerIntent({ userId: 'p1', actorId: 'pc', action: 'spell',
    options: { spellId: spell.id || spell.name, castLevel: spell.level,
      slotId: `slot:${spell.level}`, targets: ['t2'], ...options } });
  const r = adjudicateIntent(st, intent, { isDM: false });
  const applied = (r.apply || []).find(a => a.type === 'SPELL_CAST');
  const out = applied ? reducer(st, applied) : null;
  return { status: r.result.status, explanation: r.result.explanation,
    reducerOk: out ? out.lastCastResult?.ok !== false : null,
    reducerReason: out ? out.lastCastResult?.reason || null : null };
};

// --------------------------------------------------------- the signature ----
describe('The requirements question is asked correctly', () => {
  test('the wrong-signature call returns ok for a caster who cannot cast', () => {
    // the negative control for the whole file: this is what `castReview` did,
    // and it is still perfectly possible to write, so the agreement tests
    // below are what stop it coming back
    const c = legal('Magic Missile', { spellbook: [S('Magic Missile')] }); // unprepared
    const state = { entities: { pc: c }, table: {} };
    const wrong = spellRequirementsCheck(state, { casterId: 'pc', spell: S('Magic Missile') });
    assert.equal(wrong.ok, true, 'the mis-shaped call now fails, so this control is stale');
    const right = spellRequirementsCheck(c, c.spellbook[0], {});
    assert.equal(right.ok, false, 'the correct call should refuse an unprepared spell');
    assert.deepEqual([...right.failures.map(f => f.reason)], ['not-prepared']);
  });

  test('and the review reports the real reason, not a bare fallback', () => {
    const c = legal('Magic Missile', { spellbook: [S('Magic Missile')] });
    const { review } = bothSay('Magic Missile', { caster: c });
    const w = (review.warnings || []).find(x => x.id === 'requirements');
    assert.ok(w, 'no requirements warning at all');
    assert.match(w.text, /not prepared/i,
      'the panel showed the fallback text instead of the failure');
    assert.equal(w.detail, 'not-prepared');
  });

  test('every failure is listed, not only the first', () => {
    // unprepared AND no focus, on a spell with a material component
    const c = legal('Fireball', { spellbook: [S('Fireball')], items: [] });
    const { review } = bothSay('Fireball', { caster: c, slotId: 'slot:3' });
    const reasons = (review.warnings || []).filter(w => w.id === 'requirements').map(w => w.detail);
    assert.ok(reasons.includes('not-prepared'), `missing not-prepared: ${reasons.join(', ')}`);
    assert.ok(reasons.includes('material'), `missing material: ${reasons.join(', ')}`);
  });
});

// ------------------------------------------------------------ the ratchet ----
describe('For every situation, the panel and the adjudicator agree', () => {
  const agree = (label, spellName, opts) => {
    test(label, () => {
      const r = bothSay(spellName, opts);
      assert.equal(r.reviewOk, r.engineOk,
        `the panel said ${r.reviewOk ? 'castable' : 'blocked'} and the engine said `
        + `${r.engineOk ? 'castable' : `blocked (${r.plan.reason})`}`
        + `${r.blocking.length ? ` - panel reasons: ${r.blocking.join('; ')}` : ''}`);
      return r;
    });
  };

  agree('nothing spent, a legal cast', 'Magic Missile');
  agree('out of combat, the same cast', 'Magic Missile', { inCombat: false });
  agree('the action is already used', 'Magic Missile',
    { caster: legal('Magic Missile', { economy: { ...baseEconomy(), action: true } }) });
  agree('the bonus action is already used, on a bonus-action spell', 'Misty Step',
    { caster: legal('Misty Step', { economy: { ...baseEconomy(), bonus: true } }), slotId: 'slot:2' });
  agree('a leveled bonus spell was already cast this turn', 'Magic Missile',
    { caster: legal('Magic Missile', { economy: { ...baseEconomy(), bonusSpellThisTurn: true } }) });
  agree('the caster is Paralyzed', 'Magic Missile',
    { caster: legal('Magic Missile', { conditions: ['Paralyzed'] }) });
  agree('the caster is Unconscious', 'Magic Missile',
    { caster: legal('Magic Missile', { conditions: ['Unconscious'] }) });
  agree('the spell is not prepared', 'Magic Missile',
    { caster: legal('Magic Missile', { spellbook: [S('Magic Missile')] }) });
  agree('a material component with no focus or pouch', 'Fireball',
    { caster: legal('Fireball', { items: [] }), slotId: 'slot:3' });
  agree('not on the caster\'s spell list', 'Bless',
    { caster: legal('Bless', { extraSpellLists: [] }) });
  agree('every slot of that level is spent', 'Magic Missile',
    { caster: legal('Magic Missile', { spellSlotsUsed: { 1: 99, 2: 99, 3: 99, 4: 99, 5: 99 } }) });
  agree('a teleport with a legal destination', 'Misty Step',
    { slotId: 'slot:2', point: { x: 100, y: 0 } });
});

// -------------------------------------------------- the client cannot lie ----
describe('A client-omitted field cannot change the verdict', () => {
  test('out of slots and NAMING one is refused', () => {
    const c = legal('Magic Missile', { spellSlotsUsed: { 1: 99, 2: 99, 3: 99, 4: 99, 5: 99 } });
    const r = viaIntent('Magic Missile', { caster: c });
    assert.equal(r.status, INTENT_STATE.REJECTED);
  });

  test('out of slots and OMITTING the slot is refused the same way', () => {
    // the review's slot check was gated on `slotSourceId`, and that value comes
    // from the client - so leaving it out skipped the check entirely, the
    // intent was accepted with "Wren casts Magic Missile", and
    // `prepareSpellCast` then answered `upcast-unavailable`
    const c = legal('Magic Missile', { spellSlotsUsed: { 1: 99, 2: 99, 3: 99, 4: 99, 5: 99 } });
    const r = viaIntent('Magic Missile', { caster: c, options: { slotId: undefined } });
    assert.equal(r.status, INTENT_STATE.REJECTED,
      'a client that omits the slot field gets a different answer from the host');
    assert.match(r.explanation, /no spell slot|slots left/i);
  });
});

// ------------------------------------------- what the player is told, live ----
describe('The player is never told a cast happened when it did not', () => {
  const cases = [
    ['an unprepared spell', legal('Magic Missile', { spellbook: [S('Magic Missile')] }), 'Magic Missile'],
    ['a material component with no focus', legal('Fireball', { items: [] }), 'Fireball'],
    ['the action already spent', legal('Magic Missile', { economy: { ...baseEconomy(), action: true } }), 'Magic Missile'],
    ['a caster who cannot act', legal('Magic Missile', { conditions: ['Paralyzed'] }), 'Magic Missile'],
  ];
  for (const [label, caster, spellName] of cases) {
    test(label, () => {
      const r = viaIntent(spellName, { caster });
      // either the intent is rejected, or it is accepted AND the reducer agrees
      if (r.status === INTENT_STATE.ACCEPTED) {
        assert.equal(r.reducerOk, true,
          `the player was told "${r.explanation}" and the reducer refused it (${r.reducerReason})`);
      } else {
        assert.equal(r.status, INTENT_STATE.REJECTED);
        assert.ok(String(r.explanation || '').length > 0, 'rejected with no reason given');
      }
    });
  }

  test('and a legal cast still goes all the way through', () => {
    // the positive control: if the fixes above refused everything, every test
    // in this file would pass and the feature would be broken
    const r = viaIntent('Magic Missile');
    assert.equal(r.status, INTENT_STATE.ACCEPTED, `a legal cast was refused: ${r.explanation}`);
    assert.equal(r.reducerOk, true, `the reducer refused a legal cast: ${r.reducerReason}`);
  });
});
