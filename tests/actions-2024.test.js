'use strict';
// v26.143, R6: the 2024 actions (CONTRACT 11oi). Each rule is checked against
// SRD 5.2.1, Rules Glossary; the entry is named beside its tests. The 2014
// table keeps the SRD 5.1 rules, and each test that changes between the two
// runs at both tables.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const get = (n) => H.get(n);
const J = (v) => JSON.parse(JSON.stringify(v));
const under = (st, fn) => get('withTableRules')(st, fn);
const face = (n) => () => (n - 1) / 20 + 0.001;
const lines = (before, after) => (after.chat || []).slice((before.chat || []).length).map(m => m.text);

const world = (id, { orc = {}, pc = {} } = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.table = { ...(st.table || {}), rulesVersion: id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014' };
  st.entities = {
    // STR 16 (+3), level 5 (+3): the 2024 DC is 8 + 3 + 3 = 14
    pc: { id: 'pc', name: 'Bryn', type: 'PC', class: 'Fighter', level: 5, classes: [{ class: 'Fighter', level: 5 }],
      stats: { str: 16, dex: 14, con: 12, int: 10, wis: 12, cha: 14 },
      skillProfs: { Athletics: 'proficient', Persuasion: 'proficient', Stealth: 'proficient', Perception: 'proficient' },
      conditions: [], hp: { current: 40, max: 40 }, economy: A.baseEconomy(), speed: 30, weapons: [], items: [], ...pc },
    orc: { id: 'orc', name: 'Orc', type: 'Monster', size: 'Medium', stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 },
      conditions: [], hp: { current: 15, max: 15 }, economy: A.baseEconomy(), speed: 30, ...orc },
    al: { id: 'al', name: 'Ally', type: 'PC', stats: { str: 10 }, conditions: [], hp: { current: 10, max: 10 }, economy: A.baseEconomy(), speed: 30 },
  };
  st.tokens = { tp: { id: 'tp', entityId: 'pc', mapId: 'm', x: 0, y: 0, visible: true },
    to: { id: 'to', entityId: 'orc', mapId: 'm', x: 50, y: 0, visible: true },
    ta: { id: 'ta', entityId: 'al', mapId: 'm', x: 0, y: 50, visible: true } };
  st.maps = { m: { id: 'm', ambientLight: 'bright' } };
  st.currentMapId = 'm';
  st.initiative = { active: true, entries: [{ entityId: 'pc' }, { entityId: 'orc' }, { entityId: 'al' }], turn: 0, round: 1 };
  return st;
};
const act = (st, entityId, actionId, details = {}, rng = face(10)) =>
  A.reducer(st, { type: 'STANDARD_ACTION', entityId, actionId, details, isDM: true, rng });
const contest = (st, extra) => A.reducer(st, { type: 'CONTEST_RESOLVE', attackerId: 'pc', targetId: 'orc', isDM: true, ...extra });

describe('Unarmed Strike: grapple and shove (SRD 5.2.1 "Unarmed Strike", "Grappling")', () => {
  test('2014: a contest of Athletics; 2024: a Strength or Dexterity save against 8 + Strength modifier + Proficiency Bonus', () => {
    const c14 = contest(world('2014'), { kind: 'grapple', aD20: 15, bD20: 5 });
    assert.match(lines(world('2014'), c14)[0], /^Bryn Athletics 21 vs Orc Athletics 8 - Orc is Grappled\.$/);
    const st = world('2024');
    const won = contest(st, { kind: 'grapple', bD20: 5 });
    assert.equal(lines(st, won)[0], 'Orc STR save 8 against DC 14 - Orc is Grappled.');
    assert.ok(won.entities.orc.conditions.includes('Grappled'));
    assert.equal(won.entities.orc.grappleEscapeDc, 14, 'the escape DC is the same');
    assert.equal(won.entities.pc.grapplingId, 'orc');
    const lost = contest(st, { kind: 'grapple', bD20: 11 });
    assert.equal(lines(st, lost)[0], 'Orc STR save 14 against DC 14 - Orc resists.', 'meeting the DC saves');
  });
  test('the target chooses the save; with no choice, its better one', () => {
    const st = world('2024', { orc: { stats: { str: 8, dex: 18 } } });
    assert.match(lines(st, contest(st, { kind: 'shove', mode: 'prone', bD20: 5 }))[0], /^Orc DEX save 9 against DC 14/);
    assert.match(lines(st, contest(st, { kind: 'shove', mode: 'prone', bD20: 5, defenderSkill: 'Athletics' }))[0], /^Orc STR save 4 against DC 14/);
    const pushed = contest(world('2024'), { kind: 'shove', mode: 'push', bD20: 2 });
    assert.equal(pushed.tokens.to.x, 100, 'pushed 5 feet');
    const prone = contest(world('2024'), { kind: 'shove', mode: 'prone', bD20: 2 });
    assert.ok(prone.entities.orc.conditions.includes('Prone'));
  });
  test('the escape: a check against the escape DC under 2024, a contest under 2014', () => {
    const st = contest(world('2024'), { kind: 'grapple', bD20: 2 });
    const fail = A.reducer(st, { type: 'GRAPPLE_ESCAPE', escaperId: 'orc', skill: 'Athletics', escaperD20: 10 });
    assert.equal(lines(st, fail).at(-1), 'Orc fails to escape Bryn (Athletics 13 against DC 14)');
    const ok = A.reducer(st, { type: 'GRAPPLE_ESCAPE', escaperId: 'orc', skill: 'Athletics', escaperD20: 11 });
    assert.equal(lines(st, ok).at(-1), "Orc escapes Bryn's grapple (Athletics 14 against DC 14)");
    assert.ok(!ok.entities.orc.conditions.includes('Grappled'));
    assert.equal(ok.entities.orc.grappleEscapeDc, null);
    // through the contest flow's escape as well
    const flow = A.reducer(st, { type: 'CONTEST_RESOLVE', kind: 'escape', attackerId: 'orc', targetId: 'pc', attackerSkill: 'Athletics', aD20: 11, isDM: true });
    assert.match(lines(st, flow).at(-1), /^Orc Athletics 14 against DC 14 - Orc escapes\.$/);
    const s14 = contest(world('2014'), { kind: 'grapple', aD20: 15, bD20: 5 });
    const c14 = A.reducer(s14, { type: 'GRAPPLE_ESCAPE', escaperId: 'orc', skill: 'Athletics', escaperD20: 10, grapplerD20: 10 });
    assert.equal(lines(s14, c14).at(-1), 'Orc fails to escape Bryn (13 vs 16)');
  });
  test('the preview, and the sheet\'s escape buttons, say which rule applies', () => {
    const st = world('2024');
    const pv = under(st, () => A.contestPreview(st, { attackerId: 'pc', targetId: 'orc', kind: 'grapple' }));
    assert.deepEqual(J([pv.resolution, pv.dc, pv.saves.map(x => [x.ability, x.modifier])]), ['save', 14, [['str', 3], ['dex', 1]]]);
    const p14 = under(world('2014'), () => A.contestPreview(world('2014'), { attackerId: 'pc', targetId: 'orc', kind: 'grapple' }));
    assert.equal(p14.resolution, 'contest');
    const held = contest(st, { kind: 'grapple', bD20: 2 });
    assert.match(under(held, () => A.grappleEscapeTitle(held.entities.orc, 'Acrobatics')), /^Dexterity \(Acrobatics\) check against the grapple's escape DC of 14$/);
    assert.match(under(world('2014'), () => A.grappleEscapeTitle(held.entities.orc, 'Athletics')), /^Contested Strength/);
  });
});

describe('Hide (SRD 5.2.1 "Hide [Action]")', () => {
  const unseen = (id) => world(id, { orc: { conditions: ['Blinded'] } });
  test('2024: not while an enemy can see you; 2014 tries and is spotted', () => {
    const st = world('2024');
    const out = act(st, 'pc', 'hide', {}, face(18));
    assert.match(lines(st, out)[0], /cannot take the Hide action: you must be heavily obscured or behind three-quarters cover, out of every enemy's sight - Orc can see Bryn/);
    assert.equal(out.entities.pc.economy.action, false, 'nothing spent');
    const s14 = world('2014');
    assert.match(lines(s14, act(s14, 'pc', 'hide', {}, face(18))).join('\n'), /Orc can see them clearly, so the attempt fails/);
  });
  test('2024: below DC 15 is not hidden; at 15 or more, Hidden and Invisible, the total its DC', () => {
    const st = unseen('2024');
    // Stealth is DEX +2 and proficiency +3: a d20 of 10 makes exactly 15
    const low = act(st, 'pc', 'hide', {}, face(10));
    assert.deepEqual(J(low.entities.pc.conditions), ['Hidden', 'Invisible']);
    assert.equal(low.entities.pc.hideCheck, 15);
    assert.equal(low.entities.pc.conditionSources.Invisible, 'hide');
    const miss = act(st, 'pc', 'hide', {}, face(9));
    assert.deepEqual(J(miss.entities.pc.conditions), [], '14 is below 15');
    assert.match(lines(st, miss)[0], /Stealth 14\. Below DC 15: not hidden\./);
    const s14 = act(unseen('2014'), 'pc', 'hide', {}, face(2));
    assert.deepEqual(J(s14.entities.pc.conditions), ['Hidden'], '2014: no DC, no Invisible');
  });
  test('behind three-quarters or total cover an enemy that could see you does not stop it', () => {
    const st = world('2024');
    // a window: it blocks the way but not the view
    st.blockZones = { m: [{ id: 'w', x: 20, y: -100, w: 10, h: 200, opaque: false }] };
    assert.equal(A.canSeeCreature(st, 'orc', 'pc').canSee, true);
    const out = act(st, 'pc', 'hide', {}, face(15));
    assert.ok(out.entities.pc.conditions.includes('Hidden'), JSON.stringify(lines(st, out)));
  });
  test('found by a Search: no longer hidden, and the Invisible goes with it; an Invisible from a spell stays', () => {
    let st = act(unseen('2024'), 'pc', 'hide', {}, face(11));
    st = { ...st, entities: { ...st.entities, orc: { ...st.entities.orc, conditions: [] } }, initiative: { ...st.initiative, turn: 1 } };
    const miss = act(st, 'orc', 'search', { skill: 'Perception' }, face(14));   // 14 + 0 against 16
    assert.ok(miss.entities.pc.conditions.includes('Hidden'));
    const found = act(st, 'orc', 'search', { skill: 'Perception' }, face(16));
    assert.deepEqual(J(found.entities.pc.conditions), []);
    assert.equal(found.entities.pc.conditionSources?.Invisible, undefined);
    assert.ok(lines(st, found).includes('Bryn is no longer hidden: Orc has found them.'));
    const spell = { ...st, entities: { ...st.entities, pc: { ...st.entities.pc, conditionSources: {} } } };
    const kept = A.revealHidden(spell, 'pc', 'it attacked');
    assert.deepEqual(J(kept.entities.pc.conditions), ['Invisible']);
  });
  test('an enemy that comes to see it plainly finds it, Invisible from the hide or not', () => {
    let st = act(unseen('2024'), 'pc', 'hide', {}, face(11));
    st = { ...st, entities: { ...st.entities, orc: { ...st.entities.orc, conditions: [] } } };
    const out = A.updateHiddenFor(st, 'pc').state;
    assert.deepEqual(J(out.entities.pc.conditions), []);
    assert.ok(lines(st, out).includes('Orc spots Bryn: Orc can see them clearly.'));
  });
  test('2024: found by one enemy is found; 2014: hidden from the rest', () => {
    for (const id of ['2014', '2024']) {
      let st = unseen(id);
      st.entities.ogre = { id: 'ogre', name: 'Ogre', type: 'Monster', stats: { wis: 7 }, conditions: ['Blinded'], hp: { current: 9, max: 9 }, economy: A.baseEconomy() };
      st.tokens.tg = { id: 'tg', entityId: 'ogre', mapId: 'm', x: 0, y: 300, visible: true };
      st = act(st, 'pc', 'hide', {}, face(11));
      st = { ...st, entities: { ...st.entities, orc: { ...st.entities.orc, conditions: [] } }, initiative: { ...st.initiative, turn: 1 } };
      const out = act(st, 'orc', 'search', { skill: 'Perception' }, face(16));
      assert.equal(out.entities.pc.conditions.includes('Hidden'), id === '2014', id);
    }
  });
});

describe('Search, Study and Influence (SRD 5.2.1 "Search", "Study", "Influence [Action]", "Attitude")', () => {
  test('Search offers the ruleset\'s skills', () => {
    const opt = (id) => under(world(id), () => A.detailOptions(A.STANDARD_ACTION_DEFS.search.details[0], null));
    assert.deepEqual(J(opt('2014')), ['Perception', 'Investigation']);
    assert.deepEqual(J(opt('2024')), ['Insight', 'Medicine', 'Perception', 'Survival']);
    const st = world('2014');
    assert.match(lines(st, act(st, 'pc', 'search', { skill: 'Survival' }))[0], /cannot take the Search action: missing details/);
  });
  test('Study and Influence are 2024 actions only', () => {
    for (const id of ['2014', '2024']) {
      const st = world(id);
      const ids = under(st, () => A.selectActionDrawer(st, { entityId: 'pc' }).sections.flatMap(s => s.options).map(o => o.id));
      assert.equal(ids.includes('study') && ids.includes('influence'), id === '2024', id);
      const v = under(st, () => A.validateStandardAction(st, { entityId: 'pc', actionId: 'study', details: { skill: 'Arcana' }, isDM: true }));
      assert.equal(v.ok, id === '2024', id);
    }
    assert.deepEqual(J(under(world('2024'), () => A.standardActionKeys()).slice(-2)), ['study', 'influence']);
  });
  test('Study: an Intelligence check with an area of knowledge', () => {
    const st = world('2024');
    const out = act(st, 'pc', 'study', { skill: 'Arcana', subject: 'the rune' }, face(12));
    assert.equal(lines(st, out)[0], 'Bryn Studies the rune, using Arcana. Arcana 12. The GM says what it recalls.');
    assert.equal(out.entities.pc.economy.action, true);
  });
  test('Influence: advantage on a Friendly creature, disadvantage on a Hostile one, DC 15 or its Intelligence', () => {
    const urge = { targetId: 'orc', skill: 'Persuasion', urge: 'let us pass' };
    const run = (orc, rng) => { const st = world('2024', { orc }); return lines(st, act(st, 'pc', 'influence', urge, rng))[0]; };
    // a d20 of 3 then 15: advantage keeps 15, disadvantage keeps 3
    const two = () => { let i = 0; return () => [0.101, 0.701][i++ % 2]; };
    assert.match(run({ attitude: 'Friendly' }, two()), /Persuasion 20 against DC 15 \(advantage from its attitude\): it does as urged if it is hesitant/);
    assert.match(run({ attitude: 'Hostile' }, two()), /Persuasion 8 against DC 15 \(disadvantage from its attitude\): it does not, and the same urging must wait 24 hours/);
    assert.match(run({}, face(15)), /Persuasion 20 against DC 15: it does as urged/);
    assert.match(run({ stats: { int: 19 } }, face(15)), /Persuasion 20 against DC 19/);
    assert.equal(A.attitudeOf({}), 'Indifferent', 'the default');
  });
  test('a creature\'s attitude is the GM\'s: never in a player\'s view; set on its sheet', () => {
    const st = { ...world('2024', { orc: { attitude: 'Hostile' } }), claims: { p1: { pc: 'pc', familiars: [] } } };
    assert.equal(A.filterStateForPlayer(st, 'p1').entities.orc.attitude, undefined);
    assert.equal(st.entities.orc.attitude, 'Hostile');
  });
});

describe('Help, Magic and Utilize (SRD 5.2.1 "Help [Action]", "Magic [Action]", "Utilize [Action]")', () => {
  test('2024: help with a check names one of the helper\'s proficiencies, and only that skill gains advantage', () => {
    const st = world('2024');
    const no = act(st, 'pc', 'help', { targetId: 'al', purpose: 'climbing' });
    assert.match(lines(st, no)[0], /missing details - still needed: With which of your proficiencies\?/);
    const bad = act(st, 'pc', 'help', { targetId: 'al', purpose: 'climbing', skill: 'Arcana' });
    assert.match(lines(st, bad)[0], /must be one of Athletics or Perception or Persuasion or Stealth/);
    const out = act(st, 'pc', 'help', { targetId: 'al', purpose: 'climbing', skill: 'Athletics' });
    const offered = (skill) => A.rollOptionsFor(out, 'al').find(o => o.id === `skill:${skill}`).offered.length;
    assert.equal(offered('Athletics'), 1);
    assert.equal(offered('Stealth'), 0);
    const s14 = world('2014');
    const o14 = act(s14, 'pc', 'help', { targetId: 'al', purpose: 'climbing' });
    assert.equal(A.rollOptionsFor(o14, 'al').find(o => o.id === 'skill:Stealth').offered.length, 1, '2014: any check');
  });
  test('the drawer names the 2024 actions and says what each does', () => {
    const opts = (id) => { const st = world(id); return under(st, () => A.selectActionDrawer(st, { entityId: 'pc' }).sections.flatMap(s => s.options)); };
    const by = (id, k) => opts(id).find(o => o.id === k);
    assert.deepEqual([by('2014', 'castAction').label, by('2014', 'useObject').label], ['Cast a Spell', 'Use an Object']);
    assert.equal(by('2024', 'useObject').label, 'Utilize');
    assert.match(by('2024', 'grapple').desc, /^Unarmed Strike: the target makes a Strength or Dexterity save/);
    assert.match(by('2014', 'grapple').desc, /^Replace one attack with a grapple/);
    const caster = world('2024', { pc: { class: 'Wizard', classes: [{ class: 'Wizard', level: 5 }], spellbook: [{ id: 'mm', name: 'Magic Missile', level: 1, prepared: true, castingTime: '1 action' }] } });
    const cast = under(caster, () => A.selectActionDrawer(caster, { entityId: 'pc' }).sections.flatMap(s => s.options).find(o => o.id === 'castAction'));
    assert.equal(cast.label, 'Magic');
  });
  test('the 2024 ruleset no longer lists grapple or hiding as following 2014', () => {
    // v26.146 (R7): weapon mastery has landed too, so none is pending (11ol)
    assert.equal(A.RULESETS['2024'].pending.includes('grapple') || A.RULESETS['2024'].pending.includes('hiding'), false);
  });
});
