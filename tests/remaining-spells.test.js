'use strict';
// The remaining spell corrections: cone areas, life-steal, a growing delayed
// bead, and Magic Missile's separate darts.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, baseEconomy, STANDARD_SPELLS, scaleSpell, spellDamageLabel,
  magicMissileDarts, vampiricTouchHealing, delayedBlastGrow } = A;

const lib = (n) => { const s = STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, `${n} missing`); return s; };
const mk = (id, hp = 60, over = {}) => ({
  id, name: id, type: 'Monster', hp: { current: hp, max: 60 }, conditions: [],
  deathSaves: { successes: 0, failures: 0 }, tempHp: 0, stats: { dex: 10, con: 12, wis: 10, int: 16 },
  economy: baseEconomy(), sizeCategory: 'Medium', ...over,
});
const world = (over = {}) => ({
  entities: { caster: mk('caster', 40, { type: 'PC', class: 'Wizard', level: 9 }), a: mk('a'), b: mk('b') },
  tokens: {}, currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, rollModifiers: [],
  initiative: { active: true, entries: [{ entityId: 'caster' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, table: { averageDamage: true }, ...over,
});
const texts = (s) => s.chat.map(m => m.text).join('\n');

// ------------------------------------------------------------ CONE SPELLS ---
test('BURNING HANDS: a 15-foot CONE with a Dexterity save for half', () => {
  const bh = lib('Burning Hands');
  assert.equal(bh.area.shape, 'cone', 'a cone, not a line');
  assert.equal(bh.area.size, 15);
  assert.equal(bh.dmg.save.ability, 'dex');
  assert.equal(bh.dmg.save.half, true);
  assert.equal(bh.dmg.toHit, false, 'no attack roll');
  assert.equal(spellDamageLabel(scaleSpell(bh, { slotLevel: 1 }).dmg), '3d6 Fire');
  assert.equal(spellDamageLabel(scaleSpell(bh, { slotLevel: 4 }).dmg), '6d6 Fire', '+1d6 per slot');
});

test('CONE OF COLD: a 60-foot CONE with a Constitution save for half', () => {
  const cc = lib('Cone of Cold');
  assert.equal(cc.area.shape, 'cone', 'a cone, not a line');
  assert.equal(cc.area.size, 60);
  assert.equal(cc.dmg.save.ability, 'con', 'a Constitution save, not Dexterity');
  assert.equal(cc.dmg.save.half, true);
  assert.equal(cc.level, 5);
  assert.equal(spellDamageLabel(scaleSpell(cc, { slotLevel: 5 }).dmg), '8d8 Cold');
  assert.equal(spellDamageLabel(scaleSpell(cc, { slotLevel: 8 }).dmg), '11d8 Cold', '+1d8 per slot');
});

// --------------------------------------------------------- VAMPIRIC TOUCH ---
test('VAMPIRIC TOUCH: a melee spell attack dealing necrotic damage', () => {
  const vt = lib('Vampiric Touch');
  assert.equal(vt.dmg.toHit, true, 'it is a spell attack');
  assert.equal(vt.dmg.spellMelee, true, 'a MELEE spell attack');
  assert.equal(vt.range, 5, 'touch range');
  assert.equal(vt.dmg.parts[0].type, 'Necrotic');
  assert.equal(vt.concentration, true);
  assert.equal(spellDamageLabel(scaleSpell(vt, { slotLevel: 3 }).dmg), '3d6 Necrotic');
  assert.equal(spellDamageLabel(scaleSpell(vt, { slotLevel: 6 }).dmg), '6d6 Necrotic', '+1d6 per slot');
});

// v25.5: `SPELL_VAMPIRIC_TOUCH` was deleted as superseded (CONTRACT 11ip). A
// real cast rolls its damage through the shared cinematic, and the drain is
// settled in `onApply`, where the damage actually dealt is finally known - the
// dead case could only roll its own damage and guess. The end-to-end run
// through the cinematic lives in fake-timers.test.js; what these two assert is
// that the clause reaches the cinematic at all, which is what the deletion
// could plausibly have broken.
const vtCast = (casterHp = 20) => {
  const vt = lib('Vampiric Touch');
  const st = A.migrateState(A.makeDefaultState());
  st.entities = {
    caster: { ...mk('caster', casterHp, { type: 'PC', class: 'Wizard', level: 9 }),
      spellSlotsUsed: {}, spellbook: [{ ...vt, id: 'vt', prepared: true }],
      items: [{ id: 'f', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] },
    a: mk('a', 60),
  };
  st.tokens = { tcaster: { id: 'tcaster', entityId: 'caster', mapId: 'm', x: 0, y: 0, scale: 1 },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 5, y: 0, scale: 1 } };
  st.maps = { m: { id: 'm', name: 'M' } }; st.currentMapId = 'm';
  st.initiative = { active: false };
  const out = reducer(st, { type: 'SPELL_CAST',
    request: { casterId: 'caster', spellId: 'vt', isDM: true, targetIds: ['a'] } });
  assert.ok(out.lastCastResult?.ok, `the cast was refused: ${JSON.stringify(out.lastCastResult)}`);
  return out;
};

test('VAMPIRIC TOUCH: the caster regains half the necrotic damage dealt', () => {
  assert.equal(vampiricTouchHealing(13, lib('Vampiric Touch')), 6, 'half of 13, rounded down');
  assert.equal(vampiricTouchHealing(10, lib('Vampiric Touch')), 5);
  assert.equal(vampiricTouchHealing(0, lib('Vampiric Touch')), 0);
  // a real cast queues a cinematic carrying the drain clause, aimed at the
  // caster. Without this field the apply step heals nobody, which is exactly
  // how the spell behaved for fifteen versions.
  const s = vtCast();
  const atk = s.activeAttack;
  assert.ok(atk, 'the cast queued no attack at all');
  assert.equal(atk.targetId, 'a');
  assert.equal(atk.drainToCasterId, 'caster');
  assert.equal(s.entities.a.hp.current, 60, 'damage waits for the roll, as it should');
});

test('VAMPIRIC TOUCH: repeating it on a later turn is NOT automated', () => {
  const vt = lib('Vampiric Touch');
  // 2014: "On each of your turns you can use your action to repeat the attack."
  // The library record claims it, and nothing in the engine reads the claim:
  // there is no free-repeat path, so a second use goes through `SPELL_CAST` and
  // buys another slot. Asserted rather than left implied, because the deleted
  // case was dispatched twice by hand and looked like the feature working.
  assert.equal(vt.repeatableWhileConcentrating, true, 'the record still claims it');
  const first = vtCast();
  const used = (st) => Object.values(st.entities.caster.spellSlotsUsed || {})
    .reduce((n, v) => n + (Number(v) || 0), 0);
  assert.equal(used(first), 1, 'the first cast spent one slot');
  const second = reducer(first, { type: 'SPELL_CAST',
    request: { casterId: 'caster', spellId: 'vt', isDM: true, targetIds: ['a'] } });
  assert.ok(second.lastCastResult?.ok, 'the second cast was refused outright');
  assert.equal(used(second), 2,
    'a free repeat exists now - good, but this test and RULES-MATRIX need updating');
});

// -------------------------------------------------- DELAYED BLAST FIREBALL ---
test('DELAYED BLAST FIREBALL: correct base damage, save and area', () => {
  const dbf = lib('Delayed Blast Fireball');
  assert.equal(dbf.level, 7);
  assert.equal(dbf.dmg.parts[0].count, 12, '12d6 base');
  assert.equal(dbf.dmg.parts[0].type, 'Fire');
  assert.equal(dbf.dmg.save.ability, 'dex');
  assert.equal(dbf.dmg.save.half, true);
  assert.equal(dbf.area.shape, 'sphere');
  assert.equal(dbf.area.size, 20);
  assert.equal(spellDamageLabel(scaleSpell(dbf, { slotLevel: 9 }).dmg), '14d6 Fire', '+1d6 per slot');
});

// v26.139: SRD 5.1 and SRD 5.2.1 set no cap on the growth; the library's
// 24 was invented and is gone. A homebrew record may still name one.
test('DELAYED BLAST FIREBALL: the stored damage grows by 1d6 each turn, with no cap unless the record names one', () => {
  const dbf = lib('Delayed Blast Fireball');
  assert.equal(dbf.delayedBlast.growPerTurn, 1);
  assert.equal(dbf.delayedBlast.maxDice, undefined, 'no cap in either SRD');
  let stored = { count: 12, sides: 6 };
  stored = delayedBlastGrow(stored, dbf);
  assert.equal(stored.count, 13);
  assert.equal(stored.grew, 1);
  assert.equal(stored.atMax, false);
  for (let i = 0; i < 20; i++) stored = delayedBlastGrow(stored, dbf);
  assert.equal(stored.count, 33, 'still growing');
  const capped = { ...dbf, delayedBlast: { ...dbf.delayedBlast, maxDice: 24 } };
  let c = { count: 12, sides: 6 };
  for (let i = 0; i < 20; i++) c = delayedBlastGrow(c, capped);
  assert.equal(c.count, 24, 'a homebrew limit holds');
  assert.equal(c.atMax, true);
  assert.equal(delayedBlastGrow(c, capped).grew, 0, 'no further growth');
});

test('DELAYED BLAST FIREBALL: the bead grows through the reducer and logs it', () => {
  const dbf = lib('Delayed Blast Fireball');
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'bead', casterId: 'caster', spellName: 'Delayed Blast Fireball', mapId: 'm',
    trigger: 'casterEndTurn', points: [], targetIds: ['a'],
    damage: { count: 12, sides: 6, flat: 0, type: 'Fire' }, save: { ability: 'dex', dc: 18, half: true } } });
  s = reducer(s, { type: 'SPELL_DELAYED_BLAST_GROW', effectId: 'bead', spell: dbf });
  assert.equal(s.scheduledEffects[0].damage.count, 13);
  assert.match(texts(s), /swells to 13d6/);
});

test('DELAYED BLAST FIREBALL: it can be detonated early', () => {
  const dbf = lib('Delayed Blast Fireball');
  assert.equal(dbf.delayedBlast.earlyDetonation, true);
  assert.equal(dbf.delayedBlast.beadTouchable, true, 'the bead can be interacted with');
  let s = reducer(world(), { type: 'EFFECT_SCHEDULE', effect: {
    id: 'bead', casterId: 'caster', spellName: 'Delayed Blast Fireball', mapId: 'm',
    trigger: 'casterEndTurn', points: [], targetIds: ['a'],
    damage: { count: 12, sides: 6, flat: 0, type: 'Fire' }, save: { ability: 'dex', dc: 30, half: true } } });
  const before = s.entities.a.hp.current;
  s = reducer(s, { type: 'SPELL_DELAYED_BLAST_DETONATE', effectId: 'bead', targetIds: ['a'], average: true, reason: 'a creature touched the bead' });
  assert.ok(s.entities.a.hp.current < before, 'the detonation damaged the target');
  assert.match(texts(s), /detonates for 12d6: \d+ Fire \(a creature touched the bead\)/);
  assert.equal(s.scheduledEffects.length, 0, 'the bead is spent');
});

// ------------------------------------------------------------ MAGIC MISSILE --
test('MAGIC MISSILE: three darts at 1st level, one more per higher slot', () => {
  const mm = lib('Magic Missile');
  assert.equal(mm.darts.base, 3);
  assert.equal(mm.darts.perSlot, 1);
  assert.equal(magicMissileDarts(mm, 1), 3);
  assert.equal(magicMissileDarts(mm, 2), 4);
  assert.equal(magicMissileDarts(mm, 5), 7);
  assert.equal(mm.customResolution, 'magic-missile');
});

// v26.89: the dart roller and its dead reducer case are gone. Darts resolve
// through the live cast path (combat-resolution.test.js, section 3), which
// accepts a repeated target id for an uneven split and rolls each dart as its
// own hit. These assert the data the live path reads. (CONTRACT 11mf)
test('MAGIC MISSILE: each dart deals 1d4 + 1 force damage', () => {
  const mm = lib('Magic Missile');
  assert.equal(mm.darts.damage.count, 1);
  assert.equal(mm.darts.damage.sides, 4);
  assert.equal(mm.darts.damage.flat, 1);
  assert.equal(mm.darts.damage.type, 'Force');
});

test('MAGIC MISSILE: the concentration ruling recorded matches the live path', () => {
  // each dart is its own cinematic and its own damage, so a concentrating
  // target saves once per dart; the record used to claim one combined save
  const mm = lib('Magic Missile');
  assert.match(mm.concentrationRule, /one concentration save per dart/i);
  assert.equal(/combined total/i.test(mm.concentrationRule), false);
});
