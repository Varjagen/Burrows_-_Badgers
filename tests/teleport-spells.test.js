'use strict';
// ============================================================================
// A SPELL THAT TELEPORTS, AND ACTUALLY MOVES SOMEBODY (v25.6)
// ----------------------------------------------------------------------------
// Everything this needed already existed and nothing was joined up:
//
//   `spell.teleport`      30 ft, self, requires sight, requires an empty space
//   `spellReachFt`        read `teleport.rangeFt` - to PRINT a range label
//   `spellRangeLabel`     printed "Self (teleport 30 ft)"
//   `spellDetailRows`     printed "teleports the target"
//   `areaOriginLegal`     range, line of sight and line of effect to a point
//   `prepareMove`         a whole `kind: 'teleport'` branch, correct and unused
//   `moveRequestTeleport` a constructor with no caller outside tests
//   `UI_MOVEMENT_MODES`   listed 'teleport'; nothing ever set it
//   `isTeleport`          consulted by the opportunity-attack rule
//
// Measured before the fix: casting Misty Step spent a 2nd-level slot and a
// bonus action, logged "Wisp casts Misty Step as a bonus action", and left the
// caster at exactly (0, 0). Nine pieces of a feature and no feature.
//
// These tests drive the LIVE path - `SPELL_CAST` with a point - because the
// deleted `TOKEN_TELEPORT` case was reachable only from tests, and that is how
// a teleport came to be certified as working for seventeen versions.
// (CONTRACT 11iq)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, STANDARD_SPELLS, spellTargeting, spellReachFt,
  spellRangeLabel, prepareSpellCast, PX_PER_FOOT } = A;

const ms = () => {
  const s = STANDARD_SPELLS.find(x => x.name === 'Misty Step');
  assert.ok(s, 'Misty Step missing from the library');
  return s;
};
const ft = (n) => n * PX_PER_FOOT;

const wizard = (over = {}) => ({
  id: 'w', name: 'Wisp', type: 'PC', class: 'Wizard', level: 9, conditions: [],
  hp: { current: 30, max: 30 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { int: 18, dex: 14, con: 12, wis: 10, cha: 10, str: 10 },
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 },
  spellSlotsUsed: {}, items: [],
  spellbook: [{ ...ms(), id: 'ms', prepared: true }],
  ...over,
});
const mob = (id, over = {}) => ({
  id, name: id, type: 'Monster', hp: { current: 22, max: 22 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 14, dex: 12, con: 12 }, economy: baseEconomy(),
  sizeCategory: 'Medium', speeds: { walk: 30 }, ac: 13, ...over,
});
// a real map, because the whole point is that this goes through `prepareMove`
const world = (extra = {}, over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w: wizard(), ...extra };
  st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 0, y: 0, scale: 1 } };
  for (const id of Object.keys(extra)) {
    st.tokens['t' + id] = { id: 't' + id, entityId: id, mapId: 'm', x: ft(50), y: ft(50), scale: 1 };
  }
  st.maps = { m: { id: 'm', name: 'M' } };
  st.currentMapId = 'm';
  st.initiative = { active: false };
  return { ...st, ...over };
};
const cast = (st, point, req = {}) => reducer(st, { type: 'SPELL_CAST',
  request: { casterId: 'w', spellId: 'ms', isDM: true, targetIds: [], point, ...req } });
const texts = (s) => (s.chat || []).map(m => m.text || '').join('\n');
const pos = (s, id = 'tw') => ({ x: s.tokens[id].x, y: s.tokens[id].y });
const slots = (s) => Object.values(s.entities.w.spellSlotsUsed || {})
  .reduce((n, v) => n + (Number(v) || 0), 0);

// ------------------------------------------------------------- the record ---
describe('The spell record says what it does', () => {
  test('Misty Step is a 2nd-level bonus-action teleport of 30 feet', () => {
    const s = ms();
    assert.equal(s.level, 2);
    assert.equal(s.castingTime.type, 'bonus');
    assert.equal(s.teleport.rangeFt, 30);
    assert.equal(s.teleport.self, true);
    assert.equal(s.teleport.requiresSight, true);
    assert.equal(s.teleport.requiresUnoccupied, true);
  });

  test('its real reach is the teleport distance, not its range of 0', () => {
    assert.equal(ms().range, 0, 'the range field is 0 - this is the trap');
    assert.equal(spellReachFt(ms()), 30);
    assert.match(spellRangeLabel(ms()), /30 ft/);
  });

  test('it routes to a resolver, which is what it never did', () => {
    // without this key the spell was not mis-routed, it was never routed:
    // the same gap Mage Armor had before § 11ho
    assert.equal(ms().customResolution, 'teleport');
  });
});

// ----------------------------------------------------------- the targeting ---
describe('The player is asked for a destination, not an area', () => {
  test('a teleport is its own targeting kind', () => {
    const t = spellTargeting(ms(), 2);
    assert.equal(t.kind, 'teleport');
    assert.equal(t.needsPoint, true);
    assert.equal(t.rangeFt, 30);
    assert.equal(t.self, true);
  });

  test('and the prompt says how far, where it used to say "Place the area"', () => {
    // it fell into the area branch, so the player was asked to place an area
    // of null shape and size 0 - which then caught nobody
    const t = spellTargeting(ms(), 2);
    assert.match(t.label, /where to appear/i);
    assert.match(t.label, /30 ft/);
    assert.doesNotMatch(t.label, /area/i);
    assert.equal(t.shape, null);
    assert.equal(t.sizeFt, 0);
  });

  test('an area spell is untouched by that branch', () => {
    const fb = STANDARD_SPELLS.find(x => x.name === 'Fireball');
    const t = spellTargeting(fb, 3);
    assert.equal(t.kind, 'area');
    assert.equal(t.shape, 'sphere');
    assert.equal(t.sizeFt, 20);
  });
});

// ------------------------------------------------------------- the teleport --
describe('Casting it moves the caster', () => {
  test('a legal cast puts the caster on the chosen square', () => {
    const out = cast(world(), { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult?.ok, true, JSON.stringify(out.lastCastResult));
    assert.deepEqual(pos(out), { x: ft(20), y: 0 });
    assert.equal(slots(out), 1, 'the 2nd-level slot was spent');
    assert.match(texts(out), /vanishes and reappears 20 ft away/);
  });

  test('the full 30 feet is allowed, and 31 is not', () => {
    assert.equal(cast(world(), { x: ft(30), y: 0 }).lastCastResult.ok, true, '30 ft is "up to 30 feet"');
    const over = cast(world(), { x: ft(31), y: 0 });
    assert.equal(over.lastCastResult.ok, false);
    assert.equal(over.lastCastResult.reason, 'teleport-unreachable');
  });

  test('a diagonal destination is measured as a distance, not per axis', () => {
    // (20, 20) is 28.3 ft away: inside 30. Measuring each axis separately
    // would call it 40 and refuse it.
    const out = cast(world(), { x: ft(20), y: ft(20) });
    assert.equal(out.lastCastResult.ok, true);
    assert.deepEqual(pos(out), { x: ft(20), y: ft(20) });
  });
});

// ------------------------------------------------------------- the refusals --
describe('An illegal destination costs nothing', () => {
  // 2014: a spell you cannot complete costs you no slot. The checks live in
  // `prepareSpellCast`, before `commitSpellCast` spends anything.
  const refused = (point, extra = {}) => {
    const st = world(extra);
    const out = cast(st, point);
    assert.equal(out.lastCastResult.ok, false, 'the cast was allowed');
    assert.deepEqual(pos(out), { x: 0, y: 0 }, 'the caster moved anyway');
    assert.equal(slots(out), 0, 'a refused cast spent a slot');
    assert.equal(out.entities.w.economy.bonus, false, 'a refused cast spent the bonus action');
    return out;
  };

  test('out of range: no slot, no move, and it says the distance', () => {
    const out = refused({ x: ft(60), y: 0 });
    assert.equal(out.lastCastResult.reason, 'teleport-unreachable');
    assert.match(texts(out), /out of range/);
    assert.match(texts(out), /60 ft away; range is 30 ft/);
  });

  test('no destination at all: it asks for one', () => {
    const out = refused(null);
    assert.equal(out.lastCastResult.reason, 'teleport-no-destination');
    assert.match(texts(out), /needs a destination/);
  });

  test('a destination with junk coordinates is not treated as the origin', () => {
    // `{}` or NaN must not fall through to (0, 0), which is "legal" and would
    // teleport the caster onto itself for a slot
    for (const bad of [{}, { x: 'here', y: 0 }, { x: NaN, y: NaN }]) {
      const out = cast(world(), bad);
      assert.equal(out.lastCastResult.ok, false, `${JSON.stringify(bad)} was accepted`);
      assert.equal(out.lastCastResult.reason, 'teleport-no-destination');
    }
  });

  test('an occupied space: the spell says "unoccupied" and means it', () => {
    // `world()` parks extras at (50, 50), so the ogre is put on the
    // destination deliberately rather than by accident of the fixture
    const st = world({ ogre: mob('ogre') });
    st.tokens.togre = { ...st.tokens.togre, x: ft(20), y: 0 };
    const out = cast(st, { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, false, 'the cast was allowed');
    assert.deepEqual(pos(out), { x: 0, y: 0 }, 'the caster moved anyway');
    assert.equal(slots(out), 0, 'a refused cast spent a slot');
    assert.equal(out.lastCastResult.reason, 'teleport-occupied');
    assert.match(texts(out), /needs an unoccupied space/);
  });
});

// --------------------------------------------------------------- occupancy ---
describe('Occupancy is the SPELL\'s rule, not the movement kind\'s', () => {
  // `prepareMove` deliberately lets a teleport end in an occupied space, the
  // way a shove does: being moved against the geometry is not the same as
  // choosing to land there. So the clause has to come off `spell.teleport`.
  const withOgreAt = (x, y) => {
    const st = world({ ogre: mob('ogre') });
    st.tokens.togre = { ...st.tokens.togre, x, y };
    return st;
  };

  test('landing on a creature is refused, and nobody moves', () => {
    const out = cast(withOgreAt(ft(20), 0), { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, false);
    assert.equal(out.lastCastResult.reason, 'teleport-occupied');
    assert.match(texts(out), /ogre is already there/);
    assert.deepEqual(pos(out), { x: 0, y: 0 });
  });

  test('landing beside it is fine', () => {
    const out = cast(withOgreAt(ft(20), 0), { x: ft(20), y: ft(10) });
    assert.equal(out.lastCastResult.ok, true, JSON.stringify(out.lastCastResult));
    assert.deepEqual(pos(out), { x: ft(20), y: ft(10) });
  });

  test('the movement engine itself would have allowed the occupied square', () => {
    // the negative control for the clause above: if `prepareMove` refused it on
    // its own, the spell-level check would be untestable decoration
    const st = withOgreAt(ft(20), 0);
    const r = A.prepareMove(st, { tokenId: 'tw', toX: ft(20), toY: 0, kind: 'teleport', isDM: true });
    assert.equal(r.ok, true, 'prepareMove now refuses it, so the spell check is redundant');
    assert.deepEqual([...(r.collision?.sharedWith || [])], ['ogre'],
      'the engine no longer reports whose space it is, so the spell cannot check');
  });
});

// ---------------------------------------------------------------- the sight --
describe('You teleport only where you can see', () => {
  const wall = () => {
    // an opaque block between the caster and (20 ft, 0)
    const st = world();
    st.blockZones = { m: [{ id: 'b1', x: ft(10), y: ft(-10), w: ft(2), h: ft(20), opaque: true }] };
    return st;
  };

  test('a wall in the way refuses the destination', () => {
    const out = cast(wall(), { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, false, 'teleported through a wall');
    assert.equal(out.lastCastResult.reason, 'teleport-unreachable');
    assert.equal(slots(out), 0);
  });

  test('and with the wall gone the same destination is legal', () => {
    // the negative control: the refusal above is the wall, not the distance
    const out = cast(world(), { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, true);
  });
});

// ------------------------------------------------- what the engine gives us ---
describe('It is a MOVE, so the movement rules come for free', () => {
  const inCombat = (extra = {}) => {
    const st = world(extra);
    st.initiative = { active: true, round: 1, turn: 0,
      entries: [{ entityId: 'w', init: 15 }, ...Object.keys(extra).map(id => ({ entityId: id, init: 10 }))] };
    st.movement = { entityId: 'w', mode: 'walk', usedFt: 10, dashCount: 0 };
    return st;
  };

  test('it costs the bonus action it is cast with', () => {
    const out = cast(inCombat(), { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, true);
    assert.equal(out.entities.w.economy.bonus, true, 'Misty Step is a bonus action');
    assert.equal(out.entities.w.economy.action, false, 'and not an action');
  });

  test('but spends no MOVEMENT, however far it goes', () => {
    const out = cast(inCombat(), { x: ft(30), y: 0 });
    assert.equal(out.movement.usedFt, 10, 'the 30 ft teleport was charged to the move budget');
  });

  test('and provokes NO opportunity attack, which walking out would', () => {
    // the gnoll is adjacent, so leaving its reach on foot provokes
    const st = inCombat({ gnoll: mob('gnoll') });
    st.tokens.tgnoll = { ...st.tokens.tgnoll, x: ft(5), y: 0 };
    const out = cast(st, { x: ft(25), y: 0 });
    assert.equal(out.lastCastResult.ok, true, JSON.stringify(out.lastCastResult));
    assert.equal(out.pendingOpportunity ?? null, null, 'a teleport provoked a reaction');
    assert.deepEqual(pos(out), { x: ft(25), y: 0 });
  });

  test('arriving in a hostile zone triggers it, exactly once', () => {
    let st = world();
    st = { ...st, table: { ...(st.table || {}), averageDamage: true } };
    st = reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z1', casterId: 'w',
      spellName: 'Spirit Guardians', mapId: 'm', trigger: 'enterArea', oncePerTurn: true,
      points: [[ft(15), ft(-5)], [ft(25), ft(-5)], [ft(25), ft(5)], [ft(15), ft(5)]],
      damage: { count: 3, sides: 8, flat: 0, type: 'Radiant' } } });
    const before = st.entities.w.hp.current;
    const out = cast(st, { x: ft(20), y: 0 });
    assert.equal(out.lastCastResult.ok, true);
    assert.equal(out.entities.w.hp.current, before - 13, 'the zone did not fire on arrival (3d8 avg 13)');
    assert.match(texts(out), /Spirit Guardians triggers/);
  });

  test('a rider is carried along, which the deleted case never did', () => {
    const st = world({ horse: mob('horse', { sizeCategory: 'Large' }) });
    // the wizard rides the horse; both stand at the origin
    st.entities.w = { ...st.entities.w, mountedOnId: 'horse' };
    st.entities.horse = { ...st.entities.horse, riderId: 'w', mountControlled: true };
    st.tokens.thorse = { ...st.tokens.thorse, x: 0, y: 0 };
    // teleport the HORSE by naming it the target of a non-self teleport
    const spell = { ...ms(), id: 'ms2', prepared: true, teleport: { ...ms().teleport, self: false } };
    st.entities.w = { ...st.entities.w, spellbook: [...st.entities.w.spellbook, spell] };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'ms2',
      isDM: true, targetIds: ['horse'], point: { x: ft(20), y: 0 } } });
    assert.equal(out.lastCastResult.ok, true, JSON.stringify(out.lastCastResult));
    assert.deepEqual(pos(out, 'thorse'), { x: ft(20), y: 0 }, 'the mount did not move');
    assert.deepEqual(pos(out, 'tw'), { x: ft(20), y: 0 }, 'the rider was left behind');
  });
});

// ------------------------------------------------------------ who it moves ---
describe('A teleport moves the caster or the target, as the spell says', () => {
  test('a self teleport ignores any target ids it is handed', () => {
    const st = world({ ogre: mob('ogre') });
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'ms',
      isDM: true, targetIds: ['ogre'], point: { x: ft(20), y: 0 } } });
    assert.equal(out.lastCastResult.ok, true);
    assert.deepEqual(pos(out, 'tw'), { x: ft(20), y: 0 }, 'the caster did not move');
    assert.deepEqual(pos(out, 'togre'), { x: ft(50), y: ft(50) }, 'the target moved instead');
  });

  test('a non-self teleport moves the target, and the range is from the CASTER', () => {
    const spell = { ...ms(), id: 'ms2', prepared: true, teleport: { ...ms().teleport, self: false } };
    const st = world({ ogre: mob('ogre') });
    st.entities.w = { ...st.entities.w, spellbook: [...st.entities.w.spellbook, spell] };
    st.tokens.togre = { ...st.tokens.togre, x: ft(10), y: 0 };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'ms2',
      isDM: true, targetIds: ['ogre'], point: { x: ft(25), y: 0 } } });
    assert.equal(out.lastCastResult.ok, true, JSON.stringify(out.lastCastResult));
    assert.deepEqual(pos(out, 'togre'), { x: ft(25), y: 0 });
    assert.deepEqual(pos(out, 'tw'), { x: 0, y: 0 }, 'the caster moved too');
    // 40 ft from the caster is out of reach even though it is 30 from the ogre
    const far = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'ms2',
      isDM: true, targetIds: ['ogre'], point: { x: ft(40), y: 0 } } });
    assert.equal(far.lastCastResult.ok, false, 'range was measured from the target, not the caster');
  });

  test('a creature that is not on the map cannot be teleported', () => {
    const spell = { ...ms(), id: 'ms2', prepared: true, teleport: { ...ms().teleport, self: false } };
    const st = world({ ghost: mob('ghost') });
    delete st.tokens.tghost;
    st.entities.w = { ...st.entities.w, spellbook: [...st.entities.w.spellbook, spell] };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'ms2',
      isDM: true, targetIds: ['ghost'], point: { x: ft(20), y: 0 } } });
    assert.equal(out.lastCastResult.ok, false);
    assert.equal(out.lastCastResult.reason, 'teleport-no-token');
    assert.equal(slots(out), 0);
  });
});

// --------------------------------------------------------- the adjudicator ---
describe('The refusal happens in the adjudicator, before anything is spent', () => {
  test('prepareSpellCast itself refuses, so no caller can spend first', () => {
    const chk = prepareSpellCast(world(), { casterId: 'w', spellId: 'ms', isDM: true,
      targetIds: [], point: { x: ft(99), y: 0 } });
    assert.equal(chk.ok, false);
    assert.equal(chk.reason, 'teleport-unreachable');
    assert.equal(chk.plan, null, 'a refused cast still produced a plan to commit');
  });

  test('and a legal one records the teleport in the audit trail', () => {
    const chk = prepareSpellCast(world(), { casterId: 'w', spellId: 'ms', isDM: true,
      targetIds: [], point: { x: ft(20), y: 0 } });
    assert.equal(chk.ok, true);
    assert.ok(chk.audit.steps.some(s => /^teleport:/.test(s)),
      `no teleport step in the audit: ${chk.audit.steps.join(', ')}`);
  });

  test('a spell with no teleport block is not put through any of this', () => {
    const fb = STANDARD_SPELLS.find(x => x.name === 'Fireball');
    const st = world();
    st.entities.w = { ...st.entities.w,
      spellbook: [{ ...fb, id: 'fb', prepared: true }],
      // Fireball has a material component, so without a focus this refuses for
      // a reason that has nothing to do with the teleport check
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] };
    const chk = prepareSpellCast(st, { casterId: 'w', spellId: 'fb', isDM: true, targetIds: [] });
    assert.equal(chk.ok, true, `a non-teleport cast was refused: ${chk.reason} - ${chk.explanation}`);
    assert.ok(!chk.audit.steps.some(s => /^teleport:/.test(s)));
  });
});
