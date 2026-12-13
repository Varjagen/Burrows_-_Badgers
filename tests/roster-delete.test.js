'use strict';
// ============================================================================
// DELETE FROM THE ROSTER (v26.147)
// ----------------------------------------------------------------------------
// v26.97 left "Delete entity" only on the sheet's GM tab, and a GM could not
// find a way to delete a creature from the roster. Each roster card has a
// Delete button again, calling the same handler as the sheet (the App's
// deleteEntityById: confirm, then ENTITY_DELETE). (CONTRACT 11om)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');
const { loadApp } = require('./load-app.js');

const H = loadRender();
const A = loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function world() {
  const st = A.migrateState(A.makeDefaultState());
  const base = (id, name, type) => ({ id, name, type, conditions: [], items: [], weapons: [], spellbook: [],
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 7, max: 7 } });
  st.entities = { gob: base('gob', 'Goblin', 'Monster'), wren: base('wren', 'Wren', 'PC') };
  st.entityOrder = ['gob', 'wren'];
  st.tokens = { t1: { id: 't1', entityId: 'gob', mapId: st.currentMapId, x: 100, y: 100, visible: true } };
  return st;
}
function roster(props = {}) {
  const st = world();
  const tree = H.renderTree(get('EntitySidebar'), { state: st, dispatch: () => {}, onNewEntity: () => {},
    onSelectEntity: () => {}, selectedEntityId: null, onOpenSheet: () => {}, ...props });
  const dels = tree.root.findAll(n => n.type === 'button' && /^Delete /.test(String(n.props?.['aria-label'] || '')), { deep: true });
  return { st, tree, dels };
}

describe('roster delete', () => {
  test('every card has a Delete button, and it deletes THAT entity', () => {
    const asked = [];
    const { st, tree, dels } = roster({ onDeleteEntity: (id) => asked.push(id) });
    assert.equal(dels.length, Object.keys(st.entities).length);
    assert.deepEqual(dels.map(d => d.props['aria-label']), ['Delete Goblin', 'Delete Wren']);
    H.act(() => dels[1].props.onClick());
    assert.deepEqual(asked, ['wren']);
    tree.unmount();
  });
  test('without a handler there is no Delete button', () => {
    const { tree, dels } = roster();
    assert.equal(dels.length, 0);
    tree.unmount();
  });
  test('the App passes its one delete handler to both rosters', () => {
    const uses = SRC.match(/<EntitySidebar[\s\S]*?\/>/g) || [];
    assert.equal(uses.length, 2);
    for (const u of uses) assert.match(u, /onDeleteEntity=\{deleteEntityById\}/);
  });
  test('ENTITY_DELETE removes the entity and its tokens', () => {
    const st = world();
    const out = A.reducer(st, { type: 'ENTITY_DELETE', id: 'gob' });
    assert.equal(out.entities.gob, undefined);
    assert.equal(Object.values(out.tokens).some(t => t.entityId === 'gob'), false);
    assert.deepEqual(out.entityOrder, ['wren']);
  });
});
