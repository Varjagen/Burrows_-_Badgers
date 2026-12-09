'use strict';
// v26.118, R5: Inspiration and one spell slot per turn (CONTRACT 11nj).
//
// Each rule is checked against the SRD text; the section is named in the
// test. Every test runs under both rulesets, through the table's own context
// (withTableRules), as every entry point does:
//   Inspiration    SRD 5.1, Character Details, "Inspiration": spent for
//                  advantage on an attack roll, saving throw or ability check.
//   Heroic Insp.   SRD 5.2.1, Rules Glossary, "Heroic Inspiration": spent to
//                  reroll any die immediately after rolling it; the new roll
//                  stands. Playing the Game, "Interactions with Rerolls": with
//                  advantage or disadvantage, one of the two d20s.
//   One slot       SRD 5.2.1, Spells, Casting Spells, Casting Time, "One Spell
//                  with a Spell Slot per Turn": on a turn, only one spell slot
//                  can be expended to cast a spell.
//   Bonus action   SRD 5.1, Spellcasting, Casting Time, "Bonus Action": the
//                  2014 rule it replaces, kept at 2014 tables.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
// one realm: the rules context the tests set is the one the code reads
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const rv = (id) => (id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014');
// a fixed sequence of dice: each call takes the next face
const dice = (...faces) => { let i = 0; return () => (faces[Math.min(i++, faces.length - 1)] - 1) / 20 + 0.001; };

// ---- fixtures ---------------------------------------------------------------
const PC = (o = {}) => A.applyLevelUp({ id: 'p', name: 'Pell', type: 'PC', class: 'Fighter', level: 0, conditions: [],
  hp: { current: 30, max: 30 }, stats: { str: 16, dex: 16, con: 14, wis: 12 }, economy: A.baseEconomy(), items: [], spellbook: [],
  sizeCategory: 'Medium', faction: 'party', handsTotal: 2, ...o }, { level: 1 });
const ORC = (o = {}) => ({ id: 'o', name: 'Orc', type: 'Monster', faction: 'orcs', conditions: [], hp: { current: 40, max: 40 }, ac: 13,
  stats: { str: 16, dex: 12, wis: 10 }, economy: A.baseEconomy(), sizeCategory: 'Medium', ...o });
const SWORD = { id: 'w', name: 'Longsword', kind: 'melee', category: 'martial', equipped: true, hands: 1,
  damage: { count: 1, sides: 8, type: 'Slashing' } };
const world = (id, { p = {}, o = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: rv(id) };
  st.entities = { p: PC({ weapons: [SWORD], ...p }), o: ORC(o) };
  st.tokens = { tp: { id: 'tp', entityId: 'p', mapId: 'm', x: 0, y: 0 }, to: { id: 'to', entityId: 'o', mapId: 'm', x: 50, y: 0 } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.initiative = { active: true, entries: [{ entityId: 'p' }, { entityId: 'o' }], turn: 0, round: 1 };
  return st;
};
const under = (st, fn) => get('withTableRules')(st, fn);

describe('Inspiration is one flag the GM awards', () => {
  test('ENTITY_SET_INSPIRATION awards and takes it; awarding it twice still gives one', () => {
    for (const id of ['2014', '2024']) {
      const st = world(id);
      const on = A.reducer(st, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: true });
      assert.equal(on.entities.p.inspiration, true, id);
      const twice = A.reducer(on, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: true });
      assert.equal(twice, on, `${id}: nothing changes; you never have more than one`);
      const off = A.reducer(on, { type: 'ENTITY_SET_INSPIRATION', id: 'p', on: false });
      assert.equal('inspiration' in off.entities.p, false, `${id}: taken away`);
    }
  });
  test('a player cannot set it on their own sheet: it is the GM\'s', () => {
    const v = A.canPlayerWriteField('inspiration', { owns: true });
    assert.equal(v.ok, false);
    assert.match(v.reason, /set by the GM/);
    assert.equal(A.canPlayerWriteField('inspiration', { isDM: true }).ok, true);
  });
  test('the sheet shows it under the table\'s name for it; the GM\'s button awards it', () => {
    const T = get('InspirationToggle');
    for (const [id, label, how] of [['2014', 'Inspiration', /for advantage/], ['2024', 'Heroic Inspiration', /reroll one die/]]) {
      const st = world(id, { p: { inspiration: true } });
      const html = under(st, () => H.renderToString(T, { entity: st.entities.p }));
      assert.match(html, new RegExp(`Has ${label}`), id);
      assert.match(html, how, id);
      assert.doesNotMatch(html, /<button/, `${id}: a player has no control`);
      let got = null;
      const tree = under(st, () => H.renderTree(T, { entity: { ...st.entities.p, inspiration: undefined }, onChange: (v) => { got = v; } }));
      const btn = tree.root.findByType('button');
      assert.match(String(btn.props.children), new RegExp(`Award ${label}`));
      H.act(() => btn.props.onClick());
      assert.equal(got, true);
      tree.unmount();
    }
  });
});

describe('2014: spent for advantage before the roll (SRD 5.1, "Inspiration")', () => {
  test('a check, a save and a skill offer it; accepted, the roll has advantage and reports it spent', () => {
    const st = world('2014', { p: { inspiration: true } });
    const opts = under(st, () => A.rollOptionsFor(st, 'p'));
    for (const id of ['check:str', 'save:wis', 'skill:Athletics']) {
      const o = opts.find(x => x.id === id);
      assert.ok(o.offered.some(m => m.id === 'inspiration:p' && m.label === 'Inspiration'), `${id} offers Inspiration`);
    }
    const o = opts.find(x => x.id === 'save:wis');
    const plain = under(st, () => A.performRoll(st, 'p', o, { rng: dice(3, 17) }));
    assert.equal(plain.advMode, 'normal', 'offered, never spent for them');
    assert.deepEqual(J(plain.usedModifierIds), []);
    const res = under(st, () => A.performRoll(st, 'p', o, { rng: dice(3, 17), accepted: ['inspiration:p'] }));
    assert.equal(res.advMode, 'advantage');
    assert.equal(res.nat, 17);
    assert.deepEqual(J(res.usedModifierIds), ['inspiration:p']);
    // the host spends it: only the roller's own, only while they hold it
    const spent = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'p', ids: res.usedModifierIds });
    assert.equal(spent.entities.p.inspiration, undefined);
    const other = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'o', ids: ['inspiration:p'] });
    assert.equal(other.entities.p.inspiration, true, 'another creature cannot spend it');
  });
  test('2024 does not offer it before the roll', () => {
    const st = world('2024', { p: { inspiration: true } });
    const opts = under(st, () => A.rollOptionsFor(st, 'p'));
    assert.ok(opts.every(o => !o.offered.some(m => m.id === 'inspiration:p')));
    const spent = A.reducer(st, { type: 'ROLL_MODIFIERS_SPEND', entityId: 'p', ids: ['inspiration:p'] });
    assert.equal(spent.entities.p.inspiration, true, 'and the host does not spend it that way');
  });
  test('an attack: the flow\'s preview and the host both read it; the committed attack spends it', () => {
    const st = world('2014', { p: { inspiration: true } });
    const pv = under(st, () => A.attackPreview(st, { attackerId: 'p', targetId: 'o', weaponId: 'w', isDM: true }));
    assert.equal(pv.preview.advMode, 'normal');
    const pv2 = under(st, () => A.attackPreview(st, { attackerId: 'p', targetId: 'o', weaponId: 'w', isDM: true, useInspiration: true }));
    assert.equal(pv2.preview.advMode, 'advantage');
    // the player's request, judged and applied by the host
    const intent = (options) => A.makePlayerIntent({ actorId: 'p', userId: 'pp', action: 'attack', options: { weaponId: 'w', targetId: 'o', ...options } });
    const out = A.adjudicateIntent(st, intent({ useInspiration: true }), { isDM: false });
    assert.equal(out.result.status, 'accepted', JSON.stringify(out.result));
    let next = st;
    for (const a of out.apply) next = A.reducer(next, a);
    assert.equal(next.entities.p.inspiration, undefined, 'spent');
    assert.equal(next.activeAttack.advMode, 'advantage');
    // without it: nothing spent, no advantage
    const out2 = A.adjudicateIntent(st, intent({}), { isDM: false });
    let n2 = st;
    for (const a of out2.apply) n2 = A.reducer(n2, a);
    assert.equal(n2.entities.p.inspiration, true);
    assert.equal(n2.activeAttack.advMode, 'normal');
  });
  test('a save on the attack card: the roller spends it before rolling, and the host spends it', () => {
    const st = world('2014', { o: { inspiration: true, type: 'PC' } });
    const atk = { id: 'a1', attackerId: 'p', targetId: 'o', effect: { save: { ability: 'WIS', dc: 15 } } };
    const cs = get('cinematicSaveResult');
    const r = under(st, () => cs(st, atk, { d20a: 4, d20b: 16, advMode: 'normal', inspiration: true }));
    assert.equal(r.record.advMode, 'advantage');
    assert.equal(r.record.roll, 16);
    assert.ok(r.modifierIds.includes('inspiration:o'));
    const plain = under(st, () => cs(st, atk, { d20a: 4, d20b: 16, advMode: 'normal' }));
    assert.equal(plain.record.roll, 4, 'not spent unless asked');
    // through the reducer, as the card sends it
    const live = { ...st, activeAttack: { ...atk, startedTs: 1 } };
    const next = A.reducer(live, { type: 'ATTACK_UPDATE', id: 'a1', patch: { saveResult: { d20a: 4, d20b: 16, advMode: 'normal', inspiration: true } } });
    assert.equal(next.entities.o.inspiration, undefined);
    assert.equal(next.activeAttack.saveResult.roll, 16);
    // 2024: the flag means nothing before the roll
    const st24 = world('2024', { o: { inspiration: true, type: 'PC' } });
    assert.equal(under(st24, () => cs(st24, atk, { d20a: 4, d20b: 16, advMode: 'normal', inspiration: true })).record.roll, 4);
  });
});

describe('2024: spent after the roll to reroll a die (SRD 5.2.1, "Heroic Inspiration")', () => {
  test('of two d20s the lower one is rerolled: always the better choice, with advantage or disadvantage', () => {
    const r = get('rerollD20Pair');
    assert.deepEqual(J(r('advantage', 3, 12, dice(18))), { d20a: 18, d20b: 12, which: 'a', from: 3, to: 18, effective: 18 });
    assert.deepEqual(J(r('disadvantage', 15, 2, dice(9))), { d20a: 15, d20b: 9, which: 'b', from: 2, to: 9, effective: 9 });
    assert.deepEqual(J(r('normal', 5, 11, dice(14))), { d20a: 14, d20b: 14, which: 'a', from: 5, to: 14, effective: 14 }, 'a single die is that die');
    // a roll from the roll surface: the bonuses are kept, the die changes
    const rr = get('rerollRollResult')({ label: 'WIS save', nat: 4, d20a: 4, d20b: 4, advMode: 'normal', total: 7 }, dice(15));
    assert.equal(rr.total, 18);
    assert.deepEqual(J(rr.rerolled), { feature: 'Heroic Inspiration', from: 4, to: 15, was: 7 });
  });
  const live = (id, atk, over = {}) => ({ ...world(id, over), activeAttack: { id: 'a1', attackerId: 'p', targetId: 'o', startedTs: 1, ...atk } });
  test('the attacker\'s to-hit d20 on a miss: offered at 2024 only, rerolled, and spent', () => {
    const atk = { d20a: 3, d20b: 3, advMode: 'normal', toHit: 5, targetAc: 13, hit: false, components: [] };
    const opts = (st) => under(st, () => A.attackFeatureOptions(st, st.activeAttack, 'attacker').map(o => o.key));
    assert.ok(!opts(live('2014', atk, { p: { inspiration: true } })).includes('heroicAttack'), '2014 has no reroll');
    assert.ok(!opts(live('2024', atk)).includes('heroicAttack'), 'not without it');
    const st = live('2024', atk, { p: { inspiration: true } });
    assert.ok(opts(st).includes('heroicAttack'));
    const next = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: 'a1', feature: 'heroicAttack', rng: dice(15) });
    assert.equal(next.activeAttack.d20a, 15);
    assert.equal(next.activeAttack.hit, true, '15 + 5 against AC 13');
    assert.equal(next.entities.p.inspiration, undefined, 'spent');
    assert.match(next.chat[next.chat.length - 1].text, /Heroic Inspiration and rerolls the d20: 3 becomes 15/);
  });
  test('the target\'s failed save, offered to the target', () => {
    const atk = { hit: true, components: [], effect: { save: { ability: 'WIS', dc: 15 } },
      saveResult: { ability: 'WIS', dc: 15, d20a: 5, d20b: 5, advMode: 'normal', roll: 5, mod: 2, total: 7, success: false } };
    const st = live('2024', atk, { o: { inspiration: true, type: 'PC' } });
    assert.ok(under(st, () => A.attackFeatureOptions(st, st.activeAttack, 'target')).some(o => o.key === 'heroicSave'));
    const next = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: 'a1', feature: 'heroicSave', rng: dice(14) });
    assert.equal(next.activeAttack.saveResult.total, 16);
    assert.equal(next.activeAttack.saveResult.success, true);
    assert.equal(next.entities.o.inspiration, undefined);
  });
  test('a damage die: the lowest one is rerolled', () => {
    const atk = { hit: true, d20a: 15, toHit: 5, targetAc: 13, components: [{ id: 'c', type: 'Slashing', modifier: 3,
      dice: [{ sides: 8, result: 6 }, { sides: 8, result: 1 }], diceSum: 7 }] };
    const st = live('2024', atk, { p: { inspiration: true } });
    const next = A.reducer(st, { type: 'ATTACK_FEATURE', attackId: 'a1', feature: 'heroicDamage', rng: () => 6.5 / 8 });
    const d = next.activeAttack.components[0].dice;
    assert.deepEqual(d.map(x => x.result), [6, 7]);
    assert.equal(next.activeAttack.components[0].diceSum, 13);
    assert.equal(next.entities.p.inspiration, undefined);
  });
  test('the host spends a reroll made on the roll surface only at 2024, and only if held', () => {
    const s24 = world('2024', { p: { inspiration: true } });
    assert.equal(A.reducer(s24, { type: 'INSPIRATION_REROLL_SPEND', entityId: 'p' }).entities.p.inspiration, undefined);
    const s14 = world('2014', { p: { inspiration: true } });
    assert.equal(A.reducer(s14, { type: 'INSPIRATION_REROLL_SPEND', entityId: 'p' }).entities.p.inspiration, true);
  });
  test('the roll surface offers the reroll after a roll, at 2024 only', () => {
    const S = get('PlayerRollSurface');
    for (const id of ['2014', '2024']) {
      const st = world(id, { p: { inspiration: true } });
      let rerolled = null;
      const onRoll = (o) => ({ id: o.id, kind: o.kind, label: o.label, nat: 4, d20a: 4, d20b: 4, advMode: 'normal', total: 7 });
      const onReroll = (res) => { rerolled = res; return { ...res, total: 20, rerolled: { from: 4, to: 17 } }; };
      const tree = under(st, () => H.renderTree(S, { state: st, entityId: 'p', onRoll, onReroll, kinds: ['save'] }));
      const row = tree.root.findAll(n => n.type === 'button' && /Roll WIS save/.test(n.props['aria-label'] || ''))[0];
      under(st, () => H.act(() => row.props.onClick()));
      const btn = tree.root.findAll(n => n.type === 'button' && /Reroll with/.test(String(n.props.children)));
      if (id === '2014') { assert.equal(btn.length, 0, '2014: no reroll'); tree.unmount(); continue; }
      assert.equal(btn.length, 1);
      assert.match(String(btn[0].props.children), /Reroll with Heroic Inspiration/);
      under(st, () => H.act(() => btn[0].props.onClick()));
      assert.equal(rerolled.total, 7);
      assert.equal(tree.root.findAll(n => n.type === 'button' && /Reroll with/.test(String(n.props.children))).length, 0, 'once');
      tree.unmount();
    }
  });
});

describe('Spells per turn', () => {
  const lib = (name) => A.spellFromLibrary(A.STANDARD_SPELLS.find(s => s.name === name));
  const caster = (o = {}) => ({ id: 'c', name: 'Mage', type: 'PC', class: 'Wizard', level: 5, stats: { int: 16 },
    conditions: [], hp: { current: 20, max: 20 }, spellSlotsUsed: {}, items: [], economy: A.baseEconomy(),
    spellbook: [...['Fire Bolt', 'Magic Missile', 'Shield'].map(n => ({ ...lib(n), prepared: true })),
      // a wizard's levelled bonus-action spell: Magic Missile cast as one
      { ...lib('Magic Missile'), id: 'qm', name: 'Quick Missile', prepared: true, castingTime: { type: 'bonus', amount: 1, unit: 'bonus action' } },
      { ...lib('Magic Missile'), id: 'mm2', name: 'Second Missile', prepared: true }], ...o });
  const castWorld = (id, c = caster()) => ({ entities: { c }, table: { rulesVersion: rv(id) }, chat: [], claims: {}, castTransactions: {},
    initiative: { active: true, entries: [{ entityId: 'c' }, { entityId: 'x' }], turn: 0, round: 1 }, tokens: {} });
  const cast = (st, name, over = {}) => {
    const spellId = st.entities.c.spellbook.find(s => s.name === name).id || name;
    const r = under(st, () => A.prepareSpellCast(st, { casterId: 'c', spellId, isDM: true, targetIds: ['c'], ...over }));
    return r;
  };
  const commit = (st, r) => under(st, () => A.commitSpellCast(st, r.plan));
  test('2014: after a levelled bonus-action spell, only an action cantrip (SRD 5.1, "Bonus Action")', () => {
    let st = castWorld('2014');
    const hw = cast(st, 'Quick Missile');
    assert.equal(hw.ok, true, JSON.stringify(hw));
    st = commit(st, hw);
    assert.equal(cast(st, 'Magic Missile').reason, 'bonus-action-spell-rule');
    assert.equal(cast(st, 'Fire Bolt').ok, true);
    assert.equal(st.entities.c.slotSpellTurn, undefined, 'nothing new is recorded at 2014');
  });
  test('2024: a bonus-action spell and an action spell on one turn, if only one expends a slot', () => {
    let st = castWorld('2024');
    st = commit(st, cast(st, 'Quick Missile'));
    assert.equal(st.entities.c.slotSpellTurn, '1:0');
    const mm = cast(st, 'Magic Missile');
    assert.equal(mm.ok, false);
    assert.equal(mm.reason, 'one-slot-per-turn');
    assert.match(mm.explanation, /only one spell slot can be expended on a turn/);
    assert.equal(cast(st, 'Fire Bolt').ok, true, 'a cantrip uses no slot');
    // the 2014 rule is gone: a cantrip first, then a levelled bonus-action spell
    let st2 = castWorld('2024');
    st2 = commit(st2, cast(st2, 'Fire Bolt'));
    assert.equal(cast(st2, 'Quick Missile').ok, true, 'no bonus-action spell rule at 2024');
    // the GM's override still goes through
    assert.equal(cast(st, 'Magic Missile', { override: true }).ok, true);
  });
  test('2024: the limit is per turn, any turn: the next turn allows another slot', () => {
    let st = castWorld('2024');
    st = commit(st, cast(st, 'Magic Missile'));
    const next = { ...st, initiative: { ...st.initiative, turn: 1 } };
    // Shield on another creature's turn: a reaction, and a new turn
    const sh = cast(next, 'Shield', { trigger: 'hit by an attack' });
    assert.equal(sh.ok, true, JSON.stringify(sh));
    const after = commit(next, sh);
    assert.equal(after.entities.c.slotSpellTurn, '1:1');
    // a second slot on that same turn is refused, whatever else allows it
    const fresh = { ...after, entities: { c: { ...after.entities.c, economy: A.baseEconomy() } } };
    assert.equal(cast(fresh, 'Shield', { trigger: 'hit by an attack' }).reason, 'one-slot-per-turn');
    // out of combat there are no turns
    const calm = { ...st, initiative: { active: false, entries: [], turn: 0, round: 0 } };
    assert.notEqual(cast(calm, 'Second Missile').reason, 'one-slot-per-turn');
  });
  test('2024: only a spell slot counts: a cantrip, a ritual and a feature\'s use do not', () => {
    let st = castWorld('2024');
    st = commit(st, cast(st, 'Magic Missile'));
    const refuse = (src) => under(st, () => get('oneSlotPerTurnRefusal')(st, st.entities.c, src));
    assert.equal(refuse('standard').reason, 'one-slot-per-turn');
    assert.equal(refuse('pact').reason, 'one-slot-per-turn', 'a Pact Magic slot is a spell slot');
    for (const src of ['cantrip', 'ritual', 'feature', 'none']) assert.equal(refuse(src), null, src);
    const st14 = { ...st, table: { rulesVersion: rv('2014') } };
    assert.equal(under(st14, () => get('oneSlotPerTurnRefusal')(st14, st.entities.c, 'standard')), null, '2014 has no such limit');
  });
  test('the cast review says it before the cast, under the table\'s rule', () => {
    const review = (st, name) => under(st, () => A.castReview(st, { casterId: 'c', spell: st.entities.c.spellbook.find(s => s.name === name), castLevel: 1 }));
    let st = castWorld('2024');
    const w0 = review(st, 'Quick Missile').warnings.map(w => w.id);
    assert.ok(!w0.includes('bonusAction'), '2024 has no bonus-action warning');
    assert.ok(w0.includes('slotPerTurn'));
    st = commit(st, cast(st, 'Quick Missile'));
    const blocked = review(st, 'Second Missile').warnings.find(w => w.id === 'slotPerTurn');
    assert.equal(blocked.blocking, true);
    const st14 = castWorld('2014');
    const w14 = review(st14, 'Quick Missile').warnings.map(w => w.id);
    assert.ok(w14.includes('bonusAction'));
    assert.ok(!w14.includes('slotPerTurn'));
  });
});

describe('The ruleset objects', () => {
  test('both modules are the 2024 ones at a 2024 table, with their SRD citations', () => {
    const R = A.RULESETS;
    assert.equal(R['2014'].modules.inspiration.use, 'advantage');
    assert.equal(R['2024'].modules.inspiration.use, 'reroll');
    assert.equal(R['2014'].modules.slotPerTurn.bonusActionRule, true);
    assert.equal(R['2024'].modules.slotPerTurn.oneSlotPerTurn, true);
    assert.ok(!R['2024'].pending.includes('inspiration') && !R['2024'].pending.includes('slotPerTurn'));
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '..', 'rulesets.js'), 'utf8');
    assert.match(src, /SRD 5\.2\.1, Rules Glossary, "Heroic Inspiration"/);
    assert.match(src, /SRD 5\.2\.1, Spells, Casting Spells, Casting Time, "One Spell with a Spell\s+\/\/ Slot per Turn"/);
    assert.match(src, /SRD 5\.1, Character Details, "Inspiration"/);
  });
  test('a GM may take either procedure from the other ruleset', () => {
    const st = world('2024', { p: { inspiration: true } });
    st.table.ruleModules = { inspiration: '2014' };
    const opts = under(st, () => A.rollOptionsFor(st, 'p'));
    assert.ok(opts.find(o => o.id === 'save:wis').offered.some(m => m.id === 'inspiration:p'), '2014 Inspiration at a 2024 table');
  });
});
