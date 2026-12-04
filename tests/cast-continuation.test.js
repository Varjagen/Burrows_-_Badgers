'use strict';
// ============================================================================
// THE DM'S SECOND TARGET, AND A READIED SPELL'S RELEASE (v26.38)
// ----------------------------------------------------------------------------
// The DM's cast path (`applyCastAt`) continued a multi-target cast with the
// transaction id from its PREVIEW, but `prepareSpellCast` minted a new id when
// the cast committed, so the id never matched: every second target was refused
// ("That cast transaction is not authorized"). And had it matched, the second
// target asked for the same part key the first had used, which is refused as
// "already resolved". A three-dart Magic Missile stopped after one creature.
//
// A readied spell spent its slot when readied; releasing it logged a line and
// resolved nothing. The release now aims and resolves the paid-for cast.
// (CONTRACT 11kg)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const BOLT = { id: 'mm', name: 'Bolt', level: 1, prepared: true, targets: 3, components: { verbal: false, somatic: false, material: false },
  dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 1, type: 'Force' }] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const wiz = () => ({ id: 'w', name: 'Wren', type: 'PC', class: 'Wizard', level: 5, stats: { int: 16 }, conditions: [], hp: { current: 20, max: 20 },
  spellSlotsUsed: {}, items: [], spellbook: [BOLT], economy: A.baseEconomy() });
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { w: wiz(), a: { id: 'a', name: 'A', type: 'Monster', conditions: [], hp: { current: 9, max: 9 }, stats: {}, economy: A.baseEconomy() },
    b: { id: 'b', name: 'B', type: 'Monster', conditions: [], hp: { current: 9, max: 9 }, stats: {}, economy: A.baseEconomy() } };
  st.initiative = { active: true, entries: [{ entityId: 'w' }, { entityId: 'a' }, { entityId: 'b' }], turn: 0, round: 1 };
  return st;
};
const cast = (st, request) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'w', spellId: 'mm', isDM: true, ...request } });
const used1 = (st) => Number(st.entities.w.spellSlotsUsed[1]) || 0;

describe('A multi-target cast continues', () => {
  test('a new cast takes the id its caller minted', () => {
    const st = cast(world(), { mintTransactionId: 'cast_x' });
    assert.ok(st.castTransactions.cast_x, 'the id was not the one minted');
  });
  test('the next target resolves as its own part, for no further slot', () => {
    let st = cast(world(), { mintTransactionId: 'cast_x' });
    assert.equal(used1(st), 1);
    const next = A.prepareSpellCast(st, { casterId: 'w', spellId: 'mm', isDM: true, transactionId: 'cast_x', part: '_@b' });
    assert.equal(next.ok, true, next.explanation);
    st = cast(st, { transactionId: 'cast_x', part: '_@b' });
    assert.equal(used1(st), 1, 'a second slot was spent');
  });
  test('the same target twice is refused', () => {
    let st = cast(cast(world(), { mintTransactionId: 'cast_x' }), { transactionId: 'cast_x', part: '_@b' });
    assert.equal(A.prepareSpellCast(st, { casterId: 'w', spellId: 'mm', isDM: true, transactionId: 'cast_x', part: '_@b' }).reason, 'part-already-resolved');
  });
});

describe('The DM\'s request for each target', () => {
  test('mints a new transaction for the first target, and continues it for the rest', () => {
    const f = get('dmCastRequest');
    const first = plain(f({ casterId: 'w', spellId: 'mm', targetEntityId: 'a' }));
    assert.ok(first.mintTransactionId, 'nothing minted');
    assert.equal(first.part, null);
    const second = plain(f({ casterId: 'w', spellId: 'mm', targetEntityId: 'b', continuationId: first.mintTransactionId }));
    assert.equal(second.transactionId, first.mintTransactionId);
    assert.equal(second.part, '_@b');
    assert.equal(second.mintTransactionId, undefined);
    assert.equal(plain(f({ casterId: 'w', spellId: 'mm', targetEntityId: 'b', only: 'heal', continuationId: 'x' })).part, 'heal@b');
  });
  test('the whole chain spends one slot', () => {
    const f = get('dmCastRequest');
    const r1 = f({ casterId: 'w', spellId: 'mm', targetEntityId: 'a' });
    let st = A.reducer(world(), { type: 'SPELL_CAST', request: r1 });
    st = A.reducer(st, { type: 'SPELL_CAST', request: f({ casterId: 'w', spellId: 'mm', targetEntityId: 'b', continuationId: r1.mintTransactionId }) });
    st = A.reducer(st, { type: 'SPELL_CAST', request: f({ casterId: 'w', spellId: 'mm', targetEntityId: 'a', continuationId: r1.mintTransactionId }) });
    assert.equal(used1(st), 1);
    assert.equal(Object.values(st.castTransactions)[0].partsUsed.length, 3);
  });
});

describe('A readied spell', () => {
  const ready = () => A.reducer(world(), { type: 'ECONOMY_READY', entityId: 'w', isDM: true, trigger: 'the door opens', spellId: 'mm' });
  test('keeps the transaction it paid for', () => {
    const st = ready();
    const tx = st.entities.w.readied?.transactionId;
    assert.ok(tx && st.castTransactions[tx], 'no paid-for transaction on the readied spell');
    assert.equal(used1(st), 1);
  });
  test('released, it resolves on a target without a second slot', () => {
    let st = ready();
    const tx = st.entities.w.readied.transactionId;
    st = A.reducer(st, { type: 'ECONOMY_TRIGGER_READY', entityId: 'w' });
    const chk = A.prepareSpellCast(st, { casterId: 'w', spellId: 'mm', isDM: true, transactionId: tx, part: '_@a' });
    assert.equal(chk.ok, true, chk.explanation);
    st = cast(st, { transactionId: tx, part: '_@a' });
    assert.equal(used1(st), 1);
  });
  test('the DM\'s "Unleash readied" hands the held spell on to be aimed', () => {
    const label = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(label).join(' '));
    const st = ready();
    const calls = [];
    const tree = H.renderTree(get('TokenContextMenu'), { token: { id: 't', entityId: 'w', mapId: 'm', x: 0, y: 0 }, entity: st.entities.w,
      x: 0, y: 0, dispatch: () => {}, onClose: () => {}, onOpenDetails: () => {}, onEditEntity: () => {}, onOpenSheet: () => {},
      onUnleashSpell: (id, held) => calls.push([id, held.spellId, held.transactionId]) });
    const b = tree.root.findAll(n => n.type === 'button', { deep: true }).find(x => /Unleash readied/.test(label(x)));
    H.act(() => b.props.onClick());
    tree.unmount();
    assert.deepEqual(plain(calls), [['w', 'mm', st.entities.w.readied.transactionId]]);
  });
});

describe('A readied area spell (v26.39)', () => {
  const BURST = { id: 'fb', name: 'Burst', level: 1, prepared: true, components: { verbal: false, somatic: false, material: false },
    dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex' } }, heal: { on: false }, effect: { on: false },
    area: { shape: 'sphere', size: 10 } };
  const readyBurst = () => {
    const st = world();
    st.entities.w = { ...st.entities.w, spellbook: [BOLT, BURST] };
    return A.reducer(st, { type: 'ECONOMY_READY', entityId: 'w', isDM: true, trigger: 'they charge', spellId: 'fb' });
  };
  test('is placed as a continuation of the cast that paid for it: no second slot', () => {
    let st = readyBurst();
    assert.equal(used1(st), 1, 'fixture');
    const tx = st.entities.w.readied.transactionId;
    const plan = get('dmAreaCastPlan')(st, { casterId: 'w', spellId: 'fb', center: { x: 0, y: 0 }, mapId: 'm', continuationId: tx });
    assert.equal(plan.ok, true, plan.explanation);
    for (const a of plan.actions) st = A.reducer(st, a);
    assert.equal(used1(st), 1, 'the release spent a second slot');
    const again = get('dmAreaCastPlan')(st, { casterId: 'w', spellId: 'fb', center: { x: 0, y: 0 }, mapId: 'm', continuationId: tx });
    assert.equal(again.ok, false, 'released twice');
  });
  test('without the continuation it is a new cast, refused: Ready already took the action', () => {
    const plan = get('dmAreaCastPlan')(readyBurst(), { casterId: 'w', spellId: 'fb', center: { x: 0, y: 0 }, mapId: 'm' });
    assert.equal(plan.ok, false);
  });
});

describe('How a released spell resolves', () => {
  test('on the caster, placed as an area, or aimed', () => {
    const f = get('readiedReleaseMode');
    assert.equal(f({ targetType: 'self', area: { shape: 'none' } }), 'self');
    assert.equal(f({ area: { shape: 'sphere', size: 20 } }), 'area');
    assert.equal(f({ area: { shape: 'none', size: 0 } }), 'target');
    assert.equal(f({ area: { shape: 'cone', size: 0 } }), 'target');
  });
});
