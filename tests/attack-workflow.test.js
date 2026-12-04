'use strict';
// ============================================================================
// THE WEAPON-ATTACK WORKFLOW (v9.26)
// ----------------------------------------------------------------------------
// `prepareWeaponAttack` already resolved attacks authoritatively; what was
// missing was the flow around it. The rule that shapes these tests:
// **preview consumes nothing.** A preview must be repeatable without spending
// ammunition or the action economy, and the numbers it shows must be the
// numbers that get rolled.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  ATTACK_STAGES, attackOptionsFor, attackTargetsFor, attackRangeBand,
  attackPreview, twoWeaponOption, attackFlowBack, attackFlowNext, rangePreviewFor,
  prepareWeaponAttack, ammoCountOf, attacksPerAction, applyLevelUp,
  reducer, PX_PER_FOOT, weaponIsRanged,
} = A;
const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
  versatile: { sides: 10 }, damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'w2', name: 'Longbow', category: 'martial', kind: 'ranged', ammunition: 'Arrows',
  range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const DAGGER = { id: 'w3', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5,
  finesse: true, light: true, thrown: true, range: { normal: 20, long: 60 },
  damage: { count: 1, sides: 4, type: 'Piercing' } };
const SHORTSWORD = { id: 'w4', name: 'Shortsword', category: 'martial', kind: 'melee', reach: 5,
  finesse: true, light: true, damage: { count: 1, sides: 6, type: 'Piercing' } };
const CROSSBOW = { id: 'w5', name: 'Heavy Crossbow', category: 'martial', kind: 'ranged',
  ammunition: 'Bolts', loading: true, range: { normal: 100, long: 400 },
  damage: { count: 1, sides: 10, type: 'Piercing' } };
const PIKE = { id: 'w6', name: 'Pike', category: 'martial', kind: 'melee', reach: 10,
  damage: { count: 1, sides: 10, type: 'Piercing' } };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 16, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'a1', name: 'Arrows', qty: 20 }, { id: 'a2', name: 'Bolts', qty: 10 }],
  weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD, BOW],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (attacker = E(), targetOver = {}, over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: attacker,
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', ac: 13, weapons: [], hp: { current: 20, max: 20 } , ...targetOver }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 5 * PX, y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  ...over,
});
const at = (ft) => world(E(), {}, { tokens: {
  t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
  t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft * PX, y: 0 } } });
const opts = (s = world(), o = {}) => attackOptionsFor(s, { attackerId: 'pc', ...o });
const opt = (s, name) => opts(s).find(o => o.name === name);
const prev = (s = world(), o = {}) => attackPreview(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true, ...o });

// ============================================================================
describe('Stage 1: the weapon list shows what a player needs', () => {
  test('every equipped weapon is listed, plus an unarmed strike', () => {
    const names = opts().map(o => o.name);
    assert.ok(names.includes('Longsword'));
    assert.ok(names.includes('Longbow'));
    assert.ok(names.includes('Unarmed strike'), 'always available');
  });
  test('each shows an attack bonus computed from the real transaction', () => {
    const sword = opt(world(), 'Longsword');
    const real = prepareWeaponAttack(world(), { attackerId: 'pc', weaponId: 'w1', isDM: true, distFt: 5, preview: true });
    assert.equal(sword.attackBonus, real.plan.bonus, 'the shown bonus is the rolled bonus');
  });
  test('damage and damage type are shown', () => {
    const sword = opt(world(), 'Longsword');
    assert.match(sword.damage, /1d8/);
    assert.equal(sword.damageType, 'Slashing');
  });
  test('a versatile weapon shows its two-handed die', () => {
    assert.match(opt(world(), 'Longsword').damage, /1d10 two-handed/);
  });
  test('reach is shown for melee, range for ranged', () => {
    assert.equal(opt(world(), 'Longsword').reachFt, 5);
    assert.equal(opt(world(), 'Longsword').rangeFt, null);
    assert.deepEqual({ ...opt(world(), 'Longbow').rangeFt }, { normal: 150, long: 600 });
  });
  test('a reach weapon reports its real reach', () => {
    assert.equal(opt(world(E({ weapons: [PIKE] })), 'Pike').reachFt, 10);
  });
  test('ammunition is shown with its count', () => {
    const bow = opt(world(), 'Longbow');
    assert.equal(bow.ammo.name, 'Arrows');
    assert.equal(bow.ammo.count, 20);
  });
  test('action cost and attacks remaining are shown', () => {
    const sword = opt(world(), 'Longsword');
    assert.equal(sword.actionCost, 'action');
    // the fixture is a level 5 Fighter, so Extra Attack applies
    assert.equal(sword.attacksPerAction, attacksPerAction(E()));
    assert.equal(sword.attacksLeft, sword.attacksPerAction);
  });
  test('properties are listed', () => {
    const p = opt(world(E({ weapons: [DAGGER] })), 'Dagger').properties;
    for (const prop of ['finesse', 'thrown', 'light']) assert.ok(p.includes(prop), prop);
  });
  test('an unusable weapon is listed and DISABLED, not hidden', () => {
    const dry = world(E({ items: [{ id: 'a1', name: 'Arrows', qty: 0 }] }));
    const bow = opt(dry, 'Longbow');
    assert.ok(bow, 'still listed');
    assert.equal(bow.available, false);
    assert.match(bow.disabledReason, /no Arrows left/);
  });
  test('a spent action with attacks left is STILL attackable', () => {
    const mid = world(E({ economy: { action: true, bonus: false, reaction: false, attacksMade: 1, actionTaken: 'Attack' } }));
    assert.equal(opt(mid, 'Longsword').available, true, 'Extra Attack leaves one');
  });
  test('a spent action with NO attacks left is disabled', () => {
    const done = world(E({ economy: { action: true, bonus: false, reaction: false, attacksMade: attacksPerAction(E()), actionTaken: 'Attack' } }));
    const o = opt(done, 'Longsword');
    assert.equal(o.available, false);
    assert.match(o.disabledReason, /action is spent|no attacks left/);
  });
});

// ============================================================================
describe('Stage 2: valid targets are highlighted', () => {
  test('a creature in reach is valid', () => {
    const t = attackTargetsFor(world(), { attackerId: 'pc', weaponId: 'w1', isDM: true });
    assert.equal(t[0].valid, true);
    assert.equal(t[0].name, 'Orc');
  });
  test('a creature beyond reach is invalid, with the distance', () => {
    // v12.0: edge to edge, so 30 ft between centres is 25 ft of air between two
    // Medium creatures. Still far out of a 5 ft reach; the quoted number is now
    // the gap the player sees rather than the centre span.
    const t = attackTargetsFor(at(30), { attackerId: 'pc', weaponId: 'w1', isDM: true });
    assert.equal(t[0].valid, false);
    assert.match(t[0].reason, /out of range \(25 ft\)/);
  });
  test('a bow reaches much further', () => {
    const t = attackTargetsFor(at(100), { attackerId: 'pc', weaponId: 'w2', isDM: true });
    assert.equal(t[0].valid, true);
    assert.equal(t[0].band, 'normal');
  });
  test('the attacker is never its own target', () => {
    assert.equal(attackTargetsFor(world(), { attackerId: 'pc', weaponId: 'w1', isDM: true }).some(t => t.entityId === 'pc'), false);
  });
  test('targets are ordered nearest first', () => {
    const s = at(50);
    s.entities.rat = E({ id: 'rat', name: 'Rat', type: 'Monster', weapons: [] });
    s.tokens.t3 = { id: 't3', entityId: 'rat', mapId: 'm', x: 10 * PX, y: 0 };
    const t = attackTargetsFor(s, { attackerId: 'pc', weaponId: 'w2', isDM: true });
    assert.equal(t[0].name, 'Rat');
  });
  test('a creature you cannot see is invalid', () => {
    const dark = world(E(), {}, { maps: { m: { id: 'm', ambientLight: 'darkness' } } });
    const t = attackTargetsFor(dark, { attackerId: 'pc', weaponId: 'w1', peerId: 'p1' });
    assert.equal(t[0].valid, false);
  });
});

// ============================================================================
describe('Range bands', () => {
  test('melee is in reach or out of it', () => {
    assert.equal(attackRangeBand(SWORD, 5).band, 'normal');
    assert.equal(attackRangeBand(SWORD, 10).band, 'out');
    assert.equal(attackRangeBand(PIKE, 10).band, 'normal', 'a reach weapon reaches further');
  });
  test('ranged has normal, long and out', () => {
    assert.equal(attackRangeBand(BOW, 100).band, 'normal');
    assert.equal(attackRangeBand(BOW, 300).band, 'long');
    assert.equal(attackRangeBand(BOW, 700).band, 'out');
  });
  test('long range names the disadvantage', () => {
    assert.match(attackRangeBand(BOW, 300).label, /disadvantage/);
  });
  test('the boundaries are inclusive', () => {
    assert.equal(attackRangeBand(BOW, 150).band, 'normal');
    assert.equal(attackRangeBand(BOW, 151).band, 'long');
    assert.equal(attackRangeBand(BOW, 600).band, 'long');
    assert.equal(attackRangeBand(BOW, 601).band, 'out');
  });
});

// ============================================================================
describe('Stage 3: the preview shows everything and spends nothing', () => {
  test('it reports distance, cover, advantage, band and cost', () => {
    const p = prev().preview;
    // v11.3: distance is measured EDGE TO EDGE from each creature's real
    // footprint, so two Medium tokens 5 ft apart centre-to-centre are touching
    // and report 0. The preview and the attack must agree, which is the point
    // of measuring in one place.
    assert.equal(p.distFt, 0);
    assert.ok(p.cover);
    assert.equal(p.advMode, 'normal');
    assert.equal(p.band.band, 'normal');
    assert.ok(p.cost);
  });
  test('the attack bonus and target AC are shown before committing', () => {
    const p = prev().preview;
    assert.equal(typeof p.attackBonus, 'number');
    assert.equal(p.targetAc, 13);
  });
  test('PREVIEW SPENDS NOTHING - repeated previews change no state', () => {
    const s = world();
    const before = JSON.stringify(s.entities.pc);
    for (let i = 0; i < 5; i++) prev(s, { weaponId: 'w2' });
    assert.equal(JSON.stringify(s.entities.pc), before);
    assert.equal(ammoCountOf(s.entities.pc, 'Arrows'), 20, 'no ammunition spent');
    assert.equal(s.entities.pc.economy.action, false, 'no action spent');
  });
  test('it states what confirming WILL cost', () => {
    const p = prev(world(), { weaponId: 'w2' }).preview;
    assert.equal(p.cost.action, true);
    assert.equal(p.cost.ammunition, 'Arrows');
    assert.equal(p.ammo.willSpend, 1);
  });
  test('and how many attacks remain afterwards', () => {
    const f5 = applyLevelUp(E(), { level: 5 });
    assert.equal(attacksPerAction(f5), 2);
    assert.equal(prev(world(f5)).preview.attacksLeftAfter, 1);
  });
  test('long range shows disadvantage in the preview', () => {
    const p = prev(at(300), { weaponId: 'w2' }).preview;
    assert.equal(p.band.band, 'long');
    assert.equal(p.advMode, 'disadvantage');
  });
  test('out of range is refused rather than previewed', () => {
    const r = prev(at(900), { weaponId: 'w2' });
    assert.equal(r.ok, false);
  });
  test('the preview\u2019s numbers match the resolution\u2019s', () => {
    const s = world();
    const p = prev(s);
    const real = prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    assert.equal(p.preview.attackBonus, real.plan.bonus);
    assert.equal(p.preview.targetAc, real.plan.attack.dc);
  });
});

// ============================================================================
describe('End to end: hit, miss, critical', () => {
  const resolve = (s, d20, o = {}) =>
    prepareWeaponAttack(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: d20, ...o });

  test('a high roll hits', () => {
    const r = resolve(world(), 18);
    assert.equal(r.plan.attack.success, true);
  });
  test('a low roll misses', () => {
    assert.equal(resolve(world(), 2).plan.attack.success, false);
  });
  test('a natural 20 is reported as a critical', () => {
    const r = resolve(world(), 20);
    assert.equal(r.plan.attack.nat20, true);
    assert.equal(r.plan.attack.success, true);
  });
  test('`criticalHit` is the CONDITION-driven auto-crit, not a nat 20', () => {
    // an attack on a paralyzed creature within 5 ft crits automatically; that
    // is what the flag means, and conflating it with a nat 20 would be wrong
    assert.equal(resolve(world(), 20).plan.criticalHit, false, 'a nat 20 alone is not this flag');
    const para = world(E(), { conditions: ['Paralyzed'] });
    assert.equal(resolve(para, 15).plan.criticalHit, true);
  });
  test('a natural 1 misses regardless of the bonus', () => {
    const r = resolve(world(), 1);
    assert.equal(r.plan.attack.nat1, true);
    assert.equal(r.plan.attack.success, false);
  });
  test('cover is reported on the plan', () => {
    const r = resolve(world(), 12);
    assert.ok(r.plan.cover, 'every attack reports its cover state');
    assert.equal(r.plan.cover.level, 'none', 'clear line of effect here');
  });
  test('committing spends the attack', () => {
    // WEAPON_ATTACK takes the REQUEST and re-prepares, so the host validates
    // rather than trusting a plan the client sent
    const out = reducer(world(), { type: 'WEAPON_ATTACK',
      request: { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: 18 } });
    assert.equal(out.entities.pc.economy.attacksMade, 1);
  });
});

// ============================================================================
describe('Ammunition', () => {
  test('an attack with no ammunition is unavailable', () => {
    const dry = world(E({ items: [{ id: 'a1', name: 'Arrows', qty: 0 }] }));
    assert.equal(opt(dry, 'Longbow').available, false);
  });
  test('the reason names the ammunition', () => {
    const dry = world(E({ items: [{ id: 'a1', name: 'Arrows', qty: 0 }] }));
    assert.match(opt(dry, 'Longbow').disabledReason, /Arrows/);
  });
  test('a melee weapon needs none', () => {
    assert.equal(opt(world(), 'Longsword').ammo, null);
  });
  test('committing spends one', () => {
    const s = world();
    const out = reducer(s, { type: 'WEAPON_ATTACK',
      request: { attackerId: 'pc', targetId: 'orc', weaponId: 'w2', isDM: true, d20a: 15 } });
    assert.equal(ammoCountOf(out.entities.pc, 'Arrows'), 19);
  });
  test('a loading weapon is limited to one attack', () => {
    const s = world(E({ weapons: [CROSSBOW], economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null, loadedThisTurn: true } }));
    const o = opt(s, 'Heavy Crossbow');
    assert.equal(o.available, false);
    assert.match(o.disabledReason, /once per action/);
  });
});

// ============================================================================
describe('Extra Attack and multiple attacks', () => {
  const f5 = () => applyLevelUp(E(), { level: 5 });

  test('a level 5 Fighter has two attacks', () => {
    assert.equal(opt(world(f5()), 'Longsword').attacksPerAction, 2);
    assert.equal(opt(world(f5()), 'Longsword').attacksLeft, 2);
  });
  test('after one attack, one remains', () => {
    const mid = f5();
    const s = world({ ...mid, economy: { ...mid.economy, action: true, attacksMade: 1, actionTaken: 'Attack' } });
    assert.equal(opt(s, 'Longsword').attacksLeft, 1);
    assert.equal(opt(s, 'Longsword').available, true, 'still attackable');
  });
  test('after both, none remain and the option is disabled', () => {
    const done = f5();
    const s = world({ ...done, economy: { ...done.economy, action: true, attacksMade: 2, actionTaken: 'Attack' } });
    assert.equal(opt(s, 'Longsword').attacksLeft, 0);
    assert.equal(opt(s, 'Longsword').available, false);
  });
  test('the preview reports the remaining count correctly', () => {
    assert.equal(prev(world(f5())).preview.attacksLeftAfter, 1);
  });
});

// ============================================================================
describe('Two-weapon fighting is a BONUS action', () => {
  const dual = (o = {}) => E({ weapons: [SHORTSWORD, DAGGER], ...o });

  test('it needs two light melee weapons', () => {
    assert.equal(twoWeaponOption(world(dual()), { attackerId: 'pc' }).weapons.length, 2);
    const single = twoWeaponOption(world(E({ weapons: [SWORD] })), { attackerId: 'pc' });
    assert.equal(single.available, false);
    assert.match(single.reason, /light melee/);
  });
  test('it occupies the BONUS slot, not the action', () => {
    const mid = dual({ economy: { action: true, bonus: false, reaction: false, attacksMade: 1, actionTaken: 'Attack' } });
    const o = twoWeaponOption(world(mid), { attackerId: 'pc' });
    assert.equal(o.slot, 'bonus');
    assert.equal(o.available, true);
  });
  test('it requires the Attack action first', () => {
    const o = twoWeaponOption(world(dual()), { attackerId: 'pc' });
    assert.equal(o.available, false);
    assert.match(o.reason, /Attack action first/);
  });
  test('a spent bonus action blocks it', () => {
    const spent = dual({ economy: { action: true, bonus: true, reaction: false, attacksMade: 1, actionTaken: 'Attack' } });
    const o = twoWeaponOption(world(spent), { attackerId: 'pc' });
    assert.equal(o.available, false);
    assert.match(o.reason, /bonus action is spent/);
  });
  test('it notes the damage-modifier rule', () => {
    assert.match(twoWeaponOption(world(dual()), { attackerId: 'pc' }).note, /adds no ability modifier/);
  });
});

// ============================================================================
describe('Weapon properties', () => {
  test('finesse lets Dexterity be used', () => {
    const dexy = E({ stats: { str: 8, dex: 18, con: 14 }, weapons: [DAGGER] });
    const r = prepareWeaponAttack(world(dexy), { attackerId: 'pc', targetId: 'orc', weaponId: 'w3', isDM: true });
    assert.equal(r.plan.ability, 'dex');
  });
  test('a thrown weapon is a MELEE weapon that also has a range', () => {
    // `weaponIsRanged` is false for a thrown melee weapon, which is correct:
    // its default attack is melee. Throwing it is a separate choice, and the
    // range band reflects the reach unless thrown is selected.
    assert.equal(weaponIsRanged(DAGGER), false);
    assert.equal(attackRangeBand(DAGGER, 5).band, 'normal', 'in reach as a melee weapon');
    assert.ok(DAGGER.range.normal > 0, 'and it carries a thrown range for when it is thrown');
    const daggerOpt = attackOptionsFor(world(E({ weapons: [DAGGER] })), { attackerId: 'pc' })
      .find(o => o.name === 'Dagger');
    assert.ok(daggerOpt, 'the dagger is listed');
    assert.equal(daggerOpt.thrown, true, 'the option reports it');
  });
  test('versatile is reported', () => {
    assert.ok(opt(world(), 'Longsword').versatile);
  });
  test('an improvised attack is always available', () => {
    const unarmed = opt(world(E({ weapons: [] })), 'Unarmed strike');
    assert.ok(unarmed);
    assert.equal(unarmed.available, true);
  });
});

// ============================================================================
describe('Flow navigation and the separate range preview', () => {
  test('the four stages exist in order', () => {
    assert.equal(ATTACK_STAGES.join('|'), 'pickWeapon|pickTarget|preview|resolved');
  });
  test('every stage can be backed out of', () => {
    assert.equal(attackFlowBack('preview'), 'pickTarget');
    assert.equal(attackFlowBack('pickTarget'), 'pickWeapon');
    assert.equal(attackFlowBack('pickWeapon'), null, 'the first stage exits the flow');
  });
  test('and moved forward through', () => {
    assert.equal(attackFlowNext('pickWeapon'), 'pickTarget');
    assert.equal(attackFlowNext('resolved'), null);
  });
  test('the range preview is a SEPARATE control that consumes nothing', () => {
    const rp = rangePreviewFor(world(), { attackerId: 'pc', weaponId: 'w2' });
    assert.equal(rp.ranged, true);
    assert.equal(rp.consumes, null, 'showing bands spends nothing');
    assert.equal(rp.bands.length, 2);
  });
  test('a melee weapon previews its reach', () => {
    const rp = rangePreviewFor(world(), { attackerId: 'pc', weaponId: 'w1' });
    assert.equal(rp.ranged, false);
    assert.equal(rp.bands[0].ft, 5);
  });
  test('an unknown weapon previews nothing', () => {
    assert.equal(rangePreviewFor(world(), { attackerId: 'pc', weaponId: 'nope' }), null);
  });
});
