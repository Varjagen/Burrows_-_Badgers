'use strict';
// ============================================================================
// TWO WORLDS OF WEAPONS (v9.97)
// ----------------------------------------------------------------------------
// Creature presets have carried a world since v8.37 and the bestiary honours
// the table's choice. Weapons did not: the armoury was the SRD table and
// nothing else, so a Burrows & Badgers table had to hand-build every beak and
// a pure-SRD table had no way to say so.
//
// The B&B weapons are DERIVED from `BUILTIN_TOKEN_PRESETS`, not retyped. They
// already exist there on 74 creatures, and a hand-copied second list would be
// wrong the first time one of those stat blocks is edited.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const bnbWeapons = get('bnbWeaponPresets');
const allWeapons = get('allWeaponPresets');
const forWorlds = get('weaponPresetsForWorlds');
const worldOf = get('weaponWorld');
const fromPreset = get('weaponFromPreset');
const card = get('weaponReferenceCard');
const PRESETS = get('BUILTIN_TOKEN_PRESETS');

const ENTITY = (o = {}) => ({
  id: 'e', name: 'Bramble', type: 'Monster',
  stats: { str: 14, dex: 12, con: 12, int: 6, wis: 10, cha: 8 },
  proficiencyBonus: 2, ...o,
});

// ============================================================================
describe('Every weapon knows which world it is from', () => {
  test('the SRD table is tagged dnd', () => {
    const dnd = allWeapons().filter(w => worldOf(w) === 'dnd');
    assert.ok(dnd.length >= 35, `only ${dnd.length} SRD weapons`);
    assert.ok(dnd.some(w => w.name === 'Longsword'));
  });

  test('and nothing falls through untagged', () => {
    const bad = allWeapons().filter(w => !['dnd', 'bnb'].includes(worldOf(w)));
    assert.equal(bad.length, 0, `untagged: ${bad.map(w => w.name).join(', ')}`);
  });

  test('a weapon with no world of its own inherits its group\'s', () => {
    assert.equal(worldOf({ category: 'martial-melee' }), 'dnd');
    assert.equal(worldOf({ category: 'bnb-natural' }), 'bnb');
  });

  test('an unknown group defaults to dnd rather than vanishing', () => {
    // a custom weapon with no category must not become invisible to every world
    assert.equal(worldOf({ category: 'nonesuch' }), 'dnd');
    assert.equal(worldOf({}), 'dnd');
  });
});

// ============================================================================
describe('The table\'s worlds gate the catalogue', () => {
  test('both worlds on shows everything', () => {
    assert.equal(forWorlds(['dnd', 'bnb']).length, allWeapons().length);
  });

  test('D&D only excludes every B&B weapon', () => {
    const out = forWorlds(['dnd']);
    assert.equal(out.some(w => worldOf(w) === 'bnb'), false);
    assert.ok(out.some(w => w.name === 'Longsword'));
  });

  test('B&B only excludes the SRD table', () => {
    const out = forWorlds(['bnb']);
    assert.equal(out.some(w => worldOf(w) === 'dnd'), false);
    assert.ok(out.length > 0, 'a B&B-only table would have no weapons at all');
  });

  test('an unset or empty list shows everything rather than nothing', () => {
    // a table that has never been configured must not get an empty armoury
    assert.equal(forWorlds(null).length, allWeapons().length);
    assert.equal(forWorlds([]).length, allWeapons().length);
  });

  test('the gate runs BEFORE the search, so a keyword cannot reach a hidden world', () => {
    // v26.158: the catalogue is also one record a name, still before the search (11ox)
    assert.match(SRC, /const catalogue = contentOnePerName\(weaponPresetsForWorlds\(worlds\)\.filter\(showContent\), showContent\.view\);\s*\n\s*const list = filterCatalog\(catalogue/);
  });
});

// ============================================================================
describe('The B&B weapons are derived, not retyped', () => {
  const derived = bnbWeapons();

  test('there are a substantial number of them', () => {
    assert.ok(derived.length >= 40, `only ${derived.length} derived`);
  });

  test('every one traces back to a creature that actually carries it', () => {
    const names = new Set();
    for (const p of PRESETS) for (const w of (p.entity?.weapons || [])) names.add(w.name);
    const orphans = derived.filter(d => !names.has(d.name.replace(/ \(\d+d\d+\)$/, '')));
    assert.equal(orphans.length, 0, `not on any creature: ${orphans.map(o => o.name).join(', ')}`);
  });

  test('and names the creatures it came from', () => {
    for (const d of derived) {
      assert.ok(d.creatures?.length > 0, `${d.name} lists no source creature`);
    }
  });

  test('it reads the token presets rather than duplicating them in a literal', () => {
    assert.match(SRC, /function bnbWeaponPresets[\s\S]{0,600}BUILTIN_TOKEN_PRESETS/);
  });

  test('the same name with different dice is disambiguated', () => {
    // eight creatures have a "Bite" and they are not the same bite
    const bites = derived.filter(d => /^Bite/.test(d.name));
    assert.ok(bites.length > 1, 'expected several bites');
    assert.equal(new Set(bites.map(d => d.name)).size, bites.length,
      'two rows share a name and quietly differ');
    for (const b of bites) assert.match(b.name, /\(\d+d\d+\)/);
  });

  test('a name used once is NOT cluttered with dice', () => {
    const plain = derived.filter(d => !/\(\d+d\d+\)$/.test(d.name));
    assert.ok(plain.length > 0, 'every name was disambiguated, including the unique ones');
  });
});

// ============================================================================
describe('The creature\'s ability modifier is not carried over', () => {
  // 44 of the source damage entries have the creature's modifier baked in; a
  // preset holds base dice only, because weaponFromPreset adds the wielder's
  test('no derived preset carries a damage modifier', () => {
    const withMod = bnbWeapons().filter(d => Number(d.atk.dmg[0][2]) !== 0);
    assert.equal(withMod.length, 0,
      `${withMod.length} would double-count the ability modifier`);
  });

  test('the source data really does have modifiers to strip', () => {
    // if this stops being true the strip is still correct, but the test above
    // stops proving anything, so assert the premise
    let found = 0;
    for (const p of PRESETS) {
      for (const w of (p.entity?.weapons || [])) {
        for (const a of (w.attacks || [])) {
          for (const d of (a.damage || [])) if (d.modifier) found++;
        }
      }
    }
    assert.ok(found > 0, 'the premise has changed; re-check the strip');
  });

  test('building one folds in the WIELDER\'S modifier, exactly once', () => {
    const bite = bnbWeapons().find(d => /^Bite/.test(d.name));
    const w = fromPreset(bite, ENTITY());          // STR 14 -> +2
    assert.equal(w.attacks[0].damage[0].modifier, 2);
  });
});

// ============================================================================
describe('A natural weapon behaves like one', () => {
  const bite = () => bnbWeapons().find(d => /^Bite/.test(d.name));

  test('it uses no hands', () => {
    assert.equal(bite().hands, 0, 'a beak would occupy a hand slot');
  });

  test('the creature is always proficient with it', () => {
    // no `weaponProfs` at all: an SRD weapon would answer null here
    assert.equal(card(bite(), ENTITY()).proficient, true);
    assert.equal(card(bite(), ENTITY({ weaponProfs: { simple: false, martial: false, specific: [] } })).proficient, true,
      'a creature was told it is not proficient with its own body');
  });

  test('and the card explains what natural means', () => {
    const props = card(bite()).props;
    const nat = props.find(p => p.key === 'natural');
    assert.ok(nat, 'the natural property is not shown');
    assert.match(nat.note, /never disarmed|uses no hands/i);
  });

  test('it is grouped separately from the SRD table', () => {
    assert.equal(bite().category, 'bnb-natural');
  });
});

// ============================================================================
describe('The picker exposes the source as a filter', () => {
  const mount = (props = {}) => {
    const tree = H.renderTree(get('WeaponLibraryModal'),
      { known: [], entity: null, onAdd: () => {}, onClose: () => {}, ...props });
    return { tree, html: () => JSON.stringify(tree.toJSON() ?? ''), done: () => tree.unmount() };
  };

  test('there is a Source facet', () => {
    const m = mount();
    assert.match(m.html(), /Burrows &amp; Badgers|Burrows & Badgers/, 'no source filter offered');
    m.done();
  });

  test('a D&D-only table sees no natural weapons in the picker', () => {
    const m = mount({ worlds: ['dnd'] });
    assert.equal(/Natural weapons/.test(m.html()), false,
      'a disabled world still shows its group heading');
    m.done();
  });

  test('a B&B table does see them', () => {
    const m = mount({ worlds: ['bnb'] });
    assert.match(m.html(), /Natural weapons/);
    m.done();
  });

  test('and the sheet passes the table\'s worlds in', () => {
    assert.match(SRC, /worlds=\{castState\?\.table\?\.worlds \|\| null\}/);
  });

  test('adding by name still finds a B&B weapon', () => {
    // the by-name lookup used to search only the SRD table
    assert.match(SRC, /allWeaponPresets\(\)\.find\(x => x\.name === nameOrPreset\)/);
  });
});

// ============================================================================
// EVERY CATALOGUE HONOURS THE TABLE'S WORLDS (v10.5)
// ----------------------------------------------------------------------------
// Weapons (v9.97) and languages (v9.99) were gated; spells were not, and even
// the gated pickers only received the setting at ONE of their mount points. A
// GM who switched off a world still saw its content from the character builder
// and the summon stat-block editor.
// ============================================================================
describe('Spells carry a world too', () => {
  const worldOf = get('spellWorld');
  const forWorlds = get('spellsForWorlds');
  const SPELLS = get('STANDARD_SPELLS');

  test('the built-in library is SRD material', () => {
    assert.equal(worldOf(SPELLS[0]), 'dnd');
    assert.equal([...SPELLS].filter(s => worldOf(s) !== 'dnd').length, 0);
  });

  test('a HOMEBREW spell belongs to no world', () => {
    // a world toggle hides what ships with a setting, never the GM's own work
    assert.equal(worldOf({ name: 'Badger Bolt', level: 1 }), null);
  });

  test('and therefore survives every world filter', () => {
    const brew = { name: 'Badger Bolt', level: 1 };
    assert.equal(forWorlds([brew], ['bnb']).length, 1, "the GM's own spell was hidden");
    assert.equal(forWorlds([brew], ['dnd']).length, 1);
  });

  test('a D&D-only table sees the SRD list', () => {
    assert.equal(forWorlds(SPELLS, ['dnd']).length, SPELLS.length);
  });

  test('a B&B-only table sees none of it', () => {
    assert.equal(forWorlds(SPELLS, ['bnb']).length, 0);
  });

  test('an unset world list shows everything rather than nothing', () => {
    assert.equal(forWorlds(SPELLS, null).length, SPELLS.length);
    assert.equal(forWorlds(SPELLS, []).length, SPELLS.length);
  });

  test('an explicit world tag beats the built-in lookup', () => {
    assert.equal(worldOf({ name: 'Fireball', world: 'bnb' }), 'bnb');
  });
});

describe('The spell library is gated, and says why it is empty', () => {
  const mount = (worlds) => {
    const tree = H.renderTree(get('SpellLibraryModal'),
      { known: [], onAdd: () => {}, onClose: () => {}, worlds });
    return { html: JSON.stringify(tree.toJSON() ?? ''), done: () => tree.unmount() };
  };

  test('a D&D table sees the library', () => {
    const m = mount(['dnd']);
    assert.match(m.html, /Fireball/);
    m.done();
  });

  test('a B&B-only table does not', () => {
    const m = mount(['bnb']);
    assert.equal(/Fireball/.test(m.html), false, 'a disabled world still offered its spells');
    m.done();
  });

  test('and is told the world is off, not that its search failed', () => {
    // "no spells match your search" sends the reader to fix the wrong thing
    const m = mount(['bnb']);
    assert.match(m.html, /worlds this table has enabled/);
    m.done();
  });

  test('a genuinely empty search still says so', () => {
    const tree = H.renderTree(get('SpellLibraryModal'),
      { known: [], onAdd: () => {}, onClose: () => {}, worlds: ['dnd'] });
    const q = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];
    H.act(() => { q.props.onChange({ target: { value: 'zzzznothing' } }); });
    const html = JSON.stringify(tree.toJSON() ?? '');
    assert.match(html, /match your search/);
    assert.equal(/worlds this table/.test(html), false,
      'a bad search was blamed on the world settings');
    tree.unmount();
  });

  test('a Source facet is DEFINED for spells', () => {
    const block = SRC.match(/const SPELL_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    assert.match(block, /\{ key: 'world', label: 'Source'/);
  });

  test('but it is not shown while every spell is from one world', () => {
    // § 11cs: a dropdown with one reachable option cannot narrow anything. No
    // B&B spells exist yet, so Source correctly stays hidden until some do - // the two rules compose rather than fighting.
    const tree = H.renderTree(get('SpellLibraryModal'), { known: [], onAdd: () => {}, onClose: () => {} });
    const labels = tree.root.findAll(n => n.type === 'select', { deep: true })
      .map(s => s.props['aria-label']);
    assert.equal(labels.includes('Source'), false,
      'a filter offering exactly one choice is being shown');
    assert.ok(labels.includes('Level'), 'the usable facets went too');
    tree.unmount();
  });
});

describe('The setting reaches every mount, not just the sheet', () => {
  test('the spell library is given the table worlds', () => {
    assert.match(SRC, /<SpellLibraryModal known=\{spells\} worlds=\{worlds \?\? castState\?\.table\?\.worlds \?\? null\}/);
  });

  test('the character builder gates its language picker', () => {
    assert.match(SRC, /<LanguagePicker value=\{languages\} worlds=\{worlds\}/);
    assert.equal((SRC.match(/statPool=\{myNewCharReq\?\.statPool\}\s*\n\s*worlds=\{state\.table\?\.worlds \|\| null\}/g) || []).length, 2,
      'one of the two builder mounts still passes no worlds');
  });

  test('the summon stat-block editor gates its weapon and spell pickers', () => {
    // v26.153: the spell editor passes the worlds to its summon effect (11os)
    assert.match(SRC, /<SpellEditor[\s\S]{0,200}worlds=\{worlds \?\? castState\?\.table\?\.worlds \?\? null\}/);
    assert.match(SRC, /<SummonEditor value=\{\{ \.\.\.e, on: true \}\} presets=\{summonPresets\} worlds=\{worlds\}/);
    assert.match(SRC, /entity=\{g\.entity\} worlds=\{worlds\}/);
  });

  test('no picker is left reading the whole catalogue by default', () => {
    // every mount of a gated picker must pass something for `worlds`
    for (const tag of ['<SpellLibraryModal', '<WeaponLibraryModal']) {
      const uses = SRC.split(tag).slice(1);
      for (const u of uses) {
        assert.match(u.slice(0, 240), /worlds=/, `${tag} mounted without a worlds prop`);
      }
    }
  });
});
