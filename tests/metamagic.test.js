'use strict';
// ============================================================================
// METAMAGIC (v26.52)
// ----------------------------------------------------------------------------
// A sorcerer chose Metamagic options at level-up and nothing read them: sorcery
// points could only become spell slots. Quickened, Subtle, Distant and Twinned
// are applied to a copy of the spell inside the one cast transaction, so the
// casting time, components, range and target count every later check reads
// are the altered ones. The 17th-level option replaced the 3rd-level feature
// and its two choices; it is a fourth choice now. (CONTRACT 11ku)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const BOLT = { id: 'bolt', name: 'Bolt', level: 1, prepared: true, targets: 1, range: 60, castingTime: { type: 'action', amount: 1, unit: 'action' },
  components: { verbal: true, somatic: true, material: false },
  dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 0, type: 'Force' }] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const ZAP = { ...BOLT, id: 'zap', name: 'Zap', level: 0 };
const QUICK = { ...BOLT, id: 'quick', name: 'Quick', castingTime: { type: 'bonus', amount: 1, unit: 'bonus action' } };
const SELFIE = { ...BOLT, id: 'selfie', name: 'Selfie', targetType: 'self', range: 0 };
const sorc = (level = 3, o = {}) => A.applyLevelUp({ id: 's', name: 'Sol', type: 'PC', class: 'Sorcerer', level: level - 1, conditions: [],
  hp: { current: 20, max: 20 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [BOLT, ZAP, QUICK, SELFIE],
  spellSlotsUsed: {}, faction: 'party',
  featureChoices: { metamagic1: ['Quickened Spell', 'Twinned Spell'], metamagic2: ['Subtle Spell'], metamagic3: ['Distant Spell'] }, ...o }, { level });
const M = (id, x) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 30, max: 30 }, ac: 5, stats: {}, economy: A.baseEconomy(), _x: x });
const world = (s = sorc(), foes = [M('a', 50), M('b', 100)], { combat = true } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { s, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { ts: { id: 'ts', entityId: 's', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = combat ? { active: true, entries: [{ entityId: 's' }, ...foes.map(f => ({ entityId: f.id }))], turn: 0, round: 1 } : { active: false, entries: [], turn: 0, round: 0 };
  return st;
};
const prep = (st, spellId, metamagic, o = {}) => A.prepareSpellCast(st, { casterId: 's', spellId, isDM: true, metamagic, ...o });
const cast = (st, spellId, metamagic, o = {}) => A.reducer(st, { type: 'SPELL_CAST', request: { casterId: 's', spellId, isDM: true, metamagic, ...o } });
const pts = (st) => A.featureUsesLeft(st.entities.s, 'sorceryPoints');
const econ = (st) => st.entities.s.economy;
const says = (st) => st.chat.map(m => m.text).join('\n');

describe('Quickened Spell', () => {
  test('a 1-action spell is cast as a bonus action, for 2 points', () => {
    const st = cast(world(), 'bolt', ['quickened']);
    assert.equal(econ(st).bonus, true);
    assert.equal(econ(st).action, false);
    assert.equal(pts(st), 1);
    assert.match(says(st), /Sol casts Bolt as a bonus action \(Quickened Spell: 2 sorcery points, 1 left\)/);
  });
  test('works with the action already spent; refused when the bonus action is', () => {
    const spentAction = world(sorc(3, { economy: { ...A.baseEconomy(), action: true } }));
    assert.equal(prep(spentAction, 'zap', ['quickened']).ok, true);
    const spentBonus = world(sorc(3, { economy: { ...A.baseEconomy(), bonus: true } }));
    assert.equal(prep(spentBonus, 'zap', ['quickened']).reason, 'no-bonus');
  });
  test('only a spell of 1 action', () => {
    assert.equal(prep(world(), 'quick', ['quickened']).reason, 'metamagic-ineligible');
  });
});

describe('Subtle Spell', () => {
  test('no verbal or somatic component: cast silenced and with full hands', () => {
    const gagged = world(sorc(10, { canSpeak: false, freeHands: 0 }));
    assert.equal(prep(gagged, 'bolt').reason, 'verbal', 'fixture');
    const r = prep(gagged, 'bolt', ['subtle']);
    assert.equal(r.ok, true, r.explanation);
  });
});

describe('Distant Spell', () => {
  test('doubles the range the cast resolves with', () => {
    const r = prep(world(sorc(17)), 'bolt', ['distant']);
    assert.equal(r.plan.scaledSpell.range, 120);
  });
  test('a touch spell reaches 30 ft; a self spell is refused', () => {
    assert.equal(get('applyMetamagic')({ ...BOLT, range: 5 }, ['distant']).range, 30);
    assert.equal(prep(world(sorc(17)), 'selfie', ['distant']).reason, 'metamagic-ineligible');
  });
});

describe('Twinned Spell', () => {
  test('a single-target spell takes a second creature, for points equal to its level', () => {
    let st = cast(world(), 'bolt', ['twinned'], { targetIds: ['a', 'b'] });
    assert.equal(pts(st), 2);
    assert.doesNotMatch(says(st), /affects at most 1/);
    st = cast(world(sorc(5)), 'bolt', ['twinned'], { targetIds: ['a', 'b'], castAtLevel: 3 });
    assert.equal(pts(st), 5 - 3);
  });
  test('the same creature twice counts once', () => {
    const r = get('capSpellTargets')(world(), get('applyMetamagic')(BOLT, ['twinned']), ['a', 'a']);
    assert.deepEqual([...r.ids], ['a']);
  });
  test('a cantrip costs 1; a self spell is refused', () => {
    assert.equal(pts(cast(world(), 'zap', ['twinned'], { targetIds: ['a', 'b'] })), 2);
    assert.equal(prep(world(), 'selfie', ['twinned']).reason, 'metamagic-ineligible');
  });
});

describe('Refused, and nothing spent', () => {
  test('an option the sorcerer does not know', () => {
    const st = cast(world(sorc(3)), 'bolt', ['subtle']);
    assert.match(says(st), /does not know Subtle Spell/);
    assert.equal(pts(st), 3);
    assert.equal(Number(st.entities.s.spellSlotsUsed[1] || 0), 0);
  });
  test('too few points', () => {
    const s = sorc(3);
    const poor = { ...s, featureUses: { ...s.featureUses, sorceryPoints: { ...s.featureUses.sorceryPoints, used: 2 } } };
    assert.equal(prep(world(poor), 'bolt', ['quickened']).reason, 'metamagic-points');
  });
  test('Twinned costs the level the spell is actually cast at', () => {
    // no 1st- or 2nd-level slot left: the cast takes a 3rd, so Twinned costs 3
    const s = sorc(5, { spellSlotsUsed: { 1: 4, 2: 3 } });
    const poor = { ...s, featureUses: { ...s.featureUses, sorceryPoints: { ...s.featureUses.sorceryPoints, used: 3 } } };
    const r = prep(world(poor), 'bolt', ['twinned'], { targetIds: ['a', 'b'] });
    assert.equal(r.reason, 'metamagic-points');
    assert.match(r.explanation, /costs 3 sorcery points at level 3/);
  });
  test('the host refuses a player\'s option it cannot afford, before anything is cast', () => {
    const s = sorc(3);
    const st = world({ ...s, featureUses: { ...s.featureUses, sorceryPoints: { ...s.featureUses.sorceryPoints, used: 2 } } });
    st.claims = { pp: { pc: 's', familiars: [], playerName: 'P' } };
    const r = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'bolt', castLevel: 1, mode: 'normal', targets: ['ta'], metamagic: ['quickened'] } }), { isDM: false });
    assert.equal(r.apply.length, 0);
    assert.match(r.result.explanation || '', /costs 2 sorcery points/);
  });
  test('two options on one spell', () => {
    assert.equal(prep(world(sorc(10)), 'bolt', ['quickened', 'subtle']).reason, 'one-metamagic');
  });
});

describe('From the player', () => {
  test('the cast intent carries the option to the host, which checks it', () => {
    const st = world();
    st.claims = { pp: { pc: 's', familiars: [], playerName: 'P' } };
    const ok = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'bolt', castLevel: 1, mode: 'normal', targets: ['ta'], metamagic: ['quickened'] } }), { isDM: false });
    assert.deepEqual(plain(ok.apply[0].request.metamagic), ['quickened'], ok.result.explanation);
    const no = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'bolt', castLevel: 1, mode: 'normal', targets: ['ta'], metamagic: ['subtle'] } }), { isDM: false });
    assert.equal(no.apply.length, 0);
  });
  test('the cast flow offers the options it knows, and sends the one chosen', () => {
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    const sent = [];
    const tree = H.renderTree(get('CastFlow'), { state: world(), casterId: 's', spell: BOLT, onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b)));
    // past the slot stage, if the flow has one, to the review
    const slotBtn = tree.root.findAll(n => n.type === 'button' && /wf-option/.test(n.props.className || ''), { deep: true })[0];
    if (!btn(/Quickened Spell/) && slotBtn) H.act(() => slotBtn.props.onClick());
    assert.equal(!!btn(/Quickened Spell \(2\)/), true, 'no Quickened option');
    assert.equal(!!btn(/Subtle Spell/), false, 'an option it does not know');
    H.act(() => btn(/Quickened Spell/).props.onClick());
    assert.match(textOf(tree.root), /bonus/);
    H.act(() => btn(/Choose targets/).props.onClick());
    const target = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => /\ba\b/.test(textOf(b)));
    if (target) H.act(() => target.props.onClick());
    const castBtn = btn(/^Cast$/);
    if (castBtn && !castBtn.props.disabled) H.act(() => castBtn.props.onClick());
    tree.unmount();
    assert.equal(sent.length, 1, 'nothing was sent');
    assert.deepEqual(plain(sent[0].metamagic), ['quickened']);
  });
});

describe('One selection for the map and the panel', () => {
  test('the workflow\'s context follows the Metamagic chosen', () => {
    const f = get('targetingContextForWorkflow');
    const wf = { flow: 'cast', props: { spell: BOLT }, targets: [] };
    assert.equal(f(world(), wf, { actorId: 's' }).maxTargets, 1);
    assert.equal(f(world(), { ...wf, metamagic: ['twinned'] }, { actorId: 's' }).maxTargets, 2);
    assert.equal(f(world(), { ...wf, metamagic: ['distant'] }, { actorId: 's' }).rangeFt, 120);
  });
  test('with a shared context the flow asks the host to rebuild it, once per change', () => {
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    const sent = [];
    const ctx = get('targetingContextForWorkflow')(world(), { flow: 'cast', props: { spell: BOLT }, targets: [] }, { actorId: 's' });
    const tree = H.renderTree(get('CastFlow'), { state: world(), casterId: 's', spell: BOLT, targetingCtx: ctx, onSubmit: (x) => sent.push(x), onCancel: () => {} });
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b)));
    const slotBtn = tree.root.findAll(n => n.type === 'button' && /wf-option/.test(n.props.className || ''), { deep: true })[0];
    if (!btn(/Twinned Spell/) && slotBtn) H.act(() => slotBtn.props.onClick());
    assert.equal(sent.length, 0, 'asked on mount');
    H.act(() => btn(/Twinned Spell/).props.onClick());
    tree.unmount();
    assert.deepEqual(plain(sent), [{ kind: '__metamagic', metamagic: ['twinned'] }]);
  });
});

describe('The 17th-level option', () => {
  test('adds a fourth choice and keeps the first two', () => {
    const choices = [...A.resolveProgression(sorc(17)).choices.filter(c => c.kind === 'metamagic').map(c => c.id)].sort();
    assert.deepEqual(choices, ['metamagic1', 'metamagic2', 'metamagic3']);
  });
});

describe('Heightened and Careful Spell (v26.53)', () => {
  // Both act on the spell's saving throw, through roll modifiers on the named
  // creatures that the cinematic's save resolver reads. (CONTRACT 11kv)
  const SAVER = { ...BOLT, id: 'saver', name: 'Saver', dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', half: true } } };
  const caster = (o = {}) => sorc(17, { spellbook: [BOLT, SAVER], stats: { cha: 18 },
    featureChoices: { metamagic1: ['Heightened Spell', 'Careful Spell'], metamagic2: ['Quickened Spell'], metamagic3: ['Subtle Spell'] }, ...o });
  const castWith = (keys, ids, extra = {}) => cast(world(caster(), [M('a', 50), M('b', 100)]), 'saver', keys, { targetIds: ['a'], metamagicTargets: ids, ...extra });
  const save = (st, id, d20) => A.resolveSaveWithConditions(st, id, { ability: 'dex', dc: 15, againstId: 's', d20a: d20, d20b: 2 });
  test('Heightened: the named creature saves at a disadvantage, once, for 3 points', () => {
    const st = castWith(['heightened'], ['a']);
    assert.equal(pts(st), 17 - 3);
    const r = save(st, 'a', 18);
    assert.equal(r.advMode, 'disadvantage');
    assert.equal(r.success, false);
    assert.equal(save(st, 'b', 18).advMode, 'normal', 'another creature was affected');
    assert.equal(A.resolveSaveWithConditions(st, 'a', { ability: 'dex', dc: 15, againstId: 'someone-else', d20a: 18, d20b: 2 }).advMode, 'normal',
      'a save against someone else was affected');
  });
  test('through the attack cinematic, and spent there', () => {
    let st = castWith(['heightened'], ['a']);
    const atk = get('buildSpellTargetAttack')(SAVER, st.entities.s, st.entities.a, 15).attack;
    st = { ...st, activeAttack: { ...atk, id: 'a1', attackerId: 's', targetId: 'a', isSpell: true } };
    st = A.reducer(st, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: { ability: 'DEX', dc: 15, d20a: 18, d20b: 2, advMode: 'normal' } } });
    assert.equal(st.activeAttack.saveResult.advMode, 'disadvantage');
    assert.equal(st.activeAttack.saveResult.success, false);
    assert.equal((st.rollModifiers || []).some(m => m.sourceName === 'Heightened Spell'), false, 'not spent');
  });
  test('Careful: the protected creatures succeed whatever they roll', () => {
    const st = castWith(['careful'], ['a', 'b']);
    assert.equal(pts(st), 17 - 1);
    assert.equal(save(st, 'a', 1).success, true);
    assert.equal(save(st, 'b', 1).success, true);
  });
  test('Careful protects at most the Charisma modifier\'s worth', () => {
    const r = prep(world(caster({ stats: { cha: 12 } }), [M('a', 50), M('b', 100)]), 'saver', ['careful'], { metamagicTargets: ['a', 'b'] });
    assert.equal(r.reason, 'metamagic-target');
    assert.match(r.explanation, /at most 1 creature/);
  });
  test('both need a spell with a save, and named creatures', () => {
    assert.equal(prep(world(caster()), 'bolt', ['heightened'], { metamagicTargets: ['a'] }).reason, 'metamagic-ineligible');
    assert.equal(prep(world(caster()), 'saver', ['heightened'], { metamagicTargets: [] }).reason, 'metamagic-target');
    assert.equal(prep(world(caster()), 'saver', ['careful'], { metamagicTargets: [] }).reason, 'metamagic-target');
  });
  test('the protection lapses at the caster\'s next turn, so it cannot wait for another spell', () => {
    let st = castWith(['careful'], ['a']);
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    st = A.reducer(st, { type: 'INIT_ADVANCE' });
    assert.equal((st.rollModifiers || []).some(m => m.sourceName === 'Careful Spell'), false);
  });
  test('an area cast from a player carries the protected creatures to the cast', () => {
    const FB = { ...SAVER, id: 'fb', name: 'Burst', area: { shape: 'sphere', size: 10 }, targetType: 'area' };
    const st = world(caster({ spellbook: [FB] }), [M('a', 50), M('b', 100)]);
    st.claims = { pp: { pc: 's', familiars: [], playerName: 'P' } };
    const placement = get('makeAreaPlacement')({ casterId: 's', shape: 'sphere', sizeFt: 10, rangeFt: 150, sourceName: 'Burst', slotLevel: 1 });
    const placed = get('areaPlacementAt')(placement, { x: 100, y: 0 });
    const r = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'fb', castLevel: 1, mode: 'normal', placement: { ...placed, mapId: 'm' }, clientAffected: [], metamagic: ['careful'], metamagicTargets: ['a'] } }), { isDM: false });
    const req = r.apply.find(a => a.type === 'SPELL_CAST')?.request;
    assert.ok(req, r.result.explanation);
    assert.deepEqual(plain(req.metamagicTargets), ['a']);
    const bad = A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'fb', castLevel: 1, mode: 'normal', placement: { ...placed, mapId: 'm' }, clientAffected: [], metamagic: ['careful'], metamagicTargets: [] } }), { isDM: false });
    assert.equal(bad.apply.length, 0);
  });
  test('the picker names the creatures, and Careful is capped', () => {
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    const seen = [];
    const st = world(caster({ stats: { cha: 12 } }), [M('a', 50), M('b', 100)]);
    let value = null;
    const render = () => H.renderTree(get('MetamagicPicker'), { state: st, casterId: 's', spell: SAVER, castLevel: 1, value, onChange: (v) => { value = v; seen.push(v); } });
    let tree = render();
    const btn = (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b)));
    H.act(() => btn(/Careful Spell/).props.onClick());
    tree.unmount(); tree = render();
    H.act(() => btn(/^a$/).props.onClick());
    tree.unmount(); tree = render();
    H.act(() => btn(/^b$/).props.onClick());
    tree.unmount();
    assert.deepEqual(plain(value), { key: 'careful', ids: ['b'] }, 'more than the cap were protected');
  });
});
