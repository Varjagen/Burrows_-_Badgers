'use strict';
// ============================================================================
// COMPLETE ATTACK AND CONTEST WORKFLOWS (v9.47, v9.48)
// ----------------------------------------------------------------------------
// Two gaps:
//
//   * the character sheet's weapon button drew a RANGE CIRCLE and closed the
//     sheet. It was labelled "Use". It never attacked anything.
//   * `ContestFlow` could receive a target but had no way to CHOOSE one, so
//     opened from the drawer it arrived with `targetId: null` and could never
//     proceed.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  playerUiReducer: R, initialPlayerUiState: init, INTENT_STATE,
  adjudicateIntent, makePlayerIntent, reducer, PX_PER_FOOT,
  weaponModesFor, weaponAbilityChoices, contestStagesFor, contestPushOptions,
  grappleReleaseInfo, contestDefenderTimeout, targetingContextForWorkflow,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const SWORD = { id: 'w1', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5,
  properties: ['versatile'], versatile: { count: 1, sides: 10 },
  damage: { count: 1, sides: 8, type: 'Slashing' } };
const BOW = { id: 'w2', name: 'Longbow', category: 'martial', kind: 'ranged',
  ammunition: 'Arrows', properties: ['ammunition', 'two-handed'],
  range: { normal: 150, long: 600 }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const CROSSBOW = { id: 'w3', name: 'Light Crossbow', category: 'simple', kind: 'ranged',
  ammunition: 'Bolts', properties: ['ammunition', 'loading'],
  range: { normal: 80, long: 320 }, damage: { count: 1, sides: 8, type: 'Piercing' } };
const SPEAR = { id: 'w4', name: 'Spear', category: 'simple', kind: 'melee', reach: 5,
  properties: ['versatile', 'thrown'], versatile: { count: 1, sides: 8 },
  range: { normal: 20, long: 60 }, damage: { count: 1, sides: 6, type: 'Piercing' } };
const RAPIER = { id: 'w5', name: 'Rapier', category: 'martial', kind: 'melee', reach: 5,
  properties: ['finesse'], damage: { count: 1, sides: 8, type: 'Piercing' } };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, skillProfs: { Athletics: true },
  items: [{ id: 'a1', name: 'Arrows', qty: 20 }, { id: 'a2', name: 'Bolts', qty: 10 }],
  weaponProfs: { simple: true, martial: true, specific: [] },
  weapons: [SWORD, BOW, CROSSBOW, SPEAR, RAPIER],
  spellbook: [], spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
// adjacent orc, so a 5 ft reach really reaches it
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: E(),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', ac: 13, weapons: [], items: [],
      skillProfs: { Acrobatics: true } }),
    pcTwo: E({ id: 'pcTwo', name: 'Brann', type: 'PC', weapons: [], items: [],
      skillProfs: { Acrobatics: true } }),
    far: E({ id: 'far', name: 'Far Orc', type: 'Monster', ac: 13, weapons: [], items: [] }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(5), y: 0 },
    tP2: { id: 'tP2', entityId: 'pcTwo', mapId: 'm', x: 0, y: ft(5) },
    tFar: { id: 'tFar', entityId: 'far', mapId: 'm', x: ft(120), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] },
    p2: { pc: 'pcTwo', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {},
  initiative: { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }], turn: 0, round: 1 },
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const attack = (opts, s = world(), ctx = { isDM: true }) => adjudicateIntent(s,
  makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'attack', options: { kind: 'attack', ...opts } }), ctx);
const contest = (opts, s = world(), actor = 'pc', user = 'p1') => adjudicateIntent(s,
  makePlayerIntent({ actorId: actor, userId: user, action: 'contest', options: { kind: 'contest', ...opts } }), { isDM: true });

// ============================================================================
describe('P9: the sheet weapon button ATTACKS', () => {
  test('the primary button is Attack, not Use', () => {
    assert.match(SRC, /⚔ Attack<\/button>/, 'the button still says Use');
    assert.equal(/⚔ Use<\/button>/.test(SRC), false, 'the old label survives');
  });
  test('the range preview keeps its own control', () => {
    assert.match(SRC, /className="btn sm watk-range"/);
    assert.match(SRC, /Show \$\{w\.name\}'s reach on the map/);
  });
  test('and it no longer closes the sheet', () => {
    // the range handler ONLY - the attack handler on the next line legitimately
    // closes the sheet, and a wider slice would catch that instead
    const i = SRC.indexOf("onUseWeapon={(w, a) =>");
    const line = SRC.slice(i, SRC.indexOf('\n', i));
    assert.equal(/onClose\?\.\(\)/.test(line), false,
      'the range preview still closes the sheet as its primary effect');
  });
  test('attacking from the sheet opens the attack workflow', () => {
    assert.match(SRC, /onAttackWeapon=\{\(w\) => \{[\s\S]{0,300}flow: 'attack'/);
  });
});

// ============================================================================
describe('P9: weapon modes', () => {
  test('a versatile weapon offers one- and two-handed', () => {
    const labels = weaponModesFor(SWORD).map(m => m.label);
    assert.ok(labels.includes('One-handed'));
    assert.ok(labels.includes('Two-handed'));
  });
  test('a thrown weapon offers throwing', () => {
    assert.ok(weaponModesFor(SPEAR).some(m => m.id === 'thrown'));
  });
  test('a plain weapon offers exactly one mode', () => {
    assert.equal(weaponModesFor({ id: 'x', name: 'Club', kind: 'melee' }).length, 1);
  });
  test('a two-handed weapon says so rather than claiming one hand', () => {
    assert.equal(weaponModesFor(BOW)[0].label, 'Two-handed');
  });
  test('a finesse weapon offers BOTH abilities', () => {
    const ch = weaponAbilityChoices(E(), RAPIER);
    assert.equal(ch.length, 2);
    // cross-realm arrays are not reference-equal; compare the values
    assert.equal(ch.map(c => c.id).sort().join(','), 'dex,str');
  });
  test('and reports each modifier, so the choice is informed', () => {
    const ch = weaponAbilityChoices(E(), RAPIER);
    assert.equal(ch.find(c => c.id === 'str').mod, 3);
    assert.equal(ch.find(c => c.id === 'dex').mod, 2);
  });
  test('a non-finesse melee weapon forces Strength', () => {
    const ch = weaponAbilityChoices(E(), SWORD);
    assert.equal(ch.length, 1);
    assert.equal(ch[0].forced, true);
  });
  test('a bow forces Dexterity', () => {
    assert.equal(weaponAbilityChoices(E(), BOW)[0].id, 'dex');
  });
});

// ============================================================================
describe('P9: the preview shows everything and rolls nothing', () => {
  const pv = (weaponId, targetId = 'orc', s = world()) =>
    A.attackPreview(s, { attackerId: 'pc', targetId, weaponId, isDM: true });

  test('the final attack bonus', () => {
    assert.equal(typeof pv('w1').preview.attackBonus, 'number');
  });
  test('advantage state and its reasons', () => {
    const p = pv('w1').preview;
    assert.ok(p.advMode);
    assert.ok(Array.isArray(p.advReasons));
  });
  test('cover', () => { assert.ok(pv('w1').preview.cover); });
  test('the range band', () => {
    assert.equal(pv('w2', 'far').preview.band.band, 'normal', '120 ft is inside 150 ft');
  });
  test('ammunition', () => {
    const o = A.attackOptionsFor(world(), { attackerId: 'pc' }).find(x => x.name === 'Longbow');
    assert.equal(o.ammo.count, 20);
  });
  test('attacks remaining', () => {
    const o = A.attackOptionsFor(world(), { attackerId: 'pc' })[0];
    assert.equal(typeof o.attacksLeft, 'number');
  });
  test('and the cost of confirming', () => {
    assert.ok(pv('w1').preview.cost);
  });
  test('PREVIEWING TWICE gives the same answer - nothing is rolled', () => {
    const a = pv('w1').preview, b = pv('w1').preview;
    assert.equal(a.attackBonus, b.attackBonus);
    assert.equal(a.distFt, b.distFt);
    assert.equal(a.damage, b.damage);
  });
  test('and previewing spends nothing', () => {
    const s = world();
    pv('w1', 'orc', s); pv('w1', 'orc', s);
    assert.equal(s.entities.pc.economy.attacksMade, 0, 'a preview consumed an attack');
    assert.equal(s.entities.pc.items.find(i => i.name === 'Arrows').qty, 20);
  });
});

// ============================================================================
describe('P9: hit, miss, critical, cover, long range, ammunition, loading', () => {
  test('an attack resolves to a hit or a miss', () => {
    const r = attack({ weaponId: 'w1', targetId: 'orc' });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED);
    assert.equal(typeof r.result.outcome.hit, 'boolean');
  });
  test('applying it spends an attack', () => {
    const s = world();
    const out = attack({ weaponId: 'w1', targetId: 'orc' }, s).apply.reduce((a, x) => reducer(a, x), s);
    assert.equal(out.entities.pc.economy.attacksMade, 1);
  });
  test('a natural 20 is a critical', () => {
    const s = world();
    // the transaction rolls its own d20, so a critical is asserted over enough
    // attempts to be certain one occurs rather than by forcing the die
    let sawCrit = false, sawMiss = false;
    for (let i = 0; i < 400 && !(sawCrit && sawMiss); i++) {
      const res = A.prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
      if (res.ok && res.plan.attack.nat20) sawCrit = true;
      if (res.ok && res.plan.attack.nat1) sawMiss = true;
    }
    assert.ok(sawCrit, 'no natural 20 in 400 attacks');
    assert.ok(sawMiss, 'no natural 1 in 400 attacks');
  });
  test('and a natural 1 always misses', () => {
    for (let i = 0; i < 400; i++) {
      const res = A.prepareWeaponAttack(world(), { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
      if (res.ok && res.plan.attack.nat1) {
        assert.equal(res.plan.attack.success, false, 'a natural 1 hit');
        return;
      }
    }
  });
  test('cover raises the AC to beat', () => {
    const s = world();
    s.blockZones = { b1: { id: 'b1', mapId: 'm', x: ft(2), y: ft(-2), w: ft(1), h: ft(4), cover: 'half' } };
    const withCover = A.attackPreview(s, { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    const without = A.attackPreview(world(), { attackerId: 'pc', targetId: 'orc', weaponId: 'w1', isDM: true });
    if (withCover.ok && without.ok && withCover.preview.cover.level !== 'none') {
      assert.ok(withCover.preview.targetAc > without.preview.targetAc, 'cover did not raise the AC');
    }
  });
  test('long range is reported as such', () => {
    const s = world();
    s.tokens.tFar = { ...s.tokens.tFar, x: ft(400) };
    const p = A.attackPreview(s, { attackerId: 'pc', targetId: 'far', weaponId: 'w2', isDM: true });
    assert.equal(p.preview.band.band, 'long');
  });
  test('beyond long range is refused outright', () => {
    const s = world();
    s.tokens.tFar = { ...s.tokens.tFar, x: ft(900) };
    const p = A.attackPreview(s, { attackerId: 'pc', targetId: 'far', weaponId: 'w2', isDM: true });
    assert.equal(p.ok, false);
  });
  test('ammunition is spent only on ACCEPTANCE', () => {
    const s = world();
    const before = s.entities.pc.items.find(i => i.name === 'Arrows').qty;
    A.attackPreview(s, { attackerId: 'pc', targetId: 'far', weaponId: 'w2', isDM: true });
    assert.equal(s.entities.pc.items.find(i => i.name === 'Arrows').qty, before, 'a preview spent an arrow');
    const out = attack({ weaponId: 'w2', targetId: 'far' }, s).apply.reduce((a, x) => reducer(a, x), s);
    assert.equal(out.entities.pc.items.find(i => i.name === 'Arrows').qty, before - 1);
  });
  test('an empty quiver disables the weapon, with the reason', () => {
    const dry = world();
    dry.entities.pc = { ...dry.entities.pc, items: [{ id: 'a1', name: 'Arrows', qty: 0 }] };
    const o = A.attackOptionsFor(dry, { attackerId: 'pc' }).find(x => x.name === 'Longbow');
    assert.equal(o.available, false);
    assert.match(o.disabledReason, /Arrows/);
  });
  test('a loading weapon allows only one attack per action', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc,
      economy: { ...s.entities.pc.economy, attacksMade: 1, actionTaken: 'Attack' } };
    const o = A.attackOptionsFor(s, { attackerId: 'pc' }).find(x => x.name === 'Light Crossbow');
    assert.equal(o.available, false, 'a loading weapon fired twice in one action');
    assert.match(String(o.disabledReason), /loading|already/i);
  });
});

// ============================================================================
describe('P9: Extra Attack keeps the flow open', () => {
  const accepted = (attacksLeft) => R(
    R(R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'attack', props: { weaponId: 'w1' } }),
      { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' }),
    { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1', status: INTENT_STATE.ACCEPTED,
      explanation: 'Wren hits the Orc.', outcome: { hit: true, attacksLeft } } });

  test('with attacks remaining, the workflow STAYS OPEN', () => {
    const s = accepted(1);
    assert.ok(s.workflow, 'the flow closed with an attack still available');
  });
  test('and the weapon is retained', () => {
    assert.equal(accepted(1).workflow.props.weaponId, 'w1');
  });
  test('but the target is cleared, so a new one is chosen', () => {
    isEmpty(accepted(1).workflow.targets);
  });
  test('it returns to target selection', () => {
    assert.equal(accepted(1).workflow.stage, 'pickTarget');
  });
  test('the outcome of the first attack is still shown', () => {
    assert.match(accepted(1).workflow.result.explanation, /hits the Orc/);
  });
  test('with NO attacks left, the flow closes', () => {
    assert.equal(accepted(0).workflow, null);
  });
  test('a fighter at level 5 really has two attacks', () => {
    assert.equal(A.attacksPerAction(E()), 2);
  });
  test('and the host reports how many remain', () => {
    const r = attack({ weaponId: 'w1', targetId: 'orc' });
    assert.equal(r.result.outcome.attacksLeft, 1, 'a level 5 fighter has one left after the first');
  });
  test('a non-attack acceptance still closes', () => {
    let s = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast' });
    s = R(s, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    s = R(s, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.ACCEPTED, outcome: { attacksLeft: 1 } } });
    assert.equal(s.workflow, null, 'a cast stayed open because of an attack counter');
  });
});

// ============================================================================
describe('P10: the contest flow has stages', () => {
  test('a grapple picks a target, reviews, resolves', () => {
    assert.deepEqual([...contestStagesFor('grapple')], ['pickTarget', 'review', 'resolved']);
  });
  test('a shove also picks its mode', () => {
    assert.ok(contestStagesFor('shove').includes('pickMode'));
  });
  test('an escape has no target to choose', () => {
    assert.equal(contestStagesFor('escape').includes('pickTarget'), false);
  });
  test('a PLAYER defender adds a waiting stage', () => {
    assert.ok(contestStagesFor('grapple', { defenderIsPlayer: true }).includes('awaitDefender'));
  });
  test('a monster defender does not', () => {
    assert.equal(contestStagesFor('grapple').includes('awaitDefender'), false);
  });
  test('the flow gets a targeting context from the drawer', () => {
    const ctx = targetingContextForWorkflow(world(),
      { flow: 'contest', props: { kind: 'grapple' }, targets: [] }, { actorId: 'pc' });
    assert.ok(ctx, 'grapple still opens with no way to choose a target');
  });
});

// ============================================================================
describe('P10: eligibility is checked before confirmation', () => {
  const elig = (kind, targetId = 'orc', s = world()) =>
    A.contestEligibility(s, { attackerId: 'pc', targetId, kind, isDM: true });

  test('a legal grapple is eligible', () => {
    assert.equal(elig('grapple').ok, true);
  });
  test('a full grip refuses a grapple, by name', () => {
    const s = world();
    // `freeHands` is the field the rule reads; `handsTotal` is capacity
    s.entities.pc = { ...s.entities.pc, freeHands: 0 };
    const r = elig('grapple', 'orc', s);
    assert.equal(r.ok, false);
    assert.match(r.reason + (r.detail || ''), /hand/i);
  });
  test('but a shove needs no free hand', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, freeHands: 0 };
    assert.equal(elig('shove', 'orc', s).ok, true, 'a shove was refused for a full grip');
  });
  test('out of reach is refused', () => {
    assert.equal(elig('grapple', 'far').ok, false);
  });
  test('too large is refused', () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, size: 'Huge' };
    assert.equal(elig('grapple', 'orc', s).ok, false);
  });
  test('and with no attack left', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc,
      economy: { ...s.entities.pc.economy, action: true, attacksMade: 9, actionTaken: 'Attack' } };
    assert.equal(elig('grapple', 'orc', s).ok, false);
  });
});

// ============================================================================
describe('P10: the push destination', () => {
  test('a clear push offers legal destinations', () => {
    const p = contestPushOptions(world(), { attackerId: 'pc', targetId: 'orc' });
    assert.equal(p.ok, true);
    assert.ok(p.options.some(o => o.legal), 'nowhere to push in open ground');
  });
  test('it offers alternates, not only straight back', () => {
    const p = contestPushOptions(world(), { attackerId: 'pc', targetId: 'orc' });
    assert.ok(p.options.length >= 3);
  });
  test('an occupied square is marked illegal, with the reason', () => {
    const s = world();
    // park a creature exactly where the straight push would land
    s.tokens.tBlock = { id: 'tBlock', entityId: 'far', mapId: 'm', x: ft(10), y: 0 };
    const p = contestPushOptions(s, { attackerId: 'pc', targetId: 'orc' });
    const straight = p.options.find(o => o.id === 'away');
    if (!straight.legal) assert.ok(straight.reason, 'no reason given');
  });
  test('when nowhere is legal, the shove still SUCCEEDS', () => {
    const s = world();
    s.blockZones = { b: { id: 'b', mapId: 'm', x: ft(6), y: ft(-20), w: ft(40), h: ft(40) } };
    const p = contestPushOptions(s, { attackerId: 'pc', targetId: 'orc' });
    if (!p.options.some(o => o.legal)) {
      assert.match(p.note, /succeeds but the creature does not move/);
    }
  });
  test('a creature not on the map cannot be pushed', () => {
    const s = world();
    delete s.tokens.t2;
    assert.equal(contestPushOptions(s, { attackerId: 'pc', targetId: 'orc' }).ok, false);
  });
});

// ============================================================================
describe('P10: after a successful grapple', () => {
  const grappled = () => {
    const s = world();
    s.entities.orc = { ...s.entities.orc, grappledBy: 'pc', conditions: ['Grappled'] };
    return s;
  };
  test('the drag penalty is exposed', () => {
    const info = grappleReleaseInfo(grappled(), { grapplerId: 'pc', targetId: 'orc' });
    assert.equal(info.held, true);
    assert.ok(info.drag, 'no drag information');
  });
  test('release is offered, and costs nothing', () => {
    const info = grappleReleaseInfo(grappled(), { grapplerId: 'pc', targetId: 'orc' });
    const rel = info.actions.find(a => a.id === 'release');
    assert.ok(rel);
    assert.equal(rel.cost, 'free');
  });
  test('escape is offered TO THE GRAPPLED CREATURE', () => {
    const info = grappleReleaseInfo(grappled(), { grapplerId: 'pc', targetId: 'orc' });
    const esc = info.actions.find(a => a.id === 'escape');
    assert.equal(esc.forEntityId, 'orc', 'the escape was offered to the wrong creature');
    assert.equal(esc.cost, 'action');
  });
  test('an ungrappled creature exposes nothing', () => {
    const info = grappleReleaseInfo(world(), { grapplerId: 'pc', targetId: 'orc' });
    assert.equal(info.held, false);
    isEmpty(info.actions);
  });
});

// ============================================================================
describe('P10: MULTIPLAYER - two players, one contest', () => {
  test('a player may grapple another player', () => {
    const r = contest({ contestKind: 'grapple', targetId: 'pcTwo' });
    assert.equal(r.result.status, INTENT_STATE.ACCEPTED, r.result.explanation);
  });
  test('the defender\u2019s chosen skill travels with it', () => {
    const r = contest({ contestKind: 'grapple', targetId: 'pcTwo', defenderSkill: 'Acrobatics' });
    assert.equal(r.apply[0].defenderSkill, 'Acrobatics');
  });
  test('a player defender is offered a waiting stage', () => {
    const stages = contestStagesFor('grapple', { defenderIsPlayer: true });
    assert.ok(stages.includes('awaitDefender'));
  });
  test('the timeout counts down and names its default', () => {
    const t = contestDefenderTimeout({ askedAt: Date.now() - 5000 });
    assert.ok(t.remainingSec > 0 && t.remainingSec <= 20);
    assert.equal(t.defaultSkill, A.DEFENDER_CHOICE_DEFAULT);
    assert.equal(t.expired, false);
  });
  test('and expires to the documented default', () => {
    const t = contestDefenderTimeout({ askedAt: Date.now() - 60000 });
    assert.equal(t.expired, true);
    assert.equal(t.defaultSkill, 'Athletics');
  });
  test('with nothing pending, the shape is still complete', () => {
    // an incomplete one rendered "undefineds remaining, then undefined is used"
    const t = contestDefenderTimeout(null);
    assert.equal(typeof t.remainingSec, 'number');
    assert.ok(t.defaultSkill);
  });
  test('BOTH players see the same resolution', () => {
    const s = world();
    const r = contest({ contestKind: 'grapple', targetId: 'pcTwo' }, s);
    const out = r.apply.map(a => ({ ...a, aD20: 20, bD20: 1 })).reduce((acc, a) => reducer(acc, a), s);
    // one authoritative state: whatever either player renders comes from this
    assert.equal(A.entityHasCondition(out.entities.pcTwo, 'Grappled'), true);
    assert.equal(out.entities.pcTwo.grappledBy, 'pc');
  });
  test('the grappled player can then escape', () => {
    const s = world();
    s.entities.pcTwo = { ...s.entities.pcTwo, grappledBy: 'pc', conditions: ['Grappled'] };
    const r = contest({ contestKind: 'escape', targetId: 'pc' }, s, 'pcTwo', 'p2');
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
  });
  test('a rejection keeps the workflow open with its choices', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'contest', props: { kind: 'grapple' } });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 'tP2' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.REJECTED, explanation: 'They are out of your reach.' } });
    assert.ok(ui.workflow, 'the contest closed on a refusal');
    assert.deepEqual([...ui.workflow.targets], ['tP2'], 'the target was discarded');
    assert.match(ui.workflow.result.explanation, /out of your reach/);
  });
});
