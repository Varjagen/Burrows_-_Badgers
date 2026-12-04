'use strict';
// ============================================================================
// HIDING, AUTOMATED (v26.11)
// ----------------------------------------------------------------------------
// The Hide action added 'Hidden' and recorded the Stealth result, and nothing
// else read either. A hidden creature attacked without advantage, was attacked
// without disadvantage, showed on every player's screen, and stayed Hidden
// forever. The form said "leave blank to roll" and nothing rolled.
//
// The model (the table chose the fuller of three options): Hidden from every
// creature not on its side; revealed by attacking, by casting a spell aloud,
// or by a conscious hostile that can see it clearly - or through light
// obscurement with a passive Perception that meets its Stealth. Checked on
// hiding and after every move on its map. (CONTRACT 11jf)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const E = (id, o = {}) => ({ id, name: id, type: 'PC', class: 'Rogue', level: 5, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 10, dex: 16, con: 12, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 },
  economy: A.baseEconomy(), sizeCategory: 'Medium', items: [], spellbook: [],
  weapons: [{ id: 'w1', name: 'Dagger', category: 'simple', kind: 'melee', reach: 5,
    damage: { count: 1, sides: 4, type: 'Piercing' } }], ...o });

// Rae the rogue at the origin, an orc 30 ft east (5 ft with `near`), and
// (unless `open`) a wall between them. `light` is the map's ambient light.
const world = ({ open = false, light = 'bright', orc = {}, rae = {}, ally = false, near = false } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { r: E('r', { name: 'Rae', ...rae }),
    orc: E('orc', { name: 'Orc', type: 'Monster', faction: 'orcs', class: 'Fighter', stats: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 8 }, ...orc }),
    ...(ally ? { b: E('b', { name: 'Bo' }) } : {}) };
  st.tokens = { tr: { id: 'tr', entityId: 'r', mapId: 'm', x: 0, y: 0, visible: true },
    to: { id: 'to', entityId: 'orc', mapId: 'm', x: near ? 50 : 300, y: 0, visible: true },
    ...(ally ? { tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 0, y: 50, visible: true } } : {}) };
  st.maps = { m: { id: 'm', ambientLight: light } };
  st.currentMapId = 'm';
  st.blockZones = open ? {} : { m: [{ id: 'wall', type: 'rect', x: 140, y: -200, w: 20, h: 400, opaque: true }] };
  st.claims = { p1: { pc: 'r', familiars: [], playerName: 'Rae' }, s1: { pc: null, familiars: [], playerName: 'Watcher', spectator: true } };
  st.initiative = { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const hide = (st, details = {}, rng = () => 0.5) =>
  A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'r', actionId: 'hide', isDM: true, details, rng });
const hidden = (st) => (st.entities.r.conditions || []).includes('Hidden');
const say = (st) => st.chat.map(m => m.text).join('\n');

// ----------------------------------------------------------------- hiding --
describe('Taking the Hide action', () => {
  test('behind a wall: hidden, with a rolled Stealth result', () => {
    const st = hide(world());
    assert.ok(hidden(st));
    assert.equal(typeof st.entities.r.hideCheck, 'number', 'nothing was rolled');
    assert.match(say(st), /Stealth \d+\./);
  });
  test('a Stealth result the player entered is kept', () => {
    assert.equal(hide(world(), { stealth: 17 }).entities.r.hideCheck, 17);
  });
  test('in plain view: the orc sees them clearly, and the attempt fails', () => {
    const st = hide(world({ open: true }));
    assert.ok(!hidden(st));
    assert.match(say(st), /Orc can see them clearly, so the attempt fails/);
    assert.equal(st.entities.r.economy.action, false, 'fixture: out of combat no slot is spent');
  });
  test('in dim light: a passive Perception that meets the Stealth result spots them', () => {
    // the orc's passive Perception is 10; lightly obscured costs it 5
    assert.ok(hidden(hide(world({ open: true, light: 'dim' }), { stealth: 6 })), 'spotted at 5 vs 6');
    const spotted = hide(world({ open: true, light: 'dim', orc: { passivePerception: 16 } }), { stealth: 10 });
    assert.ok(!hidden(spotted));
    assert.match(say(spotted), /passive Perception 11 meets their Stealth 10/);
  });
  test('an ally seeing them does not count', () => {
    assert.ok(hidden(hide(world({ ally: true }))));
  });
  test('an unconscious orc notices nothing', () => {
    assert.ok(hidden(hide(world({ open: true, orc: { conditions: ['Unconscious'] } }))));
  });
});

// ---------------------------------------------------------------- attacks --
describe('Attacking from hiding', () => {
  const rollOn = (st, attackerId, targetId) => get('prepareWeaponAttack')(st,
    { attackerId, targetId, weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 });
  test('a hidden attacker has advantage', () => {
    assert.equal(rollOn(world({ open: true, near: true }), 'r', 'orc').plan?.attack?.advMode, 'normal', 'fixture');
    const st = world({ open: true, near: true });
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20 };
    assert.equal(rollOn(st, 'r', 'orc').plan.attack.advMode, 'advantage');
  });
  test('and the attack gives it away, hit or miss', () => {
    const st = world({ open: true, near: true });
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20 };
    const out = A.reducer(st, { type: 'WEAPON_ATTACK', request: { attackerId: 'r', targetId: 'orc', weaponId: 'w1', isDM: true, d20a: 1, d20b: 1 } });
    assert.ok(!hidden(out), 'still hidden after attacking');
    assert.match(say(out), /no longer hidden: they attacked/);
  });
  test('an attack through the cinematic does too', () => {
    const st = world();
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20 };
    const out = A.reducer(st, { type: 'ATTACK_SET', attack: { id: 'a1', attackerId: 'r', targetId: 'orc' } });
    assert.ok(!hidden(out));
  });
  test('a Dodging target cannot see a hidden attacker, so its Dodge does not cancel the advantage', () => {
    const st = world({ open: true, near: true });
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20 };
    st.entities.orc = { ...st.entities.orc, conditions: ['Dodging'] };
    assert.equal(rollOn(st, 'r', 'orc').plan.attack.advMode, 'advantage');
  });
  test('an attack on a hidden creature has disadvantage', () => {
    const st = world({ open: true, near: true });
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20 };
    assert.equal(rollOn(st, 'orc', 'r').plan.attack.advMode, 'disadvantage');
  });
});

// -------------------------------------------------------------- spells ------
describe('Casting aloud', () => {
  const caster = (verbal) => {
    const st = world();
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 20,
      spellbook: [{ id: 'sp', name: verbal ? 'Shout' : 'Silent Image', level: 1, components: { verbal, somatic: true } }] };
    return get('commitSpellCast')(st, { casterId: 'r', spellId: 'sp', transactionId: 't1', castLevel: 1 });
  };
  test('a verbal spell reveals the caster', () => {
    assert.ok(!hidden(caster(true)));
  });
  test('a spell with no verbal component does not', () => {
    assert.ok(hidden(caster(false)));
  });
});

// --------------------------------------------------------------- moving -----
describe('Moving', () => {
  test('stepping out from behind the wall into the orc\'s view reveals them', () => {
    const st = hide(world());
    // the line from the orc to (0, 500) passes above the wall's end
    const out = A.reducer(st, { type: 'TOKEN_MOVE', id: 'tr', x: 0, y: 500 });
    assert.ok(!hidden(out), 'still hidden in plain view of the orc');
    assert.match(say(out), /Orc can see them clearly/);
  });
  test('the orc walking round the wall reveals them', () => {
    const st = hide(world());
    const out = A.reducer(st, { type: 'TOKEN_MOVE', id: 'to', x: 100, y: 0 });
    assert.ok(!hidden(out));
  });
  test('through the movement transaction too (a player\'s or the DM\'s confirmed move)', () => {
    const st = hide(world());
    const out = A.reducer(st, { type: 'MOVE_TOKEN', request: { tokenId: 'tr', toX: 0, toY: 250, isDM: true, kind: 'walk' } });
    assert.equal(out.tokens.tr.y, 250, 'fixture: the move did not happen');
    // (0, 250): the line to the orc crosses x = 150 at y = 125 - behind the wall
    assert.ok(hidden(out));
    const out2 = A.reducer(st, { type: 'MOVE_TOKEN', request: { tokenId: 'tr', toX: 0, toY: 300, isDM: true, kind: 'walk' } });
    assert.ok(hidden(out2), 'fixture: still behind the wall at y 300');
    const st3 = { ...st, tokens: { ...st.tokens, to: { ...st.tokens.to, y: 300 } } };
    const out3 = A.reducer(st3, { type: 'MOVE_TOKEN', request: { tokenId: 'tr', toX: 0, toY: 300, isDM: true, kind: 'walk' } });
    assert.ok(!hidden(out3), 'walking level with the orc past the wall end kept them hidden');
  });
  test('a move that keeps the wall between them does not', () => {
    const st = hide(world());
    const out = A.reducer(st, { type: 'TOKEN_MOVE', id: 'tr', x: -50, y: 0 });
    assert.ok(hidden(out));
  });
});

// --------------------------------------------------------- what is sent -----
describe('Hidden creatures are not sent to players', () => {
  const orcHidden = () => {
    const st = world({ open: true, light: 'dim' });
    st.entities.orc = { ...st.entities.orc, conditions: ['Hidden'], hideCheck: 25 };
    return st;
  };
  test('a player does not receive the hidden orc\'s token', () => {
    const pv = A.filterStateForPlayer(orcHidden(), 'p1');
    assert.ok(!Object.values(pv.tokens).some(t => t.entityId === 'orc'));
    const plain = A.filterStateForPlayer(world({ open: true }), 'p1');
    assert.ok(Object.values(plain.tokens).some(t => t.entityId === 'orc'), 'fixture: the orc is never sent');
  });
  test('nor does a spectator', () => {
    const pv = A.filterStateForPlayer(orcHidden(), 's1');
    assert.ok(!Object.values(pv.tokens).some(t => t.entityId === 'orc'));
  });
  test('a player still receives their own hidden creature', () => {
    const st = hide(world());
    const pv = A.filterStateForPlayer(st, 'p1');
    assert.ok(Object.values(pv.tokens).some(t => t.entityId === 'r'));
  });
});

// ============================================================================
// v26.12: PER OBSERVER, AND RE-CHECKED WHEN LIGHT CHANGES (CONTRACT 11jg)
// ============================================================================
// Two orcs: Gor behind the wall (30 ft east), Mog in the open to the south,
// with a clear line to Rae.
const twoOrcs = (over = {}) => {
  const st = world();
  const orc = st.entities.orc;
  st.entities = { ...st.entities, orc: { ...orc, name: 'Gor' }, mog: { ...orc, id: 'mog', name: 'Mog', ...over } };
  st.tokens = { ...st.tokens, tm: { id: 'tm', entityId: 'mog', mapId: 'm', x: 0, y: 300, visible: true } };
  return st;
};
const rollFrom = (st, attackerId, targetId) => get('prepareWeaponAttack')(st,
  { attackerId, targetId, weaponId: 'w1', isDM: true, d20a: 3, d20b: 17 }).plan.attack.advMode;
// put two creatures 5 ft apart without changing who has spotted whom
const adjacent = (st, a, b) => {
  const ta = Object.values(st.tokens).find(t => t.entityId === a);
  const tb = Object.values(st.tokens).find(t => t.entityId === b);
  return { ...st, tokens: { ...st.tokens, [tb.id]: { ...tb, x: ta.x + 50, y: ta.y } } };
};

describe('Hidden from one creature, seen by another', () => {
  test('hiding with one orc in view: spotted by that one, hidden from the other', () => {
    const st = hide(twoOrcs());
    assert.ok(hidden(st), 'one orc seeing them ended the hide for both');
    assert.deepEqual([...st.entities.r.hiddenSpottedBy], ['mog']);
    assert.match(say(st), /Spotted by Mog; hidden from the rest/);
  });
  test('the attack from hiding has advantage only against the orc that has not spotted them', () => {
    const st = hide(twoOrcs());
    assert.equal(rollFrom(adjacent(st, 'r', 'orc'), 'r', 'orc'), 'advantage');
    assert.equal(rollFrom(adjacent(st, 'r', 'mog'), 'r', 'mog'), 'normal');
  });
  test('and only the orc that has not spotted them attacks at disadvantage', () => {
    const st = hide(twoOrcs());
    assert.equal(rollFrom(adjacent(st, 'orc', 'r'), 'orc', 'r'), 'disadvantage');
    assert.equal(rollFrom(adjacent(st, 'mog', 'r'), 'mog', 'r'), 'normal');
  });
  test('each knows - or does not know - where they are', () => {
    const st = hide(twoOrcs());
    assert.equal(get('knowsLocationOf')(st, 'mog', 'r').knows, true);
    assert.equal(get('knowsLocationOf')(st, 'orc', 'r').knows, false);
  });
  test('once the second orc spots them too, they are no longer hidden at all', () => {
    let st = hide(twoOrcs());
    st = A.reducer(st, { type: 'TOKEN_MOVE', id: 'to', x: 100, y: 0 });   // Gor rounds the wall
    assert.ok(!hidden(st));
    assert.match(say(st), /no longer hidden: every enemy present has spotted them/);
  });
  test('a sleeping orc is neither fooled nor a spotter', () => {
    // Mog sees them, Gor is asleep: nobody awake is fooled, so the hide fails
    const st = hide(twoOrcs());
    const sleeping = { ...st, entities: { ...st.entities, orc: { ...st.entities.orc, conditions: ['Unconscious'] } } };
    const re = hide({ ...sleeping, entities: { ...sleeping.entities, r: { ...sleeping.entities.r, economy: A.baseEconomy() } } });
    assert.ok(!hidden(re), 'hidden from an unconscious orc only');
  });
  test('hiding again makes everyone spot them afresh', () => {
    let st = hide(twoOrcs());
    st = A.reducer(st, { type: 'TOKEN_MOVE', id: 'tm', x: 600, y: 0 });     // Mog walks behind the wall
    assert.deepEqual([...st.entities.r.hiddenSpottedBy], ['mog'], 'Mog forgot where they were by walking away');
    assert.equal(get('canSeeCreature')(st, 'mog', 'r').canSee, false, 'fixture: Mog can still see them');
    assert.equal(get('knowsLocationOf')(st, 'mog', 'r').knows, true, 'Mog lost track of a creature it had spotted');
    assert.equal(get('knowsLocationOf')(st, 'orc', 'r').knows, false);
    st = { ...st, entities: { ...st.entities, r: { ...st.entities.r, economy: A.baseEconomy() } } };
    st = hide(st);
    assert.deepEqual([...st.entities.r.hiddenSpottedBy], [], 'the new hide kept the old spotting');
    assert.ok(hidden(st));
  });
  test('an object is not an observer', () => {
    const st = world({ open: true });
    st.entities.torch = { id: 'torch', name: 'Torch', type: 'Object', conditions: [], lightRadius: 20 };
    st.tokens.tt = { id: 'tt', entityId: 'torch', mapId: 'm', x: 0, y: 50 };
    delete st.tokens.to;
    assert.ok(hidden(hide(st)), 'a torch spotted them');
  });
});

describe('What each player is sent', () => {
  // the orc hides from two PCs; Ada (p1) has spotted it, Bel (p2) has not
  const scene = () => {
    const st = world({ open: true, light: 'dim' });
    st.entities.ada = E('ada', { name: 'Ada' });
    st.entities.bel = E('bel', { name: 'Bel' });
    st.tokens.ta = { id: 'ta', entityId: 'ada', mapId: 'm', x: 0, y: 100, visible: true };
    st.tokens.tb = { id: 'tb', entityId: 'bel', mapId: 'm', x: 0, y: 200, visible: true };
    st.claims = { p1: { pc: 'ada', familiars: [] }, p2: { pc: 'bel', familiars: [] }, s1: { pc: null, familiars: [], spectator: true } };
    st.entities.orc = { ...st.entities.orc, conditions: ['Hidden'], hideCheck: 25, hiddenSpottedBy: ['ada'] };
    return st;
  };
  const sees = (st, peer) => Object.values(A.filterStateForPlayer(st, peer).tokens).some(t => t.entityId === 'orc');
  test('the player whose character spotted it receives it', () => {
    assert.equal(sees(scene(), 'p1'), true);
  });
  test('the player whose character did not, does not', () => {
    assert.equal(sees(scene(), 'p2'), false);
  });
  test('a spectator sees what the party has seen', () => {
    assert.equal(sees(scene(), 's1'), true);
    const none = scene();
    none.entities.orc = { ...none.entities.orc, hiddenSpottedBy: [] };
    assert.equal(sees(none, 's1'), false);
  });
});

describe('Light changes re-check every hidden creature', () => {
  // Rae hides in darkness in the open; the orc has no darkvision
  const dark = () => hide(world({ open: true, light: 'darkness' }));
  test('fixture: hidden in the dark', () => {
    assert.ok(hidden(dark()));
  });
  test('the GM brightens the map: spotted at once', () => {
    const st = dark();
    const out = A.reducer(st, { type: 'MAP_UPSERT', map: { ...st.maps.m, ambientLight: 'bright' } });
    assert.ok(!hidden(out), 'still hidden on a brightly lit map in plain view');
    assert.match(say(out), /Orc spots Rae: Orc can see them clearly/);
  });
  test('a torch is set down beside them: spotted', () => {
    const st = dark();
    const withTorch = A.reducer({ ...st, entities: { ...st.entities,
      torch: { id: 'torch', name: 'Torch', type: 'Object', conditions: [], lightRadius: 20 } } },
      { type: 'TOKEN_PLACE', token: { id: 'tt', entityId: 'torch', mapId: 'm', x: 50, y: 0 } });
    assert.ok(!hidden(withTorch));
  });
  test('the orc gains darkvision: spotted (dim to it: a passive 10, less 5 for dim light, still meets a Stealth of 3)', () => {
    let st = hide(world({ open: true, light: 'darkness' }), { stealth: 3 });
    st = A.reducer(st, { type: 'ENTITY_PATCH', id: 'orc', patch: { darkvision: 60 } });
    assert.ok(!hidden(st));
  });
  test('the wall comes down: spotted', () => {
    const st = hide(world());
    const out = A.reducer(st, { type: 'BLOCK_ZONE_DELETE', mapId: 'm', id: 'wall' });
    assert.ok(!hidden(out));
  });
  test('a patch that changes nothing about sight does not re-check', () => {
    // the GM marks Rae Hidden in plain view by ruling: a rename must not undo it
    const st = world({ open: true });
    st.entities.r = { ...st.entities.r, conditions: ['Hidden'], hideCheck: 5 };
    const out = A.reducer(st, { type: 'ENTITY_PATCH', id: 'orc', patch: { name: 'Orc Captain' } });
    assert.ok(hidden(out), 'an unrelated edit re-checked the ruling away');
  });
  test('the light dims: they stay hidden (nothing makes them easier to see)', () => {
    const st = hide(world());
    const out = A.reducer(st, { type: 'MAP_UPSERT', map: { ...st.maps.m, ambientLight: 'dim' } });
    assert.ok(hidden(out));
  });
});

// ============================================================================
// v26.13: SEARCH FINDS HIDDEN CREATURES (CONTRACT 11jh)
// ============================================================================
// The orc hides in dim light 30 ft from Rae (Stealth fixed by the test); Rae
// takes the Search action. rng 0.5 rolls an 11; 0.95 a 20.
describe('Search', () => {
  const orcHidden = (stealth, { wall = false, light = 'dim' } = {}) => {
    const st = world({ open: !wall, light });
    st.entities.orc = { ...st.entities.orc, conditions: ['Hidden'], hideCheck: stealth, hiddenSpottedBy: [] };
    return st;
  };
  const search = (st, skill = 'Perception', face = 0.5) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'r',
    actionId: 'search', isDM: true, details: { skill }, rng: () => face });
  const orcHiddenFromRae = (st) => get('isHiddenFrom')(st, 'orc', 'r');

  test('a Perception check that meets the Stealth spots it', () => {
    const st = search(orcHidden(5));
    assert.equal(orcHiddenFromRae(st), false, 'the search found nothing');
    assert.match(say(st), /Rae spots Orc: Perception \d+ meets their Stealth 5/);
    assert.match(say(st), /Found: Orc\./);
  });
  test('one that falls short does not', () => {
    const st = search(orcHidden(25));
    assert.equal(orcHiddenFromRae(st), true);
    assert.match(say(st), /Nothing found\./);
  });
  test('the check is rolled and reported', () => {
    assert.match(say(search(orcHidden(25), 'Perception', 0.95)), /Perception \d+\./);
  });
  test('looking cannot find what is behind a wall', () => {
    const st = search(orcHidden(1, { wall: true, light: 'bright' }));
    assert.equal(orcHiddenFromRae(st), true, 'found through a wall');
  });
  test('an Investigation search rolls but finds no creature', () => {
    const st = search(orcHidden(1), 'Investigation');
    assert.equal(orcHiddenFromRae(st), true);
    assert.match(say(st), /Investigation \d+\./);
  });
  test('found by the only creature it was hidden from: no longer hidden at all', () => {
    // Rae is the only creature on the other side, so her finding it ends the hiding
    const out = search(orcHidden(5));
    assert.ok(!out.entities.orc.conditions.includes('Hidden'));
  });
});
