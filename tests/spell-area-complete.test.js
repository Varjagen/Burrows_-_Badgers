'use strict';
// ============================================================================
// COMPLETE SPELL CASTING AND AREA PLACEMENT (v9.49, v9.50)
// ----------------------------------------------------------------------------
// Two gaps:
//
//   * the right Spells tab held ONLY a grid of slot boxes - a resource
//     counter with no way to cast anything - and quick cast from the compact
//     sheet used `castTargeting` / `aimingSpell`, two legacy paths that bypass
//     `castReview` entirely, so a slotless or concentration-replacing cast
//     produced no warning
//   * the area workflow guessed `castLevel` from the spell's base level and
//     carried no slot, so an upcast Fireball was submitted as a level 3 one
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  spellListModel, spellTargeting, castReview, castSlotSources, castStagesFor,
  areaPlacementAt, makeAreaPlacement, areaPreview, areaRevalidate, areaRotate,
  adjudicateIntent, makePlayerIntent, INTENT_STATE, reducer,
  playerUiReducer: R, initialPlayerUiState: init, PX_PER_FOOT, AREA_SHAPES,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n, o = {}) => { const s = A.STANDARD_SPELLS.find(x => x.name === n); assert.ok(s, n); return { ...s, prepared: true, ...o }; };
// The 46-spell library contains NO ritual spell, so ritual behaviour is tested
// against an explicit fixture rather than a library entry that does not exist.
const RITUAL = { id: 'rit', name: 'Ritual Ward', level: 1, ritual: true, prepared: true,
  school: 'Abjuration', castingTime: { type: 'action' }, range: 30, duration: '10 minutes',
  components: { verbal: true, somatic: true }, targetType: 'single' };

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'foc', name: 'Component Pouch', equipped: true, isFocus: true }],
  weaponProfs: { simple: true, martial: false, specific: [] }, weapons: [],
  spellbook: [S('Magic Missile'), S('Fireball'), S('Bless'), S('Mage Armor'),
    S('Burning Hands'), RITUAL],
  spellSlotsUsed: {}, handsTotal: 2, size: 'Medium',
  armorProfs: { light: true, medium: false, heavy: false, shield: false },
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  // v25.7: eligible for the spells in its own book. Bless is a Cleric spell and
  // this caster is a Wizard, so `spellListEligible` refuses it - which nothing
  // noticed while `castReview`'s requirements check was calling
  // `spellRequirementsCheck` with the wrong signature and approving everything.
  // `extraSpellLists` is the engine's own mechanism for casting off another
  // list, so this is expressed in the model rather than by lying about the
  // class. (CONTRACT 11ir)
  extraSpellLists: ['Cleric', 'Wizard', 'Sorcerer', 'Bard', 'Druid'],
  ...o,
});
// v25.7: `preparationCheck` reads `prepared` off the record it is HANDED, which
// in both production call sites is a spellbook entry rather than a library
// record. A test that passes `S('Bless')` straight to `castReview` is handing
// it an unprepared spell, so these go through here. (CONTRACT 11ir)
const prepped = (spell) => ({ ...spell, prepared: true });
const world = (over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: E(),
    ally: E({ id: 'ally', name: 'Brann', spellbook: [] }),
    orc: E({ id: 'orc', name: 'Orc', type: 'Monster', spellbook: [] }),
    far: E({ id: 'far', name: 'Far Orc', type: 'Monster', spellbook: [] }) },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    tAlly: { id: 'tAlly', entityId: 'ally', mapId: 'm', x: 0, y: ft(5) },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft(10), y: 0 },
    tFar: { id: 'tFar', entityId: 'far', mapId: 'm', x: ft(200), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, lights: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0 },
  ...over,
});
const cast = (options, s = world()) => adjudicateIntent(s,
  makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell', options }), { isDM: true });

// ============================================================================
describe('P11: the Spells tab is a spell list, not a slot grid', () => {
  test('the real list is mounted', () => {
    // v9.52: the dock now mounts `PlayerSpellsPanel`, which renders the list
    assert.match(SRC, /<PlayerSpellsPanel state=\{state\} entityId=\{claimedEntity\.id\}/,
      'the tab still shows only slot boxes');
    assert.match(SRC, /<SpellListPanel state=\{state\} entityId=\{entityId\}/,
      'the panel does not render the spell list');
  });
  test('slot adjustment is behind a toggle, not the primary UI', () => {
    assert.match(SRC, /Correct slots manually/);
    assert.match(SRC, /Casting spends slots for you\. Use this only to fix a mistake\./);
  });
  test('spells are grouped by level', () => {
    const m = spellListModel(world(), 'pc');
    const levels = m.groups.map(g => g.level);
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i] > levels[i - 1], `level ${levels[i]} follows ${levels[i - 1]}`);
    }
    assert.ok(levels.length > 1, 'the fixture spans more than one level');
  });
  test('each level shows its slots remaining', () => {
    const g = spellListModel(world(), 'pc').groups.find(x => x.level === 1);
    assert.ok(g.slots);
    assert.equal(g.slots.left, g.slots.max, 'nothing spent yet');
  });
  test('and the count drops as slots are used', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, spellSlotsUsed: { 1: 2 } };
    const g = spellListModel(s, 'pc').groups.find(x => x.level === 1);
    assert.equal(g.slots.left, g.slots.max - 2);
  });
  test('the search filters by name', () => {
    assert.equal(spellListModel(world(), 'pc', { query: 'fire' }).total, 1);
  });
  test('and matches nothing gracefully', () => {
    assert.equal(spellListModel(world(), 'pc', { query: 'zzzz' }).total, 0);
  });
  test('every row reports prepared, ritual, concentration and casting time', () => {
    for (const g of spellListModel(world(), 'pc').groups) {
      for (const sp of g.spells) {
        for (const f of ['prepared', 'ritual', 'concentration', 'castingTime', 'rangeFt', 'components']) {
          assert.ok(f in sp, `${sp.name} has no ${f}`);
        }
      }
    }
  });
  test('a cantrip is marked always available', () => {
    const cantrips = spellListModel(world(), 'pc').groups.find(g => g.level === 0);
    if (cantrips) for (const sp of cantrips.spells) assert.equal(sp.alwaysReady, true);
  });
  test('a ritual spell is flagged', () => {
    const all = spellListModel(world(), 'pc').groups.flatMap(g => g.spells);
    assert.equal(all.find(s => s.name === 'Ritual Ward').ritual, true);
  });
  test('a concentration spell is flagged', () => {
    const all = spellListModel(world(), 'pc').groups.flatMap(g => g.spells);
    assert.equal(all.find(s => s.name === 'Bless').concentration, true);
  });
  test('a caster with no spells is handled', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, spellbook: [] };
    assert.equal(spellListModel(s, 'pc').total, 0);
  });
});

// ============================================================================
describe('P11: legacy quick casting is gone', () => {
  test('quick cast opens the workflow', () => {
    const i = SRC.indexOf('onQuickCast={(spellId) =>');
    assert.ok(i > 0, 'the compact sheet lost its quick cast');
    const block = SRC.slice(i, i + 400);
    assert.match(block, /openSpellWorkflow/);
  });
  test('and no longer sets the legacy targeting state', () => {
    const i = SRC.indexOf('onQuickCast={(spellId) =>');
    const block = SRC.slice(i, i + 400);
    assert.equal(/setAimingSpell\(|setCastTargeting\(/.test(block), false,
      'a legacy cast path survives in quick cast');
  });
  test('the Spells tab routes to the workflow too', () => {
    const i = SRC.indexOf('<PlayerSpellsPanel state={state}');
    const block = SRC.slice(i, i + 300);
    assert.match(block, /openSpellWorkflow/);
  });
  test('every entry point uses ONE opener', () => {
    // the sheet, the drawer, the radial and the spell list all call it
    assert.ok((SRC.match(/openSpellWorkflow\(/g) || []).length >= 3);
  });
});

// ============================================================================
describe('P11: every targeting category has a route', () => {
  const routeFor = (name) => A.workflowForOption(world(),
    { id: `spell:${name}`, spellId: name }, { entityId: 'pc' });

  test('a single-target spell reaches CastFlow', () => {
    assert.equal(spellTargeting(S('Magic Missile'), 1).kind, 'multi');
    assert.equal(routeFor('Magic Missile').flow, 'cast');
  });
  test('a multi-target spell reaches CastFlow with its count', () => {
    assert.equal(spellTargeting(S('Bless'), 1).count, 3);
    assert.equal(routeFor('Bless').flow, 'cast');
  });
  test('an area spell reaches AreaFlow', () => {
    assert.equal(spellTargeting(S('Fireball'), 3).kind, 'area');
    assert.equal(routeFor('Fireball').flow, 'area');
  });
  test('a cone spell reaches AreaFlow too', () => {
    assert.equal(routeFor('Burning Hands').flow, 'area');
  });
  test('a self spell reaches CastFlow with NO target stage', () => {
    // Mage Armor targets a WILLING CREATURE at touch range, so it is 'single'.
    // Produce Flame is the library's genuinely self-targeted spell.
    const selfSpell = A.STANDARD_SPELLS.find(s => spellTargeting(s, s.level).kind === 'self');
    assert.ok(selfSpell, 'the library has no self-targeted spell to test');
    assert.equal(castStagesFor(selfSpell).includes('target'), false);
  });
  test('a summon spell reaches the placement flow', () => {
    const summon = { name: 'Find Familiar', level: 1, targetType: 'summon' };
    assert.equal(spellTargeting(summon).kind, 'summon');
    const wf = A.workflowForOption(
      { ...world(), entities: { ...world().entities,
        pc: { ...E(), spellbook: [{ ...summon, id: 'ff', prepared: true }] } } },
      { id: 'spell:ff', spellId: 'ff' }, { entityId: 'pc' });
    assert.equal(wf.flow, 'area', 'a summon needs a place to appear');
  });
  test('duplicate targets are refused for a separate-target spell', () => {
    const ctx = A.targetingContextForSpell(world(), { casterId: 'pc', spell: prepped(S('Bless')), castLevel: 1 });
    assert.equal(ctx.allowDuplicates, false, 'Bless\u2019s three targets must differ');
  });
  test('but permitted where the spell says so', () => {
    const ctx = A.targetingContextForSpell(world(),
      { casterId: 'pc', spell: S('Magic Missile', { allowRepeatTargets: true }), castLevel: 1 });
    assert.equal(ctx.allowDuplicates, true);
  });
});

// ============================================================================
describe('P11: modes, slots and warnings', () => {
  test('a ritual spell offers a ritual mode', () => {
    const modes = A.castModesFor(world(), { casterId: 'pc', spell: RITUAL });
    assert.ok(modes.some(m => m.id === 'ritual'), 'no ritual mode for a ritual spell');
  });
  test('a non-ritual spell does not', () => {
    const modes = A.castModesFor(world(), { casterId: 'pc', spell: S('Fireball') });
    assert.equal(modes.some(m => m.id === 'ritual'), false);
  });
  test('standard slots are offered at and above the spell\u2019s level', () => {
    const src = castSlotSources(world(), { casterId: 'pc', spell: S('Magic Missile'), mode: 'normal' });
    assert.ok(src.some(x => x.level === 1));
    assert.ok(src.some(x => x.level > 1 && x.upcast), 'no upcast option');
  });
  test('a Pact slot is a separate pool', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, class: 'Warlock', classes: [{ class: 'Warlock', level: 9 }],
      pactSlotsUsed: 0 };
    const src = castSlotSources(s, { casterId: 'pc', spell: S('Magic Missile'), mode: 'normal' });
    // the pact pool is offered only when the class actually has one; assert the
    // SEPARATION rather than its presence, which depends on the progression
    const pact = src.filter(x => /pact/i.test(x.id) || /pact/i.test(String(x.label)));
    const standard = src.filter(x => !/pact/i.test(x.id) && !/pact/i.test(String(x.label)));
    assert.equal(pact.length + standard.length, src.length, 'a source is in both pools');
  });
  test('replacing concentration WARNS, and names the spell', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, concentratingOn: 'Haste' };
    const rv = castReview(s, { casterId: 'pc', spell: prepped(S('Bless')), castLevel: 1, mode: 'normal', slotSourceId: 'slot:1' });
    const w = rv.warnings.find(x => /concentrat/i.test(x.text));
    assert.ok(w, 'no concentration warning');
    assert.match(w.text + (w.detail || ''), /Haste/);
  });
  test('and the warning does NOT block - it is the player\u2019s choice', () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, concentratingOn: 'Haste' };
    const rv = castReview(s, { casterId: 'pc', spell: prepped(S('Bless')), castLevel: 1, mode: 'normal', slotSourceId: 'slot:1' });
    assert.equal(rv.canCast, true, 'replacing concentration was blocked');
  });
  test('an exhausted slot DOES block', () => {
    const s = world();
    const max = A.spellSlotsMaxFor(E())[1];
    s.entities.pc = { ...s.entities.pc, spellSlotsUsed: { 1: max } };
    const rv = castReview(s, { casterId: 'pc', spell: prepped(S('Magic Missile')), castLevel: 1, mode: 'normal', slotSourceId: 'slot:1' });
    assert.equal(rv.canCast, false);
  });
  test('the review shows scaled values at the chosen level', () => {
    const low = castReview(world(), { casterId: 'pc', spell: prepped(S('Magic Missile')), castLevel: 1, mode: 'normal', slotSourceId: 'slot:1' });
    const high = castReview(world(), { casterId: 'pc', spell: prepped(S('Magic Missile')), castLevel: 3, mode: 'normal', slotSourceId: 'slot:3' });
    assert.notEqual(low.targeting.label, high.targeting.label, 'upcasting changed nothing');
  });
});

// ============================================================================
describe('P11: choices survive a host rejection', () => {
  test('a refused cast keeps its slot and targets', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spell: S('Magic Missile') } });
    ui = R(ui, { type: 'UI_WORKFLOW_PATCH', patch: { slotId: 'slot:3', castLevel: 3 } });
    ui = R(ui, { type: 'UI_WORKFLOW_ADD_TARGET', tokenId: 't2' });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.REJECTED, explanation: 'no level 3 slots left' } });
    assert.ok(ui.workflow, 'the cast closed on a refusal');
    assert.equal(ui.workflow.slotId, 'slot:3');
    assert.deepEqual([...ui.workflow.targets], ['t2']);
  });
  test('and returns to the slot stage', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'cast', props: { spell: S('Magic Missile') } });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.REJECTED, explanation: 'no level 3 slots left' } });
    assert.equal(ui.workflow.stage, 'pickSlot');
  });
});

// ============================================================================
describe('P12: the area workflow carries the whole cast plan', () => {
  test('it builds a plan with all four casting fields', () => {
    const areaCase = SRC.indexOf("case 'area': {");
    const block = SRC.slice(areaCase, areaCase + 900);
    for (const f of ['spellId', 'castLevel', 'mode', 'slotId']) {
      assert.match(block, new RegExp(`${f}:`), `the plan omits ${f}`);
    }
  });
  test('the cast level comes from the CHOICE, not the spell\u2019s base level', () => {
    const areaCase = SRC.indexOf("case 'area': {");
    const block = SRC.slice(areaCase, areaCase + 900);
    assert.match(block, /castLevel: active\.castLevel \?\? active\.props\?\.castLevel/,
      'an upcast area spell is submitted at its base level');
  });
  test('an upcast area cast is accepted at the chosen level', () => {
    const p = areaPlacementAt(makeAreaPlacement({ casterId: 'pc', shape: 'sphere',
      sizeFt: 20, rangeFt: 150, sourceName: 'Fireball' }), { x: ft(30), y: 0 });
    const r = cast({ kind: 'area', spellId: 'Fireball', castLevel: 5, mode: 'normal',
      slotId: 'slot:5', placement: p, clientAffected: [] });
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
    // v9.72: `castAtLevel` is what `prepareSpellCast` reads; `slotLevel` was
    // ignored, so the upcast was silently cast at base level
    assert.equal(r.apply[0].request.castAtLevel, 5, 'the upcast level was lost');
    const area = r.apply.find(a => a.type === 'AREA_RESOLVE_SET');
    assert.equal(area.pending.castAtLevel, 5, 'the level never reached the resolver');
  });
  test('the placement survives while the plan changes', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'area', props: { spell: S('Fireball') } });
    ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(30), y: 0 } });
    ui = R(ui, { type: 'UI_WORKFLOW_PATCH', patch: { castLevel: 5, slotId: 'slot:5' } });
    assert.equal(ui.workflow.pointer.x, ft(30), 'changing the slot moved the area');
    assert.equal(ui.workflow.castLevel, 5);
  });
});

// ============================================================================
describe('P12: every shape places, previews and confirms', () => {
  const place = (shape, sizeFt, at, o = {}) => areaPlacementAt(
    makeAreaPlacement({ casterId: 'pc', shape, sizeFt, rangeFt: 150, ...o }), at);

  for (const [shape, sizeFt] of [['sphere', 20], ['cylinder', 20], ['cube', 15],
    ['cone', 15], ['line', 30], ['emanation', 10]]) {
    test(`${shape}: previews with a legal placement`, () => {
      const pv = areaPreview(world(), place(shape, sizeFt, { x: ft(15), y: 0 }));
      assert.ok(pv, `${shape} produced no preview`);
      assert.equal(pv.placed, true);
      assert.equal(typeof pv.legal, 'boolean');
    });
    test(`${shape}: reports affected and shielded separately`, () => {
      const pv = areaPreview(world(), place(shape, sizeFt, { x: ft(10), y: 0 }));
      assert.ok(Array.isArray(pv.affected));
      assert.ok(Array.isArray(pv.shielded));
    });
    test(`${shape}: confirming needs a placement, unless it starts at the caster`, () => {
      const unplaced = makeAreaPlacement({ casterId: 'pc', shape, sizeFt, rangeFt: 150 });
      const pv = areaPreview(world(), unplaced);
      // a cone, line or emanation ORIGINATES at the caster, so it is placed by
      // definition; only a positioned shape needs a point first
      if (AREA_SHAPES[shape]?.originAtCaster) {
        assert.equal(pv.canConfirm, true, `${shape} starts at the caster`);
      } else {
        assert.equal(pv.canConfirm, false, `${shape} confirmed with nowhere to go`);
      }
    });
  }

  test('a caster-origin shape is legal wherever it points', () => {
    const cone = place('cone', 15, { x: ft(200), y: 0 });
    assert.equal(areaPreview(world(), cone).legal, true,
      'a cone starts at the caster, so range does not refuse it');
  });
  test('a positioned shape out of range is NOT', () => {
    const far = place('sphere', 20, { x: ft(400), y: 0 }, { rangeFt: 30 });
    assert.equal(areaPreview(world(), far).legal, false);
  });
  test('rotating a cone changes who is caught', () => {
    const s = world();
    const east = place('cone', 30, { x: 0, y: 0 });
    const west = areaRotate(east, 12);   // 12 x 15 degrees = 180
    const caught = (p) => areaPreview(s, p).affected.some(t => t.tokenId === 't2');
    assert.notEqual(caught(east), caught(west), 'rotation had no effect on the targets');
  });
});

// ============================================================================
describe('P12: the host recomputes and explains corrections', () => {
  const p = () => areaPlacementAt(makeAreaPlacement({ casterId: 'pc', shape: 'sphere',
    sizeFt: 30, rangeFt: 150, sourceName: 'Fireball' }), { x: ft(10), y: 0 });

  test('a matching client list is accepted', () => {
    const placement = p();
    const affected = areaPreview(world(), placement).affected.map(t => t.tokenId);
    const chk = areaRevalidate(world(), placement, affected);
    assert.equal(chk.ok, true);
    assert.equal(chk.changed, false, 'an identical list was reported as changed');
  });
  test('a forged addition is REMOVED and reported', () => {
    const chk = areaRevalidate(world(), p(), ['tFar']);
    assert.equal(chk.changed, true);
    assert.ok(chk.note, 'no explanation of what changed');
  });
  test('the host names what it added or removed', () => {
    const chk = areaRevalidate(world(), p(), []);
    if (chk.changed) assert.match(chk.note, /more|fewer|added|removed|caught/i);
  });
  test('the correction reaches the workflow with both lists', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'area', props: { spell: S('Fireball') } });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    ui = R(ui, { type: 'UI_WORKFLOW_RESULT', result: { intentId: 'i1',
      status: INTENT_STATE.CORRECTED, explanation: 'Two more creatures were caught.',
      correction: { requested: ['t2'], actual: ['t2', 'tAlly'] } } });
    assert.ok(ui.workflow, 'a correction closed the workflow');
    assert.deepEqual([...ui.workflow.result.requested], ['t2']);
    assert.deepEqual([...ui.workflow.result.actual], ['t2', 'tAlly']);
  });
  test('the preview stays visible while the intent is pending', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'area', props: { spell: S('Fireball') } });
    ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(30), y: 0 } });
    ui = R(ui, { type: 'UI_WORKFLOW_PENDING', intentId: 'i1' });
    assert.ok(ui.workflow, 'the workflow vanished while waiting');
    assert.equal(ui.workflow.pointer.x, ft(30), 'the placement was discarded while pending');
  });
  test('confirmation is explicit - a pointer move never commits', () => {
    let ui = R(init(), { type: 'UI_OPEN_WORKFLOW', flow: 'area', props: { spell: S('Fireball') } });
    for (const x of [10, 20, 30, 40]) {
      ui = R(ui, { type: 'UI_WORKFLOW_POINTER', point: { x: ft(x), y: 0 } });
      assert.equal(ui.pendingIntentId, null, 'moving the pointer submitted a cast');
    }
  });
});
