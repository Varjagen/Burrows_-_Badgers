'use strict';
// ============================================================================
// PLAYER AREA-OF-EFFECT CASTING (v9.72)
// ----------------------------------------------------------------------------
// The area branch of `adjudicateIntent` converted the creatures caught by the
// area into `targetIds` and dispatched a generic `SPELL_CAST`. That sent an AoE
// through TARGETED resolution and bypassed the area lifecycle entirely - // `SpellAreaResolver`, the template, the per-target cinematic queue.
//
// Two further faults on the same path:
//   * `slotLevel` was sent where `prepareSpellCast` reads `castAtLevel`, so an
//     upcast Fireball paid for a level 5 slot and rolled base 8d6.
//   * `SpellAreaResolver` and the legacy `cast_area` handler matched a spell by
//     `id` only, and a library spell has no `id`.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp, plain } = require('./load-app.js');

const A = loadApp();
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const {
  adjudicateIntent, makePlayerIntent, reducer, INTENT_STATE, areaRevalidate,
  makeAreaPlacement, areaPlacementAt, scaleSpell, tokensInSpellArea,
  buildSpellTargetAttack, prepareSpellCast, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const ft = (n) => n * PX;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);
const S = (n, o = {}) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `no such spell: ${n}`);
  return { ...sp, prepared: true, ...o };
};

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  hp: { current: 40, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellbook: [S('Fireball'), S('Magic Missile')], spellSlotsUsed: {},
  size: 'Medium', economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const MON = (id, name, x) => ({ id, name, type: 'Monster', conditions: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: 30, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {}, level: 2, __x: x });
const world = () => {
  const near = MON('near', 'Near Goblin', ft(30));
  const far = MON('far', 'Far Goblin', ft(300));
  return {
    currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
    entities: { pc: E(), near, far },
    tokens: {
      t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
      tNear: { id: 'tNear', entityId: 'near', mapId: 'm', x: ft(30), y: 0 },
      tFar: { id: 'tFar', entityId: 'far', mapId: 'm', x: ft(300), y: 0 },
    },
    claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
    chat: [], blockZones: {}, rollModifiers: [], terrainZones: {}, initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
    pendingAreaResolve: null,
  };
};
const placement = (at = { x: ft(30), y: 0 }) => areaPlacementAt(
  makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20, rangeFt: 150,
    sourceName: 'Fireball', mapId: 'm' }), at);
// v25.8: the resolver, RENDERED. Four tests below read `SpellAreaResolver`'s
// source through a fixed character window and matched call text; adding a
// comment pushed three of the matches out of the window and rewriting one call
// broke the fourth, while the behaviour they stood for was unchanged - and they
// would have stayed green through a resolver that drew the template in the
// wrong place or built damage from the wrong spell. These render it instead
// and assert what it dispatches. (CONTRACT 11is)
const HR = require('./load-app-render.js').loadRender();
const label = (n) => {
  if (n == null) return '';
  if (typeof n !== 'object') return String(n);
  return (n.children || []).map(label).join(' ');
};
const resolverRun = (preset, s = world()) => {
  const dispatched = [];
  let names = [];
  HR.withFakeTimers(() => {
    const tree = HR.renderTree(HR.get('SpellAreaResolver'), { state: s, dispatch: (a) => dispatched.push(a),
      preset: { casterId: 'pc', spellId: 'Fireball', center: { x: ft(30), y: 0 }, angle: 0, mapId: 'm', ...preset },
      onClose: () => {}, toast: () => {} });
    names = tree.root.findAll(n => n.props?.className === 'spell-res-name', { deep: true }).map(n => label(n).trim());
    const go = tree.root.findAll(n => n.type === 'button', { deep: true })
      .find(b => /Resolve with rolls/.test(label(b)));
    if (go) HR.act(() => { go.props.onClick(); });
    tree.unmount();
  });
  return { dispatched, names, attack: dispatched.find(a => a.type === 'ATTACK_SET')?.attack || null };
};
const diceIn = (attack) => (attack?.components || []).reduce((n, c) => n + (c.dice || []).length, 0);

const castArea = (over = {}, s = world()) => {
  const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1',
    action: 'spell', options: { kind: 'area', spellId: 'Fireball', castLevel: 3,
      mode: 'normal', slotId: 'slot:3', placement: placement(), clientAffected: [], ...over } }),
    { isDM: true });
  return { r, before: s, out: r.apply.reduce((a, x) => reducer(a, x), s) };
};

// ============================================================================
describe('The area cast produces BOTH transactions', () => {
  test('an authoritative SPELL_CAST', () => {
    const { r } = castArea();
    assert.equal(r.result.status !== INTENT_STATE.REJECTED, true, r.result.explanation);
    assert.ok(r.apply.some(a => a.type === 'SPELL_CAST'), 'no authoritative cast');
  });
  test('and an AREA_RESOLVE_SET', () => {
    const { r } = castArea();
    assert.ok(r.apply.some(a => a.type === 'AREA_RESOLVE_SET'),
      'the area lifecycle is bypassed');
  });
  test('the cast comes FIRST, so resources are paid before resolution', () => {
    const { r } = castArea();
    const cast = r.apply.findIndex(a => a.type === 'SPELL_CAST');
    const area = r.apply.findIndex(a => a.type === 'AREA_RESOLVE_SET');
    assert.ok(cast >= 0 && cast < area);
  });
  test('the SPELL_CAST carries NO generic targetIds', () => {
    const { r } = castArea();
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    assert.equal(cast.request.targetIds, undefined,
      'the area is being resolved as a generic multi-target spell');
  });
  test('so targeted resolution does not run for it', () => {
    const { out } = castArea();
    assert.equal(out.activeAttack, undefined,
      'a cinematic was started outside the area resolver');
  });
});

// ============================================================================
describe('Resources are spent exactly once', () => {
  test('one slot', () => {
    const { out } = castArea();
    assert.equal(out.entities.pc.spellSlotsUsed[3], 1, 'the slot was spent more than once');
  });
  test('one action', () => {
    const { out } = castArea();
    assert.equal(out.entities.pc.economy.action, true);
    assert.equal(out.entities.pc.economy.actionTaken, 'Cast a Spell');
  });
  test('and the resolver does not spend again', () => {
    // `SpellAreaResolver` resolves damage; the cast has already been paid for
    const i = SRC.indexOf('function SpellAreaResolver');
    const block = SRC.slice(i, i + 4000);
    assert.equal(/SPELL_SLOT_SPEND|commitSpellCast/.test(block), false,
      'the resolver spends the slot a second time');
  });
});

// ============================================================================
describe('`pendingAreaResolve` receives HOST-validated geometry', () => {
  test('it is populated after the host accepts', () => {
    const { out } = castArea();
    assert.ok(out.pendingAreaResolve, 'the resolver will never open');
  });
  test('with the caster and the spell', () => {
    const { out } = castArea();
    assert.equal(out.pendingAreaResolve.casterId, 'pc');
    assert.equal(out.pendingAreaResolve.spellId, 'Fireball');
  });
  test('and the centre the HOST validated', () => {
    const s = world();
    const p = placement();
    const chk = areaRevalidate(s, p, []);
    const { out } = castArea({ placement: p }, s);
    // the preview's field is `origin`; an unconditional assertion, because a
    // conditional one passed while the host's geometry was being ignored
    const c = out.pendingAreaResolve.center;
    assert.ok(c && Number.isFinite(c.x), 'no centre for the resolver');
    assert.equal(c.x, chk.preview.origin.x, 'the resolver got the client\u2019s centre');
    assert.equal(c.y, chk.preview.origin.y);
  });
  test('and it is READ from the host preview, not the client placement', () => {
    // for a LEGAL placement the two are equal, so comparing values cannot
    // distinguish them - only the source can. (An illegal placement is
    // rejected outright rather than clamped, so no fixture makes them differ.)
    const i = SRC.indexOf("{ type: 'AREA_RESOLVE_SET', pending: {");
    const block = SRC.slice(i, i + 700);
    assert.match(block, /center: \{ x: chk\.preview\.origin\.x, y: chk\.preview\.origin\.y \}/,
      'the resolver is given the client\u2019s own placement');
    assert.match(block, /angle: Number\(chk\.preview\.angle\)/);
  });
  test('and the angle the HOST validated', () => {
    const s = world();
    const p = placement();
    const chk = areaRevalidate(s, p, []);
    const { out } = castArea({ placement: p }, s);
    assert.equal(out.pendingAreaResolve.angle, Number(chk.preview.angle) || 0);
  });
  test('and the map', () => {
    const { out } = castArea();
    assert.equal(out.pendingAreaResolve.mapId, 'm');
  });
  test('and a timestamp, so a repeat cast retriggers', () => {
    const { out } = castArea();
    assert.ok(out.pendingAreaResolve.ts > 0);
  });
  test('a forged clientAffected cannot reach the resolver', () => {
    const { r, out } = castArea({ clientAffected: ['tFar', 'tGhost'] });
    const blob = JSON.stringify(out.pendingAreaResolve);
    assert.equal(blob.includes('tFar'), false, 'a forged creature reached resolution');
    assert.equal(blob.includes('tGhost'), false);
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    assert.equal(cast.request.targetIds, undefined);
  });
  test('and a forged list is REPORTED as a correction', () => {
    const { r } = castArea({ clientAffected: ['tFar'] });
    assert.equal(r.result.status, INTENT_STATE.CORRECTED,
      'the player is not told their preview was wrong');
  });
});

// ============================================================================
describe('Cast level survives the whole path', () => {
  test('`prepareSpellCast` reads `castAtLevel`, not `slotLevel`', () => {
    const s = world();
    const viaCorrect = prepareSpellCast(s, { casterId: 'pc', spellId: 'Fireball',
      castAtLevel: 5, mode: 'normal', isDM: true });
    const viaWrong = prepareSpellCast(s, { casterId: 'pc', spellId: 'Fireball',
      slotLevel: 5, mode: 'normal', isDM: true });
    assert.equal(viaCorrect.plan.castLevel, 5);
    assert.equal(viaWrong.plan.castLevel, 3, 'if this changes, the field name fix can be revisited');
  });
  test('the request uses the field the transaction reads', () => {
    const { r } = castArea({ castLevel: 5, slotId: 'slot:5' });
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    assert.equal(cast.request.castAtLevel, 5, 'the upcast level is dropped');
  });
  test('an upcast really spends the higher slot', () => {
    const { out } = castArea({ castLevel: 5, slotId: 'slot:5' });
    assert.equal(out.entities.pc.spellSlotsUsed[5], 1, 'a level 5 cast spent a level 3 slot');
  });
  test('and the level reaches the resolver', () => {
    const { out } = castArea({ castLevel: 5, slotId: 'slot:5' });
    assert.equal(out.pendingAreaResolve.castAtLevel, 5,
      'the resolver will roll base damage for an upcast spell');
  });
  test('the resolver scales the spell with it', () => {
    // 8d6 at 3rd, 10d6 at 5th: count the dice in the cinematic it queues
    const base = resolverRun({ castAtLevel: 3 });
    const up = resolverRun({ castAtLevel: 5 });
    assert.ok(base.attack && up.attack, 'the resolver queued no roll');
    assert.equal(diceIn(base.attack), 8, 'a 3rd-level Fireball did not roll 8 dice');
    assert.equal(diceIn(up.attack), 10, 'damage is built from the unscaled spell');
  });
  test('and the hand-off from the host carries the level to it', () => {
    // v25.8: the step between the two tests above. The preset was built from
    // `pendingAreaResolve` by a literal that named every field but this one,
    // so the resolver fell back to the base level. (CONTRACT 11is)
    const { out } = castArea({ castLevel: 5, slotId: 'slot:5' });
    const preset = HR.get('areaResolvePresetFrom')(out.pendingAreaResolve);
    assert.equal(preset.castAtLevel, 5, 'the upcast level is dropped on the way to the resolver');
    const rolled = resolverRun(preset, out);
    assert.equal(diceIn(rolled.attack), 10,
      'the slot was spent at 5th and the Fireball rolled at a lower level');
  });
  test('the hand-off keeps every field the resolver reads', () => {
    const pend = { casterId: 'pc', spellId: 'Fireball', center: { x: 1, y: 2 }, angle: 0.5,
      mapId: 'm', castAtLevel: 4, ts: 1 };
    const p = HR.get('areaResolvePresetFrom')(pend);
    for (const k of ['casterId', 'spellId', 'center', 'angle', 'mapId', 'castAtLevel']) {
      // `plain` because the preset is built inside the app's sandbox realm
      assert.deepEqual(plain(p[k]), pend[k], `the preset dropped ${k}`);
    }
    assert.equal(p.auto, true);
    assert.equal(HR.get('areaResolvePresetFrom')(null), null);
  });
  test('an upcast Fireball rolls MORE dice', () => {
    const fb = S('Fireball');
    const base = scaleSpell(fb, { slotLevel: 3, casterLevel: 9 }).dmg.parts[0];
    const up = scaleSpell(fb, { slotLevel: 5, casterLevel: 9 }).dmg.parts[0];
    assert.equal(base.count, 8);
    assert.equal(up.count, 10, 'an upcast Fireball rolls its base dice');
  });
});

// ============================================================================
describe('Spell identity for library spells', () => {
  test('a library Fireball has no `id`', () => {
    assert.equal(A.STANDARD_SPELLS.find(s => s.name === 'Fireball').id, undefined,
      'if this changes, both name fallbacks can go');
  });
  test('the resolver matches on id OR name', () => {
    const i = SRC.indexOf('function SpellAreaResolver');
    const block = SRC.slice(i, i + 1800);
    assert.match(block, /areaSpells\.find\(s => s\.id === spellId \|\| s\.name === spellId\)/,
      'a library spell falls through to whatever area spell is first in the book');
  });
  test('the legacy `cast_area` handler does too', () => {
    const i = SRC.indexOf("case 'cast_area'");
    const block = SRC.slice(i, i + 1200);
    assert.match(block, /find\(s => s\.id === spellId \|\| s\.name === spellId\)/);
  });
  test('and the cast transaction already did', () => {
    assert.match(SRC, /find\(s => s\.id === req\.spellId \|\| s\.name === req\.spellId\)/);
  });
  test('a named library spell casts end to end', () => {
    const { r, out } = castArea();
    assert.notEqual(r.result.status, INTENT_STATE.REJECTED, r.result.explanation);
    assert.equal(out.lastCastResult.ok, true, out.lastCastResult.explanation);
  });
});

// ============================================================================
describe('The resolver uses the existing machinery', () => {
  test('it sets the area template', () => {
    const { dispatched } = resolverRun({});
    const t = dispatched.find(a => a.type === 'SPELL_TEMPLATE_SET');
    assert.ok(t, 'the area is never drawn');
    assert.equal(t.template.shape, 'sphere');
    assert.equal(Number(t.template.size), 20);
    assert.equal(t.template.x, ft(30), 'the template is drawn somewhere other than the burst');
  });
  test('it finds creatures with the shared geometry', () => {
    // the creatures it lists are exactly the ones `tokensInSpellArea` catches
    const s = world();
    const expected = tokensInSpellArea(S('Fireball'), { x: ft(30), y: 0 }, Object.values(s.tokens), 0)
      .map(t => s.entities[t.entityId].name).sort();
    const { names } = resolverRun({}, s);
    assert.deepEqual([...names].sort(), expected);
    assert.ok(names.includes('Near Goblin'));
    assert.ok(!names.includes('Far Goblin'), 'a creature 300 ft away was caught');
  });
  test('and builds each target with the shared helper', () => {
    // the cinematic it queues is the one `buildSpellTargetAttack` builds: a
    // Fireball is a Dexterity save at the caster's DC, never an attack roll
    const s = world();
    const { attack } = resolverRun({}, s);
    const direct = buildSpellTargetAttack(S('Fireball'), s.entities.pc, s.entities.near,
      HR.get('spellSaveDcOf')(s.entities.pc)).attack;
    assert.ok(attack, 'nothing was queued');
    assert.equal(attack.toHit, null, 'a second damage implementation asked for an attack roll');
    assert.equal(attack.effect?.save?.ability, direct.effect.save.ability);
    assert.equal(attack.effect?.save?.dc, direct.effect.save.dc);
    assert.equal(diceIn(attack), diceIn(direct));
  });
  test('the geometry catches the near creature and not the far one', () => {
    const s = world();
    const onMap = Object.values(s.tokens);
    const caught = tokensInSpellArea(S('Fireball'), { x: ft(30), y: 0 }, onMap, 0)
      .map(t => t.id ?? t.tokenId);
    assert.ok(caught.includes('tNear'), 'the creature in the blast was missed');
    assert.equal(caught.includes('tFar'), false, 'a creature 300 ft away was caught');
  });
  test('a save spell produces a save, not an attack roll', () => {
    const res = buildSpellTargetAttack(S('Fireball'), E(), world().entities.near, 15);
    assert.ok(res.attack, 'Fireball produced no resolution');
    assert.ok(res.attack.effect?.save?.dc, 'Fireball asks for no saving throw');
    assert.equal(res.attack.toHit, null, 'Fireball asked for an attack roll');
  });
  test('the save carries the ability and the DC the machinery needs', () => {
    // the cinematic's save handler reads `effect.save.dc` and `.ability`; the
    // half-damage-on-save rule is applied by the damage pipeline downstream,
    // not carried on this object
    const res = buildSpellTargetAttack(S('Fireball'), E(), world().entities.near, 15);
    const save = res.attack.effect.save;
    assert.equal(save.ability, 'DEX');
    assert.equal(save.dc, 15);
  });
  test('and the spell itself declares the reduced damage', () => {
    const fb = S('Fireball');
    const sv = fb.save || fb.dmg?.save || {};
    assert.ok(sv.half || sv.onSave || /half/i.test(JSON.stringify(fb).slice(0, 4000)),
      'Fireball does not record half damage on a successful save');
  });
});

// ============================================================================
describe('Other spell shapes are unaffected', () => {
  const castTargeted = (opts) => {
    const s = world();
    const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'spell', options: opts }), { isDM: true });
    return { r, out: r.result.status === INTENT_STATE.ACCEPTED ? r.apply.reduce((a, x) => reducer(a, x), s) : s };
  };

  test('a targeted spell still sends targetIds', () => {
    const { r } = castTargeted({ kind: 'cast', spellId: 'Magic Missile', castLevel: 1,
      mode: 'normal', slotId: 'slot:1', targets: ['tNear'] });
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    assert.deepEqual([...cast.request.targetIds], ['near']);
  });
  test('and does NOT trigger the area resolver', () => {
    const { r } = castTargeted({ kind: 'cast', spellId: 'Magic Missile', castLevel: 1,
      mode: 'normal', slotId: 'slot:1', targets: ['tNear'] });
    assert.equal(r.apply.some(a => a.type === 'AREA_RESOLVE_SET'), false,
      'a targeted spell opened the area resolver');
  });
  test('a targeted spell still resolves its targets', () => {
    const { out } = castTargeted({ kind: 'cast', spellId: 'Magic Missile', castLevel: 1,
      mode: 'normal', slotId: 'slot:1', targets: ['tNear'] });
    assert.ok(out.activeAttack, 'targeted resolution was broken by the area change');
  });
  test('an illegal placement is still rejected', () => {
    const s = world();
    const far = areaPlacementAt(makeAreaPlacement({ casterId: 'pc', shape: 'sphere',
      sizeFt: 20, rangeFt: 30, sourceName: 'Fireball', mapId: 'm' }), { x: ft(600), y: 0 });
    const r = adjudicateIntent(s, makePlayerIntent({ actorId: 'pc', userId: 'p1',
      action: 'spell', options: { kind: 'area', spellId: 'Fireball', castLevel: 3,
        mode: 'normal', slotId: 'slot:3', placement: far, clientAffected: [] } }), { isDM: true });
    assert.equal(r.result.status, INTENT_STATE.REJECTED);
    isEmpty(r.apply, 'a refused placement still spent a slot');
  });
});

// ============================================================================
// A DM'S AREA SPELL IS PAID FOR (v26.2)
// ----------------------------------------------------------------------------
// The token panel's cast button, the map's aim mode, then the resolver - and
// nothing on that route cast anything. `SpellCastSection` has no dispatch and
// the resolver only resolves, so a monster's or NPC's Fireball spent no slot
// and no action, while its button said "(upcast to 4th)" once the 3rd-level
// slots were gone and the resolver then rolled 3rd-level dice. `dmAreaCastPlan`
// runs the authoritative cast first and opens the resolver at the level it
// spent - what the player's area intent already did. (CONTRACT 11iw)
// ============================================================================
describe('A DM\'s area spell from the token panel is paid for', () => {
  const dmPlan = (s, over = {}) => HR.get('dmAreaCastPlan')(s,
    { casterId: 'pc', spellId: 'Fireball', center: { x: ft(30), y: 0 }, angle: 0, mapId: 'm', ...over });
  const run = (s) => {
    const plan = dmPlan(s);
    assert.equal(plan.ok, true, plan.explanation);
    const out = plan.actions.reduce((a, x) => reducer(a, x), s);
    return { plan, out };
  };

  test('the cast spends a 3rd-level slot and the action', () => {
    const { out } = run(world());
    assert.equal(out.lastCastResult?.ok, true, JSON.stringify(out.lastCastResult));
    assert.equal(out.entities.pc.spellSlotsUsed[3], 1, 'a DM\'s Fireball spent no slot');
    assert.equal(out.entities.pc.economy.action, true, 'and no action');
  });

  test('with the 3rd-level slots gone it spends a 4th - and the resolver rolls at 4th', () => {
    const s = world();
    const third = A.spellSlotsMaxFor(s.entities.pc)[3];
    s.entities.pc = { ...s.entities.pc, spellSlotsUsed: { 3: third } };
    const { plan, out } = run(s);
    assert.equal(plan.castAtLevel, 4);
    assert.equal(out.entities.pc.spellSlotsUsed[4], 1, 'the 4th-level slot was not the one spent');
    const rolled = resolverRun(plan.preset, out);
    assert.equal(diceIn(rolled.attack), 9, 'paid at 4th, rolled at another level');
  });

  test('with no slot left the cast is refused, and nothing is spent or resolved', () => {
    const s = world();
    const max = A.spellSlotsMaxFor(s.entities.pc);
    const all = Object.fromEntries(Object.keys(max).map(k => [k, max[k]]));
    s.entities.pc = { ...s.entities.pc, spellSlotsUsed: all };
    const plan = dmPlan(s);
    assert.equal(plan.ok, false, 'a caster with no slots was allowed to cast');
    assert.match(plan.explanation, /slot/);
    assert.equal(plan.actions, undefined, 'a refused cast still produced actions to dispatch');
  });

  test('the cast names no targets - the area\'s victims are the resolver\'s business', () => {
    const { plan } = run(world());
    assert.equal(plan.actions[0].request.targetIds, undefined);
  });
});
