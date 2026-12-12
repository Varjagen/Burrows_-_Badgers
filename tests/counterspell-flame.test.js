'use strict';
// v26.142, Spell 6e: Counterspell and Produce Flame (CONTRACT 11oh).
//
// The rules, checked against the SRD text. The library records are 2014
// records and are cast as written at both tables.
//   Counterspell   SRD 5.1, Spells, "Counterspell": a reaction "which you take
//                  when you see a creature within 60 feet of you casting a
//                  spell". "If the creature is casting a spell of 3rd level or
//                  lower, its spell fails and has no effect. If it is casting
//                  a spell of 4th level or higher, make an ability check using
//                  your spellcasting ability. The DC equals 10 + the spell's
//                  level." A higher slot stops a spell of the slot's level or
//                  lower. (SRD 5.2.1 rewrites it as a CON save; not this
//                  record.)
//   Produce Flame  SRD 5.1, Spells, "Produce Flame": the flame lasts 10
//                  minutes; "You can also attack with the flame, although
//                  doing so ends the spell. When you cast this spell, or as an
//                  action on a later turn, you can hurl the flame at a creature
//                  within 30 feet of you", a ranged spell attack for 1d8 fire
//                  (cantrip scaling).
// Every test runs under both rulesets, through the table's own context.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
const IDS = ['2014', '2024'];
const LIB = (name) => ({ ...A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name)), prepared: true });
const FOCUS = { id: 'f', name: 'Orb', type: 'focus', focus: 'arcane focus', equipped: true };
const SPRIG = { id: 's', name: 'Sprig', type: 'focus', focus: 'druidic focus', equipped: true };
const under = (st, fn) => get('withTableRules')(st, fn);
const face = (n) => () => (n - 1) / 20 + 0.001;
const lines = (before, after) => (after.chat || []).slice((before.chat || []).length).map(m => m.text);
const queued = (st) => [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean);

const world = (id, { m = {}, c = {}, combat = true, mx = 200 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  const wiz = (eid, name, type, extra) => ({ id: eid, name, type, class: 'Wizard', level: 9, classes: [{ class: 'Wizard', level: 9 }],
    stats: { int: 16, dex: 12 }, conditions: [], hp: { current: 40, max: 40 }, spellSlotsUsed: {}, items: [FOCUS],
    economy: A.baseEconomy(), speed: 30, ...extra });
  st.entities = {
    c: wiz('c', 'Wren', 'PC', { spellbook: [LIB('Magic Missile'), LIB('Fireball'), LIB('Cone of Cold'), LIB('Hold Person')], ...c }),
    m: wiz('m', 'Mage', 'Monster', { spellbook: [LIB('Counterspell')], ...m }),
    d: { id: 'd', name: 'Fern', type: 'PC', class: 'Druid', level: 5, classes: [{ class: 'Druid', level: 5 }], stats: { wis: 16 },
      conditions: [], hp: { current: 30, max: 30 }, spellSlotsUsed: {}, items: [SPRIG], economy: A.baseEconomy(), speed: 30,
      spellbook: [LIB('Produce Flame')] },
  };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0, visible: true },
    tm: { id: 'tm', entityId: 'm', mapId: 'm', x: mx, y: 0, visible: true },
    td: { id: 'td', entityId: 'd', mapId: 'm', x: 0, y: 100, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 'c' }, { entityId: 'd' }, { entityId: 'm' }], turn: 0, round: 1 }
    : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const spellOf = (st, who, name) => st.entities[who].spellbook.find(s => s.name === name);
const cast = (st, who, name, targetIds = [], extra = {}, rng = face(10)) => A.reducer(st, { type: 'SPELL_CAST',
  request: { casterId: who, spellId: spellOf(st, who, name).id, isDM: true, targetIds, ...extra }, rng });

describe('Counterspell: the casting waits for the GM', () => {
  test('a hostile creature that can counter is asked first, and nothing of the cast is spent yet', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'c', 'Magic Missile', ['m']);
      const p = st.pendingCounterspell;
      assert.ok(p, id);
      assert.deepEqual(J([p.casterId, p.reactorId, p.spellName, p.level]), ['c', 'm', 'Magic Missile', 1], id);
      assert.deepEqual(J(st.entities.c.spellSlotsUsed), {}, `${id}: no slot yet`);
      assert.equal(queued(st).length, 0, `${id}: no missiles yet`);
    }
  });
  test('nobody is asked: an ally, out of combat, no reaction, out of range, unseen, no slot, no counterspell', () => {
    for (const id of IDS) {
      const none = (st, why) => assert.equal(cast(st, 'c', 'Magic Missile', ['m']).pendingCounterspell || null, null, `${id}: ${why}`);
      none(world(id, { m: { type: 'PC' } }), 'an ally');
      none(world(id, { combat: false }), 'out of combat');
      none(world(id, { m: { economy: { ...A.baseEconomy(), reaction: true } } }), 'its reaction is spent');
      none(world(id, { mx: 700 }), '70 ft away');
      none(world(id, { m: { conditions: ['Blinded'] } }), 'it cannot see the caster');
      none(world(id, { m: { spellSlotsUsed: { 3: 3, 4: 3, 5: 1 } } }), 'no slot of 3rd level or higher');
      none(world(id, { m: { spellbook: [LIB('Magic Missile')] } }), 'no counterspell');
    }
  });
  test('countered at 3rd level: a spell of 3rd level or lower fails, what it cost is spent, and so is the reaction and slot', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'c', 'Hold Person', ['m']);
      const out = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: true });
      assert.equal(out.pendingCounterspell, null, id);
      assert.equal(out.entities.c.spellSlotsUsed['2'], 1, `${id}: Wren's slot is spent`);
      assert.equal(out.entities.c.concentratingOn || null, null, `${id}: a failed spell holds no concentration`);
      assert.equal(queued(out).length, 0, `${id}: no effect`);
      assert.equal(out.entities.m.spellSlotsUsed['3'], 1, `${id}: the Mage's slot`);
      assert.equal(A.canTakeReaction(out.entities.m), false, `${id}: and its reaction`);
      assert.ok(lines(st, out).some(t => /Mage casts Counterspell at level 3\. Wren's Hold Person fails and has no effect/.test(t)), JSON.stringify(lines(st, out)));
    }
  });
  test('let it be cast: the spell goes ahead, and the same creature is not asked again', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'c', 'Magic Missile', ['m']);
      const out = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: false });
      assert.equal(out.pendingCounterspell || null, null, id);
      assert.equal(out.entities.c.spellSlotsUsed['1'], 1, id);
      assert.ok(lines(st, out).some(t => /Wren casts Magic Missile/.test(t)), id);
      assert.equal(out.entities.m.spellSlotsUsed['3'] || 0, 0, `${id}: nothing spent by the Mage`);
    }
  });
  test('a spell above the slot needs the check against DC 10 + its level; a higher slot stops it outright', () => {
    for (const id of IDS) {
      const st = cast(world(id), 'c', 'Cone of Cold', [], { origin: { x: 100, y: 0 }, mapId: 'm' });
      assert.equal(st.pendingCounterspell.level, 5, id);
      const low = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: true, slotLevel: 3, rng: face(9) });
      assert.ok(lines(st, low).some(t => /INT check \d+ against DC 15, and Wren's Cone of Cold goes on/.test(t)), JSON.stringify(lines(st, low)));
      assert.equal(low.entities.c.spellSlotsUsed['5'], 1, `${id}: the cone was cast`);
      const high = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: true, slotLevel: 3, rng: face(19) });
      assert.ok(lines(st, high).some(t => /DC 15\. Wren's Cone of Cold fails/.test(t)), JSON.stringify(lines(st, high)));
      const slot5 = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: true, slotLevel: 5, rng: face(1) });
      assert.ok(lines(st, slot5).some(t => /at level 5\. Wren's Cone of Cold fails/.test(t)), JSON.stringify(lines(st, slot5)));
      assert.equal(slot5.entities.m.spellSlotsUsed['5'], 1, `${id}: paid with the 5th-level slot`);
    }
  });
  test('an area waits with the casting: resolved if it goes ahead, dropped if countered', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'c', 'Fireball', [], { origin: { x: 150, y: 0 }, mapId: 'm' });
      st = A.reducer(st, { type: 'AREA_RESOLVE_SET', pending: { casterId: 'c', spellId: 'x', center: { x: 150, y: 0 }, mapId: 'm' } });
      assert.equal(st.pendingAreaResolve || null, null, `${id}: not yet`);
      const ahead = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: false });
      assert.ok(ahead.pendingAreaResolve, `${id}: resolved once it goes ahead`);
      const stopped = A.reducer(st, { type: 'COUNTERSPELL_RESOLVE', accept: true });
      assert.equal(stopped.pendingAreaResolve || null, null, `${id}: dropped`);
    }
  });
  test('the caster\'s player is told it waits; nobody else is told anything; the GM sees the prompt', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'c', 'Magic Missile', ['m']);
      st = { ...st, claims: { p1: { pc: 'c', familiars: [] }, p2: { pc: 'd', familiars: [] } } };
      const mine = A.filterStateForPlayer(st, 'p1').pendingCounterspell;
      assert.deepEqual(J(mine), { id: st.pendingCounterspell.id, casterId: 'c', reactorId: 'm', spellName: 'Magic Missile', waiting: true }, id);
      assert.equal(A.filterStateForPlayer(st, 'p2').pendingCounterspell ?? null, null, id);
      const html = under(st, () => H.renderToString(get('CounterspellPrompt'), { state: st, dispatch: () => {} }));
      assert.match(html, /Wren<\/b> is casting <b>Magic Missile/);
      assert.match(html, />Counter it</);
      assert.match(html, /At level 3 the spell fails outright/);
    }
  });
});

describe('Produce Flame: held, then hurled', () => {
  const pf = (st) => spellOf(st, 'd', 'Produce Flame');
  const druidTurn = (id) => { const st = world(id, { m: { spellbook: [] } }); return { ...st, initiative: { ...st.initiative, turn: 1 } }; };
  test('casting it holds the flame and attacks nobody', () => {
    for (const id of IDS) {
      const st0 = druidTurn(id);
      const st = cast(st0, 'd', 'Produce Flame');
      const rec = (st.entities.d.tempEffects || []).find(t => t.heldSpell === 'Produce Flame');
      assert.ok(rec, id);
      assert.equal(rec.turnsLeft, 100, `${id}: 10 minutes`);
      assert.equal(queued(st).length, 0, id);
      assert.ok(lines(st0, st).some(t => /Fern holds Produce Flame/.test(t)), id);
    }
  });
  test('hurled in the turn it is cast, as part of the casting: a 30 ft ranged attack at the cantrip\'s dice, ending it', () => {
    for (const id of IDS) {
      let st = cast(druidTurn(id), 'd', 'Produce Flame');
      const m = A.castModesFor(st, { casterId: 'd', spell: pf(st) }).find(x => x.id === 'sustain');
      assert.equal(m.label, 'Hurl the flame', id);
      assert.equal(m.available, true, `${id}: though the action is spent`);
      const out = cast(st, 'd', 'Produce Flame', ['c'], { mode: 'sustain' });
      const atk = queued(out)[0];
      assert.ok(atk, id);
      // (a critical hit, rolled at random here, doubles the dice)
      assert.equal(atk.components[0].dice.length, atk.crit ? 4 : 2, `${id}: 2d8 at 5th level`);
      assert.ok(!(out.entities.d.tempEffects || []).some(t => t.heldSpell), `${id}: the spell ends`);
      assert.match(lines(st, out).join('\n'), /Fern hurls Produce Flame/);
    }
  });
  test('on a later turn it takes the action, once; with no flame held there is nothing to hurl', () => {
    for (const id of IDS) {
      let st = cast(druidTurn(id), 'd', 'Produce Flame');
      st = A.reducer(A.reducer(A.reducer(st, { type: 'INIT_ADVANCE' }), { type: 'INIT_ADVANCE' }), { type: 'INIT_ADVANCE' });
      assert.equal(st.initiative.turn, 1, id);
      const out = cast(st, 'd', 'Produce Flame', ['c'], { mode: 'sustain' });
      assert.equal(out.entities.d.economy.action, true, `${id}: the action`);
      assert.match(lines(st, out).join('\n'), /Fern uses an action and hurls Produce Flame/);
      const again = cast({ ...out, activeAttack: null, attackQueue: [], entities: { ...out.entities, d: { ...out.entities.d, economy: A.baseEconomy() } } },
        'd', 'Produce Flame', ['c'], { mode: 'sustain' });
      assert.equal(queued(again).length, 0, id);
      assert.match(lines(out, again).join('\n'), /not holding Produce Flame/);
    }
  });
  test('a client cannot make the hurl free or end some other effect', () => {
    for (const id of IDS) {
      let st = cast(druidTurn(id), 'd', 'Produce Flame');
      st = A.reducer(A.reducer(A.reducer(st, { type: 'INIT_ADVANCE' }), { type: 'INIT_ADVANCE' }), { type: 'INIT_ADVANCE' });
      const keep = { id: 'keep', name: 'Bless', condition: '', turnsLeft: 5 };
      st = { ...st, entities: { ...st.entities, d: { ...st.entities.d, tempEffects: [...st.entities.d.tempEffects, keep] } } };
      const out = cast(st, 'd', 'Produce Flame', ['c'], { mode: 'sustain', sustainFree: true, endsHeld: 'keep' });
      assert.equal(out.entities.d.economy.action, true, `${id}: still the action`);
      assert.ok(out.entities.d.tempEffects.some(t => t.id === 'keep'), id);
      // and a plain casting cannot carry them either
      const fresh = { ...st, entities: { ...st.entities, d: { ...st.entities.d, economy: A.baseEconomy(),
        tempEffects: [keep] } } };
      const plain = cast(fresh, 'd', 'Produce Flame', [], { sustain: true, sustainFree: true, endsHeld: 'keep' });
      assert.equal(plain.entities.d.economy.action, true, `${id}: the casting's action`);
      assert.ok(plain.entities.d.tempEffects.some(t => t.id === 'keep'), id);
      // nor a continuation of the held casting: only the hurl sets them
      const rec = st.entities.d.tempEffects.find(t => t.heldSpell);
      const cont = A.prepareSpellCast(st, { casterId: 'd', spellId: pf(st).id, isDM: true, transactionId: rec.instanceId,
        part: 'p9', targetIds: ['c'], sustain: true, sustainFree: true, endsHeld: 'keep' });
      assert.equal(cont.ok, true, id);
      assert.deepEqual(J([cont.plan.sustainFree || false, cont.plan.endsHeld || null]), [false, null], id);
    }
  });
  test('only within 30 ft; the panel and the map take a creature for the hurl', () => {
    for (const id of IDS) {
      let st = cast(druidTurn(id), 'd', 'Produce Flame');
      st = { ...st, tokens: { ...st.tokens, tc: { ...st.tokens.tc, x: 400, y: 100 } } };
      const far = cast(st, 'd', 'Produce Flame', ['c'], { mode: 'sustain' });
      assert.equal(queued(far).length, 0, `${id}: 40 ft`);
      const form = A.castFormFor(pf(st), 'sustain');
      assert.equal(form.targetType, 'creature', id);
      assert.equal(form.range, 30, id);
      assert.equal(A.castFormFor({ ...pf(st), range: 0, heldAction: { ...pf(st).heldAction, rangeFt: 60 } }, 'sustain').range, 60, `${id}: the held range`);
      const ctx = under(st, () => A.targetingContextForWorkflow(st, { flow: 'cast', props: { spell: pf(st) }, castMode: 'sustain' }, { actorId: 'd' }));
      assert.equal(ctx.maxTargets, 1, id);
      assert.ok(ctx.targetKinds.includes('creature'), id);
    }
  });
  test('casting it again replaces the flame held', () => {
    for (const id of IDS) {
      let st = cast(druidTurn(id), 'd', 'Produce Flame');
      st = { ...st, entities: { ...st.entities, d: { ...st.entities.d, economy: A.baseEconomy() } } };
      st = cast(st, 'd', 'Produce Flame');
      assert.equal(st.entities.d.tempEffects.filter(t => t.heldSpell).length, 1, id);
    }
  });
});
