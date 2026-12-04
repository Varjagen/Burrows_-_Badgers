'use strict';
// ============================================================================
// FOG, MAGICAL DARKNESS, AND UNSEEN ATTACKERS (v26.68)
// ----------------------------------------------------------------------------
// A fog hazard was drawn and hid nothing. There was no magical darkness, so
// darkvision saw through a Darkness spell. And no attack roll asked whether
// the attacker could see its target: in pitch dark, or into a cloud, a
// creature attacked as in daylight. (CONTRACT 11lk)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const SWORD = { id: 'ls', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const C = (id, o = {}) => ({ id, name: id, type: id === 'p' ? 'PC' : 'Monster', faction: id === 'p' ? 'party' : 'orcs', conditions: [],
  hp: { current: 30, max: 30 }, ac: 10, stats: { str: 14 }, economy: A.baseEconomy(), weaponProfs: { simple: true, martial: true }, weapons: [SWORD], ...o });
const square = (x, y, half = 40) => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
const world = ({ p = C('p'), o = C('o'), ox = 300, zone = null, kind = 'fog' } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p, o };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: ox, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.hazards = { m: zone ? [{ id: 'hz', type: 'polygon', hazardKind: kind, points: zone, visible: true }] : [] };
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const sees = (st, a = 'p', b = 'o') => A.canSeeCreature(st, a, b);

describe('Fog blocks sight', () => {
  test('around the target, around the viewer, and between them', () => {
    assert.equal(sees(world({ zone: square(300, 0) })).canSee, false);
    assert.match(sees(world({ zone: square(300, 0) })).reason, /fog/);
    assert.equal(sees(world({ zone: square(0, 0) })).canSee, false, 'from inside the cloud');
    assert.equal(sees(world({ zone: square(150, 0) })).canSee, false, 'through the cloud');
    assert.equal(sees(world({ zone: square(150, 200) })).canSee, true, 'a cloud off to the side');
    assert.equal(sees(world()).canSee, true);
    assert.equal(sees(world({ zone: square(150, 0, 400) })).canSee, false, 'both inside one cloud');
  });
  test('blindsight perceives through it; darkvision does not', () => {
    assert.equal(sees(world({ p: C('p', { blindsight: 60 }), zone: square(150, 0) })).canSee, true);
    assert.equal(sees(world({ p: C('p', { darkvision: 120 }), zone: square(150, 0) })).canSee, false);
  });
});

describe('Magical darkness', () => {
  const dark = (p) => world({ p, zone: square(300, 0), kind: 'darkness' });
  test('darkvision cannot see into it', () => {
    const r = sees(dark(C('p', { darkvision: 120 })));
    assert.equal(r.canSee, false);
    assert.equal(r.reason, 'magical darkness');
  });
  test('Devil\'s Sight can, within 120 ft; truesight and blindsight can', () => {
    const lock = A.applyLevelUp({ ...C('p'), class: 'Warlock', level: 1, featureChoices: { invocations: ['Devil’s Sight', 'Agonizing Blast'] } }, { level: 2 });
    assert.equal(sees(dark(lock)).canSee, true);
    const far = { ...dark(lock) }; far.tokens = { ...far.tokens, to: { ...far.tokens.to, x: 1300 } };
    far.hazards = { m: [{ id: 'hz', type: 'polygon', hazardKind: 'darkness', points: square(1300, 0), visible: true }] };
    assert.equal(sees(far).canSee, false, 'beyond 120 ft');
    assert.equal(sees(dark(C('p', { truesight: 60 }))).canSee, true);
    assert.equal(sees(dark(C('p', { blindsight: 60 }))).canSee, true);
  });
  test('the GM can paint it', () => {
    const tree = H.renderTree(get('HazardsPanel'), { state: world(), dispatch: () => {}, onClose: () => {} });
    const t = textOf(tree.root);
    tree.unmount();
    assert.match(t, /Magical darkness/);
  });
});

describe('Unseen attackers and targets', () => {
  const ctx = (st) => A.conditionRollContext(st, { kind: 'attack', actorId: 'p', targetId: 'o' });
  test('attacking into fog: disadvantage; and the target cannot see out: advantage - they cancel', () => {
    const r = ctx(world({ zone: square(300, 0) }));
    assert.ok(r.reasons.some(x => /Cannot see the target \(the target is heavily obscured \(fog\)\)/.test(x)));
    assert.ok(r.reasons.some(x => /The target cannot see the attacker/.test(x)));
    assert.equal(r.advMode, 'normal');
  });
  test('a Devil\'s Sight warlock in magical darkness: advantage only', () => {
    const lock = A.applyLevelUp({ ...C('p'), class: 'Warlock', level: 1, featureChoices: { invocations: ['Devil’s Sight', 'Agonizing Blast'] } }, { level: 2 });
    const st = world({ p: lock, zone: square(0, 0, 60), kind: 'darkness' });
    const r = ctx(st);
    assert.equal(r.advMode, 'advantage', r.reasons.join(' | '));
  });
  test('in the open, nothing; blindness and invisibility are not counted twice', () => {
    assert.equal(ctx(world()).reasons.some(x => /see/.test(x)), false);
    const blind = ctx(world({ p: C('p', { conditions: ['Blinded'] }) }));
    assert.equal(blind.reasons.filter(x => /Cannot see the target/.test(x)).length, 0);
  });
  test('through a real attack', () => {
    const lock = A.applyLevelUp({ ...C('p'), class: 'Warlock', level: 1, featureChoices: { invocations: ['Devil\u2019s Sight', 'Agonizing Blast'] } }, { level: 2 });
    const go = (p) => A.reducer(world({ p, ox: 50, zone: square(50, 0, 30), kind: 'darkness' }), { type: 'WEAPON_ATTACK', rng: () => 0.5,
      request: { attackerId: 'p', targetId: 'o', weaponId: 'ls', isDM: true, d20a: 5, d20b: 15 } });
    const seer = go(lock).activeAttack;
    assert.ok(seer, 'no attack');
    assert.equal(seer.advMode, 'advantage', 'the target in magical darkness could see the warlock');
    // darkvision cannot see in, and the target cannot see out: they cancel
    const blindToIt = A.conditionRollContext(world({ p: C('p', { darkvision: 60 }), ox: 50, zone: square(50, 0, 30), kind: 'darkness' }),
      { kind: 'attack', actorId: 'p', targetId: 'o' });
    assert.ok(blindToIt.reasons.some(x => /Cannot see the target \(magical darkness\)/.test(x)), 'darkvision saw into magical darkness');
    assert.equal(go(C('p', { darkvision: 60 })).activeAttack.advMode, 'normal');
  });
});

describe('The zone helper', () => {
  test('reports which kind', () => {
    const st = world({ zone: square(150, 0), kind: 'darkness' });
    assert.deepEqual(plain(A.sightZonesBetween(st, 'm', { x: 0, y: 0 }, { x: 300, y: 0 })), { fog: false, magicalDarkness: true });
  });
});

describe('What a player is sent (v26.70)', () => {
  // The rules hid a creature in fog or magical darkness; the player's client
  // was still sent it. (CONTRACT 11lm)
  const sent = (st) => Object.values(A.filterStateForPlayer({ ...st, claims: { pp: { pc: 'p', familiars: [] } } }, 'pp').tokens).map(t => t.entityId).sort();
  const vis = (st) => { st.tokens.to.visible = true; return st; };
  test('a creature in a fog cloud is not sent; in the open, it is', () => {
    assert.deepEqual(sent(vis(world({ zone: square(300, 0) }))), ['p']);
    assert.deepEqual(sent(vis(world())), ['o', 'p']);
    assert.deepEqual(sent(vis(world({ zone: square(150, 300) }))), ['o', 'p'], 'a cloud elsewhere hid it');
  });
  test('unless the player\'s creature can perceive it there', () => {
    assert.deepEqual(sent(vis(world({ p: C('p', { blindsight: 60 }), zone: square(300, 0) }))), ['o', 'p']);
    const lock = A.applyLevelUp({ ...C('p'), class: 'Warlock', level: 1, featureChoices: { invocations: ['Devil’s Sight', 'Agonizing Blast'] } }, { level: 2 });
    assert.deepEqual(sent(vis(world({ p: lock, zone: square(300, 0), kind: 'darkness' }))), ['o', 'p']);
    assert.deepEqual(sent(vis(world({ p: C('p', { darkvision: 120 }), zone: square(300, 0), kind: 'darkness' }))), ['p']);
  });
  test('a party member in the cloud is still shown', () => {
    const st = vis(world({ zone: square(300, 0) }));
    st.entities.o = { ...st.entities.o, type: 'PC', faction: 'party' };
    assert.deepEqual(sent(st), ['o', 'p']);
  });
  test('only zones decide here: darkness elsewhere, or no creature of the player\'s on the map, leaves it to the other gates', () => {
    const night = vis(world({ zone: square(150, 300) }));
    night.maps.m.ambientLight = 'darkness';
    assert.deepEqual(sent(night), ['o', 'p'], 'a zone elsewhere let the darkness hide it here');
    const away = vis(world({ zone: square(300, 0) }));
    delete away.tokens.tp;
    assert.deepEqual(sent(away), ['o']);
  });
});

describe('The fog of war hides the ground under a cloud (v26.72)', () => {
  // (CONTRACT 11lo)
  const H = require('./load-app-render.js').loadRender();
  const zonesFor = (p, kind = 'fog') => plain(A.obscuringZonesFor(world({ p, zone: square(300, 0), kind }), 'm', new Set(['p'])));
  test('a zone none of the player\'s creatures sees into is painted over', () => {
    assert.deepEqual(zonesFor(C('p')).map(z => z.kind), ['fog']);
    assert.deepEqual(zonesFor(C('p', { darkvision: 120 }), 'darkness').map(z => z.kind), ['darkness']);
  });
  test('one it does see into is left clear', () => {
    assert.deepEqual(zonesFor(C('p', { blindsight: 30 })), []);
    const lock = A.applyLevelUp({ ...C('p'), class: 'Warlock', level: 1, featureChoices: { invocations: ['Devil’s Sight', 'Agonizing Blast'] } }, { level: 2 });
    assert.deepEqual(zonesFor(lock, 'darkness'), []);
    assert.deepEqual(zonesFor(lock, 'fog').map(z => z.kind), ['fog'], 'Devil’s Sight does not see through fog');
  });
  test('the player\'s vision mask draws them', () => {
    const st = world({ zone: square(300, 0) });
    const zones = A.obscuringZonesFor(st, 'm', new Set(['p']));
    const tree = H.renderTree(H.get('MapCanvas'), { tokens: st.tokens, entities: st.entities, map: { id: 'm' }, mode: 'player',
      initiative: st.initiative, state: { ...st, chat: [] }, visionEnabled: true,
      visionSources: [{ x: 0, y: 0, radius: 600, owned: true, quality: 'bright' }], obscuringZones: zones });
    const pts = square(300, 0).map(([x, y]) => `${x},${y}`).join(' ');
    const polys = tree.root.findAll(n => n.type === 'polygon' && n.props.points === pts && n.props.fill === 'white', { deep: true });
    tree.unmount();
    assert.equal(polys.length, 1);
  });
});
