'use strict';
// ============================================================================
// ONE INITIATIVE SOURCE (v26.91, CONTRACT 11mi)
// ----------------------------------------------------------------------------
// Players reported that the initiative in the HUD did not match the tracker.
// Reproduced with two real browsers: a PC with DEX 16 showed "INIT +3" in the
// HUD while Roll All placed it at 11 on a pinned d20 of 11. The tracker rolled
// d20 + the stored `initBonus` (written once at creation, 0 by default), and
// the HUD derived DEX + Jack of All Trades + feats. The HUD also showed only
// the modifier beside a tracker that shows the roll, and a player's HUD roll
// went to chat and never reached the order.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const textOf = (tree) => JSON.stringify(tree.toJSON() ?? '');

const PC = (o = {}) => ({
  id: 'pc', type: 'PC', name: 'Wren', class: 'Fighter', level: 1, classes: [{ class: 'Fighter', level: 1 }],
  stats: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 }, conditions: [], items: [], weapons: [],
  spellbook: [], hp: { current: 10, max: 10 }, speeds: { walk: 30 }, ...o,
});
const GOB = (o = {}) => ({ ...PC({ id: 'gob', type: 'Monster', name: 'Goblin', class: '', classes: [],
  stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 } }), ...o });
const world = (ents, initiative = null) => ({
  currentMapId: 'm', maps: { m: { id: 'm' } },
  entities: Object.fromEntries(ents.map(e => [e.id, e])),
  tokens: Object.fromEntries(ents.map((e, i) => [`t_${e.id}`, { id: `t_${e.id}`, entityId: e.id, mapId: 'm', x: 100 + i * 50, y: 100, visible: true }])),
  initiative: initiative || { active: false, entries: [], turn: 0, round: 1 },
  claims: { peer: { pc: 'pc', familiars: [] } },
});
const pinD20 = (face, fn) => {
  const M = H.sandbox.Math; const real = M.random;
  M.random = () => (face - 1) / 20 + 0.001;
  try { return fn(); } finally { M.random = real; }
};

describe('one modifier', () => {
  test('derived from DEX, not the stale stored bonus', () => {
    assert.equal(get('initiativeModifierOf')(PC({ initBonus: 0 })), 3);
  });
  test('feats count (Alert +5)', () => {
    // v26.149: the 2014 Alert, on a 2014 character; the 2024 Alert adds the
    // Proficiency Bonus (tests/origins-2024.test.js) (11oo)
    const e = PC({ ruleset: '2014', level: 4, classes: [{ class: 'Fighter', level: 4 }], asiChoices: { 4: { feat: 'Alert' } } });
    assert.equal(get('initiativeModifierOf')(e), 8);
    assert.equal(get('initiativeModifierOf')({ ...e, ruleset: '2024' }), 3 + 2, 'the 2024 Alert: +PB');
  });
  test("the GM's override wins, and blank returns to the derivation", () => {
    assert.equal(get('initiativeModifierOf')(PC({ initiativeOverride: 7 })), 7);
    assert.equal(get('initiativeModifierOf')(PC({ initiativeOverride: null })), 3);
    assert.equal(get('initiativeModifierOf')(PC({ initiativeOverride: '' })), 3);
  });
  test('the roll buttons use it, and say when the GM set it', () => {
    const [opt] = get('rollOptionsFor')(world([PC({ initiativeOverride: 6 })]), 'pc', { kinds: ['initiative'] });
    assert.equal(opt.modifier, 6);
    assert.equal(opt.breakdown[0].source, 'override');
  });
});

describe('the tracker rolls with the same number the HUD shows', () => {
  test('Roll All', () => {
    const st = world([PC({ initBonus: 0 }), GOB({ initBonus: 0 })]);
    let set = null;
    const tree = H.renderTree(get('InitiativeTracker'), { state: st, mode: 'dm', onClose: () => {},
      dispatch: (a) => { if (a.type === 'INIT_SET') set = a.initiative; } });
    const btn = tree.root.findAll(n => n.type === 'button' && /Roll All/.test(JSON.stringify(n.props.children)))[0];
    pinD20(11, () => H.act(() => btn.props.onClick()));
    tree.unmount();
    const pc = set.entries.find(e => e.entityId === 'pc');
    assert.equal(pc.roll, 14, 'Roll All used a different modifier from the HUD');
    assert.equal(pc.auto, true, 'an app roll is marked so the player may replace it');
  });
  test('a creature joining mid-combat', () => {
    const init = { active: true, round: 1, turn: 0, entries: [{ entityId: 'gob', roll: 20 }] };
    const next = pinD20(11, () => get('initiativeWithEntity')(init, world([PC({ initBonus: 0 }), GOB()]).entities, 'pc'));
    assert.equal(next.entries.find(e => e.entityId === 'pc').roll, 14);
  });
  test('ties break on the same modifier', () => {
    const ents = world([PC({ initBonus: 0 }), GOB({ initBonus: 9 })]).entities;
    const out = get('sortInitiativeEntries')([{ entityId: 'gob', roll: 12 }, { entityId: 'pc', roll: 12 }], ents);
    assert.equal(out.map(e => e.entityId).join(), 'pc,gob', 'DEX 16 (+3) beats DEX 14 (+2)');
  });
});

describe('every surface reads it', () => {
  test('the HUD shows the roll in the order, with the modifier', () => {
    const st = world([PC()], { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', roll: 14 }] });
    const tree = H.renderTree(get('StickyCombatHUD'), { state: st, peerId: 'peer', entityId: 'pc', onRoll: () => {} });
    const html = textOf(tree);
    tree.unmount();
    assert.match(html, /"14"/);
    assert.match(html, /" \(","\+3","\)"/);
  });
  test('out of the order the HUD shows the modifier', () => {
    const tree = H.renderTree(get('StickyCombatHUD'), { state: world([PC()]), peerId: 'peer', entityId: 'pc', onRoll: () => {} });
    const html = textOf(tree);
    tree.unmount();
    assert.match(html, /"\+3"/);
  });
  test('the compact sheet', () => {
    for (const C of ['CompactSheet']) {
      const tree = H.renderTree(get(C), { entity: PC({ initBonus: 0 }) });
      const html = textOf(tree);
      tree.unmount();
      assert.match(html, /\["INIT"\]\},\{[^{}]*\{[^{}]*\},"children":\["\+3"\]/, `${C} showed the stale bonus`);
    }
  });
  test("a player's sheet shows the number; only the GM gets an override box", () => {
    const sheet = (isDM) => {
      const tree = H.renderTree(get('CharacterSheet'), { entity: PC({ initBonus: 0 }), canEdit: true, isDM,
        onField: () => {}, sheetMode: 'edit', initialTab: 'combat' });   // v26.125 (11nq)
      // v26.128: "Initiative override, worked out +3" (11nt)
      const found = tree.root.findAll(n => n.props && typeof n.props['aria-label'] === 'string' && n.props['aria-label'].startsWith('Initiative override'));
      const html = textOf(tree);
      tree.unmount();
      return { found: found.length, html };
    };
    assert.equal(sheet(false).found, 0, 'a player was offered the override');
    assert.ok(sheet(true).found > 0, 'the GM has no override');
  });
  test('the override is a DM field: the GM writes it, a player cannot', () => {
    assert.equal(get('fieldCategory')('initiativeOverride'), get('FIELD_CATEGORY').DM);
    assert.equal(get('canPlayerWriteField')('initiativeOverride', { sheetMode: 'edit', isDM: false, owns: true }).ok, false);
  });
});

describe("a player's roll reaches the order through the host", () => {
  const owned = new Set(['pc']);
  const running = (entries) => world([PC(), GOB()], { active: true, round: 1, turn: 0, entries });
  test('fills an app roll with the d20 plus the HOST modifier', () => {
    const v = get('adjudicateInitiativeRoll')(running([{ entityId: 'gob', roll: 15, auto: true }, { entityId: 'pc', roll: 4, auto: true }]),
      owned, { entityId: 'pc', nat: 17, modifier: 20, total: 37 });
    assert.equal(v.ok, true);
    assert.equal(v.value, 20, 'a client claiming +20 still gets its real +3');
    assert.equal(v.initiative.entries.map(e => e.entityId).join(), 'pc,gob');
    assert.equal(v.initiative.turn, 1, 'the turn stays with whoever was acting');
  });
  test('adds a creature that is not yet in the order', () => {
    const v = get('adjudicateInitiativeRoll')(running([{ entityId: 'gob', roll: 15 }]), owned, { entityId: 'pc', nat: 10, modifier: 3, total: 13 });
    assert.equal(v.ok, true);
    assert.equal(v.initiative.entries.find(e => e.entityId === 'pc').roll, 13);
  });
  test('an accepted bonus die is kept, within bounds', () => {
    const v = get('adjudicateInitiativeRoll')(running([]), owned, { entityId: 'pc', nat: 10, modifier: 3, total: 16 });
    assert.equal(v.value, 16);
    const w = get('adjudicateInitiativeRoll')(running([]), owned, { entityId: 'pc', nat: 10, modifier: 3, total: 99 });
    assert.equal(w.value, 23, 'extra capped at +10');
  });
  test("never over a roll the GM typed, never twice, never someone else's", () => {
    const A = get('adjudicateInitiativeRoll');
    assert.equal(A(running([{ entityId: 'pc', roll: 9 }]), owned, { entityId: 'pc', nat: 20, modifier: 3, total: 23 }).ok, false);
    const twice = A(running([{ entityId: 'pc', roll: 9, auto: true, playerRolled: true }]), owned, { entityId: 'pc', nat: 20, modifier: 3, total: 23 });
    assert.equal(twice.ok, false);
    assert.match(twice.reason, /already rolled/);
    assert.equal(A(running([]), owned, { entityId: 'gob', nat: 20, modifier: 2, total: 22 }).ok, false);
    assert.equal(A(running([]), owned, { entityId: 'pc', nat: 21, modifier: 3, total: 24 }).ok, false);
    assert.equal(A(world([PC()]), owned, { entityId: 'pc', nat: 12, modifier: 3, total: 15 }).ok, false, 'no combat');
  });
  test('a GM edit makes the roll explicit', () => {
    const st = running([{ entityId: 'pc', roll: 9, auto: true }]);
    let set = null;
    const tree = H.renderTree(get('InitiativeTracker'), { state: st, mode: 'dm', onClose: () => {},
      dispatch: (a) => { if (a.type === 'INIT_SET') set = a.initiative; } });
    const input = tree.root.findAll(n => n.type === 'input' && n.props.type === 'number')[0];
    H.act(() => input.props.onChange({ target: { value: '18' } }));
    tree.unmount();
    assert.equal(set.entries[0].auto, false);
  });
});

describe('saved sessions', () => {
  const M = (e) => get('migrateState')({ entities: { [e.id]: e }, tokens: {}, maps: {} }).entities[e.id];
  test("a PC's drifted cache is dropped", () => {
    const e = M(PC({ initBonus: 0 }));
    assert.equal('initBonus' in e, false);
    assert.equal(get('initiativeModifierOf')(e), 3);
  });
  test("a creature's deliberate value becomes the override", () => {
    assert.equal(M(GOB({ initBonus: 6 })).initiativeOverride, 6);
  });
  test("a creature's matching or default value is dropped", () => {
    assert.equal(M(GOB({ initBonus: 2 })).initiativeOverride, undefined);
    assert.equal(M(GOB({ initBonus: 0 })).initiativeOverride, undefined);
  });
});
