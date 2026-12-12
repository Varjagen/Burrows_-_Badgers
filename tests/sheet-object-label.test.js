'use strict';
// ============================================================================
// AN OBJECT IS AN OBJECT (v26.126, CONTRACT 11nr)
// ----------------------------------------------------------------------------
// Sheet step 3a and REMAINING-ISSUES 6a:
//   - the GM's roster called an iron chest "NPC 10/10 AC 10", and a Label
//     showed hit points and an AC it does not have;
//   - the roster read the stored `ac`, so a character listed as AC 10 (or no
//     AC at all) while their sheet worked out 13 from Dexterity;
//   - an object's and a label's sheet named its tabs Overview and Biography,
//     and put the GM's own fields among the object's.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const label = get('rosterTypeLabel');

describe('the roster names what each entry is', () => {
  test('an object is "Object"', () => assert.equal(label({}, { type: 'Object', role: '' }), 'Object'));
  test('a label is "Label"', () => assert.equal(label({}, { type: 'Label' }), 'Label'));
  test('a neutral beast is a beast, with its challenge when it has one', () => {
    assert.equal(label({}, { type: 'Neutral Beast' }), 'Beast');
    assert.equal(label({}, { type: 'Neutral Beast', cr: '1/4' }), 'Beast, CR 1/4');
  });
  test('an NPC is still named by its role, or "NPC"', () => {
    assert.equal(label({}, { type: 'NPC', role: 'Innkeeper' }), 'Innkeeper');
    assert.equal(label({}, { type: 'NPC' }), 'NPC');
  });
});

describe('the roster shows the AC the sheet shows, and nothing a label lacks', () => {
  const st = () => {
    const s = A.migrateState(A.makeDefaultState());
    const pc = A.makeEntity({ id: 'pc', name: 'Wren', type: 'PC', class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], ac: 10,
      stats: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 } });
    const chest = A.makeEntity({ id: 'chest', name: 'Iron chest', type: 'Object' });
    const gate = A.makeEntity({ id: 'gate', name: 'Ruined gate', type: 'Label' });
    s.entities = { pc, chest, gate };
    s.entityOrder = ['pc', 'chest', 'gate'];
    return s;
  };
  const cards = () => {
    const s = st();
    const t = H.renderTree(get('EntitySidebar'), { state: s, dispatch: () => {}, onNewEntity: () => {}, onSelectEntity: () => {}, selectedEntityId: null, onOpenSheet: () => {} });
    const out = {};
    for (const c of t.root.findAll(n => n.type === 'div' && n.props?.className === 'entity-info', { deep: true })) {
      const name = textOf(c.findAll(n => n.props?.className === 'entity-name', { deep: true })[0]).trim();
      out[name] = { meta: textOf(c.findAll(n => n.props?.className === 'entity-meta', { deep: true })[0]).replace(/\s+/g, ' ').trim(),
        ac: c.findAll(n => n.type === 'span' && n.props['data-roster-ac'] !== undefined, { deep: true }).map(n => textOf(n).replace(/\s+/g, ' ').trim()) };
    }
    t.unmount();
    return { out, s };
  };
  test('an iron chest lists as an Object', () => {
    assert.match(cards().out['Iron chest'].meta, /^Object /);
  });
  test('a label lists with no hit points and no AC', () => {
    const { meta, ac } = cards().out['Ruined gate'];
    assert.equal(meta, 'Label');
    assert.deepEqual(ac, []);
  });
  test('a character lists the AC its sheet and summary show, not the stored number', () => {
    const { out, s } = cards();
    const want = `AC ${get('sheetAcOf')(s.entities.pc)}`;
    assert.deepEqual(out.Wren.ac, [want]);
    assert.equal(get('sheetAcOf')(s.entities.pc), 13);
  });
});

describe('an object\'s and a label\'s sheet', () => {
  const sheet = (entity, { isDM = true, tab } = {}) => {
    const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: 'edit', campaignState: A.migrateState(A.makeDefaultState()), initialTab: tab, onField: () => {} });
    const all = (p) => t.root.findAll(p, { deep: true });
    const res = {
      tabs: all(n => n.props?.role === 'tab').map(n => [n.props['data-tab'], textOf(n).replace(/^\S+\s/, '').trim()]),
      gmBlock: all(n => n.type === 'section' && n.props['aria-label'] === 'GM only').length,
      typeSelect: all(n => n.type === 'select' && String(n.props.id || '').startsWith('csheet-type-')).length,
      text: textOf({ children: [t.toJSON()].flat() }),
    };
    t.unmount();
    return res;
  };
  const CHEST = () => A.makeEntity({ id: 'chest', name: 'Iron chest', type: 'Object' });
  const GATE = () => A.makeEntity({ id: 'gate', name: 'Ruined gate', type: 'Label' });
  test('an object\'s tabs are Object, Interact, Description and, for the GM, GM', () => {
    assert.deepEqual(sheet(CHEST()).tabs, [['overview', 'Object'], ['interact', 'Interact'], ['biography', 'Description'], ['gm', 'GM']]);
    assert.deepEqual(sheet(CHEST(), { isDM: false }).tabs.map(t => t[0]), ['overview', 'interact', 'biography']);
  });
  test('a label\'s tabs are Label, Description and, for the GM, GM', () => {
    assert.deepEqual(sheet(GATE()).tabs, [['overview', 'Label'], ['biography', 'Description'], ['gm', 'GM']]);
  });
  for (const [what, make] of [['an object', CHEST], ['a label', GATE]]) {
    test(`${what}: the GM's fields are on GM, not on the first tab`, () => {
      const first = sheet(make());
      assert.equal(first.gmBlock, 0);
      assert.equal(first.typeSelect, 0);
      const gm = sheet(make(), { tab: 'gm' });
      assert.equal(gm.gmBlock, 1);
      assert.equal(gm.typeSelect, 1);
    });
  }
  test('an object\'s stat block and effects are on its first tab only', () => {
    // found in the browser check: the GM tab repeated the stat block
    const on = (rx) => ['overview', 'interact', 'biography', 'gm'].filter(tab => rx.test(sheet(CHEST(), { tab }).text));
    assert.deepEqual(on(/Stat block/), ['overview']);
    assert.deepEqual(on(/Condition immunities/), ['overview']);
  });
  test('an object\'s first tab still has its hit points and stat block', () => {
    assert.match(sheet(CHEST()).text, /Hit point maximum/);
    assert.match(sheet(CHEST()).text, /Stat block/);
  });
  // v26.127: and a monster's are on its GM tab too (11ns)
  test('a monster\'s GM fields are on its GM tab', () => {
    const orc = A.makeEntity({ id: 'orc', name: 'Orc', type: 'Monster' });
    assert.equal(sheet(orc).gmBlock, 0);
    assert.equal(sheet(orc, { tab: 'gm' }).gmBlock, 1);
  });
});
