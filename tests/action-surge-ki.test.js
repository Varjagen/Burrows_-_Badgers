'use strict';
// ============================================================================
// ACTION SURGE GIVES AN ACTION; KI BUYS ITS TECHNIQUES (v26.21)
// ----------------------------------------------------------------------------
// Action Surge spent its use and printed "take one additional action this
// turn". `extraActions`, which the economy reads, was written by nothing, so
// the fighter got no action. Where something did set it, nothing drew it down,
// so one surge paid for any number of actions.
//
// Ki (Monk 2) was a pool nothing could spend except the bare drawer option,
// which spent a point and did nothing. Patient Defense and Step of the Wind
// now take Dodge / Dash / Disengage as a bonus action for 1 ki.
//
// Lay on Hands (v26.20) carried a kind that is always "available", so it
// could be used after the action was already spent. (CONTRACT 11jp)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SWORD = { id: 'w', name: 'Longsword', category: 'martial', kind: 'melee', reach: 5, damage: { count: 1, sides: 8, type: 'Slashing' } };
const pc = (cls, level, o = {}) => A.applyLevelUp({ id: 'f', name: 'Fen', type: 'PC', class: cls, level: level - 1, conditions: [],
  hp: { current: 40, max: 40 }, deathSaves: { successes: 0, failures: 0 }, tempHp: 0,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 14, cha: 16 }, speeds: { walk: 30 }, economy: A.baseEconomy(),
  sizeCategory: 'Medium', items: [], spellbook: [], weaponProfs: { simple: true, martial: true }, weapons: [SWORD], ...o }, { level });

const world = (f = pc('Fighter', 2), { combat = true, turn = 0 } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { f, o: { id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 200, max: 200 }, stats: {}, ac: 5, economy: A.baseEconomy() },
    a: { id: 'a', name: 'Bo', type: 'PC', conditions: [], hp: { current: 5, max: 30 }, stats: {}, economy: A.baseEconomy() } };
  st.tokens = { tf: { id: 'tf', entityId: 'f', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 },
    ta: { id: 'ta', entityId: 'a', mapId: 'm', x: 0, y: 50 } };
  st.maps = { m: { id: 'm' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 'f' }, { entityId: 'o' }], turn, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const surge = (st) => A.reducer(st, { type: 'FEATURE_USE', id: 'f', featureId: 'actionSurge' });
const act = (st, actionId, o = {}) => A.reducer(st, { type: 'STANDARD_ACTION', entityId: 'f', actionId, isDM: true, details: {}, ...o });
const hit = (st) => A.reducer({ ...st, activeAttack: null }, { type: 'WEAPON_ATTACK',
  request: { attackerId: 'f', targetId: 'o', weaponId: 'w', isDM: true, d20a: 15, d20b: 15 } });
const econ = (st) => st.entities.f.economy;
const banked = (st) => A.extraActionsOf(st.entities.f);
const last = (st) => st.chat.at(-1).text;
const uses = (st, id) => A.featureUsesLeft(st.entities.f, id);

describe('Action Surge', () => {
  test('on your turn it banks an extra action and says so', () => {
    const st = surge(world());
    assert.equal(banked(st), 1);
    assert.equal(uses(st, 'actionSurge'), 0);
    assert.match(last(st), /gains an extra action this turn/);
  });
  test('after the action is spent, a second action goes through, and the bank is drawn', () => {
    let st = surge(act(world(), 'dodge'));
    st = act(st, 'dash');
    assert.equal(econ(st).actionTaken, 'Dash', 'the surged action was refused');
    assert.equal(banked(st), 0);
    const third = act(st, 'disengage');
    assert.equal(third.entities.f.economy.disengaged, false, 'one surge paid for two extra actions');
    assert.match(last(third), /already used its action/);
  });
  test('without a surge the second action is refused (the guard is the bank, not the kind)', () => {
    const st = act(act(world(), 'dodge'), 'dash');
    assert.notEqual(econ(st).actionTaken, 'Dash');
  });
  test('a second Attack action after the first one\'s attacks are used', () => {
    let st = hit(world());
    assert.equal(hit(st).activeAttack, null, 'fixture: a second attack went through with no surge');
    st = hit(surge(st));
    assert.ok(st.activeAttack, 'the surged Attack action was refused');
    assert.equal(banked(st), 0);
    assert.equal(hit(st).activeAttack, null, 'a third attack from one surge');
  });
  test('with Extra Attack, the current Attack action finishes before the bank is drawn', () => {
    let st = surge(hit(world(pc('Fighter', 5))));
    st = hit(st);                       // the second attack of the first action
    assert.equal(banked(st), 1, 'the surge was spent on an attack the action already had');
    st = hit(st);                       // first attack of the surged action
    assert.equal(banked(st), 0);
    assert.equal(econ(st).attacksMade, 1);
    st = hit(st);
    assert.equal(econ(st).attacksMade, 2);
    assert.equal(hit(st).activeAttack, null);
  });
  test('an action spell after the action draws the bank too', () => {
    const fire = { id: 'sp', name: 'Zap', level: 1, prepared: true, castingTime: { type: 'action' },
      components: { verbal: false, somatic: false, material: false }, dmg: { on: false }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
    const wiz = { id: 'f', name: 'Mage', type: 'PC', class: 'Wizard', level: 5, stats: { int: 16 }, conditions: [], hp: { current: 30, max: 30 },
      spellSlotsUsed: {}, items: [], spellbook: [fire], economy: A.baseEconomy(), extraActions: 1 };
    let st = act(world(wiz), 'dodge');
    st = A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 'f', spellId: 'sp', isDM: true } });
    assert.equal(banked(st), 0, 'the cast did not draw the banked action');
    assert.equal(A.prepareSpellCast(st, { casterId: 'f', spellId: 'sp', isDM: true }).ok, false, 'a second cast on one surge');
  });
  test('the attack picker, the preview and grapple read the surged action as available', () => {
    const st = surge(hit(world()));
    const opt = get('attackOptionsFor')(st, { attackerId: 'f' }).find(o => o.id === 'w');
    assert.equal(opt.available, true, opt.disabledReason);
    const pv = get('attackPreview')(st, { attackerId: 'f', targetId: 'o', weaponId: 'w', isDM: true });
    assert.equal(pv.preview.cost.action, true, 'the preview did not say it takes the (surged) action');
    assert.equal(get('contestEligibility')(st, { attackerId: 'f', targetId: 'o', kind: 'shove', isDM: true }).ok, true);
    // and without the surge, none of them
    const spent = hit(world());
    assert.equal(get('attackOptionsFor')(spent, { attackerId: 'f' }).find(o => o.id === 'w').available, false);
    assert.equal(get('contestEligibility')(spent, { attackerId: 'f', targetId: 'o', kind: 'shove', isDM: true }).ok, false);
  });
  test('an unused bank is lost when the turn ends', () => {
    const st = A.reducer(surge(world()), { type: 'INIT_ADVANCE' });
    assert.equal(banked(st), 0);
  });
  test('refused, and nothing spent, off your turn or a second time in one turn', () => {
    const off = surge(world(pc('Fighter', 2), { turn: 1 }));
    assert.equal(uses(off, 'actionSurge'), 1);
    assert.equal(banked(off), 0);
    assert.match(last(off), /used on Fen's own turn/);
    const twice = surge(surge(world(pc('Fighter', 17))));
    assert.equal(uses(twice, 'actionSurge'), 1);
    assert.equal(banked(twice), 1);
    assert.match(last(twice), /already been used this turn/);
  });
  test('outside combat the use is still spent and logged (no turns to bank for)', () => {
    const st = surge(world(pc('Fighter', 2), { combat: false }));
    assert.equal(uses(st, 'actionSurge'), 0);
    assert.equal(banked(st), 0);
  });
  test('the HUD shows the banked action and the Action pip as available', () => {
    const st = surge(act(world(), 'dodge'));
    st.claims = { peer1: { pc: 'f', familiars: [], playerName: 'P' } };
    const s = get('selectPlayerCombatSummary')(st, { entityId: 'f', peerId: 'peer1' });
    assert.equal(A.selectActionResources(st, 'f').action, true, 'the readout said the action was gone');
    assert.equal(s.economy.action, true);
    assert.equal(s.economy.surged, 1);
  });
});

describe('Ki techniques', () => {
  const monk = (o) => pc('Monk', 2, o);
  test('Patient Defense: Dodge as a bonus action for 1 ki', () => {
    const st = act(world(monk()), 'dodge', { via: 'patientDefense' });
    assert.ok(st.entities.f.conditions.includes('Dodging'));
    assert.equal(econ(st).bonus, true);
    assert.equal(econ(st).action, false, 'it took the action');
    assert.equal(uses(st, 'ki'), 1);
    assert.match(last(st), /Patient Defense - a bonus action, 1 ki; 1 left/);
  });
  test('Step of the Wind: Dash or Disengage as a bonus action, and the jump doubles', () => {
    const before = A.jumpDistances(monk()).longJump;
    const st = act(world(monk()), 'disengage', { via: 'stepOfTheWind' });
    assert.equal(econ(st).disengaged, true);
    assert.equal(econ(st).bonus, true);
    assert.equal(uses(st, 'ki'), 1);
    assert.equal(A.jumpDistances(st.entities.f).longJump, before * 2);
  });
  test('refused with the reason, spending nothing', () => {
    const refused = (st, actionId, via, why) => {
      const out = act(st, actionId, { via });
      assert.match(last(out), why);
      assert.equal(uses(out, 'ki'), uses(st, 'ki'));
      assert.equal(out.entities.f.economy.bonus, false);
    };
    let dry = monk();
    dry = { ...dry, featureUses: { ...dry.featureUses, ki: { ...dry.featureUses.ki, used: 2 } } };
    refused(world(dry), 'dodge', 'patientDefense', /no ki points left/);
    refused(world(pc('Fighter', 2)), 'dodge', 'patientDefense', /does not have Patient Defense/);
    refused(world(monk()), 'dash', 'patientDefense', /covers Dodge, not Dash/);
    refused(world(monk()), 'hide', 'stepOfTheWind', /covers Dash and Disengage, not Hide/);
  });
  test('the drawer lists the techniques, routes them to the form, and no longer offers bare Ki', () => {
    const d = A.selectActionDrawer(world(monk()), { entityId: 'f' });
    const opts = d.sections.flatMap(s => s.options);
    assert.equal(opts.some(o => o.id === 'feature:ki'), false, 'the do-nothing Ki option is still there');
    const pd = opts.find(o => o.id === 'ki:patientDefense:dodge');
    assert.ok(pd && pd.available, 'no Patient Defense option');
    const wf = get('workflowForOption')(world(monk()), pd, { entityId: 'f' });
    assert.deepEqual({ ...wf.props }, { actionId: 'dodge', via: 'patientDefense', then: null });
    const sw = get('workflowForOption')(world(monk()), { id: 'ki:stepOfTheWind:dash' }, { entityId: 'f' });
    assert.equal(sw.props.then, 'movement');
  });
  test('through the player intent, as the drawer sends it', () => {
    const st = world(monk());
    st.claims = { peer1: { pc: 'f', familiars: [], playerName: 'P' } };
    const r = get('adjudicateIntent')(st, get('makePlayerIntent')({ actorId: 'f', userId: 'peer1', action: 'standard',
      options: { actionId: 'dodge', details: {}, via: 'patientDefense' } }), { isDM: false });
    let out = st;
    for (const a of r.apply) out = A.reducer(out, a);
    assert.ok(out.entities.f.conditions.includes('Dodging'), r.result?.explanation);
    assert.equal(uses(out, 'ki'), 1);
  });
});

describe('Lay on Hands costs the action it says', () => {
  test('refused once the action is spent; allowed again with a surge', () => {
    const pal = A.applyLevelUp({ ...pc('Fighter', 1), class: 'Paladin', classes: undefined, level: 4, featureUses: {} }, { level: 5 });
    let st = act(world(pal), 'dodge');
    const out = act(st, 'layOnHands', { details: { targetId: 'a', mode: 'Restore hit points', amount: 5 } });
    assert.equal(out.entities.a.hp.current, 5, 'healed after the action was spent');
    st = { ...st, entities: { ...st.entities, f: { ...st.entities.f, extraActions: 1 } } };
    const ok = act(st, 'layOnHands', { details: { targetId: 'a', mode: 'Restore hit points', amount: 5 } });
    assert.equal(ok.entities.a.hp.current, 10);
  });
});
