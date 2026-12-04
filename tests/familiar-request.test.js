'use strict';
// ============================================================================
// A PLAYER ASKS FOR A FAMILIAR; THE GM DECIDES (v26.99)
// ----------------------------------------------------------------------------
// `claim_familiar` went straight to CLAIM_FAMILIAR on the host: no prompt for
// the GM, no check that the familiar was revealed or that the player had a
// character, and every familiar (a hidden one too) was in every player's
// payload. A claim is now a `familiar_control` request in the GM's request
// overlay, checked when it is made and again when it is approved; a familiar
// whose token the GM hides reaches nobody but the player who controls it.
// (CONTRACT 11mq)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./load-app.js').loadApp();
const H = require('./load-app-render.js').loadRender();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const fam = (id, name, extra = {}) => ({ id, type: 'Familiar', name, faction: '', conditions: [],
  hp: { current: 1, max: 1 }, stats: { str: 3, dex: 15, con: 10, int: 2, wis: 12, cha: 7 }, ...extra });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st,
    currentMapId: 'm', maps: { m: { id: 'm', name: 'Cave' }, far: { id: 'far', name: 'Tower' } },
    entities: {
      wren: { id: 'wren', type: 'PC', name: 'Wren', hp: { current: 10, max: 10 }, conditions: [] },
      bram: { id: 'bram', type: 'PC', name: 'Bram', hp: { current: 12, max: 12 }, conditions: [] },
      rat: fam('rat', 'Squeak'),                         // revealed, unclaimed
      bat: fam('bat', 'Flit'),                           // its token is hidden
      owl: fam('owl', 'Hoot'),                           // revealed, on another map
      cat: fam('cat', 'Whisker', { bondedPcId: 'bram' }), // Bram's by bond
      newt: fam('newt', 'Nib'),                          // claimed by Bo
    },
    tokens: {
      tw: { id: 'tw', entityId: 'wren', mapId: 'm', x: 0, y: 0, visible: true },
      tb: { id: 'tb', entityId: 'bram', mapId: 'm', x: 50, y: 0, visible: true },
      tr: { id: 'tr', entityId: 'rat', mapId: 'm', x: 100, y: 0, visible: true },
      tbat: { id: 'tbat', entityId: 'bat', mapId: 'm', x: 150, y: 0, visible: false },
      to: { id: 'to', entityId: 'owl', mapId: 'far', x: 0, y: 0, visible: true },
      tc: { id: 'tc', entityId: 'cat', mapId: 'm', x: 200, y: 0, visible: true },
      tn: { id: 'tn', entityId: 'newt', mapId: 'm', x: 250, y: 0, visible: true },
    },
    entityOrder: ['wren', 'bram', 'rat', 'bat', 'owl', 'cat', 'newt'],
    initiative: { active: true, round: 1, turn: 0, entries: [
      { entityId: 'wren', initiative: 12 }, { entityId: 'bat', initiative: 9 }, { entityId: 'rat', initiative: 3 }] },
    claims: {
      p1: { pc: 'wren', familiars: [], playerName: 'Ann' },
      p2: { pc: 'bram', familiars: ['newt'], playerName: 'Bo' },
      p3: { pc: null, familiars: [], playerName: 'Cy' },
      spec: { pc: null, familiars: [], playerName: 'Di', spectator: true },
    },
    pendingRequests: {},
  };
};
const apply = (s, acts) => acts.reduce((st, a) => A.reducer(st, a), s);
const ask = (s, peer, entityId) => A.hostFamiliarClaimActions(s, peer, { entityId }, { playerName: s.claims[peer]?.playerName });
const types = (acts) => [...acts].map(a => a.type);

describe('Asking for a familiar sends the GM a request, never a grant', () => {
  test('a revealed, unclaimed familiar: one familiar_control request', () => {
    const acts = ask(world(), 'p1', 'rat');
    assert.deepEqual(types(acts), ['REQUEST_ADD']);
    const r = acts[0].request;
    assert.equal(r.kind, 'familiar_control');
    assert.equal(r.peerId, 'p1');
    assert.equal(r.payload.entityId, 'rat');
    assert.equal(r.status, 'submitted');
  });
  test('the claim itself does not change until the GM answers', () => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    assert.equal(s.claims.p1.familiars.length, 0);
  });
  test('a revealed familiar on another map can be asked for: no line of sight is needed', () => {
    assert.deepEqual(types(ask(world(), 'p1', 'owl')), ['REQUEST_ADD']);
  });
  test('asking twice while the first ask waits sends nothing more', () => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    assert.equal(ask(s, 'p1', 'rat').length, 0);
  });
  test('the host handler builds its answer from hostFamiliarClaimActions and grants nothing itself', () => {
    const body = SRC.slice(SRC.indexOf("case 'claim_familiar': {"), SRC.indexOf("case 'unclaim_familiar':"));
    assert.match(body, /hostFamiliarClaimActions\(/);
    assert.doesNotMatch(body, /type: 'CLAIM_FAMILIAR'/);
  });
});

describe('The host refuses what the player may not ask for, and says why', () => {
  const refused = (s, peer, id, re) => {
    const acts = ask(s, peer, id);
    assert.deepEqual(types(acts), ['CHAT_ADD'], `${id} for ${peer}`);
    assert.equal(acts[0].message.whisperTo, peer);
    assert.match(acts[0].message.text, re);
  };
  test('a familiar whose token the GM hides', () => refused(world(), 'p1', 'bat', /not on the table/));
  test('a player with no character', () => refused(world(), 'p3', 'rat', /Claim a character/));
  test('a spectator', () => refused(world(), 'spec', 'rat', /Claim a character/));
  test('a familiar another player claimed', () => refused(world(), 'p1', 'newt', /another player/));
  test('a familiar bonded to another player’s character', () => refused(world(), 'p1', 'cat', /another player/));
  test('a creature that is not a familiar', () => refused(world(), 'p1', 'bram', /not a familiar/));
});

describe('The GM approves or denies', () => {
  const pending = () => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    return { s, id: Object.keys(s.pendingRequests)[0] };
  };
  test('approving hands the familiar over and closes the request', () => {
    const { s, id } = pending();
    const res = A.familiarControlApproveActions(s, id);
    assert.equal(res.reason, null);
    const after = apply(s, res.actions);
    assert.ok(after.claims.p1.familiars.includes('rat'));
    assert.equal(after.pendingRequests[id].status, 'accepted');
  });
  test('approving after the GM hid the familiar refuses it instead', () => {
    const { s, id } = pending();
    const hidden = { ...s, tokens: { ...s.tokens, tr: { ...s.tokens.tr, visible: false } } };
    const res = A.familiarControlApproveActions(hidden, id);
    const after = apply(hidden, res.actions);
    assert.equal(after.claims.p1.familiars.includes('rat'), false);
    assert.equal(after.pendingRequests[id].status, 'rejected');
    assert.match(res.reason, /not on the table/);
  });
  test('approving after another player took it refuses it', () => {
    const { s, id } = pending();
    const taken = A.reducer(s, { type: 'CLAIM_FAMILIAR', peerId: 'p2', entityId: 'rat' });
    const after = apply(taken, A.familiarControlApproveActions(taken, id).actions);
    assert.equal(after.claims.p1.familiars.includes('rat'), false);
    assert.ok(after.claims.p2.familiars.includes('rat'));
  });

  // the same overlay as every other player request
  const mount = (state) => {
    const dispatched = [], toasts = [];
    const tree = H.renderTree(H.get('DMRequestsOverlay'), { state, dispatch: (a) => dispatched.push(a), toast: (t) => toasts.push(t) });
    const html = JSON.stringify(tree.toJSON() ?? '');
    const buttons = tree.root.findAll((x) => x.type === 'button' && typeof x.props.onClick === 'function');
    const byText = (t) => buttons.find(b => JSON.stringify(b.props.children).includes(t));
    return { html, byText, dispatched, toasts, unmount: () => tree.unmount() };
  };
  test('the request is in the GM’s overlay with Approve and Deny', () => {
    const { s } = pending();
    const m = mount(s);
    try {
      assert.match(m.html, /"Familiar"/);
      assert.match(m.html, /wants to control Squeak/);
      assert.ok(m.byText('Approve') && m.byText('Deny'));
    } finally { m.unmount(); }
  });
  test('Approve in the overlay dispatches the hand-over', () => {
    const { s, id } = pending();
    const m = mount(s);
    try {
      H.act(() => m.byText('Approve').props.onClick());
      assert.deepEqual([...m.dispatched].map(a => a.type), ['CLAIM_FAMILIAR', 'REQUEST_RESOLVE']);
      assert.equal(m.dispatched[1].id, id);
    } finally { m.unmount(); }
  });
  test('Deny in the overlay rejects it and hands nothing over', () => {
    const { s } = pending();
    const m = mount(s);
    try {
      H.act(() => m.byText('Deny').props.onClick());
      assert.deepEqual([...m.dispatched].map(a => a.type), ['REQUEST_RESOLVE']);
      assert.equal(m.dispatched[0].status, 'rejected');
    } finally { m.unmount(); }
  });
});

describe('The player sees how their ask stands', () => {
  const row = (status) => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    const r = { ...Object.values(s.pendingRequests)[0], status };
    return A.playerRequestRow(s, r);
  };
  test('pending', () => { const r = row('submitted'); assert.equal(r.answer, 'Waiting'); assert.equal(r.label, 'Familiar: control Squeak'); assert.equal(r.withdrawable, true); });
  test('approved', () => assert.equal(row('accepted').answer, 'Approved'));
  test('denied', () => assert.equal(row('rejected').answer, 'Declined'));
  test('the player’s own copy carries their request, and nobody else’s', () => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    assert.equal(Object.keys(A.filterStateForPlayer(s, 'p1').pendingRequests).length, 1);
    assert.equal(Object.keys(A.filterStateForPlayer(s, 'p2').pendingRequests).length, 0);
  });
  test('a waiting ask can be withdrawn', () => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    const id = Object.keys(s.pendingRequests)[0];
    const after = apply(s, A.playerWithdrawActions(s, 'p1', { id }));
    assert.equal(after.pendingRequests[id].status, 'cancelled');
  });
});

describe('A hidden familiar is not in a player’s payload at all', () => {
  test('neither its entity, its token nor its initiative entry', () => {
    const v = A.filterStateForPlayer(world(), 'p1');
    assert.equal('bat' in v.entities, false);
    assert.equal(Object.values(v.tokens).some(t => t.entityId === 'bat'), false);
    assert.equal(v.initiative.entries.some(e => e.entityId === 'bat'), false);
    assert.equal(v.entityOrder.includes('bat'), false);
  });
  test('nor a spectator’s', () => {
    const v = A.filterStateForPlayer(world(), 'spec');
    assert.equal('bat' in v.entities, false);
    assert.equal(Object.values(v.tokens).some(t => t.entityId === 'bat'), false);
    assert.equal(v.initiative.entries.some(e => e.entityId === 'bat'), false);
  });
  test('the player who controls it still gets it', () => {
    const s = world();
    s.claims.p1.familiars = ['bat'];
    const v = A.filterStateForPlayer(s, 'p1');
    assert.ok('bat' in v.entities);
    assert.ok(Object.values(v.tokens).some(t => t.entityId === 'bat'));
  });
  test('a revealed familiar is still sent, on any map', () => {
    const v = A.filterStateForPlayer(world(), 'p1');
    assert.ok('rat' in v.entities && 'owl' in v.entities);
  });
  test('the list a player can ask from, on their own copy, is exactly what the host would accept', () => {
    const s = world();
    const v = A.filterStateForPlayer(s, 'p1');
    const ids = (list) => [...list].map(e => e.id).sort();
    assert.deepEqual(ids(A.requestableFamiliars(v, 'p1', { onPlayerCopy: true })), ['owl', 'rat']);
    assert.deepEqual(ids(A.requestableFamiliars(s, 'p1')), ['owl', 'rat']);
    assert.equal(A.requestableFamiliars(A.filterStateForPlayer(s, 'p3'), 'p3', { onPlayerCopy: true }).length, 0);
  });
});

describe('Letting go of a familiar', () => {
  test('a player releases one they claimed', () => {
    const s = world();
    s.claims.p1.familiars = ['rat'];
    const after = apply(s, A.hostFamiliarReleaseActions(s, 'p1', { entityId: 'rat' }));
    assert.equal(after.claims.p1.familiars.length, 0);
  });
  test('but not another player’s, nor a bond the GM set', () => {
    const s = world();
    assert.equal(A.hostFamiliarReleaseActions(s, 'p1', { entityId: 'newt' }).length, 0);
    assert.equal(A.hostFamiliarReleaseActions(s, 'p2', { entityId: 'cat' }).length, 0);
  });
  test('the host handler goes through hostFamiliarReleaseActions', () => {
    const at = SRC.indexOf("case 'unclaim_familiar':");
    assert.match(SRC.slice(at, at + 300), /hostFamiliarReleaseActions\(/);
  });
});

describe('The toast when the GM answers names what was asked', () => {
  const ans = (status, over = {}) => {
    const s = apply(world(), ask(world(), 'p1', 'rat'));
    return A.requestAnswerNotice(s, { ...Object.values(s.pendingRequests)[0], status, ...over });
  };
  test('a familiar ask', () => {
    assert.equal(ans('accepted'), '✓ DM approved: control of Squeak');
    assert.equal(ans('rejected'), '✗ DM declined: control of Squeak');
  });
  test('no kind reads "undefined" any more', () => {
    for (const kind of ['hp_change', 'place_token', 'build_change', 'end_turn']) {
      assert.doesNotMatch(ans('rejected', { kind, payload: { entityId: 'wren', delta: -3, field: 'subclass', value: 'Thief' } }), /undefined/, kind);
    }
  });
});
