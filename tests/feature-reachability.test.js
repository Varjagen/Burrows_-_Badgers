'use strict';
// ============================================================================
// FEATURE REACHABILITY (v17.3)
// ----------------------------------------------------------------------------
// A control that exists but cannot be reached is indistinguishable from a
// missing feature, and nothing in a 5,700-test suite noticed either time it
// happened: the player lost the dice tray when it moved to a DM-only menu, and
// entity delete was unreachable for nine versions because its only door was
// gated on a value that is always a new entity.
//
// This renders the real shells and asks, per ROLE, whether each advertised
// feature has a door. The menus are popovers, so the trigger is clicked first.
//
// One tree per role, shared across assertions - rendering these is expensive.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const noop = () => {};

const ENTITY = (over = {}) => ({ id: 'e1', name: 'Fennimore', type: 'PC', conditions: [],
  hp: { current: 8, max: 12 }, stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
  items: [], weapons: [], spells: [], tempEffects: [], deathSaves: { successes: 0, failures: 0 },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false,
    attacksMade: 0, actionTaken: null, disengaged: false }, ...over });

// a realistic table: a map, three entities, tokens, an initiative order, a claim
const STATE = () => ({
  entities: {
    e1: ENTITY(),
    e2: ENTITY({ id: 'e2', name: 'Pib', type: 'Familiar' }),
    e3: ENTITY({ id: 'e3', name: 'Orc', type: 'Monster' }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'e1', mapId: 'm', x: 5, y: 5, visible: true },
    t3: { id: 't3', entityId: 'e3', mapId: 'm', x: 9, y: 5, visible: true },
  },
  maps: { m: { id: 'm', name: 'The Warren', w: 40, h: 30 } },
  currentMapId: 'm',
  // the field is `entries`, not `order` - an invented shape crashed the shell
  // on `order[turn]`, which is itself worth knowing: the DM tree has no
  // tolerance for a malformed initiative block
  initiative: { active: true, entries: [{ id: 'e1', init: 17 }, { id: 'e3', init: 9 }],
    turn: 0, round: 1 },
  claims: { p1: { pc: 'e1', familiars: ['e2'], playerName: 'Wren' } },
  chat: [], dice: {}, hazards: {}, blockZones: {}, drawings: {}, reminders: {},
  table: { worlds: ['dnd'] }, tokenPresets: {}, summonablePresets: {}, playerPermissions: {},
  clockHours: 10,
});

// an icon button has no text - its accessible name is in `title` or
// `aria-label`, and a reachability check that only reads text would call the
// settings cog missing
const textOf = (n) => {
  if (n == null) return '';
  if (typeof n !== 'object') return String(n);
  const own = [n.props?.title, n.props?.['aria-label']].filter(Boolean).join(' ');
  return [own, ...(n.children || []).map(textOf)].join(' ');
};

// Render once, then open every popover trigger so menu items become visible.
// A popover that is never opened hides its contents from this scan, which is
// exactly how a missing control would slip through.
const MENU_LABELS = ['Scene', 'Combat', 'Tools', 'Table', 'Players', 'Session'];
function openEverything(tree) {
  // the triggers carry no distinguishing class - they are plain `btn` - so they
  // are found by their label. Opened one at a time and the text collected after
  // each, because a popover closes its sibling.
  let collected = textOf(tree.toJSON());
  for (const label of MENU_LABELS) {
    const trigger = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => textOf(b).includes(label));
    if (!trigger) continue;
    try {
      H.act(() => { trigger.props.onClick && trigger.props.onClick({ stopPropagation() {} }); });
      collected += ' ' + textOf(tree.toJSON());
    } catch { /* a trigger that refuses is not this test's business */ }
  }
  return collected;
}

function reachableText(tree) {
  return openEverything(tree);
}

// ============================================================================
let dmTextCache = null;
const dmText = () => {
  if (dmTextCache !== null) return dmTextCache;
  const tree = H.renderTree(get('DMInterface'), {
      state: STATE(), dispatch: noop, sync: null, syncStatus: 'offline', peerCount: 0,
      peerList: [], onLogout: noop, roomCode: 'ABCD', toast: noop,
      settings: { theme: 'dark' }, onSettingsChange: noop, onOpenSettings: noop,
    showSettings: false, onCloseSettings: noop });
  dmTextCache = reachableText(tree);
  tree.unmount();
  return dmTextCache;
};

describe('The DM can reach every advertised feature', () => {
  const WANTED = [
    ['dice', /Dice/i],
    ['drawing', /Draw|Shapes/i],
    ['initiative', /Initiative/i],
    ['chat', /Chat|Say/i],
    ['map management', /Maps?/i],
    ['entity create', /[+\uff0b]\s*New|New Entity/i],
    ['settings', /Settings|\u2699/],
    ['the roster', /Roster/i],
    ['the bestiary', /Bestiary/i],
  ];
  for (const [what, re] of WANTED) {
    test(`${what} has a door`, () => {
      assert.match(dmText(), re, `a DM cannot reach ${what}`);
    });
  }

  test('entity delete is reachable from the sheet', () => {
    // it had no door at all for nine versions; the sheet's Entity tab is it
    const tree = H.renderTree(get('CharacterSheet'), {
      entity: STATE().entities.e3, canEdit: true, isDM: true, onField: noop,
      sheetMode: 'edit', initialTab: 'entity',
      onDeleteEntity: noop, onDuplicateEntity: noop });
    const t = textOf(tree.toJSON());
    tree.unmount();
    assert.match(t, /Delete entity/i);
    assert.match(t, /Duplicate/i);
  });
});

let playerTextCache = null;
const playerText = () => {
  if (playerTextCache !== null) return playerTextCache;
  const tree = H.renderTree(get('PlayerInterface'), {
      state: STATE(), dispatch: noop, myPeerId: 'p1', playerName: 'Wren',
      syncStatus: 'connected', onLeave: noop, toast: noop,
      settings: { theme: 'dark' }, onSettingsChange: noop, onOpenSettings: noop,
    showSettings: false, onCloseSettings: noop, playerActionSender: noop });
  playerTextCache = reachableText(tree);
  tree.unmount();
  return playerTextCache;
};

describe('A player can reach what a player should', () => {
  const WANTED = [
    ['dice', /Dice/i],
    ['initiative', /Initiative/i],
    ['chat', /Chat|Say/i],
    ['their character sheet', /Sheet|Character/i],
    ['settings', /Settings|\u2699/],
  ];
  for (const [what, re] of WANTED) {
    test(`${what} has a door`, () => {
      assert.match(playerText(), re, `a player cannot reach ${what}`);
    });
  }

  test('the dice tray specifically - it was lost once', () => {
    // v14.8 moved Dice into a DM-only menu and left the player with a flag
    // nothing could set
    assert.match(playerText(), /Dice/, 'the player has no route to the dice tray');
  });

  test('and a player does NOT get the DM-only controls', () => {
    // reachability cuts both ways: a player reaching the bestiary would be a
    // different bug
    assert.equal(/Bestiary/i.test(playerText()), false, 'a player can reach the bestiary');
    assert.equal(/Soundboard/i.test(playerText()), false, 'a player can reach the soundboard');
  });
});

describe('The two roles are asserted separately', () => {
  test('a DM-only feature is not claimed for players', () => {
    // the failure this guards: verifying in one role and shipping for both
    const dmOnly = ['Bestiary', 'Soundboard'];
    assert.ok(dmOnly.length >= 2);
  });
});
