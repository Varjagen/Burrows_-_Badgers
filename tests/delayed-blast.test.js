'use strict';
// v26.139, Spell 6b: Delayed Blast Fireball is held as a bead (CONTRACT 11oe).
//
// SRD 5.1, Spells, "Delayed Blast Fireball", and SRD 5.2.1, Spells, "Delayed
// Blast Fireball", agree: a 20-foot-radius sphere, 12d6 Fire (1d6 more per
// slot above 7th), DEX save for half; concentration up to 1 minute; the
// damage increases by 1d6 whenever the caster's turn ends and the spell has
// not ended; when the spell ends the bead explodes. A creature touching the
// bead and failing a DEX save ends the spell. Neither text caps the growth.
// Every test runs under both rulesets.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const face = (n) => () => (n - 1) / 20 + 0.001;
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), prepared: true });
const FOCUS = { id: 'f', name: 'Orb', type: 'focus', focus: 'arcane focus', equipped: true };
const PX = A.PX_PER_FOOT;

const world = (id) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  const mob = (eid, name) => ({ id: eid, name, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 200, max: 200 }, ac: 12,
    stats: { dex: 10 }, economy: A.baseEconomy() });
  st.entities = {
    c: { id: 'c', name: 'Wren', type: 'PC', class: 'Wizard', level: 13, classes: [{ class: 'Wizard', level: 13 }],
      stats: { int: 18, dex: 12 }, conditions: [], hp: { current: 60, max: 60 }, spellSlotsUsed: {}, items: [FOCUS],
      economy: A.baseEconomy(), spellbook: [LIB('Delayed Blast Fireball')] },
    a: mob('a', 'Orc A'), b: mob('b', 'Orc B'), far: mob('far', 'Orc Far'),
  };
  // the bead goes 100 ft east of the caster; A and B within 20 ft of it, Far 60 ft away
  st.tokens = {
    tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 100 * PX, y: 0 },
    tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 110 * PX, y: 5 * PX },
    tf: { id: 'tf', entityId: 'far', mapId: 'm', x: 160 * PX, y: 0 },
  };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'c' }, { entityId: 'a' }], turn: 0, round: 1 };
  return st;
};
const under = (st, fn) => get('withTableRules')(st, fn);
const ORIGIN = { x: 100 * PX, y: 0 };
const castBead = (st, extra = {}) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: st.entities.c.spellbook[0].id,
  isDM: true, origin: ORIGIN, mapId: 'm', ...extra } });
const bead = (st) => (st.scheduledEffects || []).find(e => e.customResolution === 'delayed-blast-fireball');
const lines = (st) => (st.chat || []).map(m => m.text);

describe('the cast holds the bead', () => {
  test('cast at a point: a bead of 12d6 at that point, DC the caster\'s, and nothing rolled yet', () => {
    for (const id of IDS) {
      const out = castBead(world(id));
      assert.equal(out.lastCastResult.ok, true, id);
      const b = bead(out);
      assert.ok(b, `${id}: a bead is held`);
      assert.deepEqual(J(b.origin), ORIGIN, id);
      assert.deepEqual(J(b.damage), { count: 12, sides: 6, flat: 0, type: 'Fire' }, id);
      assert.equal(b.save.dc, under(out, () => A.spellSaveDcOf(out.entities.c)), id);
      assert.equal(b.radiusFt, 20, id);
      assert.equal(b.instanceId, out.entities.c.concentrationInstanceId, `${id}: the concentration holds it`);
      assert.equal(out.entities.c.concentratingOn, 'Delayed Blast Fireball', id);
      assert.equal(b.rules, id, `${id}: the edition stamp`);
      assert.equal(out.entities.a.hp.current, 200, `${id}: nobody burns yet`);
      assert.ok(!out.activeAttack && !out.pendingAreaResolve, id);
      assert.match(lines(out).join('\n'), /A bead of fire waits where Wren aimed it: 12d6 Fire, 20 ft radius/, id);
      assert.equal(out.entities.c.spellSlotsUsed[7], 1, `${id}: the slot is spent`);
    }
  });
  test('cast with a 9th-level slot: 14d6', () => {
    for (const id of IDS) {
      const st = world(id);
      st.entities.c = { ...st.entities.c, level: 17, classes: [{ class: 'Wizard', level: 17 }] };
      const out = castBead(st, { castAtLevel: 9 });
      assert.equal(out.lastCastResult.ok, true, `${id}: ${out.lastCastResult.explanation || ''}`);
      assert.equal(bead(out).damage.count, 14, id);
    }
  });
  test('neither GM nor player area cast opens the area resolver for it', () => {
    for (const id of IDS) {
      const st = world(id);
      const plan = under(st, () => A.dmAreaCastPlan(st, { casterId: 'c', spellId: st.entities.c.spellbook[0].id, center: ORIGIN, mapId: 'm' }));
      assert.equal(plan.ok, true, id);
      assert.equal(plan.preset, null, `${id}: no resolver`);
      assert.equal(A.spellResolvesLater(st.entities.c.spellbook[0]), true);
      assert.equal(A.spellResolvesLater(LIB('Fireball')), false, 'Fireball resolves at once');
    }
  });
});

describe('it grows as the caster\'s turn ends', () => {
  test('+1d6 at the end of the caster\'s turn, not at the end of anyone else\'s', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      st = A.reducer(st, { type: 'INIT_ADVANCE' });       // Wren's turn ends
      assert.equal(bead(st).damage.count, 13, id);
      assert.match(lines(st).join('\n'), /swells to 13d6/, id);
      st = A.reducer(st, { type: 'INIT_ADVANCE' });       // the orc's turn ends
      assert.equal(bead(st).damage.count, 13, `${id}: not on the orc's turn`);
      st = A.reducer(st, { type: 'INIT_ADVANCE' });
      assert.equal(bead(st).damage.count, 14, id);
    }
  });
});

describe('it bursts when the spell ends', () => {
  test('concentration ends: one roll, every creature in the sphere where the bead is, half on a save', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      // A fails (d20 1), B... every roll uses the same rng face: all fail
      st = A.reducer(st, { type: 'CONCENTRATION_DROP', casterId: 'c' });
      const tookA = 200 - st.entities.a.hp.current;
      const tookB = 200 - st.entities.b.hp.current;
      assert.ok(tookA >= 12 && tookA <= 72, `${id}: A burned (${tookA})`);
      const line = lines(st).find(t => /The bead detonates for 12d6: \d+ Fire \(the spell ends\)/.test(t));
      assert.ok(line, `${id}: logged with its total`);
      const total = Number(line.match(/: (\d+) Fire/)[1]);
      for (const took of [tookA, tookB]) assert.ok(took === total || took === Math.floor(total / 2), `${id}: one roll, whole or half (${took} of ${total})`);
      assert.equal(st.entities.far.hp.current, 200, `${id}: outside the sphere`);
      assert.equal(st.entities.c.hp.current, 60, `${id}: the caster, 100 ft away`);
      assert.equal(bead(st), undefined, `${id}: spent`);
    }
  });
  test('a creature that walked in after the cast is caught; one that left is not', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      st = { ...st, tokens: { ...st.tokens, tf: { ...st.tokens.tf, x: 105 * PX }, ta: { ...st.tokens.ta, x: 200 * PX } } };
      st = A.reducer(st, { type: 'CONCENTRATION_DROP', casterId: 'c' });
      assert.ok(st.entities.far.hp.current < 200, `${id}: walked in`);
      assert.equal(st.entities.a.hp.current, 200, `${id}: walked out`);
    }
  });
  test('the GM\'s Detonate bursts it and ends the caster\'s concentration', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      st = A.reducer(st, { type: 'SPELL_DELAYED_BLAST_DETONATE', effectId: bead(st).id, reason: 'detonated by the GM' });
      assert.ok(st.entities.a.hp.current < 200, id);
      assert.equal(bead(st), undefined, id);
      assert.equal(st.entities.c.concentratingOn, null, `${id}: the spell is over`);
      assert.equal(lines(st).filter(t => /detonates/.test(t)).length, 1, `${id}: once`);
    }
  });
  test('the grown bead bursts with its grown dice', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      st = A.reducer(st, { type: 'INIT_ADVANCE' });
      st = A.reducer(st, { type: 'SPELL_DELAYED_BLAST_DETONATE', effectId: bead(st).id, average: true });
      assert.match(lines(st).join('\n'), /detonates for 13d6: 45 Fire/, id);
    }
  });
});

describe('the door', () => {
  test('the Hazards panel lists the bead with Grow, Detonate and End', () => {
    for (const id of IDS) {
      const st = castBead(world(id));
      const html = under(st, () => H.renderToString(get('HazardsPanel'), { state: st, dispatch: () => {}, onClose: () => {} }));
      assert.match(html, /Delayed Blast Fireball/, id);
      assert.match(html, /aria-label="Grow Delayed Blast Fireball"/, id);
      assert.match(html, /aria-label="Detonate Delayed Blast Fireball now"/, id);
    }
  });
  test('the spell text says what is automated and what is the GM\'s', () => {
    const t = A.STANDARD_SPELLS.find(s => s.name === 'Delayed Blast Fireball').effects.find(e => e.kind === 'text').text;
    assert.match(t, /bursts when the spell ends; the GM detonates it early/);
    assert.doesNotMatch(t, /24/);
    assert.equal(get('SPELL_TEXT_FIELDS').delayedBlast(LIB('Delayed Blast Fireball').delayedBlast), t);
  });
});

describe('the caster\'s sheet', () => {
  test('lists the held bead with a Detonate for the GM, and its size', () => {
    for (const id of IDS) {
      const st = castBead(world(id));
      const rows = under(st, () => A.activeEffectRows(st.entities.c, st));
      const r = rows.find(x => x.kind === 'bead');
      assert.ok(r, id);
      assert.equal(r.verb, 'Detonate', id);
      assert.equal(r.detail, '12d6 Fire, grows each turn', id);
      assert.equal(A.effectDurationLabel(r.source), 'concentration', id);
      assert.ok(!under(st, () => A.activeEffectRows(st.entities.a, st)).some(x => x.kind === 'bead'), `${id}: not on anyone else`);
    }
  });
});

describe('a caster caught in its own burst', () => {
  test('burns, and makes no concentration save for the spell that just ended', () => {
    for (const id of IDS) {
      let st = castBead(world(id));
      st = { ...st, tokens: { ...st.tokens, tc: { ...st.tokens.tc, x: 95 * PX } } };
      st = A.reducer(st, { type: 'SPELL_DELAYED_BLAST_DETONATE', effectId: bead(st).id, reason: 'detonated by the GM' });
      assert.ok(st.entities.c.hp.current < 60, `${id}: caught`);
      assert.equal(st.entities.c.concentratingOn, null, id);
      assert.ok(!lines(st).some(t => /holds concentration|loses concentration|Concentration/.test(t) && /Wren/.test(t) && !/detonates/.test(t)), `${id}: ${lines(st).slice(-4).join(' / ')}`);
    }
  });
});
