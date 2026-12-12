'use strict';
// ONE action-consumption service behind every live action. These tests drive the
// real reducers and the shapes the UI and the multiplayer host use - not just
// the ECONOMY_* reducers in isolation.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, prepareAction, baseEconomy, ACTION_KINDS } = A;

const fighter = (over = {}) => ({
  id: 'f', name: 'Bru', type: 'PC', conditions: [], stats: { str: 16, dex: 12, cha: 10 },
  skillProfs: { Athletics: 'proficient' }, proficiencyBonus: 2, handsTotal: 2, weapons: [],
  speeds: { walk: 30 }, sizeCategory: 'Medium', economy: baseEconomy(), spellbook: [], ...over,
});
const foe = (over = {}) => ({
  id: 'd', name: 'Rat', type: 'Monster', conditions: [], stats: { str: 8, dex: 14 },
  skillProfs: { Acrobatics: 'proficient' }, proficiencyBonus: 2, sizeCategory: 'Medium',
  economy: baseEconomy(), ...over,
});
const world = (over = {}) => ({
  entities: { f: fighter(), d: foe() },
  tokens: { tf: { id: 'tf', entityId: 'f', mapId: 'm', x: 0, y: 0 }, td: { id: 'td', entityId: 'd', mapId: 'm', x: 50, y: 0 } },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, castTransactions: {},
  initiative: { active: true, entries: [{ entityId: 'f' }, { entityId: 'd' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, movement: {}, table: {}, ...over,
});
const take = (s, req) => reducer(s, { type: 'ACTION_TAKE', request: { isDM: true, ...req } });
const econ = (s, id = 'f') => s.entities[id].economy;

test('every listed action kind is known to the one service', () => {
  for (const k of ['attack', 'extraAttack', 'grapple', 'shove', 'grappleEscape', 'castAction',
    'castBonus', 'castReaction', 'opportunityAttack', 'dash', 'disengage', 'dodge', 'help',
    'hide', 'ready', 'search', 'useObject', 'featureAction']) {
    assert.ok(ACTION_KINDS[k], `${k} must be routed through the service`);
  }
});

test('an action is REJECTED before resolution when the economy is unavailable', () => {
  let s = take(world(), { entityId: 'f', kind: 'dodge' });
  assert.equal(econ(s).action, true);
  // a second action is refused, and nothing is spent by the refusal
  const before = JSON.stringify(econ(s));
  s = take(s, { entityId: 'f', kind: 'dash' });
  assert.equal(s.lastActionResult.ok, false);
  assert.equal(s.lastActionResult.reason, 'no-action');
  assert.equal(JSON.stringify(econ(s)), before, 'a failed validation spends nothing');
});

test('validation failure spends nothing at all', () => {
  const surprised = world({ entities: { f: fighter({ surprised: true }), d: foe() } });
  const s = take(surprised, { entityId: 'f', kind: 'attack' });
  assert.equal(s.lastActionResult.ok, false);
  assert.equal(s.lastActionResult.reason, 'surprised');
  assert.equal(econ(s).action, false);
  assert.equal(econ(s).attacksMade, 0);
});

test('attacks within one Attack action are tracked, including Extra Attack', () => {
  const w = world({ entities: { f: fighter({ extraAttacks: 1 }), d: foe() } });
  let s = take(w, { entityId: 'f', kind: 'attack' });
  assert.equal(econ(s).actionTaken, 'Attack');
  assert.equal(econ(s).attacksMade, 1);
  s = take(s, { entityId: 'f', kind: 'extraAttack' });
  assert.equal(econ(s).attacksMade, 2);
  // a third is refused
  s = take(s, { entityId: 'f', kind: 'extraAttack' });
  assert.equal(s.lastActionResult.reason, 'no-attacks-left');
  assert.equal(econ(s).attacksMade, 2);
});

test('an extra attack cannot be made without first taking the Attack action', () => {
  const s = take(world(), { entityId: 'f', kind: 'extraAttack' });
  assert.equal(s.lastActionResult.ok, false);
  assert.equal(s.lastActionResult.reason, 'no-attack-action');
});

test('GRAPPLE replaces one attack of the Attack action', () => {
  const w = world({ entities: { f: fighter({ extraAttacks: 1 }), d: foe() } });
  // attack once, then grapple with the second attack
  let s = take(w, { entityId: 'f', kind: 'attack' });
  assert.equal(econ(s).attacksMade, 1);
  s = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'f', targetId: 'd', defenderSkill: 'Acrobatics', aD20: 18, bD20: 3 });
  assert.ok(s.entities.d.conditions.includes('Grappled'), 'the grapple resolved');
  assert.equal(econ(s).attacksMade, 2, 'and it consumed the second attack');
  assert.equal(econ(s).action, true, 'no extra action was spent');
});

test('SHOVE also replaces one attack, and is refused with no attacks left', () => {
  let s = take(world(), { entityId: 'f', kind: 'attack' }); // 1 attack, all used
  assert.equal(econ(s).attacksMade, 1);
  const before = s.entities.d.conditions.length;
  s = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'shove', attackerId: 'f', targetId: 'd', defenderSkill: 'Acrobatics', mode: 'prone', aD20: 18, bD20: 3 });
  assert.equal(s.entities.d.conditions.length, before, 'no attacks left -> the shove did not happen');
  assert.match(s.chat[s.chat.length - 1].text, /attack/i);
});

test('a grapple ESCAPE consumes the escaper\'s action', () => {
  let s = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'f', targetId: 'd', defenderSkill: 'Acrobatics', aD20: 18, bD20: 3 });
  assert.ok(s.entities.d.conditions.includes('Grappled'));
  s = reducer(s, { type: 'GRAPPLE_ESCAPE', escaperId: 'd', skill: 'Acrobatics', escaperD20: 19, grapplerD20: 2 });
  assert.ok(!s.entities.d.conditions.includes('Grappled'), 'escaped');
  assert.equal(econ(s, 'd').action, true, 'the escape cost an action');
  // with the action already gone, another escape attempt is refused
  let s2 = reducer(world(), { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'f', targetId: 'd', defenderSkill: 'Acrobatics', aD20: 18, bD20: 3 });
  s2 = { ...s2, entities: { ...s2.entities, d: { ...s2.entities.d, economy: { ...baseEconomy(), action: true } } } };
  s2 = reducer(s2, { type: 'GRAPPLE_ESCAPE', escaperId: 'd', skill: 'Acrobatics', escaperD20: 20, grapplerD20: 1 });
  assert.ok(s2.entities.d.conditions.includes('Grappled'), 'no action -> no escape');
});

test('an opportunity attack spends the reaction and only one per round', () => {
  let s = reducer(world(), { type: 'OPPORTUNITY_ATTACK', reactorId: 'f', moverId: 'd' });
  assert.equal(econ(s).reaction, true);
  // a second is refused by the service
  const chk = prepareAction(s, { entityId: 'f', kind: 'opportunityAttack', isDM: true });
  assert.equal(chk.ok, false);
  assert.equal(chk.reason, 'no-reaction');
});

test('reactions reset at the start of the creature\'s turn', () => {
  let s = reducer(world(), { type: 'OPPORTUNITY_ATTACK', reactorId: 'f', moverId: 'd' });
  assert.equal(econ(s).reaction, true);
  s = reducer(s, { type: 'INIT_ADVANCE' }); // d's turn
  s = reducer(s, { type: 'INIT_ADVANCE' }); // back to f
  assert.equal(econ(s).reaction, false, 'refreshed at the start of its turn');
  assert.equal(econ(s).action, false);
  assert.equal(econ(s).attacksMade, 0);
});

test('DUPLICATE dispatches never spend or resolve twice', () => {
  const key = 'turn1:f:dodge';
  let s = take(world(), { entityId: 'f', kind: 'dodge', dedupeKey: key });
  assert.equal(econ(s).action, true);
  const snapshot = JSON.stringify(econ(s));
  // the same logical action arrives again (double-click / duplicated packet)
  s = take(s, { entityId: 'f', kind: 'dodge', dedupeKey: key });
  assert.equal(s.lastActionResult.duplicate, true);
  assert.equal(JSON.stringify(econ(s)), snapshot, 'nothing changed on the repeat');
  // a duplicate attack does not consume a second attack either
  const w = world({ entities: { f: fighter({ extraAttacks: 1 }), d: foe() } });
  let t = take(w, { entityId: 'f', kind: 'attack', dedupeKey: 'atk1' });
  t = take(t, { entityId: 'f', kind: 'attack', dedupeKey: 'atk1' });
  assert.equal(econ(t).attacksMade, 1, 'the repeated attack was suppressed');
});

test('Dodge, Disengage and Hide apply their real effects, not just a label', () => {
  let s = take(world(), { entityId: 'f', kind: 'dodge' });
  assert.ok(s.entities.f.conditions.includes('Dodging'));
  let t = take(world(), { entityId: 'f', kind: 'disengage' });
  assert.equal(econ(t).disengaged, true);
  // and Disengage genuinely suppresses an opportunity attack
  const oa = reducer(t, { type: 'OPPORTUNITY_ATTACK', reactorId: 'd', moverId: 'f' });
  assert.equal(oa.entities.d.economy.reaction, false, 'no opportunity attack after Disengage');
  // v26.144: Hide rolls Stealth through STANDARD_ACTION (11oj); with the
  // foe unable to see, it hides. (This took Hidden with no roll.)
  const w = world();
  const blind = { ...w, entities: { ...w.entities, d: { ...w.entities.d, conditions: ['Blinded'] } } };
  let h = take(blind, { entityId: 'f', kind: 'hide' });
  assert.ok(h.entities.f.conditions.includes('Hidden'));
  assert.match(h.chat.at(-1).text, /Stealth \d+/);
});

test('READY stores a real trigger and intended response', () => {
  const s = reducer(world(), { type: 'ECONOMY_READY', entityId: 'f', isDM: true, trigger: 'when the door opens', readiedAction: 'attack the first creature through' });
  assert.equal(econ(s).action, true);
  assert.equal(econ(s).actionTaken, 'Ready');
  assert.equal(s.entities.f.readied.trigger, 'when the door opens');
  assert.equal(s.entities.f.readied.action, 'attack the first creature through');
  // the trigger fires it, spending the reaction
  const fired = reducer(s, { type: 'ECONOMY_TRIGGER_READY', entityId: 'f' });
  assert.equal(fired.entities.f.economy.reaction, true);
  assert.equal(fired.entities.f.readied, null);
});

test('readying a SPELL spends its slot and starts concentration at Ready time', () => {
  const hex = { id: 'hx', name: 'Hex', level: 1, prepared: true, concentration: true,
    components: { verbal: false, somatic: false, material: false },
    dmg: { on: false, parts: [] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
  const caster = fighter({ id: 'f', class: 'Wizard', level: 5, stats: { int: 16 }, spellbook: [hex], spellSlotsUsed: {} });
  const w = world({ entities: { f: caster, d: foe() } });
  const s = reducer(w, { type: 'ECONOMY_READY', entityId: 'f', isDM: true, spellId: 'hx', trigger: 'when it steps into the light' });
  assert.equal(econ(s).action, true, 'Ready spent the action');
  assert.equal(s.entities.f.spellSlotsUsed[1], 1, '2014: the slot is spent when the spell is readied');
  assert.equal(s.entities.f.concentratingOn, 'Hex', 'and concentration begins immediately');
  assert.equal(s.entities.f.readied.trigger, 'when it steps into the light');
  assert.equal(s.entities.f.readied.castLevel, 1);
});

test('SURPRISE is enforced for every action kind', () => {
  const w = world({ entities: { f: fighter({ surprised: true }), d: foe() } });
  for (const kind of ['attack', 'dodge', 'dash', 'grapple', 'useObject', 'ready']) {
    const chk = prepareAction(w, { entityId: 'f', kind, isDM: true });
    assert.equal(chk.ok, false, `${kind} must be blocked while surprised`);
    assert.equal(chk.reason, 'surprised');
  }
  // reactions are blocked too
  const react = prepareAction(w, { entityId: 'f', kind: 'opportunityAttack', isDM: true });
  assert.equal(react.reason, 'surprised');
});

test('a player client cannot bypass the economy - the host validates ownership', () => {
  const w = world();
  w.claims = { peer1: { pc: 'f', playerId: 'p1' } };
  // the owning peer may act
  assert.equal(prepareAction(w, { entityId: 'f', kind: 'dodge', isDM: false, actorPeerId: 'peer1' }).ok, true);
  // a stranger may not, even with a valid-looking request
  const bad = prepareAction(w, { entityId: 'f', kind: 'dodge', isDM: false, actorPeerId: 'stranger' });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'not-authorized');
  // and a player cannot act for a creature that has already acted
  let s = take(w, { entityId: 'f', kind: 'dodge' });
  const second = prepareAction(s, { entityId: 'f', kind: 'dash', isDM: false, actorPeerId: 'peer1' });
  assert.equal(second.ok, false);
  assert.equal(second.reason, 'no-action');
});

test('a feature-granted extra action permits a second action', () => {
  const w = world({ entities: { f: fighter({ extraActions: 1 }), d: foe() } });
  let s = take(w, { entityId: 'f', kind: 'dodge' });
  assert.equal(econ(s).action, true);
  s = take(s, { entityId: 'f', kind: 'dash', extra: true });
  assert.equal(s.lastActionResult.ok, true, 'the feature granted a second action');
  assert.equal(econ(s).actionTaken, 'Dash');
});

test('bonus-action and reaction slots are tracked independently of the action', () => {
  let s = take(world(), { entityId: 'f', kind: 'castBonus' });
  assert.equal(econ(s).bonus, true);
  assert.equal(econ(s).action, false, 'the action is untouched');
  s = take(s, { entityId: 'f', kind: 'castBonus' });
  assert.equal(s.lastActionResult.reason, 'no-bonus');
  s = take(s, { entityId: 'f', kind: 'castAction' });
  assert.equal(econ(s).action, true, 'the action is still available');
});
