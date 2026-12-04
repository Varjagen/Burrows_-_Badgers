'use strict';
// ============================================================================
// THE RADIAL MENU AS A SHORTCUT (v9.25)
// ----------------------------------------------------------------------------
// The radial was the ONLY route to Attack, Cast, Move, HP and Status, which
// makes it load-bearing rather than optional: a player who cannot open it
// cannot play. The parity block is the load-bearing one - it asserts every
// radial category is reachable WITHOUT the radial, for a range of characters.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  RADIAL_CATEGORIES, RADIAL_CATEGORY_KEYS, radialCategoriesFor, radialPanelParity,
  radialPanelRoute, radialPlacement, radialNavigate, radialEnabled,
  selectActionDrawer, DOCK_TAB_IDS, MOBILE_NAV_IDS, initialPlayerUiPrefs,
  applyLevelUp,
} = A;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const base = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 14 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  weapons: [SWORD], spellbook: [], handsTotal: 2,
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const fighter = () => applyLevelUp(base({ class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }] }), { level: 5 });
const wizard = () => base({ class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], weapons: [],
  spellbook: [{ id: 's1', name: 'Fire Bolt', level: 0, castingTime: { type: 'action' }, targetType: 'creature' }] });
const warlock = () => base({ class: 'Warlock', classes: [{ class: 'Warlock', level: 5 }],
  spellbook: [{ id: 'e1', name: 'Eldritch Blast', level: 0, castingTime: { type: 'action' }, targetType: 'creature' }] });
const chest = () => ({ id: 'pc', name: 'Chest', type: 'Object', conditions: [], hp: { current: 10, max: 10 },
  stats: {}, lock: { locked: true }, weapons: [], spellbook: [], economy: {} });

const world = (entity, over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: { pc: entity },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], initiative: { active: true, entries: [{ entityId: 'pc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const cats = (e, over = {}, o = {}) => radialCategoriesFor(world(e, over), { entityId: 'pc', peerId: 'p1', ...o });
const parity = (e, over = {}, o = {}) => radialPanelParity(world(e, over), { entityId: 'pc', peerId: 'p1', ...o });

// ============================================================================
describe('Parity: the panel exposes every radial action', () => {
  // The load-bearing block. Each character exercises a different set of
  // categories, so a gap in any one shows up.
  const CHARACTERS = [['Fighter', fighter], ['Wizard', wizard], ['Warlock', warlock], ['Object', chest]];

  test('every category the radial offers is reachable without it', () => {
    for (const [name, make] of CHARACTERS) {
      const p = parity(make());
      assert.equal(p.complete, true,
        `${name}: ${p.gaps.map(g => `${g.key} (${g.reason})`).join('; ')}`);
    }
  });
  test('the DM sees parity too', () => {
    for (const [name, make] of CHARACTERS) {
      const p = parity(make(), {}, { peerId: null, isDM: true });
      assert.equal(p.complete, true, `${name}: ${p.gaps.map(g => g.key).join(', ')}`);
    }
  });
  test('every declared category names a real panel', () => {
    for (const [key, spec] of Object.entries(RADIAL_CATEGORIES)) {
      const known = DOCK_TAB_IDS.includes(spec.panelTab) || MOBILE_NAV_IDS.includes(spec.panelTab);
      assert.equal(known, true, `${key} points at "${spec.panelTab}", which is not a panel`);
    }
  });
  test('the action categories name a real drawer option', () => {
    const drawer = selectActionDrawer(world(fighter()), { entityId: 'pc' });
    const ids = new Set(drawer.sections.flatMap(s => s.options).map(o => o.id));
    for (const key of ['move', 'attack']) {
      assert.ok(ids.has(RADIAL_CATEGORIES[key].drawerOption), `${key}: no drawer option`);
    }
  });
  test('a Wizard\u2019s Cast is reachable from the drawer', () => {
    const drawer = selectActionDrawer(world(wizard()), { entityId: 'pc' });
    const ids = new Set(drawer.sections.flatMap(s => s.options).map(o => o.id));
    assert.ok(ids.has('castAction'));
    assert.ok(cats(wizard()).includes('cast'));
  });
  test('the five core actions never require the radial', () => {
    // Attack, Cast, Move, Check resources, End turn
    const w = world(wizard());
    const drawer = selectActionDrawer(w, { entityId: 'pc' });
    const ids = new Set(drawer.sections.flatMap(s => s.options).map(o => o.id));
    assert.ok(ids.has('attack'), 'Attack');
    assert.ok(ids.has('castAction'), 'Cast');
    assert.ok(ids.has('dash'), 'Move');
    // resources live on the combat summary, which the HUD renders persistently
    assert.equal(A.selectPlayerCombatSummary(w, { entityId: 'pc' }).present, true, 'resources');
    // End turn has its own control, gated only on it being your turn
    assert.equal(A.canShowEndTurn(w, { entityId: 'pc', peerId: 'p1' }).show, true, 'End turn');
  });
  test('the parity check DETECTS a gap rather than always passing', () => {
    // point a category at a panel that does not exist and confirm it is caught
    const saved = RADIAL_CATEGORIES.hp.panelTab;
    RADIAL_CATEGORIES.hp.panelTab = 'nowhere';
    const p = parity(fighter());
    RADIAL_CATEGORIES.hp.panelTab = saved;
    assert.equal(p.complete, false);
    assert.ok(p.gaps.some(g => g.key === 'hp'));
  });
});

// ============================================================================
describe('Which categories appear', () => {
  test('a Fighter on its turn gets move, attack, hp, status and end', () => {
    const c = cats(fighter());
    for (const k of ['move', 'attack', 'hp', 'conditions', 'endTurn']) assert.ok(c.includes(k), k);
  });
  test('and no Cast, having no spells', () => {
    assert.equal(cats(fighter()).includes('cast'), false);
  });
  test('a Wizard gets Cast', () => {
    assert.ok(cats(wizard()).includes('cast'));
  });
  test('a Wizard with no weapon gets no Attack', () => {
    assert.equal(cats(wizard()).includes('attack'), false);
  });
  test('Move and End Turn need it to be your turn', () => {
    const notMyTurn = { initiative: { active: true, entries: [{ entityId: 'other' }], turn: 0, round: 1 } };
    const c = cats(fighter(), notMyTurn);
    assert.equal(c.includes('move'), false);
    assert.equal(c.includes('endTurn'), false);
    assert.ok(c.includes('attack'), 'but Attack still appears');
  });
  test('a creature you do not control offers no HP or Status', () => {
    const c = cats(fighter(), {}, { peerId: 'p9' });
    assert.equal(c.includes('hp'), false);
    assert.equal(c.includes('conditions'), false);
  });
  test('a locked object offers Open', () => {
    assert.ok(cats(chest()).includes('interact'));
  });
  test('an ordinary creature does not', () => {
    assert.equal(cats(fighter()).includes('interact'), false);
  });
  test('every category returned is one the model declares', () => {
    for (const [, make] of [['f', fighter], ['w', wizard], ['o', chest]]) {
      for (const k of cats(make())) assert.ok(RADIAL_CATEGORIES[k], `undeclared category: ${k}`);
    }
  });
});

// ============================================================================
describe('Both routes invoke the same workflow', () => {
  test('a radial category and its drawer option name the same workflow', () => {
    const drawer = selectActionDrawer(world(wizard()), { entityId: 'pc' });
    const byId = Object.fromEntries(drawer.sections.flatMap(s => s.options).map(o => [o.id, o]));
    for (const key of ['attack', 'cast']) {
      const spec = RADIAL_CATEGORIES[key];
      const opt = byId[spec.drawerOption];
      assert.ok(opt, `${key}: no drawer option`);
      assert.equal(opt.workflow, spec.workflow,
        `${key}: radial says ${spec.workflow}, drawer says ${opt.workflow}`);
    }
  });
  test('the route names where to find it in the panel', () => {
    const r = radialPanelRoute('attack');
    assert.equal(r.tab, 'actions');
    assert.equal(r.optionId, 'attack');
    assert.equal(r.workflow, 'weaponAttack');
  });
  test('an unknown category has no route', () => {
    assert.equal(radialPanelRoute('nonsense'), null);
  });
  test('HP and Status route to the character panel, with no workflow', () => {
    for (const k of ['hp', 'conditions']) {
      const r = radialPanelRoute(k);
      assert.equal(r.tab, 'character');
      assert.equal(r.workflow, null, `${k} is not an aimed action`);
    }
  });
});

// ============================================================================
describe('Placement stays on screen', () => {
  const V = { viewportW: 400, viewportH: 800 };
  test('a centred token is not moved', () => {
    const p = radialPlacement({ x: 200, y: 400, radius: 100, ...V });
    assert.equal(p.x, 200);
    assert.equal(p.nudgedX, false);
  });
  test('a token at the left edge is nudged inward', () => {
    const p = radialPlacement({ x: 5, y: 400, radius: 100, ...V });
    assert.ok(p.x >= 100, `x=${p.x} still clips`);
    assert.equal(p.nudgedX, true);
  });
  test('and at the right edge', () => {
    const p = radialPlacement({ x: 395, y: 400, radius: 100, ...V });
    assert.ok(p.x <= 300);
  });
  test('and top and bottom', () => {
    assert.ok(radialPlacement({ x: 200, y: 2, radius: 100, ...V }).y >= 100);
    assert.ok(radialPlacement({ x: 200, y: 798, radius: 100, ...V }).y <= 700);
  });
  test('a corner is nudged on both axes', () => {
    const p = radialPlacement({ x: 0, y: 0, radius: 100, ...V });
    assert.equal(p.nudgedX, true);
    assert.equal(p.nudgedY, true);
  });
  test('a ring too large for the viewport centres rather than clipping one side', () => {
    const p = radialPlacement({ x: 10, y: 10, radius: 400, ...V });
    assert.equal(p.fits, false);
    assert.equal(p.x, 200, 'centred horizontally');
  });
  test('a missing viewport does not throw', () => {
    const p = radialPlacement({ x: 100, y: 100, radius: 50 });
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  });
  test('the margin keeps the ring clear of the very edge', () => {
    const p = radialPlacement({ x: 0, y: 400, radius: 100, margin: 20, ...V });
    assert.ok(p.x >= 120);
  });
});

// ============================================================================
describe('Keyboard', () => {
  const keys = ['move', 'attack', 'hp', 'conditions'];
  test('arrows move around the ring and wrap', () => {
    assert.equal(radialNavigate(keys, 'move', 'ArrowRight'), 'attack');
    assert.equal(radialNavigate(keys, 'move', 'ArrowLeft'), 'conditions', 'wraps');
    assert.equal(radialNavigate(keys, 'conditions', 'ArrowRight'), 'move');
  });
  test('up and down work too', () => {
    assert.equal(radialNavigate(keys, 'move', 'ArrowDown'), 'attack');
    assert.equal(radialNavigate(keys, 'attack', 'ArrowUp'), 'move');
  });
  test('Home and End jump to the ends', () => {
    assert.equal(radialNavigate(keys, 'hp', 'Home'), 'move');
    assert.equal(radialNavigate(keys, 'hp', 'End'), 'conditions');
  });
  test('an unhandled key changes nothing', () => {
    assert.equal(radialNavigate(keys, 'move', 'x'), null);
  });
  test('an empty ring is handled', () => {
    assert.equal(radialNavigate([], null, 'ArrowRight'), null);
  });
  test('starting from nothing lands on a real segment', () => {
    assert.ok(keys.includes(radialNavigate(keys, null, 'ArrowRight')));
  });
  test('the stylesheet makes keyboard focus visible', () => {
    assert.match(CSS, /\.radial-seg\.kbd-focus/);
    assert.match(CSS, /\.radial-seg:focus-visible/);
  });
});

// ============================================================================
describe('Labels and the disable option', () => {
  test('every category has a text label, not only an icon', () => {
    for (const [key, spec] of Object.entries(RADIAL_CATEGORIES)) {
      assert.ok(spec.label && spec.label.length >= 2, `${key} has no usable label`);
      assert.ok(spec.icon, `${key} has no icon`);
    }
  });
  test('labels are always shown, not hover-only', () => {
    assert.match(CSS, /\.radial-seg-lbl \{ opacity: 1/);
  });
  test('the radial is on by default', () => {
    assert.equal(radialEnabled(null), true);
    assert.equal(radialEnabled({}), true);
    assert.equal(initialPlayerUiPrefs().radialMenu, true);
  });
  test('and can be switched off', () => {
    assert.equal(radialEnabled({ radialMenu: false }), false);
  });
  test('switching it off loses nothing - parity still holds', () => {
    const p = parity(wizard());
    assert.equal(p.complete, true, 'every action is still reachable from the panel');
  });
});
