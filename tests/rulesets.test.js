'use strict';
// v26.108: one engine, two rulesets (CONTRACT 11mz).
//
// The ruleset is table state held by the host. Every rule that differs
// between the 2014 and 2024 rules is a module of a ruleset object in
// rulesets.js; the engine asks `rules(state)` or `activeRules()`, and every
// entry point (the reducer, adjudicateIntent, migrateState, the render root,
// the test harness) sets the table's ruleset before a rule runs. This file
// proves the plumbing: the context, the build check, the stored ruleset and
// a character's own ruleset, the GM's door, and the host's refusals.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadApp } = require('./load-app.js');

const A = loadApp();
const C = A.RULESET_CONTEXT;
const ROOT = path.resolve(__dirname, '..');
const APP_SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

const pc = (over = {}) => ({
  id: 'p', name: 'Pip', type: 'PC', hp: { current: 10, max: 30 }, conditions: [], exhaustion: 2,
  stats: { con: 14, dex: 12 }, hitDicePools: [{ sides: 8, max: 4, spent: 4 }], speed: 30, spellbook: [], ...over,
});
const world = (rulesVersion, ents = { p: pc() }) => ({
  entities: ents, tokens: { t: { id: 't', entityId: 'p', x: 0, y: 0, mapId: 'm' } }, maps: { m: { id: 'm' } },
  currentMapId: 'm', chat: [], claims: { p1: { pc: 'p' } }, table: rulesVersion ? { rulesVersion } : {},
});
const intent = (over) => ({ intentId: 'i1', actorId: 'p', userId: 'p1', targets: [], protocolVersion: 1, ...over });

// Run `fn` with the strict context on and every ruleset lookup recorded.
function traced(fn) {
  const prev = { strict: C.strict, trace: C.trace, render: C.render };
  C.strict = true; C.trace = []; C.render = null;
  try { fn(); return C.trace.slice(); } finally { C.strict = prev.strict; C.trace = prev.trace; C.render = prev.render; }
}

describe('the ruleset objects', () => {
  test('2014 and 2024 exist; both can be chosen from v26.111, 2024 marked partial', () => {
    assert.deepEqual([...A.RULESET_IDS], ['2014', '2024']);
    assert.equal(A.RULESETS['2014'].selectable, true);
    assert.equal(A.RULESETS['2024'].selectable, true);
    assert.deepEqual([...A.selectableRulesets().map(r => r.id)], ['2014', '2024']);
    assert.equal(A.rulesetIsPartial(A.RULESETS['2024']), true);
    assert.equal(A.rulesetIsPartial(A.RULESETS['2014']), false);
  });
  test('2024 lists every procedure it still takes from 2014', () => {
    const r24 = A.RULESETS['2024'];
    // v26.116 (R4) brought exhaustion, surprise and rest; v26.118 (R5)
    // inspiration and slotPerTurn; v26.143 (R6) grapple and hiding; v26.146
    // (R7) weapon mastery, the last (CONTRACT 11ol)
    assert.deepEqual([...r24.pending].sort(), []);
    for (const k of r24.pending) assert.ok(A.RULE_MODULE_OVERRIDES.includes(k));
    for (const k of r24.pending) assert.equal(r24.modules[k], A.RULESETS['2014'].modules[k], k + ' is the 2014 module itself');
  });
  test('the 2014 exhaustion module is the code the engine ran before v26.108', () => {
    for (let lvl = 0; lvl <= 6; lvl++) {
      assert.deepEqual(A.RULESETS['2014'].modules.exhaustion.effects(lvl), A.exhaustionEffects2014(lvl));
      assert.deepEqual(A.exhaustionEffects(lvl), A.exhaustionEffects2014(lvl), 'the engine reaches it through the ruleset');
      assert.deepEqual(A.exhaustionDescription(lvl), A.exhaustionDescription2014(lvl));
    }
  });
  test('ruleset ids read every old spelling; anything unknown is 2014', () => {
    assert.equal(A.normalizeRulesetId('dnd5e-2014'), '2014');
    assert.equal(A.normalizeRulesetId('2024'), '2024');
    assert.equal(A.normalizeRulesetId(2014), '2014');
    assert.equal(A.normalizeRulesetId('3.5e'), null);
    assert.equal(A.rulesetIdOfState({ table: {} }), '2014');
    assert.equal(A.rulesetIdOfState({ table: { rulesVersion: 'pathfinder' } }), '2014');
    assert.equal(A.rulesetIdOfState(null), '2014');
  });
});

describe('every entry point sets the table\'s ruleset', () => {
  test('the reducer runs a step under its table\'s ruleset', () => {
    for (const id of ['2014', '2024']) {
      const s = A.migrateState(world(`dnd5e-${id}`));
      const trace = traced(() => A.reducer(s, { type: 'LONG_REST', entityIds: ['p'], advanceClock: false }));
      assert.ok(trace.length > 0, 'a long rest asks the ruleset');
      assert.deepEqual([...new Set(trace)], [id]);
    }
  });
  test('adjudicateIntent judges a request under the host\'s ruleset', () => {
    for (const id of ['2014', '2024']) {
      const s = A.migrateState(world(`dnd5e-${id}`));
      let r;
      const trace = traced(() => { r = A.adjudicateIntent(s, intent({ action: 'move', options: { tokenId: 't', x: 50, y: 0 } })); });
      assert.equal(r.result.status, 'accepted');
      assert.ok(trace.length > 0, 'a move asks the ruleset');
      assert.deepEqual([...new Set(trace)], [id]);
    }
  });
  test('migrateState reads a save under the ruleset its table names', () => {
    for (const id of ['2014', '2024']) {
      const trace = traced(() => A.migrateState(world(`dnd5e-${id}`)));
      assert.ok(trace.length > 0);
      assert.deepEqual([...new Set(trace)], [id]);
    }
  });
  test('the render root draws under its table\'s ruleset', () => {
    const prev = C.render;
    try {
      A.setRenderRuleset(world('dnd5e-2024'));
      assert.equal(A.activeRules().id, '2024');
      A.setRenderRuleset(world('dnd5e-2014'));
      assert.equal(A.activeRules().id, '2014');
    } finally { C.render = prev; }
    assert.match(APP_SRC, /useReducer\(reducer, null, \(\) => makeDefaultState\(\)\);\n\s*\/\/[^\n]*\n\s*setRenderRuleset\(state\);/,
      'the session root sets the render ruleset from the state it holds');
  });
  test('the test harness has a default ruleset (2014 unless BNB_TEST_RULESET says otherwise)', () => {
    assert.equal(C.fallback, process.env.BNB_TEST_RULESET || null);
    const prev = C.render; C.render = null;
    try { assert.equal(A.activeRules().id, process.env.BNB_TEST_RULESET || '2014'); } finally { C.render = prev; }
  });
  test('a rule run outside every entry point throws under strict', () => {
    assert.throws(() => traced(() => A.exhaustionEffects(2)), /outside an entry point/);
  });
  test('a rule asked for another table\'s ruleset throws under strict', () => {
    assert.throws(() => traced(() => A.withTableRules(world('dnd5e-2014'), () => A.rules(world('dnd5e-2024')))), /under 2014 for a 2024 table/);
    assert.doesNotThrow(() => traced(() => A.withTableRules(world('dnd5e-2024'), () => A.rules(world('dnd5e-2024')))));
  });
  test('a nested entry point restores the outer ruleset when it ends', () => {
    traced(() => A.withTableRules(world('dnd5e-2024'), () => {
      A.withTableRules(world('dnd5e-2014'), () => assert.equal(A.activeRules().id, '2014'));
      assert.equal(A.activeRules().id, '2024');
    }));
    assert.equal(C.stack.length, 0);
  });
});

describe('the build check', () => {
  const CHECK = path.join(ROOT, 'tools', 'check-ruleset-branches.js');
  const run = (src) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-check-'));
    const f = path.join(dir, 'probe.js');
    fs.writeFileSync(f, src);
    try { execFileSync(process.execPath, [CHECK, '--text', f], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; }
  };
  test('the shipped sources pass', () => {
    assert.doesNotThrow(() => execFileSync(process.execPath, [CHECK], { stdio: 'pipe' }));
  });
  test('a planted comparison fails it, in each form', () => {
    assert.equal(run("if (state.table.rulesVersion === 'dnd5e-2024') speed = 0;\n"), 1);
    assert.equal(run("const x = entity?.ruleset;\n"), 1);
    assert.equal(run("if (rv === '2024') halve();\n"), 1);
    assert.equal(run("switch (id) { case '2014': break; }\n"), 1);
    assert.equal(run("if (['2014'].includes(v) || v.includes('2024')) go();\n"), 1);
    assert.equal(run("return /2014/.test(v);\n"), 1);
    assert.equal(run("const e = record['edition'];\n"), 1);
  });
  test('a comment, a write, or a line that says why passes it', () => {
    assert.equal(run("// the 2014 rules: rulesVersion === '2014' here\n/* entity.ruleset === '2024' */\nconst a = 1;\n"), 0);
    assert.equal(run("out.rulesVersion = 'dnd5e-2014';\nconst t = { rulesVersion: 'dnd5e-2014' };\n"), 0);
    assert.equal(run("if (x.edition === 'shared') y(); // ruleset-ok: the shared tag is not an edition\n"), 0);
  });
  test('a /* inside a string does not hide the code after it', () => {
    assert.equal(run("const glob = 'a/*b';\nif (s.rulesVersion === 'dnd5e-2024') x();\n"), 1);
  });
});

describe('the stored ruleset', () => {
  test('a save with no ruleset, or an old spelling, reads as dnd5e-2014', () => {
    assert.equal(A.migrateState(world(null)).table.rulesVersion, 'dnd5e-2014');
    assert.equal(A.migrateState(world('2014')).table.rulesVersion, 'dnd5e-2014');
    assert.equal(A.migrateState(world('who knows')).table.rulesVersion, 'dnd5e-2014');
    assert.equal(A.migrateState(world('dnd5e-2024')).table.rulesVersion, 'dnd5e-2024');
  });
  test('every character records a ruleset; a save from before v26.108 was 2014', () => {
    const s = A.migrateState(world('dnd5e-2024', { p: pc(), m: { id: 'm', name: 'Wolf', type: 'Monster', hp: { current: 5, max: 5 } } }));
    assert.equal(s.entities.p.ruleset, '2014', 'built before the field existed, so built under 2014');
    assert.equal('ruleset' in s.entities.m, false, 'monsters carry none');
    const again = A.migrateState(s);
    assert.equal(again.entities.p.ruleset, '2014', 'migrating twice changes nothing');
  });
  test('a new character records the table\'s ruleset; one that already has one keeps it', () => {
    const s = A.migrateState(world('dnd5e-2024', {}));
    const a = A.reducer(s, { type: 'ENTITY_UPSERT', entity: pc({ id: 'n', name: 'New' }) });
    assert.equal(a.entities.n.ruleset, '2024');
    const b = A.reducer(s, { type: 'ENTITY_UPSERT', entity: pc({ id: 'o', name: 'Old', ruleset: '2014' }) });
    assert.equal(b.entities.o.ruleset, '2014');
  });
  test('export and import keep the table\'s and the character\'s ruleset', () => {
    const s = A.migrateState(world('dnd5e-2024', { p: pc({ ruleset: '2014' }) }));
    const file = JSON.parse(JSON.stringify(s));
    assert.equal(A.validateSessionImport(file).ok, true);
    const back = A.reducer(A.migrateState(world(null)), { type: 'REPLACE', payload: file });
    assert.equal(back.table.rulesVersion, 'dnd5e-2024');
    assert.equal(back.entities.p.ruleset, '2014');
  });
  test('the ruleset is player-visible table state', () => {
    const s = A.migrateState(world('dnd5e-2014'));
    const seen = A.filterStateForPlayer(s, 'p1');
    assert.equal(seen.table.rulesVersion, 'dnd5e-2014');
  });
});

describe('only the GM sets the ruleset', () => {
  test('TABLE_SET_RULESET sets a ruleset that can be chosen, and nothing else', () => {
    const s = A.migrateState(world('dnd5e-2014'));
    assert.equal(A.reducer(s, { type: 'TABLE_SET_RULESET', rulesetId: '2014' }).table.rulesVersion, 'dnd5e-2014');
    assert.equal(A.reducer(s, { type: 'TABLE_SET_RULESET', rulesetId: '2024' }).table.rulesVersion, 'dnd5e-2024', 'offered from v26.111');
    assert.equal(A.reducer(s, { type: 'TABLE_SET_RULESET', rulesetId: 'gurps' }), s);
    assert.equal(A.reducer(s, { type: 'TABLE_SET_RULESET' }), s);
  });
  test('the general table patch cannot change it', () => {
    const s = A.migrateState(world('dnd5e-2014'));
    const out = A.reducer(s, { type: 'TABLE_CONFIG_SET', patch: { rulesVersion: 'dnd5e-2024', ruleModules: { exhaustion: '2024' }, theme: 'forest' } });
    assert.equal(out.table.rulesVersion, 'dnd5e-2014');
    assert.equal('ruleModules' in out.table, false);
    assert.equal(out.table.theme, 'forest', 'the rest of the patch still applies');
  });
  test('no player message reaches it', () => {
    const start = APP_SRC.indexOf('const handlePlayerAction = useCallback(');
    const end = APP_SRC.indexOf('\n  }, [', start);
    assert.ok(start > 0 && end > start);
    const handler = APP_SRC.slice(start, end);
    assert.doesNotMatch(handler, /TABLE_SET_RULESET|TABLE_CONFIG_SET/);
  });
  test('a player cannot write a character\'s ruleset', () => {
    const s = A.migrateState(world('dnd5e-2014'));
    const v = A.filterPlayerPatch({ ruleset: '2024' }, { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p });
    assert.deepEqual(Object.keys(v.allowed), []);
    assert.equal(v.refused[0].field, 'ruleset');
  });
  test('the door: the GM\'s Settings has the ruleset buttons, wired to TABLE_SET_RULESET', () => {
    assert.match(APP_SRC, /onRulesetChange=\{\(id\) => dispatch\(\{ type: 'TABLE_SET_RULESET', rulesetId: id \}\)\}/);
    assert.match(APP_SRC, /<RulesetSection table=\{table\} onRulesetChange=\{mode === 'dm' \? onRulesetChange : null\}\s+rulesState=\{mode === 'dm' \? rulesState : null\} onRuleModuleChange=\{mode === 'dm' \? onRuleModuleChange : null\} \/>/);
  });
});

describe('a player adds only content that fits', () => {
  const spell = (id, rulesVersion) => ({ id, name: `Spell ${id}`, rulesVersion });
  test('content fits when it is written for the table, the character, or both', () => {
    const t24 = world('dnd5e-2024');
    assert.equal(A.contentFitsCharacter(t24, { type: 'PC', ruleset: '2014' }, spell('a', '2014')), true, 'the character\'s own');
    assert.equal(A.contentFitsCharacter(t24, { type: 'PC', ruleset: '2014' }, spell('b', '2024')), true, 'the table\'s');
    assert.equal(A.contentFitsCharacter(world('dnd5e-2014'), { type: 'PC', ruleset: '2014' }, spell('c', '2024')), false);
    assert.equal(A.contentFitsCharacter(world('dnd5e-2014'), { type: 'PC' }, { id: 'd', edition: 'shared' }), true);
  });
  test('the host refuses a new spell from another ruleset in a player\'s spellbook patch', () => {
    const s = A.migrateState(world('dnd5e-2014'));
    const ent = s.entities.p;
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: ent };
    const lib = A.STANDARD_SPELLS[0];
    const ok = A.filterPlayerPatch({ spellbook: [lib] }, ctx);
    assert.ok('spellbook' in ok.allowed, 'a 2014 spell at a 2014 table');
    const foreign = { ...lib, id: 'x24', rulesVersion: '2024' };
    const no = A.filterPlayerPatch({ spellbook: [lib, foreign] }, ctx);
    assert.equal('spellbook' in no.allowed, false);
    assert.match(no.refused.find(r => r.field === 'spellbook').reason, /another ruleset/);
    const gm = A.filterPlayerPatch({ spellbook: [foreign] }, { ...ctx, isDM: true });
    assert.equal(gm.refused.some(r => r.edition), false, 'the GM may add anything');
  });
  test('a spell already in the book stays, even when it fits neither', () => {
    const foreign = { ...A.STANDARD_SPELLS[0], id: 'x24', rulesVersion: '2024' };
    const s = A.migrateState(world('dnd5e-2014', { p: pc({ spellbook: [foreign] }) }));
    const v = A.filterPlayerPatch({ spellbook: s.entities.p.spellbook }, { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p });
    assert.equal(v.refused.some(r => r.edition), false);
  });
});

describe('the licences', () => {
  test('both SRD attributions are in the app, word for word', () => {
    const [a51, a521] = A.SRD_ATTRIBUTIONS;
    assert.equal(a51.srd, 'SRD 5.1');
    assert.match(a51.text, /^This work includes material taken from the System Reference Document 5\.1 \(“SRD 5\.1”\) by Wizards of the Coast LLC and available at https:\/\/dnd\.wizards\.com\/resources\/systems-reference-document\. The SRD 5\.1 is licensed under the Creative Commons Attribution 4\.0 International License available at https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/legalcode\.$/);
    assert.equal(a521.srd, 'SRD 5.2.1');
    assert.match(a521.text, /^This work includes material from the System Reference Document 5\.2\.1 \(“SRD 5\.2\.1”\) by Wizards of the Coast LLC, available at https:\/\/www\.dndbeyond\.com\/srd\. The SRD 5\.2\.1 is licensed under the Creative Commons Attribution 4\.0 International License, available at https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/legalcode\.$/);
  });
  test('the door: Settings shows them to everyone', () => {
    assert.match(APP_SRC, /<AboutLicencesSection \/>/);
    const modal = APP_SRC.slice(APP_SRC.indexOf('function SettingsModal('));
    const at = modal.indexOf('<AboutLicencesSection />');
    assert.ok(at > 0 && !/mode === 'dm' && \($/.test(modal.slice(at - 40, at).trim()), 'not behind a GM-only branch');
  });
  test('the repository carries them too', () => {
    const lic = fs.readFileSync(path.join(ROOT, 'LICENSE-SRD.md'), 'utf8');
    for (const a of A.SRD_ATTRIBUTIONS) assert.ok(lic.includes(a.text.replace(/[“”]/g, '"')) || lic.includes(a.text), `${a.srd} statement in LICENSE-SRD.md`);
    assert.match(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), /LICENSE-SRD\.md/);
  });
});
