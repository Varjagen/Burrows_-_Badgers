'use strict';
// ============================================================================
// THE GM CAN SET HIT POINTS (v26.84)
// ----------------------------------------------------------------------------
// The HP guard on ENTITY_PATCH (v8.79) refuses every direct write of `hp`, so
// damage and healing go through the pipeline. But the sheet's edit tab and the
// token panel's maximum field wrote HP through ENTITY_PATCH, so the GM could
// not change a creature's hit points there: the edit was dropped and the log
// said "HP guard: Blocked a direct edit". (CONTRACT 11ma)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);

const ORC = (o = {}) => ({ id: 'orc', name: 'Orc', type: 'Monster', conditions: [], hp: { current: 15, max: 15 },
  stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 }, items: [], weapons: [], spellbook: [], ...o });
const world = (o = {}) => ({ ...A.migrateState(A.makeDefaultState()), currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { orc: ORC(o) }, tokens: { t: { id: 't', entityId: 'orc', mapId: 'm', x: 0, y: 0, visible: true } } });
const guarded = (s) => (s.chat || []).some(m => /HP guard/.test(`${m.senderName || ''} ${m.text || ''}`));
const set = (s, a) => A.reducer(s, { type: 'ENTITY_HP_SET', id: 'orc', source: 'GM edit', ...a });

describe('ENTITY_HP_SET', () => {
  test('a new maximum', () => {
    const out = set(world(), { max: 30 });
    assert.equal(out.entities.orc.hp.max, 30);
    assert.equal(out.entities.orc.hp.current, 15, 'raising the maximum does not heal');
    assert.equal(guarded(out), false);
  });
  test('a lower maximum brings current down to fit, without it being damage', () => {
    const out = set(world({ concentratingOn: 'Bless' }), { max: 10 });
    assert.deepEqual({ ...out.entities.orc.hp }, { current: 10, max: 10 });
    assert.equal(out.entities.orc.concentratingOn, 'Bless', 'no concentration check');
  });
  test('a new current value, both ways', () => {
    assert.equal(set(world(), { current: 4 }).entities.orc.hp.current, 4);
    assert.equal(set(world({ hp: { current: 4, max: 15 } }), { current: 12 }).entities.orc.hp.current, 12);
  });
  test('current is capped at the maximum, and never below 0', () => {
    assert.equal(set(world(), { current: 99 }).entities.orc.hp.current, 15);
    assert.equal(set(world(), { current: -5 }).entities.orc.hp.current, 0);
  });
  test('both at once: the maximum first, so the new current may use it', () => {
    const out = set(world(), { max: 40, current: 35 });
    assert.deepEqual({ ...out.entities.orc.hp }, { current: 35, max: 40 });
  });
  test('temporary hit points are left alone: setting a number sets that number', () => {
    const out = set(world({ tempHp: 5 }), { current: 10 });
    assert.equal(out.entities.orc.hp.current, 10);
    assert.equal(out.entities.orc.tempHp, 5);
  });
  test('setting 0 runs the pipeline: a monster at 0 is dead', () => {
    const out = set(world(), { current: 0 });
    assert.equal(out.entities.orc.hp.current, 0);
    assert.ok(out.entities.orc.conditions.includes('Dead'), JSON.stringify(out.entities.orc.conditions));
  });
  test('nonsense is ignored', () => {
    const s = world();
    for (const bad of [{ max: 'abc' }, { current: '' }, { current: null }, {}]) assert.deepEqual({ ...set(s, bad).entities.orc.hp }, { current: 15, max: 15 });
    assert.equal(A.reducer(s, { type: 'ENTITY_HP_SET', id: 'nobody', max: 3 }), s);
  });
  test('the generic patch is still guarded', () => {
    const out = A.reducer(world(), { type: 'ENTITY_PATCH', id: 'orc', patch: { hp: { current: 1, max: 15 } } });
    assert.equal(out.entities.orc.hp.current, 15);
    assert.equal(guarded(out), true);
  });
});

// A dispatch that runs the real reducer, so the UI's actions are tested by
// what they DO to the state.
const live = (s0) => {
  let s = s0;
  const dispatch = (a) => { s = A.reducer(s, a); };
  return { dispatch, get: () => s };
};

describe('The token panel of a map object (a door, a wall)', () => {
  const fields = (tree) => ({
    cur: tree.root.findAll(n => n.type === 'input' && n.props['aria-label'] === 'Current hit points', { deep: true })[0],
    max: tree.root.findAll(n => n.type === 'input' && n.props['aria-label'] === 'Maximum hit points', { deep: true })[0],
  });
  const mount = (st) => {
    const L = live(st);
    const s = L.get();
    const tree = H.renderTree(get('TokenDetailPanel'), { state: s, token: s.tokens.t, entity: s.entities.orc, mode: 'dm',
      dispatch: L.dispatch, onClose: () => {}, myPeerId: 'dm', playerActionSender: () => {} });
    return { L, tree, ...fields(tree) };
  };
  test('the maximum field changes the maximum', () => {
    const m = mount(world({ type: 'Label', name: 'Door' }));
    assert.ok(m.max, 'no maximum HP field');
    H.act(() => m.max.props.onChange({ target: { value: '22' } }));
    m.tree.unmount();
    assert.equal(m.L.get().entities.orc.hp.max, 22);
    assert.equal(guarded(m.L.get()), false);
  });
  test('the current field changes current', () => {
    const m = mount(world({ type: 'Label', name: 'Door' }));
    H.act(() => m.cur.props.onChange({ target: { value: '9' } }));
    m.tree.unmount();
    assert.equal(m.L.get().entities.orc.hp.current, 9);
  });
});

describe('The GM\'s sheet', () => {
  const sheet = (st, tab) => {
    const L = live(st);
    const tree = H.renderTree(get('DMSheetModal'), { state: L.get(), entityId: 'orc', dispatch: L.dispatch, onClose: () => {}, initialTab: tab });
    const field = (label) => {
      const f = tree.root.findAll(n => String(n.props?.className || '').split(' ').includes('csheet-field') && n.findAll(x => x.type === 'label' && x.children.includes(label)).length, { deep: true })[0];
      return f && f.findAll(x => x.type === 'input')[0];
    };
    const type = (input, value) => {
      H.act(() => input.props.onFocus?.());
      H.act(() => input.props.onChange({ target: { value } }));
      H.act(() => input.props.onBlur?.());
    };
    return { L, tree, field, type };
  };
  test('Max changes the maximum (it was read-only for the GM: nothing saved it)', () => {
    const m = sheet(world(), 'overview');
    const max = m.field('Max');
    assert.ok(max, 'no Max field');
    assert.notEqual(max.props.readOnly, true);
    m.type(max, '28');
    m.tree.unmount();
    assert.equal(m.L.get().entities.orc.hp.max, 28);
  });
  test('Temp HP sets temporary hit points', () => {
    const m = sheet(world(), 'overview');
    m.type(m.field('Temp HP'), '6');
    m.tree.unmount();
    assert.equal(m.L.get().entities.orc.tempHp, 6);
  });
  test('Current sets the number typed, even with temporary hit points', () => {
    const m = sheet(world({ tempHp: 5 }), 'overview');
    m.type(m.field('Current'), '10');
    m.tree.unmount();
    assert.equal(m.L.get().entities.orc.hp.current, 10);
    assert.equal(m.L.get().entities.orc.tempHp, 5);
  });
});

describe('The sheet\'s edit tab', () => {
  test('changing HP there saves it', () => {
    const L = live(world());
    const tree = H.renderTree(get('DMSheetModal'), { state: L.get(), entityId: 'orc', dispatch: L.dispatch, onClose: () => {}, initialTab: 'entity' });
    const cur = tree.root.findAll(n => n.type === 'input' && n.props['aria-label'] === 'HP Current', { deep: true })[0];
    const max = tree.root.findAll(n => n.type === 'input' && n.props['aria-label'] === 'HP Max', { deep: true })[0];
    assert.ok(cur && max, 'the edit tab has no HP fields');
    H.act(() => max.props.onChange({ target: { value: '40' } }));
    H.act(() => cur.props.onChange({ target: { value: '33' } }));
    // the form commits on blur
    const form = tree.root.findAll(n => typeof n.props.onBlur === 'function', { deep: true });
    H.act(() => { for (const f of form) f.props.onBlur({ target: {}, currentTarget: {}, relatedTarget: null }); });
    tree.unmount();
    const s = L.get();
    assert.deepEqual({ ...s.entities.orc.hp }, { current: 33, max: 40 });
    assert.equal(guarded(s), false, 'the HP guard refused it');
  });
});

describe('A sheet field with nothing to save to', () => {
  test('is read-only rather than editable and silently discarded', () => {
    const tree = H.renderTree(get('CharacterSheet'), { entity: ORC(), canEdit: true, isDM: false, onField: () => {} });
    const f = tree.root.findAll(n => String(n.props?.className || '').split(' ').includes('csheet-field')
      && n.findAll(x => x.type === 'label' && x.children.includes('Max')).length, { deep: true })[0];
    const ro = f.findAll(x => x.type === 'input')[0].props.readOnly;
    tree.unmount();
    assert.equal(ro, true);
  });
});
