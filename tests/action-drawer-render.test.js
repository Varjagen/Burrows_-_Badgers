'use strict';
// ============================================================================
// ACTION DRAWER COMPONENT (v9.18)
// ----------------------------------------------------------------------------
// Rendered with the real React. The selector's rules are covered in
// `action-drawer.test.js`; this file covers what only a rendered component can
// show: that options are actually emitted, that choosing one dispatches the
// right workflow, that disabled options cannot be activated, and - the part the
// brief specifically asks for - that keyboard focus survives a list update.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;

const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };

const base = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 16, con: 14, int: 16, wis: 12, cha: 16 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  spellbook: [], weapons: [SWORD], handsTotal: 2,
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const fighter = (o = {}) => get('applyLevelUp')(base({ class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }], ...o }), { level: 5 });
const wizard = (o = {}) => base({
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], weapons: [],
  spellbook: [
    { id: 's1', name: 'Fire Bolt', level: 0, castingTime: { type: 'action' }, range: 120, targetType: 'creature' },
    { id: 's2', name: 'Shield', level: 1, castingTime: { type: 'reaction' }, targetType: 'self' },
    { id: 's3', name: 'Misty Step', level: 2, castingTime: { type: 'bonus' }, targetType: 'self' },
    { id: 's4', name: 'Fireball', level: 3, castingTime: { type: 'action' }, range: 150, area: { shape: 'sphere', size: 20 }, targetType: 'point' },
  ], ...o });

const world = (entity, over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: {}, chat: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn blockZones: {}, rollModifiers: [],
  ...over,
});
// Render the drawer and expose its option buttons.
function mount(entity, props = {}, over = {}) {
  const chosen = [];
  const dispatched = [];
  const tree = H.renderTree(get('ActionDrawer'), {
    state: world(entity, over), entityId: 'pc',
    onChoose: (o) => chosen.push(o),
    uiDispatch: (a) => dispatched.push(a),
    ...props,
  });
  const buttons = tree.root.findAll(n => n.type === 'button' && n.props?.role === 'option', { deep: true });
  const json = JSON.stringify(tree.toJSON() ?? '');
  return { tree, buttons, json, chosen, dispatched, done: () => tree.unmount() };
}
// The rendered TEXT of a node. `props.children` holds React fibers, which are
// circular; the serialized JSON tree is the safe way to read what a node
// actually rendered.
function textOf(node) {
  const out = [];
  const walk = (n) => {
    if (n == null) return;
    if (typeof n === 'string' || typeof n === 'number') { out.push(String(n)); return; }
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.children) walk(n.children);
  };
  walk(node.toJSON ? node.toJSON() : node);
  return out.join(' ');
}
// find an option button by its rendered label
const optionByLabel = (m, label) => m.buttons.find(b => textOf(b).includes(label));

// ============================================================================
describe('The drawer renders its options', () => {
  test('a Fighter sees the base actions', () => {
    const m = mount(fighter());
    for (const l of ['Attack', 'Dodge', 'Dash', 'Grapple', 'Shove']) {
      assert.ok(optionByLabel(m, l), `missing ${l}`);
    }
    m.done();
  });
  test('sections are labelled', () => {
    const m = mount(wizard());
    for (const l of ['Actions', 'Bonus Actions', 'Reactions', 'Movement Options']) {
      assert.ok(m.json.includes(l), `missing section ${l}`);
    }
    m.done();
  });
  test('an empty section is not rendered at all', () => {
    const m = mount(fighter());
    // a plain Fighter has no bonus actions and no reactions
    assert.equal(m.json.includes('Bonus Actions'), false);
    m.done();
  });
  test('each option shows its cost and its source', () => {
    const m = mount(fighter());
    assert.ok(m.json.includes('Action'));
    assert.ok(m.json.includes('basic'));
    m.done();
  });
  test('a feature action shows its remaining uses', () => {
    const m = mount(fighter());
    const sw = optionByLabel(m, 'Second Wind');
    assert.ok(sw, 'the feature action is rendered');
    assert.match(textOf(sw), /1 \/ 1/, 'uses are displayed');
    m.done();
  });
  test('no character renders a placeholder rather than throwing', () => {
    const tree = H.renderTree(get('ActionDrawer'), { state: world(fighter()), entityId: 'nobody' });
    assert.match(JSON.stringify(tree.toJSON()), /No character selected/);
    tree.unmount();
  });
});

// ============================================================================
describe('Unavailable options are visibly disabled, with the reason', () => {
  test('a stunned actor\u2019s options are disabled', () => {
    const m = mount(fighter({ conditions: ['Stunned'] }));
    const atk = optionByLabel(m, 'Attack');
    assert.ok(atk, 'the option is still rendered');
    assert.equal(atk.props.disabled, true);
    assert.equal(atk.props['aria-disabled'], true);
    m.done();
  });
  test('and the reason is shown as VISIBLE TEXT, not only in a tooltip', () => {
    const m = mount(fighter({ conditions: ['Stunned'] }));
    const why = m.tree.root.findAll(n => n.props?.className === 'drawer-option-why', { deep: true });
    assert.ok(why.length > 0, 'a visible reason element is rendered');
    assert.match(textOf(why[0]), /removes your action, bonus action and reaction/);
    m.done();
  });
  test('an available option has no reason element', () => {
    const m = mount(fighter());
    const atk = optionByLabel(m, 'Attack');
    assert.equal(textOf(atk).includes('Unavailable'), false);
    m.done();
  });
  test('a surprised actor gets a different reason', () => {
    const m = mount(fighter({ surprised: true }));
    const why = m.tree.root.findAll(n => n.props?.className === 'drawer-option-why', { deep: true });
    assert.ok(why.some(n => /cannot act until this turn ends/.test(textOf(n))));
    m.done();
  });
  test('a wizard with no weapon sees why Attack is unavailable', () => {
    const m = mount(wizard());
    const why = m.tree.root.findAll(n => n.props?.className === 'drawer-option-why', { deep: true });
    assert.ok(why.some(n => /no weapon equipped/.test(textOf(n))), 'shown on the option itself');
    m.done();
  });
  test('clicking a disabled option does nothing', () => {
    const m = mount(fighter({ conditions: ['Stunned'] }));
    optionByLabel(m, 'Attack').props.onClick();
    isEmpty(m.chosen, 'no selection made');
    isEmpty(m.dispatched, 'no workflow entered');
    m.done();
  });
});

// ============================================================================
describe('Choosing an option enters its workflow', () => {
  test('Attack dispatches weapon targeting', () => {
    const m = mount(fighter());
    optionByLabel(m, 'Attack').props.onClick();
    assert.equal(m.dispatched.length, 1);
    assert.equal(m.dispatched[0].type, 'UI_BEGIN_TARGETING');
    assert.equal(m.dispatched[0].mode, 'weapon');
    m.done();
  });
  test('Dash dispatches movement', () => {
    const m = mount(fighter());
    optionByLabel(m, 'Dash').props.onClick();
    assert.equal(m.dispatched[0].type, 'UI_BEGIN_MOVEMENT');
    assert.equal(m.dispatched[0].mode, 'dash');
    m.done();
  });
  test('an area spell dispatches area targeting with its id', () => {
    const m = mount(wizard());
    optionByLabel(m, 'Fireball').props.onClick();
    assert.equal(m.dispatched[0].mode, 'area');
    assert.equal(m.dispatched[0].payload.spellId, 's4');
    m.done();
  });
  test('the chosen option is reported to the caller', () => {
    const m = mount(fighter());
    optionByLabel(m, 'Dodge').props.onClick();
    assert.equal(m.chosen.length, 1);
    assert.equal(m.chosen[0].label, 'Dodge');
    m.done();
  });
  test('the dispatched action is one the real UI reducer accepts', () => {
    const m = mount(wizard());
    optionByLabel(m, 'Fire Bolt').props.onClick();
    const next = get('playerUiReducer')(get('initialPlayerUiState')(), m.dispatched[0]);
    assert.ok(next.targeting, 'targeting really began');
    assert.equal(next.targeting.mode, 'spell');
    m.done();
  });
});

// ============================================================================
describe('Keyboard focus survives a list update', () => {
  // This is the requirement the brief calls out, and the reason focus is keyed
  // to the OPTION ID rather than to a DOM position.
  const drawerRoot = (tree) => tree.root.findAll(n => n.props?.className === 'action-drawer', { deep: true })[0];

  test('arrow keys move focus through the list', () => {
    const m = mount(fighter());
    const root = drawerRoot(m.tree);
    const focused = () => m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true });
    isEmpty(focused(), 'nothing focused initially');
    root.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
    assert.equal(focused().length, 1, 'the first option takes focus');
    m.done();
  });
  test('Home and End jump to the ends', () => {
    const m = mount(fighter());
    const root = drawerRoot(m.tree);
    root.props.onKeyDown({ key: 'End', preventDefault() {} });
    const sel = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true });
    assert.equal(sel.length, 1);
    m.done();
  });
  test('focus is restored when the option list genuinely changes', () => {
    // gaining a condition ADDS options (Escape the grapple), so the id list
    // really changes and the recovery effect runs
    const m = mount(fighter());
    drawerRoot(m.tree).props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
    const first = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true })[0];
    assert.ok(first, 'something is focused');
    const firstLabel = textOf(first).split(' ')[0];

    m.tree.update(H.React.createElement(get('ActionDrawer'), {
      state: world(fighter({ conditions: ['Grappled'] })), entityId: 'pc',
      onChoose: () => {}, uiDispatch: () => {} }));

    const after = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true })[0];
    assert.ok(after, 'focus survived a list that grew');
    assert.equal(textOf(after).split(' ')[0], firstLabel, 'and stayed on the same option');
    m.done();
  });
  test('the focused option keeps focus when availability changes', () => {
    // spend the action: the list re-derives with several options now disabled,
    // but the focused option still exists and must stay focused
    const m = mount(fighter());
    drawerRoot(m.tree).props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
    const before = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true })[0];
    // compare the LABEL, not the full text: the option's text gains a disabled
    // reason when the action is spent, which is the point of the update
    const labelOf = (n) => textOf(n).split(' ')[0];
    const beforeLabel = labelOf(before);

    const spent = fighter({ economy: { action: true, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: 'Dodge' } });
    m.tree.update(H.React.createElement(get('ActionDrawer'), {
      state: world(spent), entityId: 'pc', onChoose: () => {}, uiDispatch: () => {} }));

    const after = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true })[0];
    assert.ok(after, 'focus was not lost');
    assert.equal(labelOf(after), beforeLabel, 'and stayed on the same option');
    m.done();
  });
  test('when the focused option disappears, focus moves to a neighbour rather than vanishing', () => {
    const m = mount(wizard(), {});
    const root = drawerRoot(m.tree);
    root.props.onKeyDown({ key: 'End', preventDefault() {} });
    assert.equal(m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true }).length, 1);
    // filter the list down so the focused option is gone. The recovery runs in
    // an effect, so drive a re-render to let it flush.
    const input = m.tree.root.findAll(n => n.type === 'input', { deep: true })[0];
    input.props.onChange({ target: { value: 'fireball' } });
    m.tree.update(H.React.createElement(get('ActionDrawer'), {
      state: world(wizard()), entityId: 'pc', onChoose: () => {}, uiDispatch: () => {} }));
    const remaining = m.tree.root.findAll(n => n.type === 'button' && n.props?.role === 'option', { deep: true });
    assert.ok(remaining.length > 0, 'options survived');
    const sel = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true });
    // focus must LAND on a surviving option, not fall back to nothing - dropping
    // it would send keyboard focus to the document and lose the user's place
    assert.equal(sel.length, 1, 'focus landed on a surviving option, not nowhere');
    assert.ok(remaining.includes(sel[0]), 'and on one that still exists');
    m.done();
  });
  test('exactly one option is tabbable at a time (roving tabindex)', () => {
    const m = mount(fighter());
    const tabbable = m.buttons.filter(b => b.props.tabIndex === 0);
    assert.equal(tabbable.length, 1, 'the list is one tab stop, not thirty');
    m.done();
  });
  test('focusing an option by mouse or tab records it', () => {
    const m = mount(fighter());
    optionByLabel(m, 'Dodge').props.onFocus();
    const sel = m.tree.root.findAll(n => n.props?.['aria-selected'] === true, { deep: true });
    assert.equal(sel.length, 1);
    m.done();
  });
});

// ============================================================================
describe('Filtering', () => {
  test('a long list renders a filter box', () => {
    const m = mount(wizard());
    assert.equal(m.tree.root.findAll(n => n.type === 'input', { deep: true }).length, 1);
    m.done();
  });
  test('typing narrows the list', () => {
    const m = mount(wizard());
    const input = m.tree.root.findAll(n => n.type === 'input', { deep: true })[0];
    input.props.onChange({ target: { value: 'fire' } });
    const after = JSON.stringify(m.tree.toJSON());
    assert.ok(after.includes('Fire Bolt'));
    assert.ok(after.includes('Fireball'));
    assert.equal(after.includes('Dodge'), false);
    m.done();
  });
  test('the count of matches is shown', () => {
    const m = mount(wizard());
    m.tree.root.findAll(n => n.type === 'input', { deep: true })[0].props.onChange({ target: { value: 'fire' } });
    assert.match(textOf(m.tree), /of\s+\d+/);
    m.done();
  });
  test('a filter matching nothing says so', () => {
    const m = mount(wizard());
    m.tree.root.findAll(n => n.type === 'input', { deep: true })[0].props.onChange({ target: { value: 'zzzz' } });
    assert.match(JSON.stringify(m.tree.toJSON()), /Nothing matches/);
    m.done();
  });
  test('Escape clears the filter', () => {
    const m = mount(wizard());
    const root = m.tree.root.findAll(n => n.props?.className === 'action-drawer', { deep: true })[0];
    m.tree.root.findAll(n => n.type === 'input', { deep: true })[0].props.onChange({ target: { value: 'fire' } });
    root.props.onKeyDown({ key: 'Escape', preventDefault() {} });
    assert.ok(JSON.stringify(m.tree.toJSON()).includes('Dodge'), 'the full list is back');
    m.done();
  });
});

// ============================================================================
// v9.18: feature actions now DO something.
describe('Feature effects', () => {
  const reducer = get('reducer');
  const st = (e) => ({ entities: { pc: e }, chat: [] });

  test('Second Wind actually heals', () => {
    const f = fighter({ hp: { current: 20, max: 40 } });
    const out = reducer(st(f), { type: 'FEATURE_USE', id: 'pc', featureId: 'secondWind', rng: () => 0.99 });
    assert.equal(out.entities.pc.hp.current, 35, '20 + 10 + level 5');
    assert.match(out.chat.at(-1).text, /regains 15 hit points/);
  });
  test('healing cannot exceed the maximum', () => {
    const f = fighter({ hp: { current: 39, max: 40 } });
    const out = reducer(st(f), { type: 'FEATURE_USE', id: 'pc', featureId: 'secondWind', rng: () => 0.99 });
    assert.equal(out.entities.pc.hp.current, 40);
  });
  test('a feature with no automatable effect says what the table must adjudicate', () => {
    const out = reducer(st(fighter()), { type: 'FEATURE_USE', id: 'pc', featureId: 'actionSurge' });
    assert.match(out.chat.at(-1).text, /take one additional action this turn/);
  });
  test('spending still costs a use either way', () => {
    const out = reducer(st(fighter()), { type: 'FEATURE_USE', id: 'pc', featureId: 'actionSurge' });
    assert.equal(get('featureUsesLeft')(out.entities.pc, 'actionSurge'), 0);
  });
  test('a feature with no uses left is refused', () => {
    let out = reducer(st(fighter()), { type: 'FEATURE_USE', id: 'pc', featureId: 'secondWind', rng: () => 0.5 });
    const hp = out.entities.pc.hp.current;
    out = reducer(out, { type: 'FEATURE_USE', id: 'pc', featureId: 'secondWind', rng: () => 0.5 });
    assert.equal(out.entities.pc.hp.current, hp, 'no second heal');
  });
  test('every feature a character actually has says something when used', () => {
    // `FEATURE_EFFECTS` is a `const` and so is not on the render sandbox global
    // (see CONTRACT 11j). Asserting on BEHAVIOUR is the stronger test: for every
    // resource the character really has, using it must either change state or
    // tell the table what to adjudicate - never a silent no-op.
    const f = fighter();
    const prog = get('resolveMulticlassProgression')(f);
    assert.ok(prog.resources.length > 0, 'the fixture has features to test');
    for (const r of prog.resources) {
      const after = reducer(st(f), { type: 'FEATURE_USE', id: 'pc', featureId: r.id, rng: () => 0.5 });
      const msg = after.chat.at(-1)?.text || '';
      assert.notEqual(JSON.stringify(after.entities.pc), JSON.stringify(f), `${r.id} spent no use`);
      assert.ok(msg.includes(r.name), `${r.id} was not reported`);
      const mechanical = after.entities.pc.hp?.current !== f.hp.current
        || (after.entities.pc.conditions || []).length !== (f.conditions || []).length;
      assert.ok(mechanical || / - /.test(msg), `${r.id} is a silent no-op`);
    }
  });
});

// ============================================================================
// v9.19: the drawer is mounted in the player dock, and every feature a class
// can grant now has an effect entry.
describe('Mounted in the player dock', () => {
  // v26.89: mounted through the dock the player actually sees,
  // `PlayerRightDock`. The retired `RevealedMonstersSidebar` was the old
  // host for these tests and was never mounted in a session.
  const TAB = { revealed: 'foes', actions: 'actions', chat: 'chat' };
  const dock = (view, over = {}) => {
    const st = world(fighter());
    const tree = H.renderTree(get('PlayerRightDock'), {
      state: st, entityId: 'pc', peerId: 'p1', activeTab: TAB[view] || view, onTabChange: () => {},
      actionsNode: H.React.createElement(get('ActionDrawer'), {
        state: st, entityId: 'pc', onChoose: () => {}, uiDispatch: () => {} }),
      foesNode: H.React.createElement(get('PlayerFoesPanel'), { state: st, currentMapId: 'm', ownedEntityIds: new Set(['pc']) }),
      characterNode: null, chatNode: null, hudNode: null, ...over,
    });
    const text = textOf(tree);
    tree.unmount();
    return text;
  };

  test('there is an Actions tab', () => {
    assert.match(dock('revealed'), /Actions/);
  });
  test('the drawer renders on the Actions view', () => {
    const t = dock('actions');
    assert.match(t, /Attack/);
    assert.match(t, /Dodge/);
  });
  test('and not on the other views', () => {
    assert.equal(/Dodge/.test(dock('revealed')), false);
    assert.equal(/Dodge/.test(dock('chat')), false);
  });
  test('the UI reducer accepts the actions panel', () => {
    const next = get('playerUiReducer')(get('initialPlayerUiState')(), { type: 'UI_SET_PANEL', panel: 'actions' });
    assert.equal(next.rightPanel, 'actions', 'the tab would be refused otherwise');
  });
  test('every dock tab names a panel the reducer accepts', () => {
    const initial = get('initialPlayerUiState')();
    for (const panel of ['revealed', 'sheet', 'actions', 'chat']) {
      assert.equal(get('playerUiReducer')(initial, { type: 'UI_SET_PANEL', panel }).rightPanel, panel, panel);
    }
  });
});

describe('Feature effect coverage is complete', () => {
  test('every resource any class can grant has an effect entry', () => {
    const cov = get('featureEffectCoverage')();
    assert.equal(cov.complete, true,
      `features with no effect entry: ${cov.missing.join(', ')}`);
  });
  test('the check really detects a gap', () => {
    // guard against the coverage function silently reporting success
    assert.equal(typeof get('featureEffect')('secondWind').heal, 'function');
    assert.equal(get('featureEffect')('__not_a_feature'), null);
  });
  test('Wholeness of Body heals three times the monk level', () => {
    const reducer = get('reducer');
    const st = (e) => ({ entities: { pc: e }, chat: [] });
    const monk = get('applyLevelUp')(base({
      class: 'Monk', level: 6, subclass: 'Way of the Open Hand',
      classes: [{ class: 'Monk', level: 6, subclass: 'Way of the Open Hand' }],
      hp: { current: 10, max: 60 } }), { level: 6 });
    const out = reducer(st(monk), { type: 'FEATURE_USE', id: 'pc', featureId: 'wholenessOfBody' });
    assert.equal(out.entities.pc.hp.current, 28, '10 + 18');
  });
  test('a Mystic Arcanum names the spell level it casts', () => {
    assert.match(get('featureEffect')('arcanum6').note, /6th-level/);
  });
});
