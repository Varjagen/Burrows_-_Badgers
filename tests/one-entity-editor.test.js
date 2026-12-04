'use strict';
// ============================================================================
// ONE CANONICAL ENTITY EDITOR (v14.5)
// ----------------------------------------------------------------------------
// Every sidebar card carried two buttons - a pencil opening `EntityForm` in a
// modal, a scroll opening `CharacterSheet` - and the token context menu offered
// both again plus a third route. Two full editors for the same entity, one icon
// apart, overlapping on name, level, class, player name, AC, HP, abilities,
// conditions and portrait, in different layouts with different field sets.
//
// `EntityForm` was NOT redundant: it is the only home for faction, nature,
// passive hiding, Nimble Escape, rolls-initiative, light source and token
// image. Deleting it would have repeated the capability loss of § 11dx. It is a
// TAB of the sheet now, so there is one editor with two doors into it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const orc = { id: 'o', name: 'Orc', type: 'Monster', conditions: [], items: [], weapons: [],
  hp: { current: 5, max: 5 }, stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
const sheet = (isDM, tab, canEdit = true) => {
  const tree = H.renderTree(get('CharacterSheet'), { entity: orc, canEdit, isDM,
    onField: () => {}, sheetMode: 'edit', initialTab: tab });
  const html = JSON.stringify(tree.toJSON() ?? '');
  tree.unmount();
  return html;
};

// ============================================================================
describe('The entity fields are a section of the sheet', () => {
  test('a DM sees an Entity tab', () => {
    assert.match(sheet(true, 'overview'), /Entity/);
  });

  test('a player does not', () => {
    assert.equal(/\u2699 Entity/.test(sheet(false, 'overview')), false,
      'a player was offered the DM entity editor');
  });

  test('nor does a DM on a read-only sheet', () => {
    assert.equal(/\u2699 Entity/.test(sheet(true, 'overview', false)), false);
  });

  test('the tab renders the real EntityForm', () => {
    const html = sheet(true, 'entity');
    assert.match(html, /Token Image/);
    assert.match(html, /Nimble Escape/);
  });

  test('including the fields the sheet never had', () => {
    // the reason EntityForm could not simply be deleted
    // Faction and Nature sit behind a collapsed section, so the assertion uses
    // labels the tab paints immediately
    const html = sheet(true, 'entity');
    for (const label of ['Token Image', 'Nimble Escape', 'Challenge']) {
      assert.ok(html.includes(label), `${label} was lost in the merge`);
    }
  });

  test('and it saves through the sheet own field path', () => {
    // two surfaces writing two ways is how they drift apart
    // the window follows the block rather than guessing a length: v15.1 added
    // the Delete/Duplicate row above the form and pushed this past 500 chars
    const i = SRC.indexOf("{tab === 'entity' && (");
    const block = SRC.slice(i, SRC.indexOf("{tab === 'features' && (", i));
    assert.match(block, /onSave=\{\(next\) => \{ onField\(next\); \}\}/);
  });
});

describe('There is one door per purpose', () => {
  test('the sidebar no longer opens a rival modal', () => {
    const i = SRC.indexOf('title="Edit entity fields"');
    assert.ok(i > 0, 'the sidebar cog is missing');
    assert.match(SRC.slice(i - 200, i + 120), /onOpenSheet\(e, 'entity'\)/);
  });

  test('and no sidebar button calls onEditEntity for an existing entity', () => {
    assert.equal(/onClick=\{\(\) => onEditEntity\(e\)\}/.test(SRC), false,
      'a card still opens the second editor');
  });

  test('the context menu offers Entity fields, not "Edit entity"', () => {
    assert.equal(/\u270e<\/span> Edit entity/.test(SRC), false);
    assert.match(SRC, /Entity fields/);
  });

  test('and its details entry says what it is', () => {
    // "Open details" sat beside two editors with no stated difference; it is
    // the play-time panel and never edited anything
    assert.match(SRC, /<span className="ctx-icon">\u25c8<\/span> Actions/);
  });

  test('the Entity entry is DM-only', () => {
    const i = SRC.indexOf('Entity fields');
    assert.match(SRC.slice(i - 300, i), /onEditEntity &&/);
  });
});

describe('The tab argument actually arrives', () => {
  test('the DM shell tracks which tab to open on', () => {
    assert.match(SRC, /const \[sheetTab, setSheetTab\] = useState\(null\);/);
  });

  test('and hands it to the sheet', () => {
    assert.match(SRC, /<DMSheetModal[^>]*initialTab=\{sheetTab\}/);
    assert.match(SRC, /function DMSheetModal\(\{[^}]*initialTab = null/);
  });

  test('and clears it on close, so the next open is not sticky', () => {
    assert.match(SRC, /setSheetEntityId\(null\); setSheetTab\(null\);/);
  });

  test('opening on the entity tab lands there', () => {
    assert.match(sheet(true, 'entity'), /Token Image/);
  });

  test('opening without one lands on overview', () => {
    assert.equal(/Token Image/.test(sheet(true, null)), false);
  });
});

describe('EntityForm still creates new entities', () => {
  test('the New Entity route is untouched', () => {
    // the modal remains for CREATION, where a single form beats a tabbed sheet
    assert.match(SRC, /const newEntity = \(\) => onEditEntity\(makeEntity\(\)\);/);
    assert.match(SRC, /New Entity/);
  });

  test('and EntityForm is defined exactly once', () => {
    assert.equal((SRC.match(/function EntityForm\(/g) || []).length, 1);
  });
});

// ============================================================================
// DELETE AND DUPLICATE HAD NO DOOR (v15.1)
// ----------------------------------------------------------------------------
// `ENTITY_DELETE` had exactly one dispatcher: a footer gated on
// `state.entities[editingEntity.id]`. After v14.5, `setEditingEntity` is only
// ever called with a BRAND NEW entity - `makeEntity()` from +New, or one built
// from a stat block - so that lookup was always `undefined` and the footer
// never rendered.
//
// A DM could remove a token from the map but never delete the creature, so the
// Roster grew without bound across a campaign. Duplicate went the same way.
//
// The reducers were fine the whole time. Only the way in was gone - which is
// why nothing failed and no test noticed.
// ============================================================================
describe('The destructive actions have a door again', () => {
  const calls = [];
  const entityTab = (isDM = true, handlers = true) => {
    calls.length = 0;
    const tree = H.renderTree(get('CharacterSheet'), { entity: orc, canEdit: true, isDM,
      onField: () => {}, sheetMode: 'edit', initialTab: 'entity',
      ...(handlers ? { onDeleteEntity: (id) => calls.push(['delete', id]),
        onDuplicateEntity: (id) => calls.push(['duplicate', id]) } : {}) });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join(' ');
    };
    const button = (label) => tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => text(b).trim() === label);
    const html = JSON.stringify(tree.toJSON() ?? '');
    return { tree, button, html, done: () => tree.unmount() };
  };

  test('Delete entity is reachable', () => {
    const t = entityTab();
    assert.ok(t.button('Delete entity'), 'a DM still cannot delete a creature');
    t.done();
  });

  test('Duplicate is reachable', () => {
    const t = entityTab();
    assert.ok(t.button('Duplicate'));
    t.done();
  });

  test('Delete dispatches for THIS entity', () => {
    const t = entityTab();
    H.act(() => { t.button('Delete entity').props.onClick(); });
    assert.deepEqual([...calls[0]], ['delete', 'o']);
    t.done();
  });

  test('Duplicate does too', () => {
    const t = entityTab();
    H.act(() => { t.button('Duplicate').props.onClick(); });
    assert.deepEqual([...calls[0]], ['duplicate', 'o']);
    t.done();
  });

  test('a player never sees them', () => {
    const t = entityTab(false);
    assert.equal(/Delete entity/.test(t.html), false);
    t.done();
  });

  test('nor does a shell that passes no handlers', () => {
    const t = entityTab(true, false);
    assert.equal(/Delete entity/.test(t.html), false,
      'the row rendered with nothing behind it');
    t.done();
  });

  test('the DM shell wires both through', () => {
    assert.match(SRC, /onDeleteEntity=\{deleteEntityById\} onDuplicateEntity=\{duplicateEntityById\}/);
    assert.match(SRC, /function DMSheetModal\(\{[^}]*onDeleteEntity = null/);
  });

  test('and the handlers no longer depend on editingEntity', () => {
    // that was the whole bug: they read a value that is always a new entity
    assert.match(SRC, /const deleteEntityById = \(entityId\) => \{/);
    assert.match(SRC, /const duplicateEntityById = \(entityId\) => \{/);
  });
});

describe('The reducers were never the problem', () => {
  const { loadApp } = require('./load-app.js');
  const A = loadApp();
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { o: { id: 'o', name: 'Orc', type: 'Monster', conditions: [], stats: {} } };
    st.tokens = { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0 } };
    st.maps = { m: { id: 'm' } };
    st.currentMapId = 'm';
    return st;
  };

  test('deleting removes the entity', () => {
    assert.equal(A.reducer(world(), { type: 'ENTITY_DELETE', id: 'o' }).entities.o, undefined);
  });

  test('and its tokens with it', () => {
    const after = A.reducer(world(), { type: 'ENTITY_DELETE', id: 'o' });
    assert.equal(Object.keys(after.tokens).length, 0);
  });

  test('duplicating makes a copy', () => {
    const after = A.reducer(world(), { type: 'ENTITY_DUPLICATE', id: 'o' });
    assert.equal(Object.keys(after.entities).length, 2);
    assert.ok(Object.values(after.entities).some(e => /copy/i.test(e.name)));
  });
});

describe('No reducer action is left with no caller', () => {
  // the general form of this bug: a working reducer nobody can reach. The
  // orphan audit finds actions with no CASE; this finds cases with no DISPATCH.
  const cases = [...SRC.matchAll(/case '([A-Z_]+)':/g)].map(m => m[1]);
  const dispatched = new Set([...SRC.matchAll(/type: '([A-Z_]+)'/g)].map(m => m[1]));

  // v15.1: four ENTITY_ actions have a reducer case and test coverage but no
  // UI dispatcher - reachable by tests, not by a DM. They are recorded rather
  // than asserted away, so the number cannot grow quietly while looking clean.
  // v26.54: ENTITY_RESURRECT and ENTITY_REPAIR have a door now, the DM's
  // token menu (CONTRACT 11kw)
  // v26.55: and ENTITY_TEMP_HP_GRANT is the token menu's "+ Temp" (11kx)
  // v26.84: and ENTITY_TEMP_HP_SET is the GM sheet's Temp HP field (11ma)
  const KNOWN_UNREACHABLE = [];

  test('no NEW entity action loses its dispatcher', () => {
    const orphans = [...new Set(cases)]
      .filter(c => c.startsWith('ENTITY_') && !dispatched.has(c))
      .filter(c => !KNOWN_UNREACHABLE.includes(c));
    assert.deepEqual(orphans, [], `no dispatcher for: ${orphans.join(', ')}`);
  });

  test('and the known-unreachable list has not grown', () => {
    const orphans = [...new Set(cases)]
      .filter(c => c.startsWith('ENTITY_') && !dispatched.has(c));
    assert.equal(orphans.length, KNOWN_UNREACHABLE.length,
      `unreachable entity actions: ${orphans.join(', ')}`);
  });

  test('and the two that broke are dispatched from a live path', () => {
    for (const action of ['ENTITY_DELETE', 'ENTITY_DUPLICATE']) {
      const i = SRC.indexOf(`type: '${action}'`);
      assert.ok(i > 0, `${action} is dispatched nowhere`);
      // the dispatcher must take an id rather than read editingEntity
      const fn = SRC.slice(Math.max(0, i - 400), i);
      assert.match(fn, /\(entityId\) =>/, `${action} is still gated on editingEntity`);
    }
  });
});

// ============================================================================
// THE ENTITY TAB CLOBBERED LIVE STATE (v15.6)
// ----------------------------------------------------------------------------
// Every other tab commits on blur through `LiveInput`. The Entity tab embedded
// `EntityForm`, which seeds `useState(() => initial)` ONCE, never re-syncs, and
// wrote its whole 19-key snapshot through `onField`.
//
// Render the sheet on the Entity tab, take the monster to 3/10 and Poisoned as
// a round would, then press Save:
//
//   entity is really at hp 3, conditions ['Poisoned']
//   patch written: hp = {"current":10,"max":10}   conditions = []
//
// A DM who left the tab open during a round and saved a note silently healed
// the monster and cured its condition. Switching tabs without pressing Save
// threw the edits away instead, with no warning.
// ============================================================================
describe('The Entity tab commits like its siblings', () => {
  const React = H.React;
  const drive = () => {
    let entity = { id: 'o', name: 'Orc', type: 'Monster', conditions: [], items: [],
      weapons: [], hp: { current: 10, max: 10 }, notes: '',
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
    const patches = [];
    const props = () => ({ entity, canEdit: true, isDM: true, sheetMode: 'edit',
      initialTab: 'entity', onField: (p) => patches.push(p) });
    const CS = get('CharacterSheet');
    const tree = H.renderTree(CS, props());
    const sync = () => H.act(() => { tree.update(React.createElement(CS, props())); });
    return {
      tree, patches,
      hurt: () => { entity = { ...entity, hp: { current: 3, max: 10 },
        conditions: ['Poisoned'] }; sync(); },
      type: (value) => {
        const ta = tree.root.findAll(n => n.type === 'textarea', { deep: true })[0];
        H.act(() => { ta.props.onChange({ target: { value } }); });
      },
      blur: () => {
        const root = tree.root.findAll(n => typeof n.type === 'string'
          && String(n.props?.className || '') === 'form-grid', { deep: true })[0];
        H.act(() => { root.props.onBlur && root.props.onBlur(); });
      },
      html: () => JSON.stringify(tree.toJSON() ?? ''),
      done: () => tree.unmount(),
    };
  };

  test('an edit commits on blur, with no Save press', () => {
    const d = drive();
    d.type('ambush leader');
    d.blur();
    assert.equal(d.patches.length, 1, 'the edit was lost on tab switch instead');
    d.done();
  });

  test('THE BUG: a round of combat is not written back', () => {
    const d = drive();
    d.hurt();
    d.type('ambush leader');
    d.blur();
    assert.equal(d.patches.some(p => p.hp !== undefined), false,
      'saving a note healed the monster');
    assert.equal(d.patches.some(p => p.conditions !== undefined), false,
      'saving a note cured its condition');
    d.done();
  });

  test('the patch carries only what the form changed', () => {
    const d = drive();
    d.hurt();
    d.type('ambush leader');
    d.blur();
    assert.deepEqual(Object.keys(d.patches[0]).sort(), ['abilities']);
    d.done();
  });

  test('an untouched form writes nothing at all', () => {
    const d = drive();
    d.hurt();
    d.blur();
    assert.equal(d.patches.length, 0, 'a blur with no edit still wrote a patch');
    d.done();
  });

  test('a second edit still commits after the first re-baselines', () => {
    const d = drive();
    d.type('one'); d.blur();
    d.type('two'); d.blur();
    assert.equal(d.patches.length, 2);
    assert.equal(d.patches[1].abilities, 'two');
    d.done();
  });

  test('the footer no longer promises Save and Cancel', () => {
    // both are untrue once every field commits on blur
    const d = drive();
    assert.match(d.html(), /Changes are saved as you make them/);
    d.done();
  });

  test('the form is remounted per entity', () => {
    // a baseline belonging to a creature you are no longer looking at would
    // diff every field of the new one as "changed"
    const i = SRC.indexOf('<EntityForm');
    assert.match(SRC.slice(i, i + 400), /key=\{entity\.id\}/);
  });

  test('and the standalone create form still uses Save', () => {
    // `live` is the embedded case only; creating an entity has nothing to
    // autosave into yet
    assert.match(SRC, /onClick=\{\(\) => onSave\(entity\)\}/);
  });
});

// ============================================================================
// ONE COMMIT MODEL, AND A COMMENT THAT IS TRUE (v15.7)
// ----------------------------------------------------------------------------
// The Roster's three buttons had two commit models one click apart. After
// § 11es the sheet autosaves throughout, so the cog and the scroll agree; only
// "+ New" keeps an explicit Save, because an entity that does not exist yet has
// nothing to autosave into.
//
// And the v14.5 comment claimed the scroll "opens it where you last were" while
// `DMSheetModal` always remounted with `initialTab={null}` - so it always
// landed on Overview. The comment described an intention, not the code.
// ============================================================================
describe('The sheet remembers the tab you were on', () => {
  test('DMSheetModal forwards tab changes', () => {
    assert.match(SRC, /function DMSheetModal\(\{[^}]*onTabChange = null/);
    // the window follows the component rather than guessing a length
    const i = SRC.indexOf('function DMSheetModal');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /onTabChange=\{onTabChange\}/);
  });

  test('it actually fires when a tab is clicked', () => {
    const st = { entities: { o: orc }, tokens: {}, chat: [], initiative: { active: false } };
    let seen = null;
    const tree = H.renderTree(get('DMSheetModal'), { state: st, entityId: 'o',
      dispatch: () => {}, onClose: () => {}, initialTab: 'abilities',
      onTabChange: (t) => { seen = t; } });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const inventory = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('csheet-tab'), { deep: true })
      .find(b => text(b).includes('Inventory'));
    H.act(() => { inventory.props.onClick(); });
    assert.equal(seen, 'inventory');
    tree.unmount();
  });

  test('the DM shell stores it', () => {
    assert.match(SRC, /const \[lastSheetTab, setLastSheetTab\] = useState\(null\);/);
    assert.match(SRC, /onTabChange=\{\(t\) => setLastSheetTab\(t\)\}/);
  });

  test('and opening with no explicit tab restores it', () => {
    // this is what makes the comment true
    assert.equal((SRC.match(/setSheetTab\(tab \|\| lastSheetTab\)/g) || []).length, 2,
      'a roster or context-menu route still ignores the remembered tab');
  });

  test('an explicit tab still wins', () => {
    // the cog must always reach the Entity tab, wherever you were last
    assert.match(SRC, /onOpenSheet\(e, 'entity'\)/);
  });

  test('closing clears the one-shot tab but not the memory', () => {
    assert.match(SRC, /setSheetEntityId\(null\); setSheetTab\(null\);/);
    assert.equal(/setLastSheetTab\(null\)/.test(SRC), false,
      'the memory is wiped on close, so it can never be restored');
  });
});

describe('The Roster buttons agree about committing', () => {
  const opened = (tab) => {
    const tree = H.renderTree(get('CharacterSheet'), { entity: orc, canEdit: true,
      isDM: true, onField: () => {}, sheetMode: 'edit', initialTab: tab });
    const html = JSON.stringify(tree.toJSON() ?? '');
    tree.unmount();
    return html;
  };

  test('the Entity tab autosaves', () => {
    assert.match(opened('entity'), /Changes are saved as you make them/);
  });

  test('so neither Roster button offers a Save', () => {
    // two commit models one click apart was the complaint
    assert.equal(/>Save</.test(opened('entity')), false);
    assert.equal(/>Save</.test(opened('overview')), false);
  });

  test('+ New keeps its Save, and that is the one real difference', () => {
    const i = SRC.indexOf('function EntityForm');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /onClick=\{\(\) => onSave\(entity\)\}/);
    // the reasoning is on the footer, wrapped across two lines
    assert.match(block, /there is nothing to autosave/);
  });

  test('and the comment describes the buttons that exist', () => {
    assert.equal(/the scroll opens it where you last were/.test(SRC), false,
      'the comment still promises behaviour the code did not have');
    assert.match(SRC, /the scroll returns to the tab you last used/);
  });
});
