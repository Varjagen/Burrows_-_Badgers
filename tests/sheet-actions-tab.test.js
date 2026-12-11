'use strict';
// ============================================================================
// THE SHEET'S "ACTIONS" TAB IS GONE (v13.6)
// ----------------------------------------------------------------------------
// It sat beside the Actions DRAWER - the surface a player actually acts from -
// and two things called Actions doing different jobs is the § 11cs fault.
//
// But it was not empty. It held a weapon readout, a free-text attacks box, the
// monster stat block, and a Features & Traits box the Features tab already
// showed VERBATIM. Deleting the tab wholesale would have taken challenge
// rating, legendary actions and damage immunities with it - the § 11dx mistake
// made twice in two versions.
//
// So the duplicate was dropped and the three unique pieces were rehomed.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const base = { conditions: [], hp: { current: 5, max: 5 }, items: [], weapons: [],
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
const PC = { ...base, id: 'p', name: 'Wren', type: 'PC', level: 1 };
const MONSTER = { ...base, id: 'o', name: 'Orc', type: 'Monster' };
const OBJECT = { ...base, id: 'b', name: 'Door', type: 'Object' };

const sheet = (entity, initialTab) => {
  const tree = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: true,
    onField: () => {}, sheetMode: 'edit', initialTab });
  const html = JSON.stringify(tree.toJSON() ?? '');
  const tabs = tree.root.findAll(n => n.type === 'button'
    && String(n.props?.className || '').includes('csheet-tab'), { deep: true })
    .map(b => String(b.props.children));
  tree.unmount();
  return { html, tabs };
};

// ============================================================================
describe('The tab is gone for every kind of creature', () => {
  for (const [name, entity] of [['a PC', PC], ['a monster', MONSTER], ['an object', OBJECT]]) {
    test(`${name} has no Actions tab`, () => {
      const { tabs } = sheet(entity, 'overview');
      assert.equal(tabs.some(t => /Actions/.test(t)), false,
        `Actions is still offered: ${tabs.join(', ')}`);
    });
  }

  test('the tab list no longer declares it', () => {
    const i = SRC.indexOf('const TABS = isPC');
    const block = SRC.slice(i, SRC.indexOf('const tab = normalizeSheetTab', i));
    assert.equal(/'actions'/.test(block), false);
  });

  test('and no branch renders it', () => {
    assert.equal(/tab === 'actions'/.test(SRC), false);
  });

  test('the other tabs all survive', () => {
    const { tabs } = sheet(PC, 'overview');
    // v26.125: a character's Overview is its Combat and Identity tabs (11nq)
    for (const want of ['Resources', 'Abilities', 'Combat', 'Spells', 'Inventory', 'Features', 'Identity', 'Biography']) {
      assert.ok(tabs.some(t => t.includes(want)), `${want} was lost`);
    }
  });

  test('an object keeps its Interact tab', () => {
    assert.ok(sheet(OBJECT, 'overview').tabs.some(t => t.includes('Interact')));
  });
});

// ============================================================================
describe('Nothing unique to it was lost', () => {
  test('the monster stat block moved to Overview', () => {
    assert.match(sheet(MONSTER, 'overview').html, /[Ll]egendary/);
  });

  test('and an OBJECT still reaches it, having no Inventory tab', () => {
    // this is why Overview was the right home: it is the one tab every type has
    // v26.97: an object's stat block keeps what a thing has (immunities,
    // senses); legendary actions are a creature's (CONTRACT 11mo)
    assert.match(sheet(OBJECT, 'overview').html, /Condition immunities/);
    assert.match(sheet(OBJECT, 'overview').html, /Senses/);
    assert.equal(/[Ll]egendary/.test(sheet(OBJECT, 'overview').html), false);
  });

  test('but a PC is still not shown a monster stat block', () => {
    assert.equal(/[Ll]egendary/.test(sheet(PC, 'overview').html), false,
      'a player character was handed challenge rating and legendary actions');
  });

  test('the weapon attacks moved to Inventory, beside the weapons', () => {
    assert.match(sheet(PC, 'inventory').html, /Attacks/);
  });

  test('as did the free-text attacks box', () => {
    const i = SRC.indexOf("tab === 'inventory'");
    const block = SRC.slice(i, i + 4000);
    assert.match(block, /textBlock\('Attacks & Weapons', 'attacks'/);
  });

  test('and the stat block is only rendered once', () => {
    assert.equal((SRC.match(/<StatblockEditor/g) || []).length, 1);
  });

  // v26.123: two sites, one per kind of sheet: Resources for a character,
  // Abilities for any other creature (11no; sheet-sections renders it)
  // v26.127: and the stat block for a monster (11ns)
  test('as is the weapon attack section, once per kind of sheet', () => {
    assert.equal((SRC.match(/<WeaponAttackSection/g) || []).length, 3);
    assert.match(SRC, /\{!isObject && !isPC && <WeaponAttackSection/);
    assert.match(SRC, /\{secCombat && isStatblock && <WeaponAttackSection/);
  });
});

describe('The duplicate was dropped, not moved', () => {
  test('Features & Traits appears once, on the Features tab', () => {
    // it was shown verbatim on both tabs
    assert.equal((SRC.match(/textBlock\('Features & Traits', 'features'/g) || []).length, 1);
  });

  test('and the Features tab still has it', () => {
    const i = SRC.indexOf("tab === 'features'");
    assert.match(SRC.slice(i, i + 1400), /textBlock\('Features & Traits', 'features'/);
  });
});

describe('A saved sheet pointing at the old tab still opens', () => {
  test('an "actions" alias falls back rather than blanking the sheet', () => {
    // `normalizeSheetTab` exists for exactly this: a stored tab that no longer
    // exists must not leave a reader staring at nothing
    const { tabs, html } = sheet(PC, 'actions');
    assert.ok(tabs.length > 0, 'the sheet rendered no tabs at all');
    assert.ok(html.length > 200, 'the sheet came back blank');
  });

  test('for a monster too', () => {
    const { html } = sheet(MONSTER, 'actions');
    assert.ok(html.length > 200);
  });
});

// ============================================================================
// THE COMBAT BUTTON WENT NOWHERE (v14.3)
// ----------------------------------------------------------------------------
// The topbar strip offers core / combat / spells / gear / story.
// `SHEET_TAB_ALIASES` mapped `combat -> 'actions'`, and v13.6 deleted that tab.
// `normalizeSheetTab` fell through to `ids[0]` - Overview - so Combat did
// exactly what Core did, silently, and looked like it had worked.
//
// The deeper fault was v13.6's: moving the weapon readout to Inventory left
// "combat" with no destination at all. Abilities is the ROLL surface, so the
// readout went there and the alias follows it. Inventory keeps the weapon
// MANAGER: roll on one tab, configure on the other, as spells already do.
// ============================================================================
const normalizeTab = get('normalizeSheetTab');
// v26.125: a character's tabs (11nq)
const PC_TABS = [['resources', 'R'], ['abilities', 'A'], ['combat', 'C'], ['spells', 'S'],
  ['inventory', 'I'], ['features', 'F'], ['identity', 'D'], ['biography', 'B']];

describe('Every button in the strip reaches its own tab', () => {
  const strip = { core: 'identity', combat: 'combat', spells: 'spells',
    gear: 'inventory', story: 'biography' };

  for (const [button, expected] of Object.entries(strip)) {
    test(`${button} opens ${expected}`, () => {
      assert.equal(normalizeTab(button, PC_TABS), expected);
    });
  }

  test('no two buttons land on the same tab', () => {
    const landed = Object.keys(strip).map(b => normalizeTab(b, PC_TABS));
    assert.equal(new Set(landed).size, landed.length,
      `two buttons share a destination: ${landed.join(', ')}`);
  });

  test('and combat is no longer an alias for a deleted tab', () => {
    assert.equal(/combat: 'actions'/.test(SRC), false);
  });
});

describe('The Combat button reaches the weapon readout', () => {
  const weapon = { id: 'w', name: 'Thorn Knife', equipped: true,
    attacks: [{ id: 'a', name: 'Slash', dmg: '1d4' }] };
  const fighter = { id: 'p', name: 'Wren', type: 'PC', conditions: [], level: 1,
    hp: { current: 5, max: 5 }, items: [], weapons: [weapon],
    stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 } };
  const at = (tab) => {
    const tree = H.renderTree(get('CharacterSheet'), { entity: fighter, canEdit: true,
      isDM: false, onField: () => {}, sheetMode: 'edit', initialTab: tab });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  // v26.123: a character's attacks are on Resources (11no)
  // v26.125: and Combat is a character's own tab now, with AC, speeds and
  // defences; a creature without it still lands on its attacks (11nq)
  test('pressing Combat on a character opens its Combat tab', () => {
    assert.match(at('combat'), /"data-derived":"ac"/);
    assert.equal(/csheet-attacks/.test(at('combat')), false);
  });

  test('and the named tab does too', () => {
    assert.match(at('resources'), /csheet-attacks/);
  });

  test('Core does not, so the two buttons now differ', () => {
    // this is the whole bug: Combat and Core rendered the same thing
    assert.equal(/csheet-attacks/.test(at('core')), false);
  });

  test('Inventory keeps the weapon MANAGER but not the readout', () => {
    const inv = at('inventory');
    assert.equal(/csheet-attacks/.test(inv), false, 'the readout is in two places');
    assert.match(inv, /Thorn Knife/, 'the weapon manager lost its weapon');
  });

  test('the readout is rendered on one tab only', () => {
    const on = ['resources', 'abilities', 'combat', 'spells', 'inventory', 'features', 'identity', 'biography'].filter(t => /csheet-attacks/.test(at(t)));
    assert.deepEqual(on, ['resources']);
  });
});

describe('Creatures without an Abilities tab still fall back safely', () => {
  test('an object goes to its first tab rather than blank', () => {
    const objectTabs = [['overview', 'O'], ['interact', 'I'], ['biography', 'B']];
    assert.equal(normalizeTab('combat', objectTabs), 'overview');
  });

  test('a monster has Abilities, so it gets the real destination', () => {
    const monsterTabs = [['overview', 'O'], ['abilities', 'A'], ['inventory', 'I'],
      ['features', 'F'], ['biography', 'B']];
    assert.equal(normalizeTab('combat', monsterTabs), 'abilities');
  });

  test('an alias pointing at a missing tab never returns the missing id', () => {
    // the fallback is what hid this bug; it should still exist, but no alias
    // in the strip should be relying on it
    const ids = PC_TABS.map(t => t[0]);
    for (const button of ['core', 'combat', 'spells', 'gear', 'story']) {
      assert.ok(ids.includes(normalizeTab(button, PC_TABS)),
        `${button} resolved to something this creature does not have`);
    }
  });
});
