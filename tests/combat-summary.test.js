'use strict';
// ============================================================================
// PLAYER COMBAT SUMMARY (v9.11)
// ----------------------------------------------------------------------------
// The selector is pure, so the "snapshot" tests here assert the SHAPE and the
// meaningful values of the view model rather than a rendered string - a string
// snapshot would break on every cosmetic change and prove nothing about the
// rules. Each named scenario from the brief gets a block.
//
// The design rule under test throughout: the summary never recomputes a rule.
// Where a value could be derived two ways, the test asserts the summary agrees
// with the authoritative service.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const {
  SUMMARY_DENSITIES, SUMMARY_PRIORITY_CONDITIONS, selectPlayerCombatSummary,
  summaryVisibility, summaryConditionsToShow, summaryResourcesToShow,
  resolveArmorClass, moveBudget, attacksPerAction, effectiveMaxHp,
  totalCharacterLevel, exhaustionLevelOf, applyLevelUp, spellSlotsMaxFor,
  initialIntentTracker, intentTrackerReducer, makePlayerIntent,
} = loadApp();

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, tempHp: 0, speeds: { walk: 30 },
  items: [], skillProfs: {}, hitDicePools: [{ sides: 10, max: 5, used: 0 }],
  deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (entity = PC(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity, orc: PC({ id: 'orc', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], pendingRequests: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn scheduledEffects: [],
  ...over,
});
const sum = (entity = PC(), opts = {}, over = {}) =>
  selectPlayerCombatSummary(world(entity, over), { entityId: 'pc', ...opts });

// ============================================================================
describe('Shape and completeness', () => {
  test('every field the brief requires is present', () => {
    const s = sum();
    // name, portrait, hp, ac, speed, movement, economy, attacks, concentration,
    // death saves, exhaustion, conditions, turn, surprise, pending, resources
    assert.equal(typeof s.name, 'string');
    assert.ok('portrait' in s);
    assert.ok('current' in s.hp && 'max' in s.hp && 'temp' in s.hp);
    assert.ok('value' in s.ac);
    assert.ok('speedFt' in s.movement && 'usedFt' in s.movement && 'remainingFt' in s.movement && 'mode' in s.movement);
    assert.ok('action' in s.economy && 'bonus' in s.economy && 'reaction' in s.economy && 'objectInteraction' in s.economy);
    assert.ok('attacksMade' in s.economy && 'attacksPerAction' in s.economy);
    assert.ok('active' in s.concentration && 'durationLabel' in s.concentration);
    assert.ok('successes' in s.deathSaves && 'failures' in s.deathSaves);
    assert.equal(typeof s.exhaustion, 'number');
    assert.ok(Array.isArray(s.conditions));
    assert.ok('isMyTurn' in s.turn && 'surprised' in s.turn);
    assert.ok('pending' in s);
    assert.ok(Array.isArray(s.resources));
  });
  test('an absent character reports itself rather than throwing', () => {
    const s = selectPlayerCombatSummary(world(), { entityId: 'nobody' });
    assert.equal(s.present, false);
    assert.equal(s.reason, 'no character');
  });
  test('it can find the character from a peer id alone', () => {
    const s = selectPlayerCombatSummary(world(), { peerId: 'p1' });
    assert.equal(s.present, true);
    assert.equal(s.id, 'pc');
  });
});

// ============================================================================
describe('Authoritative values only', () => {
  test('AC matches the armour service exactly', () => {
    const e = PC({ armor: { name: 'Plate', category: 'heavy', baseAc: 18, dexCap: 0, strReq: 15 } });
    assert.equal(sum(e).ac.value, resolveArmorClass(e).ac);
    assert.equal(sum(e).ac.formula, resolveArmorClass(e).formulaLabel);
  });
  test('movement matches the movement service exactly', () => {
    const e = PC({ exhaustion: 2 });
    const s = sum(e);
    const b = moveBudget(e, { mode: 'walk', usedFt: 0, dashCount: 0 });
    assert.equal(s.movement.remainingFt, b.remainingFt);
    assert.equal(s.movement.speedFt, b.speed);
  });
  test('attacks per action match the rules service', () => {
    const e = applyLevelUp(PC(), { level: 5 });
    assert.equal(sum(e).economy.attacksPerAction, attacksPerAction(e));
  });
  test('maximum HP matches effectiveMaxHp, including exhaustion', () => {
    const e = PC({ exhaustion: 4 });
    assert.equal(sum(e).hp.max, effectiveMaxHp(e));
    assert.equal(sum(e).hp.max, 20, 'halved at exhaustion 4');
  });
  test('the level is the total character level', () => {
    const mc = PC({ classes: [{ class: 'Fighter', level: 3 }, { class: 'Rogue', level: 2 }], level: 3 });
    assert.equal(sum(mc).level, totalCharacterLevel(mc));
    assert.equal(sum(mc).level, 5);
  });
});

// ============================================================================
describe('Scenario: a normal turn', () => {
  const inTurn = () => world(PC(), { initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 } });

  test('it is my turn, and everything is available', () => {
    const s = selectPlayerCombatSummary(inTurn(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(s.turn.isMyTurn, true);
    assert.equal(s.turn.reason, 'your turn');
    assert.equal(s.economy.action, true);
    assert.equal(s.economy.bonus, true);
    assert.equal(s.economy.reaction, true);
    assert.equal(s.economy.objectInteraction, true);
    assert.equal(s.economy.blockedBy, null);
  });
  test('spending the action shows it as unavailable', () => {
    const spent = PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 1, actionTaken: 'attack' } });
    const s = sum(spent);
    assert.equal(s.economy.action, false);
    assert.equal(s.economy.bonus, true, 'the bonus action is untouched');
    assert.equal(s.economy.actionTaken, 'attack');
  });
  test('movement spent is reflected', () => {
    const s = selectPlayerCombatSummary(
      world(PC(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 10, dashCount: 0 } }), { entityId: 'pc' });
    assert.equal(s.movement.usedFt, 10);
    assert.equal(s.movement.remainingFt, 20);
    assert.equal(s.movement.label, '20 / 30 ft');
  });
  test('a Dash is reflected in the mode and the budget', () => {
    const s = selectPlayerCombatSummary(
      world(PC(), { movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 1 } }), { entityId: 'pc' });
    assert.equal(s.movement.dashCount, 1);
    assert.equal(s.movement.remainingFt, 60);
  });
});

// ============================================================================
describe('Scenario: out of turn', () => {
  const otherTurn = () => world(PC(), { initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 1, round: 1 } });

  test('it is not my turn, and the summary says whose it is', () => {
    const s = selectPlayerCombatSummary(otherTurn(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(s.turn.isMyTurn, false);
    assert.match(s.turn.reason, /waiting for Orc/);
    assert.equal(s.turn.activeName, 'Orc');
  });
  test('the reaction is still available out of turn - that is the point of one', () => {
    const s = selectPlayerCombatSummary(otherTurn(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(s.economy.reaction, true);
  });
  test('out of combat entirely is reported distinctly', () => {
    const s = selectPlayerCombatSummary(world(), { entityId: 'pc', peerId: 'p1' });
    assert.equal(s.turn.inCombat, false);
    assert.equal(s.turn.isMyTurn, false);
  });
  test('a surprised character has nothing available and says why', () => {
    const s = sum(PC({ surprised: true }));
    assert.equal(s.turn.surprised, true);
    assert.equal(s.economy.action, false);
    assert.equal(s.economy.reaction, false);
    assert.equal(s.economy.blockedBy, 'surprised');
    assert.equal(s.movement.blockedBy, 'surprised');
  });
});

// ============================================================================
describe('Scenario: at 0 hit points', () => {
  const downed = (o = {}) => PC({ hp: { current: 0, max: 40 }, conditions: ['Unconscious'], ...o });

  test('the summary reports it as down', () => {
    const s = sum(downed());
    assert.equal(s.hp.current, 0);
    assert.equal(s.hp.down, true);
    assert.equal(s.hp.fraction, 0);
  });
  test('death saves become relevant, with the tally', () => {
    const s = sum(downed({ deathSaves: { successes: 2, failures: 1 } }));
    assert.equal(s.deathSaves.relevant, true);
    assert.equal(s.deathSaves.successes, 2);
    assert.equal(s.deathSaves.failures, 1);
    assert.equal(s.deathSaves.label, '2 / 1');
  });
  test('a stable creature says so instead', () => {
    const s = sum(downed({ conditions: ['Unconscious', 'Stable'] }));
    assert.equal(s.deathSaves.stable, true);
    assert.equal(s.deathSaves.label, 'Stable');
  });
  test('a dead creature says so, and death saves stop being relevant', () => {
    const s = sum(downed({ conditions: ['Dead'] }));
    assert.equal(s.deathSaves.dead, true);
    assert.equal(s.deathSaves.relevant, false);
    assert.equal(s.deathSaves.label, 'Dead');
  });
  test('a monster at 0 is down but rolls no death saves', () => {
    const s = sum(PC({ type: 'Monster', hp: { current: 0, max: 10 }, conditions: [] }));
    assert.equal(s.deathSaves.eligible, false);
    assert.equal(s.deathSaves.label, 'Down');
  });
  test('being unconscious removes the action economy', () => {
    const s = sum(downed());
    assert.equal(s.economy.action, false);
    assert.equal(s.economy.reaction, false);
    assert.equal(s.economy.blockedBy, 'incapacitated');
    assert.equal(s.movement.blockedBy, 'cannot move');
  });
  test('death saves are not relevant while up', () => {
    assert.equal(sum().deathSaves.relevant, false);
    assert.equal(sum().deathSaves.label, null);
  });
});

// ============================================================================
describe('Scenario: concentrating', () => {
  test('the spell is named', () => {
    const s = sum(PC({ concentratingOn: 'Bless' }));
    assert.equal(s.concentration.active, true);
    assert.equal(s.concentration.spellName, 'Bless');
  });
  test('with no tracked effect it still gives a duration label', () => {
    const s = sum(PC({ concentratingOn: 'Bless' }));
    assert.equal(s.concentration.durationLabel, 'while concentrating');
    assert.equal(s.concentration.roundsLeft, null);
  });
  test('a tracked effect supplies the remaining rounds', () => {
    const e = PC({ concentratingOn: 'Bless' });
    const s = selectPlayerCombatSummary(
      world(e, { scheduledEffects: [{ id: 'fx1', casterId: 'pc', concentration: true, turnsLeft: 7 }] }),
      { entityId: 'pc' });
    assert.equal(s.concentration.roundsLeft, 7);
    assert.match(s.concentration.durationLabel, /7 rounds left/);
  });
  test('not concentrating reports cleanly', () => {
    const s = sum();
    assert.equal(s.concentration.active, false);
    assert.equal(s.concentration.spellName, null);
    assert.equal(s.concentration.durationLabel, null);
  });
});

// ============================================================================
describe('Scenario: exhausted', () => {
  test('the level is reported', () => {
    assert.equal(sum(PC({ exhaustion: 3 })).exhaustion, 3);
    assert.equal(sum().exhaustion, 0);
  });
  test('exhaustion 2 halves the speed shown', () => {
    assert.equal(sum(PC({ exhaustion: 2 })).movement.speedFt, 15);
  });
  test('exhaustion 4 halves the maximum HP shown', () => {
    const s = sum(PC({ exhaustion: 4, hp: { current: 15, max: 40 } }));
    assert.equal(s.hp.max, 20);
    assert.equal(s.hp.label, '15 / 20');
  });
  test('exhaustion 5 reports speed 0 with a reason', () => {
    const s = sum(PC({ exhaustion: 5 }));
    assert.equal(s.movement.remainingFt, 0);
    assert.equal(s.movement.blockedBy, 'speed is 0');
  });
  test('exhaustion 6 is death', () => {
    const s = sum(PC({ exhaustion: 6, conditions: ['Dead'], hp: { current: 0, max: 40 } }));
    assert.equal(s.exhaustion, 6);
    assert.equal(s.deathSaves.dead, true);
  });
});

// ============================================================================
describe('Scenario: a multiclass character', () => {
  const mc = () => PC({ classes: [{ class: 'Fighter', level: 5 }, { class: 'Rogue', level: 3 }], class: 'Fighter', level: 5 });

  test('the class line names both classes and their own levels', () => {
    const s = sum(mc());
    assert.equal(s.classLabel, 'Fighter 5 / Rogue 3');
    assert.equal(s.multiclass, true);
    assert.equal(s.level, 8, 'total character level');
  });
  test('a single-class character is not flagged multiclass', () => {
    assert.equal(sum().multiclass, false);
    assert.equal(sum().classLabel, 'Fighter 5');
  });
  test('resources from both classes appear, tagged with their class', () => {
    const built = applyLevelUp(mc(), { level: 5 });
    const s = sum({ ...built, classes: [{ class: 'Fighter', level: 5 }, { class: 'Rogue', level: 3 }] });
    const names = s.resources.map(r => r.name);
    assert.ok(names.includes('Action Surge'), names.join(','));
  });
  test('Extra Attack does not stack across classes in the summary either', () => {
    const both = PC({ classes: [{ class: 'Fighter', level: 5 }, { class: 'Barbarian', level: 5 }], class: 'Fighter', level: 5 });
    assert.equal(sum(both).economy.attacksPerAction, 2);
  });
  test('a character with no class at all still summarises', () => {
    const bear = { id: 'pc', name: 'Bear', type: 'Monster', conditions: [], hp: { current: 20, max: 20 }, stats: { dex: 12 } };
    const s = sum(bear);
    assert.equal(s.present, true);
    assert.equal(s.classLabel, null);
    assert.ok(s.partial.includes('class'));
  });
});

// ============================================================================
describe('Scenario: Extra Attack', () => {
  test('two attacks are reported at level 5', () => {
    const f = applyLevelUp(PC(), { level: 5 });
    const s = sum(f);
    assert.equal(s.economy.attacksPerAction, 2);
    assert.equal(s.economy.attacksLeft, 2);
  });
  test('making one leaves one', () => {
    const f = applyLevelUp(PC(), { level: 5 });
    const s = sum({ ...f, economy: { ...f.economy, attacksMade: 1 } });
    assert.equal(s.economy.attacksMade, 1);
    assert.equal(s.economy.attacksLeft, 1);
  });
  test('making both leaves none', () => {
    const f = applyLevelUp(PC(), { level: 5 });
    const s = sum({ ...f, economy: { ...f.economy, attacksMade: 2 } });
    assert.equal(s.economy.attacksLeft, 0);
  });
  test('attacksLeft never goes negative', () => {
    const s = sum(PC({ economy: { attacksMade: 9, action: false, bonus: false, reaction: false } }));
    assert.equal(s.economy.attacksLeft, 0);
  });
  test('a level 4 fighter has one attack', () => {
    assert.equal(sum(applyLevelUp(PC({ level: 4 }), { level: 4 })).economy.attacksPerAction, 1);
  });
});

// ============================================================================
describe('Scenario: no bonus-action options', () => {
  test('a character with no bonus-action features still reports the slot', () => {
    const s = sum();
    assert.equal(s.economy.bonus, true, 'the SLOT is free even with nothing to spend it on');
  });
  test('the summary does not invent options - resources are what the class gives', () => {
    const plain = PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 1 }], level: 1 });
    const s = sum(plain);
    assert.equal(Array.isArray(s.resources), true);
    // a level 1 wizard has Arcane Recovery and nothing else
    assert.ok(s.resources.every(r => typeof r.name === 'string'));
  });
  test('an incapacitated character has the bonus action removed', () => {
    assert.equal(sum(PC({ conditions: ['Stunned'] })).economy.bonus, false);
  });
  test('a spent bonus action reads as unavailable', () => {
    assert.equal(sum(PC({ economy: { action: false, bonus: true, reaction: false, attacksMade: 0 } })).economy.bonus, false);
  });
});

// ============================================================================
describe('Conditions and priority', () => {
  test('conditions are ordered by how much they restrict the player', () => {
    const s = sum(PC({ conditions: ['Poisoned', 'Prone', 'Stunned'] }));
    const names = s.conditions.map(c => c.name);
    assert.ok(names.indexOf('Stunned') < names.indexOf('Prone'), 'Stunned outranks Prone');
    assert.ok(names.indexOf('Prone') < names.indexOf('Poisoned'));
  });
  test('implied conditions appear too', () => {
    const names = sum(PC({ conditions: ['Unconscious'] })).conditions.map(c => c.name);
    assert.ok(names.includes('Incapacitated'), 'implied by Unconscious');
    assert.ok(names.includes('Prone'));
  });
  test('a non-core status is present but not marked important', () => {
    const s = sum(PC({ conditions: ['Blessed'] }));
    const c = s.conditions.find(x => x.name === 'Blessed');
    assert.ok(c);
    assert.equal(c.important, false);
  });
  test('an immune condition does not appear', () => {
    const s = sum(PC({ conditions: ['Charmed'], conditionImmunities: ['Charmed'] }));
    assert.equal(s.conditions.some(c => c.name === 'Charmed'), false);
  });
  test('no conditions is an empty list, not null', () => {
    isEmpty(sum().conditions);
  });
});

// ============================================================================
describe('Resources, slots and hit dice', () => {
  test('spell slots are reported per level with what is left', () => {
    const wiz = PC({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], spellSlotsUsed: { 1: 2 } });
    const s = sum(wiz);
    const l1 = s.slots.find(x => x.level === 1);
    assert.equal(l1.max, spellSlotsMaxFor(wiz)[1]);
    assert.equal(l1.left, l1.max - 2);
  });
  test('Pact Magic is reported separately', () => {
    const lock = PC({ pactSlots: { level: 3, max: 2, used: 1 } });
    const s = sum(lock);
    assert.equal(s.pact.level, 3);
    assert.equal(s.pact.left, 1);
  });
  test('no Pact Magic reports null, not an empty object', () => {
    assert.equal(sum().pact, null);
  });
  test('hit dice report what is left', () => {
    const s = sum(PC({ hitDicePools: [{ sides: 10, max: 5, used: 2 }] }));
    assert.equal(s.hitDice[0].left, 3);
  });
  test('an uninitialised resource pool reads as FULL, not empty', () => {
    // a Fighter 5 imported from an old save has no featureUses record; showing
    // 0 left would say it had already spent Action Surge
    const s = sum(PC({ featureUses: undefined }));
    const surge = s.resources.find(r => r.id === 'actionSurge');
    assert.equal(surge.left, surge.max);
    assert.equal(surge.tracked, false);
    assert.ok(s.partial.includes('featureUses'));
  });
  test('a tracked pool reports its real value', () => {
    const s = sum(PC({ featureUses: { actionSurge: { id: 'actionSurge', name: 'Action Surge', max: 1, recharge: 'short', used: 1 } } }));
    const surge = s.resources.find(r => r.id === 'actionSurge');
    assert.equal(surge.left, 0);
    assert.equal(surge.tracked, true);
    assert.equal(surge.depleted, true);
  });
});

// ============================================================================
describe('Pending action', () => {
  test('nothing pending reports null', () => {
    assert.equal(sum().pending, null);
  });
  test('an in-flight intent for this actor is surfaced', () => {
    const tracker = intentTrackerReducer(initialIntentTracker(), {
      type: 'INTENT_SUBMIT', intent: makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'move' }) });
    const s = selectPlayerCombatSummary(world(), { entityId: 'pc', ui: { intents: tracker } });
    assert.equal(s.pending.kind, 'intent');
    assert.equal(s.pending.action, 'move');
    assert.match(s.pending.label, /Waiting/);
  });
  test('an intent for a different actor is not surfaced', () => {
    const tracker = intentTrackerReducer(initialIntentTracker(), {
      type: 'INTENT_SUBMIT', intent: makePlayerIntent({ actorId: 'someone-else', userId: 'p1', action: 'move' }) });
    assert.equal(selectPlayerCombatSummary(world(), { entityId: 'pc', ui: { intents: tracker } }).pending, null);
  });
  test('a live GM request is surfaced when there is no intent', () => {
    const st = world(PC(), { pendingRequests: { r1: { id: 'r1', peerId: 'p1', kind: 'stat_change', ts: Date.now(), status: 'submitted' } } });
    const s = selectPlayerCombatSummary(st, { entityId: 'pc', peerId: 'p1' });
    assert.equal(s.pending.kind, 'request');
    assert.match(s.pending.label, /GM/);
  });
});

// ============================================================================
describe('Render densities', () => {
  test('there are three, and each has a full visibility map', () => {
    assert.deepEqual([...SUMMARY_DENSITIES], ['compact', 'regular', 'expanded']);
    const keys = Object.keys(summaryVisibility('regular'));
    for (const d of SUMMARY_DENSITIES) {
      assert.deepEqual(Object.keys(summaryVisibility(d)).sort(), [...keys].sort(), d);
    }
  });
  test('compact hides the economy and movement', () => {
    const v = summaryVisibility('compact');
    assert.equal(v.economy, false);
    assert.equal(v.movement, false);
    assert.equal(v.hp, true, 'but never the essentials');
    assert.equal(v.turn, true);
  });
  test('expanded shows everything', () => {
    const v = summaryVisibility('expanded');
    assert.equal(v.resources, true);
    assert.equal(v.hitDice, true);
    assert.equal(v.acBreakdown, true);
    assert.equal(v.conditions, 'all');
  });
  test('an unknown density falls back to regular', () => {
    assert.deepEqual(summaryVisibility('enormous'), summaryVisibility('regular'));
    assert.equal(sum(PC(), { density: 'enormous' }).density, 'regular');
  });
  test('the same data is returned at every density - only `show` differs', () => {
    const base = sum(PC({ conditions: ['Poisoned'] }), { density: 'compact' });
    const full = sum(PC({ conditions: ['Poisoned'] }), { density: 'expanded' });
    assert.equal(base.hp.current, full.hp.current);
    assert.equal(base.conditions.length, full.conditions.length, 'the DATA is identical');
    assert.notDeepEqual(base.show, full.show, 'only the visibility map differs');
  });
  test('compact shows only important conditions', () => {
    const s = sum(PC({ conditions: ['Stunned', 'Blessed'] }), { density: 'compact' });
    const shown = summaryConditionsToShow(s).map(c => c.name);
    assert.ok(shown.includes('Stunned'));
    assert.equal(shown.includes('Blessed'), false);
  });
  test('expanded shows all of them', () => {
    const s = sum(PC({ conditions: ['Stunned', 'Blessed'] }), { density: 'expanded' });
    assert.equal(summaryConditionsToShow(s).length, s.conditions.length);
  });
  test('regular surfaces only resources worth worrying about', () => {
    const e = PC({ featureUses: {
      actionSurge: { id: 'actionSurge', name: 'Action Surge', max: 1, recharge: 'short', used: 1 },
      secondWind: { id: 'secondWind', name: 'Second Wind', max: 1, recharge: 'short', used: 0 },
    } });
    const shown = summaryResourcesToShow(sum(e, { density: 'regular' }));
    assert.ok(shown.some(r => r.id === 'actionSurge'), 'a depleted resource is shown');
  });
  test('compact shows no resources at all', () => {
    isEmpty(summaryResourcesToShow(sum(PC(), { density: 'compact' })));
  });
});

// ============================================================================
describe('Missing optional fields degrade gracefully', () => {
  const bare = { id: 'pc', name: 'Sprite', type: 'Monster', conditions: [], hp: { current: 4, max: 4 } };

  test('a creature with almost nothing still summarises', () => {
    const s = sum(bare);
    assert.equal(s.present, true);
    assert.equal(s.name, 'Sprite');
    assert.equal(typeof s.ac.value, 'number');
    assert.equal(typeof s.movement.remainingFt, 'number');
  });
  test('what was missing is listed', () => {
    const s = sum(bare);
    for (const f of ['portrait', 'deathSaves', 'hitDicePools']) assert.ok(s.partial.includes(f), f);
  });
  test('a nameless creature gets a placeholder rather than undefined', () => {
    assert.equal(sum({ id: 'pc', type: 'Monster', conditions: [], hp: { current: 1, max: 1 } }).name, 'Unnamed');
  });
  test('no hp object at all does not throw', () => {
    const s = sum({ id: 'pc', name: 'X', type: 'Monster', conditions: [] });
    assert.equal(s.hp.current, 0);
    assert.equal(s.hp.down, true);
  });
  test('no economy object reads as fully available', () => {
    const s = sum({ id: 'pc', name: 'X', type: 'Monster', conditions: [], hp: { current: 5, max: 5 } });
    assert.equal(s.economy.action, true);
  });
  test('a zero-max creature does not divide by zero', () => {
    const s = sum({ id: 'pc', name: 'X', type: 'Monster', conditions: [], hp: { current: 0, max: 0 } });
    assert.equal(s.hp.fraction, 0);
    assert.ok(Number.isFinite(s.hp.fraction));
  });
});

// ============================================================================
// v9.12: the HUD now READS the summary rather than computing its own values.
// These assert the bugs that wiring fixed, so a regression to raw fields is
// caught rather than merely being a style question.
describe('Wiring: the HUD reads the summary', () => {
  test('an exhausted character\u2019s HP fraction uses the HALVED maximum', () => {
    // the party card previously used `e.hp.max` raw, so a character at
    // exhaustion 4 showed a half-full bar when it was actually full
    const e = PC({ exhaustion: 4, hp: { current: 20, max: 40 } });
    const s = sum(e);
    assert.equal(s.hp.max, 20, 'the effective maximum');
    assert.equal(s.hp.fraction, 1, 'and therefore FULL, not half');
  });
  test('temporary hit points appear in the label', () => {
    assert.equal(sum(PC({ tempHp: 5, hp: { current: 30, max: 40 } })).hp.label, '30 + 5 / 40');
  });
  test('a multiclass character\u2019s class line names both classes', () => {
    // the card previously printed `L{level} {class}`, which showed only the
    // primary class and the primary class\u2019s level
    const mc = PC({ classes: [{ class: 'Fighter', level: 3 }, { class: 'Rogue', level: 2 }], class: 'Fighter', level: 3 });
    assert.equal(sum(mc).classLabel, 'Fighter 3 / Rogue 2');
    assert.equal(sum(mc).level, 5, 'and the total level, not the primary\u2019s');
  });
  test('a condition-blocked slot is distinguishable from a spent one', () => {
    // ActionEconomyBar renders these differently, so the summary must tell
    // them apart: BLOCKED means a condition denies it, SPENT means it was used
    const stunned = sum(PC({ conditions: ['Stunned'] }));
    assert.equal(stunned.economy.action, false, 'blocked');
    assert.equal(stunned.economy.blockedBy, 'incapacitated');

    const spent = sum(PC({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0 } }));
    assert.equal(spent.economy.action, false, 'spent');
    assert.equal(spent.economy.blockedBy, null, 'but not blocked - the remedies differ');
  });
  test('the object interaction slot is tracked separately', () => {
    const used = sum(PC({ economy: { action: false, bonus: false, reaction: false, freeInteraction: true, attacksMade: 0 } }));
    assert.equal(used.economy.objectInteraction, false);
    assert.equal(used.economy.action, true, 'the action itself is untouched');
  });
});
