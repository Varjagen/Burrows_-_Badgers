'use strict';
// ============================================================================
// WORKFLOW PAYLOAD CONTRACTS (v9.45)
// ----------------------------------------------------------------------------
// Nothing checked that what a workflow SENDS matches what `adjudicateIntent`
// READS. They did not match:
//
//   * movement submitted `{ kind: 'move' }` - no token, no destination - so
//     every confirmed move was rejected with "that token does not exist"
//   * an area cast submitted a placement and no spell
//   * `spell.id` is undefined for library spells, so a targeted cast sent
//     `spellId: undefined`
//
// The end-to-end block is the one that matters: each workflow's payload is fed
// to the real adjudicator and must be ACCEPTED.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  WORKFLOW_PAYLOAD_SHAPES, validateWorkflowPayload, validateWorkflowIdentity,
  checkWorkflowPayload, intentActionForPayload,
  adjudicateIntent, makePlayerIntent, INTENT_STATE, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n) => { const s = A.STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return s; };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  // a spellcasting focus, because Fireball has a material component
  items: [{ id: "foc", name: "Component Pouch", equipped: true, isFocus: true }],
  weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [{ id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
    damage: { count: 1, sides: 8, type: 'Slashing' } }],
  // spells must be PREPARED to be cast; the library entries are not by default
  spellbook: [{ ...S('Magic Missile'), prepared: true }, { ...S('Fireball'), prepared: true }],
  spellSlotsUsed: {},
  handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(), orc: E({ id: 'orc', name: 'Orc', type: 'Monster', ac: 13,
    weapons: [], spellbook: [], skillProfs: { Acrobatics: true } }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {},
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
// the payloads each workflow actually builds, as of v9.45
const PAYLOADS = {
  move: { kind: 'move', tokenId: 't1', toX: ft(15), toY: 0, moveKind: 'walk',
    txVersion: A.TRANSACTION_VERSIONS.move, preview: { distanceFt: 15, costFt: 15, clamped: false } },
  cast: { kind: 'cast', spellId: 'Magic Missile', castLevel: 1, mode: 'normal',
    slotId: 'slot:1', targets: ['t2'], txVersion: A.TRANSACTION_VERSIONS.spell },
  area: { kind: 'area', spellId: 'Fireball', castLevel: 3, mode: 'normal', slotId: 'slot:3',
    placement: A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'pc', shape: 'sphere',
      sizeFt: 20, rangeFt: 150, sourceName: 'Fireball' }), { x: ft(20), y: 0 }),
    clientAffected: [], txVersion: A.TRANSACTION_VERSIONS.spell },
  attack: { kind: 'attack', weaponId: 'w1', targetId: 'orc' },
  contest: { kind: 'contest', contestKind: 'grapple', targetId: 'orc', mode: 'prone', defenderSkill: null,
    txVersion: A.TRANSACTION_VERSIONS.contest },
  standard: { kind: 'standard', actionId: 'dodge', details: {} },
};
const submit = (payload, s = world()) => adjudicateIntent(s, makePlayerIntent({
  actorId: 'pc', userId: 'p1', action: intentActionForPayload(payload), options: payload }), { isDM: true });

// ============================================================================
describe('Every workflow has a documented shape', () => {
  test('all six are declared', () => {
    for (const k of ['move', 'cast', 'area', 'attack', 'contest', 'standard']) {
      assert.ok(WORKFLOW_PAYLOAD_SHAPES[k], `no shape for ${k}`);
    }
  });
  test('each names the intent action it becomes', () => {
    for (const [k, shape] of Object.entries(WORKFLOW_PAYLOAD_SHAPES)) {
      assert.ok(A.INTENT_ACTIONS.includes(shape.action),
        `${k} maps to "${shape.action}", which is not a registered action`);
    }
  });
  test('each describes itself, so a refusal can be read', () => {
    for (const [k, shape] of Object.entries(WORKFLOW_PAYLOAD_SHAPES)) {
      assert.ok(shape.describe && shape.describe.length > 8, k);
    }
  });
});

// ============================================================================
describe('THE REGRESSION: movement carried nothing', () => {
  test('the old payload is refused by the validator', () => {
    const r = validateWorkflowPayload({ kind: 'move' });
    assert.equal(r.ok, false);
    assert.deepEqual([...r.missing], ['tokenId', 'toX', 'toY']);
  });
  test('and the host refused it too', () => {
    const r = submit({ kind: 'move' });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
  });
  test('the workflow now submits a token and a destination', () => {
    // the confirm handler builds them; this asserts the source really does
    const block = SRC.slice(SRC.indexOf("kind: 'move', tokenId,"));
    assert.match(block.slice(0, 200), /toX: dest\?\.x/);
    assert.match(block.slice(0, 200), /toY: dest\?\.y/);
  });
  test('it carries the movement kind and transaction version', () => {
    const block = SRC.slice(SRC.indexOf("kind: 'move', tokenId,"), SRC.indexOf("kind: 'move', tokenId,") + 400);
    assert.match(block, /moveKind:/);
    assert.match(block, /txVersion: TRANSACTION_VERSIONS\.move/);
  });
  test('and a client preview summary', () => {
    const block = SRC.slice(SRC.indexOf("kind: 'move', tokenId,"), SRC.indexOf("kind: 'move', tokenId,") + 500);
    assert.match(block, /preview:/);
  });
});

// ============================================================================
describe('THE REGRESSION: an area cast carried no spell', () => {
  test('a placement alone is refused', () => {
    const r = validateWorkflowPayload({ kind: 'area', placement: {} });
    assert.equal(r.ok, false);
    assert.ok(r.missing.includes('spellId'));
    assert.ok(r.missing.includes('castLevel'));
  });
  test('the workflow now submits the spell and its casting choices', () => {
    // v9.50: the four casting fields moved into a `plan` object spread into
    // the payload, so the assertion checks the plan rather than the literal
    // anchor on the AREA case: `const plan = {` also appears in the cast
    // transaction, and searching from the start of the file finds that one
    const areaCase = SRC.indexOf("case 'area': {");
    const i = SRC.indexOf('const plan = {', areaCase);
    assert.ok(i > areaCase && i < areaCase + 900, 'the area flow builds no cast plan');
    const planBlock = SRC.slice(i, i + 400);
    for (const f of ['spellId', 'castLevel', 'mode', 'slotId']) {
      assert.match(planBlock, new RegExp(`${f}:`), `the cast plan omits ${f}`);
    }
    const j = SRC.indexOf("kind: 'area', ...plan,");
    assert.ok(j > 0, 'the plan is not spread into the payload');
    const payload = SRC.slice(j, j + 300);
    assert.match(payload, /placement:/);
    assert.match(payload, /clientAffected:/);
  });
});

// ============================================================================
describe('THE REGRESSION: library spells have no id', () => {
  test('a library spell\u2019s `id` really is undefined', () => {
    assert.equal(S('Magic Missile').id, undefined,
      'if this changes, the fallback below is no longer needed');
  });
  test('the cast payload falls back to the name', () => {
    assert.match(SRC, /spellId: spell\.id \|\| spell\.name/);
  });
  test('and the host finds a spell by either', () => {
    assert.ok(A.spellById(world(), 'pc', 'Magic Missile'), 'by name');
  });
  test('a payload with an undefined spellId is refused before sending', () => {
    const r = validateWorkflowPayload({ kind: 'cast', spellId: undefined, castLevel: 1, mode: 'normal' });
    assert.equal(r.ok, false);
    assert.ok(r.missing.includes('spellId'));
  });
});

// ============================================================================
describe('Identity: token ids and entity ids do not mix', () => {
  test('movement addresses a TOKEN', () => {
    assert.equal(WORKFLOW_PAYLOAD_SHAPES.move.identity.tokenId, 'token');
  });
  test('an attack addresses a CREATURE', () => {
    assert.equal(WORKFLOW_PAYLOAD_SHAPES.attack.identity.targetId, 'entity');
  });
  test('an entity id where a token id belongs is caught, by name', () => {
    const r = validateWorkflowIdentity(world(), { kind: 'move', tokenId: 'pc', toX: 0, toY: 0 });
    assert.equal(r.ok, false);
    assert.match(r.reason, /ENTITY id where a TOKEN id belongs/);
  });
  test('a token id where an entity id belongs is caught too', () => {
    const r = validateWorkflowIdentity(world(), { kind: 'attack', weaponId: 'w1', targetId: 't2' });
    assert.equal(r.ok, false);
    assert.match(r.reason, /TOKEN id where an ENTITY id belongs/);
  });
  test('cast targets are TOKEN ids', () => {
    assert.equal(validateWorkflowIdentity(world(), PAYLOADS.cast).ok, true);
    const wrong = validateWorkflowIdentity(world(), { ...PAYLOADS.cast, targets: ['orc'] });
    assert.equal(wrong.ok, false, 'an entity id passed as a cast target');
  });
  test('a contest addresses creatures', () => {
    assert.equal(validateWorkflowIdentity(world(), PAYLOADS.contest).ok, true);
    assert.equal(validateWorkflowIdentity(world(), { ...PAYLOADS.contest, targetId: 't2' }).ok, false);
  });
  test('the attack flow really passes an ENTITY id', () => {
    // AttackFlow's target list is built from entityId, and the adjudicator
    // looks the target up in `state.entities` - these must agree
    const targets = A.attackTargetsFor(world(), { attackerId: 'pc', weaponId: 'w1', isDM: true });
    assert.ok(targets.length > 0);
    for (const t of targets) {
      assert.ok(world().entities[t.entityId], 'the flow offers a non-entity as a target');
    }
  });
});

// ============================================================================
describe('Validation refuses before sending', () => {
  test('a complete payload passes both checks', () => {
    for (const [k, p] of Object.entries(PAYLOADS)) {
      const r = checkWorkflowPayload(world(), p);
      assert.equal(r.ok, true, `${k}: ${r.reason}`);
    }
  });
  test('a missing field is named', () => {
    const r = checkWorkflowPayload(world(), { kind: 'cast', castLevel: 1, mode: 'normal' });
    assert.equal(r.ok, false);
    assert.match(r.reason, /spellId/);
  });
  test('an unknown payload kind is refused', () => {
    assert.equal(validateWorkflowPayload({ kind: 'nonsense' }).ok, false);
  });
  test('an empty string counts as missing', () => {
    assert.equal(validateWorkflowPayload({ kind: 'standard', actionId: '   ' }).ok, false);
  });
  test('the submit path checks before sending', () => {
    assert.match(SRC, /const check = checkWorkflowPayload\(state, payload\)/,
      'an invalid payload still reaches the wire');
  });
  test('and reports the refusal into the workflow', () => {
    const i = SRC.indexOf('const check = checkWorkflowPayload(state, payload)');
    const block = SRC.slice(i, i + 400);
    // the GUARD, not just the call: replacing `if (!check.ok)` with `if (false)`
    // leaves the call in place and would otherwise pass
    assert.match(block, /if \(!check\.ok\)/,
      'the check runs but nothing acts on its result');
    assert.match(block, /UI_WORKFLOW_RESULT/, 'the player is not told why');
    assert.match(block, /return;/, 'it still sends despite the failure');
  });
});

// ============================================================================
describe('END TO END: every workflow payload is accepted', () => {
  test('movement', () => {
    const r = submit(PAYLOADS.move);
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
    assert.ok(r.apply.length, 'accepted but applies nothing');
  });
  test('a targeted cast', () => {
    const r = submit(PAYLOADS.cast);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'SPELL_CAST');
  });
  test('an area cast', () => {
    const r = submit(PAYLOADS.area);
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'SPELL_CAST');
  });
  test('an attack', () => {
    const r = submit(PAYLOADS.attack);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'WEAPON_ATTACK');
  });
  test('a contest', () => {
    const r = submit(PAYLOADS.contest);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'CONTEST_RESOLVE');
  });
  test('a standard action', () => {
    const r = submit(PAYLOADS.standard);
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
    assert.equal(r.apply[0].type, 'STANDARD_ACTION');
  });
  test('and each really changes state when applied', () => {
    for (const [k, p] of Object.entries(PAYLOADS)) {
      const s = world();
      const r = submit(p, s);
      if (r.result.status === INTENT_STATE.REJECTED) continue;
      const out = r.apply.reduce((acc, act) => A.reducer(acc, act), s);
      // v9.91: a move that leaves a hostile's reach parks a pending opportunity
      // attack instead of writing the token straight away. That IS the state
      // change for that step, so it counts here - the point of this test is
      // that an accepted payload is never a no-op.
      const slice = (x) => JSON.stringify(x.entities) + JSON.stringify(x.tokens)
        + JSON.stringify(x.pendingOpportunity || null);
      assert.notEqual(slice(out), slice(s), `${k} was accepted but changed nothing`);
    }
  });
});

// ============================================================================
describe('The payload-to-action mapping is single-sourced', () => {
  test('each payload maps to its declared action', () => {
    for (const [k, p] of Object.entries(PAYLOADS)) {
      assert.equal(intentActionForPayload(p), WORKFLOW_PAYLOAD_SHAPES[k].action, k);
    }
  });
  test('an unknown payload falls back to edit rather than throwing', () => {
    assert.equal(intentActionForPayload({ kind: 'nonsense' }), 'edit');
  });
  test('the submit path uses the shared mapping, not its own ladder', () => {
    assert.match(SRC, /action: intentActionForPayload\(payload\)/,
      'the submit path still has a hand-written kind ladder that can drift');
  });
});
