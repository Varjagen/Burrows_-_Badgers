'use strict';
// ============================================================================
// METAMAGIC FOR THE DM, AND THROUGH THE AREA RESOLVER (v26.60)
// ----------------------------------------------------------------------------
// The DM's casting banners ("click a target token", "click the centre point")
// had no Metamagic, so a DM could not cast a sorcerer's spell with it. And the
// area resolver rolled the spellbook's copy of the spell, so an Extended zone
// from a player lingered its printed time; its targets carried no cast id, so
// Empowered Spell covered only the first. (CONTRACT 11lc)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const BASE = { level: 1, prepared: true, targets: 1, range: 60, castingTime: { type: 'action', amount: 1, unit: 'action' },
  components: { verbal: true, somatic: true, material: false }, dmg: { on: false, parts: [] }, heal: { on: false }, effect: { on: false }, area: { shape: 'none', size: 0 } };
const BOLT = { ...BASE, id: 'bolt', name: 'Bolt', dmg: { on: true, parts: [{ count: 1, sides: 4, flat: 0, type: 'Force' }] } };
const ZONE = { ...BASE, id: 'zone', name: 'Zone', targetType: 'area', range: 60, concentration: true,
  area: { shape: 'sphere', size: 10, linger: true, turns: 10 },
  dmg: { on: true, parts: [{ count: 2, sides: 6, flat: 0, type: 'Fire' }], save: { on: true, ability: 'dex', half: true } } };
const sorc = (o = {}) => A.applyLevelUp({ id: 's', name: 'Sol', type: 'NPC', class: 'Sorcerer', level: 2, conditions: [],
  hp: { current: 20, max: 20 }, stats: { cha: 16 }, economy: A.baseEconomy(), items: [], spellbook: [BOLT, ZONE],
  spellSlotsUsed: {}, faction: 'party',
  featureChoices: { metamagic1: ['Twinned Spell', 'Extended Spell'] }, ...o }, { level: 3 });
const M = (id, x) => ({ id, name: id, type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 60, max: 60 }, ac: 5, stats: { dex: 10 }, economy: A.baseEconomy(), _x: x });
const world = (s = sorc()) => {
  const st = A.migrateState(A.makeDefaultState());
  const foes = [M('a', 50), M('b', 100), M('c', 150)];
  st.entities = { s, ...Object.fromEntries(foes.map(f => [f.id, f])) };
  st.tokens = { ts: { id: 'ts', entityId: 's', mapId: 'm', x: 0, y: 0 },
    ...Object.fromEntries(foes.map(f => [`t${f.id}`, { id: `t${f.id}`, entityId: f.id, mapId: 'm', x: f._x, y: 0 }])) };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { pp: { pc: 's', familiars: [], playerName: 'P' } };
  st.initiative = { active: true, entries: [{ entityId: 's' }, { entityId: 'a' }], turn: 0, round: 1 };
  return st;
};
const pts = (st) => A.featureUsesLeft(st.entities.s, 'sorceryPoints');

describe('The DM\'s target banner', () => {
  const banner = (targeting, spell = BOLT) => {
    const sent = [];
    const tree = H.renderTree(get('DmCastBanner'), { state: world(), targeting, spell, onChange: (v) => sent.push(v), onCancel: () => {} });
    return { tree, sent, btn: (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b))) };
  };
  test('offers the caster\'s options; Twinned asks for two targets', () => {
    const b = banner({ casterId: 's', spellId: 'bolt', targets: 1, hit: [] });
    assert.match(textOf(b.tree.root), /click a target token/);
    H.act(() => b.btn(/Twinned Spell/).props.onClick());
    b.tree.unmount();
    assert.deepEqual(plain(b.sent.at(-1).metamagic), { key: 'twinned', ids: [] });
    assert.equal(b.sent.at(-1).targets, 2);
  });
  test('not once the slot is paid, nor for a caster without Metamagic', () => {
    const paid = banner({ casterId: 's', spellId: 'bolt', targets: 2, hit: ['a'], spentSlot: true });
    const none = H.renderTree(get('DmCastBanner'), { state: { ...world(), entities: { ...world().entities, s: { ...sorc(), featureChoices: {} } } },
      targeting: { casterId: 's', spellId: 'bolt', targets: 1, hit: [] }, spell: BOLT, onChange: () => {}, onCancel: () => {} });
    const found = [!!paid.btn(/Twinned/), none.root.findAll(n => n.type === 'button' && /Spell/.test(textOf(n)), { deep: true }).length];
    paid.tree.unmount(); none.unmount();
    assert.deepEqual(found, [false, 0]);
  });
  test('the aim banner offers them too', () => {
    const sent = [];
    const tree = H.renderTree(get('DmCastBanner'), { state: world(), aiming: { casterId: 's', spellId: 'zone' }, spell: ZONE, onChange: (v) => sent.push(v), onCancel: () => {} });
    const ext = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => /Extended Spell/.test(textOf(b)));
    H.act(() => ext.props.onClick());
    tree.unmount();
    assert.deepEqual(plain(sent.at(-1).metamagic), { key: 'extended', ids: [] });
  });
});

describe('The DM\'s cast pays for it and applies it', () => {
  test('Twinned: one paid cast, a second creature as its continuation, and no third', () => {
    const req = get('dmCastRequest')({ casterId: 's', spellId: 'bolt', targetEntityId: 'a', metamagic: { key: 'twinned', ids: [] } });
    assert.deepEqual(plain(req.metamagic), ['twinned']);
    const chk = A.prepareSpellCast(world(), req);
    assert.equal(chk.ok, true, chk.explanation);
    let st = A.reducer(world(), { type: 'SPELL_CAST', request: req });
    assert.equal(pts(st), 2);
    assert.match(st.chat.map(m => m.text).join('\n'), /Twinned Spell: 1 sorcery point/);
    const cont = get('dmCastRequest')({ casterId: 's', spellId: 'bolt', targetEntityId: 'b', continuationId: chk.plan.transactionId, metamagic: { key: 'twinned' } });
    assert.equal(cont.metamagic, undefined, 'a continuation paid again');
    assert.equal(A.prepareSpellCast(st, cont).ok, true);
  });
  test('Extended through the DM\'s area: the request, the preset, and the zone the resolver leaves', () => {
    const plan = get('dmAreaCastPlan')(world(), { casterId: 's', spellId: 'zone', center: { x: 100, y: 0 }, mapId: 'm', metamagic: { key: 'extended', ids: [] } });
    assert.equal(plan.ok, true, plan.explanation);
    assert.deepEqual(plain(plan.actions[0].request.metamagic), ['extended']);
    assert.deepEqual(plain(plan.preset.metamagic), ['extended']);
    assert.equal(plan.preset.castTx, plan.actions[0].request.mintTransactionId);
    const st = A.reducer(world(), plan.actions[0]);
    assert.equal(pts(st), 2);
    const tree = H.renderTree(get('SpellAreaResolver'), { state: st, dispatch: () => {}, preset: plan.preset, onClose: () => {}, toast: () => {} });
    const t = textOf(tree.root);
    tree.unmount();
    assert.match(t, /lingering zone \(\s*20\s+turns/);
  });
  test('a readied release carries no new Metamagic', () => {
    const first = get('dmAreaCastPlan')(world(), { casterId: 's', spellId: 'zone', center: { x: 100, y: 0 }, mapId: 'm' });
    const st = A.reducer(world(), first.actions[0]);
    const plan = get('dmAreaCastPlan')(st, { casterId: 's', spellId: 'zone', center: { x: 100, y: 0 }, mapId: 'm',
      continuationId: first.preset.castTx, metamagic: { key: 'extended' } });
    assert.equal(plan.ok, true, plan.explanation);
    assert.equal(plan.actions[0].request.metamagic, undefined);
    assert.deepEqual(plain(plan.preset.metamagic), []);
  });
});

describe('A player\'s area cast reaches the resolver as cast', () => {
  const place = (st, mm) => {
    const placement = get('makeAreaPlacement')({ casterId: 's', shape: 'sphere', sizeFt: 10, rangeFt: 60, sourceName: 'Zone', slotLevel: 1 });
    const placed = get('areaPlacementAt')(placement, { x: 100, y: 0 });
    return A.adjudicateIntent(st, A.makePlayerIntent({ actorId: 's', userId: 'pp', action: 'spell',
      options: { spellId: 'zone', castLevel: 1, mode: 'normal', placement: { ...placed, mapId: 'm' }, clientAffected: [], metamagic: mm } }), { isDM: false });
  };
  test('the hand-off carries the Metamagic and the cast id the cast was minted with', () => {
    const r = place(world(), ['extended']);
    const cast = r.apply.find(a => a.type === 'SPELL_CAST');
    const pend = r.apply.find(a => a.type === 'AREA_RESOLVE_SET').pending;
    assert.ok(cast, r.result.explanation);
    assert.deepEqual(plain(pend.metamagic), ['extended']);
    assert.equal(pend.castTx, cast.request.mintTransactionId);
    const preset = get('areaResolvePresetFrom')(pend);
    assert.deepEqual(plain(preset.metamagic), ['extended']);
    assert.equal(preset.castTx, pend.castTx);
    let st = world();
    for (const a of r.apply) st = A.reducer(st, a);
    assert.ok(st.castTransactions?.[pend.castTx], 'the cast was minted under another id');
  });
  test('the resolver tags each creature\'s attack with the cast', () => {
    let st = world();
    const r = place(st, []);
    for (const a of r.apply) st = A.reducer(st, a);
    const preset = get('areaResolvePresetFrom')(st.pendingAreaResolve);
    const sent = [];
    const tree = H.renderTree(get('SpellAreaResolver'), { state: st, dispatch: (a) => sent.push(a), preset, onClose: () => {}, toast: () => {} });
    const go = tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => /Resolve|Roll/.test(textOf(b)) && !b.props.disabled);
    if (go) H.act(() => go.props.onClick());
    tree.unmount();
    const set = sent.find(a => a.type === 'ATTACK_SET');
    assert.ok(set, 'no attack was started');
    assert.equal(set.attack.castTx, preset.castTx);
  });
});

describe('Empowered Spell through the resolver\'s own queue', () => {
  const comps = (...r) => [{ dice: r.map(x => ({ sides: 6, result: x })), diceSum: r.reduce((a, b) => a + b, 0), modifier: 0, flat: 0, type: 'Fire' }];
  const atk = (o) => ({ id: 'k', attackerId: 's', targetId: 'b', isSpell: true, hit: true, components: comps(1, 2, 6), castTx: 'c1', ...o });
  const st = () => ({ ...world(), empoweredCasts: { c1: { casterId: 's', n: 3 } } });
  test('a later target of the empowered cast is empowered as it is set', () => {
    const out = A.reducer(st(), { type: 'ATTACK_SET', attack: atk({}), rng: () => 0.999 });
    assert.deepEqual(plain(out.activeAttack.components[0].dice.map(d => d.result)), [6, 6, 6]);
    assert.equal(pts(out), pts(st()), 'paid again');
  });
  test('not another cast, nor another caster\'s attack', () => {
    const other = A.reducer(st(), { type: 'ATTACK_SET', attack: atk({ castTx: 'c2' }), rng: () => 0.999 });
    const notMine = A.reducer(st(), { type: 'ATTACK_SET', attack: atk({ attackerId: 'a' }), rng: () => 0.999 });
    assert.deepEqual(plain(other.activeAttack.components[0].dice.map(d => d.result)), [1, 2, 6]);
    assert.deepEqual(plain(notMine.activeAttack.components[0].dice.map(d => d.result)), [1, 2, 6]);
  });
  test('using it records the cast, and the record is bounded', () => {
    const emp = () => world(sorc({ featureChoices: { metamagic1: ['Twinned Spell', 'Empowered Spell'] } }));
    let s = { ...emp(), activeAttack: atk({ castTx: 'c9' }) };
    s = A.reducer(s, { type: 'ATTACK_FEATURE', attackId: 'k', feature: 'empoweredSpell', rng: () => 0.999 });
    assert.deepEqual(plain(s.empoweredCasts.c9), { casterId: 's', n: 3 });
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`x${i}`, { casterId: 's', n: 1 }]));
    let t = { ...emp(), empoweredCasts: many, activeAttack: atk({ castTx: 'new' }) };
    t = A.reducer(t, { type: 'ATTACK_FEATURE', attackId: 'k', feature: 'empoweredSpell', rng: () => 0.999 });
    assert.equal(Object.keys(t.empoweredCasts).length, 20);
    assert.ok(t.empoweredCasts.new);
  });
});
