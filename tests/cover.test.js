'use strict';
// 2014 cover & line of effect. Half cover +2 AC / Dex saves; three-quarters +5;
// total cover can't be targeted. Cover from walls/terrain and from intervening
// creatures (creatures give at most half). Line of sight is distinct from line
// of effect. Area effects measure cover from an origin point. GM override wins.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { coverBetween, hasLineOfEffect, hasLineOfSight, applyCoverToAc, applyCoverToDexSave,
  coverLabel, coverInfo, areaOriginValid, coverFromAreaOrigin, resolveWeaponAttack } = A;

// a vertical wall at x, spanning y1..y2, as a thin polygon
const wall = (x, y1, y2) => ({ poly: [[x - 1, y1], [x + 1, y1], [x + 1, y2], [x - 1, y2]] });
const origin = { x: 0, y: 0 };
const target = { x: 200, y: 0 };

test('no obstacle means no cover', () => {
  const c = coverBetween(origin, target, { targetRadius: 18 });
  assert.equal(c.level, 'none');
  assert.equal(c.ac, 0);
  assert.equal(c.targetable, true);
});

test('a wall over part of the target gives half cover (+2)', () => {
  const c = coverBetween(origin, target, { targetRadius: 18, walls: [wall(100, -100, 5)] });
  assert.equal(c.level, 'half');
  assert.equal(c.ac, 2);
  assert.equal(c.dexSave, 2);
});

test('a corner blocking most of the target gives three-quarters cover (+5)', () => {
  // off-axis origin so a single wall blocks 3 of the 4 corners + centre
  const c = coverBetween({ x: 0, y: 50 }, target, { targetRadius: 18, walls: [wall(100, 15, 40)] });
  assert.equal(c.level, 'three-quarters');
  assert.equal(c.ac, 5);
});

test('a wall fully between origin and target gives total cover (not targetable)', () => {
  const c = coverBetween(origin, target, { targetRadius: 18, walls: [wall(100, -100, 100)] });
  assert.equal(c.level, 'total');
  assert.equal(c.targetable, false);
});

test('an intervening creature gives half cover, never more', () => {
  const c = coverBetween(origin, target, { targetRadius: 18, creatures: [{ x: 100, y: 0, r: 18 }] });
  assert.equal(c.level, 'half');
  // even a big intervening creature caps at half
  const big = coverBetween(origin, target, { targetRadius: 18, creatures: [{ x: 100, y: 0, r: 40 }] });
  assert.equal(big.level, 'half');
});

test('line of sight is distinct from line of effect', () => {
  const solid = [wall(100, -100, 100)];
  assert.equal(hasLineOfEffect(origin, target, solid), false);
  assert.equal(hasLineOfSight(origin, target, solid), false);
  // a curtain blocks sight but not effect: pass it only as an opaque wall
  assert.equal(hasLineOfEffect(origin, target, []), true, 'no solid wall -> effect reaches');
  assert.equal(hasLineOfSight(origin, target, solid), false, 'opaque wall blocks sight');
});

test('cover applies to AC and to Dexterity saving throws', () => {
  assert.equal(applyCoverToAc(15, coverInfo('half')).ac, 17);
  assert.equal(applyCoverToAc(15, coverInfo('three-quarters')).ac, 20);
  assert.equal(applyCoverToAc(15, coverInfo('total')).targetable, false);
  assert.equal(applyCoverToDexSave(10, coverInfo('half')), 12);
  assert.equal(applyCoverToDexSave(10, coverInfo('three-quarters')), 15);
  assert.equal(applyCoverToDexSave(10, coverInfo('none')), 10);
});

test('cover integrates into the weapon attack roll', () => {
  const actor = { id: 'a', stats: { str: 16 }, proficiencyBonus: 3, weaponProfs: { martial: true } };
  const sword = { name: 'Sword', category: 'martial', kind: 'melee', damage: { count: 1, sides: 8 } };
  const half = resolveWeaponAttack(actor, sword, { targetAc: 15, cover: coverInfo('half'), d20a: 12 });
  assert.equal(half.attack.dc, 17, 'AC raised by +2');
  assert.equal(half.allowed, true);
  const total = resolveWeaponAttack(actor, sword, { targetAc: 15, cover: coverInfo('total'), d20a: 20 });
  assert.equal(total.allowed, false, 'total cover cannot be targeted');
  assert.ok(total.reasons.some(r => /total cover/.test(r)));
});

test('area effects measure cover from the origin, and the origin needs line of effect', () => {
  const solid = [wall(100, -100, 100)];
  // a target behind a wall from the area origin has total cover
  assert.equal(coverFromAreaOrigin(origin, target, { targetRadius: 18, walls: solid }).level, 'total');
  // the origin cannot be inside a wall
  assert.equal(areaOriginValid({ x: 100, y: 0 }, solid), false);
  assert.equal(areaOriginValid({ x: 0, y: 0 }, solid), true);
});

test('the GM can override the calculated cover', () => {
  // walls would give total, but the GM forces half
  const c = coverBetween(origin, target, { targetRadius: 18, walls: [wall(100, -100, 100)], override: 'half' });
  assert.equal(c.level, 'half');
  assert.equal(c.reason, 'GM override');
  assert.equal(coverLabel(c), 'Half cover (+2 AC / Dex)');
});
