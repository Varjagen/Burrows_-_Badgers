'use strict';
// ============================================================================
// ONE SPELL INSTANCE (v26.106, CONTRACT 11mx)
// ----------------------------------------------------------------------------
// Every lasting record one cast leaves carries the cast's transaction id as
// `instanceId`, and a concentrating caster records the instance it holds.
// Concentration ends that instance. This changes no behaviour: a session
// saved before (no instance ids anywhere) loads, keeps running mid-combat
// and ends concentration exactly as it did, which the old-save tests below
// show by running the same save with and without the ids.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { plain } = require('./load-app.js');
const HR = require('./load-app-render.js').loadRender();

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const ft = (n) => n * PX_PER_FOOT;
const SAVE = path.join(__dirname, 'fixtures', 'save-v26.104-mid-combat.json');
const loadSave = () => JSON.parse(fs.readFileSync(SAVE, 'utf8'));
const run = (st, actions) => actions.reduce((s, a) => reducer(s, a), st);

// the app's Math, seeded, so two runs of the same save roll the same dice
const CTX_MATH = HR.get('Math');
function seeded(seed, fn) {
  const orig = CTX_MATH.random;
  let a = seed >>> 0;
  CTX_MATH.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { CTX_MATH.random = orig; }
}
// the same state as a build without instances would hold it
function stripInstances(v) {
  if (Array.isArray(v)) return v.map(stripInstances);
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) if (k !== 'instanceId' && k !== 'concentrationInstanceId') out[k] = stripInstances(x);
  return out;
}
// what play shows: hit points, conditions, concentration, and which records
// exist (ids from uid() differ run to run, so chat is compared by text)
function table(s) {
  return plain({
    entities: Object.fromEntries(Object.values(s.entities).map(e => [e.id, { hp: e.hp?.current, conditions: [...(e.conditions || [])].sort(), conc: e.concentratingOn || null,
      temp: (e.tempEffects || []).map(t => `${t.name}:${t.turnsLeft}`) }])),
    hazards: Object.fromEntries(Object.entries(s.hazards || {}).map(([m, l]) => [m, (l || []).map(h => `${h.id}:${h.spell?.turnsLeft}`)])),
    scheduled: (s.scheduledEffects || []).map(e => e.id).sort(),
    fx: (s.activeSpellEffects || []).map(e => `${e.id}:${e.schedulerId || ''}`).sort(),
    mods: (s.rollModifiers || []).map(m => m.id).sort(),
    chat: (s.chat || []).map(c => c.text),
    turn: `${s.initiative.round}:${s.initiative.turn}`,
  });
}
const advance = (s, n) => { for (let i = 0; i < n; i++) s = reducer(s, { type: 'INIT_ADVANCE' }); return s; };
const recordCount = (r) => r.hazards.length + r.scheduledEffects.length + r.activeSpellEffects.length + r.rollModifiers.length + r.tempEffects.length;
const CASTERS = ['dru', 'sor', 'wiz', 'cle', 'war'];

describe('a session saved before spell instances', () => {
  const migrated = () => A.migrateState(loadSave());

  test('loads: each held concentration gets an instance, and its records are stamped with it', () => {
    const s = migrated();
    for (const id of CASTERS) assert.equal(s.entities[id].concentrationInstanceId, `inst_legacy_${id}`, id);
    for (const id of ['orc', 'gob1', 'gob2']) assert.equal(s.entities[id].concentrationInstanceId, undefined, id);
    const ids = (k) => plain(A.spellInstanceRecords(s, `inst_legacy_${k}`));
    assert.deepEqual(ids('dru').scheduledEffects, ['sch_moon']);
    assert.deepEqual(ids('sor').hazards, [{ mapId: 'm1', id: 'hzd_daggers' }]);
    assert.deepEqual(ids('wiz').activeSpellEffects, ['fx_hold']);
    assert.deepEqual(ids('war').activeSpellEffects, ['fx_sear']);
    assert.deepEqual(ids('cle').rollModifiers.sort(), ['mod_bless_dru', 'mod_bless_sor']);
    // what concentration does not hold is left without an instance
    assert.equal(s.hazards.m1.find(h => h.id === 'hzd_flame').instanceId, undefined);
    assert.equal(s.rollModifiers.find(m => m.id === 'mod_guidance').instanceId, undefined);
  });

  test('migrating twice changes nothing more', () => {
    const once = migrated();
    assert.deepEqual(table(A.migrateState(plain(once))), table(once));
    assert.deepEqual(plain(A.migrateState(plain(once)).entities), plain(once.entities));
  });

  test('keeps running mid-combat: three full rounds play out the same with and without instance ids', () => {
    const withIds = seeded(7, () => advance(migrated(), 24));
    const without = seeded(7, () => advance(stripInstances(plain(migrated())), 24));
    assert.deepEqual(table(withIds), table(without));
    // and the combat really ran: the Moonbeam area burned the goblin standing
    // in it, the old per-turn tick moved to the scheduler and fired, a
    // concentration check followed the damage, the poison ran out, and the
    // zone with a 3-round timer is gone
    const t = table(withIds);
    assert.ok(t.entities.gob1.hp < 60 - 2 * 2, `Moonbeam and poison hit the goblin: ${t.entities.gob1.hp}`);
    assert.ok(t.chat.includes('Moonbeam triggers on Goblin'));
    assert.ok(t.chat.includes('Searing Light triggers on Goblin Archer'), 'the old tick still fires, through the scheduler');
    assert.ok(t.chat.some(x => / (holds|loses) concentration /.test(x)), 'damage asked for concentration checks');
    assert.deepEqual(t.entities.gob1.temp, []);
    assert.equal(t.hazards.m1.some(h => h.startsWith('hzd_flame')), false, 'the 3-round zone ran out');
    assert.equal(t.turn, '5:1');
  });

  test('the old per-turn tick keeps its instance when it moves to the scheduler', () => {
    const s = seeded(7, () => advance(migrated(), 1));
    const moved = s.scheduledEffects.find(e => e.id === 'sched_fx_sear');
    assert.ok(moved, 'moved on the first turn change');
    assert.equal(moved.instanceId, 'inst_legacy_war');
    assert.deepEqual(plain(A.spellInstanceRecords(s, 'inst_legacy_war')).scheduledEffects, ['sched_fx_sear']);
  });

  for (const caster of CASTERS) {
    test(`dropping ${caster}'s concentration mid-combat ends its whole instance and nothing else`, () => {
      const s = seeded(11, () => advance(migrated(), 1));
      const inst = s.entities[caster].concentrationInstanceId;
      assert.ok(recordCount(A.spellInstanceRecords(s, inst)) > 0, 'the instance has records');
      const others = CASTERS.filter(c => c !== caster).map(c => [c, plain(A.spellInstanceRecords(s, `inst_legacy_${c}`))]);
      const out = reducer(s, { type: 'CONCENTRATION_END', id: caster });
      assert.equal(recordCount(A.spellInstanceRecords(out, inst)), 0, 'every record of the instance is gone');
      assert.equal(out.entities[caster].concentratingOn, null);
      assert.equal(out.entities[caster].concentrationInstanceId, undefined);
      for (const [c, recs] of others) assert.deepEqual(plain(A.spellInstanceRecords(out, `inst_legacy_${c}`)), recs, `${c}'s instance is untouched`);
      assert.ok(out.hazards.m1.some(h => h.id === 'hzd_flame'), 'a zone without concentration stays');
      assert.ok(out.rollModifiers.some(m => m.id === 'mod_guidance'), 'a modifier without concentration stays');
      if (caster === 'wiz') assert.deepEqual(plain(out.entities.orc.conditions), [], 'Hold Person ended: the orc is no longer paralysed');
      else assert.deepEqual(plain(out.entities.orc.conditions), ['Paralyzed']);
      // the same as ending it with no ids at all
      const old = reducer(stripInstances(plain(s)), { type: 'CONCENTRATION_END', id: caster });
      assert.deepEqual(table(out), table(old));
    });
  }

  test('a player is not sent instance ids', () => {
    const s = migrated();
    s.claims = { p1: { pc: 'dru', familiars: [], controlledPcs: [] } };
    const seen = JSON.stringify(plain(A.gatePlayerSnapshot(A.filterStateForPlayer(s, 'p1'), 'p1')));
    assert.ok(!seen.includes('inst_legacy_'), 'no instance id reaches the player');
    assert.ok(!seen.includes('concentrationInstanceId'));
  });
});

// ---- a cast made now -------------------------------------------------------
const S = (n, o = {}) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `no such spell: ${n}`);
  const { classes, subclasses, ...rest } = sp;
  return { ...rest, id: n, prepared: true, ...o };
};
const DAZZLE = { id: 'dazzle', name: 'Dazzle', level: 1, prepared: true, components: { verbal: false, somatic: false, material: false },
  range: 60, targetType: 'creature', targets: 1, dmg: { on: false }, heal: { on: false }, area: { shape: 'none', size: 0 },
  effect: { on: true, condition: 'Frightened', unavoidable: true, turns: 2 } };
const PC = () => ({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9, class: 'Cleric', classes: [{ class: 'Cleric', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 10, wis: 18, cha: 10 }, hp: { current: 50, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Holy Symbol', equipped: true, isFocus: true }], weapons: [], spellSlotsUsed: {}, tempEffects: [],
  spellbook: [S('Bless'), DAZZLE], size: 'Medium', economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null } });
const MON = (id, name, type = 'Monster') => ({ id, name, type, conditions: [], tempEffects: [], stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: 30, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {}, items: [], weapons: [], spellbook: [], economy: {}, level: 2 });
const world = () => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
  entities: { pc: PC(), a: MON('a', 'Tamsin', 'PC'), b: MON('b', 'Rook', 'PC'), g: MON('g', 'Goblin') },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: ft(5), y: 0, visible: true },
    tb: { id: 'tb', entityId: 'b', mapId: 'm', x: ft(10), y: 0, visible: true },
    tg: { id: 'tg', entityId: 'g', mapId: 'm', x: ft(20), y: 0, visible: true },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, castTransactions: {},
  initiative: { active: true, entries: [], turn: 0, round: 1 }, pendingAreaResolve: null,
});
const cast = (st, spellId, ids) => {
  const res = A.dmCastActions(st, { casterId: 'pc', spellId, parts: [{ targetIds: ids }] });
  assert.equal(res.ok, true, res.explanation);
  return { tx: res.transactionId, st: run(st, res.actions) };
};

describe('a cast made now', () => {
  test('Bless: the caster holds the cast\'s instance and every modifier carries it', () => {
    const { tx, st } = cast(world(), 'Bless', ['pc', 'a', 'b']);
    assert.ok(tx);
    assert.equal(st.entities.pc.concentratingOn, 'Bless');
    assert.equal(st.entities.pc.concentrationInstanceId, tx);
    const recs = plain(A.spellInstanceRecords(st, tx));
    assert.ok(recs.rollModifiers.length >= 3, `one modifier per target at least: ${recs.rollModifiers.length}`);
    assert.equal(recs.rollModifiers.length, st.rollModifiers.length, 'every modifier is in the instance');
    const out = reducer(st, { type: 'CONCENTRATION_END', id: 'pc' });
    assert.equal(recordCount(A.spellInstanceRecords(out, tx)), 0);
    assert.equal(out.rollModifiers.length, 0);
  });

  test('a timed condition records its instance on the creature', () => {
    const { tx, st } = cast(world(), 'dazzle', ['g']);
    assert.ok(st.entities.g.conditions.includes('Frightened'));
    const recs = plain(A.spellInstanceRecords(st, tx));
    assert.deepEqual(recs.tempEffects.map(t => t.entityId), ['g']);
    // a player sees the effect but not the id
    const seen = plain(A.filterStateForPlayer(st, 'p1'));
    assert.ok((seen.entities.g?.tempEffects || []).every(t => !('instanceId' in t)));
  });

  test('a second concentration replaces the first instance', () => {
    let { tx: first, st } = cast(world(), 'Bless', ['pc', 'a', 'b']);
    st = reducer(st, { type: 'CONCENTRATION_SET', casterId: 'pc', spellName: 'Other', instanceId: 'inst_other' });
    assert.equal(st.entities.pc.concentrationInstanceId, 'inst_other');
    assert.equal(recordCount(A.spellInstanceRecords(st, first)), 0, 'the first instance ended');
  });
});
