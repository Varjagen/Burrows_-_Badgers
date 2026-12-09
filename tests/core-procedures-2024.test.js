'use strict';
// v26.116, R4: the 2024 core procedures (CONTRACT 11nh).
//
// Each rule is checked against the SRD 5.2.1 text; the section is named in
// the test. Every test runs the same creature under both rulesets: the 2014
// answer is the one the engine gave before this release, the 2024 answer the
// SRD 5.2.1 one. Procedures follow the TABLE (withTableRules), so a 2014
// character at a 2024 table gets the 2024 procedure.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const J = (v) => JSON.parse(JSON.stringify(v));
const RULESETS = get('RULESETS');
const C = get('RULESET_CONTEXT');
const reducer = get('reducer');
const migrateState = get('migrateState');

const pc = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2014', class: 'Fighter', level: 5,
  classes: [{ class: 'Fighter', level: 5 }], hp: { current: 40, max: 40 }, conditions: [], speed: 30,
  stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 10 }, saveProfs: { str: true, con: true },
  skillProfs: { Athletics: true, Perception: true }, hitDicePools: [{ sides: 10, max: 6, spent: 6 }], spellbook: [], ...over,
});
const table = (id, ents = { p: pc() }, extra = {}) => ({
  entities: ents, tokens: {}, maps: { m: { id: 'm' } }, currentMapId: 'm', chat: [], claims: {},
  table: { rulesVersion: id === '2024' ? 'dnd5e-2024' : 'dnd5e-2014', ...extra },
});
// Run `fn` under a table's rules (as every entry point does).
const at = (id, fn, extra = {}) => get('withTableRules')(table(id, undefined, extra), fn);
const both = (fn) => ({ '2014': at('2014', fn), '2024': at('2024', fn) });

describe('Exhaustion (SRD 5.2.1, Rules Glossary, "Exhaustion [Condition]")', () => {
  test('2024: each level takes 2 from every D20 Test and 5 ft from Speed; 2014 keeps its table', () => {
    const e = pc({ exhaustion: 3 });
    const fresh = pc();
    const pen = both(() => get('d20TestPenalty')(e));
    assert.deepEqual(pen, { '2014': 0, '2024': 6 });
    for (const [name, f] of [['savingThrowMod', (x) => get('savingThrowMod')(x, 'str')],
      ['abilityCheckMod', (x) => get('abilityCheckMod')(x, 'dex')], ['skillCheckMod', (x) => get('skillCheckMod')(x, 'Athletics')]]) {
      const base = at('2014', () => f(fresh));
      assert.equal(at('2014', () => f(e)), base, `${name}: 2014 exhaustion is not a number`);
      assert.equal(at('2024', () => f(e)), base - 6, `${name}: 2024 takes 6 at level 3`);
    }
    // a stat block's printed numbers too
    const ogre = { id: 'o', name: 'Ogre', type: 'NPC', stats: { str: 19 }, saveBonuses: { str: 7 }, skillBonuses: { Athletics: 9 }, exhaustion: 2, conditions: [] };
    assert.equal(at('2024', () => get('savingThrowMod')(ogre, 'str')), 3);
    assert.equal(at('2024', () => get('skillCheckMod')(ogre, 'Athletics')), 5);
    // initiative is a Dexterity check
    assert.equal(at('2024', () => get('initiativeModifierOf')(e)), at('2014', () => get('initiativeModifierOf')(e)) - 6);
  });
  test('2024: attack rolls and death saves lose it in the d20 service, named in the breakdown', () => {
    const e = pc({ exhaustion: 2 });
    const resolve = get('resolveD20');
    const rng = () => 0.5;
    const a14 = at('2014', () => resolve(e, { kind: 'attack', mod: 5, rng }));
    const a24 = at('2024', () => resolve(e, { kind: 'attack', mod: 5, rng }));
    assert.equal(a24.total, a14.total - 4);
    assert.ok(a24.audit.some(x => x.label === 'Exhaustion 2' && x.value === -4));
    assert.ok(!a14.audit.some(x => /Exhaustion/.test(x.label)));
    const d24 = at('2024', () => resolve(e, { kind: 'death', rng }));
    assert.equal(d24.total, at('2014', () => resolve(e, { kind: 'death', rng })).total - 4);
    // a save resolved through the service is not charged twice
    const s14 = at('2014', () => resolve(e, { kind: 'save', ability: 'str', rng }));
    const s24 = at('2024', () => resolve(e, { kind: 'save', ability: 'str', rng }));
    assert.equal(s24.total, s14.total - 4);
  });
  test('passive scores are not rolls: they keep their value', () => {
    const e = pc({ exhaustion: 4 });
    assert.equal(at('2024', () => get('passivePerceptionOf')(e).base), at('2024', () => get('passivePerceptionOf')(pc()).base));
    assert.equal(at('2014', () => get('passivePerceptionOf')(e).base), at('2014', () => get('passivePerceptionOf')(pc()).base));
    assert.equal(at('2024', () => get('passiveCheckOf')(e, 'Perception')), at('2024', () => get('passiveCheckOf')(pc(), 'Perception')));
  });
  test('speed: 2014 halves at level 2; 2024 takes 5 ft a level', () => {
    const e = pc({ exhaustion: 2 });
    const walk = (x) => get('moveBudget')(x, { mode: 'walk' }).speed;
    assert.equal(at('2014', () => walk(e)), 15);
    assert.equal(at('2024', () => walk(e)), 20);
    assert.equal(at('2024', () => walk(pc({ exhaustion: 5 }))), 5);
  });
  test('no hit point halving under 2024; level 6 is death under both', () => {
    const e = pc({ exhaustion: 4 });
    assert.equal(at('2014', () => get('exhaustionHpMultiplier')(e)), 0.5);
    assert.equal(at('2024', () => get('exhaustionHpMultiplier')(e)), 1);
    for (const id of ['2014', '2024']) {
      const r = at(id, () => get('setExhaustionLevel')(pc({ exhaustion: 5 }), 6));
      assert.equal(r.died, true, id);
      assert.ok(r.entity.conditions.includes('Dead'));
    }
  });
  test('a long rest removes a level; 2024 asks no food or drink of it', () => {
    const e = pc({ exhaustion: 2 });
    assert.equal(at('2014', () => get('exhaustionAfterLongRest')(e, { foodAndDrink: false })).to, 2);
    assert.equal(at('2024', () => get('exhaustionAfterLongRest')(e, { foodAndDrink: false })).to, 1);
    assert.equal(at('2014', () => get('exhaustionAfterLongRest')(e)).to, 1);
  });
  test('the track, the sheet\'s roll list and the tooltip say what a level means at this table', () => {
    const Track = get('ExhaustionTrack');
    const h24 = withRender('2024', () => H.renderToString(Track, { level: 2 }));
    assert.match(h24, /title="3\. -6 to D20 Tests, Speed -15 ft"/);
    assert.match(h24, /-4 to D20 Tests, Speed -10 ft/);
    assert.match(h24, /title="6\. Death"/);
    const h14 = withRender('2014', () => H.renderToString(Track, { level: 2 }));
    assert.match(h14, /title="3\. Disadvantage on attack rolls and saving throws"/);
    const opts = (id) => withRender(id, () => get('rollOptionsFor')(table(id, { p: pc({ exhaustion: 1 }) }), 'p', { kinds: ['save'] }));
    const str24 = opts('2024').find(o => o.key === 'str');
    assert.ok(str24.breakdown.some(b => b.source === 'exhaustion' && b.value === -2));
    assert.equal(str24.modifier, str24.breakdown.reduce((n, b) => n + b.value, 0), 'the parts add up to the number shown');
    assert.ok(!opts('2014').find(o => o.key === 'str').breakdown.some(b => b.source === 'exhaustion'));
  });
  test('the GM may keep 2014 exhaustion at a 2024 table, or take the 2024 rule at a 2014 one', () => {
    const e = pc({ exhaustion: 3 });
    assert.equal(at('2024', () => get('d20TestPenalty')(e), { ruleModules: { exhaustion: '2014' } }), 0);
    assert.equal(at('2014', () => get('d20TestPenalty')(e), { ruleModules: { exhaustion: '2024' } }), 6);
  });
});

function withRender(id, fn) {
  const prev = C.render, prevM = C.renderModules;
  C.render = id; C.renderModules = null;
  try { return fn(); } finally { C.render = prev; C.renderModules = prevM; }
}

describe('Surprise (SRD 5.2.1, Rules Glossary, "Surprise"; Playing the Game, "Initiative")', () => {
  test('2024: a surprised creature loses no turn, and has disadvantage on its initiative roll', () => {
    const e = pc({ surprised: true });
    assert.deepEqual(both(() => get('isSurprised')(e)), { '2014': true, '2024': false });
    assert.deepEqual(both(() => get('canAct')(e)), { '2014': false, '2024': true });
    assert.deepEqual(both(() => get('initiativeAdvantage')(e).mode), { '2014': 'normal', '2024': 'disadvantage' });
  });
  test('the initiative roll takes the lower of two d20s; with nothing to apply, one d20 is rolled, as before', () => {
    const rolls = [0.95, 0.05];   // 20, then 2
    const real = Math.random;
    const seq = (xs) => { let i = 0; Math.random = () => xs[i++ % xs.length]; return () => i; };
    try {
      let count = seq(rolls);
      const mod = at('2024', () => get('initiativeModifierOf')(pc()));
      assert.equal(at('2024', () => get('rollInitiativeFor')(pc({ surprised: true }))), 2 + mod);
      assert.equal(count(), 2);
      count = seq(rolls);
      assert.equal(at('2014', () => get('rollInitiativeFor')(pc({ surprised: true }))), 20 + mod);
      assert.equal(count(), 1, 'one die under 2014');
    } finally { Math.random = real; }
  });
  test('the badge says what surprise does at this table', () => {
    assert.match(at('2024', () => get('activeRules')().modules.surprise.badge), /disadvantage on the initiative roll/);
    assert.match(SRC, /className="econ-surprise" title=\{activeRules\(\)\.modules\.surprise\.badge\}/);
  });
  test('every initiative roll the app makes goes through rollInitiativeFor', () => {
    assert.doesNotMatch(SRC, /roll\(20\) \+ initiativeModifierOf/);
    assert.equal((SRC.match(/rollInitiativeFor\(/g) || []).length >= 3, true);
  });
});

describe('Concentration (SRD 5.2.1, Rules Glossary, "Concentration")', () => {
  test('the save DC is 10 or half the damage; 2024 caps it at 30', () => {
    const dc = (dmg) => both(() => get('concentrationSaveDc')(dmg));
    assert.deepEqual(dc(7), { '2014': 10, '2024': 10 });
    assert.deepEqual(dc(44), { '2014': 22, '2024': 22 });
    assert.deepEqual(dc(100), { '2014': 50, '2024': 30 });
    assert.deepEqual(dc(61), { '2014': 30, '2024': 30 });
    assert.equal((SRC.match(/dc: concentrationSaveDc\(/g) || []).length, 2, 'both damage paths ask it');
    assert.doesNotMatch(SRC, /dc: Math\.max\(10, Math\.floor/);
  });
  test('Incapacitated ends concentration: in the 2024 table as a clause, and under 2014 as before', () => {
    assert.deepEqual(both(() => get('conditionEndsConcentration')('Incapacitated')), { '2014': false, '2024': true });
    assert.deepEqual(both(() => get('conditionEndsConcentration')('Stunned')), { '2014': false, '2024': true }, 'through implies');
    for (const id of ['2014', '2024']) {
      const s = migrateState(table(id, { p: pc({ concentratingOn: 'Bless' }) }));
      const out = reducer(s, { type: 'ENTITY_TOGGLE_CONDITION', id: 'p', condition: 'Incapacitated', on: true });
      assert.equal(out.entities.p.concentratingOn || null, null, id);
    }
  });
});

describe('Conditions (SRD 5.2.1, Rules Glossary, conditions)', () => {
  const grappledWorld = (id) => migrateState(table(id, {
    p: pc({ conditions: ['Grappled'], conditionSources: { Grappled: 'g' } }),
    g: pc({ id: 'g', name: 'Grappler', type: 'NPC' }), x: pc({ id: 'x', name: 'Other', type: 'NPC' }),
  }));
  test('Grappled (2024): disadvantage on attacks against anyone but the grappler', () => {
    const mode = (id, targetId) => { const s = grappledWorld(id); return get('withTableRules')(s, () => get('conditionRollContext')(s, { kind: 'attack', actorId: 'p', targetId }).advMode); };
    assert.equal(mode('2014', 'x'), 'normal');
    assert.equal(mode('2024', 'x'), 'disadvantage');
    assert.equal(mode('2024', 'g'), 'normal', 'not against the grappler');
    const s = grappledWorld('2024');
    assert.equal(get('withTableRules')(s, () => get('conditionRollContext')(s, { kind: 'attack', actorId: 'p' }).advMode), 'normal', 'no known target: nothing applied');
  });
  test('Incapacitated (2024): cannot speak, and disadvantage on initiative', () => {
    const e = pc({ conditions: ['Incapacitated'] });
    assert.deepEqual(both(() => get('conditionEconomyProfile')(e).canSpeak), { '2014': true, '2024': false });
    assert.deepEqual(both(() => get('initiativeAdvantage')(e).mode), { '2014': 'normal', '2024': 'disadvantage' });
    assert.deepEqual(both(() => get('conditionEconomyProfile')(e).canTakeBonusActions), { '2014': false, '2024': false });
  });
  test('Invisible (2024): advantage on initiative; its attacks and attacks on it as before', () => {
    const e = pc({ conditions: ['Invisible'] });
    assert.deepEqual(both(() => get('initiativeAdvantage')(e).mode), { '2014': 'normal', '2024': 'advantage' });
    const prof = both(() => J(get('conditionProfile')(e).visibility));
    assert.deepEqual(prof['2024'], prof['2014'], 'hiding is still the 2014 procedure (R6)');
    assert.deepEqual(both(() => get('initiativeAdvantage')(pc({ conditions: ['Invisible', 'Incapacitated'] })).mode), { '2014': 'normal', '2024': 'normal' }, 'they cancel');
  });
  test('the other twelve conditions are the same objects under both rulesets', () => {
    const names = Object.keys(get('CONDITION_RULES'));
    for (const n of names) {
      const r14 = at('2014', () => get('conditionRule')(n)), r24 = at('2024', () => get('conditionRule')(n));
      if (['Grappled', 'Incapacitated', 'Invisible'].includes(n)) {
        assert.notEqual(r24, r14, n);
        assert.equal(get('contentEditionOf')(r24), '2024');
        assert.equal(get('contentSourceOf')(r24), 'srd-5.2.1');
      } else assert.equal(r24, r14, n);
    }
    // every rule read goes through conditionRule; only the name list and a
    // tooltip's "has it any mechanics" read the table directly (same names)
    const direct = SRC.split('\n').filter(l => /CONDITION_RULES\[[a-z]/.test(l));
    assert.equal(direct.length, 2, direct.join('\n'));
    assert.ok(direct[0].startsWith('const CORE_CONDITIONS') && /no mechanical effect/.test(direct[1]));
  });
  test('the roll list shows the initiative roll\'s advantage at a 2024 table', () => {
    const s = table('2024', { p: pc({ conditions: ['Invisible'] }) });
    const opt = withRender('2024', () => get('rollOptionsFor')(s, 'p', { kinds: ['initiative'] })[0]);
    assert.equal(opt.advMode, 'advantage');
    const o14 = withRender('2014', () => get('rollOptionsFor')(table('2014', { p: pc({ conditions: ['Invisible'] }) }), 'p', { kinds: ['initiative'] })[0]);
    assert.equal(o14.advMode, 'normal');
  });
});

describe('Long rest (SRD 5.2.1, Rules Glossary, "Long Rest")', () => {
  test('2024 restores every spent Hit Die; 2014 half (minimum 1)', () => {
    const e = pc({ hitDicePools: [{ sides: 10, max: 6, spent: 6 }, { sides: 8, max: 3, spent: 2 }] });
    const spent = (pools) => pools.reduce((n, p) => n + p.spent, 0);
    assert.equal(at('2014', () => spent(get('recoverHitDicePools')(e))), 8 - 4);
    assert.equal(at('2024', () => spent(get('recoverHitDicePools')(e))), 0);
    // through the reducer
    for (const [id, left] of [['2014', 3], ['2024', 0]]) {
      const s = migrateState(table(id, { p: pc({ hitDicePools: [{ sides: 10, max: 6, spent: 6 }] }) }));
      const out = reducer(s, { type: 'LONG_REST', entityIds: ['p'], at: 1 });
      assert.equal(out.entities.p.hitDicePools[0].spent, left, id);
    }
  });
  test('the GM\'s rest prompt says what a rest restores, and under 2024 what interrupts one', () => {
    const r24 = RULESETS['2024'].modules.rest, r14 = RULESETS['2014'].modules.rest;
    assert.equal(r14.hitDicePhrase, 'recovers Hit Dice (up to half, min 1)');
    assert.equal(r14.confirmNote, '', 'the 2014 prompt is word for word what it was');
    assert.match(r24.confirmNote, /rolling initiative, casting a spell other than a cantrip, taking any damage, or 1 hour of exertion/);
    assert.match(SRC, /Restores all HP, \$\{restRules\.hitDicePhrase\}, and refreshes long-rest resources/);
  });
  test('the GM may override long-rest recovery either way', () => {
    const e = pc({ hitDicePools: [{ sides: 10, max: 6, spent: 6 }] });
    assert.equal(at('2014', () => get('recoverHitDicePools')(e)[0].spent, { ruleModules: { rest: '2024' } }), 0);
    assert.equal(at('2024', () => get('recoverHitDicePools')(e)[0].spent, { ruleModules: { rest: '2014' } }), 3);
  });
});

describe('the ruleset object', () => {
  test('2024 no longer lists exhaustion, surprise or rest as pending; each module says which SRD section it follows', () => {
    const r = RULESETS['2024'];
    for (const k of ['exhaustion', 'surprise', 'rest']) assert.ok(!r.pending.includes(k), k);
    for (const k of ['exhaustion', 'surprise', 'rest', 'conditions', 'concentration']) {
      assert.notEqual(r.modules[k], RULESETS['2014'].modules[k], k);
      assert.ok(r.modules[k].summary, k);
    }
    const RS = fs.readFileSync(path.resolve(__dirname, '..', 'rulesets.js'), 'utf8');
    for (const cite of ['"Exhaustion [Condition]"', '"Surprise"', '"Long Rest"', '"Concentration"', '"Grappled", "Incapacitated" and "Invisible"']) {
      assert.ok(RS.includes(`SRD 5.2.1, Rules Glossary, ${cite}`), cite);
    }
  });
});
