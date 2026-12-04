'use strict';
// ============================================================================
// TWO FEATURES WEARING EACH OTHER'S NAMES (v14.6)
// ----------------------------------------------------------------------------
// The DM's left sidebar was titled "Bestiary" and listed the CURRENT SESSION'S
// entities - which is a roster. The actual bestiary, the built-in compendium
// with World / Kind / Type / Habitat facets, was behind a small "Preset" button
// inside that panel's header.
//
// Calling the compendium "Preset" also undersold it: a preset is a shortcut you
// already know the name of, a bestiary is somewhere you go to browse.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

const sidebar = () => {
  const state = { entities: { a: { id: 'a', name: 'Goblin', type: 'Monster',
    hp: { current: 5, max: 7 }, conditions: [], stats: {} } },
    tokens: {}, chat: [], tokenPresets: {}, table: { worlds: ['dnd'] },
    summonablePresets: {}, initiative: { active: false } };
  const tree = H.renderTree(get('EntitySidebar'), { state, dispatch: () => {},
    onEditEntity: () => {}, onSelectEntity: () => {}, selectedEntityId: null,
    onOpenSheet: () => {} });
  const html = JSON.stringify(tree.toJSON() ?? '');
  const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
  const text = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(text).join(' ');
  };
  return { html, buttons, text, tree };
};

// ============================================================================
describe('The panel is named for what it lists', () => {
  test('the sidebar title is Roster', () => {
    const { html } = sidebar();
    assert.match(html, /"children":\["Roster"\]|>Roster</);
  });

  test('it is not titled Bestiary', () => {
    const i = SRC.indexOf('className="sidebar-title"');
    const header = SRC.slice(i, i + 400);
    assert.equal(/<span>Bestiary<\/span>/.test(header), false,
      'the roster is still called the bestiary');
  });

  test('and it does list the session entities', () => {
    // the name has to match the contents, which is the whole point
    const { html } = sidebar();
    assert.match(html, /Goblin/);
  });
});

describe('The compendium is named and promoted', () => {
  test('the button says Bestiary, not Preset', () => {
    const { buttons, text } = sidebar();
    assert.ok(buttons.some(b => text(b).includes('Bestiary')),
      'the compendium is still hidden behind "Preset"');
  });

  test('no button is labelled Preset any more', () => {
    const { buttons, text } = sidebar();
    assert.equal(buttons.some(b => /\bPreset\b/.test(text(b))), false);
  });

  test('its title explains what it opens', () => {
    assert.match(SRC, /title="Browse the bestiary and add a creature"/);
  });

  test('and New still explains itself too', () => {
    assert.match(SRC, /title="Create an entity from scratch"/);
  });

  test('the button still opens the real BestiaryMenu', () => {
    // renaming a control that no longer works would be worse than the bug
    const i = SRC.indexOf('\u2694 Bestiary');
    assert.match(SRC.slice(i, i + 900), /<BestiaryMenu/);
  });

  test('which still carries its facets', () => {
    // the facet definitions sit ABOVE the component, in the shared tag table
    assert.match(SRC, /\{ key: 'habitat', label: 'Habitat'/);
    assert.match(SRC, /\{ key: 'world', label: 'World'/);
  });
});

describe('The vocabulary agrees across the app', () => {
  test('the DM mobile nav already calls its section Roster', () => {
    // v14.2 named it Roster; the desktop panel it opens now matches
    assert.match(SRC, /\{ id: 'roster',\s+label: 'Roster'/);
  });

  test('the README calls the compendium a compendium, not a roster', () => {
    assert.equal(/built-in roster/.test(README), false,
      'the README uses "roster" for the built-in list, which now means the session list');
  });

  test('and says where the bestiary lives', () => {
    assert.match(README, /Bestiary carousel.*left sidebar/);
  });
});
