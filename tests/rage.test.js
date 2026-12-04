'use strict';
// ============================================================================
// RAGE DOES WHAT IT SAYS; RAW DAMAGE IS MITIGATED (v26.19)
// ----------------------------------------------------------------------------
// Using Rage spent a use, added the marker 'Raging' and logged "advantage on
// Strength checks and saves, bonus melee damage, and resistance to
// bludgeoning, piercing and slashing". Nothing read the marker. Measured in
// v26.18: the Strength save and check rolled normally, a greataxe hit carried
// no Rage Damage, and the rage never ended.
//
// While testing the resistance, a wider fault: a lingering zone's damage and
// the ongoing-effect ticks passed the RAW roll to a pipeline that expects
// mitigated damage, so a fire-resistant creature took a Wall of Fire in full.
// (CONTRACT 11jn)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const GREATAXE = { id: 'ax', name: 'Greataxe', category: 'martial', kind: 'melee', reach: 5, properties: { twoHanded: true, heavy: true }, damage: { count: 1, sides: 12, type: 'Slashing' } };
const JAVELIN = { id: 'jv', name: 'Javelin', category: 'simple', kind: 'melee', reach: 5, properties: { thrown: true }, thrownRange: { normal: 30, long: 120 }, damage: { count: 1, sides: 6, type: 'Piercing' } };
const barbarian = (level = 5, o = {}) => A.applyLevelUp({ id: 'b', name: 'Brak', type: 'PC', class: 'Barbarian', level: level - 1, conditions: [],
  hp: { current: 60, max: 60 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 10 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], weaponProfs: { simple: true, martial: true }, weapons: [GREATAXE, JAVELIN], ...o }, { level });

const world = ({ combat = false, b = barbarian() } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { b, t: { id: 't', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 80, max: 80 }, stats: {}, ac: 5, economy: A.baseEconomy() } };
  st.tokens = { tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 0, y: 0 }, tt: { id: 'tt', entityId: 't', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.table = { ...(st.table || {}), averageDamage: true };
  st.initiative = combat
    ? { active: true, entries: [{ entityId: 'b' }, { entityId: 't' }], turn: 0, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const rage = (st) => A.reducer(st, { type: 'FEATURE_USE', id: 'b', featureId: 'rage' });
const raging = (st) => (st.entities.b.conditions || []).includes('Raging');
const save = (st, ability) => get('resolveSaveWithConditions')(st, 'b', { ability, dc: 10, d20a: 3, d20b: 17 }).advMode;
const check = (st, skill) => get('resolveCheckWithConditions')(st, 'b', { skill, d20a: 3, d20b: 17 }).advMode;
const hit = (st, weaponId = 'ax', extra = {}) => A.reducer(st, { type: 'WEAPON_ATTACK', request: { attackerId: 'b', targetId: 't', weaponId, isDM: true, d20a: 15, d20b: 15, ...extra } });

describe('While raging', () => {
  test('advantage on Strength saves and Strength checks, not others', () => {
    const st = rage(world());
    assert.ok(raging(st), 'fixture: not raging');
    assert.equal(save(st, 'str'), 'advantage');
    assert.equal(check(st, 'Athletics'), 'advantage');
    assert.equal(save(st, 'wis'), 'normal');   // not DEX: Danger Sense gives that one
    assert.equal(check(st, 'Acrobatics'), 'normal');
    assert.equal(save(world(), 'str'), 'normal', 'advantage without a rage');
  });
  test('Rage Damage on a Strength melee hit: +2 at 5th, +3 at 9th', () => {
    assert.equal(plain(hit(rage(world())).activeAttack.components)[0].modifier, 3 + 2);
    assert.equal(plain(hit(rage(world({ b: barbarian(9) }))).activeAttack.components)[0].modifier, 3 + 3);
    assert.equal(plain(hit(world()).activeAttack.components)[0].modifier, 3, 'Rage Damage without a rage');
  });
  test('not on a thrown javelin, which is a ranged attack', () => {
    const st = rage(world());
    assert.equal(A.weaponDamage(st.entities.b, JAVELIN, { thrown: true }).modifier, 3);
    assert.equal(A.weaponDamage(st.entities.b, JAVELIN, {}).modifier, 5);
  });
  test('resistance to bludgeoning, piercing and slashing - not fire', () => {
    const mods = A.damageModsOf(rage(world()).entities.b);
    for (const t of ['Slashing', 'Piercing', 'Bludgeoning']) assert.equal(A.autoMitigationForType(t, mods), 'resist', t);
    assert.equal(A.autoMitigationForType('Fire', mods), 'normal');
    assert.equal(A.autoMitigationForType('Slashing', A.damageModsOf(world().entities.b)), 'normal');
  });
  test('no spellcasting', () => {
    const st = rage(world({ b: barbarian(5, { spellbook: [{ id: 'sp', name: 'Shield', level: 1 }] }) }));
    const r = A.prepareSpellCast(st, { casterId: 'b', spellId: 'sp', isDM: true });
    assert.equal(r.ok, false);
    assert.match(r.explanation, /cannot cast spells while raging/);
  });
  test('starting a rage ends concentration', () => {
    const st = rage(world({ b: barbarian(5, { concentratingOn: 'Bless' }) }));
    assert.equal(st.entities.b.concentratingOn ?? null, null);
    assert.match(st.chat.at(-1).text, /concentration on Bless ends/);
  });
});

describe('When a rage ends', () => {
  const next = (st) => A.reducer(st, { type: 'INIT_ADVANCE' });
  const say = (st) => st.chat.map(m => m.text).join('\n');
  test('at the end of a turn with no attack and no damage taken', () => {
    const st = next(rage(world({ combat: true })));
    assert.equal(raging(st), false);
    assert.match(say(st), /rage ends: they neither attacked nor took damage this turn/);
  });
  test('an attack keeps it going into the next round; a quiet turn after that ends it', () => {
    let st = hit(rage(world({ combat: true })));
    st = next(st);                                  // Brak's turn ends: he attacked
    assert.equal(raging(st), true, 'the rage ended despite an attack');
    st = next({ ...st, activeAttack: null });       // the orc's turn ends; Brak's begins
    st = next(st);                                  // Brak's turn ends quietly
    assert.equal(raging(st), false);
  });
  test('taking damage keeps it going', () => {
    let st = rage(world({ combat: true }));
    st = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: 'b', delta: -5, dmgType: 'Slashing' });
    st = next(st);
    assert.equal(raging(st), true);
  });
  test('after a minute', () => {
    let st = hit(rage(world({ combat: true })));
    st = { ...st, initiative: { ...st.initiative, round: 11 } };
    st = next(st);
    assert.equal(raging(st), false);
    assert.match(say(st), /a minute has passed/);
  });
  test('when the barbarian falls unconscious', () => {
    let st = hit(rage(world({ combat: true })));
    st = { ...st, entities: { ...st.entities, b: { ...st.entities.b, conditions: [...st.entities.b.conditions, 'Unconscious'] } } };
    assert.equal(A.autoMitigationForType('Slashing', A.damageModsOf(st.entities.b)), 'normal', 'an unconscious barbarian still resisted');
    st = next(st);
    assert.equal(raging(st), false);
  });
});

describe('Raw damage is mitigated on its way in', () => {
  const zone = (target, type, avg = true) => {
    let st = world();
    st.entities.t = { ...st.entities.t, ...target };
    st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z', casterId: 'b', spellName: 'Wall of Fire', mapId: 'm',
      trigger: 'enterArea', oncePerTurn: false, points: [[0, -50], [100, -50], [100, 50], [0, 50]],
      damage: { count: 5, sides: 8, flat: 0, type } } });
    st = A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z', entityId: 't', average: avg });
    return 80 - st.entities.t.hp.current;    // 5d8 averages 22
  };
  test('a zone: resistance halves, immunity cancels, vulnerability doubles', () => {
    assert.equal(zone({}, 'Fire'), 22);
    assert.equal(zone({ resist: ['fire'] }, 'Fire'), 11, 'a fire-resistant creature took the Wall of Fire in full');
    assert.equal(zone({ immune: ['fire'] }, 'Fire'), 0);
    assert.equal(zone({ vulnerable: ['fire'] }, 'Fire'), 44);
  });
  test('a raging barbarian in a slashing zone takes half', () => {
    let st = rage(world());
    st = A.reducer(st, { type: 'EFFECT_SCHEDULE', effect: { id: 'z', casterId: 't', spellName: 'Blade Barrier', mapId: 'm',
      trigger: 'enterArea', oncePerTurn: false, points: [[-50, -50], [50, -50], [50, 50], [-50, 50]],
      damage: { count: 6, sides: 10, flat: 0, type: 'Slashing' } } });
    const before = st.entities.b.hp.current;
    st = A.reducer(st, { type: 'EFFECT_FIRE', effectId: 'z', entityId: 'b', average: true });
    assert.equal(before - st.entities.b.hp.current, 16);    // 6d10 averages 33, halved
  });
  test('an ongoing tick on a creature immune to its type does nothing', () => {
    let st = world({ combat: true });
    st.entities.b = { ...st.entities.b, immune: ['poison'], tempEffects: [{ id: 'tp', name: 'Venom', turnsLeft: 3, tickDamage: 4, tickType: 'Poison', condition: '' }] };
    const before = st.entities.b.hp.current;
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.equal(st.entities.b.hp.current, before, 'a poison-immune creature took the poison tick');
  });
});
