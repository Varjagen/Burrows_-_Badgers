'use strict';
// Live combat runs on the data-driven services: weapon attacks derive their
// bonus, ability, range and ammunition from data (never a stored toHit), and
// grapple / shove / opportunity attacks obey the same authoritative rules.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, prepareWeaponAttack, pendingOpportunityFor, baseEconomy, ammoCountOf, moveRequestWalk } = A;

const sword = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', damage: { count: 1, sides: 8, type: 'Slashing' }, properties: { versatile: '1d10' } };
const club = { id: 'w2', name: 'Club', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4, type: 'Bludgeoning' }, properties: { light: true } };
const dagger = { id: 'w3', name: 'Dagger', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4, type: 'Piercing' }, properties: { finesse: true, light: true, thrown: true }, thrownRange: { normal: 20, long: 60 } };
const bow = { id: 'w4', name: 'Longbow', category: 'martial', kind: 'ranged', damage: { count: 1, sides: 8, type: 'Piercing' }, range: { normal: 150, long: 600 }, properties: { ammunition: 'arrow' } };
const xbow = { id: 'w5', name: 'Light Crossbow', category: 'simple', kind: 'ranged', damage: { count: 1, sides: 8 }, range: { normal: 80, long: 320 }, properties: { ammunition: 'bolt', loading: true } };
const pike = { id: 'w6', name: 'Pike', category: 'martial', kind: 'melee', damage: { count: 1, sides: 10 }, properties: { reach: 10 } };

const hero = (over = {}) => ({
  id: 'h', name: 'Bru', type: 'PC', conditions: [], stats: { str: 16, dex: 12 },
  proficiencyBonus: 3, weaponProfs: { simple: true, martial: false }, handsTotal: 2,
  weapons: [sword, club, dagger, bow, xbow, pike], items: [{ id: 'a1', name: 'Arrows', qty: 5 }],
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 },
  skillProfs: { Athletics: 'proficient' }, ac: 15, ...over,
});
const rat = (over = {}) => ({
  id: 'r', name: 'Rat', type: 'Monster', conditions: [], stats: { str: 8, dex: 14 },
  proficiencyBonus: 2, skillProfs: { Acrobatics: 'proficient' }, ac: 12,
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 }, ...over,
});
const world = (over = {}) => ({
  entities: { h: hero(), r: rat() },
  tokens: { th: { id: 'th', entityId: 'h', mapId: 'm', x: 0, y: 0 }, tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 50, y: 0 } },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, castTransactions: {},
  initiative: { active: true, entries: [{ entityId: 'h' }, { entityId: 'r' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, movement: {}, table: {}, ...over,
});
const attack = (s, req) => reducer(s, { type: 'WEAPON_ATTACK', request: { isDM: true, ...req } });

test('the attack bonus is derived from data, and proficiency applies only when proficient', () => {
  const w = world();
  // Club is simple -> proficient: STR +3, prof +3 = +6
  const withClub = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w2', isDM: true, d20a: 10 });
  assert.equal(withClub.plan.bonus, 6);
  assert.equal(withClub.plan.proficient, true);
  // Longsword is martial -> NOT proficient: STR +3 only
  const withSword = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal(withSword.plan.bonus, 3);
  assert.equal(withSword.plan.proficient, false);
});

test('ability selection follows the weapon: STR melee, DEX ranged, finesse best', () => {
  const w = world();
  assert.equal(prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true }).plan.ability, 'str');
  assert.equal(prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true }).plan.ability, 'dex');
  assert.equal(prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w3', isDM: true }).plan.ability, 'str', 'finesse takes the better (STR 16 > DEX 12)');
  const nimble = world({ entities: { h: hero({ stats: { str: 10, dex: 18 } }), r: rat() } });
  assert.equal(prepareWeaponAttack(nimble, { attackerId: 'h', targetId: 'r', weaponId: 'w3', isDM: true }).plan.ability, 'dex');
});

test('melee reach is enforced from live token positions', () => {
  const far = world();
  // v11.3: 10 ft centres between two Medium creatures is 5 ft edge to edge, so
  // a 5 ft sword now reaches. 14 ft centres leaves 9 ft of air: too far for the
  // sword, within the pike's 10 ft.
  far.tokens.tr.x = 140;
  const withSword = prepareWeaponAttack(far, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true });
  assert.equal(withSword.ok, false);
  assert.equal(withSword.reason, 'out-of-range');
  // a reach weapon makes it
  assert.equal(prepareWeaponAttack(far, { attackerId: 'h', targetId: 'r', weaponId: 'w6', isDM: true }).ok, true);
});

test('long range gives disadvantage and beyond long range is rejected', () => {
  const w = world();
  w.tokens.tr.x = 1000; // stand well clear, so only the range rule applies
  const near = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true, distFt: 100 });
  assert.equal(near.plan.advMode, 'normal');
  const far = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true, distFt: 300 });
  assert.equal(far.plan.advMode, 'disadvantage');
  const tooFar = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true, distFt: 700 });
  assert.equal(tooFar.ok, false);
  assert.match(tooFar.explanation, /beyond long range/);
});

test('a hostile within 5 ft imposes ranged-in-melee disadvantage automatically', () => {
  const w = world(); // the rat token sits 5 ft away
  const shot = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true, distFt: 100 });
  assert.equal(shot.plan.advMode, 'disadvantage', 'detected from live token positions');
  // an incapacitated neighbour does not impose it
  const w2 = world({ entities: { h: hero(), r: rat({ conditions: ['Unconscious'] }) } });
  assert.equal(prepareWeaponAttack(w2, { attackerId: 'h', targetId: 'r', weaponId: 'w4', isDM: true, distFt: 100 }).plan.advMode, 'normal');
});

test('ammunition is validated and exactly one unit is spent on a committed attack', () => {
  let s = world();
  assert.equal(ammoCountOf(s.entities.h, 'arrow'), 5);
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w4', distFt: 100, d20a: 15 });
  assert.equal(s.lastAttackResult.ok, true);
  assert.equal(ammoCountOf(s.entities.h, 'arrow'), 4, 'exactly one arrow spent');
  // with no ammunition the attack is refused and nothing is spent
  const dry = world({ entities: { h: hero({ items: [] }), r: rat() } });
  const t = attack(dry, { attackerId: 'h', targetId: 'r', weaponId: 'w4', distFt: 100 });
  assert.equal(t.lastAttackResult.ok, false);
  assert.equal(t.entities.h.economy.action, false, 'a rejected attack spends no action');
});

test('loading limits the crossbow to one attack per action', () => {
  const w = world({ entities: { h: hero({ extraAttacks: 1, items: [{ id: 'b1', name: 'Bolts', qty: 10 }] }), r: rat() } });
  let s = attack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w5', distFt: 50, d20a: 15 });
  assert.equal(s.lastAttackResult.ok, true);
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w5', distFt: 50, d20a: 15, extraAttack: true });
  assert.equal(s.lastAttackResult.ok, false, 'loading blocks the second shot');
});

test('versatile two-handed use raises the damage die', () => {
  const w = world();
  const oneH = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true });
  const twoH = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, twoHanded: true });
  assert.equal(oneH.plan.damage.sides, 8);
  assert.equal(twoH.plan.damage.sides, 10);
});

test('two-weapon fighting costs a bonus action and adds no positive modifier', () => {
  let s = world();
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w2', d20a: 15 });          // main hand
  assert.equal(s.entities.h.economy.action, true);
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w3', offhand: true, mainWeaponId: 'w2', d20a: 15 });
  assert.equal(s.lastAttackResult.ok, true);
  assert.equal(s.entities.h.economy.bonus, true, 'the off-hand attack used the bonus action');
  assert.equal(s.lastAttackResult.plan.damage.modifier, 0, 'no positive ability modifier off-hand');
  // a non-light weapon cannot be used for two-weapon fighting
  const bad = attack(world(), { attackerId: 'h', targetId: 'r', weaponId: 'w1', offhand: true, mainWeaponId: 'w1' });
  assert.equal(bad.lastAttackResult.reason, 'twf-invalid');
});

test('Extra Attack preserves the individual attack count', () => {
  const w = world({ entities: { h: hero({ extraAttacks: 1 }), r: rat() } });
  let s = attack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w2', d20a: 15 });
  assert.equal(s.entities.h.economy.attacksMade, 1);
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w2', d20a: 15, extraAttack: true });
  assert.equal(s.entities.h.economy.attacksMade, 2);
  s = attack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w2', d20a: 15, extraAttack: true });
  assert.equal(s.lastAttackResult.ok, false, 'no third attack');
  assert.equal(s.entities.h.economy.attacksMade, 2);
});

test('the attack roll goes through the universal d20 resolver', () => {
  const s = attack(world(), { attackerId: 'h', targetId: 'r', weaponId: 'w2', d20a: 15 });
  const roll = s.lastAttackResult.plan.attack;
  assert.equal(roll.kind, 'attack');
  assert.equal(roll.d20a, 15);
  assert.equal(roll.total, 21, '15 + 6');
  assert.equal(roll.dc, 12, 'resolved against the target AC');
  assert.equal(roll.success, true);
});

test('a grapple ends automatically when the pair is separated beyond reach', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'h', targetId: 'r', defenderSkill: 'Acrobatics', aD20: 18, bD20: 3 });
  assert.ok(s.entities.r.conditions.includes('Grappled'));
  // the grappled creature is dragged well out of reach by forced movement
  s = reducer(s, { type: 'MOVE_TOKEN', request: { tokenId: 'tr', toX: 500, toY: 0, kind: 'forced' } });
  assert.ok(!s.entities.r.conditions.includes('Grappled'), 'separation ended the grapple');
  assert.equal(s.entities.h.grapplingId, null);
});

test('a grapple ends when the grappler becomes incapacitated', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'h', targetId: 'r', defenderSkill: 'Acrobatics', aD20: 18, bD20: 3 });
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'h', condition: 'Stunned' });
  assert.ok(!s.entities.r.conditions.includes('Grappled'));
});

test('shove movement uses the authoritative forced-movement transaction', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'shove', attackerId: 'h', targetId: 'r', defenderSkill: 'Acrobatics', mode: 'push', aD20: 18, bD20: 3 });
  assert.equal(s.tokens.tr.x, 100, 'pushed 5 ft directly away');
  assert.equal(s.lastMoveResult.mode, 'forced', 'it went through the movement transaction');
  assert.equal(s.lastMoveResult.opportunity.provokes, false, 'forced movement provokes nothing');
});

test('a shove cannot push a creature into a blocked space', () => {
  const w = world();
  w.entities.wall = { id: 'wall', name: 'Ogre', type: 'Monster', conditions: [], sizeCategory: 'Medium' };
  w.tokens.tw = { id: 'tw', entityId: 'wall', mapId: 'm', x: 100, y: 0 };
  const s = reducer(w, { type: 'CONTEST_RESOLVE', kind: 'shove', attackerId: 'h', targetId: 'r', defenderSkill: 'Acrobatics', mode: 'push', aD20: 18, bD20: 3 });
  assert.equal(s.tokens.tr.x, 50, 'the target did not move into the occupied square');
  assert.match(s.chat[s.chat.length - 1].text, /blocked/);
});

test('leaving hostile reach is detected, but forced movement / teleport / Disengage are not', () => {
  const w = world();
  const from = { x: 50, y: 0 }, to = { x: 250, y: 0 };
  w.tokens.tr.x = 50;
  // the rat walks out of the hero's reach
  const pend = pendingOpportunityFor(w, 'r', from, to);
  assert.ok(pend, 'a pending opportunity attack was detected');
  assert.equal(pend.reactorId, 'h');
  // after Disengage there is none
  const dis = { ...w, entities: { ...w.entities, r: { ...w.entities.r, economy: { ...baseEconomy(), disengaged: true } } } };
  assert.equal(pendingOpportunityFor(dis, 'r', from, to), null);
  // and none when the reactor has no reaction left
  const spent = { ...w, entities: { ...w.entities, h: { ...w.entities.h, economy: { ...baseEconomy(), reaction: true } } } };
  assert.equal(pendingOpportunityFor(spent, 'r', from, to), null);
});

test('the pending opportunity flow is deterministic: accept or decline, then the move completes', () => {
  const w = world();
  w.tokens.tr.x = 50;
  // v25.3: this built the pending record by hand and dispatched
  // `OPPORTUNITY_PENDING`, now deleted (CONTRACT 11in). The live path is to make
  // a move that PROVOKES - MOVE_TOKEN parks it and attaches the `moveRequest`
  // that OPPORTUNITY_RESOLVE needs to resume. Letting the move create the record
  // is the point: a hand-built one had no move to resume.
  const park = (st) => reducer(st, { type: 'MOVE_TOKEN',
    request: moveRequestWalk('tr', 250, 0, { isDM: true }) });
  // DECLINE: no reaction spent, the move still finishes
  let declined = park(w);
  assert.ok(declined.pendingOpportunity, 'the move is parked pending a decision');
  assert.ok(declined.pendingOpportunity.moveRequest,
    'the parked record carries no move to resume');
  assert.equal(declined.tokens.tr.x, 50, 'and has not happened yet');
  declined = reducer(declined, { type: 'OPPORTUNITY_RESOLVE', accept: false });
  assert.equal(declined.entities.h.economy.reaction, false, 'declining spends no reaction');
  assert.ok(declined.tokens.tr.x > 50, 'the movement completed');
  assert.equal(declined.pendingOpportunity, null);
  // ACCEPT: the reaction is consumed, and the move still finishes
  let accepted = park(w);
  accepted = reducer(accepted, { type: 'OPPORTUNITY_RESOLVE', accept: true });
  assert.equal(accepted.entities.h.economy.reaction, true, 'accepting consumed the reaction');
  assert.ok(accepted.tokens.tr.x > 50, 'the movement still completed');
});

test('a player cannot attack with a creature they do not control', () => {
  const w = world();
  w.claims = { peer1: { pc: 'h', playerId: 'p1' } };
  assert.equal(prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w2', isDM: false, actorPeerId: 'peer1' }).ok, true);
  const bad = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w2', isDM: false, actorPeerId: 'stranger' });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'not-authorized');
});

test('a surprised creature cannot attack', () => {
  const w = world({ entities: { h: hero({ surprised: true }), r: rat() } });
  const r = prepareWeaponAttack(w, { attackerId: 'h', targetId: 'r', weaponId: 'w2', isDM: true });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'surprised');
});

// ============================================================================
// THE LIVE CONTEST PATH (v18.1)
// ----------------------------------------------------------------------------
// GRAPPLE_ATTEMPT and SHOVE_ATTEMPT were dead - the Actions drawer reaches
// grapple and shove through CONTEST_RESOLVE - and they were the only paths
// these rules were tested on. Moving the scenarios onto the live action found
// three real bugs on it:
//
//   - a grapple set only `grappledBy`, so separation and incapacitation (which
//     read `grapplingId` / `grappledById`) never ended it
//   - escape cleared the escaper but left the grappler still linked
//   - a push built its own request with `isDM: true` and skipped the
//     forced-movement collision check, so it went through walls
//
// These pin the fixes on the path a player actually uses.
// ============================================================================
test('LIVE: a grapple links BOTH creatures', () => {
  const s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple',
    attackerId: 'h', targetId: 'r', defenderSkill: 'Athletics', aD20: 20, bD20: 1 });
  assert.equal(s.entities.h.grapplingId, 'r', 'the grappler does not know who it holds');
  assert.equal(s.entities.r.grappledById, 'h', 'the target does not know who holds it');
  assert.equal(s.entities.r.grappledBy, 'h');
});

test('LIVE: escaping releases the grappler as well', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple',
    attackerId: 'h', targetId: 'r', defenderSkill: 'Athletics', aD20: 20, bD20: 1 });
  s = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'escape',
    attackerId: 'r', targetId: 'h', attackerSkill: 'Athletics', aD20: 20, bD20: 1 });
  assert.equal(s.entities.r.conditions.includes('Grappled'), false, 'still grappled');
  assert.equal(s.entities.h.grapplingId, null,
    'the grappler is still holding a creature that got away');
});

// ============================================================================
// APPLY, NOT FLIP (v18.2)
// ----------------------------------------------------------------------------
// A shove against an already-Prone target stood it up while logging "is
// knocked Prone" - the log stated the opposite of what happened. The
// application sites pass `on: true` now. (CONTRACT 11fu)
// ============================================================================
test('LIVE: shoving an already-Prone target leaves it Prone', () => {
  let s = world();
  s = { ...s, entities: { ...s.entities,
    r: { ...s.entities.r, conditions: [...s.entities.r.conditions, 'Prone'] } } };
  const out = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'shove', mode: 'prone',
    attackerId: 'h', targetId: 'r', aD20: 20, bD20: 1 });
  assert.ok(out.entities.r.conditions.includes('Prone'), 'the shove stood the target up');
});

test('LIVE: and the chat line agrees with the state', () => {
  let s = world();
  s = { ...s, entities: { ...s.entities,
    r: { ...s.entities.r, conditions: [...s.entities.r.conditions, 'Prone'] } } };
  const out = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'shove', mode: 'prone',
    attackerId: 'h', targetId: 'r', aD20: 20, bD20: 1 });
  const said = (out.chat || []).some(m => /knocked Prone/.test(m.text || ''));
  assert.equal(said && out.entities.r.conditions.includes('Prone'), true,
    'the log and the creature disagree');
});

test('LIVE: grappling an already-Grappled target keeps it Grappled', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple',
    attackerId: 'h', targetId: 'r', aD20: 20, bD20: 1 });
  s = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'grapple',
    attackerId: 'h', targetId: 'r', aD20: 20, bD20: 1 });
  assert.ok(s.entities.r.conditions.includes('Grappled'),
    'a second grapple released the target');
});
