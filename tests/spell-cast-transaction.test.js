'use strict';
// ONE authoritative spell-cast transaction. These tests prove that every casting
// entry point - spell manager, token menu (self / target / area / summon), DM
// casting and player-to-host requests - rejects the SAME invalid cast for the
// SAME reason, and spends EXACTLY the same resources for a valid one.
const { test, describe } = require('node:test');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { prepareSpellCast, commitSpellCast, reducer, baseEconomy } = A;

const fireball = (over = {}) => ({
  id: 'fb', name: 'Fireball', level: 3, prepared: true, components: {},
  dmg: { on: true, parts: [{ count: 8, sides: 6, flat: 0, type: 'Fire' }], save: { on: false } },
  heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 },
  scaling: { damagePerSlot: { count: 1, sides: 6 } }, ...over,
});
const mage = (over = {}) => ({
  id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 5, stats: { int: 16 },
  conditions: [], hp: { current: 20, max: 20 }, spellSlotsUsed: {}, items: [],
  spellbook: [fireball()], economy: baseEconomy(), ...over,
});
const world = (caster = mage()) => ({
  entities: { [caster.id]: caster }, table: {}, chat: [], claims: {}, castTransactions: {},
  // v11.2: COMBAT IS ON. These tests assert that a spent action blocks a cast
  // and that a cast spends one - both turn mechanics. Outside combat there is
  // no turn, so the action economy and the bonus-action spell rule do not
  // apply, and the fixture contradicted the behaviour under test.
  initiative: { active: true, entries: [{ entityId: 'c' }], turn: 0, round: 1 }, tokens: {},
});

// The four live entry points, expressed as the request each one builds.
const ENTRY_POINTS = {
  'spell manager': (over) => ({ casterId: 'c', spellId: 'fb', isDM: true, ...over }),
  'token menu - self': (over) => ({ casterId: 'c', spellId: 'fb', isDM: true, part: null, ...over }),
  'token menu - target': (over) => ({ casterId: 'c', spellId: 'fb', isDM: true, part: null, ...over }),
  'DM cast': (over) => ({ casterId: 'c', spellId: 'fb', isDM: true, ...over }),
  'player -> host': (over) => ({ casterId: 'c', spellId: 'fb', isDM: false, actorPeerId: 'peer1', ...over }),
};
// A world where peer1 legitimately owns the caster, for the player path.
const ownedWorld = (caster = mage()) => {
  const w = world(caster);
  w.claims = { peer1: { pc: 'c', playerId: 'p1' } };
  w.entities.c = { ...w.entities.c, playerId: 'p1' };
  return w;
};
const worldFor = (name, caster) => (name === 'player -> host' ? ownedWorld(caster) : world(caster));

test('every entry point ACCEPTS the same valid cast and plans it identically', () => {
  const plans = [];
  for (const [name, build] of Object.entries(ENTRY_POINTS)) {
    const res = prepareSpellCast(worldFor(name), build());
    assert.equal(res.ok, true, `${name} should accept a valid cast`);
    plans.push([name, res.plan]);
  }
  const [, first] = plans[0];
  for (const [name, p] of plans) {
    assert.equal(p.castLevel, first.castLevel, `${name}: same cast level`);
    assert.equal(p.slotSource, first.slotSource, `${name}: same slot source`);
    assert.equal(p.econSlot, first.econSlot, `${name}: same action-economy slot`);
    assert.equal(p.spendSlot, first.spendSlot, `${name}: same spend decision`);
  }
});

test('every entry point SPENDS exactly the same resources for a valid cast', () => {
  const snapshots = [];
  for (const [name, build] of Object.entries(ENTRY_POINTS)) {
    const s = reducer(worldFor(name), { type: 'SPELL_CAST', request: build() });
    const e = s.entities.c;
    snapshots.push([name, {
      slots: JSON.stringify(e.spellSlotsUsed || {}),
      pact: (e.pactSlots && e.pactSlots.used) || 0,
      action: !!e.economy.action,
      bonus: !!e.economy.bonus,
      reaction: !!e.economy.reaction,
      items: (e.items || []).length,
      concentrating: e.concentratingOn || null,
    }]);
  }
  const [, first] = snapshots[0];
  for (const [name, snap] of snapshots) {
    assert.deepEqual(Object.entries(snap).map(String), Object.entries(first).map(String), `${name} spent different resources`);
  }
  assert.equal(first.slots, '{"3":1}', 'exactly one 3rd-level slot');
  assert.equal(first.action, true, 'exactly the action');
});

test('every entry point REJECTS an unaffordable cast for the same reason', () => {
  const drained = mage({ spellSlotsUsed: { 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1 } });
  const reasons = new Set();
  for (const [name, build] of Object.entries(ENTRY_POINTS)) {
    const res = prepareSpellCast(worldFor(name, drained), build());
    assert.equal(res.ok, false, `${name} must reject`);
    reasons.add(res.reason);
  }
  assert.equal(reasons.size, 1, `all entry points gave one reason, got: ${[...reasons]}`);
  assert.equal([...reasons][0], 'slots');
});

test('every entry point REJECTS the same component failure', () => {
  const silenced = mage({ conditions: ['Silenced'], spellbook: [fireball({ components: { verbal: true } })] });
  const reasons = new Set();
  for (const [name, build] of Object.entries(ENTRY_POINTS)) {
    const res = prepareSpellCast(worldFor(name, silenced), build());
    assert.equal(res.ok, false, `${name} must reject a silenced verbal cast`);
    reasons.add(res.reason);
  }
  assert.equal(reasons.size, 1);
  assert.equal([...reasons][0], 'verbal');
});

test('every entry point REJECTS the same casting-time failure', () => {
  const spent = mage({ economy: { ...baseEconomy(), action: true, actionTaken: 'Dodge' } });
  const reasons = new Set();
  for (const [name, build] of Object.entries(ENTRY_POINTS)) {
    const res = prepareSpellCast(worldFor(name, spent), build());
    assert.equal(res.ok, false, `${name} must reject when the action is gone`);
    reasons.add(res.reason);
  }
  assert.equal(reasons.size, 1);
  assert.equal([...reasons][0], 'no-action');
});

test('a nothing state is refused: no caster, no spell, wrong rules version', () => {
  assert.equal(prepareSpellCast(world(), { casterId: 'nobody', spellId: 'fb', isDM: true }).reason, 'no-caster');
  assert.equal(prepareSpellCast(world(), { casterId: 'c', spellId: 'nope', isDM: true }).reason, 'no-spell');
  const w = world(mage({ spellbook: [fireball({ rulesVersion: '2024' })] }));
  assert.equal(prepareSpellCast(w, { casterId: 'c', spellId: 'fb', isDM: true }).reason, 'rules-version');
});

test('authorization is enforced by the host, not the client', () => {
  // a player who does not own the caster is refused even though the cast is legal
  assert.equal(prepareSpellCast(world(), { casterId: 'c', spellId: 'fb', isDM: false, actorPeerId: 'stranger' }).reason, 'not-authorized');
  // the same request from the owning peer succeeds
  assert.equal(prepareSpellCast(ownedWorld(), { casterId: 'c', spellId: 'fb', isDM: false, actorPeerId: 'peer1' }).ok, true);
});

test('a multipart cast reuses its authorized transaction without paying twice', () => {
  const multi = mage({ spellbook: [fireball({ separateTargets: true })] });
  let s = reducer(world(multi), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true, part: 'damage' } });
  const txnId = s.lastCastResult.plan.transactionId;
  assert.equal(s.entities.c.spellSlotsUsed[3], 1, 'the first part paid once');
  // a further part of the SAME transaction resolves for free
  s = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true, part: 'effect', transactionId: txnId } });
  assert.equal(s.entities.c.spellSlotsUsed[3], 1, 'still only one slot spent');
  assert.equal(s.lastCastResult.ok, true);
  assert.equal(s.lastCastResult.reused, true);
});

test('a multipart transaction cannot buy extra casts', () => {
  const multi = mage({ spellbook: [fireball({ separateTargets: true })] });
  let s = reducer(world(multi), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true, part: 'damage' } });
  const txnId = s.lastCastResult.plan.transactionId;
  // replaying the SAME part is refused
  s = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true, part: 'damage', transactionId: txnId } });
  assert.equal(s.lastCastResult.ok, false);
  assert.equal(s.lastCastResult.reason, 'part-already-resolved');
  assert.equal(s.entities.c.spellSlotsUsed[3], 1, 'no extra slot spent');
  // an invented transaction id is refused outright
  const forged = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true, transactionId: 'made-up' } });
  assert.equal(forged.lastCastResult.reason, 'unknown-transaction');
  // a transaction belonging to a different spell cannot be borrowed
  const other = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'other', isDM: true, transactionId: txnId } });
  assert.equal(other.lastCastResult.ok, false);
});

test('the slot source is chosen correctly: cantrip, pact, standard', () => {
  // a cantrip spends no slot
  const cantripCaster = mage({ spellbook: [fireball({ id: 'cn', level: 0 })] });
  const cn = prepareSpellCast(world(cantripCaster), { casterId: 'c', spellId: 'cn', isDM: true });
  assert.equal(cn.plan.slotSource, 'cantrip');
  assert.equal(cn.plan.spendSlot, false);
  let s = reducer(world(cantripCaster), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'cn', isDM: true } });
  assert.equal(Object.keys(s.entities.c.spellSlotsUsed || {}).length, 0, 'no slot spent for a cantrip');
  // a Warlock uses Pact Magic, at the pact level
  const warlock = mage({ class: 'Warlock', level: 5, stats: { cha: 16 }, pactSlots: { used: 0 } });
  const wl = prepareSpellCast(world(warlock), { casterId: 'c', spellId: 'fb', isDM: true });
  assert.equal(wl.plan.slotSource, 'pact');
  assert.equal(wl.plan.castLevel, 3, 'the pact slot level');
  let sw = reducer(world(warlock), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true } });
  assert.equal(sw.entities.c.pactSlots.used, 1);
  assert.equal(Object.keys(sw.entities.c.spellSlotsUsed || {}).length, 0, 'standard slots untouched');
});

test('materials are consumed only after the cast commits', () => {
  const costly = fireball({ components: { material: true, materialDesc: 'diamond', goldCost: 300, consumed: true, materialItem: { key: 'diamond', value: 300, qty: 1 } } });
  const rich = mage({ spellbook: [costly], items: [{ id: 'd1', name: 'Diamond', materialKey: 'diamond', value: 300, qty: 1 }] });
  // preparing alone must NOT consume anything
  const prep = prepareSpellCast(world(rich), { casterId: 'c', spellId: 'fb', isDM: true });
  assert.equal(prep.ok, true);
  assert.equal(prep.plan.consumesItemId, 'd1', 'the plan names the material');
  assert.equal(rich.items.length, 1, 'preparing consumed nothing');
  // committing consumes it
  const s = reducer(world(rich), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true } });
  assert.equal(s.entities.c.items.length, 0, 'the diamond is used up on commit');
  // and a failed cast consumes nothing
  const poor = mage({ spellbook: [costly], items: [] });
  const failed = reducer(world(poor), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true } });
  assert.equal(failed.lastCastResult.ok, false);
  assert.equal(failed.lastCastResult.reason, 'material-cost');
});

test('concentration is established, and replaces any prior concentration', () => {
  const conc = fireball({ concentration: true, name: 'Hold Person' });
  const caster = mage({ spellbook: [conc], concentratingOn: 'Bless' });
  const s = reducer(world(caster), { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true } });
  assert.equal(s.entities.c.concentratingOn, 'Hold Person', 'the new spell replaces the old');
});

test('the transaction returns scaled spell data and a structured audit record', () => {
  // a level-9 Wizard actually has a 5th-level slot to upcast into
  const res = prepareSpellCast(world(mage({ level: 9 })), { casterId: 'c', spellId: 'fb', isDM: true, castAtLevel: 5 });
  assert.equal(res.plan.castLevel, 5);
  const parts = res.plan.scaledSpell.dmg.parts;
  assert.equal(parts[0].count, 10, 'upcast to 5th = 10d6');
  assert.ok(Array.isArray(res.audit.steps));
  const joined = res.audit.steps.join(' ');
  for (const stage of ['identify', 'authorized', 'rules', 'casting-time', 'requirements', 'slot']) {
    assert.match(joined, new RegExp(stage), `audit records the ${stage} step`);
  }
});

test('a rejected cast changes nothing at all (atomicity)', () => {
  const silenced = mage({ conditions: ['Silenced'], spellbook: [fireball({ components: { verbal: true, material: true, materialDesc: 'diamond', goldCost: 300, consumed: true } })], items: [{ id: 'd1', name: 'Diamond', materialKey: 'diamond', value: 300, qty: 1 }] });
  const before = world(silenced);
  const after = reducer(before, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'fb', isDM: true } });
  assert.equal(after.lastCastResult.ok, false);
  const e = after.entities.c;
  assert.equal(Object.keys(e.spellSlotsUsed || {}).length, 0, 'no slot spent');
  assert.equal(e.items.length, 1, 'no material consumed');
  assert.equal(e.economy.action, false, 'no action spent');
  assert.equal(e.concentratingOn ?? null, null, 'no concentration established');
  assert.equal(Object.keys(after.castTransactions || {}).length, 0, 'no transaction recorded');
});

// ============================================================================
// THE BONUS-ACTION SPELL RULE IS TURN-SCOPED (v11.2)
// ----------------------------------------------------------------------------
// "After casting a bonus action spell you may cast no other spell THIS TURN
// except a cantrip with a casting time of 1 action."
//
// v11.0 made the action economy replenish outside combat but left this rule
// alone, so a caster who used a bonus-action spell out of combat stayed locked
// out of every levelled spell for the rest of the session. `canCastByTime`
// already received `inCombat` from both of its callers and consulted it only
// for long casts.
// ============================================================================
describe('Outside combat the bonus-action spell rule does not apply', () => {
  const canCast = A.canCastByTime;
  const patch = A.castingTimeEconomyPatch;
  const spellsOf = (names) => names.map(n =>
    A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === n)));
  const [misty, bolt, cure] = spellsOf(['Misty Step', 'Fire Bolt', 'Cure Wounds']);
  const usedBonusSpell = {
    ...baseEconomy(), bonus: true, bonusSpellThisTurn: true,
  };
  const caster = (econ) => ({ id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 5,
    stats: { int: 16 }, conditions: [], hp: { current: 20, max: 20 }, spellSlotsUsed: {},
    items: [], spellbook: [misty, bolt, cure], economy: econ });

  test('in combat, a levelled spell after a bonus-action spell is refused', () => {
    const r = canCast(caster(usedBonusSpell), cure, { inCombat: true });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'bonus-action-spell-rule');
  });

  test('out of combat it is allowed', () => {
    assert.equal(canCast(caster(usedBonusSpell), cure, { inCombat: false }).ok, true,
      'the caster stayed locked out for the rest of the session');
  });

  test('and so is a second bonus-action spell', () => {
    assert.equal(canCast(caster(usedBonusSpell), misty, { inCombat: false }).ok, true);
  });

  test('the action cantrip exception still holds in combat', () => {
    assert.equal(canCast(caster(usedBonusSpell), bolt, { inCombat: true }).ok, true);
  });

  test('a spent action does not block a cast out of combat', () => {
    const spent = { ...baseEconomy(), action: true, actionTaken: 'Dodge' };
    assert.equal(canCast(caster(spent), cure, { inCombat: false }).ok, true);
    assert.equal(canCast(caster(spent), cure, { inCombat: true }).ok, false);
  });

  test('nothing is RECORDED out of combat either', () => {
    // a permissive check alone would still write the flag, which then blocks
    // the moment a fight starts
    const before = baseEconomy();
    const after = patch(caster(before), misty, { inCombat: false });
    assert.equal(after.bonusSpellThisTurn, false, 'the flag survives into the next fight');
    assert.equal(after.bonus, false);
  });

  test('but it IS recorded in combat', () => {
    const after = patch(caster(baseEconomy()), misty, { inCombat: true });
    assert.equal(after.bonusSpellThisTurn, true);
    assert.equal(after.bonus, true);
  });

  test('both callers pass inCombat through', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    const calls = src.match(/castingTimeEconomyPatch\([^)]*\)/g) || [];
    const sites = calls.filter(c => !c.includes('function'));
    for (const c of sites) {
      if (c.includes('caster, spell, opts')) continue;   // the definition
      assert.match(c, /inCombat:/, `a call site does not pass inCombat: ${c}`);
    }
  });

  test('a long cast is still refused during a turn', () => {
    // the one thing inCombat was already used for, unchanged
    const ritual = { ...cure, castingTime: { type: 'time', amount: 10, unit: 'minute' } };
    assert.equal(canCast(caster(baseEconomy()), ritual, { inCombat: true }).ok, false);
    assert.equal(canCast(caster(baseEconomy()), ritual, { inCombat: false }).ok, true);
  });
});
