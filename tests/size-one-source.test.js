'use strict';
// ============================================================================
// SIZE AS ONE SOURCE, AND THE TOKEN FOLLOWS IT (v26.133, CONTRACT 11ny)
// ----------------------------------------------------------------------------
// Sheet step 6, finding 1 of the sheet review. Size lived in `sizeCategory`
// (the token panel's), `size` (the stat block's) and each placed token's
// `scale`. The token panel wrote only `sizeCategory`; a record naming only
// `size` kept the default Medium the rules read; changing size on the sheet
// or stat block left placed tokens as drawn; a new token was drawn one square
// wide whatever its size; a character's sheet had no size control at all.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));

const world = (entities, tokens = {}) => {
  const s = A.migrateState(A.makeDefaultState());
  s.entities = entities; s.entityOrder = Object.keys(entities); s.tokens = tokens;
  return s;
};
const ent = (o) => get('makeEntity')({ type: 'Monster', name: 'Ogre', hp: { current: 59, max: 59 }, ...o });

describe('One size field', () => {
  test('every size control writes both names', () => {
    assert.deepEqual(plain(get('sizePatch')('Large')), { sizeCategory: 'Large', size: 'Large' });
    assert.deepEqual(plain(get('sizePatch')('Enormous')), {});
  });
  test('a record that names only `size` is that size to the rules', () => {
    const e = get('makeEntity')({ type: 'Monster', name: 'Ogre', size: 'Large' });
    assert.equal(e.sizeCategory, 'Large');
    assert.equal(get('sizeCategoryOf')(e), 'Large');
    assert.equal(get('creatureSpaceFt')(e), 10);
  });
  test('an old save’s stale `size` follows `sizeCategory`, and what the rules read does not change', () => {
    const s = world({ o: { id: 'o', type: 'Monster', name: 'Ogre', sizeCategory: 'Huge', size: 'Large', hp: { current: 1, max: 1 }, conditions: [] } });
    const before = get('sizeCategoryOf')(s.entities.o);
    const m = A.migrateState(s);
    assert.equal(m.entities.o.size, 'Huge');
    assert.equal(m.entities.o.sizeCategory, 'Huge');
    assert.equal(get('sizeCategoryOf')(m.entities.o), before);
  });
  test('the GM may write token scale and creature type; before, both were unrecognised and refused', () => {
    for (const f of ['tokenScale', 'creatureType', 'speciesEdition']) {
      assert.equal(get('canPlayerWriteField')(f, { isDM: true }).ok, true, f);
      assert.equal(get('canPlayerWriteField')(f, { isDM: false, owns: true, sheetMode: 'edit', state: A.migrateState(A.makeDefaultState()) }).ok, false, f);
    }
  });
});

describe('Placed tokens follow the size', () => {
  test('a token placed without a scale is drawn at the creature’s size', () => {
    const s = world({ o: ent({ id: 'o', sizeCategory: 'Large', size: 'Large' }) });
    const n = A.reducer(s, { type: 'TOKEN_PLACE', token: { id: 't1', entityId: 'o', mapId: s.currentMapId, x: 0, y: 0, visible: true } });
    assert.equal(n.tokens.t1.scale, 2);
  });
  test('a size change on the sheet redraws the creature’s tokens, keeping a map tweak', () => {
    const s = world({ o: ent({ id: 'o', sizeCategory: 'Large', size: 'Large' }), g: ent({ id: 'g', name: 'Goblin' }) },
      { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0, scale: 2.2 }, t2: { id: 't2', entityId: 'g', mapId: 'm', x: 0, y: 0, scale: 1 } });
    const n = A.reducer(s, { type: 'ENTITY_PATCH', id: 'o', patch: get('sizePatch')('Huge') });
    assert.equal(n.tokens.t1.scale, 3.3, 'Large 2 to Huge 3, with the 10 percent tweak kept');
    assert.equal(n.tokens.t2, s.tokens.t2, 'another creature’s token is untouched');
  });
  test('a token-scale change sets every token of the creature', () => {
    const s = world({ o: ent({ id: 'o', sizeCategory: 'Large', size: 'Large' }) },
      { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0, scale: 2.2 }, t9: { id: 't9', entityId: 'o', mapId: 'm2', x: 0, y: 0, scale: 1 } });
    const n = A.reducer(s, { type: 'ENTITY_PATCH', id: 'o', patch: { tokenScale: 1.25 } });
    assert.equal(n.tokens.t1.scale, 2.5);
    assert.equal(n.tokens.t9.scale, 2.5);
  });
  test('an edit that is not about size leaves tokens alone', () => {
    const s = world({ o: ent({ id: 'o' }) }, { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0, scale: 1.4 } });
    const n = A.reducer(s, { type: 'ENTITY_PATCH', id: 'o', patch: { name: 'Big Ogre' } });
    assert.equal(n.tokens, s.tokens);
  });
  test('a whole-record update (Wild Shape, import) that changes size redraws too', () => {
    const s = world({ o: ent({ id: 'o' }) }, { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0, scale: 1 } });
    const n = A.reducer(s, { type: 'ENTITY_UPSERT', entity: { ...s.entities.o, ...get('sizePatch')('Large') } });
    assert.equal(n.tokens.t1.scale, 2);
  });
});

describe('The sheet: size, reach and the token, with a preview', () => {
  const PC = (o = {}) => ({ ...get('makeEntity')({ type: 'PC', name: 'Wren', class: 'Fighter', level: 1, race: 'Human' }), id: 'pc', ...o });
  function sheet(entity, { isDM = true } = {}) {
    const calls = [];
    const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: isDM ? 'edit' : 'play',
      campaignState: { ...A.migrateState(A.makeDefaultState()), entities: { [entity.id]: entity } },
      initialTab: 'combat', onField: (p) => calls.push(plain(p)) });
    const all = (p) => t.root.findAll(p, { deep: true });
    const block = all(n => n.props && n.props['data-size-block'])[0];
    return { calls, all, block };
  }
  test('a character’s Combat tab has a size select that writes the one size', () => {
    const s = sheet(PC());
    const sel = s.block.find(n => n.type === 'select' && n.props['aria-label'] === 'Size');
    assert.equal(sel.props.value, 'Medium');
    H.act(() => sel.props.onChange({ target: { value: 'Small' } }));
    assert.deepEqual(s.calls.pop(), { sizeCategory: 'Small', size: 'Small' });
  });
  test('the token scale writes `tokenScale`, and 100 percent clears it', () => {
    const s = sheet(PC({ tokenScale: 1.2 }));
    const range = s.block.find(n => n.type === 'input' && n.props.type === 'range');
    assert.equal(range.props.value, 120);
    H.act(() => range.props.onChange({ target: { value: '150' } }));
    assert.deepEqual(s.calls.pop(), { tokenScale: 1.5 });
    H.act(() => range.props.onChange({ target: { value: '100' } }));
    assert.deepEqual(s.calls.pop(), { tokenScale: null });
  });
  test('the preview says the space and the drawn width', () => {
    const s = sheet(PC({ sizeCategory: 'Large', size: 'Large', tokenScale: 1.1 }));
    const fig = s.block.find(n => n.type === 'figure');
    assert.equal(fig.props['aria-label'], 'Token preview: Large, a 10 ft space, drawn 2.2 squares wide');
    assert.equal(s.block.findAll(n => n.type === 'span' && /\bspace\b/.test(n.props.className || '')).length, 4, 'a 2 by 2 space');
  });
  test('a typed reach is marked against the size’s', () => {
    const s = sheet(PC({ reach: 10 }));
    const r = s.block.find(n => n.props && n.props['data-derived'] === 'reach');
    assert.equal(r.props['data-overridden'], 'true');
    assert.match(textOf(r), /typed\s+\(size gives 5\)/);
  });
  test('a player sees all of it and can change none of it at a default table', () => {
    const s = sheet(PC(), { isDM: false });
    assert.equal(s.block.find(n => n.type === 'select').props.disabled, true);
    assert.equal(s.block.find(n => n.type === 'input' && n.props.type === 'range').props.disabled, true);
    assert.equal(s.block.find(n => n.type === 'input' && n.props['aria-label']?.startsWith('Reach')).props.readOnly, true);
  });
  test('a monster keeps its stat block’s size row; its block shows only the token', () => {
    const e = { ...ent({ sizeCategory: 'Large', size: 'Large' }), id: 'o' };
    const s = sheet(e);
    assert.ok(s.block, 'the token block is there');
    assert.equal(s.block.findAll(n => n.type === 'select').length, 0);
  });
});
