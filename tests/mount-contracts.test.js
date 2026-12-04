'use strict';
// ============================================================================
// MOUNT CONTRACTS (v17.3)
// ----------------------------------------------------------------------------
// Every shipped defect in this app's recent history lived at a SEAM, not in
// logic: a component and its second mount. Three drawer panels went out short
// of props and one crashed on use; ToolsMenu kept four props it no longer read
// while the player lost the dice tray.
//
// A source-text assertion cannot see across a seam - it can confirm a prop name
// appears and learn nothing about whether the component survives being given
// that set. So this renders each mount's ACTUAL prop set and clicks every
// button.
//
// The prop sets are hand-listed on purpose. A parser that silently stops
// matching when the JSX is reformatted is worse than a list someone has to
// update, because it keeps passing.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;

const MAP = { id: 'm', name: 'The Warren', w: 40, h: 30 };
const ENTITY = (over = {}) => ({ id: 'e1', name: 'Fennimore', type: 'PC', conditions: [],
  hp: { current: 8, max: 12 }, stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
  items: [], weapons: [], spells: [], tempEffects: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false }, ...over });
const STATE = () => ({
  entities: { e1: ENTITY(), e2: ENTITY({ id: 'e2', name: 'Orc', type: 'Monster' }) },
  tokens: { t1: { id: 't1', entityId: 'e1', mapId: 'm', x: 10, y: 10 } },
  maps: { m: MAP }, currentMapId: 'm', chat: [], dice: {}, hazards: {}, blockZones: {},
  drawings: {}, reminders: {}, claims: {}, table: {}, initiative: { active: false },
  tokenPresets: {}, summonablePresets: {}, playerPermissions: {},
});

const noop = () => {};
// the prop sets each mount actually passes, transcribed from the JSX
const CONTRACTS = {
  DiceTray: [
    { label: 'DM topbar', props: (s) => ({ state: s, dispatch: noop, isDM: true,
      myPeerId: 'dm', myName: 'DM', onClose: noop, onRoll: noop }) },
    { label: 'DM tools drawer', props: (s) => ({ state: s, dispatch: noop, isDM: true,
      myPeerId: 'dm', myName: 'DM', onRoll: noop, onClose: noop }) },
    { label: 'player', props: (s) => ({ state: s, dispatch: noop, isDM: false,
      myPeerId: 'p1', myName: 'Player', onClose: noop, onRoll: noop }) },
    // the shape that crashed: no onRoll at all
    { label: 'no onRoll', props: (s) => ({ state: s, dispatch: noop, isDM: true,
      myPeerId: 'dm', myName: 'DM', onClose: noop }) },
  ],
  MapManager: [
    { label: 'DM panel', props: (s) => ({ state: s, dispatch: noop, toast: noop, onClose: noop }) },
    { label: 'tools drawer', props: (s) => ({ state: s, dispatch: noop, toast: noop, onClose: noop }) },
  ],
  HazardsPanel: [
    { label: 'DM panel', props: (s) => ({ state: s, dispatch: noop, toast: noop, onClose: noop,
      placingHazard: null, setPlacingHazard: noop, hazardVisibleDefault: true,
      setHazardVisibleDefault: noop }) },
    { label: 'tools drawer', props: (s) => ({ state: s, dispatch: noop, toast: noop, onClose: noop,
      placingHazard: null, setPlacingHazard: noop, hazardVisibleDefault: true,
      setHazardVisibleDefault: noop }) },
    { label: 'minimum', props: (s) => ({ state: s, dispatch: noop, onClose: noop }) },
  ],
  DMWorldPanel: [
    { label: 'DM panel', props: (s) => ({ state: s, dispatch: noop, toast: noop, onClose: noop,
      placingBlock: false, placingFreeBlock: false, placingCircleBlock: false, erasingBlock: false,
      onToggleBlockPlace: noop, onToggleFreeBlockPlace: noop, onToggleCircleBlockPlace: noop,
      onToggleEraseBlock: noop }) },
    { label: 'minimum', props: (s) => ({ state: s, dispatch: noop, onClose: noop }) },
  ],
  InventoryManager: [
    { label: 'sheet', props: (s) => ({ entity: s.entities.e1, canEdit: true, onField: noop,
      onPlace: noop, worlds: null, onHpAdjust: noop, onToggleCondition: noop,
      onActivateItem: noop }) },
    { label: 'read only', props: (s) => ({ entity: s.entities.e1, canEdit: false,
      onField: noop, onPlace: null }) },
  ],
  MobileBottomNav: [
    { label: 'dm', props: (s) => ({ state: s, entityId: null, peerId: 'dm', role: 'dm',
      ui: { lastReadChatTs: 0 }, active: 'map', onSectionChange: noop }) },
    { label: 'player', props: (s) => ({ state: s, entityId: 'e1', peerId: 'p1',
      ui: {}, active: 'map', onSectionChange: noop }) },
  ],
  CharacterSheet: [
    { label: 'DM sheet', props: (s) => ({ entity: s.entities.e1, canEdit: true, isDM: true,
      onField: noop, sheetMode: 'edit', castState: s }) },
    { label: 'player sheet', props: (s) => ({ entity: s.entities.e1, canEdit: true, isDM: false,
      onField: noop, sheetMode: 'edit', castState: s }) },
    { label: 'read only', props: (s) => ({ entity: s.entities.e2, canEdit: false, isDM: true,
      onField: noop }) },
  ],
};

const textOf = (n) => {
  if (n == null) return '';
  if (typeof n !== 'object') return String(n);
  return (n.children || []).map(textOf).join(' ');
};

// a fresh mount per button: one of them may close or unmount the panel, and
// every later click in the same tree then fails on a detached node
function pressEveryButton(Component, makeProps) {
  const probe = H.renderTree(Component, makeProps(STATE()));
  const count = probe.root.findAll(n => n.type === 'button', { deep: true }).length;
  probe.unmount();
  const failures = [];
  for (let i = 0; i < count; i += 1) {
    const tree = H.renderTree(Component, makeProps(STATE()));
    const b = tree.root.findAll(n => n.type === 'button', { deep: true })[i];
    try {
      H.act(() => {
        if (b && b.props.onClick) {
          b.props.onClick({ stopPropagation() {}, preventDefault() {}, target: {}, currentTarget: {} });
        }
      });
    } catch (e) {
      if (!/unmounted component/.test(e.message)) {
        failures.push(`${textOf(b).trim().slice(0, 18) || `#${i}`}: ${e.message}`);
      }
    }
    try { tree.unmount(); } catch { /* already gone */ }
  }
  return { count, failures };
}

// ============================================================================
for (const [name, mounts] of Object.entries(CONTRACTS)) {
  describe(`${name} survives every mount it has`, () => {
    for (const { label, props } of mounts) {
      test(`${label}: it renders`, () => {
        const Component = get(name);
        assert.ok(Component, `${name} is not reachable from the harness`);
        const tree = H.renderTree(Component, props(STATE()));
        assert.ok(JSON.stringify(tree.toJSON() ?? '').length > 2,
          'rendered nothing at all');
        tree.unmount();
      });

      test(`${label}: no button throws`, () => {
        const { failures } = pressEveryButton(get(name), props);
        assert.deepEqual(failures, [],
          `${name} (${label}) threw from a handler: ${failures.join(' | ')}`);
      });
    }
  });
}

describe('The contract list keeps pace with the code', () => {
  test('every listed component is reachable', () => {
    const missing = Object.keys(CONTRACTS).filter(n => !get(n));
    assert.deepEqual(missing, [], `renamed or removed: ${missing.join(', ')}`);
  });

  test('each has at least two mounts listed', () => {
    // a single-mount component does not have the seam this guards
    const thin = Object.entries(CONTRACTS).filter(([, m]) => m.length < 2).map(([n]) => n);
    assert.deepEqual(thin, [], `only one mount listed for: ${thin.join(', ')}`);
  });
});
