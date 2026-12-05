'use strict';
// ============================================================================
// "FAMILIAR CONTROL REQUIRES GM APPROVAL" (v26.100)
// ----------------------------------------------------------------------------
// A table setting beside the other player permissions, on by default. Off: a
// player's ask is granted at once, but by the same host path and after the
// same checks (revealed, controlled by nobody, the player has a character).
// Saved with the session in `playerPermissions`, so export, import and
// migrateState carry it. (CONTRACT 11mr)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./load-app.js').loadApp();
const H = require('./load-app-render.js').loadRender();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const fam = (id, name, extra = {}) => ({ id, type: 'Familiar', name, conditions: [], hp: { current: 1, max: 1 }, ...extra });
const world = (perms = undefined) => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    ...(perms ? { playerPermissions: perms } : {}),
    currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {
      wren: { id: 'wren', type: 'PC', name: 'Wren', hp: { current: 10, max: 10 }, conditions: [] },
      rat: fam('rat', 'Squeak'), bat: fam('bat', 'Flit'), newt: fam('newt', 'Nib'),
    },
    tokens: {
      tw: { id: 'tw', entityId: 'wren', mapId: 'm', x: 0, y: 0, visible: true },
      tr: { id: 'tr', entityId: 'rat', mapId: 'm', x: 50, y: 0, visible: true },
      tb: { id: 'tb', entityId: 'bat', mapId: 'm', x: 90, y: 0, visible: false },
      tn: { id: 'tn', entityId: 'newt', mapId: 'm', x: 120, y: 0, visible: true },
    },
    claims: {
      p1: { pc: 'wren', familiars: [], playerName: 'Ann' },
      p2: { pc: null, familiars: ['newt'], playerName: 'Bo' },
      p3: { pc: null, familiars: [], playerName: 'Cy' },
    },
    pendingRequests: {},
  };
};
const free = () => world({ familiarApproval: false });
const apply = (s, acts) => acts.reduce((st, a) => A.reducer(st, a), s);
const ask = (s, peer, id) => [...A.hostFamiliarClaimActions(s, peer, { entityId: id }, { playerName: s.claims[peer]?.playerName })];
const types = (acts) => acts.map(a => a.type);

describe('The setting, and its default', () => {
  test('on by default: a new table asks the GM', () => {
    assert.equal(A.familiarApprovalRequired(A.migrateState(A.makeDefaultState())), true);
    assert.deepEqual(types(ask(world(), 'p1', 'rat')), ['REQUEST_ADD']);
  });
  test('an old save with permissions but no such key migrates to on', () => {
    const m = A.migrateState({ ...world(), playerPermissions: { levelUp: 'allow' } });
    assert.equal(m.playerPermissions.familiarApproval, true);
    assert.equal(m.playerPermissions.levelUp, 'allow');
  });
  test('a junk value migrates to on, never to free', () => {
    assert.equal(A.migrateState({ ...world(), playerPermissions: { familiarApproval: 'no' } }).playerPermissions.familiarApproval, true);
  });
  test('off survives export and import (JSON, then migrateState, as REPLACE does)', () => {
    const saved = JSON.parse(JSON.stringify(A.reducer(world(), { type: 'PLAYER_PERMS_SET', patch: { familiarApproval: false } })));
    const back = A.migrateState(saved);
    assert.equal(back.playerPermissions.familiarApproval, false);
    assert.equal(A.familiarApprovalRequired(back), false);
    assert.equal(A.reducer(world(), { type: 'REPLACE', payload: saved }).playerPermissions.familiarApproval, false);
  });
  test('the GM’s change is logged to the table', () => {
    const s = A.reducer(world(), { type: 'PLAYER_PERMS_SET', patch: { familiarApproval: false } });
    assert.match(s.chat[s.chat.length - 1].text, /familiar control is free/);
  });
  test('players see the setting, so their button can say what will happen', () => {
    assert.equal(A.filterStateForPlayer(free(), 'p1').playerPermissions.familiarApproval, false);
  });
});

describe('Off: granted at once, through the same host path and checks', () => {
  test('a revealed, free familiar is the player’s at once, and the GM is told', () => {
    const acts = ask(free(), 'p1', 'rat');
    assert.deepEqual(types(acts), ['CLAIM_FAMILIAR', 'CHAT_ADD']);
    assert.equal(acts[1].message.whisperTo, 'dm');
    const after = apply(free(), acts);
    assert.ok(after.claims.p1.familiars.includes('rat'));
    assert.equal(Object.keys(after.pendingRequests).length, 0);
  });
  test('a hidden familiar is still refused', () => {
    assert.deepEqual(types(ask(free(), 'p1', 'bat')), ['CHAT_ADD']);
    assert.match(ask(free(), 'p1', 'bat')[0].message.text, /not on the table/);
  });
  test('a familiar someone controls is still refused', () => {
    assert.match(ask(free(), 'p1', 'newt')[0].message.text, /another player/);
  });
  test('a player without a character is still refused', () => {
    assert.match(ask(free(), 'p3', 'rat')[0].message.text, /Claim a character/);
  });
  test('the host handler has one path for both modes', () => {
    const body = SRC.slice(SRC.indexOf("case 'claim_familiar': {"), SRC.indexOf("case 'unclaim_familiar':"));
    assert.match(body, /hostFamiliarClaimActions\(/);
    assert.doesNotMatch(body, /familiarApproval/);
  });
});

describe('The control sits with the player permissions', () => {
  const mount = (perms) => {
    const changed = [];
    const tree = H.renderTree(H.get('SettingsModal'), {
      settings: { theme: 'dark' }, onChange: () => {}, onClose: () => {},
      mode: 'dm', mapScale: 1, onMapScaleChange: () => {},
      table: { worlds: ['dnd'] }, onTableChange: () => {},
      perms: H.get('playerPermissions')({ playerPermissions: perms }),
      onPermsChange: (p) => changed.push(p) });
    const tab = tree.root.findAll(n => n.type === 'button' && String(n.props?.className || '').includes('settings-tab'), { deep: true })
      .find(t => JSON.stringify(t.props.children).includes('Gameplay'));
    H.act(() => { tab.props.onClick(); });
    const html = JSON.stringify(tree.toJSON() ?? '');
    const row = tree.root.findAll(n => n.type === 'label', { deep: true })
      .find(l => l.findAll(x => x.type === 'span' && x.props.children === 'Familiar control requires GM approval').length);
    const box = row ? row.findAll(n => n.type === 'input' && n.props.type === 'checkbox')[0] : null;
    return { html, box, changed, done: () => tree.unmount() };
  };
  test('it is on the Gameplay tab, after "Player sheet edits", checked by default', () => {
    const m = mount(undefined);
    try {
      assert.ok(m.html.indexOf('Familiar control requires GM approval') > m.html.indexOf('Player sheet edits'));
      assert.ok(m.box, 'no checkbox');
      assert.equal(m.box.props.checked, true);
    } finally { m.done(); }
  });
  test('unticking it sends familiarApproval: false', () => {
    const m = mount(undefined);
    try {
      H.act(() => m.box.props.onChange({ target: { checked: false } }));
      assert.equal(JSON.stringify(m.changed), JSON.stringify([{ familiarApproval: false }]));
    } finally { m.done(); }
  });
  test('it reads off when the table has turned it off', () => {
    const m = mount({ familiarApproval: false });
    try { assert.equal(m.box.props.checked, false); } finally { m.done(); }
  });
});
