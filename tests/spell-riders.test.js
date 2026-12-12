'use strict';
// v26.140, Spell 6c: a held spell's repeat attack and spell riders (CONTRACT 11of).
//
// The rules, checked against the SRD text. Every spell record in the library
// is a 2014 record and is cast as written at both tables, so the SRD 5.1 text
// governs; SRD 5.2.1 is cited where it agrees.
//   Vampiric Touch   SRD 5.1, Spells, "Vampiric Touch": "Until the spell ends,
//                    you can make the attack again on each of your turns as an
//                    action." SRD 5.2.1 the same, "as a Magic action".
//   Shocking Grasp   SRD 5.1, Spells, "Shocking Grasp": on a hit "it can't
//                    take reactions until the start of its next turn".
//   Disintegrate     SRD 5.1, Spells, "Disintegrate": "The target is
//                    disintegrated if this damage leaves it with 0 hit
//                    points"; only true resurrection or wish restores it.
//                    SRD 5.2.1 the same ("turned to gray dust").
//   Finger of Death  SRD 5.1, Spells, "Finger of Death": "A humanoid killed by
//                    this spell rises at the start of your next turn as a
//                    zombie that is permanently under your command". SRD 5.2.1
//                    the same. The Zombie is SRD 5.1's stat block.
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
const under = (st, fn) => get('withTableRules')(st, fn);

const world = (id, { c = {}, o = {}, combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = {
    c: { id: 'c', name: 'Wren', type: 'PC', class: 'Wizard', level: 17, classes: [{ class: 'Wizard', level: 17 }],
      stats: { int: 18, dex: 12 }, conditions: [], hp: { current: 10, max: 60 }, spellSlotsUsed: {}, items: [FOCUS],
      economy: A.baseEconomy(), speed: 30,
      spellbook: [LIB('Vampiric Touch'), LIB('Shocking Grasp'), LIB('Disintegrate'), LIB('Finger of Death'), LIB('Shield')], ...c },
    o: { id: 'o', name: 'Bandit', type: 'NPC', creatureType: 'humanoid', conditions: [], hp: { current: 30, max: 30 }, ac: 5,
      stats: { dex: 10, con: 10 }, economy: A.baseEconomy(), speed: 30, ...o },
  };
  st.tokens = { tc: { id: 'tc', entityId: 'c', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 'c' }, { entityId: 'o' }], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const spellOf = (st, name) => st.entities.c.spellbook.find(s => s.name === name);
const cast = (st, name, extra = {}) => A.reducer(st, { type: 'SPELL_CAST',
  request: { casterId: 'c', spellId: spellOf(st, name).id, isDM: true, targetIds: ['o'], ...extra }, rng: () => 0.9 });
const advance = (st) => A.reducer(st, { type: 'INIT_ADVANCE' });
const lastLine = (st) => (st.chat || []).slice(-1)[0]?.text || '';
const queued = (st) => [st.activeAttack, ...(st.attackQueue || [])].filter(Boolean);
// the cinematic's apply, as AttackCinematicLayer's onApply dispatches it
const applyHit = (st, atk, dmg) => {
  let out = A.reducer(st, { type: 'ENTITY_HP_ADJUST', id: atk.targetId, delta: -dmg });
  return A.reducer(out, { type: 'SPELL_RIDERS_APPLY', targetId: atk.targetId, casterId: atk.attackerId,
    riders: atk.riders, spellName: atk.attackName, landed: A.spellAttackLanded(atk), dealt: dmg });
};

// Vampiric Touch cast on Wren's turn, then round 2 back on Wren's turn
const touchHeld = (id, opts) => {
  let st = cast(world(id, opts), 'Vampiric Touch');
  st = { ...st, activeAttack: null, attackQueue: [] };
  return advance(advance(st));
};

describe('Vampiric Touch: the attack again, as an action, with no slot', () => {
  test('the cast panel offers it only while concentrating on the spell, and only with the action unspent', () => {
    for (const id of IDS) {
      const fresh = world(id);
      const modes = (st) => A.castModesFor(st, { casterId: 'c', spell: spellOf(st, 'Vampiric Touch') });
      assert.deepEqual(J(modes(fresh).map(m => m.id)), ['normal'], `${id}: nothing held, nothing to repeat`);
      let st = cast(fresh, 'Vampiric Touch');
      const now = modes(st).find(m => m.id === 'sustain');
      assert.equal(now.available, false, `${id}: the cast spent this turn's action`);
      assert.match(now.note, /action is already used/);
      st = touchHeld(id);
      const later = modes(st).find(m => m.id === 'sustain');
      assert.equal(later.available, true, `${id}: a later turn`);
      assert.equal(later.usesSlot, false);
      assert.deepEqual(J(A.castModesFor(st, { casterId: 'c', spell: spellOf(st, 'Shocking Grasp') }).map(m => m.id)), ['normal'],
        `${id}: another spell is not held`);
    }
  });
  test('it spends the action, no slot, keeps the concentration, and attacks with the drain at the cast level', () => {
    for (const id of IDS) {
      const st = touchHeld(id, { c: { spellSlotsUsed: {} } });
      const slots = J(st.entities.c.spellSlotsUsed);
      const inst = st.entities.c.concentrationInstanceId;
      const out = cast(st, 'Vampiric Touch', { mode: 'sustain', castAtLevel: 5 });
      assert.deepEqual(J(out.entities.c.spellSlotsUsed), slots, `${id}: no slot`);
      assert.equal(out.entities.c.economy.action, true, `${id}: the action`);
      assert.equal(out.entities.c.concentratingOn, 'Vampiric Touch', `${id}: still held`);
      assert.equal(out.entities.c.concentrationInstanceId, inst, `${id}: the same cast`);
      const atk = queued(out)[0];
      assert.ok(atk, `${id}: an attack is queued`);
      assert.equal(atk.drainToCasterId, 'c', `${id}: the caster still drinks half`);
      assert.equal(atk.castTx, inst, `${id}: as a part of the held cast`);
      assert.match(lastLine(out), /uses an action to attack again with Vampiric Touch/);
      assert.ok(!(out.chat || []).slice((st.chat || []).length).some(m => /casts Vampiric Touch/.test(m.text)), `${id}: not logged as a cast`);
    }
  });
  test('once a turn: a second repeat in the same turn is refused, and so is a repeat with no spell held', () => {
    for (const id of IDS) {
      const once = cast(touchHeld(id), 'Vampiric Touch', { mode: 'sustain' });
      const twice = cast({ ...once, activeAttack: null, attackQueue: [] }, 'Vampiric Touch', { mode: 'sustain' });
      assert.equal(queued(twice).length, 0, `${id}: no second attack`);
      assert.match(lastLine(twice), /action is already used/);
      const none = cast(world(id), 'Vampiric Touch', { mode: 'sustain' });
      assert.equal(none.entities.c.concentratingOn || null, null, `${id}: nothing started`);
      assert.match(lastLine(none), /not concentrating on Vampiric Touch/);
    }
  });
  test('the player\'s own view, which has no real instance id, still offers it from its caster\'s transactions', () => {
    for (const id of IDS) {
      const st = touchHeld(id);
      // the player's own load stamps a placeholder instance id
      const view = { ...st, entities: { ...st.entities, c: { ...st.entities.c, concentrationInstanceId: 'inst_legacy_c' } } };
      const m = A.castModesFor(view, { casterId: 'c', spell: spellOf(st, 'Vampiric Touch') }).find(x => x.id === 'sustain');
      assert.equal(m && m.available, true, id);
      const r = under(view, () => A.castReview(view, { casterId: 'c', spell: spellOf(st, 'Vampiric Touch'), mode: 'sustain' }));
      assert.equal(r.level, 3, id);
      // and the host does not take a request on that basis alone
      const out = cast(view, 'Vampiric Touch', { mode: 'sustain' });
      assert.equal(queued(out).length, 0, `${id}: the host needs its own record`);
    }
  });
  test('an Action Surge action pays for it', () => {
    for (const id of IDS) {
      let st = touchHeld(id);
      st = { ...st, entities: { ...st.entities, c: { ...st.entities.c, extraActions: 1,
        economy: { ...A.baseEconomy(), action: true } } } };
      const out = cast(st, 'Vampiric Touch', { mode: 'sustain' });
      assert.equal(out.entities.c.extraActions, 0, `${id}: the banked action`);
      assert.equal(queued(out).length, 1, id);
    }
  });
  test('the attack gives a hidden caster away, as an attack and not as a spoken spell', () => {
    for (const id of IDS) {
      let st = touchHeld(id);
      st = { ...st, entities: { ...st.entities, c: { ...st.entities.c, conditions: ['Hidden'], hideCheck: 20 } } };
      const out = cast(st, 'Vampiric Touch', { mode: 'sustain' });
      assert.ok(!out.entities.c.conditions.includes('Hidden'), id);
      assert.match((out.chat || []).map(m => m.text).join('\n'), /no longer hidden: they attack with Vampiric Touch/);
    }
  });
  test('a player repeats only their own caster', () => {
    for (const id of IDS) {
      let st = touchHeld(id);
      // p2 plays the Bandit, so sees the map, and does not control Wren
      st = { ...st, claims: { p2: { pc: 'o', familiars: [] } }, players: { p2: { id: 'p2', name: 'Q' } } };
      const theirs = A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'c', spellId: spellOf(st, 'Vampiric Touch').id,
        isDM: false, actorPeerId: 'p2', mode: 'sustain', targetIds: ['o'] } });
      assert.equal(queued(theirs).length, 0, id);
      assert.match(lastLine(theirs), /do not control that caster/, id);
      assert.equal(theirs.entities.c.economy.action, false, `${id}: nothing spent`);
    }
  });
  test('the review shows the repeat as it is: no slot, no components, no concentration warning, the cast level', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Vampiric Touch', { castAtLevel: 5 });
      st = advance(advance({ ...st, activeAttack: null, attackQueue: [] }));
      const r = under(st, () => A.castReview(st, { casterId: 'c', spell: spellOf(st, 'Vampiric Touch'), mode: 'sustain' }));
      assert.equal(r.canCast, true, id);
      assert.equal(r.level, 5, `${id}: the level it was cast at`);
      assert.equal(r.damage, '5d6 Necrotic', id);
      assert.ok(!r.warnings.some(w => w.id === 'concentration'), `${id}: it does not end the concentration`);
      assert.equal(r.components.verbal, false, id);
      // the cast flow's one source for it pays nothing
      const src = A.castSlotSources(st, { casterId: 'c', spell: spellOf(st, 'Vampiric Touch'), mode: 'sustain' });
      assert.deepEqual(J(src.map(s => [s.id, s.available])), [['sustain', true]], id);
    }
  });
  test('a player intent through the adjudicator repeats the attack', () => {
    for (const id of IDS) {
      let st = touchHeld(id);
      st = { ...st, claims: { p1: { pc: 'c', familiars: [] } }, players: { p1: { id: 'p1', name: 'P' } } };
      const intent = A.makePlayerIntent({ actorId: 'c', userId: 'p1', action: 'spell', targets: ['to'],
        options: { spellId: spellOf(st, 'Vampiric Touch').id, mode: 'sustain', slotId: 'sustain', targets: ['to'] } });
      const res = under(st, () => A.adjudicateIntent(st, intent, { isDM: false }));
      assert.equal(res.result.status, 'accepted', `${id}: ${JSON.stringify(res.result)}`);
      let out = st;
      for (const a of res.apply) out = A.reducer(out, a);
      assert.equal(queued(out).length, 1, id);
      assert.deepEqual(J(out.entities.c.spellSlotsUsed), J(st.entities.c.spellSlotsUsed), `${id}: no slot`);
    }
  });
});

describe('Shocking Grasp: no reactions until the start of its next turn', () => {
  test('a hit takes the reaction away; the creature\'s next turn gives it back', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Shocking Grasp');
      const atk = queued(st)[0];
      assert.deepEqual(J(atk.riders), [{ on: 'hit', effect: 'noReactions' }], id);
      st = applyHit(st, { ...atk, hit: true }, 4);
      assert.equal(A.canTakeReaction(st.entities.o), false, `${id}: no reaction`);
      assert.match(lastLine(st), /cannot take reactions until the start of its next turn/);
      st = advance(st);   // the Bandit's turn starts
      assert.equal(A.canTakeReaction(st.entities.o), true, `${id}: back at the start of its turn`);
      assert.ok(!(st.entities.o.tempEffects || []).some(t => t.noReactions), id);
    }
  });
  test('a miss does nothing, and out of combat nothing lingers', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Shocking Grasp');
      const missed = applyHit(st, { ...queued(st)[0], hit: false }, 0);
      assert.equal(A.canTakeReaction(missed.entities.o), true, id);
      let calm = cast(world(id, { combat: false }), 'Shocking Grasp');
      calm = applyHit(calm, { ...queued(calm)[0], hit: true }, 3);
      assert.ok(!(calm.entities.o.tempEffects || []).some(t => t.noReactions), `${id}: no turn to wait for`);
    }
  });
});

describe('Disintegrate: dust at 0 hit points', () => {
  test('damage that leaves it at 0 kills it outright and turns it to dust', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Disintegrate');
      const atk = queued(st)[0];
      assert.deepEqual(J(atk.riders), [{ on: 'zeroHp', effect: 'disintegrate' }], id);
      st = applyHit(st, { ...atk, saveResult: { success: false } }, 75);
      assert.ok(st.entities.o.conditions.includes('Dead'), id);
      assert.equal(st.entities.o.disintegrated.by, 'Disintegrate', id);
      assert.equal(st.entities.o.disintegrated.rules, id, `${id}: under the table's rules`);
      assert.match(lastLine(st), /disintegrated/);
    }
  });
  test('a character who would only fall unconscious is dead instead, with three failed death saves', () => {
    for (const id of IDS) {
      let st = world(id, { o: { type: 'PC', hp: { current: 30, max: 100 } } });
      st = cast(st, 'Disintegrate');
      st = applyHit(st, { ...queued(st)[0], saveResult: { success: false } }, 40);
      assert.ok(st.entities.o.conditions.includes('Dead'), id);
      assert.ok(!st.entities.o.conditions.includes('Unconscious'), id);
      assert.equal(st.entities.o.deathSaves.failures, 3, id);
    }
  });
  test('a creature left standing is not touched; the GM\'s return to life undoes it', () => {
    for (const id of IDS) {
      let st = cast(world(id), 'Disintegrate');
      const standing = applyHit(st, { ...queued(st)[0], saveResult: { success: false } }, 10);
      assert.equal(standing.entities.o.disintegrated, undefined, id);
      let dust = applyHit(st, { ...queued(st)[0], saveResult: { success: false } }, 60);
      dust = A.reducer(dust, { type: 'ENTITY_RESURRECT', id: 'o', hp: 5, source: 'the DM' });
      assert.equal(dust.entities.o.disintegrated, undefined, id);
      assert.equal(dust.entities.o.hp.current, 5, id);
    }
  });
});

describe('Finger of Death: a slain humanoid rises as a zombie', () => {
  const slain = (id, o = {}) => {
    let st = cast(world(id, { o: { type: 'Monster', ...o } }), 'Finger of Death');
    return applyHit(st, { ...queued(st)[0], saveResult: { success: true } }, 40);
  };
  test('a kill is recorded, and the creature rises at the start of the caster\'s next turn', () => {
    for (const id of IDS) {
      let st = slain(id);
      const rise = (st.scheduledEffects || []).find(e => e.riseAs);
      assert.equal(rise.corpseId, 'o', id);
      assert.equal(rise.raiserId, 'c', id);
      assert.match(lastLine(st), /will rise as a zombie at the start of Wren's next turn/);
      st = advance(st);   // the Bandit's turn: nothing yet
      assert.ok((st.scheduledEffects || []).some(e => e.riseAs), `${id}: not yet`);
      st = advance(st);   // Wren's turn starts
      assert.ok(!(st.scheduledEffects || []).some(e => e.riseAs), `${id}: done`);
      const z = Object.values(st.entities).find(e => e.name === 'Bandit (Zombie)');
      assert.ok(z, id);
      assert.equal(z.hp.max, 22, `${id}: the SRD 5.1 Zombie`);
      assert.equal(z.ac, 8, id);
      assert.equal(z.creatureType, 'undead', id);
      assert.equal(z.bondedPcId, 'c', `${id}: under the caster's command`);
      assert.equal(z.summon.mode, 'permanent', id);
      const zt = Object.values(st.tokens).find(t => t.entityId === z.id);
      assert.deepEqual(J([zt.x, zt.y, zt.mapId]), [50, 0, 'm'], `${id}: where the corpse lay`);
      assert.equal(st.tokens.to.visible, false, `${id}: the corpse's token is hidden`);
      assert.match((st.chat || []).map(m => m.text).join('\n'), /Bandit rises as a zombie under Wren's command/);
    }
  });
  test('the GM can raise it at once from the Hazards panel, or end it', () => {
    for (const id of IDS) {
      const st = slain(id);
      const eff = st.scheduledEffects.find(e => e.riseAs);
      const now = A.reducer(st, { type: 'SPELL_RISE_UNDEAD', effectId: eff.id });
      assert.ok(Object.values(now.entities).some(e => e.name === 'Bandit (Zombie)'), id);
      const ended = A.reducer(st, { type: 'EFFECT_UNSCHEDULE', id: eff.id });
      assert.ok(!(ended.scheduledEffects || []).some(e => e.riseAs), id);
    }
  });
  test('only a humanoid, only a kill: an undead, a survivor and a creature of unknown type do not rise', () => {
    for (const id of IDS) {
      assert.ok(!(slain(id, { creatureType: 'undead' }).scheduledEffects || []).some(e => e.riseAs), `${id}: undead`);
      let st = cast(world(id, { o: { type: 'Monster' } }), 'Finger of Death');
      st = applyHit(st, { ...queued(st)[0], saveResult: { success: true } }, 10);
      assert.ok(!(st.scheduledEffects || []).some(e => e.riseAs), `${id}: alive`);
      const unknown = slain(id, { creatureType: '' });
      assert.ok(!(unknown.scheduledEffects || []).some(e => e.riseAs), `${id}: unknown type`);
      assert.match(lastLine(unknown), /The GM decides/);
    }
  });
  test('the caster\'s concentration ending on another spell does not cancel the rising', () => {
    for (const id of IDS) {
      let st = slain(id);
      st = { ...st, entities: { ...st.entities, c: { ...st.entities.c, concentratingOn: 'Haste', concentrationInstanceId: 'x' } } };
      st = under(st, () => A.endConcentration(st, 'c'));
      assert.ok((st.scheduledEffects || []).some(e => e.riseAs), id);
    }
  });
});

describe('The records and the screens', () => {
  test('the riders and the repeat are described on the spell, and no longer as a GM step', () => {
    const t = (name) => A.STANDARD_SPELLS.find(s => s.name === name);
    const S = require('../spell-schema.js');
    assert.match(S.SPELL_TEXT_FIELDS.repeatableWhileConcentrating(true), /Attack again/);
    assert.doesNotMatch(S.SPELL_TEXT_FIELDS.repeatableWhileConcentrating(true), /GM applies/);
    assert.match(S.SPELL_TEXT_FIELDS.riders(t('Finger of Death').riders), /humanoid this kills rises as a zombie/);
    assert.equal(t('Shocking Grasp').metalAdvantage, true);
  });
  test('the Hazards panel offers the GM "Rise now"', () => {
    for (const id of IDS) {
      const st = slain4Panel(id);
      const html = under(st, () => H.renderToString(get('HazardsPanel'), { state: st, dispatch: () => {}, onClose: () => {} }));
      assert.match(html, /aria-label="Bandit rises now"/, id);
    }
  });
});
function slain4Panel(id) {
  let st = cast(world(id, { o: { type: 'Monster' } }), 'Finger of Death');
  return applyHit(st, { ...queued(st)[0], saveResult: { success: false } }, 80);
}
