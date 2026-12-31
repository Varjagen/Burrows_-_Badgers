'use strict';
// ============================================================================
// SPELL SCHEMA v3 (v26.107, CONTRACT 11my)
// ----------------------------------------------------------------------------
// A spell is written as blocks (casting, targeting, areas, resolution, a list
// of effects) in spell-schema.js. Until each part of the engine reads the
// blocks, they are compiled into the flat fields it reads today, and a stored
// record carries both. These tests hold:
//   - an older record converts EXACTLY: compiling it gives the old record back;
//   - the 52 built-ins, now written as v3, compile to the v26.106 library;
//   - a session saved by v26.106 loads with every spell converted, and each
//     spell casts as it did before;
//   - a malformed spell is refused from an imported session and from a
//     player's request, and the Import spells door brings homebrew in.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { plain } = require('./load-app.js');
const HR = require('./load-app-render.js').loadRender();
const SCHEMA = require('../spell-schema.js');
const G = require('../game-data.js');

const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const J = (v) => JSON.parse(JSON.stringify(v));
const FIX = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
const OLD_LIBRARY = FIX('standard-spells-v26.106.json');          // the 52 SRD built-ins as v26.106 shipped them
const OLD_SAVE = () => FIX('save-v26.106-spellbooks.json');
// v26.154: one record for both rulesets (Spell plan PR 10a, 11ot)
const SHARED_V26_154 = ['Fire Bolt', 'Ray of Frost', 'Eldritch Blast', 'Sacred Flame', 'Magic Missile', 'Shield', 'Burning Hands',
  'Thunderwave', 'Fog Cloud', 'Faerie Fire', 'Guiding Bolt', 'Mage Armor',
  // v26.155: and four 2nd level built-ins (Spell plan PR 10b, 11ou)
  'Darkness', 'Misty Step', 'Scorching Ray', 'Web',
  // v26.156: and three 3rd level built-ins (Spell plan PR 10c, 11ov)
  'Fireball', 'Haste', 'Lightning Bolt'];
const NON_SRD = ['Toll the Dead', 'Create Bonfire', 'Chromatic Orb', 'Witch Bolt'];
const without = (o, ...keys) => { const c = J(o); for (const k of keys) delete c[k]; return c; };
// v26.110: the deliberate changes to five built-ins, written out here so the
// test does not take them from the code it checks (CONTRACT 11nb)
const UPGRADED_V26_110 = (rec) => {
  const r = J(rec);
  if (r.humanoidOnly === true) { r.targetRestriction = r.targetRestriction || 'humanoid'; delete r.humanoidOnly; }
  if (r.casterChoosesExempt === true && r.area) { r.area = { exempt: { choose: 'any' }, ...r.area }; delete r.casterChoosesExempt; }
  if (r.name === 'Cloudkill' && r.area?.shape === 'sphere' && r.area.size === 20) r.area.drift = { ft: 10, away: 'caster' };
  if (r.name === 'Wall of Fire' && r.area?.shape === 'line' && r.area.size === 60) r.area.alternatives = [{ shape: 'ring', size: 10, width: 1, height: 20 }];
  if (r.name === 'Blight' && r.targetExcludeTypes === undefined) r.targetExcludeTypes = ['undead', 'construct'];
  if (r.name === 'Blight' && r.plantRider === undefined) r.plantRider = true;
  // v26.139: Delayed Blast Fireball has no growth cap in either SRD (11oe)
  if (r.name === 'Delayed Blast Fireball' && r.delayedBlast && r.delayedBlast.maxDice === 24) {
    r.delayedBlast = { ...r.delayedBlast }; delete r.delayedBlast.maxDice;
  }
  // v26.137: Haste's lethargy, which its overlay now leaves behind (CONTRACT 11oc)
  if (r.name === 'Haste' && r.grantsBonus && r.grantsBonus.whenEnds === undefined) {
    r.grantsBonus = { ...r.grantsBonus, whenEnds: { condition: 'Incapacitated', speedMultiplier: 0, turns: 1, label: 'Haste lethargy' } };
  }
  // v26.140: the riders the engine now applies, and Shocking Grasp's metal
  // armour clause as a GM step (CONTRACT 11of)
  if (r.name === 'Shocking Grasp' && r.riders === undefined) { r.riders = [{ on: 'hit', effect: 'noReactions' }]; r.metalAdvantage = true; }
  if (r.name === 'Disintegrate' && r.riders === undefined) r.riders = [{ on: 'zeroHp', effect: 'disintegrate' }];
  if (r.name === 'Finger of Death' && r.riders === undefined) r.riders = [{ on: 'kill', effect: 'riseAsZombie', creatureType: 'humanoid', presetId: 'builtin:zombie' }];
  // v26.145: Thunderwave's push (CONTRACT 11ok)
  if (r.name === 'Thunderwave' && r.riders === undefined) r.riders = [{ on: 'fail', effect: 'push', distanceFt: 10 }];
  // v26.142: Produce Flame is held until hurled (CONTRACT 11oh)
  if (r.name === 'Produce Flame' && r.heldAction === undefined) r.heldAction = { label: 'Hurl the flame', verb: 'hurls', rangeFt: 30, minutes: 10, endsOnUse: true, sameTurnFree: true };
  // v26.148: light, the zones' clauses, and Wall of Fire's half on the save
  // (SRD 5.1), which the record had as none (CONTRACT 11on)
  if (r.name === 'Produce Flame' && r.light === undefined) r.light = { on: 'caster', brightFt: 10, dimFt: 20 };
  if (r.name === 'Faerie Fire' && r.light === undefined) r.light = { on: 'affected', dimFt: 10 };
  if (r.name === 'Moonbeam' && r.area && r.area.light === undefined) { r.area = { ...r.area, light: { dimFt: 5 } }; delete r.effectSchedule; }
  if (r.name === 'Spirit Guardians') delete r.effectSchedule;
  if (r.name === 'Wall of Fire' && r.area && r.area.noSave === undefined) {
    r.area = { ...r.area, noSave: true, damagingSideFt: 10 };
    if (r.dmg && r.dmg.save) r.dmg = { ...r.dmg, save: { ...r.dmg.save, half: true } };
  }
  return r;
};
const roundTrips = (rec) => SCHEMA.spellJsonEqual(without(SCHEMA.compileSpellV3(SCHEMA.spellV3FromV2(rec)), 'schemaVersion'), without(rec, 'schemaVersion'));

// the app's Math, seeded, so a cast before and after migration rolls the same dice
const CTX_MATH = HR.get('Math');
function seeded(seed, fn) {
  const orig = CTX_MATH.random;
  let a = seed >>> 0;
  CTX_MATH.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { CTX_MATH.random = orig; }
}

describe('An older record converts exactly', () => {
  test('every built-in as v26.106 shipped it, and as a spellbook copy of it', () => {
    for (const rec of OLD_LIBRARY) {
      assert.ok(roundTrips(rec), `${rec.name}: the library record`);
      const copy = J(HR.get('newSpell')());
      assert.ok(roundTrips({ ...copy, ...rec, id: 'x' }), `${rec.name}: a spellbook copy`);
    }
  });
  test('every spell of a v26.106 save: library copies, a pre-schema copy, homebrew, the four non-SRD', () => {
    const save = OLD_SAVE();
    const all = Object.values(save.entities).flatMap(e => e.spellbook || []);
    assert.equal(all.length, 18);
    for (const rec of all) assert.ok(roundTrips(rec), rec.name);
  });
  test('the spell form\'s blank spell, and records with odd or unknown fields', () => {
    const odd = [
      J(HR.get('newSpell')()),
      { name: 'Bare' },
      { name: 'Unknown fields', level: 1, myHouseRule: { x: 1 }, tags: ['a', 'b'] },
      { name: 'Switched off', dmg: { on: false, parts: [{ count: 9, sides: 9 }], toHit: true }, effect: { on: false, condition: 'Prone' }, area: { shape: 'none', size: 0, linger: true } },
      { name: 'Lingering', area: { shape: 'sphere', size: 10, linger: true, turns: 3 }, dmg: { on: true, parts: [] }, scaling: { sizePerSlot: 5, note: 'n' } },
      { name: 'Movable, no area', movableByAction: true, moveRangeFt: 30 },
    ];
    for (const rec of odd) assert.ok(roundTrips(rec), rec.name);
  });
  test('converting what a v3 record compiles to gives the same v3 record', () => {
    // v26.154: a plain step for the GM (a text effect with no field behind
    // it, as the spell editor writes one) has no older form: it lives in the
    // v3 record only, and goes to the GM when cast (Spell plan PR 10a, 11ot)
    const noGmSteps = (v3) => ({ ...v3, effects: v3.effects.filter(e => !(e.kind === 'text' && !e.legacy)) });
    for (const v3 of G.SPELL_LIBRARY) assert.ok(SCHEMA.spellJsonEqual(SCHEMA.spellV3FromV2(SCHEMA.compileSpellV3(v3)), noGmSteps(v3)), v3.name);
  });
  test('a field the engine does not act on becomes a step for the GM, holding the old value', () => {
    const v3 = SCHEMA.spellV3FromV2({ name: 'Odd', humanoidOnly: true, myHouseRule: 3 });
    const texts = v3.effects.filter(e => e.kind === 'text');
    assert.deepEqual(J(texts.map(t => Object.keys(t.legacy)[0])), ['humanoidOnly', 'myHouseRule']);
    assert.match(texts[0].text, /humanoid/i);
    assert.match(texts[1].text, /myHouseRule: 3/);
  });
});

describe('The built-ins are written in v3', () => {
  const LIB = A.STANDARD_SPELLS;
  // v26.154: the 52 are still the first 52, each as it was (12 now one
  // record for both rulesets); Spell plan PR 10a adds the cantrips and 1st
  // level spells of both SRDs after them. Chromatic Orb is in SRD 5.2.1, so
  // it is back as a 2024 record only (11ot)
  test('the 52 SRD 5.1 spells, then the SRD records of PR 10a; the four not in SRD 5.1 have not come back as 2014', () => {
    assert.equal(LIB.length, G.SPELL_LIBRARY.length);
    assert.deepEqual(J(LIB.slice(0, 52).map(s => s.name)).sort(), OLD_LIBRARY.map(s => s.name).sort());
    const ed = (s) => s.edition || s.rulesVersion;
    for (const n of NON_SRD) assert.equal(G.SPELL_LIBRARY.some(s => s.name === n && ed(s) !== '2024'), false, `${n} is still built in`);
    assert.deepEqual(G.SPELL_LIBRARY.filter(s => NON_SRD.includes(s.name)).map(s => `${s.name}:${s.source}`), ['Chromatic Orb:srd-5.2.1']);
    for (const s of G.SPELL_LIBRARY.slice(52)) assert.ok(['srd-5.1', 'srd-5.2.1', 'srd-both'].includes(s.source) || ed(s) === '2014', `${s.name}: an SRD source`);
  });
  test('each is authored as blocks only, and the library record is compiled from them', () => {
    for (const v3 of G.SPELL_LIBRARY) {
      assert.equal(v3.schemaVersion, 3);
      for (const k of ['dmg', 'effect', 'heal', 'area', 'castingTime', 'targetType']) assert.equal(k in v3, false, `${v3.name} still carries ${k}`);
      assert.equal(v3.form, undefined, `${v3.name} needs no switched-off form values`);
    }
    for (const rec of LIB) assert.equal(SCHEMA.spellRecordConsistent(rec), true, rec.name);
  });
  test('each compiles to the v26.106 record; the only differences are switched-off blocks, as listed', () => {
    // dropped from the built-ins because they say "off" and nothing else: the
    // record a spellbook copy gets (`spellFromLibrary`) is identical either way
    const DROPPED = { 'Fog Cloud': ['dmg', 'effect'], Darkness: ['dmg', 'effect'], Grease: ['dmg'], Entangle: ['dmg'],
      'Mage Armor': ['scaling'], Bane: ['dmg'], Sleep: ['dmg'], 'Hold Person': ['dmg'], Web: ['dmg'], Aid: ['heal'],
      'Misty Step': ['_comment_v25_6'] };
    for (const old0 of OLD_LIBRARY) {
      // v26.110: five built-ins changed on purpose (CONTRACT 11nb)
      const old = UPGRADED_V26_110(old0);
      // v26.154: 12 of them are one record for both rulesets now, which is
      // all that changed in them (11ot)
      const now = without(SCHEMA.spellRuntimeOf(J(LIB.find(s => s.name === old.name))), 'edition', 'source');
      const expected = without(old, 'schemaVersion', ...(DROPPED[old.name] || []));
      assert.deepEqual(without(now, 'schemaVersion'), expected, old.name);
      for (const k of (DROPPED[old.name] || [])) if (k !== '_comment_v25_6') {
        assert.ok(old[k] && (old[k].on === false || !Object.keys(old[k]).length), `${old.name}.${k} was not a switched-off block`);
      }
      // and the spellbook copy is the same record as before
      const copy = A.spellFromLibrary(LIB.find(s => s.name === old.name));
      assert.equal(copy.edition, SHARED_V26_154.includes(old.name) ? 'shared' : undefined, `${old.name}: the copy's edition`);
      const copyNow = without(SCHEMA.spellRuntimeOf(J(copy)), 'id', 'schemaVersion', '_comment_v25_6', 'edition');
      const base = J(HR.get('newSpell')());
      const copyThen = { ...base, ...old };
      for (const k of ['dmg', 'heal', 'effect', 'area', 'summon', 'scaling']) copyThen[k] = { ...base[k], ...(old[k] || {}) };
      if (old.dmg?.save) copyThen.dmg.save = { ...base.dmg.save, ...old.dmg.save };
      assert.deepEqual(copyNow, without(J(copyThen), 'id', 'schemaVersion', '_comment_v25_6'), `${old.name}: spellbook copy`);
    }
  });
  test('the clauses the engine does not act on are GM steps, spell by spell', () => {
    const steps = {};
    // v26.154: the 52 of v26.106; the records of Spell plan PR 10a are
    // checked in tests/srd-spells-text.test.js (11ot)
    for (const v3 of G.SPELL_LIBRARY.slice(0, 52)) {
      const t = v3.effects.filter(e => e.kind === 'text').map(e => Object.keys(e.legacy)[0]);
      if (t.length) steps[v3.name] = t;
    }
    assert.deepEqual(steps, {
      Shield: ['grantsBonus'], Guidance: ['grantsBonus'], Haste: ['grantsBonus'],
      Counterspell: ['interrupt'], 'Dispel Magic': ['interrupt'], 'Magic Missile': ['concentrationRule'],
      'Hold Person': ['repeatSave'],
      Web: ['effectSchedule', 'difficultTerrain', 'lightlyObscured', 'requiresAnchors', 'flammable'],
      Aid: ['hpMaxBonus'], 'Spirit Guardians': ['halvesSpeed'],
      'Vampiric Touch': ['repeatableWhileConcentrating'], 'Delayed Blast Fireball': ['delayedBlast'],
      Blight: ['plantRider'], 'Shocking Grasp': ['riders', 'metalAdvantage'],
      Disintegrate: ['riders'], 'Finger of Death': ['riders'], 'Produce Flame': ['heldAction', 'light'], 'Faerie Fire': ['light'],
      Thunderwave: ['riders'],
    });
  });
});

describe('A session saved by v26.106 loads', () => {
  const loaded = () => A.migrateState(OLD_SAVE());
  test('every spell is stored as v3, and nothing it held is lost', () => {
    const raw = OLD_SAVE();
    const s = loaded();
    for (const [id, e] of Object.entries(raw.entities)) {
      (e.spellbook || []).forEach((old, i) => {
        const now = s.entities[id].spellbook[i];
        assert.equal(SCHEMA.spellIsV3(now), true, `${old.name} is not v3`);
        assert.equal(SCHEMA.spellRecordConsistent(now), true, `${old.name}: blocks and fields disagree`);
        assert.equal(now.id, old.id, `${old.name} kept its id`);
        // every field the old record had is still there with its value; the
        // records from before the spell schema gain the fields it fills, and
        // an old area is corrected by v26.95's migration as before (11mm)
        const rt = SCHEMA.spellRuntimeOf(J(now));
        for (const [k, v] of Object.entries(old)) if (k !== 'schemaVersion') {
          if (k === 'components' || k === 'castingTime') continue;   // filled in place, below
          if (k === 'area' && A.SPELL_AREA_CORRECTIONS[String(old.name).toLowerCase()]) continue;
          // v26.110: what a clause became, checked below (CONTRACT 11nb)
          const up = UPGRADED_V26_110(J(old));
          if (!(k in up)) continue;
          assert.deepEqual(rt[k], J(up[k]), `${old.name}.${k}`);
        }
        for (const [k, v] of Object.entries(old.components || {})) assert.deepEqual(rt.components[k], v, `${old.name}.components.${k}`);
      });
    }
  });
  test('loading again changes nothing', () => {
    const once = loaded();
    const twice = A.migrateState(J(once));
    for (const id of Object.keys(once.entities)) assert.deepEqual(J(twice.entities[id].spellbook), J(once.entities[id].spellbook), id);
  });
  test('the four non-SRD spells stay in the spellbook that held them', () => {
    const s = loaded();
    assert.deepEqual(J(s.entities.war.spellbook.map(x => x.name)), NON_SRD);
    const bonfire = s.entities.war.spellbook.find(x => x.name === 'Create Bonfire');
    assert.equal(bonfire.area.shape, 'cube', 'its 5 ft cube (CONTRACT 11mm) is kept');
    assert.equal(bonfire.area.size, 5);
    assert.equal(bonfire.areas[0].shape, 'cube');
    assert.equal(s.entities.war.spellbook.find(x => x.name === 'Witch Bolt').duration, 'startTurn');
  });
  test('a copy from before the spell schema gains the metadata the library knows', () => {
    const tw = loaded().entities.wiz.spellbook.find(x => x.name === 'Thunderwave');
    assert.equal(tw.castingTime.type, 'action');
    assert.equal(tw.components.verbal, true, 'from the library');
    assert.deepEqual(J(tw.classes), ['Bard', 'Druid', 'Sorcerer', 'Wizard']);
    assert.equal(tw.targetType, 'area');
  });

  // Cast each spell from the loaded session, and from the same session with
  // that caster's spellbook put back as v26.106 stored it: same dice, same
  // outcome.
  const castBoth = (casterId, spellName, ids, seed) => {
    const conv = loaded();
    const old = loaded();
    old.entities[casterId] = { ...old.entities[casterId], spellbook: OLD_SAVE().entities[casterId].spellbook };
    const run = (st) => seeded(seed, () => {
      const sp = st.entities[casterId].spellbook.find(x => x.name === spellName);
      const res = A.dmCastActions(st, { casterId, spellId: sp.id, parts: [{ targetIds: ids }] });
      assert.equal(res.ok, true, `${spellName}: ${res.explanation}`);
      return res.actions.reduce((s, a) => A.reducer(s, a), st);
    });
    const a = run(conv), b = run(old);
    const view = (st) => J({ hp: Object.fromEntries(Object.values(st.entities).map(e => [e.id, e.hp?.current])),
      conds: Object.fromEntries(Object.values(st.entities).map(e => [e.id, [...(e.conditions || [])].sort()])),
      slots: st.entities[casterId].spellSlotsUsed, conc: st.entities[casterId].concentratingOn || null,
      attack: st.activeAttack ? { t: st.activeAttack.targetId, toHit: st.activeAttack.toHit, comps: st.activeAttack.components, save: st.activeAttack.effect?.save || null } : null,
      mods: (st.rollModifiers || []).map(m => [m.targetId, m.sourceName]),
      chat: (st.chat || []).map(m => m.text) });
    return { conv: view(a), old: view(b) };
  };
  const CASTS = [
    ['wiz', 'Fire Bolt', ['g1']], ['wiz', 'Magic Missile', ['g1', 'g2', 'g1']], ['wiz', 'Hold Person', ['g1']],
    ['wiz', 'Thunderwave', ['g1']], ['cle', 'Cure Wounds', ['ally']], ['cle', 'Bless', ['cle', 'ally']],
    ['cle', 'Ember Lash', ['g1']], ['cle', 'Gloom Ward', ['g2']], ['cle', 'Hearthsong', ['ally']],
    ['war', 'Toll the Dead', ['g1']], ['war', 'Chromatic Orb', ['g2']], ['war', 'Witch Bolt', ['g1']],
  ];
  for (const [who, name, ids] of CASTS) {
    test(`${name} casts as it did before`, () => {
      for (const seed of [1, 2, 3]) {
        const { conv, old } = castBoth(who, name, ids, seed);
        assert.deepEqual(conv, old, `${name}, dice ${seed}`);
      }
    });
  }
});

describe('A malformed spell is refused', () => {
  const MALFORMED = [
    ['damage parts that are not a list', { name: 'Bad Dice', dmg: { on: true, parts: 'lots' } }],
    ['a die with a thousand sides', { name: 'Huge', dmg: { on: true, parts: [{ count: 1, sides: 1000 }] } }],
    ['a level of 12', { name: 'Epic', level: 12 }],
    ['no name', { level: 1 }],
    ['an effect of an unknown kind', { ...SCHEMA.spellRecordFromV2({ name: 'Odd' }), effects: [{ kind: 'meteor' }] }],
    ['a router nobody knows', { name: 'Routed', customResolution: 'make-it-so' }],
    ['not an object', 'Fireball'],
  ];
  const session = (spell) => { const s = OLD_SAVE(); s.entities.cle.spellbook = [...s.entities.cle.spellbook, spell]; return s; };
  test('a v26.106 session imports', () => {
    assert.deepEqual(J(A.validateSessionImport(OLD_SAVE())), { ok: true });
  });
  for (const [what, spell] of MALFORMED) {
    test(`an imported session: ${what}`, () => {
      const r = A.validateSessionImport(session(spell));
      assert.equal(r.ok, false);
      assert.match(r.reason, /a spell of "Tamsin" is malformed/);
    });
    test(`a player's spellbook: ${what}`, () => {
      const pc = OLD_SAVE().entities.cle;
      const r = A.filterPlayerPatch({ spellbook: [...pc.spellbook, spell], name: 'Tamsin II' }, { isDM: false, owns: true, sheetMode: 'edit' });
      assert.equal('spellbook' in r.allowed, false, 'the spellbook was stored');
      assert.equal(r.refused[0].field, 'spellbook');
      assert.match(r.refused[0].reason, /malformed/);
      assert.equal(r.allowed.name, 'Tamsin II', 'the rest of the patch still applies');
    });
  }
  test('a player\'s good spellbook, old-format or v3, is allowed', () => {
    const pc = OLD_SAVE().entities.cle;
    const r = A.filterPlayerPatch({ spellbook: pc.spellbook }, { isDM: false, owns: true, sheetMode: 'edit' });
    assert.ok('spellbook' in r.allowed);
    const r3 = A.filterPlayerPatch({ spellbook: A.migrateState(OLD_SAVE()).entities.cle.spellbook }, { isDM: false, owns: true, sheetMode: 'edit' });
    assert.ok('spellbook' in r3.allowed);
  });
  test('a saved session holding one still loads: the spell is kept as it was', () => {
    const bad = { name: 'Bad Dice', dmg: { on: true, parts: 'lots' } };
    const s = A.migrateState(session(bad));
    assert.deepEqual(J(s.entities.cle.spellbook.at(-1)), bad);
  });
});

describe('The stored record follows an edit', () => {
  test('editing a compiled field (the spell form does) rebuilds the blocks from it', () => {
    let s = A.migrateState(OLD_SAVE());
    const book = J(s.entities.cle.spellbook);
    const lash = book.find(x => x.name === 'Ember Lash');
    lash.dmg.parts[0].count = 5;
    s = A.reducer(s, { type: 'ENTITY_PATCH', id: 'cle', patch: { spellbook: book } });
    const now = s.entities.cle.spellbook.find(x => x.name === 'Ember Lash');
    assert.equal(SCHEMA.spellRecordConsistent(now), true);
    assert.equal(now.effects.find(e => e.kind === 'damage').parts[0].count, 5);
    assert.equal(now.dmg.parts[0].count, 5);
  });
  test('a creature added to the table has its spellbook stored as v3', () => {
    const s = A.reducer(A.migrateState(OLD_SAVE()), { type: 'ENTITY_UPSERT', entity: { id: 'n', name: 'New', type: 'PC', spellbook: [{ name: 'Spark', level: 0 }] } });
    assert.equal(SCHEMA.spellIsV3(s.entities.n.spellbook[0]), true);
  });
});

describe('Import spells: the door for homebrew', () => {
  const pack = () => ({ format: 'burrows-and-badgers.spell-pack', version: 1, name: 'Test pack',
    spells: [...OLD_SAVE().entities.war.spellbook.map(s => { const { id, ...rest } = s; return rest; }),
      { name: 'Broken', dmg: { on: true, parts: 'x' } }, { name: 'Fire Bolt' }] });
  test('valid spells come in as v3 records; a malformed one is refused and named; a known one is skipped', () => {
    const known = A.migrateState(OLD_SAVE()).entities.wiz.spellbook;
    const r = A.spellPackImport(pack(), known);
    assert.equal(r.ok, true);
    assert.deepEqual(J(r.spells.map(s => s.name)), NON_SRD);
    for (const s of r.spells) { assert.equal(SCHEMA.spellRecordConsistent(s), true); assert.ok(s.id); }
    assert.deepEqual(J(r.refused.map(x => x.name)), ['Broken']);
    assert.deepEqual(J(r.skipped), ['Fire Bolt']);
    assert.match(A.spellPackSummary(r), /Imported 4 spells\. Already in the spellbook: Fire Bolt\. Refused as malformed: Broken/);
  });
  test('an imported spell casts like the copy a spellbook kept', () => {
    const r = A.spellPackImport(pack(), []);
    const toll = r.spells.find(s => s.name === 'Toll the Dead');
    const kept = A.migrateState(OLD_SAVE()).entities.war.spellbook.find(s => s.name === 'Toll the Dead');
    assert.deepEqual(without(SCHEMA.spellRuntimeOf(J(toll)), 'id', 'prepared'), without(SCHEMA.spellRuntimeOf(J(kept)), 'id', 'prepared'));
  });
  test('a file that is not a spell pack is refused with a reason', () => {
    assert.match(A.spellPackImport({ format: 'some-other-thing', spells: [] }).reason, /not a spell pack/);
    assert.match(A.spellPackImport({ hello: 1 }).reason, /no list of spells/);
    assert.equal(A.spellPackImport([{ name: 'Bare list' }]).spells.length, 1, 'a bare list is a pack');
  });
  test('the door: the spell library offers Import spells', () => {
    const html = HR.renderToString(HR.get('SpellLibraryModal'), { known: [], onAdd: () => {}, onClose: () => {}, onImport: () => {} });
    assert.match(html, /Import spells/);
    assert.match(html, /type="file"/);
    const none = HR.renderToString(HR.get('SpellLibraryModal'), { known: [], onAdd: () => {}, onClose: () => {} });
    assert.doesNotMatch(none, /Import spells/, 'no door where there is nothing to import into');
  });
});
