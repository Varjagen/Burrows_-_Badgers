'use strict';
// ============================================================================
// FILTERING A CATALOGUE (v9.96)
// ----------------------------------------------------------------------------
// Both libraries had a search box that read two or three named fields and one
// dropdown. Neither could answer the question people actually bring to a
// catalogue - "fire spells that need no concentration", "finesse weapons that
// deal piercing" - and a keyword only matched if it happened to fall in a field
// the filter named, so searching for a save ability or a damage type found
// nothing even though the card showed it.
//
// ONE engine serves both. These tests exercise it against the real catalogues,
// because a filter that agrees with a hand-written fixture proves nothing about
// the 52 spells and 37 weapons it will actually run on.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

const parse = get('parseSearchQuery');
const matches = get('matchesSearchQuery');
const filterCatalog = get('filterCatalog');
const spellText = get('spellSearchText');
const weaponText = get('weaponSearchText');
const SPELLS = get('STANDARD_SPELLS');

// ============================================================================
describe('The query language', () => {
  test('bare words are ANDed - typing more narrows', () => {
    const q = parse('fire save');
    assert.equal(matches('fireball dex save for half', q), true);
    // "fireball" contains "fire", so the miss has to be on the OTHER term - // an earlier draft of this test used a string that matched both and
    // asserted it did not
    assert.equal(matches('fireball, an explosion', q), false, 'a missing term still matched');
  });

  test('a quoted phrase is one term', () => {
    const q = parse('"cone of cold"');
    assert.deepEqual([...q.include], ['cone of cold']);
    assert.equal(matches('cone of cold, 60ft', q), true);
    assert.equal(matches('a cone. and cold damage.', q), false,
      'the words matched separately; the phrase did not');
  });

  test('a -term excludes', () => {
    const q = parse('person -concentration');
    assert.equal(matches('hold person, concentration', q), false);
    assert.equal(matches('charm person, instantaneous', q), true);
  });

  test('an excluded quoted phrase works too', () => {
    const q = parse('-"bonus action"');
    assert.equal(matches('casting time 1 bonus action', q), false);
    assert.equal(matches('casting time 1 action', q), true);
  });

  test('it is case-insensitive in both directions', () => {
    assert.equal(matches('FIREBALL', parse('fireball')), true);
    assert.equal(matches('fireball', parse('FIREBALL')), true);
  });

  test('an empty query matches everything', () => {
    assert.equal(matches('anything at all', parse('')), true);
    assert.equal(matches('anything at all', parse('   ')), true);
  });

  test('stray quotes and lone dashes do not crash or match nothing', () => {
    assert.equal(matches('fireball', parse('"')), true);
    assert.equal(matches('fireball', parse('-')), true);
    assert.equal(matches('fireball', parse('fire "')), true);
  });
});

// ============================================================================
describe('A keyword reaches the whole entry, not three named fields', () => {
  const find = (n) => SPELLS.find(s => s.name === n);

  test('a damage type is searchable even though it lives in dmg.parts', () => {
    const txt = spellText(find('Fireball'));
    assert.match(txt, /fire/);
  });

  test('so is a save ability', () => {
    assert.match(spellText(find('Fireball')), /dex/);
  });

  test('so is the casting time', () => {
    assert.match(spellText(find('Shield')), /reaction/);
  });

  test('and concentration, which is a boolean with no text of its own', () => {
    assert.match(spellText(find('Hold Person')), /concentration/);
    assert.equal(/concentration/.test(spellText(find('Fireball'))), false);
  });

  test('a weapon property and its EXPLANATION are both searchable', () => {
    const dagger = { name: 'Dagger', category: 'simple-melee', hands: 1, finesse: true,
      props: ['finesse', 'light', 'thrown'], thrownRange: 20,
      atk: { name: 'Stab', range: 5, dmg: [[1, 4, 0, 'Piercing']] } };
    const txt = weaponText(dagger);
    assert.match(txt, /finesse/);
    assert.match(txt, /piercing/, 'the damage type is not searchable');
    assert.match(txt, /dexterity/, 'the property explanation is not searchable');
  });

  test('every spell in the library produces searchable text', () => {
    const empty = [...SPELLS].filter(s => spellText(s).length < 20).map(s => s.name);
    assert.equal(empty.length, 0, `no searchable text for: ${empty.join(', ')}`);
  });

  test('and searching a spell by its own name always finds it', () => {
    const missed = [...SPELLS]
      .filter(s => !matches(spellText(s), parse(s.name)))
      .map(s => s.name);
    assert.equal(missed.length, 0, `cannot be found by name: ${missed.join(', ')}`);
  });
});

// ============================================================================
describe('Facets narrow by attribute', () => {
  // the defs are `const`, so they are reached through the rendered modal; the
  // engine itself is exercised directly with equivalent defs here
  const defs = [
    { key: 'school', label: 'School', options: [{ value: 'Evocation', label: 'Evocation' }],
      test: (s, v) => s.school === v },
    { key: 'conc', label: 'Concentration',
      options: [{ value: 'yes', label: 'Required' }, { value: 'no', label: 'Not required' }],
      test: (s, v) => (v === 'yes') === !!s.concentration },
  ];
  const run = (facets, query = '') =>
    filterCatalog(SPELLS, { query, facets, defs, textOf: spellText });

  test('one facet narrows', () => {
    const out = run({ school: 'Evocation' });
    assert.ok(out.length > 0);
    assert.ok([...out].every(s => s.school === 'Evocation'));
  });

  test("'all' is the same as not filtering", () => {
    assert.equal(run({ school: 'all' }).length, SPELLS.length);
    assert.equal(run({}).length, SPELLS.length);
  });

  test('two facets AND together', () => {
    const out = run({ school: 'Evocation', conc: 'no' });
    assert.ok([...out].every(s => s.school === 'Evocation' && !s.concentration));
    assert.ok(out.length < run({ school: 'Evocation' }).length,
      'adding a facet did not narrow anything');
  });

  test('a facet and a keyword AND together', () => {
    const both = run({ school: 'Evocation' }, 'fire');
    assert.ok([...both].every(s => s.school === 'Evocation'));
    assert.ok(both.length <= run({ school: 'Evocation' }).length);
  });

  test('an array facet value is an OR within that facet', () => {
    const or = filterCatalog(SPELLS, { facets: { conc: ['yes', 'no'] }, defs, textOf: spellText });
    assert.equal(or.length, SPELLS.length, 'either-value should match everything');
  });

  test('an empty array is treated as no filter, not as "match nothing"', () => {
    const out = filterCatalog(SPELLS, { facets: { conc: [] }, defs, textOf: spellText });
    assert.equal(out.length, SPELLS.length);
  });

  test('a filter that matches nothing returns nothing rather than everything', () => {
    const out = filterCatalog(SPELLS, { facets: { school: 'Nonesuch' }, defs, textOf: spellText });
    assert.equal(out.length, 0, 'an unmatched facet fell open');
  });
});

// ============================================================================
describe('The active filters are visible and removable', () => {
  const chips = get('activeFacetChips');
  const defs = [{ key: 'school', label: 'School',
    options: [{ value: 'Evocation', label: 'Evocation' }], test: () => true }];

  test('a chosen facet produces a labelled chip', () => {
    const out = chips(defs, { school: 'Evocation' });
    assert.equal(out.length, 1);
    assert.equal(out[0].label, 'School: Evocation');
    assert.equal(out[0].key, 'school');
  });

  test("'all' produces no chip", () => {
    assert.equal(chips(defs, { school: 'all' }).length, 0);
    assert.equal(chips(defs, {}).length, 0);
  });

  test('a multi facet produces one chip per value, each removable on its own', () => {
    const multi = [{ key: 'p', label: 'Property',
      options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], test: () => true }];
    assert.equal(chips(multi, { p: ['a', 'b'] }).length, 2);
  });

  test('a value with no matching option still labels itself', () => {
    assert.match(chips(defs, { school: 'Mystery' })[0].label, /Mystery/);
  });
});

// ============================================================================
describe('Both catalogues use the same bar', () => {
  const mountSpells = () => H.renderTree(get('SpellLibraryModal'),
    { known: [], onAdd: () => {}, onClose: () => {} });
  const mountWeapons = () => H.renderTree(get('WeaponLibraryModal'),
    { known: [], entity: null, onAdd: () => {}, onClose: () => {} });
  const selectsIn = (tree) => tree.root.findAll(n => n.type === 'select', { deep: true });
  const searchIn = (tree) => tree.root.findAll(n => typeof n.type === 'string'
    && String(n.props?.className || '').includes('cat-search'), { deep: true })[0];

  test('the spell library renders the shared bar', () => {
    const t = mountSpells();
    assert.ok(searchIn(t), 'no shared search box');
    t.unmount();
  });

  test('the armoury renders it too', () => {
    const t = mountWeapons();
    assert.ok(searchIn(t), 'no shared search box');
    t.unmount();
  });

  test('spells offer several attribute facets, not just level', () => {
    const t = mountSpells();
    assert.ok(selectsIn(t).length >= 5, `only ${selectsIn(t).length} facet(s)`);
    t.unmount();
  });

  test('weapons offer several too, not just group', () => {
    const t = mountWeapons();
    assert.ok(selectsIn(t).length >= 5, `only ${selectsIn(t).length} facet(s)`);
    t.unmount();
  });

  test('every facet select is labelled for a screen reader', () => {
    for (const t of [mountSpells(), mountWeapons()]) {
      for (const sel of selectsIn(t)) {
        assert.ok(sel.props['aria-label'], 'a facet dropdown has no accessible name');
      }
      t.unmount();
    }
  });

  test('typing in one narrows the rendered list', () => {
    const t = mountSpells();
    const before = JSON.stringify(t.toJSON() ?? '');
    H.act(() => { searchIn(t).props.onChange({ target: { value: 'zzzznothing' } }); });
    const after = JSON.stringify(t.toJSON() ?? '');
    assert.notEqual(before, after, 'typing changed nothing');
    assert.match(after, /No spells match/, 'an empty result shows no message');
    t.unmount();
  });

  test('the old single dropdowns are gone from both', () => {
    assert.equal(/className="spell-lib-search"/.test(SRC), false,
      'the spell library still has its own separate search box');
    assert.equal(/className="wpn-lib-search"/.test(SRC), false,
      'the armoury still has its own separate search box');
  });

  test('there is ONE filter bar component, not a copy in each', () => {
    // v12.6: three catalogues now - spells, weapons, items. The count that
    // matters is that there is still ONE definition, however many mount it.
    assert.equal((SRC.match(/function CatalogFilterBar\(/g) || []).length, 1);
    assert.ok((SRC.match(/<CatalogFilterBar/g) || []).length >= 3,
      'a catalogue is not using the shared bar');
  });

  test('and one filter engine', () => {
    assert.equal((SRC.match(/function filterCatalog\(/g) || []).length, 1);
    assert.ok((SRC.match(/filterCatalog\(/g) || []).length >= 4,
      'one definition and one call site per catalogue');
  });

  test('an option that cannot match anything is not offered', () => {
    // a filter guaranteed to return nothing reads as a broken filter
    const t = H.renderTree(get('WeaponLibraryModal'),
      { known: [], entity: null, onAdd: () => {}, onClose: () => {}, worlds: ['dnd'] });
    const opts = t.root.findAll(n => n.type === 'option', { deep: true })
      .map(o => String(o.props.value));
    assert.equal(opts.includes('bnb'), false, 'a disabled world is still offered as a filter');
    // v10.4: the Group facet is gone (it was Proficiency x Type), so the
    // reachable-option check uses a facet that still exists
    assert.equal(opts.includes('natural'), false, 'a proficiency with no weapons is offered');
    assert.ok(opts.includes('martial'), 'a reachable option was hidden too');
    t.unmount();
  });

  test('and a facet with no reachable options at all is dropped', () => {
    const t = H.renderTree(get('WeaponLibraryModal'),
      { known: [], entity: null, onAdd: () => {}, onClose: () => {}, worlds: ['bnb'] });
    const labels = t.root.findAll(n => n.type === 'select', { deep: true })
      .map(s2 => s2.props['aria-label']);
    // v10.4: on a B&B-only table every weapon is natural and melee, so
    // Proficiency, Type and Source each have ONE reachable option and Hands has
    // none. A dropdown with one option cannot narrow anything, so the bar
    // collapses to the facets that can - here, Damage.
    assert.equal(labels.includes('Hands'), false,
      'a facet whose every option is unreachable is still shown');
    assert.equal(labels.includes('Proficiency'), false,
      'a facet with a single reachable option is still shown');
    assert.ok(labels.includes('Damage'), 'the one facet that CAN narrow was dropped too');
    t.unmount();
  });

  test('the bar has styles', () => {
    for (const cls of ['.cat-filters', '.cat-facets', '.cat-chip', '.cat-clear', '.cat-count']) {
      assert.ok(CSS.includes(`${cls} `) || CSS.includes(`${cls},`) || CSS.includes(`${cls}{`),
        `${cls} has no rule`);
    }
  });
});

// ============================================================================
// ONE FACET PER DIMENSION (v10.4)
// ----------------------------------------------------------------------------
// The armoury offered three dropdowns for two dimensions. `Group` listed
// "Simple melee", "Martial ranged" and so on - the exact product of the
// `Proficiency` and `Type` facets beside it. Choosing Group: Simple melee and
// then Proficiency: Martial gave an empty list from two settings that each
// looked reasonable, and Group filtered by the heading the list is already
// divided under.
// ============================================================================
describe('The weapon facets are orthogonal', () => {
  const facetKeys = () => {
    const block = SRC.match(/const WEAPON_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    return [...block.matchAll(/\{ key: '([a-zA-Z]+)'/g)].map(m => m[1]);
  };

  test('the Group facet is gone - it was Proficiency x Type', () => {
    assert.equal(facetKeys().includes('group'), false);
  });

  test('and both dimensions it was a product of remain', () => {
    assert.ok(facetKeys().includes('prof'));
    assert.ok(facetKeys().includes('reach'));
  });

  test('nothing is lost: simple melee is still expressible', () => {
    const defs = [
      { key: 'prof', label: 'Proficiency', options: [{ value: 'simple', label: 'Simple' }],
        test: (w, v) => get('weaponGroupOf')(w)?.prof === v },
      { key: 'reach', label: 'Type', options: [{ value: 'melee', label: 'Melee' }],
        test: (w, v) => (v === 'ranged') === !!w.ranged },
    ];
    const out = filterCatalog(get('allWeaponPresets')(),
      { facets: { prof: 'simple', reach: 'melee' }, defs, textOf: weaponText });
    assert.ok(out.length > 0, 'the combination that replaced Group finds nothing');
    assert.ok([...out].every(w => w.category === 'simple-melee'));
  });

  test('Natural is a Proficiency, not a separate axis', () => {
    const block = SRC.match(/const WEAPON_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    assert.match(block, /\{ value: 'natural', label: 'Natural' \}/);
  });

  test('the Property facet no longer repeats another facet', () => {
    const block = SRC.match(/const WEAPON_FACET_DEFS = \[([\s\S]*?)\n\];/)[1];
    const prop = block.slice(block.indexOf("key: 'property'"));
    assert.match(prop, /x !== 'two-handed' && x !== 'natural'/,
      'two-handed duplicates Hands and natural duplicates Proficiency');
  });

  test('but the properties that are their own dimension are kept', () => {
    const t = H.renderTree(get('WeaponLibraryModal'),
      { known: [], entity: null, onAdd: () => {}, onClose: () => {} });
    const opts = t.root.findAll(n => n.type === 'option', { deep: true }).map(o => String(o.props.value));
    for (const keep of ['finesse', 'light', 'heavy', 'thrown', 'versatile']) {
      assert.ok(opts.includes(keep), `${keep} was removed along with the duplicates`);
    }
    t.unmount();
  });
});

describe('A natural weapon uses no hands', () => {
  test('hands: 0 is not coerced to one-handed', () => {
    // `w.hands || 1` made every beak answer "one-handed"
    const defs = [{ key: 'hands', label: 'Hands',
      options: [{ value: '1', label: 'One' }, { value: '2', label: 'Two' }],
      test: (w, v) => Number(w.hands ?? 1) === Number(v) }];
    const bite = get('bnbWeaponPresets')()[0];
    assert.equal(bite.hands, 0, 'the fixture changed');
    const one = filterCatalog([bite], { facets: { hands: '1' }, defs, textOf: weaponText });
    assert.equal(one.length, 0, 'a bite was reported as a one-handed weapon');
  });

  test('and the app uses ?? rather than ||', () => {
    assert.match(SRC, /test: \(w, v\) => Number\(w\.hands \?\? 1\) === Number\(v\)/);
  });
});

describe('A facet that cannot narrow anything is not shown', () => {
  test('one reachable option is not worth a dropdown', () => {
    // it either changes nothing or narrows to exactly what is already on screen
    assert.match(SRC, /defs\.filter\(def => optionsFor\(def\)\.length > 1/);
  });

  test('but a facet the user has already set stays visible', () => {
    assert.match(SRC, /\|\| \(facets\[def\.key\] != null && facets\[def\.key\] !== 'all'\)\)/);
  });

  test('the spell bar still offers every dimension it has', () => {
    // none of the spell facets duplicate another, so none were removed
    const t = H.renderTree(get('SpellLibraryModal'), { known: [], onAdd: () => {}, onClose: () => {} });
    const labels = t.root.findAll(n => n.type === 'select', { deep: true })
      .map(s => s.props['aria-label']);
    for (const want of ['Level', 'School', 'Class', 'Casting time', 'Damage', 'Save', 'Concentration', 'Shape']) {
      assert.ok(labels.includes(want), `${want} was dropped from the spell library`);
    }
    t.unmount();
  });
});
