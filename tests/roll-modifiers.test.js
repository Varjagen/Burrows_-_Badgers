'use strict';
// Generic roll-modifier framework. Every fixture below is DELIBERATELY generic -
// no spell is implemented or referenced by name in the resolver. Prompt 25 will
// build Bless / Bane / Faerie Fire / Guiding Bolt on top of exactly these parts.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const { reducer, makeRollModifier, modifierApplies, collectRollModifiers,
  applyRollModifiers, consumeRollModifiers, tickRollModifiers, benefitSuppressed,
  prepareWeaponAttack, baseEconomy, MODIFIER_KINDS, MODIFIER_TYPES } = A;

const club = { id: 'w1', name: 'Club', category: 'simple', kind: 'melee', damage: { count: 1, sides: 4 }, properties: { reach: 100 } };
const hero = (over = {}) => ({
  id: 'h', name: 'Bru', type: 'PC', conditions: [], stats: { str: 16, dex: 12, wis: 10 },
  proficiencyBonus: 3, weaponProfs: { simple: true }, handsTotal: 2, weapons: [club],
  items: [], economy: baseEconomy(), sizeCategory: 'Medium', ac: 15, ...over,
});
const foe = (over = {}) => ({ id: 'r', name: 'Rat', type: 'Monster', conditions: [], stats: { dex: 10, wis: 10 }, ac: 12, hp: { current: 100, max: 100 }, economy: baseEconomy(), sizeCategory: 'Medium', ...over });
const world = (over = {}) => ({
  entities: { h: hero(), r: foe() },
  tokens: { th: { id: 'th', entityId: 'h', mapId: 'm', x: 0, y: 0 }, tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 50, y: 0 } },
  currentMapId: 'm', chat: [], claims: {}, actionTokens: {}, rollModifiers: [],
  initiative: { active: true, entries: [{ entityId: 'h' }, { entityId: 'r' }], turn: 0, round: 1 },
  scheduledEffects: [], effectFires: {}, blockZones: {}, table: {}, ...over,
});
const fixedRng = (v) => () => v; // 0.99 -> max die face

test('the framework exposes the required kinds and types', () => {
  for (const k of ['attack', 'save', 'check', 'attackedBy']) assert.ok(MODIFIER_KINDS.includes(k));
  for (const t of ['die', 'negDie', 'flat', 'adv', 'disadv', 'suppress']) assert.ok(MODIFIER_TYPES.includes(t));
});

// ---- FIXTURE 1: a positive die on attacks AND saves ---------------------------
test('FIXTURE: a positive 1d4 on the target\'s attack rolls and saving throws', () => {
  const onAttacks = makeRollModifier({ sourceName: 'Guidance-like', targetId: 'h',
    applies: { kind: 'attack' }, effect: { type: 'die', dice: { count: 1, sides: 4 } }, concentration: true, casterId: 'c' });
  const onSaves = makeRollModifier({ sourceName: 'Guidance-like', targetId: 'h',
    applies: { kind: 'save' }, effect: { type: 'die', dice: { count: 1, sides: 4 } }, concentration: true, casterId: 'c' });
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: onAttacks });
  s = reducer(s, { type: 'MODIFIER_ADD', modifier: onSaves });
  // it applies to this creature's attack
  const atk = collectRollModifiers(s, { kind: 'attack', actorId: 'h', targetId: 'r' });
  assert.equal(atk.length, 1);
  const applied = applyRollModifiers(atk, { rng: fixedRng(0.99) });
  assert.equal(applied.flatMod, 0, 'dice are NOT folded into the flat modifier');
  assert.equal(applied.diceMods[0].label, 'Guidance-like', 'source attribution preserved');
  assert.equal(applied.diceMods[0].sign, '+');
  assert.equal(applied.previewRolls[0].total, 4, 'a maximum d4 previews as 4');
  assert.match(applied.breakdown[0].effect, /\+1d4/);
  // and to its saves
  assert.equal(collectRollModifiers(s, { kind: 'save', actorId: 'h', ability: 'wis' }).length, 1);
  // but not to someone else's rolls
  assert.equal(collectRollModifiers(s, { kind: 'attack', actorId: 'r', targetId: 'h' }).length, 0);
});

// ---- FIXTURE 2: a negative die on attacks and saves ---------------------------
test('FIXTURE: a negative 1d4 on attack rolls and saving throws', () => {
  const m = makeRollModifier({ sourceName: 'Curse-like', targetId: 'r',
    applies: { kind: 'attack' }, effect: { type: 'negDie', dice: { count: 1, sides: 4 } } });
  const applied = applyRollModifiers([m], { rng: fixedRng(0.99) });
  assert.equal(applied.diceMods[0].sign, '-', 'handed to the resolver as a subtraction');
  assert.equal(applied.previewRolls[0].total, -4);
  assert.match(applied.breakdown[0].effect, /-1d4/);
  // a save-flavoured version restricted to one ability
  const dexOnly = makeRollModifier({ sourceName: 'Curse-like', targetId: 'r',
    applies: { kind: 'save', ability: 'dex' }, effect: { type: 'negDie', dice: { count: 1, sides: 4 } } });
  assert.equal(modifierApplies(dexOnly, { kind: 'save', actorId: 'r', ability: 'dex' }), true);
  assert.equal(modifierApplies(dexOnly, { kind: 'save', actorId: 'r', ability: 'wis' }), false, 'other saves unaffected');
});

// ---- FIXTURE 3: advantage on attacks against ONE creature ---------------------
test('FIXTURE: advantage on attacks made against one specific creature', () => {
  const m = makeRollModifier({ sourceName: 'Outlined-like', targetId: 'r',
    applies: { kind: 'attackedBy' }, effect: { type: 'adv' }, concentration: true, casterId: 'c' });
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  // anyone attacking r gets advantage
  const mods = collectRollModifiers(s, { kind: 'attackedBy', actorId: 'h', targetId: 'r' });
  assert.equal(mods.length, 1);
  assert.equal(applyRollModifiers(mods).advMode, 'advantage');
  // attacking someone else does not
  assert.equal(collectRollModifiers(s, { kind: 'attackedBy', actorId: 'r', targetId: 'h' }).length, 0);
  // and it reaches a real attack
  const res = prepareWeaponAttack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 5, d20b: 18 });
  assert.equal(res.plan.attack.advMode, 'advantage');
  assert.equal(res.plan.attack.nat, 18, 'the better die was taken');
});

test('advantage and disadvantage cancel by the normal rules', () => {
  const adv = makeRollModifier({ sourceName: 'A', targetId: 'h', applies: { kind: 'attack' }, effect: { type: 'adv' } });
  const dis = makeRollModifier({ sourceName: 'B', targetId: 'h', applies: { kind: 'attack' }, effect: { type: 'disadv' } });
  assert.equal(applyRollModifiers([adv]).advMode, 'advantage');
  assert.equal(applyRollModifiers([dis]).advMode, 'disadvantage');
  assert.equal(applyRollModifiers([adv, dis]).advMode, 'normal', 'one of each cancels');
  assert.equal(applyRollModifiers([adv, adv, dis]).advMode, 'normal', 'multiples do not stack');
});

// ---- FIXTURE 4: suppressing a benefit (e.g. invisibility) ---------------------
test('FIXTURE: a modifier can suppress a named benefit such as invisibility', () => {
  const m = makeRollModifier({ sourceName: 'Outline-like', targetId: 'r',
    applies: { kind: 'attackedBy' }, effect: { type: 'suppress', suppress: 'invisibility' } });
  const applied = applyRollModifiers([m]);
  assert.equal(benefitSuppressed(applied, 'invisibility'), true);
  assert.equal(benefitSuppressed(applied, 'flight'), false);
  assert.match(applied.breakdown[0].effect, /suppresses invisibility/);
  // it carries source attribution like any other modifier
  assert.equal(applied.breakdown[0].source, 'Outline-like');
});

// ---- FIXTURE 5: one qualifying future attack ----------------------------------
test('FIXTURE: a next-attack-only modifier is consumed by the first qualifying attack', () => {
  const m = makeRollModifier({ sourceName: 'Marked-like', targetId: 'h',
    applies: { kind: 'attack' }, effect: { type: 'adv' }, consume: 'nextQualifying' });
  // Extra Attack, so a SECOND attack is legal and can show the modifier is gone
  let s = reducer(world({ entities: { h: hero({ extraAttacks: 1 }), r: foe() } }), { type: 'MODIFIER_ADD', modifier: m });
  assert.equal(s.rollModifiers.length, 1);
  // the first attack uses it...
  s = reducer(s, { type: 'WEAPON_ATTACK', request: { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 5, d20b: 18 } });
  assert.equal(s.lastAttackResult.plan.attack.advMode, 'advantage');
  assert.equal(s.rollModifiers.length, 0, 'and it is gone afterwards');
  // ...so a second attack is a normal roll
  const again = reducer(s, { type: 'WEAPON_ATTACK', request: { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, extraAttack: true, d20a: 5, d20b: 18 } });
  assert.equal(again.lastAttackResult.plan.attack.advMode, 'normal');
});

test('a PREVIEW never consumes a one-use modifier', () => {
  const m = makeRollModifier({ sourceName: 'Marked-like', targetId: 'h',
    applies: { kind: 'attack' }, effect: { type: 'adv' }, consume: 'nextQualifying' });
  const s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  // preparing (previewing) the attack does not commit it
  prepareWeaponAttack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  prepareWeaponAttack(s, { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal(s.rollModifiers.length, 1, 'still available after two previews');
});

test('once-per-turn modifiers are used once and refresh at the turn boundary', () => {
  const m = makeRollModifier({ sourceName: 'Recharging', targetId: 'h',
    applies: { kind: 'attack' }, effect: { type: 'flat', value: 2 }, consume: 'oncePerTurn' });
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  assert.equal(collectRollModifiers(s, { kind: 'attack', actorId: 'h', targetId: 'r' }).length, 1);
  s = consumeRollModifiers(s, [m.id]);
  assert.equal(s.rollModifiers[0].usedThisTurn, true);
  assert.equal(collectRollModifiers(s, { kind: 'attack', actorId: 'h', targetId: 'r' }).length, 0, 'not available again this turn');
  s = tickRollModifiers(s, 1);
  assert.equal(collectRollModifiers(s, { kind: 'attack', actorId: 'h', targetId: 'r' }).length, 1, 'refreshed');
});

test('modifiers expire at a specified turn boundary', () => {
  const m = makeRollModifier({ sourceName: 'Brief', targetId: 'h', applies: { kind: 'attack' }, effect: { type: 'flat', value: 1 }, expiresAtRound: 2 });
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  s = tickRollModifiers(s, 2);
  assert.equal(s.rollModifiers.length, 1, 'still live in its final round');
  s = tickRollModifiers(s, 3);
  assert.equal(s.rollModifiers.length, 0, 'expired');
});

test('concentration-owned modifiers are removed when concentration ends', () => {
  const m = makeRollModifier({ sourceName: 'Sustained', targetId: 'h', casterId: 'c',
    applies: { kind: 'attack' }, effect: { type: 'die', dice: { count: 1, sides: 4 } }, concentration: true });
  const w = world();
  w.entities.c = { id: 'c', name: 'Caster', type: 'PC', conditions: [], hp: { current: 20, max: 20 }, concentratingOn: 'Something' };
  let s = reducer(w, { type: 'MODIFIER_ADD', modifier: m });
  assert.equal(s.rollModifiers.length, 1);
  s = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'c', condition: 'Unconscious' });
  assert.equal(s.rollModifiers.length, 0, 'the concentration ending removed it');
  assert.equal(s.entities.c.concentratingOn, null);
});

test('modifiers reach a real attack roll and keep source attribution', () => {
  const m = makeRollModifier({ sourceName: 'Blessing-like', targetId: 'h',
    applies: { kind: 'attack' }, effect: { type: 'die', dice: { count: 1, sides: 4 } } });
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  s = reducer(s, { type: 'WEAPON_ATTACK', request: { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10, rng: fixedRng(0.99) } });
  const p = s.lastAttackResult.plan;
  // base: d20 10 + STR 3 + prof 3 = 16, plus the maximum d4 = 20
  assert.equal(p.attack.total, 20, 'the modifier die reached the roll exactly once');
  assert.equal(p.modifiers.diceMods[0].label, 'Blessing-like', 'attribution survives into the breakdown');
  assert.ok(p.attack.audit.some(a => a.label === 'Blessing-like' && a.dice === '1d4'), 'the roll audit names the source');
});

test('a saving throw collects modifiers before resolving, and consumes one-use ones', () => {
  const boon = makeRollModifier({ sourceName: 'Ward-like', targetId: 'r',
    applies: { kind: 'save', ability: 'dex' }, effect: { type: 'die', dice: { count: 1, sides: 4 } }, consume: 'once' });
  const w = world({ table: { averageDamage: true } });
  let s = reducer(w, { type: 'MODIFIER_ADD', modifier: boon });
  const eff = { id: 'z', casterId: 'h', spellName: 'Blast', mapId: 'm', trigger: 'onCast',
    targetIds: ['r'], oncePerTurn: true, damage: { count: 2, sides: 6, flat: 0, type: 'Fire' },
    save: { ability: 'dex', dc: 10, half: true } };
  s = reducer(s, { type: 'EFFECT_SCHEDULE', effect: eff });
  assert.equal(s.rollModifiers.length, 0, 'the one-use save modifier was consumed by the roll');
});

test('the framework carries source and target attribution on every record', () => {
  const m = makeRollModifier({ sourceId: 'spell1', sourceName: 'Some Effect', targetId: 'h', casterId: 'c',
    applies: { kind: 'attack' }, effect: { type: 'flat', value: 1 } });
  assert.equal(m.sourceId, 'spell1');
  assert.equal(m.sourceName, 'Some Effect');
  assert.equal(m.targetId, 'h');
  assert.equal(m.casterId, 'c');
  // v26.64: and the GM lifts it by id (MODIFIER_CLEAR_SOURCE was deleted;
  // CONTRACT 11lg)
  let s = reducer(world(), { type: 'MODIFIER_ADD', modifier: m });
  s = reducer(s, { type: 'MODIFIER_REMOVE', ids: [m.id] });
  assert.equal(s.rollModifiers.length, 0);
});

test('the resolver contains no spell-specific logic', () => {
  // a guard against regressions: the generic path must not name these spells
  const src = A.__source || '';
  if (!src) return; // source not exposed; the structural tests above still hold
  for (const name of ['Bless', 'Bane', 'Faerie Fire', 'Guiding Bolt']) {
    assert.ok(!new RegExp(`resolveD20[^]{0,4000}${name}`).test(src), `${name} must not be encoded in the resolver`);
  }
});

// ============================================================================
// THE ENGINE HAD NO PRODUCER (v24.5)
// ----------------------------------------------------------------------------
// The header of this file says "Prompt 25 will build Bless / Bane / Faerie Fire
// / Guiding Bolt on top of exactly these parts". The parts were all correct and
// all tested. What nobody checked is whether anything ever PUT A RECORD IN.
//
// The only dispatcher of `MODIFIER_ADD` was inside `SPELL_APPLY_MODIFIERS`, a
// reducer case nothing reached - so `state.rollModifiers` was empty in every
// real game, `collectRollModifiers` returned [] on every live attack and save,
// and all four spells did nothing whatsoever. Casting Bless on two allies left
// `rollModifiers` empty AND wrote no tempEffects either: measured, not inferred.
//
// It was invisible from both ends. From the engine's end every part worked. From
// the triage table's end `MODIFIER_ADD` looked live, because the detector sees a
// dispatch expression in app.js and cannot tell that the case holding it is
// unreachable. A chain of dead cases dispatching each other reads as live.
// (CONTRACT 11if)
// ============================================================================
const { loadRender } = require('./load-app-render.js');
const { plain } = require('./load-app.js');
const HR = loadRender();

const blessWorld = () => {
  const bless = A.STANDARD_SPELLS.find(s => s.name === 'Bless');
  const st = A.migrateState(A.makeDefaultState());
  st.entities = {
    c: { id: 'c', name: 'Cleric', type: 'PC', class: 'Cleric', level: 9, conditions: [],
      hp: { current: 40, max: 40 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
      stats: { wis: 16, dex: 10, con: 12, str: 10 }, economy: baseEconomy(),
      sizeCategory: 'Medium', spellSlotsUsed: {}, spellbook: [{ ...bless, id: 'x', prepared: true }],
      items: [{ id: 'f', name: 'Holy Symbol', list: 'equipment', qty: 1, equipped: true, spellFocus: true }] },
    h: { ...hero(), id: 'h', hp: { current: 20, max: 20 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0 },
    r: { ...foe(), id: 'r', deathSaves: { successes: 0, failures: 0 }, tempHp: 0 },
  };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0, scale: 1 },
    th: { id: 'th', entityId: 'h', mapId: 'm', x: 40, y: 0, scale: 1 },
    tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 45, y: 0, scale: 1 } };
  st.currentMapId = 'm'; st.maps = { m: { id: 'm', name: 'M' } };
  st.initiative = { active: true, entries: [{ entityId: 'c' }, { entityId: 'h' }], turn: 0, round: 1 };
  return st;
};
const castBless = (st, targetIds = ['h']) => reducer(st,
  { type: 'SPELL_CAST', request: { casterId: 'c', spellId: 'x', isDM: true, targetIds } });

test('casting Bless creates real modifier records on the chosen ally', () => {
  const before = blessWorld();
  assert.equal((plain(before.rollModifiers) || []).length, 0, 'the fixture starts clean');
  const mods = plain(castBless(before).rollModifiers) || [];
  assert.ok(mods.length > 0, 'Bless still does nothing at all');
  assert.deepEqual([...new Set(mods.map(m => m.targetId))], ['h'],
    'the modifiers did not land on the chosen ally alone');
  assert.deepEqual([...new Set(mods.map(m => m.applies.kind))].sort(), ['attack', 'save']);
});

test('and only on the creatures the caster chose', () => {
  const mods = plain(castBless(blessWorld(), ['h']).rollModifiers) || [];
  assert.equal(mods.some(m => m.targetId === 'r'), false, 'an unchosen creature was blessed');
});

test('they carry their source and their concentration linkage', () => {
  const m = (plain(castBless(blessWorld()).rollModifiers) || [])[0];
  assert.equal(m.sourceName, 'Bless');
  assert.equal(m.casterId, 'c');
  assert.equal(m.concentration, true, 'nothing would clean these up when concentration drops');
  assert.ok(m.sourceId, 'no source id, so the sheet could not group its records to lift them');
});

test('the modifier reaches an actual attack roll, and is attributed', () => {
  const plainWorld = blessWorld();
  const unblessed = A.prepareWeaponAttack(plainWorld,
    { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.deepEqual(plain(unblessed.plan.modifierIds) || [], [], 'the control already had a modifier');

  const blessed = A.prepareWeaponAttack(castBless(plainWorld),
    { attackerId: 'h', targetId: 'r', weaponId: 'w1', isDM: true, d20a: 10 });
  assert.equal((plain(blessed.plan.modifierIds) || []).length, 1,
    'the roll did not collect the Bless die');
  const audit = plain(blessed.plan.attack.audit) || [];
  const line = audit.find(a => a.label === 'Bless');
  assert.ok(line, `Bless is not in the breakdown: ${JSON.stringify(audit)}`);
  assert.equal(line.dice, '1d4');
  assert.ok(plain(blessed.plan.attack).total > plain(unblessed.plan.attack).total,
    'the die was attributed but not added');
});

test('dropping concentration takes them with it', () => {
  const cast = castBless(blessWorld());
  // CONCENTRATION_END reads `action.id`. `casterId` - the name `endConcentration`
  // and `EFFECT_CLEAR_CASTER` both use - is a silent no-op here, and this test
  // was written with it first. Asserting the PRECONDITION is what turns that
  // from a passing tautology into a failure.
  assert.equal(cast.entities.c.concentratingOn, 'Bless', 'the cast did not concentrate');
  assert.ok((plain(cast.rollModifiers) || []).length > 0, 'nothing to clear');
  const after = reducer(cast, { type: 'CONCENTRATION_END', id: 'c' });
  assert.equal(after.entities.c.concentratingOn ?? null, null, 'concentration did not end');
  assert.deepEqual(plain(after.rollModifiers) || [], [],
    'a blessed ally keeps the die after the cleric loses concentration');
});

test('and the wrong key really is a no-op, which is why the precondition is asserted', () => {
  const cast = castBless(blessWorld());
  const byWrongKey = reducer(cast, { type: 'CONCENTRATION_END', casterId: 'c' });
  assert.equal(byWrongKey, cast,
    'CONCENTRATION_END now accepts casterId too; if that is deliberate, drop this test');
});

test('a spell with no modifiers block creates none - the control', () => {
  const st = blessWorld();
  const fb = A.STANDARD_SPELLS.find(s => s.name === 'Fire Bolt');
  st.entities.c = { ...st.entities.c, spellbook: [{ ...fb, id: 'fb', prepared: true }] };
  const out = reducer(st, { type: 'SPELL_CAST',
    request: { casterId: 'c', spellId: 'fb', isDM: true, targetIds: ['r'] } });
  assert.deepEqual(plain(out.rollModifiers) || [], []);
});

// ============================================================================
// AND A WAY TO SEE AND LIFT ONE (v24.5)
// ----------------------------------------------------------------------------
// § 11gk added the active-effects panel so an effect could not become "a
// permanent modifier that neither the player nor the GM could see, let alone
// lift". It listed tempEffects, spell areas, Mage Armor and max-HP bonuses -
// and not roll modifiers, which did not exist in play until now.
// `MODIFIER_REMOVE` had been in the reducer since v8.81 with no dispatcher.
// ============================================================================
test('the effects panel lists a held modifier, and says what it does', () => {
  const st = castBless(blessWorld());
  const rows = HR.get('activeEffectRows')(st.entities.h, st);
  const row = (plain(rows) || []).find(r => r.kind === 'rollModifier');
  assert.ok(row, 'a Bless die is invisible to both the player and the GM');
  assert.match(row.name, /Bless/);
  assert.match(row.name, /\+1d4 to (attack|save)/, `unreadable label: ${row.name}`);
});

test('its row reads as a round-limited effect, not "until removed"', () => {
  // Bless has no expiresIn, so "until removed" is RIGHT for it; a modifier that
  // does carry one must not read the same way
  const label = HR.get('effectDurationLabel');
  assert.equal(label({ expiresAtRound: 7 }), 'to round 7');
  assert.equal(label({}), 'until removed');
});

// v24.7: the row is per SOURCE, not per record. Bless makes two records on each
// target (attack and save), so the v24.5 version of this test ended one of them
// and asserted the other survived - which is a creature half-blessed, a state no
// rule produces. Ending Bless now ends Bless.
test('one row per source, naming everything that source does', () => {
  const st = castBless(blessWorld());
  const rows = (plain(HR.get('activeEffectRows')(st.entities.h, st)) || [])
    .filter(r => r.kind === 'rollModifier');
  assert.equal(rows.length, 1, `Bless should be one row, got ${rows.length}`);
  assert.equal(rows[0].ids.length, 2, 'the row should own both of its records');
  assert.match(rows[0].name, /attack/);
  assert.match(rows[0].name, /save/);
});

test('ending it removes every record of that source on that creature', () => {
  const st = castBless(blessWorld(), ['h']);
  const row = (plain(HR.get('activeEffectRows')(st.entities.h, st)) || [])
    .find(r => r.kind === 'rollModifier');
  const out = reducer(st, { type: 'MODIFIER_REMOVE', ids: row.ids });
  assert.deepEqual((plain(out.rollModifiers) || []).filter(m => m.targetId === 'h'), [],
    'the creature is left half-blessed');
});

test('and leaves another creature\u2019s records alone', () => {
  // the same Bless on two allies shares a sourceId, so a source-wide clear
  // would take both - MODIFIER_REMOVE by id list must not
  const st = castBless(blessWorld(), ['h', 'r']);
  const row = (plain(HR.get('activeEffectRows')(st.entities.h, st)) || [])
    .find(r => r.kind === 'rollModifier');
  const out = reducer(st, { type: 'MODIFIER_REMOVE', ids: row.ids });
  assert.deepEqual((plain(out.rollModifiers) || []).filter(m => m.targetId === 'h'), []);
  assert.ok((plain(out.rollModifiers) || []).some(m => m.targetId === 'r'),
    'ending it on one ally ended it on the other too');
});

// ============================================================================
// WHAT IS STILL NOT WIRED (v24.5)
// ----------------------------------------------------------------------------
// Only the targets resolved DIRECTLY get their modifiers. Bane, Faerie Fire and
// Guiding Bolt all gate theirs on a saving throw or an attack roll, so their
// targets go into the cinematic queue instead, and the instantiation has to
// happen where the outcome is known - the apply step that already dispatches
// `ENTITY_TOGGLE_CONDITION` for a failed save.
//
// Pinned rather than claimed: whoever wires that hook gets a failing test
// naming the thing they just fixed, instead of silence.
// ============================================================================
test('a save-gated modifier spell is still inert, and this says so', () => {
  const st = blessWorld();
  const bane = A.STANDARD_SPELLS.find(s => s.name === 'Bane');
  st.entities.c = { ...st.entities.c, spellbook: [{ ...bane, id: 'bn', prepared: true }] };
  const out = reducer(st, { type: 'SPELL_CAST',
    request: { casterId: 'c', spellId: 'bn', isDM: true, targetIds: ['r'] } });
  assert.deepEqual(plain(out.rollModifiers) || [], [],
    'Bane now creates modifiers at cast time - if that is correct, it must be gated '
    + 'on the save, and CONTRACT 11if needs updating');
  assert.ok(plain(out.activeAttack), 'the target should be queued for its saving throw');
});
