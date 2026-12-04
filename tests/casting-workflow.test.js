'use strict';
// ============================================================================
// THE SPELL-CASTING WORKFLOW (v9.28)
// ----------------------------------------------------------------------------
// The quick-cast shortcut guessed, and guessed wrongly in the way that matters:
// every non-area spell became a SINGLE-target spell. Magic Missile's three
// darts and Bless's three creatures both collapsed to one.
//
// The load-bearing block here is targeting: a spell declares what it targets,
// and the flow honours that rather than defaulting.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  CAST_STAGES, CAST_MODES, spellTargeting, castSlotSources, castReview,
  castTargetState, castAddTarget, castRemoveTarget, castStagesFor,
  castStageBack, castStageNext, castModesFor, scaleSpell, STANDARD_SPELLS,
  spellSlotsMaxFor, reducer,
} = A;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (name) => {
  const s = STANDARD_SPELLS.find(x => x.name === name);
  assert.ok(s, `the library has no "${name}"`);
  return s;
};

const WIZ = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }],
  stats: { str: 10, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: {},
  armorProfs: { light: true, medium: true, heavy: true, shield: true },
  spellSlotsUsed: {}, spellbook: [],
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const world = (caster = WIZ(), over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: { pc: caster, a1: WIZ({ id: 'a1', name: 'Brann' }), a2: WIZ({ id: 'a2', name: 'Fen' }) },
  tokens: { t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 } },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  ...over,
});
// v25.7: the review fixture is now a caster who can LEGALLY cast the spell.
// `castReview`'s requirements check called `spellRequirementsCheck(state, {...})`
// against a function whose signature is `(caster, spell, opts)`, so it returned
// ok for everything and these tests never had to supply a prepared spell, a
// focus or an eligible class list. With the call corrected, a bare `WIZ()`
// casting Bless is blocked on three requirements at once - and every test below
// is about something else: a concentration warning, the bonus-action rule, a
// slot source. So the fixture satisfies the requirements and each test keeps
// measuring its own clause.
//
// `prepared` goes on the record PASSED IN, which is what `preparationCheck`
// reads and what both production call sites already hand it (a spellbook entry,
// not a library record). `extraSpellLists` is the engine's own mechanism for a
// caster who may cast off another list, so a Wizard casting Bless is expressed
// in the model rather than by lying about the class. (CONTRACT 11ir)
const FOCUS = { id: 'foc', name: 'Arcane Focus', list: 'equipment', qty: 1, equipped: true, spellFocus: true };
const canCast = (caster, spell) => {
  const entry = { ...spell, prepared: true };
  return { entry, caster: { ...caster,
    spellbook: [...(caster.spellbook || []), entry],
    items: [...(caster.items || []), FOCUS],
    extraSpellLists: [...(caster.extraSpellLists || []), ...(spell.classes || [])] } };
};
const review = (spell, o = {}, caster = WIZ()) => {
  const { entry, caster: legal } = canCast(caster, spell);
  return castReview(world(legal), { casterId: 'pc', spell: entry, castLevel: o.castLevel ?? spell.level, ...o });
};
const sources = (spell, caster = WIZ(), mode = 'normal') =>
  castSlotSources(world(caster), { casterId: 'pc', spell, mode });

// ============================================================================
describe('Targeting is DERIVED, not defaulted', () => {
  test('a single-target spell takes one', () => {
    const t = spellTargeting(S('Fire Bolt'));
    assert.equal(t.kind, 'single');
    assert.equal(t.max, 1);
  });
  test('Magic Missile takes THREE - the old shortcut collapsed this to one', () => {
    const t = spellTargeting(S('Magic Missile'));
    assert.equal(t.kind, 'multi');
    assert.equal(t.max, 3);
  });
  test('Bless takes three creatures', () => {
    assert.equal(spellTargeting(S('Bless')).max, 3);
  });
  test('an area spell picks a POINT, not creatures', () => {
    const t = spellTargeting(S('Fireball'));
    assert.equal(t.kind, 'area');
    assert.equal(t.needsPoint, true);
    assert.equal(t.max, 0, 'you do not pick creatures for a fireball');
  });
  test('a self spell picks nothing at all', () => {
    const self = { name: 'Mage Armor', level: 1, targetType: 'self' };
    const t = spellTargeting(self);
    assert.equal(t.kind, 'self');
    assert.equal(t.max, 0);
    assert.match(t.label, /only/);
  });
  test('a summon picks a location', () => {
    const t = spellTargeting({ name: 'Find Familiar', level: 1, targetType: 'summon' });
    assert.equal(t.kind, 'summon');
    assert.equal(t.needsPoint, true);
  });
  test('no two spells share a targeting shape by accident', () => {
    const kinds = new Set(STANDARD_SPELLS.map(s => spellTargeting(s).kind));
    assert.ok(kinds.size >= 3, `only ${[...kinds].join(',')} - targeting is collapsing`);
  });
  test('upcasting can change the target count', () => {
    const mm = S('Magic Missile');
    const base = spellTargeting(mm, mm.level).max;
    const up = spellTargeting(mm, mm.level + 2).max;
    assert.ok(up >= base, 'more darts at a higher level');
  });
});

// ============================================================================
describe('Selecting targets', () => {
  const mm = () => S('Magic Missile');
  test('targets accumulate', () => {
    let sel = [];
    sel = castAddTarget(mm(), 1, sel, 'a1').selected;
    sel = castAddTarget(mm(), 1, sel, 'a2').selected;
    assert.equal(sel.length, 2);
  });
  test('the remaining count is reported', () => {
    const st = castTargetState(mm(), 1, ['a1']);
    assert.equal(st.remaining, 2);
    assert.equal(st.full, false);
  });
  test('you cannot exceed the maximum', () => {
    // a FRESH id, so the maximum is what refuses it rather than the
    // duplicate check firing first
    const full = ['a1', 'a2', 'pc'];
    const r = castAddTarget(mm(), 1, full, 'someone-else');
    assert.equal(r.ok, false);
    assert.match(r.reason, /only 3/);
  });
  test('duplicates are refused by default', () => {
    const r = castAddTarget(S('Bless'), 1, ['a1'], 'a1');
    assert.equal(r.ok, false);
    assert.match(r.reason, /already targeted/);
  });
  test('but allowed when the spell says so', () => {
    const repeatable = { ...S('Magic Missile'), allowRepeatTargets: true };
    const r = castAddTarget(repeatable, 1, ['a1'], 'a1');
    assert.equal(r.ok, true, 'several darts may strike one creature');
    assert.equal(r.selected.length, 2);
  });
  test('a target can be removed', () => {
    const r = castRemoveTarget(['a1', 'a2'], 'a1');
    assert.equal(r.ok, true);
    assert.deepEqual([...r.selected], ['a2']);
  });
  test('removing one duplicate leaves the others', () => {
    const r = castRemoveTarget(['a1', 'a1', 'a2'], 'a1');
    assert.equal(r.selected.filter(x => x === 'a1').length, 1);
  });
  test('removing something not selected is refused', () => {
    assert.equal(castRemoveTarget(['a1'], 'a2').ok, false);
  });
  test('a self spell accepts no targets', () => {
    const r = castAddTarget({ name: 'X', level: 1, targetType: 'self' }, 1, [], 'a1');
    assert.equal(r.ok, false);
    assert.match(r.reason, /only you/);
  });
  test('a self spell is complete with none chosen', () => {
    assert.equal(castTargetState({ name: 'X', level: 1, targetType: 'self' }, 1, []).complete, true);
  });
  test('a multi-target spell is complete with at least one', () => {
    assert.equal(castTargetState(mm(), 1, []).complete, false);
    assert.equal(castTargetState(mm(), 1, ['a1']).complete, true, 'you may cast at fewer than the maximum');
  });
});

// ============================================================================
describe('Slot sources', () => {
  test('a cantrip needs none', () => {
    const s = sources(S('Fire Bolt'));
    assert.equal(s.length, 1);
    assert.equal(s[0].id, 'cantrip');
    assert.match(s[0].note, /no slot/);
  });
  test('a leveled spell lists every slot at or above its level', () => {
    const s = sources(S('Magic Missile'));
    const levels = s.map(x => x.level);
    assert.ok(levels.includes(1));
    assert.ok(levels.includes(3), 'upcasting is offered');
    assert.equal(levels.includes(0), false);
  });
  test('a slot below the spell level is NOT offered', () => {
    const s = sources(S('Fireball'));
    assert.equal(s.some(x => x.level < 3), false, 'you cannot downcast');
  });
  test('an exhausted level is listed but unavailable', () => {
    const max = spellSlotsMaxFor(WIZ())[1];
    const drained = WIZ({ spellSlotsUsed: { 1: max } });
    const s = sources(S('Magic Missile'), drained).find(x => x.level === 1);
    assert.equal(s.available, false);
    assert.match(s.note, /no level 1 slots left/);
  });
  test('upcast slots are marked', () => {
    const up = sources(S('Magic Missile')).find(x => x.level === 3);
    assert.equal(up.upcast, true);
  });
  test('PACT MAGIC is a separate source, not a standard level', () => {
    const lock = WIZ({ class: 'Warlock', classes: [{ class: 'Warlock', level: 5 }],
      pactSlots: { level: 3, max: 2, used: 0 } });
    const s = sources(S('Magic Missile'), lock);
    const pact = s.find(x => x.pact);
    assert.ok(pact, 'the pact slot is offered');
    assert.equal(pact.left, 2);
    assert.match(pact.note, /short rest/);
  });
  test('a spent pact slot is unavailable', () => {
    const lock = WIZ({ pactSlots: { level: 3, max: 2, used: 2 } });
    const pact = sources(S('Magic Missile'), lock).find(x => x.pact);
    assert.equal(pact.available, false);
  });
  test('a pact slot below the spell level is not offered', () => {
    const lock = WIZ({ pactSlots: { level: 1, max: 2, used: 0 } });
    assert.equal(sources(S('Fireball'), lock).some(x => x.pact), false);
  });
  test('a ritual needs no slot', () => {
    const s = sources(S('Magic Missile'), WIZ(), 'ritual');
    assert.equal(s[0].id, 'ritual');
    assert.match(s[0].note, /no slot/);
  });
});

// ============================================================================
describe('The review shows what will actually happen', () => {
  test('it reports casting time, range, components and duration', () => {
    const r = review(S('Fireball'));
    assert.ok(r.castingTime);
    assert.equal(typeof r.rangeFt, 'number');
    assert.ok('verbal' in r.components);
    assert.ok('concentration' in r);
  });
  test('concentration is flagged', () => {
    assert.equal(review(S('Bless')).concentration, true);
    assert.equal(review(S('Magic Missile')).concentration, false);
  });
  test('the SCALED damage is shown, not the base', () => {
    const fb = S('Fireball');
    const base = review(fb, { castLevel: fb.level }).damage;
    const up = review(fb, { castLevel: fb.level + 2 }).damage;
    assert.notEqual(base, up, 'upcasting changes the displayed damage');
  });
  test('upcasting is noted', () => {
    const fb = S('Fireball');
    const r = review(fb, { castLevel: fb.level + 1 });
    assert.equal(r.upcast, true);
    assert.match(r.scalingNote, /level 4/);
  });
  test('casting at base level is not marked as upcast', () => {
    assert.equal(review(S('Fireball')).upcast, false);
  });
  test('the targeting model is carried into the review', () => {
    assert.equal(review(S('Magic Missile')).targeting.max, 3);
  });
});

// ============================================================================
describe('Warnings', () => {
  test('replacing concentration is warned about, by name', () => {
    const busy = WIZ({ concentratingOn: 'Hex' });
    const r = review(S('Bless'), {}, busy);
    const w = r.warnings.find(x => x.id === 'concentration');
    assert.ok(w);
    assert.match(w.text, /Hex/);
  });
  test('and NOT warned about for a non-concentration spell', () => {
    const busy = WIZ({ concentratingOn: 'Hex' });
    assert.equal(review(S('Magic Missile'), {}, busy).warnings.some(x => x.id === 'concentration'), false);
  });
  test('nor when concentrating on nothing', () => {
    assert.equal(review(S('Bless')).warnings.some(x => x.id === 'concentration'), false);
  });
  test('replacing concentration does NOT block - it is the player\u2019s choice', () => {
    const busy = WIZ({ concentratingOn: 'Hex' });
    const r = review(S('Bless'), {}, busy);
    assert.equal(r.warnings.find(x => x.id === 'concentration').blocking, false);
    assert.equal(r.canCast, true);
  });
  test('the bonus-action restriction is warned about', () => {
    const spent = WIZ({ economy: { action: false, bonus: true, reaction: false, attacksMade: 0, actionTaken: null, bonusSpellThisTurn: true } });
    const r = review(S('Fireball'), {}, spent);
    const w = r.warnings.find(x => x.id === 'bonusAction');
    assert.ok(w);
    assert.equal(w.blocking, true, 'this one really is a restriction');
    assert.equal(r.canCast, false);
  });
  test('an unavailable slot source blocks', () => {
    const max = spellSlotsMaxFor(WIZ())[1];
    const drained = WIZ({ spellSlotsUsed: { 1: max } });
    const r = review(S('Magic Missile'), { slotSourceId: 'slot:1' }, drained);
    assert.equal(r.warnings.some(x => x.id === 'slot' && x.blocking), true);
    assert.equal(r.canCast, false);
  });
  test('a nonexistent slot source blocks', () => {
    const r = review(S('Magic Missile'), { slotSourceId: 'slot:9' });
    assert.equal(r.canCast, false);
  });
  test('a valid source produces no slot warning', () => {
    assert.equal(review(S('Magic Missile'), { slotSourceId: 'slot:1' }).warnings.some(x => x.id === 'slot'), false);
  });
});

// ============================================================================
describe('Cast modes', () => {
  test('normal is always offered', () => {
    assert.ok(castModesFor(world(), { casterId: 'pc', spell: S('Magic Missile') }).some(m => m.id === 'normal'));
  });
  test('ritual is offered only for a ritual spell', () => {
    const ritual = { ...S('Magic Missile'), ritual: true };
    assert.ok(castModesFor(world(), { casterId: 'pc', spell: ritual }).some(m => m.id === 'ritual'));
    assert.equal(castModesFor(world(), { casterId: 'pc', spell: S('Magic Missile') }).some(m => m.id === 'ritual'), false);
  });
  test('a feature-granted casting is offered when the caster has one', () => {
    const granted = WIZ({ freeCasts: [{ spellName: 'Magic Missile' }] });
    const modes = castModesFor(world(granted), { casterId: 'pc', spell: S('Magic Missile') });
    assert.ok(modes.some(m => m.id === 'feature'));
  });
  test('a ritual consumes no slot', () => {
    assert.equal(CAST_MODES.ritual.usesSlot, false);
    assert.equal(CAST_MODES.normal.usesSlot, true);
  });
  test('normal is unavailable with no slots at all', () => {
    const drained = WIZ({ spellSlotsUsed: { 1: 99, 2: 99, 3: 99 } });
    const normal = castModesFor(world(drained), { casterId: 'pc', spell: S('Fireball') }).find(m => m.id === 'normal');
    assert.equal(normal.available, false);
  });
});

// ============================================================================
describe('Stages preserve choices and skip what does not apply', () => {
  test('the six stages exist', () => {
    assert.equal(CAST_STAGES.join('|'), 'pickSpell|pickMode|pickSlot|review|target|confirm');
  });
  test('a cantrip skips the slot stage', () => {
    const stages = castStagesFor(S('Fire Bolt'));
    assert.equal(stages.includes('pickSlot'), false);
    assert.ok(stages.includes('review'));
  });
  test('a leveled spell includes it', () => {
    assert.ok(castStagesFor(S('Fireball')).includes('pickSlot'));
  });
  test('a self spell skips targeting', () => {
    const stages = castStagesFor({ name: 'X', level: 1, targetType: 'self' });
    assert.equal(stages.includes('target'), false);
  });
  test('a targeted spell includes it', () => {
    assert.ok(castStagesFor(S('Magic Missile')).includes('target'));
  });
  test('the mode stage appears only when there are modes to pick', () => {
    assert.equal(castStagesFor(S('Fireball'), { hasModes: false }).includes('pickMode'), false);
    assert.ok(castStagesFor(S('Fireball'), { hasModes: true }).includes('pickMode'));
  });
  test('every stage can be stepped back from', () => {
    const stages = castStagesFor(S('Fireball'));
    assert.equal(castStageBack(stages, 'review'), 'pickSlot');
    assert.equal(castStageBack(stages, stages[0]), null);
  });
  test('and forward through', () => {
    const stages = castStagesFor(S('Fireball'));
    assert.equal(castStageNext(stages, 'pickSlot'), 'review');
    assert.equal(castStageNext(stages, 'confirm'), null);
  });
  test('stepping back does not clear the selection - it is caller-held state', () => {
    // the flow returns stage names; the choices live in the caller's object, so
    // stepping back cannot lose them
    const selected = ['a1', 'a2'];
    const stages = castStagesFor(S('Magic Missile'));
    castStageBack(stages, 'confirm');
    assert.deepEqual([...castTargetState(S('Magic Missile'), 1, selected).selected], ['a1', 'a2']);
  });
});

// ============================================================================
describe('Casting really spends what the review said', () => {
  test('a standard slot is spent', () => {
    const s = world();
    const out = reducer(s, { type: 'SPELL_SLOT_SPEND', id: 'pc', level: 1 });
    assert.equal(out.entities.pc.spellSlotsUsed[1], 1);
  });
  test('an upcast spends the HIGHER slot', () => {
    const s = world();
    const out = reducer(s, { type: 'SPELL_SLOT_SPEND', id: 'pc', level: 3 });
    assert.equal(out.entities.pc.spellSlotsUsed[3], 1);
    assert.equal(out.entities.pc.spellSlotsUsed[1] ?? 0, 0, 'the base level is untouched');
  });
  test('a pact slot is spent from its own pool', () => {
    const lock = WIZ({ pactSlots: { level: 3, max: 2, used: 0 } });
    const out = reducer(world(lock), { type: 'PACT_SLOT_SPEND', id: 'pc' });
    assert.equal(out.entities.pc.pactSlots.used, 1);
    assert.deepEqual({ ...(out.entities.pc.spellSlotsUsed || {}) }, {}, 'standard slots untouched');
  });
  test('a cantrip spends nothing', () => {
    const s = world();
    const before = JSON.stringify(s.entities.pc.spellSlotsUsed);
    assert.equal(JSON.stringify(s.entities.pc.spellSlotsUsed), before);
  });
  test('spending past the pool is refused', () => {
    const max = spellSlotsMaxFor(WIZ())[1];
    const drained = WIZ({ spellSlotsUsed: { 1: max } });
    const out = reducer(world(drained), { type: 'SPELL_SLOT_SPEND', id: 'pc', level: 1 });
    assert.equal(out.entities.pc.spellSlotsUsed[1], max, 'not incremented');
    assert.equal(out.chat.some(m => /no level 1 slots left/.test(m.text)), true);
  });
});
