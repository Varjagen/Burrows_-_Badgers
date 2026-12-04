'use strict';
// ============================================================================
// THE GM CAN SET WHAT PLAYERS MAY EDIT (v11.6)
// ----------------------------------------------------------------------------
// `playerPermissions` has been the authority behind `canPlayerWriteField` since
// v9.58 - and NOTHING WROTE IT. No reducer case, no control. The defaults were
// the only value a table could ever have, so "ability scores need GM approval"
// was a rule every campaign was permanently stuck with.
//
// This is the § 11co shape from the other side: not a producer with no
// consumer, but a consumer with no producer.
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
const reducer = get('reducer');
// `const` declarations are not on the render sandbox's global, so the label map
// is read from source. Asserting the parse found something first: an empty map
// would make the "a row for every area" test pass vacuously.
const PERM_LABELS = (() => {
  const block = SRC.match(/const PLAYER_PERM_LABELS = \{([\s\S]*?)\n\};/)[1];
  return [...block.matchAll(/^\s*(\w+): '([^']+)'/gm)].map(m => ({ key: m[1], label: m[2] }));
})();
const can = get('canPlayerWriteField');

const player = (state) => ({ isDM: false, owns: true, sheetMode: 'edit', state });
const set = (state, patch) => reducer(state, { type: 'PLAYER_PERMS_SET', patch });
const base = () => ({ entities: {}, chat: [] });

// ============================================================================
describe('The setting changes what a player may do', () => {
  test('by default ability scores need approval', () => {
    const v = can('stats', player(base()));
    assert.equal(v.ok, false);
    assert.equal(v.action, 'submit_request');
  });

  test('set to Free, the player just edits them', () => {
    const st = set(base(), { abilityScores: 'allow' });
    assert.equal(can('stats', player(st)).ok, true);
  });

  test('set to Locked, the change is refused rather than requested', () => {
    const st = set(base(), { abilityScores: 'deny' });
    const v = can('stats', player(st));
    assert.equal(v.ok, false);
    assert.equal(v.action, null, 'a locked field should not offer to ask');
  });

  test('each area is independent', () => {
    const st = set(base(), { abilityScores: 'allow', levelUp: 'deny' });
    assert.equal(can('stats', player(st)).ok, true);
    assert.equal(can('level', player(st)).ok, false);
  });

  test('turning sheet editing off locks the lot', () => {
    const st = set(base(), { buildEditing: false });
    for (const f of ['money', 'stats', 'items', 'level']) {
      assert.equal(can(f, player(st)).ok, false, `${f} was still writable`);
    }
  });

  test('and the GM is never affected by any of it', () => {
    const st = set(base(), { buildEditing: false, abilityScores: 'deny' });
    const gm = { isDM: true, owns: true, sheetMode: 'edit', state: st };
    assert.equal(can('stats', gm).ok, true);
    assert.equal(can('money', gm).ok, true);
  });

  test('a partial patch leaves the other areas alone', () => {
    const st = set(set(base(), { levelUp: 'allow' }), { inventory: 'deny' });
    assert.equal(get('playerPermissions')(st).levelUp, 'allow');
    assert.equal(get('playerPermissions')(st).inventory, 'deny');
  });

  test('the change is announced, because it changes what everyone may do', () => {
    const st = set(base(), { abilityScores: 'allow' });
    assert.match(st.chat.map(c => c.text).join(' '), /Ability scores: allow/);
  });

  test('an empty patch says nothing', () => {
    assert.equal(set(base(), {}).chat.length, 0);
  });

  test('it survives a save and reload', () => {
    const st = set(base(), { abilityScores: 'allow' });
    const back = get('migrateState')(JSON.parse(JSON.stringify(st)));
    assert.equal(get('playerPermissions')(back).abilityScores, 'allow');
  });
});

// ============================================================================
describe('The control exists, for the GM only', () => {
  const mount = (props = {}) => {
    const changed = [];
    const tree = H.renderTree(get('SettingsModal'), {
      settings: { theme: 'dark' }, onChange: () => {}, onClose: () => {},
      mode: 'dm', mapScale: 1, onMapScaleChange: () => {},
      table: { worlds: ['dnd'] }, onTableChange: () => {},
      perms: get('playerPermissions')(base()),
      onPermsChange: (p) => changed.push(p), ...props });
    const tabs = () => tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('settings-tab'), { deep: true });
    const modes = () => tree.root.findAll(n => n.type === 'button'
      && /(^|\s)perm-mode(\s|$)/.test(String(n.props?.className || '')), { deep: true });
    const html = () => JSON.stringify(tree.toJSON() ?? '');
    return { tree, tabs, modes, html, changed, done: () => tree.unmount() };
  };
  const gameplay = (props) => {
    const m = mount(props);
    const tab = m.tabs().find(t => JSON.stringify(t.props.children).includes('Gameplay'));
    H.act(() => { tab.props.onClick(); });
    return m;
  };

  test('the GM sees a sheet-edit section', () => {
    const m = gameplay();
    assert.match(m.html(), /Player sheet edits/);
    m.done();
  });

  test('with a row for every build area', () => {
    const m = gameplay();
    assert.ok(PERM_LABELS.length >= 4, 'the label map did not parse');
    for (const { label } of PERM_LABELS) {
      assert.ok(m.html().includes(label), `${label} has no control`);
    }
    m.done();
  });

  test('three modes per area', () => {
    const m = gameplay();
    assert.equal(m.modes().length, PERM_LABELS.length * 3);
    m.done();
  });

  test('clicking one reports the change', () => {
    const m = gameplay();
    H.act(() => { m.modes()[0].props.onClick(); });
    assert.equal(m.changed.length, 1);
    assert.equal(Object.keys(m.changed[0]).length, 1, 'a click should set one area');
    m.done();
  });

  test('a PLAYER is not shown the control at all', () => {
    const m = gameplay({ mode: 'player' });
    assert.equal(/Player sheet edits/.test(m.html()), false,
      'a player could set their own permissions');
    m.done();
  });

  test('turning sheet editing off hides the per-area rows', () => {
    const m = gameplay({ perms: { ...get('playerPermissions')(base()), buildEditing: false } });
    assert.equal(m.modes().length, 0, 'the rows contradict the master switch');
    m.done();
  });

  test('the GM mount passes the real permissions and a dispatcher', () => {
    assert.match(SRC, /perms=\{playerPermissions\(state\)\}/);
    assert.match(SRC, /onPermsChange=\{\(patch\) => dispatch\(\{ type: 'PLAYER_PERMS_SET', patch \}\)\}/);
  });

  test('the grid is styled', () => {
    for (const cls of ['.perm-grid', '.perm-row', '.perm-mode']) {
      assert.ok(CSS.includes(`${cls} {`), `${cls} has no rule`);
    }
  });
});
