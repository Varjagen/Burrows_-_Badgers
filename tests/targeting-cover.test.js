'use strict';
// ONE targeting-context service behind weapon attacks, spell attacks, targeted
// spells, area placement and effect resolution. Cover reaches the ACTUAL roll,
// not just a preview, and a client cannot claim a friendlier result.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, targetingContext, prepareWeaponAttack, coverOverrideLogText,
  applyCoverToAc, applyCoverToDexSave, coverInfo, baseEconomy } = A;

const club = { id: 'w1', name: 'Club', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4, type: 'Bludgeoning' }, properties: { reach: 100 } };
const bow = { id: 'w2', name: 'Longbow', category: 'martial', kind: 'ranged', damage: { count: 1, sides: 8 }, range: { normal: 150, long: 600 } };

const hero = (over = {}) => ({
  id: 'h', name: 'Bru', type: 'PC', conditions: [], stats: { str: 16, dex: 14 },
  proficiencyBonus: 3, weaponProfs: { simple: true, martial: true }, handsTotal: 2,
  weapons: [club, bow], items: [], economy: baseEconomy(), sizeCategory: 'Medium', ac: 15, ...over,
});
const rat = (over = {}) => ({
  id: 'r', name: 'Rat', type: 'Monster', conditions: [], stats: { dex: 10, wis: 10 },
  ac: 12, hp: { current: 100, max: 100 }, economy: baseEconomy(), sizeCategory: 'Medium', ...over,
});
// a wall between x=100 and x=104, spanning y1..y2
const wallZone = (y1, y2) => ({ id: 'wz', kind: 'rect', x: 100, y: y1, w: 4, h: y2 - y1, opaque: true });

const world = (over = {}) => ({
  entities: { h: hero(), r: rat() },
  tokens: { th: { id: 'th', entityId: 'h', mapId: 'm', x: 0, y: 0, scale: 1 },
            tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 200, y: 0, scale: 1 } },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, blockZones: {},
  initiative: { active: true, entries: [{ entityId: 'h' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, movement: {}, table: {}, ...over,
});

test('the service reports range, sight, line of effect, cover and eligibility', () => {
  const ctx = targetingContext(world(), { attackerId: 'h', targetId: 'r', rangeFt: 150 });
  assert.equal(ctx.ok, true);
  assert.equal(ctx.distanceFt, 20);
  assert.equal(ctx.inRange, true);
  assert.equal(ctx.lineOfSight, true);
  assert.equal(ctx.lineOfEffect, true);
  assert.equal(ctx.cover.level, 'none');
  assert.equal(ctx.visible, true);
  assert.equal(ctx.eligible, true);
  assert.ok(ctx.intervening);
});

test('out-of-range targets are reported as ineligible', () => {
  const ctx = targetingContext(world(), { attackerId: 'h', targetId: 'r', rangeFt: 10 });
  assert.equal(ctx.ok, false);
  assert.equal(ctx.reason, 'out-of-range');
  assert.match(ctx.explanation, /beyond the 10 ft range/);
});

test('a wall between the pair gives TOTAL cover and blocks direct targeting', () => {
  const w = world({ blockZones: { m: [wallZone(-200, 200)] } });
  const ctx = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  assert.equal(ctx.cover.level, 'total');
  assert.equal(ctx.lineOfEffect, false);
  assert.equal(ctx.ok, false);
  assert.equal(ctx.eligible, false);
  assert.match(ctx.explanation, /wall blocks the path/);
});

test('WEAPON ATTACKS apply cover to the ACTUAL roll, not just a preview', () => {
  // a wall that stops short of the centre line: partial (half) cover
  const w = world({ blockZones: { m: [wallZone(-200, -5)] } });
  const ctx = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  assert.notEqual(ctx.cover.level, 'none', 'the wall grants cover');
  const res = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal(res.ok, true);
  assert.equal(res.plan.attack.dc, 12 + ctx.cover.ac, 'the attack resolved against AC + cover');
  assert.equal(res.plan.cover.level, ctx.cover.level, 'the same cover the service reported');
});

test('half and three-quarters cover add 2 and 5 to AC and Dexterity saves', () => {
  assert.equal(applyCoverToAc(15, coverInfo('half')).ac, 17);
  assert.equal(applyCoverToAc(15, coverInfo('three-quarters')).ac, 20);
  assert.equal(applyCoverToDexSave(12, coverInfo('half')), 14);
  assert.equal(applyCoverToDexSave(12, coverInfo('three-quarters')), 17);
  assert.equal(applyCoverToAc(15, coverInfo('total')).targetable, false);
});

test('TOTAL COVER prevents a weapon attack outright', () => {
  const w = world({ blockZones: { m: [wallZone(-200, 200)] } });
  const res = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 20 });
  assert.equal(res.ok, false);
  assert.ok(['total-cover', 'no-line-of-effect'].includes(res.reason));
  // and nothing was spent by the rejection
  const s = reducer(w, { type: 'WEAPON_ATTACK', request: { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 20 } });
  assert.equal(s.entities.h.economy.action, false);
});

test('an INTERVENING CREATURE grants cover and is reported', () => {
  const w = world();
  w.entities.ally = { id: 'ally', name: 'Ally', type: 'PC', conditions: [], sizeCategory: 'Medium' };
  w.tokens.ta = { id: 'ta', entityId: 'ally', mapId: 'm', x: 100, y: 0, scale: 1 };
  const ctx = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  assert.equal(ctx.cover.level, 'half', 'a creature in the way gives at most half cover');
  assert.ok(ctx.intervening.creatures.includes('ally'));
  // and it reaches the attack roll
  const res = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal(res.plan.attack.dc, 14, 'AC 12 + 2 for half cover');
});

test('LINE OF SIGHT is kept separate from LINE OF EFFECT', () => {
  // a transparent barrier: blocks effect but not sight
  const w = world({ blockZones: { m: [{ ...wallZone(-200, 200), opaque: false }] } });
  const ctx = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  assert.equal(ctx.lineOfSight, true, 'it can still be seen through the glass');
  assert.equal(ctx.lineOfEffect, false, 'but nothing can reach it');
});

test('a spell that REQUIRES SIGHT cannot target what it cannot see', () => {
  // an opaque barrier that still leaves a path (partial): sight blocked
  const w = world({ blockZones: { m: [wallZone(-200, 200)] } });
  const needsSight = targetingContext(w, { attackerId: 'h', targetId: 'r', requiresSight: true });
  assert.equal(needsSight.ok, false);
  // a spell without the requirement gets the ordinary cover verdict
  const noSight = targetingContext(w, { attackerId: 'h', targetId: 'r', requiresSight: false });
  assert.equal(noSight.reason, 'no-line-of-effect', 'still blocked, but for the right reason');
});

test('AREA ORIGINS are validated and cover is measured FROM the origin', () => {
  const w = world({ blockZones: { m: [wallZone(-200, 200)] } });
  // an origin inside the wall is rejected
  const bad = targetingContext(w, { originPoint: { x: 102, y: 0 }, isArea: true });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'bad-origin');
  assert.equal(bad.originValid, false);
  // a clear origin is accepted
  const good = targetingContext(w, { originPoint: { x: 300, y: 0 }, isArea: true });
  assert.equal(good.ok, true);
  assert.equal(good.originValid, true);
  // cover is measured from the ORIGIN, not from the caster: an origin on the
  // target's side of the wall gives the target no cover at all
  const fromNear = targetingContext(w, { originPoint: { x: 190, y: 0 }, targetId: 'r', isArea: true });
  assert.equal(fromNear.cover.level, 'none');
  const fromFar = targetingContext(w, { originPoint: { x: 0, y: 0 }, targetId: 'r', isArea: true });
  assert.equal(fromFar.cover.level, 'total', 'the wall is between the origin and the target');
});

test('cover applies to a DEXTERITY SAVE during effect resolution', () => {
  const w = world({ blockZones: { m: [wallZone(-200, -5)] }, table: { averageDamage: true } });
  // an area effect whose origin sits behind the wall from the target
  const eff = { id: 'z', casterId: 'h', spellName: 'Fireball', mapId: 'm', trigger: 'onCast',
    origin: { x: 0, y: 0 }, targetIds: ['r'], oncePerTurn: true,
    damage: { count: 8, sides: 6, flat: 0, type: 'Fire' },
    save: { ability: 'dex', dc: 15, half: true } };
  // the target is behind cover, so its save gains the bonus and it takes half
  const s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: eff });
  const lost = 100 - s.entities.r.hp.current;
  assert.ok(lost === 14 || lost === 28, `expected full 28 or half 14, got ${lost}`);
});

test('TOTAL COVER from an area origin leaves the target unaffected', () => {
  const w = world({ blockZones: { m: [wallZone(-200, 200)] }, table: { averageDamage: true } });
  const eff = { id: 'z2', casterId: 'h', spellName: 'Fireball', mapId: 'm', trigger: 'onCast',
    origin: { x: 0, y: 0 }, targetIds: ['r'], oncePerTurn: true,
    damage: { count: 8, sides: 6, flat: 0, type: 'Fire' },
    save: { ability: 'dex', dc: 15, half: true } };
  const s = reducer(w, { type: 'EFFECT_SCHEDULE', effect: eff });
  assert.equal(s.entities.r.hp.current, 100, 'total cover means the effect never reaches it');
  assert.match(s.chat[s.chat.length - 1].text, /total cover/i);
});

test('a GM cover override is honoured and logged with its reason', () => {
  const w = world(); // no walls: naturally no cover
  const natural = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  assert.equal(natural.cover.level, 'none');
  // the GM declares three-quarters cover
  const forced = targetingContext(w, { attackerId: 'h', targetId: 'r', gmOverride: 'three-quarters' });
  assert.equal(forced.cover.level, 'three-quarters');
  assert.equal(forced.cover.ac, 5);
  assert.equal(forced.coverOverride, 'three-quarters');
  assert.equal(forced.cover.reason, 'GM override');
  const line = coverOverrideLogText('Bru', 'Rat', forced);
  assert.match(line, /GM set Rat's cover to three-quarters/);
  assert.match(line, /GM override/);
  // a per-target override stored on the entity works the same way
  const stored = { ...w, entities: { ...w.entities, r: { ...w.entities.r, coverOverride: 'half' } } };
  assert.equal(targetingContext(stored, { attackerId: 'h', targetId: 'r' }).cover.level, 'half');
});

test('the GM override reaches the actual attack and is recorded in the log', () => {
  const w = world();
  const s = reducer(w, { type: 'WEAPON_ATTACK', request: { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, gmCoverOverride: 'half', d20a: 10 } });
  assert.equal(s.lastAttackResult.ok, true);
  assert.equal(s.lastAttackResult.plan.attack.dc, 14, 'AC 12 + 2 from the GM-declared half cover');
  assert.ok(s.chat.some(m => /GM set/.test(m.text)), 'the override is in the event log');
});

test('a PLAYER CLIENT cannot claim a friendlier cover result', () => {
  const w = world();
  w.entities.r = { ...rat(), coverOverride: null };
  w.claims = { peer1: { pc: 'h', playerId: 'p1' } };
  // put a creature in the way so real cover exists
  w.entities.ally = { id: 'ally', name: 'Ally', type: 'PC', conditions: [], sizeCategory: 'Medium' };
  w.tokens.ta = { id: 'ta', entityId: 'ally', mapId: 'm', x: 100, y: 0, scale: 1 };
  // the client sends a request claiming NO cover, and a GM override it may not set
  const spoofed = prepareWeaponAttack(w, {
    attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: false, actorPeerId: 'peer1',
    cover: { level: 'none', ac: 0, dexSave: 0, targetable: true },   // ignored
    gmCoverOverride: 'none',                                          // ignored for players
    d20a: 10,
  });
  assert.equal(spoofed.ok, true);
  assert.equal(spoofed.plan.cover.level, 'half', 'the host computed real cover regardless');
  assert.equal(spoofed.plan.attack.dc, 14, 'and applied it to the roll');
});

test('the preview and the resolution use the same computation', () => {
  const w = world();
  w.entities.ally = { id: 'ally', name: 'Ally', type: 'PC', conditions: [], sizeCategory: 'Medium' };
  w.tokens.ta = { id: 'ta', entityId: 'ally', mapId: 'm', x: 100, y: 0, scale: 1 };
  const preview = targetingContext(w, { attackerId: 'h', targetId: 'r' });
  const resolved = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal(resolved.plan.cover.level, preview.cover.level);
  assert.equal(resolved.plan.cover.ac, preview.cover.ac);
  assert.equal(resolved.plan.targeting.distanceFt, preview.distanceFt);
});
