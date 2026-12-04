'use strict';
// ============================================================================
// AURAS, SKILL BONUSES AND SKILL REQUIREMENTS (v13.4)
// ----------------------------------------------------------------------------
// Item effects were all SELF: the wearer got them and nobody else. A clan
// banner that hurries everyone near it had no way to say so.
//
// An aura applies to creatures who START THEIR TURN inside it - which is how
// these effects are worded, and which is why it needs no new plumbing: at turn
// start it is written onto the creature as an ordinary temp effect, and every
// existing consumer picks it up. Threading map state into `activeItemEffects`
// would have changed fifty call sites with no business knowing where anyone
// is standing.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const PX = 10;
const EFFECT = (o = {}) => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
  damage: 0, resist: [], immune: [], vulnerable: [], ...o });

const banner = (o = {}) => ({ id: 'ban', name: 'Clan Banner', list: 'equipment',
  equipped: true, aura: { radiusFt: 20, effect: EFFECT({ speed: 10 }), ...o } });
const being = (id, name, type, items = [], o = {}) => ({ id, name, type, items,
  conditions: [], speeds: { walk: 30 }, skillProfs: {},
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, ...o });
const field = (entities, positionsFt) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } }, chat: [], entities,
  tokens: Object.fromEntries(Object.entries(positionsFt).map(([id, ft]) =>
    [`t_${id}`, { id: `t_${id}`, entityId: id, mapId: 'm', x: ft * PX, y: 0 }])),
});

// ============================================================================
describe('An aura reaches who it should', () => {
  const world = () => field({
    a: being('a', 'Bearer', 'PC', [banner()]),
    b: being('b', 'Near ally', 'PC'),
    c: being('c', 'Distant ally', 'PC'),
    d: being('d', 'Orc', 'Monster'),
  }, { a: 0, b: 15, c: 60, d: 10 });
  const auraOn = (id) => get('auraTempEffectFor')(world(), id);

  test('the bearer is inside their own aura', () => {
    assert.equal(auraOn('a').effect.speed, 10);
  });

  test('a nearby ally is too', () => {
    assert.equal(auraOn('b').effect.speed, 10);
  });

  test('a distant ally is not', () => {
    assert.equal(auraOn('c'), null);
  });

  test('and an enemy standing right beside it gets nothing', () => {
    assert.equal(auraOn('d'), null, 'an allies-only aura helped an enemy');
  });

  test('unless it is set to reach every creature', () => {
    const w = field({
      a: being('a', 'Bearer', 'PC', [banner({ allies: false, effect: EFFECT({ speed: -10 }) })]),
      d: being('d', 'Orc', 'Monster'),
    }, { a: 0, d: 10 });
    assert.equal(get('auraTempEffectFor')(w, 'd').effect.speed, -10);
  });

  test('the radius is measured edge to edge, like everything else', () => {
    // two Medium creatures 25ft apart by centres are 20ft of air apart
    const w = field({ a: being('a', 'B', 'PC', [banner()]), b: being('b', 'A', 'PC') },
      { a: 0, b: 25 });
    assert.ok(get('auraTempEffectFor')(w, 'b'), 'the edge measurement was not used');
  });

  test('an unequipped banner radiates nothing', () => {
    const w = field({ a: being('a', 'B', 'PC', [banner()]), b: being('b', 'A', 'PC') }, { a: 0, b: 10 });
    w.entities.a.items[0].equipped = false;
    assert.equal(get('auraTempEffectFor')(w, 'b'), null);
  });

  test('nor does one whose requirement is unmet', () => {
    const it = { ...banner(), requirements: { abilities: { str: 18 } } };
    const w = field({ a: being('a', 'B', 'PC', [it]), b: being('b', 'A', 'PC') }, { a: 0, b: 10 });
    assert.equal(get('auraTempEffectFor')(w, 'b'), null,
      'a suppressed item still projected an aura');
  });

  test('two auras stack', () => {
    const w = field({
      a: being('a', 'B1', 'PC', [banner()]),
      b: being('b', 'B2', 'PC', [{ ...banner(), id: 'ban2', name: 'Second' }]),
      c: being('c', 'Ally', 'PC'),
    }, { a: 0, b: 5, c: 10 });
    assert.equal(get('auraTempEffectFor')(w, 'c').effect.speed, 20);
  });
});

// ============================================================================
describe('An aura reaches the ENGINES, not just a readout', () => {
  const applied = (auraOver = {}) => {
    const w = field({
      a: being('a', 'Bearer', 'PC', [banner(auraOver)]),
      b: being('b', 'Ally', 'PC'),
    }, { a: 0, b: 10 });
    return get('applyAuraTo')(w, 'b').entities.b;
  };

  test('a speed bonus reaches the speed engine', () => {
    assert.equal(get('itemSpeedDelta')(applied()), 10);
  });

  test('a SKILL bonus reaches the skill engine', () => {
    const e = applied({ effect: EFFECT({ skills: { 'Animal Handling': 2 } }) });
    assert.equal(get('itemSkillBonus')(e, 'Animal Handling'), 2);
  });

  test('a skill PENALTY does too', () => {
    const e = applied({ effect: EFFECT({ skills: { Stealth: -2 } }) });
    assert.equal(get('itemSkillBonus')(e, 'Stealth'), -2);
  });

  test('and it shows in the real skill total', () => {
    const e = applied({ effect: EFFECT({ skills: { 'Animal Handling': 2 } }) });
    const bare = get('skillCheckMod')(being('b', 'Ally', 'PC'), 'Animal Handling');
    assert.equal(get('skillCheckMod')(e, 'Animal Handling'), bare + 2);
  });

  test('an aura advantage clause reaches the clause collector', () => {
    const e = applied({ advantage: [{ kind: 'check', skill: 'Animal Handling' }] });
    const modes = [...get('magicItemClauses')(e)].map(c => c.rule.grants.mode);
    assert.deepEqual(modes, ['advantage']);
  });

  test('and a disadvantage one does', () => {
    const e = applied({ disadvantage: [{ kind: 'check', skill: 'Stealth' }] });
    assert.deepEqual([...get('magicItemClauses')(e)].map(c => c.rule.grants.mode), ['disadvantage']);
  });
});

// ============================================================================
describe('The aura is rewritten, never accumulated', () => {
  const w = () => field({
    a: being('a', 'Bearer', 'PC', [banner()]),
    b: being('b', 'Ally', 'PC'),
  }, { a: 0, b: 10 });

  test('applying twice does not double it', () => {
    let s = get('applyAuraTo')(w(), 'b');
    s = get('applyAuraTo')(s, 'b');
    assert.equal(s.entities.b.tempEffects.length, 1, 'the aura accumulated');
    assert.equal(get('itemSpeedDelta')(s.entities.b), 10);
  });

  test('walking out of range removes it on the next application', () => {
    let s = get('applyAuraTo')(w(), 'b');
    assert.equal(s.entities.b.tempEffects.length, 1);
    s.tokens.t_b.x = 90 * PX;
    s = get('applyAuraTo')(s, 'b');
    assert.equal(s.entities.b.tempEffects.length, 0);
  });

  test("an unrelated temp effect is left alone", () => {
    const s0 = w();
    s0.entities.b.tempEffects = [{ id: 'potion', name: 'Potion', effect: EFFECT({ ac: 1 }) }];
    const s = get('applyAuraTo')(s0, 'b');
    assert.equal(s.entities.b.tempEffects.length, 2);
    assert.ok(s.entities.b.tempEffects.some(t => t.id === 'potion'));
  });

  test('it is applied at the start of a turn', () => {
    assert.match(SRC, /const auraState = applyAuraTo\(\{ \.\.\.state, entities \}, nextId\);/);
  });
});

// ============================================================================
describe('Skill requirements', () => {
  const evaluate = get('evaluateItemRequirements');
  const book = (o = {}) => ({ id: 'bk', name: 'Treatise', list: 'misc', equipped: true,
    effect: EFFECT({ skills: { History: 4 } }),
    requirements: { skills: { History: 2 } }, ...o });

  test('an untrained reader is refused, and told the numbers', () => {
    const dolt = being('e', 'Dolt', 'PC', [book()], { stats: { int: 8, str: 10, dex: 10, con: 10, wis: 10, cha: 10 } });
    const v = evaluate(dolt, book());
    assert.equal(v.ok, false);
    assert.match(v.reason, /Requires History \+2, currently/);
  });

  test('the failure names the skill, not an ability', () => {
    const dolt = being('e', 'Dolt', 'PC', [book()], { stats: { int: 8, str: 10, dex: 10, con: 10, wis: 10, cha: 10 } });
    assert.equal(evaluate(dolt, book()).failures[0].skill, 'History');
  });

  test('THE BOOK\'S OWN +4 History does not qualify it', () => {
    // the same rule as ability requirements: judged without the candidate item
    const dolt = being('e', 'Dolt', 'PC', [book()], { stats: { int: 8, str: 10, dex: 10, con: 10, wis: 10, cha: 10 } });
    assert.equal(evaluate(dolt, book()).ok, false);
  });

  test('a trained reader passes', () => {
    const scholar = being('e', 'Scholar', 'PC', [book()],
      { stats: { int: 18, str: 10, dex: 10, con: 10, wis: 10, cha: 10 },
        skillProfs: { History: 1 }, level: 5 });
    assert.equal(evaluate(scholar, book()).ok, true);
  });

  test('ability and skill requirements can be combined', () => {
    const it = book({ requirements: { abilities: { str: 15 }, skills: { History: 2 } } });
    const e = being('e', 'X', 'PC', [it], { stats: { int: 18, str: 8, dex: 10, con: 10, wis: 10, cha: 10 },
      skillProfs: { History: 1 }, level: 5 });
    const v = evaluate(e, it);
    assert.equal(v.ok, false);
    assert.equal(v.failures.length, 1, 'the met skill requirement was reported as failed');
    assert.equal(v.failures[0].ability, 'str');
  });

  test('a NEGATIVE minimum is allowed, since a skill total can be below zero', () => {
    const it = book({ requirements: { skills: { History: -1 } } });
    assert.equal(get('itemRequirements')(it).skills.History, -1);
  });

  test('an item with no requirements is unaffected', () => {
    const plain = { id: 'p', name: 'Rope', equipped: true };
    assert.equal(evaluate(being('e', 'X', 'PC', [plain]), plain).ok, true);
    assert.equal(get('itemHasRequirements')(plain), false);
  });

  test('old saves with only ability requirements still work', () => {
    const it = { id: 'o', name: 'Old', equipped: true, requirements: { abilities: { str: 15 } } };
    const r = get('itemRequirements')(it);
    assert.deepEqual({ ...r.skills }, {});
    assert.equal(r.abilities.str, 15);
  });
});

describe('Allegiance has one definition', () => {
  const same = get('sameSide');
  test('PCs and familiars are one side', () => {
    assert.equal(same({ type: 'PC' }, { type: 'Familiar' }), true);
  });
  test('a PC and a monster are not', () => {
    assert.equal(same({ type: 'PC' }, { type: 'Monster' }), false);
  });
  test('monsters sharing a faction are', () => {
    assert.equal(same({ type: 'Monster', faction: 'goblins' }, { type: 'Monster', faction: 'goblins' }), true);
  });
  test('and differing factions are not', () => {
    assert.equal(same({ type: 'Monster', faction: 'goblins' }, { type: 'Monster', faction: 'orcs' }), false);
  });
  test('two unconfigured creatures are treated as allies', () => {
    // an unconfigured table should not have its banner refuse the party
    assert.equal(same({ type: 'Monster' }, { type: 'Monster' }), true);
  });
});

describe('The builder offers all three', () => {
  const block = () => {
    const i = SRC.indexOf('function ItemBuilder');
    return SRC.slice(i, i + 20000);
  };
  test('an Aura section', () => {
    assert.match(block(), /<h4 className="ib-heading">Aura<\/h4>/);
    assert.match(block(), /Add an aura skill bonus/);
  });
  test('a skill requirement control', () => {
    assert.match(block(), /Add a skill requirement/);
  });
  test('and it says when the aura applies', () => {
    assert.match(block(), /START THEIR TURN/);
  });
});
