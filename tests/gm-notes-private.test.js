'use strict';
// ============================================================================
// THE GM'S NOTES ARE THE GM'S (v26.79)
// ----------------------------------------------------------------------------
// The entity editor labels `notes` "DM Notes - never shown to players", but
// `sanitizeEntityForPlayer` kept them on a creature the player owned, so a
// note about a player's own character went to that player. The field was
// also COSMETIC, so that player could overwrite it. A saved stat block the GM
// marked known carried its notes too. `playerDescription` is the shared
// field. (CONTRACT 11lv)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load-app.js').loadApp();

const NOTE = 'GM-PRIVATE: the patron is the villain';
const world = () => {
  const st = A.migrateState(A.makeDefaultState());
  return {
    ...st, currentMapId: 'm', maps: { m: { id: 'm' } },
    entities: {
      hero: { id: 'hero', type: 'PC', name: 'Hero', conditions: [], hp: { current: 9, max: 9 }, notes: NOTE,
        dmNotes: 'GM-PRIVATE dm', secretNotes: 'GM-PRIVATE secret', playerDescription: 'A tall elf.' },
      ally: { id: 'ally', type: 'PC', name: 'Ally', conditions: [], hp: { current: 9, max: 9 }, notes: 'GM-PRIVATE ally' },
      owl: { id: 'owl', type: 'Familiar', name: 'Owl', conditions: [], hp: { current: 1, max: 1 }, bondedPcId: 'hero',
        speed: 5, speeds: { walk: 5 }, notes: 'Flying | Tiny | GM-PRIVATE owl' },
    },
    tokens: {
      th: { id: 'th', entityId: 'hero', mapId: 'm', x: 0, y: 0, visible: true },
      ta: { id: 'ta', entityId: 'ally', mapId: 'm', x: 50, y: 0, visible: true },
      tw: { id: 'tw', entityId: 'owl', mapId: 'm', x: 20, y: 0, visible: true },
    },
    claims: { p1: { pc: 'hero', familiars: [] }, p2: { pc: 'ally', familiars: [] }, spec: { pc: null, familiars: [], spectator: true } },
    tokenPresets: { wyrm: { id: 'wyrm', name: 'Wyrmling', entity: { name: 'Wyrmling', type: 'Monster', notes: 'GM-PRIVATE preset', hp: { current: 30, max: 30 } } } },
    summonablePresets: { wyrm: true },
  };
};
const has = (x, s) => JSON.stringify(x).includes(s);

describe('No player receives them', () => {
  test('the owner, another player, a spectator: nowhere in the payload', () => {
    for (const peer of ['p1', 'p2', 'spec']) {
      assert.equal(has(A.filterStateForPlayer(world(), peer), 'GM-PRIVATE'), false, `${peer} received a GM note`);
    }
  });
  test('the shared description still arrives', () => {
    assert.equal(A.filterStateForPlayer(world(), 'p1').entities.hero.playerDescription, 'A tall elf.');
    assert.equal(A.filterStateForPlayer(world(), 'p2').entities.hero.playerDescription, 'A tall elf.');
  });
  test('the GM keeps them', () => {
    assert.equal(world().entities.hero.notes, NOTE);
  });
  test('a known stat block arrives without its notes', () => {
    const p = A.filterStateForPlayer(world(), 'p1');
    assert.equal(p.tokenPresets.wyrm.entity.notes, '');
    assert.equal(p.tokenPresets.wyrm.entity.hp.max, 30);
  });
});

describe('No player can write them', () => {
  test('an edit intent on your own sheet is refused', () => {
    const s = world();
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'hero', userId: 'p1', action: 'edit',
      options: { patch: { notes: 'the GM is wrong' }, sheetMode: 'play' } }), { isDM: false });
    assert.equal(r.result.status, A.INTENT_STATE.REJECTED);
    assert.equal(r.apply.length, 0);
  });
  test('mixed with a legitimate change, only that change applies', () => {
    const s = world();
    const r = A.adjudicateIntent(s, A.makePlayerIntent({ actorId: 'hero', userId: 'p1', action: 'edit',
      options: { patch: { notes: 'x', playerDescription: 'A short elf.' }, sheetMode: 'play' } }), { isDM: false });
    const out = r.apply.reduce((a, x) => A.reducer(a, x), s);
    assert.equal(out.entities.hero.notes, NOTE);
    assert.equal(out.entities.hero.playerDescription, 'A short elf.');
  });
});

describe('What the note DOES still reaches the owner', () => {
  test('a "Flying" familiar keeps its flying speed, and the word does not travel', () => {
    const owl = A.filterStateForPlayer(world(), 'p1').entities.owl;
    assert.equal(owl.notes, '');
    assert.equal(A.deriveSpeeds(owl).fly, A.deriveSpeeds(world().entities.owl).fly);
    assert.ok(A.deriveSpeeds(owl).fly > 0);
  });
  test('Spider Climb in the notes keeps the movement trait', () => {
    const e = { id: 'x', type: 'PC', name: 'X', notes: 'Has spider climb.', speeds: { walk: 30 }, conditions: [] };
    const baked = A.sanitizeEntityForPlayer(e, { isOwned: true });
    assert.equal(baked.notes, '');
    assert.equal(A.movementTraits(baked).climbNoPenalty, true);
    assert.equal(A.movementTraits(baked).ignoreDifficult, true);
  });
  test('turn immunity in the notes is kept as a field', () => {
    const e = { id: 'x', type: 'PC', name: 'X', notes: 'Turn Immunity.', conditions: [] };
    assert.equal(A.turnResistanceOf(A.sanitizeEntityForPlayer(e, { isOwned: true })), 'immune');
  });
  test('nothing is added for a note with no rule in it, nor for a creature not owned', () => {
    assert.deepEqual({ ...A.bakeNoteRules({ notes: 'likes cheese', speeds: { walk: 30 } }) }, {});
    const owl = world().entities.owl;
    assert.equal(A.sanitizeEntityForPlayer(owl, { isOwned: false }).speeds.fly, undefined);
  });
});
