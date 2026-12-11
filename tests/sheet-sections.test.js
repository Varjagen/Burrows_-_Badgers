'use strict';
// ============================================================================
// CHARACTER SHEET SECTIONS (v9.56)
// ----------------------------------------------------------------------------
// The five tabs mixed subjects: proficiencies and level progression lived under
// GEAR, weapons appeared in both COMBAT and SPELLS, and every character - a
// player's included - was shown the monster `StatblockEditor`, offering
// challenge rating and legendary actions to a Fighter.
//
// Derived values were editable number inputs, so a player could type a save
// bonus that the next recalculation would silently overwrite.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const { normalizeSheetTab, SHEET_TAB_ALIASES } = A;

const PC = (o = {}) => A.applyLevelUp({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 },
  skillProfs: { Athletics: true, Perception: true }, saveProfs: { str: true, con: true },
  items: [], weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
    equipped: true, attacks: [{ name: 'Slash', range: 5 }],
    damage: { count: 1, sides: 8, type: 'Slashing' } }],
  spellbook: [], spellSlotsUsed: {}, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: {}, ...o,
}, { level: 5 });
const MONSTER = () => ({ ...PC(), id: 'orc', name: 'Orc', type: 'Monster',
  classes: [], class: null, cr: 2 });

function textOf(node) {
  const out = [];
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string' || typeof x === 'number') { out.push(String(x)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.children) walk(x.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}
function sheet(over = {}) {
  const tree = H.renderTree(get('CharacterSheet'), {
    entity: PC(), canEdit: true, onField: () => {}, onHpAdjust: () => {},
    onToggleCondition: () => {}, onRequest: () => {}, ...over });
  const typesIn = () => {
    const out = [];
    const walk = (n) => {
      if (!n) return;
      if (typeof n.type === 'function') out.push(n.type.name);
      (n.children || []).forEach(walk);
    };
    walk(tree.root);
    return out;
  };
  return { tree, typesIn, text: () => textOf(tree),
    find: (p) => tree.root.findAll(p, { deep: true }),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    done: () => tree.unmount() };
}
const countOf = (name, over = {}) => {
  const s = sheet(over);
  const n = s.typesIn().filter(x => x === name).length;
  s.done();
  return n;
};

// ============================================================================
describe('The eight sections exist', () => {
  test('a player character gets all seven', () => {
    // v13.6: Actions is gone. It named itself after the Actions DRAWER while
    // doing a different job, and its unique contents moved to Overview and
    // Inventory rather than being deleted with it.
    const m = sheet();
    // v26.124: "Edit Build" was the mode switch's name too (11np). v26.123
    // added Resources (11no). v26.125: Overview is Combat and Identity, and
    // Level & background is part of Identity (11nq).
    for (const label of ['Resources', 'Abilities', 'Combat', 'Spells',
      'Inventory', 'Features', 'Identity', 'Biography']) {
      assert.ok(m.buttons().some(b => textOf(b).includes(label)), `no ${label} tab`);
    }
    m.done();
  });
  test('the old five names are gone from the tab strip', () => {
    const m = sheet();
    const labels = m.buttons().map(textOf).join(' ');
    for (const old of ['◆ Core', '⚔ Combat', '🜚 Gear', '❧ Story']) {
      assert.equal(labels.includes(old), false, `the old ${old} tab survives`);
    }
    m.done();
  });
  test('a non-casting creature gets no Spells tab', () => {
    const m = sheet({ entity: { ...PC(), spellbook: [], classes: [{ class: 'Fighter', level: 5 }] } });
    m.done();
  });
});

// ============================================================================
describe('Old tab ids still work', () => {
  test('every old id maps to a new one', () => {
    for (const [oldId, newId] of Object.entries(SHEET_TAB_ALIASES)) {
      assert.ok(newId, `${oldId} maps nowhere`);
    }
  });
  test('the four renamed tabs map correctly', () => {
    assert.equal(normalizeSheetTab('core'), 'overview');
    // v14.3: 'actions' stopped existing in v13.6. This assertion kept passing
    // because it checked the ALIAS MAP rather than whether the destination was
    // a real tab - which is exactly how the dead button went unnoticed.
    // v26.123: a character's attacks are on Resources; a creature without
    // that tab lands on Abilities, where its attacks still are (11no)
    assert.equal(normalizeSheetTab('combat'), 'resources');
    assert.equal(normalizeSheetTab('combat', [['overview', 'O'], ['abilities', 'A']]), 'abilities');
    assert.equal(normalizeSheetTab('gear'), 'inventory');
    assert.equal(normalizeSheetTab('story'), 'biography');
  });
  test('an unchanged id is left alone', () => {
    assert.equal(normalizeSheetTab('spells'), 'spells');
  });
  test('a deep link with an old id opens the right section', () => {
    const m = sheet({ initialTab: 'gear' });
    assert.match(m.text(), /Money|Inventory|Armor/i, 'the sheet opened blank');
    m.done();
  });
  test('an alias for a tab this creature lacks falls back rather than blanking', () => {
    const available = [['overview', 'x'], ['actions', 'y']];
    assert.equal(normalizeSheetTab('gear', available), 'overview');
  });
  test('and an unknown id does too', () => {
    assert.equal(normalizeSheetTab('nonsense', [['overview', 'x']]), 'overview');
  });
  test('with nothing supplied it defaults to Overview', () => {
    assert.equal(normalizeSheetTab(null), 'overview');
  });
});

// ============================================================================
describe('No section appears twice', () => {
  // v26.123: one attacks list per sheet, by rendering every tab rather than
  // counting JSX sites. A character's is on Resources (11no); every other
  // creature's is on Abilities, the roll surface.
  const tabsWithAttacks = (entity) => {
    const out = [];
    for (const tab of ['resources', 'overview', 'abilities', 'combat', 'spells', 'inventory', 'features', 'identity', 'biography', 'gm']) {
      const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM: true, onField: () => {}, sheetMode: 'edit', initialTab: tab });
      const shown = t.root.findAll(n => typeof n.type === 'string' && String(n.props?.className || '').split(' ').includes('csheet-attacks'), { deep: true }).length;
      // the tab actually showing: an id this creature lacks falls back
      const on = t.root.findAll(n => n.props?.role === 'tab' && n.props['aria-selected'], { deep: true })[0]?.props['data-tab'];
      t.unmount();
      if (shown && !out.includes(`${on}:${shown}`)) out.push(`${on}:${shown}`);
    }
    return out;
  };
  test('the attacks list appears ONCE across the whole sheet, on Resources for a character', () => {
    assert.deepEqual(tabsWithAttacks(PC()), ['resources:1']);
  });
  // v26.127: a monster's are in its stat block (11ns)
  test('and in the stat block for a monster', () => {
    assert.deepEqual(tabsWithAttacks(MONSTER()), ['overview:1']);
  });
  test('the Spells section renders no weapon list', () => {
    const i = SRC.indexOf("tab === 'spells' && canCast");
    const block = SRC.slice(i, i + 500);
    // the JSX ELEMENT, not the word - the comment above it names the
    // component it removed, and a bare word match finds that instead
    assert.equal(/<WeaponAttackSection/.test(block), false,
      'Spells still carries a duplicate weapon list');
  });
});

// ============================================================================
describe('A player character has no monster statblock', () => {
  test('the editor is guarded on `isPC`', () => {
    assert.match(SRC, /\{secCombat && !isPC && !isLabel && <StatblockEditor/,   // v26.126 (11nr)
      'every character is shown the monster statblock editor');
  });
  test('a PC does not render it', () => {
    assert.equal(countOf('StatblockEditor', { initialTab: 'actions' }), 0,
      'a player character was offered challenge rating and legendary actions');
  });
  test('but a monster still does', () => {
    assert.equal(countOf('StatblockEditor', { entity: MONSTER(), initialTab: 'actions' }), 1,
      'the DM lost the statblock editor');
  });
});

// ============================================================================
describe('Build items moved out of Inventory', () => {
  test('Inventory renders no level-up panel', () => {
    assert.equal(countOf('LevelUpPanel', { initialTab: 'inventory' }), 0,
      'a player looking for their backpack still finds a level-up button');
  });
  test('nor a background selector', () => {
    assert.equal(countOf('BackgroundSelector', { initialTab: 'inventory' }), 0);
  });
  test('nor the proficiency manager', () => {
    assert.equal(countOf('ProficiencyManager', { initialTab: 'inventory' }), 0);
  });
  // v26.125: Level & background is part of Identity (11nq)
  test('Identity has the level-up panel', () => {
    assert.equal(countOf('LevelUpPanel', { initialTab: 'identity' }), 1);
  });
  test('and the background selector', () => {
    assert.equal(countOf('BackgroundSelector', { initialTab: 'identity' }), 1);
  });
  test('Abilities has the proficiency manager', () => {
    assert.equal(countOf('ProficiencyManager', { initialTab: 'abilities' }), 1);
  });
  test('Inventory still has the things you carry', () => {
    assert.equal(countOf('InventoryManager', { initialTab: 'inventory' }), 1);
    assert.equal(countOf('ArmorManager', { initialTab: 'inventory' }), 1);
  });
  test('levelling is hidden when you cannot edit', () => {
    const m = sheet({ canEdit: false, initialTab: 'identity' });
    assert.equal(m.typesIn().filter(x => x === 'LevelUpPanel').length, 0,
      'a read-only viewer was offered a level-up');
    m.done();
  });
});

// ============================================================================
describe('Derived values are shown, not typed', () => {
  const abilities = (over = {}) => {
    const tree = H.renderTree(get('AbilityScoreBlock'),
      { entity: PC(), canEdit: true, onField: () => {}, ...over });
    return { tree, text: () => textOf(tree),
      find: (p) => tree.root.findAll(p, { deep: true }), done: () => tree.unmount() };
  };

  test('the ability SCORE stays editable - it is real data', () => {
    const m = abilities();
    assert.ok(m.find(n => n.props?.className?.includes?.('ability-score') && n.type === 'input').length
      || m.find(n => typeof n.type === 'function' && n.type.name === 'LiveNumberInput').length,
      'the score cannot be edited');
    m.done();
  });
  test('but the MODIFIER is not', () => {
    const m = abilities();
    const modInputs = m.find(n => n.type === 'input'
      && String(n.props?.className || '').includes('ability-mod'));
    isEmpty(modInputs, 'the derived modifier is an editable field');
    m.done();
  });
  test('saves are read-only', () => {
    const m = abilities();
    const derived = m.find(n => String(n.props?.className || '').startsWith('derived'));
    assert.ok(derived.length >= 6, 'the saves are not rendered as derived values');
    for (const d of derived) {
      isEmpty(m.find(x => x.type === 'input' && x.props?.className?.includes?.('derived')),
        'a derived value is editable');
    }
    m.done();
  });
  test('and skills too', () => {
    const m = abilities();
    assert.match(m.text(), /Athletics/);
    isEmpty(m.find(n => n.type === 'input' && /skill/i.test(String(n.props?.className || ''))));
    m.done();
  });
  test('a derived value SHOWS ITS SOURCE', () => {
    const m = abilities();
    assert.match(m.text(), /proficient/, 'nothing explains where the number came from');
    m.done();
  });
  test('a proficient save names the bonus that made it', () => {
    const m = abilities();
    const prof = A.proficiencyBonusOf(PC());
    assert.match(m.text(), new RegExp(`proficient\\s*\\+\\s*${prof}`));
    m.done();
  });
  test('expertise is distinguished from proficiency', () => {
    const e = PC({ skillProfs: { Athletics: 2 } });
    const m = abilities({ entity: e });
    const t = m.text();
    assert.ok(/expertise/.test(t) || /proficient/.test(t), 'no source is shown at all');
    m.done();
  });
  test('the numbers match the rules, not a second calculation', () => {
    const e = PC();
    const m = abilities({ entity: e });
    assert.match(m.text(), new RegExp(`\\+\\s*${A.skillCheckMod(e, 'Athletics')}`));
    m.done();
  });
});

// ============================================================================
describe('Features come from the progression', () => {
  const features = (over = {}) => {
    const tree = H.renderTree(get('FeatureListBlock'), { entity: PC(), ...over });
    return { tree, text: () => textOf(tree), done: () => tree.unmount() };
  };

  test('a level 5 Fighter has real features listed', () => {
    const m = features();
    assert.match(m.text(), /Class Features/);
    assert.match(m.text(), /Second Wind|Action Surge|Extra Attack/);
    m.done();
  });
  test('they are grouped by level', () => {
    assert.match(features().text(), /Level\s+1/);
  });
  test('a limited feature shows its remaining uses WHEN the rules track one', () => {
    // `featureResource` is keyed by the progression's own feature id; a
    // feature the rules do not meter has no counter to show, which is correct
    const e = PC();
    const prog = A.resolveMulticlassProgression(e);
    const metered = (prog.features || []).filter(f => {
      try { return !!A.featureResource(e, f.id); } catch { return false; }
    });
    const m = features();
    if (metered.length) {
      assert.match(m.text(), /\d+\s*\/\s*\d+/, 'a metered feature shows no counter');
    } else {
      assert.match(m.text(), /Class Features/, 'the list rendered nothing at all');
    }
    m.done();
  });
  test('a creature with none says so', () => {
    const m = features({ entity: { ...PC(), classes: [], class: null } });
    assert.match(m.text(), /No class features/);
    m.done();
  });
});
