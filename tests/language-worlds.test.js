'use strict';
// ============================================================================
// LANGUAGES BY WORLD (v9.99)
// ----------------------------------------------------------------------------
// Creature presets have carried a world since v8.37, weapons since v9.97.
// Languages were a flat list of the 16 SRD tongues, so a Burrows & Badgers
// table scrolled past Infernal to reach nothing at all - the B&B languages
// were not in the app, and had to be typed in as homebrew on every character.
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

const forWorlds = get('languagesForWorlds');
const worldOf = get('languageWorld');
const speaks = get('speaksLanguage');

const BNB = ['High Grovish', 'Low Grovish', 'Hammings', 'Dentrivis', 'Weaslie', 'Omor',
  'Mhinning', 'Unney', 'Alper', 'Psalmic', 'Dalmic', 'Slannic', 'Laagspraak',
  'Ravenspeak', 'Mylium'];

// ============================================================================
describe('The B&B languages are all there', () => {
  for (const name of BNB) {
    test(`${name} is in the catalogue, tagged bnb`, () => {
      assert.equal(worldOf(name), 'bnb', `${name} is missing or mis-tagged`);
    });
  }

  test('all fifteen of them', () => {
    assert.equal(forWorlds(['bnb']).length, 15);
  });

  test('and none of the SRD ones were lost', () => {
    const srd = ['Common', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling',
      'Orc', 'Abyssal', 'Celestial', 'Draconic', 'Deep Speech', 'Infernal', 'Primordial',
      'Sylvan', 'Undercommon'];
    for (const n of srd) assert.equal(worldOf(n), 'dnd', `${n} was dropped or re-tagged`);
    // v26.149: and the three the 2024 tables add (SRD 5.2.1, Character
    // Creation, "Choose Languages"), which a 2014 table does not list
    const only24 = ['Common Sign Language', 'Druidic', 'Thieves\u2019 Cant'];
    for (const n of only24) assert.equal(worldOf(n), 'dnd', n);
    assert.equal(forWorlds(['dnd']).length, srd.length + only24.length);
    const hidden14 = get('rulesetById')('2014').modules.origins.hiddenLanguages;
    assert.deepEqual([...hidden14], only24);
    assert.equal(forWorlds(['dnd'], hidden14).length, srd.length, 'a 2014 table lists the SRD 5.1 languages only');
    assert.deepEqual([...get('rulesetById')('2024').modules.origins.hiddenLanguages], []);
  });

  test('no language is listed twice', () => {
    const all = forWorlds(null).map(l => l.name.toLowerCase());
    assert.equal(new Set(all).size, all.length, 'a duplicate would show as two chips');
  });

  test('lookup is case- and space-insensitive', () => {
    assert.equal(worldOf('  ravenspeak '), 'bnb');
    assert.equal(worldOf('HIGH GROVISH'), 'bnb');
  });

  test('an unknown name belongs to no world rather than defaulting into one', () => {
    assert.equal(worldOf('Klingon'), null,
      'a homebrew language would be claimed by a world and stop being removable');
    assert.equal(worldOf(''), null);
    assert.equal(worldOf(null), null);
  });
});

// ============================================================================
describe('The table\'s worlds gate the list', () => {
  test('both on shows everything', () => {
    assert.equal(forWorlds(['dnd', 'bnb']).length, 34);
  });

  test('D&D only excludes every B&B tongue', () => {
    const out = forWorlds(['dnd']).map(l => l.name);
    for (const n of BNB) assert.equal(out.includes(n), false, `${n} leaked through`);
  });

  test('B&B only excludes the SRD list', () => {
    const out = forWorlds(['bnb']).map(l => l.name);
    assert.equal(out.includes('Infernal'), false);
    assert.ok(out.includes('Ravenspeak'));
  });

  test('an unset or empty list shows everything, not nothing', () => {
    assert.equal(forWorlds(null).length, 34);
    assert.equal(forWorlds([]).length, 34);
  });
});

// ============================================================================
describe('A B&B language is not homebrew', () => {
  // STANDARD_LANGUAGES is what the picker tests "is this custom?" against. If
  // it stayed SRD-only, every B&B language would render as a removable custom
  // chip even on a B&B table.
  test('the known-names list covers both worlds', () => {
    assert.match(SRC, /const STANDARD_LANGUAGES = LANGUAGE_CATALOG\.map/);
  });

  test('so Ravenspeak is a catalogue language, not a custom one', () => {
    const std = forWorlds(null).map(l => l.name.toLowerCase());
    assert.ok(std.includes('ravenspeak'));
  });

  test('speaksLanguage still works on a B&B tongue', () => {
    const e = { languages: 'Common, Ravenspeak' };
    assert.equal(speaks(e, 'Ravenspeak'), true);
    assert.equal(speaks(e, 'Mylium'), false);
  });

  test('and Common is still readable by everyone', () => {
    assert.equal(speaks({ languages: '' }, 'Common'), true);
  });
});

// ============================================================================
describe('The picker filters by world', () => {
  const mount = (props = {}) => {
    const tree = H.renderTree(get('LanguagePicker'),
      { value: '', onChange: () => {}, ...props });
    const chips = () => tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('lang-chip'), { deep: true });
    // `.lang-worlds` (the container) contains the substring `lang-world`, so
    // match the element type as well or the wrapper div comes back too
    const worldBtns = () => tree.root.findAll(n => n.type === 'button'
      && /(^|\s)lang-world(\s|$)/.test(String(n.props?.className || '')), { deep: true });
    const textOf = (n) => {
      if (n == null) return '';
      if (typeof n === 'string' || typeof n === 'number') return String(n);
      return (n.children || []).map(textOf).join(' ');
    };
    return { tree, chips, worldBtns, textOf, html: () => JSON.stringify(tree.toJSON() ?? ''),
      done: () => tree.unmount() };
  };

  test('a world filter is offered when both worlds are available', () => {
    const m = mount();
    assert.ok(m.worldBtns().length >= 3, 'no All / D&D / B&B control');
    m.done();
  });

  test('all languages show by default', () => {
    const m = mount();
    assert.match(m.html(), /Ravenspeak/);
    assert.match(m.html(), /Infernal/);
    m.done();
  });

  test('choosing a world narrows the chips', () => {
    const m = mount();
    const bnbBtn = m.worldBtns().find(b => /Burrows/.test(m.textOf(b)));
    H.act(() => { bnbBtn.props.onClick(); });
    assert.match(m.html(), /Ravenspeak/);
    assert.equal(/Infernal/.test(m.html()), false, 'the other world is still listed');
    m.done();
  });

  test('a D&D-only table is not shown B&B languages at all', () => {
    const m = mount({ worlds: ['dnd'] });
    assert.equal(/Ravenspeak/.test(m.html()), false);
    m.done();
  });

  test('and is not offered a pointless world filter', () => {
    const m = mount({ worlds: ['dnd'] });
    assert.equal(m.worldBtns().length, 0,
      'a filter with one option is a control that does nothing');
    m.done();
  });

  test('a language the character KNOWS still shows when its world is filtered out', () => {
    // hiding it would read as the filter having un-taught the character
    const m = mount({ value: 'Ravenspeak', worlds: ['dnd'] });
    assert.match(m.html(), /Ravenspeak/, 'a known language vanished');
    assert.match(m.html(), /offworld/, 'and it is not marked as being off-list');
    m.done();
  });

  test('homebrew still works alongside the catalogue', () => {
    const m = mount({ value: 'Thieves Cant' });
    assert.match(m.html(), /Thieves Cant/);
    assert.match(m.html(), /custom/);
    m.done();
  });

  test('clicking a language toggles it', () => {
    let written = null;
    const tree = H.renderTree(get('LanguagePicker'),
      { value: '', onChange: (v) => { written = v; } });
    const chip = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('lang-chip'), { deep: true })
      .find(c => String(c.props.children).includes('Ravenspeak'));
    H.act(() => { chip.props.onClick(); });
    assert.match(written, /Ravenspeak/);
    tree.unmount();
  });

  test('the sheet passes the table\'s worlds in', () => {
    // v11.7: the value now comes from the DRAFT-projected entity, so a staged
    // language change shows before it is submitted
    assert.match(SRC, /<LanguagePicker value=\{workingEntity\.languages \|\| ''\} worlds=\{castState\?\.table\?\.worlds \|\| null\}/);
  });

  test('the filter has styles', () => {
    for (const cls of ['.lang-worlds', '.lang-world', '.lang-chip.offworld']) {
      assert.ok(CSS.includes(`${cls} `) || CSS.includes(`${cls},`) || CSS.includes(`${cls}{`),
        `${cls} has no rule`);
    }
  });
});
