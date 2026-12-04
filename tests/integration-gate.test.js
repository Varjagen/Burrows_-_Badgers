'use strict';
// PRE-PROMPT-25 INTEGRATION GATE.
// One continuous scenario driven entirely through PUBLIC workflows - the same
// reducers and services the live UI and the multiplayer host use. Nothing here
// pokes internal state to make a step succeed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  reducer, baseEconomy, prepareSpellCast, previewSpellCast, prepareMove, prepareWeaponAttack,
  prepareAction, targetingContext, makeRollModifier, spellDamageLabel,
  moveRequestWalk, ammoCountOf, remainingHitDice, migrateState, longRestLimitEnabled,
} = A;

// ---------------------------------------------------------------------------
// Fixtures: a multiclass Warlock 5 / Wizard 2 player character, a foe, a wall.
// ---------------------------------------------------------------------------
const hexBlast = () => ({
  id: 'sp_area', name: 'Cinder Ring', level: 2, prepared: true, schemaVersion: 2, rulesVersion: '2014',
  school: 'Evocation', classes: ['Warlock', 'Wizard'], subclasses: [],
  castingTime: { type: 'action', amount: 1, unit: 'action', trigger: '' },
  range: 120, targetType: 'area', targets: 1, requiresSight: true, requiresLineOfEffect: true,
  components: { verbal: true, somatic: true, material: false, materialDesc: '', materialItem: null, goldCost: 0, consumed: false },
  ritual: false, concentration: true, duration: '1 minute',
  area: { shape: 'sphere', size: 20 },
  dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', dc: 14, half: true } },
  heal: { on: false }, effect: { on: false },
  scaling: { damagePerSlot: { count: 1, sides: 6 } },
});
const bow = { id: 'w_bow', name: 'Shortbow', category: 'simple', kind: 'ranged',
  damage: { count: 1, sides: 6, type: 'Piercing' }, range: { normal: 80, long: 320 },
  properties: { ammunition: 'arrow' } };

const warlock = (over = {}) => ({
  id: 'wl', name: 'Nix', type: 'PC', playerId: 'p1',
  classes: [{ class: 'Warlock', level: 5 }, { class: 'Wizard', level: 2 }],
  stats: { str: 10, dex: 14, con: 14, int: 14, cha: 16 }, proficiencyBonus: 3,
  saveProfs: { con: true },
  weaponProfs: { simple: true, martial: false }, handsTotal: 2, weapons: [bow],
  items: [{ id: 'arrows', name: 'Arrows', qty: 3 }, { id: 'focus', name: 'Arcane Focus', spellFocus: true, qty: 1 }],
  spellbook: [hexBlast()], spellSlotsUsed: {}, pactSlots: { used: 0 },
  hp: { current: 30, max: 40 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 }, ac: 14,
  hitDicePools: [{ sides: 8, max: 5, spent: 0 }, { sides: 6, max: 2, spent: 0 }],
  longRestHours: 8, lastLongRestAt: null, tempEffects: [], ...over,
});
const brute = (over = {}) => ({
  id: 'br', name: 'Brute', type: 'Monster', stats: { str: 14, dex: 10, wis: 10 },
  hp: { current: 60, max: 60 }, conditions: [], deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  economy: baseEconomy(), sizeCategory: 'Medium', speeds: { walk: 30 }, ac: 13, ...over,
});
const scenario = () => migrateState({
  entities: { wl: warlock(), br: brute() },
  tokens: {
    t_wl: { id: 't_wl', entityId: 'wl', mapId: 'm', x: 0, y: 0, scale: 1 },
    t_br: { id: 't_br', entityId: 'br', mapId: 'm', x: 400, y: 0, scale: 1 },
  },
  currentMapId: 'm',
  claims: { peer1: { pc: 'wl', playerId: 'p1' } },
  initiative: { active: true, entries: [{ entityId: 'wl' }, { entityId: 'br' }], turn: 0, round: 1 },
  movement: { entityId: 'wl', mode: 'walk', usedFt: 0, dashCount: 0 },
  // (individual tests set movement to whichever creature is acting)
  table: { averageDamage: true },   // deterministic damage for assertions
});
const log = (s) => (s.chat || []).map(m => m.text).join('\n');

// ---------------------------------------------------------------------------
test('GATE: rulesVersion exists, migrates, serializes and reaches the rules services', () => {
  const fresh = migrateState({});
  assert.ok(fresh.table.rulesVersion, 'a fresh table declares its ruleset');
  // a legacy save with no rulesVersion migrates
  const legacy = migrateState({ table: { theme: 'dark' } });
  assert.equal(legacy.table.rulesVersion, 'dnd5e-2014');
  // it survives a serialize/parse round trip
  const round = migrateState(JSON.parse(JSON.stringify(legacy)));
  assert.equal(round.table.rulesVersion, 'dnd5e-2014');
  // and it reaches the rules services
  assert.equal(longRestLimitEnabled(legacy), true, 'the 2014 rest limit follows from it');
  const s = scenario();
  const mismatch = prepareSpellCast({ ...s, entities: { ...s.entities, wl: { ...s.entities.wl, spellbook: [hexBlast()] } } },
    { casterId: 'wl', spellId: 'sp_area', isDM: true });
  assert.equal(mismatch.ok, true, '2014 spell on a 2014 table');
});

// ---------------------------------------------------------------------------
test('SCENARIO 1: the player casts an UPCAST concentration area spell through the real transaction', () => {
  const s = scenario();
  // the player (not the DM) requests the cast, upcast to 3rd
  const check = prepareSpellCast(s, { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 });
  assert.equal(check.ok, true, check.explanation);
  // components validated (V + S satisfied by a focus; the caster has one)
  assert.ok(check.audit.steps.some(x => /requirements/.test(x)));
  // Pact Magic is chosen for a Warlock, at the pact level
  assert.equal(check.plan.slotSource, 'pact');
  assert.equal(check.plan.castLevel, 3, 'a Warlock 5 has 3rd-level pact slots');
  assert.equal(check.plan.resourceId, 'pact:3');
  // scaled to the slot ACTUALLY spent
  assert.equal(spellDamageLabel(check.plan.scaledSpell.dmg), '3d6 Fire', '2d6 base + 1 slot level');
  // commit it
  const cast = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 } });
  assert.equal(cast.entities.wl.pactSlots.used, 1, 'a pact slot was spent');
  assert.equal(Object.keys(cast.entities.wl.spellSlotsUsed || {}).length, 0, 'standard slots untouched');
  assert.equal(cast.entities.wl.economy.action, true, 'the action was spent');
  assert.equal(cast.entities.wl.concentratingOn, 'Cinder Ring', 'concentration established');
});

test('SCENARIO 2: the area is placed with line-of-effect validation', () => {
  const s = scenario();
  // an origin inside a wall is refused
  const walled = { ...s, blockZones: { m: [{ id: 'w', kind: 'rect', x: 300, y: -200, w: 4, h: 400 }] } };
  const bad = targetingContext(walled, { originPoint: { x: 301, y: 0 }, isArea: true });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'bad-origin');
  // a clear origin is accepted
  const good = targetingContext(walled, { originPoint: { x: 150, y: 0 }, isArea: true });
  assert.equal(good.ok, true);
  assert.equal(good.originValid, true);
});

test('SCENARIO 3-4: a token walks in, the effect fires automatically, damage uses the scaled spell + HP pipeline', () => {
  let s = scenario();
  s = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 } });
  const scaled = s.lastCastResult.plan.scaledSpell;
  // schedule the placed area from the SCALED spell
  s = reducer(s, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'ring', casterId: 'wl', spellName: 'Cinder Ring', mapId: 'm', trigger: 'enterArea', oncePerTurn: true,
    origin: { x: 200, y: 0 }, points: [[150, -50], [250, -50], [250, 50], [150, 50]],
    damage: { count: scaled.dmg.parts[0].count, sides: scaled.dmg.parts[0].sides, flat: 0, type: 'Fire' },
    save: { ability: 'dex', dc: 14, half: true },
  } });
  const before = s.entities.br.hp.current;
  // it is now the brute's turn, so it has its own movement budget
  s = { ...s, movement: { entityId: 'br', mode: 'walk', usedFt: 0, dashCount: 0 } };
  // the brute WALKS in - no manual EFFECT_FIRE anywhere
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_br', 200, 0, { isDM: true }) });
  const lost = before - s.entities.br.hp.current;
  assert.ok(lost > 0, 'entering the area dealt damage automatically');
  assert.ok(lost === 10 || lost === 5, `3d6 average 10 (or 5 on a save), got ${lost}`);
  assert.ok(s.entities.br.lastHpTxn, 'damage went through the central HP pipeline');
  // crossing more of the same zone this turn does NOT retrigger
  const after = s.entities.br.hp.current;
  s = reducer(s, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_br', 230, 20, { isDM: true }) });
  assert.equal(s.entities.br.hp.current, after, 'once per turn');
});

test('SCENARIO 5-6: the caster takes damage, makes a PROFICIENT concentration save, and a failure removes the area', () => {
  let s = scenario();
  s = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 } });
  s = reducer(s, { type: 'EFFECT_SCHEDULE', effect: {
    id: 'ring', casterId: 'wl', spellName: 'Cinder Ring', mapId: 'm', trigger: 'enterArea', oncePerTurn: true,
    origin: { x: 200, y: 0 }, points: [[150, -50], [250, -50], [250, 50], [150, 50]],
    damage: { count: 3, sides: 6, flat: 0, type: 'Fire' }, save: { ability: 'dex', dc: 14, half: true },
  } });
  assert.equal(s.scheduledEffects.length, 1);
  // a natural 1 on the concentration save: CON save with proficiency still fails DC 10
  const failed = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'wl', delta: -8, concD20: 1 });
  assert.equal(failed.entities.wl.concentratingOn, null, 'concentration broke');
  assert.equal(failed.scheduledEffects.length, 0, 'the area and its scheduled effects were removed');
  assert.match(log(failed), /[Cc]oncentration/);
  // a natural 20 holds it (proficiency is applied by the resolver)
  const held = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'wl', delta: -8, concD20: 20 });
  assert.equal(held.entities.wl.concentratingOn, 'Cinder Ring', 'concentration held');
  assert.equal(held.scheduledEffects.length, 1, 'the area survives');
});

test('SCENARIO 7: a weapon attack resolves with proficiency, range, cover, ammunition and action economy', () => {
  let s = scenario();
  // move the brute into bow range but behind partial cover
  s = { ...s, blockZones: { m: [{ id: 'w', kind: 'rect', x: 300, y: -200, w: 4, h: 195 }] } };
  s = { ...s, tokens: { ...s.tokens, t_br: { ...s.tokens.t_br, x: 600, y: 0 } } }; // well within bow range
  const ctx = targetingContext(s, { attackerId: 'wl', targetId: 'br' });
  assert.notEqual(ctx.cover.level, 'none', 'the wall grants cover');
  const res = prepareWeaponAttack(s, { attackerId: 'wl', targetId: 'br', weaponId: 'w_bow', isDM: false, actorPeerId: 'peer1', d20a: 12 });
  assert.equal(res.ok, true, res.explanation);
  // proficiency: simple weapon -> DEX +2 + prof +3 = +5
  assert.equal(res.plan.proficient, true);
  assert.equal(res.plan.ability, 'dex');
  assert.equal(res.plan.bonus, 5);
  // cover raised the effective AC
  assert.equal(res.plan.attack.dc, 13 + ctx.cover.ac);
  // committing spends the action AND one arrow
  const before = ammoCountOf(s.entities.wl, 'arrow');
  const fired = reducer(s, { type: 'WEAPON_ATTACK', request: { attackerId: 'wl', targetId: 'br', weaponId: 'w_bow', isDM: false, actorPeerId: 'peer1', d20a: 12 } });
  assert.equal(ammoCountOf(fired.entities.wl, 'arrow'), before - 1, 'one arrow spent');
  assert.equal(fired.entities.wl.economy.action, true, 'the action was spent');
  // and a second attack is refused (no Extra Attack)
  const again = reducer(fired, { type: 'WEAPON_ATTACK', request: { attackerId: 'wl', targetId: 'br', weaponId: 'w_bow', isDM: false, actorPeerId: 'peer1', d20a: 12 } });
  assert.equal(again.lastAttackResult.ok, false);
});

test('SCENARIO 8: a short rest spends Hit Dice individually and restores Pact Magic, with NO automatic healing', () => {
  let s = scenario();
  s = reducer(s, { type: 'SPELL_CAST', request: { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 } });
  assert.equal(s.entities.wl.pactSlots.used, 1);
  s = { ...s, entities: { ...s.entities, wl: { ...s.entities.wl, hp: { current: 12, max: 40 } } } };
  // the short rest itself heals nobody
  s = reducer(s, { type: 'SHORT_REST', entityIds: ['wl'] });
  assert.equal(s.entities.wl.hp.current, 12, 'a short rest does not heal by itself');
  assert.equal(s.entities.wl.pactSlots.used, 0, 'Pact Magic restored');
  // the player then spends Hit Dice ONE AT A TIME, seeing each result
  const before = remainingHitDice(s.entities.wl);
  s = reducer(s, { type: 'SPEND_HIT_DIE', id: 'wl', sides: 8, roll: 6 });
  assert.equal(s.entities.wl.hp.current, 20, '6 + 2 CON');
  assert.match(log(s), /spends a d8: rolled 6 \+ 2 CON = 8 HP/);
  assert.equal(remainingHitDice(s.entities.wl), before - 1);
  // a second, different pool
  s = reducer(s, { type: 'SPEND_HIT_DIE', id: 'wl', sides: 6, roll: 4 });
  assert.equal(s.entities.wl.hp.current, 26);
});

// ---------------------------------------------------------------------------
test('GATE: host validation produces the SAME result as a local DM action', () => {
  const s = scenario();
  const dm = prepareSpellCast(s, { casterId: 'wl', spellId: 'sp_area', isDM: true, castAtLevel: 3 });
  const host = prepareSpellCast(s, { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'peer1', castAtLevel: 3 });
  assert.equal(dm.plan.castLevel, host.plan.castLevel);
  assert.equal(dm.plan.slotSource, host.plan.slotSource);
  assert.equal(dm.plan.resourceId, host.plan.resourceId);
  // movement agrees too
  const dmMove = prepareMove(s, moveRequestWalk('t_wl', 200, 0, { isDM: true }));
  const hostMove = prepareMove(s, moveRequestWalk('t_wl', 200, 0, { isDM: false, actorPeerId: 'peer1' }));
  assert.equal(dmMove.distanceFt, hostMove.distanceFt);
  assert.equal(dmMove.costFt, hostMove.costFt);
  // and an unauthorized peer is refused where the DM is not
  const stranger = prepareSpellCast(s, { casterId: 'wl', spellId: 'sp_area', isDM: false, actorPeerId: 'nobody' });
  assert.equal(stranger.reason, 'not-authorized');
});

test('GATE: bypass attempts are refused across every guarded path', () => {
  const s = scenario();
  // requirements: a silenced caster cannot cast a verbal spell
  const silenced = { ...s, entities: { ...s.entities, wl: { ...s.entities.wl, conditions: ['Silenced'] } } };
  assert.equal(prepareSpellCast(silenced, { casterId: 'wl', spellId: 'sp_area', isDM: true }).reason, 'verbal');
  // slots: an exhausted Warlock with no standard slot for it
  const drained = { ...s, entities: { ...s.entities, wl: { ...s.entities.wl, pactSlots: { used: 2 }, spellSlotsUsed: { 1: 3, 2: 3 } } } };
  assert.equal(prepareSpellCast(drained, { casterId: 'wl', spellId: 'sp_area', isDM: true }).reason, 'slots');
  // action economy: the action already used
  const acted = { ...s, entities: { ...s.entities, wl: { ...s.entities.wl, economy: { ...baseEconomy(), action: true, actionTaken: 'Dodge' } } } };
  assert.equal(prepareSpellCast(acted, { casterId: 'wl', spellId: 'sp_area', isDM: true }).reason, 'no-action');
  // HP pipeline: a generic patch cannot move HP
  const patched = reducer(s, { type: 'ENTITY_PATCH', id: 'wl', patch: { hp: { current: 1, max: 40 }, conditions: ['Dead'] } });
  assert.equal(patched.entities.wl.hp.current, 30, 'HP unchanged');
  assert.ok(!patched.entities.wl.conditions.includes('Dead'));
  // healing cannot revive the dead
  const dead = { ...s, entities: { ...s.entities, br: { ...s.entities.br, hp: { current: 0, max: 60 }, conditions: ['Dead'] } } };
  const healed = reducer(dead, { type: 'ENTITY_HP_ADJUST', id: 'br', delta: 20 });
  assert.ok(healed.entities.br.conditions.includes('Dead'));
  assert.equal(healed.entities.br.hp.current, 0);
  // massive damage cannot be made nonlethal
  const massive = reducer(s, { type: 'ENTITY_HP_ADJUST', id: 'br', delta: -140, nonlethal: true });
  assert.ok(massive.entities.br.conditions.includes('Dead'));
  // a jump cannot exceed its legal distance
  const jumping = { ...s, movement: { entityId: 'wl', mode: 'walk', usedFt: 0, dashCount: 0, jumpPending: true, jumpRunning: true } };
  const jumped = reducer(jumping, { type: 'MOVE_TOKEN', request: moveRequestWalk('t_wl', 500, 0, { isDM: true }) });
  const travelled = jumped.tokens.t_wl.x / 10;
  assert.equal(travelled, jumped.movement.usedFt, 'moved exactly what was charged');
  assert.ok(travelled <= 10, 'STR 10 -> a 10 ft running long jump');
});

test('GATE: generic roll modifiers affect live attacks and saves', () => {
  let s = scenario();
  s = reducer(s, { type: 'MODIFIER_ADD', modifier: makeRollModifier({
    sourceName: 'Generic Boon', targetId: 'wl', applies: { kind: 'attack' },
    effect: { type: 'die', dice: { count: 1, sides: 4 } } }) });
  const res = prepareWeaponAttack(s, { attackerId: 'wl', targetId: 'br', weaponId: 'w_bow', isDM: true, d20a: 10, rng: () => 0.99 });
  assert.equal(res.plan.attack.total, 10 + 5 + 4, 'the modifier die reached the roll');
  assert.ok(res.plan.attack.audit.some(a => a.label === 'Generic Boon'), 'source attribution preserved');
});

test('GATE: grapple and shove consume the correct action economy', () => {
  const s = { ...scenario(), tokens: { ...scenario().tokens, t_br: { id: 't_br', entityId: 'br', mapId: 'm', x: 40, y: 0, scale: 1 } } };
  const grappled = reducer(s, { type: 'CONTEST_RESOLVE', kind: 'grapple', attackerId: 'wl', targetId: 'br', defenderSkill: 'Acrobatics', aD20: 20, bD20: 1 });
  assert.equal(grappled.entities.wl.economy.attacksMade, 1, 'the grapple used one attack');
  assert.equal(grappled.entities.wl.economy.actionTaken, 'Attack');
  // with the attack gone, a shove is refused
  const shoved = reducer(grappled, { type: 'CONTEST_RESOLVE', kind: 'shove', attackerId: 'wl', targetId: 'br', defenderSkill: 'Acrobatics', mode: 'prone', aD20: 20, bD20: 1 });
  assert.ok(!shoved.entities.br.conditions.includes('Prone'), 'no attacks left');
});
