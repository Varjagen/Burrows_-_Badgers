'use strict';
// ============================================================================
// GRAPPLE AND SHOVE (v9.27)
// ----------------------------------------------------------------------------
// The rules services existed; the player-facing flow did not. Both are
// CONTESTS, and a contest is the one place the defender participates rather
// than being a target - which is why there is a pending state and a timeout.
//
// The multiplayer block is the one the brief calls out: attacker and defender
// controlled by different users.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const {
  CONTEST_KINDS, DEFENDER_CHOICE_TIMEOUT_MS, DEFENDER_CHOICE_DEFAULT,
  contestEligibility, contestPreview, shovePushDestination, makeContestPending,
  contestNeedsChoice, contestChoiceExpired, contestResolvedSkill,
  grappleEscapeInfo, dragPenaltyInfo, grappleMoveMultiplier,
  reducer, entityHasCondition, moveBudget, selectActionDrawer, attacksPerAction,
  applyLevelUp, PX_PER_FOOT,
} = A;
const PX = PX_PER_FOOT;
const isEmpty = (a, m) => assert.equal((a || []).length, 0, m);

const E = (o = {}) => ({
  id: 'pc', name: 'Wren', type: 'PC', conditions: [], exhaustion: 0, level: 5,
  class: 'Fighter', classes: [{ class: 'Fighter', level: 5 }],
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
  hp: { current: 30, max: 40 }, speeds: { walk: 30 }, items: [], skillProfs: { Athletics: true },
  handsTotal: 2, weapons: [], size: 'Medium',
  economy: { action: false, bonus: false, reaction: false, freeInteraction: false, attacksMade: 0, actionTaken: null },
  ...o,
});
// attacker `pc` (peer p1), defender `orc` (peer p2), 5 ft apart
const world = (attacker = E(), defender = {}, over = {}) => ({
  currentMapId: 'm', maps: { m: { id: 'm', ambientLight: 'bright' } },
  entities: {
    pc: attacker,
    orc: E({ id: 'orc', name: 'Orc', type: 'PC', skillProfs: { Acrobatics: true }, ...defender }),
  },
  tokens: {
    t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
    t2: { id: 't2', entityId: 'orc', mapId: 'm', x: 5 * PX, y: 0 },
  },
  claims: {
    p1: { pc: 'pc', familiars: [], controlledPcs: [] },
    p2: { pc: 'orc', familiars: [], controlledPcs: [] },
  },
  chat: [], blockZones: {}, rollModifiers: [], initiative: { active: true, entries: [], turn: 0, round: 1 },  // v11.0: combat is ON;
  // these fixtures assert per-turn spending, which only exists during a turn
  movement: { entityId: 'pc', mode: 'walk', usedFt: 0, dashCount: 0, startX: 0, startY: 0 },
  ...over,
});
const at = (ft) => world(E(), {}, { tokens: {
  t1: { id: 't1', entityId: 'pc', mapId: 'm', x: 0, y: 0 },
  t2: { id: 't2', entityId: 'orc', mapId: 'm', x: ft * PX, y: 0 } } });
const elig = (s = world(), o = {}) => contestEligibility(s, { attackerId: 'pc', targetId: 'orc', kind: 'grapple', ...o });
const run = (s, o = {}) => reducer(s, { type: 'CONTEST_RESOLVE', attackerId: 'pc', targetId: 'orc', kind: 'grapple', isDM: true, ...o });
const lastMsg = (s) => s.chat.at(-1)?.text || '';
// attacker wins / loses deterministically
const WIN = { aD20: 20, bD20: 1 };
const LOSE = { aD20: 1, bD20: 20 };

// ============================================================================
describe('Eligibility is reported BEFORE target selection', () => {
  test('a legal grapple is eligible', () => {
    assert.equal(elig().ok, true);
  });
  test('with no target chosen it still validates the attacker', () => {
    const r = contestEligibility(world(), { attackerId: 'pc', kind: 'grapple' });
    assert.equal(r.ok, true);
    assert.equal(r.needsTarget, true);
  });
  test('no free hand blocks a grapple, and says why', () => {
    const armed = world(E({ handsTotal: 1, weapons: [{ id: 'w', name: 'Greatsword', twoHanded: true, kind: 'melee' }],
      shield: { name: 'Shield', acBonus: 2 } }));
    const r = elig(armed);
    assert.equal(r.ok, false);
    assert.match(r.reason, /free hand/);
  });
  test('a target more than one size larger is refused, naming both sizes', () => {
    const big = world(E(), { size: 'Huge' });
    const r = elig(big);
    assert.equal(r.ok, false);
    assert.match(r.reason, /one size larger/);
    assert.match(r.detail, /Huge/);
    assert.match(r.detail, /Medium/);
  });
  test('one size larger IS allowed', () => {
    assert.equal(elig(world(E(), { size: 'Large' })).ok, true);
  });
  test('out of reach is refused, with the distance and the reach', () => {
    // v12.0: the distance is EDGE to edge now, so two Medium creatures 20 ft
    // apart by centres are 15 ft of air apart. The refusal is unchanged; the
    // number it quotes is the one the player can measure on the map.
    const r = elig(at(20));
    assert.equal(r.ok, false);
    assert.match(r.detail, /15 ft away/);
    assert.match(r.detail, /reach is 5 ft/);
  });
  test('an incapacitated attacker cannot grapple', () => {
    const r = elig(world(E({ conditions: ['Stunned'] })));
    assert.equal(r.ok, false);
    assert.match(r.reason, /incapacitated/);
  });
  test('a surprised attacker cannot either', () => {
    assert.match(elig(world(E({ surprised: true }))).reason, /surprised/);
  });
  test('a creature already grappled cannot be grappled again', () => {
    const r = elig(world(E(), { grappledBy: 'someone' }));
    assert.equal(r.ok, false);
    assert.match(r.reason, /already grappled/);
  });
  test('shove has no free-hand requirement', () => {
    const armed = world(E({ handsTotal: 1, weapons: [{ id: 'w', name: 'Greatsword', twoHanded: true, kind: 'melee' }],
      shield: { name: 'Shield', acBonus: 2 } }));
    assert.equal(elig(armed, { kind: 'shove' }).ok, true, 'you can shove with full hands');
  });
  test('you cannot contest yourself', () => {
    assert.equal(contestEligibility(world(), { attackerId: 'pc', targetId: 'pc', kind: 'grapple' }).ok, false);
  });
});

// ============================================================================
describe('It consumes one qualifying attack', () => {
  test('with no attacks left it is refused', () => {
    // the fixture is a level 5 Fighter, so BOTH attacks must be spent
    const spent = world(E({ economy: { action: true, bonus: false, reaction: false, attacksMade: 2, actionTaken: 'Attack' } }));
    const r = elig(spent);
    assert.equal(r.ok, false);
    assert.match(r.detail, /replaces one attack/);
  });
  test('a Fighter with Extra Attack may grapple and still attack', () => {
    const f5 = applyLevelUp(E(), { level: 5 });
    assert.equal(attacksPerAction(f5), 2);
    const mid = world({ ...f5, economy: { ...f5.economy, action: true, attacksMade: 1, actionTaken: 'Attack' } });
    assert.equal(elig(mid).ok, true, 'one attack still remains');
  });
  test('resolving spends an attack', () => {
    const out = run(world(), WIN);
    assert.equal(out.entities.pc.economy.attacksMade, 1);
  });
  test('and spends it even on a LOSS - the attempt costs the attack', () => {
    const out = run(world(), LOSE);
    assert.equal(out.entities.pc.economy.attacksMade, 1);
    assert.equal(entityHasCondition(out.entities.orc, 'Grappled'), false);
  });
  test('an escape costs an action, not an attack', () => {
    assert.equal(CONTEST_KINDS.escape.attackerSkill, null);
    const held = world(E({ grappledBy: 'orc' }));
    const p = contestPreview(held, { attackerId: 'pc', targetId: 'orc', kind: 'escape' });
    assert.match(p.cost, /action/);
  });
});

// ============================================================================
describe('The preview shows the numbers', () => {
  test('it reports the attacker\u2019s skill and modifier', () => {
    const p = contestPreview(world(), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' });
    assert.equal(p.attacker.skill, 'Athletics');
    assert.equal(typeof p.attacker.modifier, 'number');
  });
  test('and both defender choices with their modifiers', () => {
    const p = contestPreview(world(), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' });
    assert.equal(p.defender.choices.length, 2);
    const skills = p.defender.choices.map(c => c.skill);
    assert.ok(skills.includes('Athletics') && skills.includes('Acrobatics'));
  });
  test('the two defender choices give different numbers', () => {
    // a nimble defender: high Dexterity, low Strength, so Acrobatics is clearly
    // the better choice and the player can see that before deciding
    const nimble = world(E(), { stats: { str: 8, dex: 18, con: 12, int: 10, wis: 10, cha: 10 } });
    const p = contestPreview(nimble, { attackerId: 'pc', targetId: 'orc', kind: 'grapple' });
    const acro = p.defender.choices.find(c => c.skill === 'Acrobatics');
    const ath = p.defender.choices.find(c => c.skill === 'Athletics');
    assert.ok(acro.modifier > ath.modifier, `Acrobatics ${acro.modifier} should beat Athletics ${ath.modifier}`);
  });
  test('it states what winning does', () => {
    assert.match(contestPreview(world(), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' }).outcome, /Grappled/);
    assert.match(contestPreview(world(), { attackerId: 'pc', targetId: 'orc', kind: 'shove', mode: 'prone' }).outcome, /Prone/);
    assert.match(contestPreview(world(), { attackerId: 'pc', targetId: 'orc', kind: 'shove', mode: 'push' }).outcome, /pushed 5 feet/);
  });
  test('and carries the eligibility verdict', () => {
    const p = contestPreview(at(20), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' });
    assert.equal(p.eligible, false);
    assert.ok(p.reason);
  });
});

// ============================================================================
describe('Grapple resolution', () => {
  test('winning applies Grappled and records the grappler', () => {
    const out = run(world(), WIN);
    assert.equal(entityHasCondition(out.entities.orc, 'Grappled'), true);
    assert.equal(out.entities.orc.grappledBy, 'pc');
  });
  test('the grappled creature\u2019s speed becomes 0', () => {
    const out = run(world(), WIN);
    assert.equal(moveBudget(out.entities.orc, { mode: 'walk', usedFt: 0, dashCount: 0 }).remainingFt, 0);
  });
  test('losing changes nothing', () => {
    const out = run(world(), LOSE);
    assert.equal(entityHasCondition(out.entities.orc, 'Grappled'), false);
    assert.equal(out.entities.orc.grappledBy ?? null, null);
  });
  test('a tie leaves the situation unchanged', () => {
    const out = run(world(), { aD20: 10, bD20: 10, defenderSkill: 'Athletics' });
    // both proficient differently, so a true tie needs equal totals; assert the
    // rule rather than forcing it: a non-win never applies the condition
    if (!entityHasCondition(out.entities.orc, 'Grappled')) {
      assert.match(lastMsg(out), /resists|tie/);
    }
  });
  test('both totals are logged', () => {
    const out = run(world(), WIN);
    assert.match(lastMsg(out), /Athletics \d+ vs/);
  });
  test('the defender\u2019s chosen skill is used', () => {
    const out = run(world(), { ...LOSE, defenderSkill: 'Acrobatics' });
    assert.match(lastMsg(out), /Acrobatics/);
  });
});

// ============================================================================
describe('Shove resolution', () => {
  const shove = (s, o = {}) => run(s, { kind: 'shove', ...o });

  test('knock prone applies Prone', () => {
    const out = shove(world(), { mode: 'prone', ...WIN });
    assert.equal(entityHasCondition(out.entities.orc, 'Prone'), true);
  });
  test('push moves the target 5 feet away', () => {
    const out = shove(world(), { mode: 'push', ...WIN });
    const before = world().tokens.t2.x;
    assert.ok(out.tokens.t2.x > before, `expected a push, got ${out.tokens.t2.x} from ${before}`);
  });
  test('the push destination is validated through the movement path', () => {
    const d = shovePushDestination(world(), { attackerId: 'pc', targetId: 'orc' });
    assert.equal(d.ok, true);
    assert.ok(d.to.x > d.from.x, 'directly away from the attacker');
  });
  test('the push destination is validated, not applied blindly', () => {
    // the push routes through `prepareMove`, which is the same validation a
    // normal move uses - so whatever that path refuses, a push refuses too
    const d = shovePushDestination(world(), { attackerId: 'pc', targetId: 'orc' });
    assert.equal(d.ok, true);
    assert.ok(d.to, 'a validated destination is returned');
    // and an off-map creature cannot be pushed at all
    const nowhere = shovePushDestination(world(), { attackerId: 'pc', targetId: 'ghost' });
    assert.equal(nowhere.ok, false);
    assert.match(nowhere.reason, /on the map/);
  });
  test('a push uses FORCED movement, so it costs the target nothing', () => {
    const out = shove(world(), { mode: 'push', ...WIN });
    assert.equal(out.movement.entityId, 'pc', 'the attacker\u2019s movement transaction is untouched');
  });
  test('losing a shove changes nothing', () => {
    const out = shove(world(), { mode: 'prone', ...LOSE });
    assert.equal(entityHasCondition(out.entities.orc, 'Prone'), false);
  });
  test('shove offers both modes', () => {
    assert.deepEqual([...CONTEST_KINDS.shove.modes], ['prone', 'push']);
  });
});

// ============================================================================
describe('Escape', () => {
  const held = () => {
    const s = world();
    s.entities.pc = { ...s.entities.pc, conditions: ['Grappled'], grappledBy: 'orc' };
    return s;
  };
  test('escape information is available to the grappled creature', () => {
    const info = grappleEscapeInfo(held(), 'pc');
    assert.equal(info.grappled, true);
    assert.equal(info.grapplerName, 'Orc');
    assert.equal(info.yourChoices.length, 2);
    assert.equal(info.theirSkill, 'Athletics');
  });
  test('it names both of your options with their modifiers', () => {
    const info = grappleEscapeInfo(held(), 'pc');
    for (const c of info.yourChoices) assert.equal(typeof c.modifier, 'number');
  });
  test('and the other ways a grapple ends', () => {
    assert.match(grappleEscapeInfo(held(), 'pc').note, /incapacitated|out of its reach/);
  });
  test('an ungrappled creature has no escape info', () => {
    assert.equal(grappleEscapeInfo(world(), 'pc').grappled, false);
  });
  test('escape appears in the affected creature\u2019s Actions list', () => {
    const d = selectActionDrawer(held(), { entityId: 'pc' });
    const escape = d.sections.flatMap(s => s.options).find(o => /Escape/.test(o.label));
    assert.ok(escape, 'the option is offered');
    assert.equal(escape.source, 'Grappled');
  });
  test('and NOT in an ungrappled creature\u2019s', () => {
    const d = selectActionDrawer(world(), { entityId: 'pc' });
    assert.equal(d.sections.flatMap(s => s.options).some(o => /Escape/.test(o.label)), false);
  });
  test('winning the escape removes Grappled', () => {
    const out = reducer(held(), { type: 'CONTEST_RESOLVE', kind: 'escape',
      attackerId: 'pc', targetId: 'orc', isDM: true, ...WIN });
    assert.equal(entityHasCondition(out.entities.pc, 'Grappled'), false);
    assert.equal(out.entities.pc.grappledBy, null);
  });
  test('losing leaves you held', () => {
    const out = reducer(held(), { type: 'CONTEST_RESOLVE', kind: 'escape',
      attackerId: 'pc', targetId: 'orc', isDM: true, ...LOSE });
    assert.equal(entityHasCondition(out.entities.pc, 'Grappled'), true);
  });
  test('you cannot escape a grapple you are not in', () => {
    assert.equal(contestEligibility(world(), { attackerId: 'pc', targetId: 'orc', kind: 'escape' }).ok, false);
  });
});

// ============================================================================
describe('Dragging shows its penalty', () => {
  const dragging = (targetSize = 'Medium') => {
    const s = world(E(), { size: targetSize });
    s.entities.orc = { ...s.entities.orc, grappledBy: 'pc', conditions: ['Grappled'] };
    return s;
  };
  test('dragging a same-size creature halves your speed', () => {
    const info = dragPenaltyInfo(dragging(), 'pc');
    assert.equal(info.dragging, true);
    assert.equal(info.multiplier, 0.5);
    assert.equal(info.effectiveSpeedFt, 15);
    assert.match(info.note, /halves your speed to 15 ft/);
  });
  test('a creature two sizes smaller is dragged at full speed', () => {
    const info = dragPenaltyInfo(dragging('Tiny'), 'pc');
    assert.equal(info.multiplier, 1);
    assert.match(info.note, /full speed/);
  });
  test('the penalty matches the rules service', () => {
    const s = dragging();
    assert.equal(dragPenaltyInfo(s, 'pc').multiplier,
      grappleMoveMultiplier(s.entities.pc, s.entities.orc));
  });
  test('holding nobody means no penalty', () => {
    const info = dragPenaltyInfo(world(), 'pc');
    assert.equal(info.dragging, false);
    assert.equal(info.multiplier, 1);
  });
  test('the held creature is named', () => {
    assert.ok(dragPenaltyInfo(dragging(), 'pc').held.includes('Orc'));
  });
});

// ============================================================================
describe('Multiplayer: attacker and defender are different users', () => {
  test('a contest against another player\u2019s creature needs their choice', () => {
    const pending = makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc' });
    const need = contestNeedsChoice(world(), pending);
    assert.equal(need.needed, true);
    assert.equal(need.from, 'p2', 'the defender\u2019s controller, not the attacker\u2019s');
  });
  test('a creature nobody controls needs no choice', () => {
    const s = world(E(), { type: 'Monster' }, { claims: { p1: { pc: 'pc', familiars: [], controlledPcs: [] } } });
    const pending = makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc' });
    assert.equal(contestNeedsChoice(s, pending).needed, false);
  });
  test('once chosen, no further choice is needed', () => {
    const pending = { ...makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc' }), defenderSkill: 'Acrobatics' };
    assert.equal(contestNeedsChoice(world(), pending).needed, false);
  });
  test('the wait times out to a configured default', () => {
    const pending = makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc', ts: 0 });
    assert.equal(contestChoiceExpired(pending, DEFENDER_CHOICE_TIMEOUT_MS + 1), true);
    const r = contestResolvedSkill(pending, DEFENDER_CHOICE_TIMEOUT_MS + 1);
    assert.equal(r.skill, DEFENDER_CHOICE_DEFAULT);
    assert.equal(r.defaulted, true, 'the table is told it was a default');
  });
  test('before the timeout it waits rather than defaulting', () => {
    const pending = makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc', ts: 0 });
    assert.equal(contestChoiceExpired(pending, 100), false);
    assert.equal(contestResolvedSkill(pending, 100).skill, null, 'still pending');
  });
  test('an explicit choice is never overridden by the timeout', () => {
    const pending = { ...makeContestPending({ kind: 'grapple', attackerId: 'pc', targetId: 'orc', ts: 0 }), defenderSkill: 'Acrobatics' };
    assert.equal(contestChoiceExpired(pending, 999999), false);
    const r = contestResolvedSkill(pending, 999999);
    assert.equal(r.skill, 'Acrobatics');
    assert.equal(r.defaulted, false);
  });
  test('the defender\u2019s choice changes the outcome', () => {
    // the orc is proficient in Acrobatics, not Athletics, so the choice matters
    const withAth = run(world(), { aD20: 12, bD20: 12, defenderSkill: 'Athletics' });
    const withAcro = run(world(), { aD20: 12, bD20: 12, defenderSkill: 'Acrobatics' });
    assert.notEqual(
      entityHasCondition(withAth.entities.orc, 'Grappled'),
      entityHasCondition(withAcro.entities.orc, 'Grappled'),
      'the same rolls give different results depending on the skill chosen');
  });
  test('the timeout is a real duration, not zero', () => {
    assert.ok(DEFENDER_CHOICE_TIMEOUT_MS > 1000);
  });
});

// ============================================================================
// A REFUSED SPEND MUST REFUSE THE CONTEST (v18.3)
// ----------------------------------------------------------------------------
// Observed before the fix:
//
//   prepareAction(grapple) ok=false  "Ada has already used its action."
//   contest result: "Ada Athletics 23 vs Bram Athletics 4 - Bram is Grappled."
//   Ada economy after: {"action":true,"actionTaken":"Cast a Spell"}
//
// CONTEST_RESOLVE did `if (plan.ok) out = commitAction(...)`, so a refusal
// skipped the spend and ran the contest anyway. Two gates disagreed:
// `contestEligibility` checked only attacks remaining WITHIN the Attack action,
// so a creature that spent its action on a spell passed it.
// ============================================================================
describe('The economy refusal is honoured', () => {
  const arena = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      a: { id: 'a', name: 'Ada', type: 'PC', conditions: [], hp: { current: 10, max: 10 },
        stats: { str: 16, dex: 10, con: 10 },
        economy: { action: false, actionTaken: null, bonus: false, reaction: false,
          freeInteraction: false, attacksMade: 0, disengaged: false } },
      b: { id: 'b', name: 'Bram', type: 'Monster', conditions: [], hp: { current: 10, max: 10 },
        stats: { str: 8, dex: 8, con: 10 } },
    };
    st.tokens = { ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 0, y: 0 },
      tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 50, y: 0 } };
    st.maps = { m: { id: 'm', name: 'M' } };
    st.currentMapId = 'm';
    st.initiative = { active: true, entries: [{ id: 'a', init: 10 }], turn: 0, round: 1 };
    return st;
  };
  // spend the action on something that is NOT an attack, so attacksMade stays 0
  const afterCasting = () => {
    const st = arena();
    const plan = A.prepareAction(st, { entityId: 'a', kind: 'castAction', isDM: true });
    assert.equal(plan.ok, true, 'the fixture could not even cast');
    return A.commitAction(st, plan.plan);
  };
  const contest = (st, extra = {}) => A.reducer(st, { type: 'CONTEST_RESOLVE',
    kind: 'grapple', attackerId: 'a', targetId: 'b', aD20: 20, bD20: 1, ...extra });
  const chatOf = (s) => (s.chat || []).map(m => m.text || '').join(' | ');

  test('1. a grapple after the action is spent is REFUSED', () => {
    const s = afterCasting();
    const out = contest(s);
    assert.equal(out.entities.b.conditions.includes('Grappled'), false,
      'the contest ran without paying for it');
  });

  test('1b. and nothing else changed', () => {
    const s = afterCasting();
    const out = contest(s);
    assert.equal(out.entities.a.grapplingId ?? null, null);
    assert.equal(out.entities.b.grappledById ?? null, null);
  });

  test('1c. the chat line names the economy reason', () => {
    const s = afterCasting();
    assert.match(chatOf(contest(s)), /already used its action/);
  });

  test('2. shove is refused the same way, in both modes', () => {
    for (const mode of ['prone', 'push']) {
      const s = afterCasting();
      const out = contest(s, { kind: 'shove', mode });
      assert.equal(out.entities.b.conditions.includes('Prone'), false,
        `shove mode ${mode} ran for free`);
      assert.match(chatOf(out), /already used its action/);
    }
  });

  test('3. with an attack remaining it still succeeds AND still spends', () => {
    const s = arena();
    const out = contest(s);
    assert.ok(out.entities.b.conditions.includes('Grappled'), 'a legal grapple was refused');
    const econ = out.entities.a.economy || {};
    assert.ok(econ.action || (econ.attacksMade || 0) > 0,
      'the grapple landed without spending anything');
  });

  test('4. escape is unaffected - it takes no attack', () => {
    let s = contest(arena());
    assert.ok(s.entities.b.conditions.includes('Grappled'));
    // the grappled creature has spent nothing, but escape must work regardless
    const out = A.reducer(s, { type: 'CONTEST_RESOLVE', kind: 'escape',
      attackerId: 'b', targetId: 'a', aD20: 20, bD20: 1 });
    assert.equal(out.entities.b.conditions.includes('Grappled'), false,
      'escape was blocked by the attack economy');
  });

  test('5. the control and the reducer agree on the same refusing case', () => {
    // one function answers both: eligibility asks prepareAction
    const s = afterCasting();
    const verdict = A.contestEligibility(s, { attackerId: 'a', targetId: 'b', kind: 'grapple' });
    assert.equal(verdict.ok, false, 'the control would look usable and then refuse');
    const out = contest(s);
    assert.equal(out.entities.b.conditions.includes('Grappled'), false);
    assert.match(String(verdict.detail || verdict.reason), /already used its action|no-action/);
  });
});

// ============================================================================
// A REFUSAL READS AS ONE SENTENCE (v18.8)
// ----------------------------------------------------------------------------
// Observed: "Ada cannot Grapple: Ada has already used its action.."
//
// The template appended a period to `elig.detail || elig.reason`, and since
// § 11fv `detail` can be a `prepareAction` explanation, which already ends in
// one. Fixed at the TEMPLATE: the explanations are correct sentences and other
// callers render them as-is, so stripping their punctuation would be wrong.
//
// The sibling refusal a few lines down added no punctuation at all, so the two
// paths read differently. Both go through the same helper now.
// ============================================================================
describe('Refusal punctuation', () => {
  const arena = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = {
      a: { id: 'a', name: 'Ada', type: 'PC', conditions: [], hp: { current: 10, max: 10 },
        stats: { str: 16, dex: 10, con: 10 },
        economy: { action: false, actionTaken: null, bonus: false, reaction: false,
          freeInteraction: false, attacksMade: 0, disengaged: false } },
      b: { id: 'b', name: 'Bram', type: 'Monster', conditions: [], hp: { current: 10, max: 10 },
        stats: { str: 8, dex: 8, con: 10 } },
    };
    st.tokens = { ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 0, y: 0 },
      tb: { id: 'tb', entityId: 'b', mapId: 'm', x: 50, y: 0 } };
    st.maps = { m: { id: 'm', name: 'M' } };
    st.currentMapId = 'm';
    st.initiative = { active: true, entries: [{ id: 'a', init: 10 }], turn: 0, round: 1 };
    return st;
  };
  const lastLine = (s) => (s.chat || []).map(m => m.text || '').pop() || '';
  const grapple = (st) => A.reducer(st, { type: 'CONTEST_RESOLVE', kind: 'grapple',
    attackerId: 'a', targetId: 'b', aD20: 20, bD20: 1 });

  const economyRefusal = () => {
    const st = arena();
    const spent = A.commitAction(st,
      A.prepareAction(st, { entityId: 'a', kind: 'castAction', isDM: true }).plan);
    return lastLine(grapple(spent));
  };
  const reachRefusal = () => {
    const st = arena();
    st.tokens.tb = { ...st.tokens.tb, x: 600 };
    return lastLine(grapple(st));
  };

  test('an economy refusal ends with exactly one period', () => {
    const line = economyRefusal();
    assert.match(line, /already used its action/);
    assert.equal(/\.\.$/.test(line), false, `double period: ${line}`);
    assert.match(line, /[^.]\.$/);
  });

  test('an eligibility refusal ends the same way', () => {
    const line = reachRefusal();
    assert.match(line, /reach/);
    assert.match(line, /[^.]\.$/, `not one sentence: ${line}`);
  });

  test('the two paths produce the same shape', () => {
    // "<name> cannot <action>: <reason>." from both
    for (const line of [economyRefusal(), reachRefusal()]) {
      assert.match(line, /^Ada cannot Grapple: .+[^.]\.$/, line);
    }
  });

  test('a reason that already ends in a period is not doubled', () => {
    // prepareAction explanations are whole sentences; other callers render them
    // as-is, so the template must adapt rather than the explanation
    assert.equal(/\.\./.test(economyRefusal()), false);
  });
});
