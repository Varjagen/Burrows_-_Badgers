'use strict';
// ============================================================================
// MODERNIZED BUILT-IN PRESETS (v9.75)
// ----------------------------------------------------------------------------
// All 152 built-in presets predated the structured systems: every one carried a
// scalar `speed` and free-text `abilities`, and NOT ONE had `speeds`, a
// `sizeCategory` or a `spellbook`. A creature's fly speed existed only if some
// runtime path happened to re-parse the English at spawn time - and the paths
// did not agree, so a summoned robin could not fly while a placed one could.
//
// `tools/enrich-presets.js` now does that reading ONCE at build time and writes
// canonical fields into game-data.js; the prose is untouched.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const G = require(path.join(__dirname, '..', 'game-data.js'));
const PRESETS = G.BUILTIN_TOKEN_PRESETS;
const byId = (id) => PRESETS.find(p => p.id === id);
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
// a preset whose entity satisfies a predicate, so the suite adapts to the data
const find = (pred, why) => {
  const p = PRESETS.find(x => pred(x.entity || {}));
  assert.ok(p, `no built-in preset ${why}`);
  return p;
};

// ============================================================================
describe('Phase 1: every preset has structured movement', () => {
  test('all 152 carry `speeds`', () => {
    const without = PRESETS.filter(p => !p.entity?.speeds);
    isEmpty(without.map(p => p.id), 'presets still without structured movement');
  });
  test('every one has a valid walk speed', () => {
    const bad = PRESETS.filter(p => !finite(p.entity.speeds?.walk) || p.entity.speeds.walk < 0);
    isEmpty(bad.map(p => p.id), 'presets with no usable walk speed');
  });
  test('the legacy scalar stays in step with speeds.walk', () => {
    const drift = PRESETS.filter(p =>
      p.entity.speed !== undefined && p.entity.speed !== p.entity.speeds.walk);
    isEmpty(drift.map(p => p.id), 'legacy `speed` has drifted from `speeds.walk`');
  });
  test('only supported movement keys are used', () => {
    const ok = new Set(['walk', 'climb', 'swim', 'fly', 'burrow', 'crawl', 'jump']);
    const bad = [];
    for (const p of PRESETS) {
      for (const k of Object.keys(p.entity.speeds || {})) if (!ok.has(k)) bad.push(`${p.id}.${k}`);
    }
    isEmpty(bad, 'unsupported movement keys');
  });
  test('a walking-only creature has just a walk speed', () => {
    const p = find(e => e.speeds && Object.keys(e.speeds).length === 1, 'with only a walk speed');
    assert.equal(Object.keys(p.entity.speeds).join(','), 'walk');
  });
  test('a FLYING creature has a usable fly speed', () => {
    const p = find(e => e.speeds?.fly > 0, 'that flies');
    assert.ok(p.entity.speeds.fly > 0);
  });
  test('and the movement system accepts it', () => {
    const p = find(e => e.speeds?.fly > 0, 'that flies');
    const modes = A.availableMoveModes(
      { entities: { x: { ...p.entity, id: 'x' } }, tokens: {}, maps: {}, currentMapId: 'm' }, 'x');
    const fly = modes.find(m => m.id === 'fly');
    assert.equal(fly.available, true, 'a flying creature cannot use its fly speed');
  });
  test('a SWIMMING creature has a swim speed', () => {
    const p = find(e => e.speeds?.swim > 0, 'that swims');
    assert.ok(p.entity.speeds.swim > 0);
  });
  test('a CLIMBING creature has a climb speed', () => {
    const p = find(e => e.speeds?.climb > 0, 'that climbs');
    assert.ok(p.entity.speeds.climb > 0);
  });
  test('the robin flies at 30 and walks at 10', () => {
    // the worked example from the brief
    assert.equal(JSON.stringify(byId('bnb:robin').entity.speeds),
      JSON.stringify({ walk: 10, fly: 30 }));
  });
  test('a good number of creatures have alternate movement', () => {
    const alt = PRESETS.filter(p => Object.keys(p.entity.speeds || {}).length > 1);
    assert.ok(alt.length >= 50, `only ${alt.length} presets have alternate speeds`);
  });
});

// ============================================================================
describe('Phase 1: sizes are structural', () => {
  test('sized presets use canonical values', () => {
    const ok = new Set(['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']);
    const bad = PRESETS.filter(p => p.entity.sizeCategory && !ok.has(p.entity.sizeCategory));
    isEmpty(bad.map(p => p.id), 'invalid size categories');
  });
  test('a NON-Medium creature exists and is recorded', () => {
    const p = find(e => e.sizeCategory && e.sizeCategory !== 'Medium', 'of a non-Medium size');
    assert.notEqual(p.entity.sizeCategory, 'Medium');
  });
  test('the size drives the map footprint', () => {
    const p = find(e => e.sizeCategory === 'Large', 'that is Large');
    assert.equal(A.creatureSizeFt(p.entity), 10, 'a Large creature does not occupy 10 ft');
  });
  test('"Carrying Capacity: 1 Small creature" does not mislabel the carrier', () => {
    // the trap: that phrase describes the LOAD, not the creature
    const carriers = PRESETS.filter(p => /Carrying Capacity: 1 Small/i.test(p.entity.abilities || ''));
    for (const c of carriers) {
      if (c.entity.sizeCategory) {
        assert.notEqual(c.entity.sizeCategory, 'Small',
          `${c.id} was sized from its carrying capacity`);
      }
    }
  });
});

// ============================================================================
describe('Phase 2: attacks are structured weapons', () => {
  test('a natural-attack monster exposes structured weapons', () => {
    const p = byId('bnb:robin');
    assert.ok((p.entity.weapons || []).length, 'the robin has no structured attack');
    assert.equal(p.entity.weapons[0].name, 'Dive Peck');
  });
  test('with a to-hit, a range and typed damage', () => {
    const atk = byId('bnb:robin').entity.weapons[0].attacks[0];
    assert.equal(atk.toHit, 4);
    assert.equal(atk.range, 5);
    assert.equal(atk.damage[0].count, 1);
    assert.equal(atk.damage[0].sides, 4);
    assert.match(atk.damage[0].type, /Piercing/i);
  });
  test('ids are DETERMINISTIC, not random', () => {
    const w = byId('bnb:robin').entity.weapons[0];
    assert.equal(w.id, 'wpn_bnb_robin_dive_peck');
    assert.equal(w.attacks[0].id, 'atk_bnb_robin_dive_peck');
  });
  test('no built-in id looks generated', () => {
    const bad = [];
    for (const p of PRESETS) {
      for (const w of (p.entity.weapons || [])) {
        if (/^wpn_[a-z0-9]{10,}$/.test(w.id)) bad.push(`${p.id}: ${w.id}`);
      }
    }
    isEmpty(bad, 'randomly generated weapon ids in built-in data');
  });
  test('weapon ids are unique within a creature', () => {
    const bad = [];
    for (const p of PRESETS) {
      const ids = (p.entity.weapons || []).map(w => w.id);
      if (new Set(ids).size !== ids.length) bad.push(p.id);
    }
    isEmpty(bad, 'duplicate weapon ids');
  });
  test('attack ids are unique within a creature', () => {
    const bad = [];
    for (const p of PRESETS) {
      const ids = (p.entity.weapons || []).flatMap(w => (w.attacks || []).map(a => a.id));
      if (new Set(ids).size !== ids.length) bad.push(p.id);
    }
    isEmpty(bad, 'duplicate attack ids');
  });
  test('a creature with MULTIPLE attacks keeps them all', () => {
    const p = find(e => (e.weapons || []).length > 1
      || (e.weapons || [])[0]?.attacks?.length > 1, 'with more than one attack');
    const n = (p.entity.weapons || []).reduce((a, w) => a + (w.attacks || []).length, 0);
    assert.ok(n > 1, `${p.id} has only ${n} attack(s)`);
  });
  test('a good proportion of attacking creatures were converted', () => {
    const withWeapons = PRESETS.filter(p => (p.entity.weapons || []).length);
    assert.ok(withWeapons.length >= 60, `only ${withWeapons.length} presets have weapons`);
  });
  test('the structured weapon is usable by the combat system', () => {
    const p = byId('bnb:robin');
    const e = { ...p.entity, id: 'r', name: 'Robin', conditions: [], level: 1,
      economy: { action: false, attacksMade: 0, actionTaken: null }, items: [] };
    const opts = A.attackOptionsFor(
      { entities: { r: e }, tokens: {}, maps: {}, currentMapId: 'm', blockZones: {}, rollModifiers: [] },
      { attackerId: 'r', isDM: true });
    assert.ok(opts.some(o => /Dive Peck/i.test(o.name || '')),
      'the structured attack is not offered by the attack UI');
  });
});

// ============================================================================
describe('Phase 3: the shared spell library', () => {
  test('every built-in spellbook entry resolves to STANDARD_SPELLS', () => {
    const known = new Set(A.STANDARD_SPELLS.map(s => s.name));
    const bad = [];
    for (const p of PRESETS) {
      for (const sp of (p.entity.spellbook || [])) {
        if (!known.has(sp.name)) bad.push(`${p.id}: ${sp.name}`);
      }
    }
    isEmpty(bad, 'spells that do not exist in the shared library');
  });
  test('no preset carries a private copy of a standard spell', () => {
    // a spellbook entry must be derived from the library, not hand-written
    const known = new Map(A.STANDARD_SPELLS.map(s => [s.name, s]));
    for (const p of PRESETS) {
      for (const sp of (p.entity.spellbook || [])) {
        const std = known.get(sp.name);
        if (std) assert.equal(sp.level, std.level, `${p.id}: ${sp.name} has a divergent level`);
      }
    }
  });
  test('a casting ability, where present, is valid', () => {
    const ok = new Set(['str', 'dex', 'con', 'int', 'wis', 'cha']);
    const bad = PRESETS.filter(p => p.entity.spellcastingAbility
      && !ok.has(String(p.entity.spellcastingAbility).toLowerCase()));
    isEmpty(bad.map(p => p.id), 'invalid casting abilities');
  });
});

// ============================================================================
describe('Spawn paths agree', () => {
  const spawn = (p) => A.makeEntity({ ...p.entity });
  const summon = (p) => A.makeEntity({
    ...A.summonEntityTemplate({ source: 'preset', presetId: p.id }, {}) });

  test('normal creation keeps the structured movement', () => {
    const e = spawn(byId('bnb:robin'));
    assert.equal(JSON.stringify(e.speeds), JSON.stringify({ walk: 10, fly: 30 }),
      'makeEntity discarded the preset movement');
  });
  test('a SUMMON of the same preset gets the same movement', () => {
    const p = byId('bnb:robin');
    // compare VALUES: objects crossing the sandbox realm are not
    // reference-equal, so `deepEqual` fails on identical data
    assert.equal(JSON.stringify(summon(p).speeds), JSON.stringify(spawn(p).speeds),
      'a summoned creature has different movement from a placed one');
  });
  test('and the same weapons', () => {
    const p = byId('bnb:robin');
    assert.equal(
      (summon(p).weapons || []).map(w => w.id).join(','),
      (spawn(p).weapons || []).map(w => w.id).join(','));
  });
  test('and the same size', () => {
    const p = find(e => e.sizeCategory, 'with a size');
    assert.equal(summon(p).sizeCategory, spawn(p).sizeCategory);
  });
  test('every preset spawns identically both ways', () => {
    const bad = [];
    for (const p of PRESETS) {
      const a = spawn(p), b = summon(p);
      if (JSON.stringify(a.speeds) !== JSON.stringify(b.speeds)) bad.push(`${p.id} speeds`);
      if ((a.weapons || []).length !== (b.weapons || []).length) bad.push(`${p.id} weapons`);
    }
    isEmpty(bad, 'presets whose two spawn paths disagree');
  });
  test('`makeEntity` does not overwrite a known size with its default', () => {
    const p = find(e => e.sizeCategory && e.sizeCategory !== 'Medium', 'of a non-Medium size');
    assert.equal(spawn(p).sizeCategory, p.entity.sizeCategory,
      'the Medium default clobbered a known creature size');
  });
});

// ============================================================================
describe('The prose survives', () => {
  test('descriptive stat blocks are still present', () => {
    const withText = PRESETS.filter(p => (p.entity.abilities || '').trim());
    assert.ok(withText.length >= 85, `only ${withText.length} presets kept their stat block`);
  });
  test('the robin still describes its Dive Peck in words', () => {
    assert.match(byId('bnb:robin').entity.abilities, /Dive Peck/);
  });
  test('and its speed line', () => {
    assert.match(byId('bnb:robin').entity.abilities, /Speed:.*Fly 30/i);
  });
  test('notes and player descriptions are untouched', () => {
    const withNotes = PRESETS.filter(p => (p.entity.notes || '').trim());
    assert.ok(withNotes.length > 0, 'notes were stripped');
  });
});

// ============================================================================
describe('The tooling', () => {
  const tool = (n) => fs.readFileSync(path.join(__dirname, '..', 'tools', n), 'utf8');

  test('the enrichment pipeline exists', () => {
    assert.ok(tool('enrich-presets.js').length > 500);
  });
  test('it reuses the app\u2019s own parsers rather than reimplementing them', () => {
    const t = tool('enrich-presets.js');
    assert.match(t, /A\.deriveSpeeds/, 'movement parsing was reimplemented');
    assert.match(t, /A\.parseAttacksFromAbilities/, 'attack parsing was reimplemented');
    assert.match(t, /A\.WEAPON_PRESETS/, 'the shared weapon library is not consulted');
    assert.match(t, /A\.STANDARD_SPELLS/, 'the shared spell library is not consulted');
  });
  test('it assigns deterministic ids', () => {
    const t = tool('enrich-presets.js');
    assert.equal(/uid\(/.test(t), false, 'the build generates random ids');
  });
  test('it reports what it cannot convert', () => {
    assert.match(tool('enrich-presets.js'), /unconverted/);
  });
  test('an override layer exists for what parsing cannot know', () => {
    assert.ok(tool('preset-overrides.js').length > 0);
  });
  test('the validator exists and is wired into pretest', () => {
    assert.ok(tool('validate-presets.js').length > 500);
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(pkg.scripts.pretest, /validate-presets/,
      'preset validation does not run in the pipeline');
  });
  test('the generated block is marked as generated', () => {
    const gd = fs.readFileSync(path.join(__dirname, '..', 'game-data.js'), 'utf8');
    assert.match(gd, /GENERATED by tools\/enrich-presets\.js - DO NOT EDIT BY HAND/);
  });
  test('and appears exactly once, so the build is idempotent', () => {
    const gd = fs.readFileSync(path.join(__dirname, '..', 'game-data.js'), 'utf8');
    assert.equal((gd.match(/var PRESET_MECHANICS/g) || []).length, 1,
      'repeated runs append duplicate blocks');
  });
});
