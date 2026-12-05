'use strict';
// ============================================================================
// ONE SPELL RESOLVER (v26.104, CONTRACT 11mv)
// ----------------------------------------------------------------------------
// The rules engine's targeted cast and the GM's area screen each built the
// list of creatures a cast reaches and each creature's roll. Both now ask
// `resolveSpell`, and the creatures an area reaches with no roll are applied
// by the reducer (`SPELL_DIRECT_APPLY`), not by the screen.
//
// No behaviour changes in this release, so most of these compare the new
// route with the steps the old one took, under the same dice.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./load-app.js');
const HR = require('./load-app-render.js').loadRender();

// every name from the rendered app, so state built by one reducer is read by
// the same copy of the code
const A = new Proxy({}, { get: (_, k) => HR.get(k) });
const { reducer, PX_PER_FOOT } = A;
const get = (n) => HR.get(n);
const ft = (n) => n * PX_PER_FOOT;

// a fixed sequence of dice, repeated
const seeded = (seed = 7) => {
  let x = seed;
  return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; };
};
const withRandom = (rng, fn) => {
  const real = Math.random;
  Math.random = rng;
  try { return fn(); } finally { Math.random = real; }
};

const S = (n, o = {}) => {
  const sp = A.STANDARD_SPELLS.find(x => x.name === n);
  assert.ok(sp, `no such spell: ${n}`);
  return { ...sp, prepared: true, ...o };
};
const PC = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 9,
  class: 'Wizard', classes: [{ class: 'Wizard', level: 9 }],
  stats: { str: 10, dex: 14, con: 14, int: 12, wis: 18, cha: 10 },
  hp: { current: 40, max: 50 }, ac: 12, speeds: { walk: 30 }, skillProfs: {},
  items: [{ id: 'f', name: 'Component Pouch', equipped: true, isFocus: true }],
  weapons: [], spellSlotsUsed: {},
  spellbook: [S('Fireball'), S('Mass Cure Wounds'), S('Cure Wounds'), S('Healing Word'), S('Sleep')],
  size: 'Medium', economy: { action: false, bonus: false, reaction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
const MON = (id, name, hp = 30) => ({ id, name, type: 'Monster', conditions: [],
  stats: { str: 12, dex: 12, con: 12, int: 8, wis: 8, cha: 8 },
  hp: { current: hp, max: 30 }, ac: 13, speeds: { walk: 30 }, skillProfs: {},
  items: [], weapons: [], spellbook: [], economy: {}, level: 2 });
const world = () => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright', w: ft(800), h: ft(800) } },
  entities: { pc: PC(), a: MON('a', 'Goblin A', 12), b: MON('b', 'Goblin B', 20), far: MON('far', 'Far Goblin') },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: ft(30), y: 0 },
    tb: { id: 'tb', entityId: 'b', mapId: 'm', x: ft(35), y: ft(5) },
    tf: { id: 'tf', entityId: 'far', mapId: 'm', x: ft(300), y: 0 },
  },
  claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } },
  chat: [], blockZones: {}, rollModifiers: [], terrainZones: {},
  initiative: { active: true, entries: [], turn: 0, round: 1 },
  pendingAreaResolve: null,
});
// everything that is not the rules' answer: generated ids and clock times
const strip = (v) => JSON.parse(JSON.stringify(v, (k, x) =>
  (k === 'id' || k === 'startedTs' || k === 'ts' || k === 'castTx') ? undefined : x));

// ============================================================================
describe('resolveSpell finds an area\'s creatures as the screen did', () => {
  // the screen's own loop before v26.104, kept here as the reference
  const before = (st, spell, center) => {
    const caster = st.entities.pc;
    const dc = A.spellSaveDcOf(caster);
    const onMap = Object.values(st.tokens).filter(t => t.mapId === 'm');
    const caught = [], covered = [];
    for (const t of A.tokensInSpellArea(spell, center, onMap, 0, { state: st, casterId: 'pc' })) {
      (A.areaTokenShielded(st, 'm', center, t).blocked ? covered : caught).push(t);
    }
    return {
      shielded: covered.map(t => ({ tokenId: t.id, name: st.entities[t.entityId]?.name || '?' })),
      proposals: caught.map(t => {
        const ent = st.entities[t.entityId];
        const res = A.buildSpellTargetAttack(spell, caster, ent, dc);
        return { tokenId: t.id, entityId: t.entityId, name: ent.name, res };
      }),
    };
  };
  const center = { x: ft(30), y: 0 };

  test('the same creatures, the same rolls, under the same dice', () => {
    const st = world();
    const spell = S('Fireball');
    const old = withRandom(seeded(3), () => before(st, spell, center));
    const now = withRandom(seeded(3), () => A.resolveSpell(st, { casterId: 'pc', spell, area: { center, angle: 0, mapId: 'm' } }));
    assert.deepEqual(strip(now), strip(old));
    assert.deepEqual(plain(now.proposals.map(p => p.entityId)).sort(), ['a', 'b']);
    assert.ok(!now.proposals.some(p => p.entityId === 'far'), 'a creature 300 ft away was caught');
  });

  test('a creature behind a wall is shielded, not a target', () => {
    const st = world();
    // a wall between the burst and Goblin B
    st.blockZones = { m: [{ id: 'w', x: ft(32), y: ft(-30), w: ft(1), h: ft(60) }] };
    const spell = S('Fireball');
    const at = { x: ft(25), y: 0 };
    const old = withRandom(seeded(5), () => before(st, spell, at));
    const now = withRandom(seeded(5), () => A.resolveSpell(st, { casterId: 'pc', spell, area: { center: at, angle: 0, mapId: 'm' } }));
    assert.deepEqual(plain(now.shielded.map(x => x.name)), ['Goblin B'], 'the wall shields nobody, so this proves nothing');
    assert.deepEqual(strip(now), strip(old));
  });

  test('every attack carries the cast it belongs to', () => {
    const now = A.resolveSpell(world(), { casterId: 'pc', spell: S('Fireball'), castTx: 'cast_1',
      area: { center, angle: 0, mapId: 'm' } });
    assert.ok(now.proposals.length > 0);
    for (const p of now.proposals) assert.equal(p.res.attack.castTx, 'cast_1');
  });

  test('the dice are the scaled spell\'s, the shape the placed spell\'s', () => {
    const st = world();
    const spell = S('Fireball');
    const scaled = A.scaleSpell(spell, { slotLevel: 5, casterLevel: 9 });
    const now = A.resolveSpell(st, { casterId: 'pc', spell, scaledSpell: scaled, area: { center, angle: 0, mapId: 'm' } });
    const dice = now.proposals[0].res.attack.components.reduce((n, c) => n + c.dice.length, 0);
    assert.equal(dice, 10, 'an upcast Fireball rolled its base dice');
  });
});

// ============================================================================
describe('resolveSpell for chosen creatures', () => {
  test('a target that has left is skipped, the rest kept in order', () => {
    const now = A.resolveSpell(world(), { casterId: 'pc', spell: S('Cure Wounds'), targetIds: ['b', 'gone', 'a'] });
    assert.deepEqual(plain(now.proposals.map(p => p.entityId)), ['b', 'a']);
    assert.deepEqual(plain(now.shielded), []);
  });
  test('no caster, nothing proposed', () => {
    const now = A.resolveSpell(world(), { casterId: 'nobody', spell: S('Cure Wounds'), targetIds: ['a'] });
    assert.deepEqual(plain(now), { proposals: [], shielded: [] });
  });
  test('the targeted cast resolves through it', () => {
    // Healing Word on a goblin: a heal with no roll, applied by the reducer
    const st = world();
    st.entities.pc = { ...st.entities.pc, class: 'Cleric', classes: [{ class: 'Cleric', level: 9 }] };
    const out = reducer(st, { type: 'SPELL_CAST', request: { casterId: 'pc', spellId: 'Healing Word', isDM: true, targetIds: ['a'] } });
    assert.equal(out.lastCastResult.ok, true, out.lastCastResult.explanation);
    assert.ok(out.entities.a.hp.current > 12, 'the cast healed nobody');
  });
});

// ============================================================================
describe('A creature reached with no roll is applied by the rules engine', () => {
  // the three steps the screen dispatched itself before v26.104
  const oldSteps = (st, spell, entityId, d) => {
    let out = st;
    if (d.heal) out = reducer(out, { type: 'ENTITY_HP_ADJUST', id: entityId, delta: d.heal });
    if (d.condition) {
      for (const a of A.spellConditionActions(spell, st.entities[entityId], d.condition, { state: st, sourceId: 'pc' })) out = reducer(out, a);
    }
    if (!d.condition && (d.speedDelta || d.attackAdv === 'adv' || d.attackAdv === 'disadv' || d.saveAdv === 'adv' || d.saveAdv === 'disadv')) {
      const ent = st.entities[entityId];
      const rec = A.statusEffectRecord(d.spellName, { turns: d.turns, speedDelta: d.speedDelta, attackAdv: d.attackAdv, saveAdv: d.saveAdv });
      if (rec) out = reducer(out, { type: 'ENTITY_PATCH', id: entityId, patch: { tempEffects: [...(ent.tempEffects || []), rec] } });
    }
    return out;
  };
  const newStep = (st, spell, entityId, d) =>
    reducer(st, { type: 'SPELL_DIRECT_APPLY', entityId, direct: d, spell, casterId: 'pc' });
  const same = (spell, d, entityId = 'a') => {
    const st = world();
    assert.deepEqual(strip(newStep(st, spell, entityId, d).entities), strip(oldSteps(st, spell, entityId, d).entities));
  };

  test('a heal', () => same(S('Mass Cure Wounds'), { heal: 9, spellName: 'Mass Cure Wounds' }));
  test('an unavoidable condition, with its timed record', () => same(S('Sleep'), { condition: 'Unconscious', spellName: 'Sleep', turns: 10 }));
  test('a speed change and a disadvantage', () => same({ name: 'Mire', effect: { on: true, turns: 2 } },
    { speedDelta: -10, attackAdv: 'disadv', saveAdv: 'none', turns: 2, spellName: 'Mire' }));
  test('and it changes something, so the comparisons above are not empty', () => {
    const st = world();
    const out = newStep(st, S('Mass Cure Wounds'), 'a', { heal: 9 });
    assert.equal(out.entities.a.hp.current, 21);
    const slow = newStep(st, { name: 'Mire', effect: { on: true, turns: 2 } }, 'a', { speedDelta: -10, turns: 2, spellName: 'Mire' });
    assert.equal(slow.entities.a.tempEffects.length, 1);
  });
  test('a creature that is gone changes nothing', () => {
    const st = world();
    assert.equal(newStep(st, S('Mass Cure Wounds'), 'gone', { heal: 9 }), st);
  });
});

// ============================================================================
describe('The GM\'s area screen proposes and the engine applies', () => {
  const label = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(label).join(' ');
  };
  const run = (preset, st = world(), rng = seeded(11)) => {
    const dispatched = [];
    let rows = [];
    withRandom(rng, () => HR.withFakeTimers(() => {
      const tree = HR.renderTree(get('SpellAreaResolver'), { state: st, dispatch: (a) => dispatched.push(a),
        preset, onClose: () => {}, toast: () => {} });
      rows = tree.root.findAll(n => n.props?.className && /\bspell-res-row\b/.test(n.props.className), { deep: true })
        .map(r => label(r).replace(/\s+/g, ' ').trim());
      const go = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => /Resolve with rolls/.test(label(b)));
      if (go) HR.act(() => { go.props.onClick(); });
      tree.unmount();
    }));
    return { dispatched, rows };
  };

  test('a heal in an area is sent to the engine, not written by the screen', () => {
    const { dispatched } = run({ casterId: 'pc', spellId: 'Mass Cure Wounds', center: { x: ft(30), y: 0 }, angle: 0, mapId: 'm' });
    const direct = dispatched.filter(a => a.type === 'SPELL_DIRECT_APPLY');
    assert.ok(direct.length >= 2, `expected a heal per creature: ${dispatched.map(a => a.type).join(', ')}`);
    assert.ok(direct.every(a => a.direct.heal > 0));
    assert.equal(dispatched.some(a => a.type === 'ENTITY_HP_ADJUST' || a.type === 'ENTITY_TOGGLE_CONDITION'
      || a.type === 'TEMP_EFFECT_ADD' || a.type === 'ENTITY_PATCH'), false, 'the screen still writes creatures itself');
  });

  test('a player\'s area cast and the GM\'s give the same result for the same inputs', () => {
    // the player's: through the host's intent adjudication
    const placement = A.areaPlacementAt(A.makeAreaPlacement({ casterId: 'pc', shape: 'sphere', sizeFt: 20,
      rangeFt: 150, sourceName: 'Fireball', mapId: 'm' }), { x: ft(30), y: 0 });
    const r = A.adjudicateIntent(world(), A.makePlayerIntent({ actorId: 'pc', userId: 'p1', action: 'spell',
      options: { kind: 'area', spellId: 'Fireball', castLevel: 3, mode: 'normal', slotId: 'slot:3', placement, clientAffected: [] } }),
    { isDM: false, actorPeerId: 'p1' });
    let pst = world();
    for (const a of r.apply) pst = reducer(pst, a);
    assert.ok(pst.pendingAreaResolve, r.result?.explanation);
    const playerPreset = { ...get('areaResolvePresetFrom')(pst.pendingAreaResolve), auto: false };
    // the GM's: through the aiming banner's plan, at the host's centre
    const plan = get('dmAreaCastPlan')(world(), { casterId: 'pc', spellId: 'Fireball',
      center: pst.pendingAreaResolve.center, angle: pst.pendingAreaResolve.angle, mapId: 'm' });
    assert.equal(plan.ok, true, plan.explanation);
    let gst = world();
    for (const a of plan.actions) gst = reducer(gst, a);
    const gmPreset = { ...plan.preset, castAtLevel: playerPreset.castAtLevel };
    const p = run(playerPreset, pst, seeded(19));
    const g = run(gmPreset, gst, seeded(19));
    assert.deepEqual(g.rows, p.rows);
    const atk = (x) => strip(x.dispatched.find(a => a.type === 'ATTACK_SET')?.attack || null);
    assert.ok(atk(p), 'the player\'s cast started no roll');
    assert.deepEqual(atk(g), atk(p));
  });
});
