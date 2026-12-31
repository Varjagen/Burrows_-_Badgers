'use strict';
// v26.111: the ruleset switch (CONTRACT 11nc).
//
// The 2024 rules can be chosen, marked partial while some procedure still
// follows 2014. The GM switches through a confirm panel that reports, per
// character, what is not written for the new ruleset, which procedure now
// plays differently and which features lean on one. Each player is told about
// their own character in a whisper. The GM may take any of eight procedures
// from the other ruleset. At a partial 2024 table, a kind with no 2024
// built-ins lists the 2014 ones, labelled, and a player may add them. A 2014
// spell at a 2024 table is flagged, not refused.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;
const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const J = (v) => JSON.parse(JSON.stringify(v));

const RULESETS = get('RULESETS');
const C = get('RULESET_CONTEXT');
const reducer = get('reducer');
const migrateState = get('migrateState');
const STANDARD_SPELLS = get('STANDARD_SPELLS');

const pc = (over = {}) => ({
  id: 'p', name: 'Wren', type: 'PC', ruleset: '2014', class: 'Fighter', level: 3,
  classes: [{ class: 'Fighter', level: 3 }], hp: { current: 30, max: 30 }, conditions: [],
  stats: { str: 14, dex: 12, con: 14, int: 10, wis: 12, cha: 10 }, spellbook: [], ...over,
});
const world = (rulesVersion, ents = { p: pc() }, extra = {}) => ({
  entities: ents, tokens: {}, maps: { m: { id: 'm' } }, currentMapId: 'm', chat: [],
  claims: { p1: { pc: 'p', playerName: 'Ann' } }, table: { rulesVersion, ...extra },
});
const withRender = (id, fn) => {
  const prev = C.render;
  C.render = id;
  try { return fn(); } finally { C.render = prev; }
};
// Give the 2024 ruleset a module of its own for one test, as a later release
// will, and put everything back after.
function with2024Module(key, mod, fn) {
  const r = RULESETS['2024'];
  const oldMod = r.modules[key], oldPending = r.pending.slice();
  r.modules[key] = mod;
  if (r.pending.indexOf(key) >= 0) r.pending.splice(r.pending.indexOf(key), 1);
  try { return fn(); } finally { r.modules[key] = oldMod; r.pending.length = 0; r.pending.push(...oldPending); }
}
// v26.146: no procedure is pending any longer (weapon mastery landed in R7),
// so a test of the pending mechanism puts one back: the module set to the
// 2014 one and named in `pending`, for that test only.
function with2024Pending(key, fn) {
  const r = RULESETS['2024'];
  const oldMod = r.modules[key], oldPending = r.pending.slice();
  r.modules[key] = RULESETS['2014'].modules[key];
  r.pending.push(key);
  try { return fn(); } finally { r.modules[key] = oldMod; r.pending.length = 0; r.pending.push(...oldPending); }
}
const fake2024Exhaustion = {
  summary: 'Each level: -2 to d20 tests and -5 ft speed; level 6 is death.',
  effects: () => ({}), description: (l) => `-${2 * l} to d20 tests`, maxLevel: () => 6,
};

describe('2024 can be chosen, marked partial; 2014 stays the default', () => {
  test('a new table is 2014, and switching to 2024 sets it', () => {
    const s = migrateState(get('makeDefaultState')());
    assert.equal(get('rulesetIdOfState')(s), '2014');
    const out = reducer(migrateState(world('dnd5e-2014')), { type: 'TABLE_SET_RULESET', rulesetId: '2024' });
    assert.equal(get('rulesetIdOfState')(out), '2024');
    assert.equal(reducer(out, { type: 'TABLE_SET_RULESET', rulesetId: '2014' }).table.rulesVersion, 'dnd5e-2014', 'and back');
  });
  test('the 2024 ruleset names what is still on 2014', () => {
    const r = RULESETS['2024'];
    assert.equal(get('rulesetIsPartial')(r), true);
    // v26.116 (R4) brought exhaustion, surprise and rest; v26.118 (R5)
    // Heroic Inspiration and one spell slot per turn; v26.143 (R6) grapple
    // and hiding; v26.146 (R7) weapon mastery, the last procedure. What is
    // left is content (CONTRACT 11ol)
    assert.deepEqual([...r.pending], []);
    // v26.154: and the spells, until Spell 12 writes the last level (11ot)
    assert.deepEqual([...r.contentPending], ['spells']);   // v26.158: items are 2024 (R12b, 11ox); v26.157: monsters are 2024 (R12a, 11ow); v26.149: origins are 2024 (R8); v26.152: classes (R11)
    for (const k of r.contentPending) assert.ok(get('RULE_MODULE_LABELS')[k], `${k} has a label`);
  });
  test('the GM\'s Settings: both buttons work, 2024 carries a Partial badge, and the pending list shows', () => {
    const Section = get('RulesetSection');
    const html = H.renderToString(Section, { table: { rulesVersion: 'dnd5e-2014' }, onRulesetChange: () => {}, rulesState: world('dnd5e-2014'), onRuleModuleChange: () => {} });
    assert.doesNotMatch(html, /disabled=""/, 'no ruleset button is disabled');
    assert.match(html, /2024 rules \(SRD 5\.2\.1\)<span class="ruleset-partial">Partial<\/span>/);
    assert.match(html, /New tables start on the 2014 rules/);
    const at24 = H.renderToString(Section, { table: { rulesVersion: 'dnd5e-2024' }, onRulesetChange: () => {}, rulesState: world('dnd5e-2024'), onRuleModuleChange: () => {} });
    // v26.146 (R7): the procedures are all 2024; the content is not yet
    // v26.149 (R8): the origins are (11oo)
    // v26.152 (R11): and the classes and subclasses (11or)
    // v26.154: and the spells of levels 2 to 9, until Spell 12 (11ot);
    // v26.155: levels 3 to 9, the 2nd level spells have their 2024 records (11ou)
    assert.match(at24, /Still on the 2014 rules: Spells of levels 4 to 9\./);   // v26.157: monsters are 2024 (11ow); v26.158: items (11ox)
  });
  test('a player sees the ruleset, the badge and each procedure, with no control', () => {
    const html = H.renderToString(get('RulesetSection'), { table: { rulesVersion: 'dnd5e-2024', ruleModules: { rest: '2014' } } });
    assert.match(html, /This table plays the 2024 rules \(SRD 5\.2\.1\)\.<span class="ruleset-partial">Partial<\/span>/);
    assert.doesNotMatch(html, /<button|<select/);
    assert.match(html, /Long-rest recovery<\/span><span class="rule-module-edition">2014 rules/);
  });
  test('choosing a ruleset opens the confirm panel; the switch dispatches only on confirm', () => {
    const seen = [];
    const tree = H.renderTree(get('RulesetSection'), { table: { rulesVersion: 'dnd5e-2014' }, onRulesetChange: (id) => seen.push(id), rulesState: world('dnd5e-2014'), onRuleModuleChange: () => {} });
    const btn = tree.root.findAll(n => n.type === 'button' && n.props['aria-pressed'] === false)[0];
    H.act(() => btn.props.onClick());
    assert.deepEqual(seen, [], 'not yet');
    const panel = tree.root.findAll(n => n.props && n.props.role === 'dialog');
    assert.equal(panel.length, 1);
    const confirm = tree.root.findAll(n => n.type === 'button' && n.props.children === 'Switch')[0];
    H.act(() => confirm.props.onClick());
    assert.deepEqual(seen, ['2024']);
  });
});

describe('the switch report', () => {
  const report = (s, to) => get('rulesetSwitchReport')(s, to);
  test('content not written for the new ruleset, per character, with whether a counterpart exists', () => {
    const s = migrateState(world('dnd5e-2014', { p: pc({ race: 'Dwarf', background: 'Acolyte', spellbook: [STANDARD_SPELLS.find(x => x.name === 'Cone of Cold'), STANDARD_SPELLS.find(x => x.name === 'Cure Wounds'), STANDARD_SPELLS.find(x => x.name === 'Fog Cloud')] }) }));
    const r = report(s, '2024');
    const c = r.characters[0];
    assert.equal(c.keepsOwn, true, 'a 2014 character stays 2014');
    const names = c.content.map(x => `${x.kind}:${x.name}:${x.counterpart}`);
    // v26.150 (R9): a 2024 Fighter exists now; v26.151 (R10): a Wizard too (11oq)
    assert.ok(names.includes('class:Fighter:true'));
    const w = report(migrateState(world('dnd5e-2014', { p: pc({ class: 'Wizard', classes: [{ class: 'Wizard', level: 1 }] }) })), '2024').characters[0];
    assert.ok(w.content.map(x => `${x.kind}:${x.name}:${x.counterpart}`).includes('class:Wizard:true'));
    // v26.149 (R8): a 2024 Dwarf and Acolyte exist now (11oo)
    assert.ok(names.includes('species:Dwarf:true'));
    assert.ok(names.includes('background:Acolyte:true'));
    // v26.154: Darkness (level 2) has no 2024 record yet; Cure Wounds has one;
    // v26.155: Fireball (level 3), as Darkness is one record for both now (11ou);
    // v26.156: Cone of Cold (level 5), as Fireball is (11ov);
    // Fog Cloud is one record for both, so it is not reported (Spell plan PR 10a, 11ot)
    assert.ok(names.includes('spell:Cone of Cold:false'));
    assert.ok(names.includes('spell:Cure Wounds:true'));
    assert.ok(!names.some(n => n.startsWith('spell:Fog Cloud')));
    // a 2024 Cone of Cold in the library is a counterpart
    STANDARD_SPELLS.push({ ...STANDARD_SPELLS.find(x => x.name === 'Cone of Cold'), id: 'cone24', edition: '2024', source: 'srd-5.2.1' });
    try { assert.equal(report(s, '2024').characters[0].content.find(x => x.name === 'Cone of Cold').counterpart, true); }
    finally { STANDARD_SPELLS.pop(); }
    assert.deepEqual(J(report(s, '2014').characters[0].content), [], 'nothing to report staying on 2014');
  });
  test('the procedures 2024 has brought change at the switch; a pending one changes once its module lands', () => {
    const s = migrateState(world('dnd5e-2014', { p: pc({ exhaustion: 2 }) }));
    const r = report(s, '2024');
    // v26.116 (R4): exhaustion, surprise, rest, conditions and concentration;
    // v26.118 (R5): Heroic Inspiration and one spell slot per turn;
    // v26.143 (R6): grapple and hiding; v26.146 (R7): weapon mastery
    assert.deepEqual(J(r.changed.map(c => c.module)), ['exhaustion', 'surprise', 'grapple', 'hiding', 'inspiration', 'weaponMastery', 'slotPerTurn', 'rest', 'conditions', 'concentration', 'potions']);   // v26.158: potions (11ox)
    assert.deepEqual(J(r.creatures), [{ id: 'p', name: 'Wren', level: 2,
      before: 'Disadvantage on ability checks; Speed halved', after: '-4 to D20 Tests, Speed -10 ft' }]);
    // v26.146: no procedure is pending, so one is put back to show that a
    // pending one does not change until its module lands (CONTRACT 11ol)
    with2024Pending('weaponMastery', () => {
      const r2 = report(s, '2024');
      assert.ok(!r2.changed.some(c => c.module === 'weaponMastery'));
      assert.ok(r2.pending.includes('Weapon mastery'));
    });
  });
  test('features that depend on a procedure the switch changes are listed for the GM to adjudicate', () => {
    const feat = { name: 'Tireless March', desc: 'Once per day you may ignore one level of exhaustion.' };
    const bard = { name: 'Bardic Inspiration', desc: 'Give an ally a Bardic Inspiration die.' };
    const grappler = { name: 'Wrestler', desc: 'You have advantage when you grapple.' };
    const s = migrateState(world('dnd5e-2014', { p: pc({ features: [feat, bard, grappler] }) }));
    assert.deepEqual(J(report(s, '2014').characters[0].features), [], 'nothing changes staying on 2014');
    // v26.116 (R4): exhaustion and the conditions table now change at the
    // switch; v26.143 (R6): grapple too
    const f = report(s, '2024').characters[0].features;
    assert.deepEqual(J(f), [{ name: 'Tireless March', from: 'sheet', procedures: ['exhaustion'] },
      { name: 'Wrestler', from: 'sheet', procedures: ['grapple', 'conditions'] }]);
    // the keyword table: each procedure, and Bardic Inspiration is not the Inspiration rule
    const dep = (desc, procs) => J(get('proceduresDependentFeatures')(pc({ features: [{ name: 'X', desc }] }), procs).map(x => x.procedures.join()));
    assert.deepEqual(dep('Give a Bardic Inspiration die.', ['inspiration']), []);
    assert.deepEqual(dep('You gain Heroic Inspiration.', ['inspiration']), ['inspiration']);
    assert.deepEqual(dep('You can shove a creature as a bonus action.', ['grapple']), ['grapple']);
    assert.deepEqual(dep('You can try to hide when lightly obscured.', ['hiding']), ['hiding']);
    assert.deepEqual(dep('You cannot be surprised while conscious.', ['surprise']), ['surprise']);
    assert.deepEqual(dep('You gain the mastery property of two weapons.', ['weaponMastery']), ['weaponMastery']);
    assert.deepEqual(dep('Cast a spell as a bonus action.', ['slotPerTurn']), ['slotPerTurn']);
    assert.deepEqual(dep('Regain all spent Hit Dice.', ['rest']), ['rest']);
    // class features and feats are read too
    const ent = pc({ asiChoices: { 4: { feat: 'Grappler' } } });
    const texts = get('characterRuleTexts')(ent).map(t => t.from);
    assert.ok(texts.includes('class'));
  });
  test('the table hears of the switch; each player gets their own character\'s lines, and nobody else\'s', () => {
    const s = migrateState({ ...world('dnd5e-2014', { p: pc(), q: pc({ id: 'q', name: 'Moss' }) }),
      claims: { p1: { pc: 'p', playerName: 'Ann' }, p2: { pc: 'q', playerName: 'Bo' } } });
    const out = reducer(s, { type: 'TABLE_SET_RULESET', rulesetId: '2024' });
    const fresh = out.chat.slice(s.chat.length);
    const pub = fresh.filter(m => !m.whisperTo);
    assert.equal(pub.length, 1);
    // v26.146 (R7): what is still 2014 is content (CONTRACT 11ol)
    // v26.149 (R8): and the origins are 2024 (11oo)
    // v26.152 (R11): and the classes and subclasses (11or)
    assert.match(pub[0].text, /This table now plays the 2024 rules \(SRD 5\.2\.1\)\. Still on the 2014 rules for now: Spells of levels 4 to 9\./);   // v26.154 (11ot), v26.155 (11ou), v26.157 (11ow), v26.158 (11ox)
    const w1 = fresh.filter(m => m.whisperTo === 'p1'), w2 = fresh.filter(m => m.whisperTo === 'p2');
    assert.equal(w1.length, 1); assert.equal(w2.length, 1);
    assert.match(w1[0].text, /^Wren stays a 2014 rules character\./);
    assert.doesNotMatch(w1[0].text, /Moss/);
    assert.match(w2[0].text, /^Moss stays/);
    // what a player receives of the chat: their own whisper only
    const seen = get('filterStateForPlayer')(out, 'p1').chat.map(m => m.text).join('\n');
    assert.match(seen, /Wren stays/);
    assert.doesNotMatch(seen, /Moss stays/);
    // switching to the ruleset already in force says nothing
    assert.equal(reducer(out, { type: 'TABLE_SET_RULESET', rulesetId: '2024' }).chat.length, out.chat.length);
  });
  test('the confirm panel shows the report to the GM', () => {
    const s = migrateState(world('dnd5e-2014', { p: pc({ exhaustion: 1 }) }));
    const html = with2024Module('exhaustion', fake2024Exhaustion, () =>
      H.renderToString(get('RulesetSwitchPanel'), { report: get('rulesetSwitchReport')(s, '2024'), onCancel: () => {}, onConfirm: () => {} }));
    assert.match(html, /Switch to the 2024 rules \(SRD 5\.2\.1\)\?/);
    assert.match(html, /<b>Exhaustion:<\/b> Each level: -2 to d20 tests/);
    assert.match(html, /Wren, exhaustion 1: now -2 to d20 tests/);
    assert.match(html, /Wren stays a 2014 rules character\./);
    // v26.149 (R8): species, backgrounds and feats have 2024 records (11oo); v26.152 (R11): classes and subclasses (11or)
    assert.match(html, /pickers also list the 2014 ones, labelled: spell, condition/);   // v26.157: monsters have 2024 records (11ow); v26.158: items (11ox)
  });
});

describe('the eight procedure overrides', () => {
  test('TABLE_SET_RULE_MODULE sets one procedure, clears it, and ignores anything else', () => {
    const s = migrateState(world('dnd5e-2024'));
    const a = reducer(s, { type: 'TABLE_SET_RULE_MODULE', module: 'rest', rulesetId: '2014' });
    assert.deepEqual(J(a.table.ruleModules), { rest: '2014' });
    assert.match(a.chat[a.chat.length - 1].text, /Long-rest recovery now follows the 2014 rules/);
    const b = reducer(a, { type: 'TABLE_SET_RULE_MODULE', module: 'rest', rulesetId: null });
    assert.deepEqual(J(b.table.ruleModules), {});
    assert.match(b.chat[b.chat.length - 1].text, /follows the table's ruleset again/);
    assert.equal(reducer(s, { type: 'TABLE_SET_RULE_MODULE', module: 'content', rulesetId: '2014' }), s, 'content is not a procedure');
    assert.equal(reducer(s, { type: 'TABLE_SET_RULE_MODULE', module: 'class', rulesetId: '2014' }), s);
  });
  test('host only: no player message reaches it, and the general table patch strips it', () => {
    const start = SRC.indexOf('const handlePlayerAction = useCallback(');
    const end = SRC.indexOf('\n  }, [', start);
    assert.doesNotMatch(SRC.slice(start, end), /TABLE_SET_RULE_MODULE/);
    const s = migrateState(world('dnd5e-2014'));
    assert.equal('ruleModules' in reducer(s, { type: 'TABLE_CONFIG_SET', patch: { ruleModules: { rest: '2024' } } }).table, false);
    assert.match(SRC, /onRuleModuleChange=\{\(module, rulesetId\) => dispatch\(\{ type: 'TABLE_SET_RULE_MODULE', module, rulesetId \}\)\}/);
  });
  test('the engine reads the overridden module, through every entry point\'s context', () => {
    with2024Module('exhaustion', fake2024Exhaustion, () => {
      const t14 = world('dnd5e-2014', undefined, { ruleModules: { exhaustion: '2024' } });
      const r = get('withTableRules')(t14, () => get('activeRules')());
      assert.equal(r.id, '2014', 'still the 2014 table');
      assert.equal(r.modules.exhaustion, fake2024Exhaustion, 'with 2024 exhaustion');
      assert.equal(r.modules.surprise, RULESETS['2014'].modules.surprise);
      assert.equal(get('rules')(t14).modules.exhaustion, fake2024Exhaustion);
      assert.equal(get('withTableRules')(t14, () => get('exhaustionDescription')(2)), '-4 to d20 tests');
      // the render root
      get('setRenderRuleset')(t14);
      try { assert.equal(get('activeRules')().modules.exhaustion, fake2024Exhaustion); }
      finally { get('setRenderRuleset')(world('dnd5e-2014')); }
      assert.equal(get('procedureEditions')(t14).exhaustion, '2024');
    });
  });
  test('an override of a procedure the other ruleset has not brought yet changes nothing, and says so', () => {
    // v26.146: every procedure has landed (weapon mastery in R7), so one is
    // put back as pending for this test (CONTRACT 11ol)
    with2024Pending('weaponMastery', () => {
      const t14 = world('dnd5e-2014', undefined, { ruleModules: { weaponMastery: '2024' } });
      assert.equal(get('withTableRules')(t14, () => get('activeRules')()).modules.weaponMastery, RULESETS['2014'].modules.weaponMastery);
      assert.equal(get('procedureEditions')(t14).weaponMastery, '2014');
      const html = H.renderToString(get('RulesetSection'), { table: t14.table });
      assert.match(html, /Weapon mastery<\/span><span class="rule-module-edition">2014 rules \(2024 chosen, not ready yet\)/);
    });
    // and with it landed, the override takes effect
    const t14 = world('dnd5e-2014', undefined, { ruleModules: { weaponMastery: '2024' } });
    assert.equal(get('withTableRules')(t14, () => get('activeRules')()).modules.weaponMastery, RULESETS['2024'].modules.weaponMastery);
  });
  test('with no override, the ruleset is the base object itself', () => {
    assert.equal(get('composeRuleset')('2024', {}), RULESETS['2024']);
    assert.equal(get('withTableRules')(world('dnd5e-2014'), () => get('activeRules')()), RULESETS['2014']);
  });
  test('a rule asked for another table still throws under strict', () => {
    const prev = C.strict; C.strict = true;
    try {
      assert.throws(() => get('withTableRules')(world('dnd5e-2014'), () => get('rules')(world('dnd5e-2024', undefined, { ruleModules: { rest: '2014' } }))), /ran under 2014 for a 2024 table/);
    } finally { C.strict = prev; }
  });
  test('the overrides persist through migrateState, export and import; junk is dropped', () => {
    const s = migrateState(world('dnd5e-2024', undefined, { ruleModules: { rest: '2014', grapple: 'dnd5e-2024', content: '2014', hiding: 'gurps' } }));
    assert.deepEqual(J(s.table.ruleModules), { grapple: '2024', rest: '2014' });
    const file = J(s);
    assert.equal(get('validateSessionImport')(file).ok, true);
    assert.deepEqual(J(migrateState(file).table.ruleModules), { grapple: '2024', rest: '2014' });
    assert.equal('ruleModules' in migrateState(world('dnd5e-2014')).table, false, 'an old save is not given the field');
  });
  test('the GM\'s procedure select dispatches the override', () => {
    const seen = [];
    const tree = H.renderTree(get('RulesetSection'), { table: { rulesVersion: 'dnd5e-2024' }, onRulesetChange: () => {}, rulesState: world('dnd5e-2024'), onRuleModuleChange: (k, id) => seen.push([k, id]) });
    const sel = tree.root.findAll(n => n.type === 'select' && n.props['aria-label'] === 'Hiding rules')[0];
    H.act(() => sel.props.onChange({ target: { value: '2014' } }));
    H.act(() => sel.props.onChange({ target: { value: '' } }));
    assert.deepEqual(seen, [['hiding', '2014'], ['hiding', null]]);
  });
});

describe('a 2014 spell at a 2024 table: flagged, not refused', () => {
  const fog = () => ({ ...J(STANDARD_SPELLS.find(x => x.name === 'Fog Cloud')), id: 'fog', edition: '2014' });
  const caster = (ruleset) => pc({ ruleset, class: 'Wizard', classes: [{ class: 'Wizard', level: 3 }], spellbook: [fog()],
    spellSlots: { 1: { max: 4, used: 0 } }, spellcastingAbility: 'int' });
  test('the cast is not refused for its edition', () => {
    const s = migrateState(world('dnd5e-2024', { p: caster('2024') }));
    const res = get('withTableRules')(s, () => get('prepareSpellCast')(s, { casterId: 'p', spellId: 'fog', isDM: true }));
    assert.notEqual(res.reason, 'rules-version');
  });
  test('at a 2014 table a 2024 spell is still refused (the 2014 rule, unchanged)', () => {
    const s = migrateState(world('dnd5e-2014', { p: caster('2014') }));
    s.entities.p.spellbook[0].edition = '2024';
    const res = get('withTableRules')(s, () => get('prepareSpellCast')(s, { casterId: 'p', spellId: 'fog', isDM: true }));
    assert.equal(res.reason, 'rules-version');
  });
  test('the spellbook row carries the flag', () => {
    const flag = get('spellRowFlag');
    assert.match(withRender('2024', () => flag(fog())), /Written for the 2014 rules; this table plays 2024\. It works as written\./);
    assert.equal(withRender('2014', () => flag(fog())), '');
    assert.match(withRender('2014', () => flag({ ...fog(), edition: '2024' })), /written for the 2024 rules/);
    assert.equal(withRender('2024', () => flag({ ...fog(), edition: 'shared' })), '');
    const html = withRender('2024', () => H.renderToString(get('SpellManager'), { entity: caster('2024'), canEdit: false, onField: () => {} }));
    assert.match(html, /class="content-source other-edition spell-edition-flag" title="Written for the 2014 rules[^"]*">2014 rules</);
  });
});

describe('a partial 2024 table falls back to the labelled 2014 records', () => {
  const view = (t, ent, kind) => get('contentViewOf')(t, ent, false, kind);
  const r14 = { edition: '2014', source: 'srd-5.1' };
  test('each kind falls back while it has no 2024 built-ins, and stops once it has one', () => {
    assert.equal(get('contentFallbackEdition')('spell', '2024'), '2014');
    assert.equal(get('contentFallbackEdition')('spell', '2014'), null, 'a 2014 table needs none');
    assert.equal(get('contentShownFor')(view('2024', null, 'spell'), r14), true);
    assert.equal(get('contentShownFor')(view('2024', null, null), r14), false, 'without a kind, no fallback');
    // v26.154: the spells have 2024 built-ins (Spell plan PR 10a) and still
    // fall back: their group stays pending until Spell 12 (11ot). Taken off
    // the pending list, they stop.
    const pending = get('rulesetById')('2024').contentPending;
    assert.ok(pending.includes('spells'));
    const saved = pending.slice();
    pending.splice(pending.indexOf('spells'), 1);
    try {
      assert.equal(get('contentFallbackEdition')('spell', '2024'), null);
      assert.equal(get('contentShownFor')(view('2024', null, 'spell'), r14), false);
      // v26.157: shown on the items, as the monsters have 2024 records now (R12a, 11ow)
      // v26.158: and on the conditions, as the items have them too (R12b, 11ox)
      assert.equal(get('contentFallbackEdition')('condition', '2024'), '2014', 'kinds fall back one by one');
      assert.equal(get('contentFallbackEdition')('item', '2024'), null, 'v26.158: the items have 2024 records');
      assert.equal(get('contentFallbackEdition')('monster', '2024'), null, 'v26.157: the monsters have 2024 records');
      // v26.149 (R8): the origins have their 2024 records (11oo); v26.152 (R11): the classes (11or)
      for (const k of ['species', 'background', 'feat', 'class', 'subclass']) assert.equal(get('contentFallbackEdition')(k, '2024'), null, k);
    } finally { pending.splice(0, pending.length, ...saved); }
    // homebrew does not end a kind's fallback: shown on the conditions, which
    // have no 2024 built-ins (v26.158: the items have, 11ox)
    const CONDS = get('CONDITION_RULES');
    CONDS['Home Daze'] = { name: 'Home Daze', edition: '2024' };
    try { assert.equal(get('contentFallbackEdition')('condition', '2024'), '2014', 'homebrew does not end the fallback'); }
    finally { delete CONDS['Home Daze']; }
  });
  test('the host accepts a fallback record from a 2024 character\'s player, of every kind', () => {
    const ent = pc({ ruleset: '2024', class: '', classes: [], race: '', background: '' });
    const s = migrateState({ ...world('dnd5e-2024', { p: ent }), playerPermissions: { multiclass: 'allow', species: 'allow' } });  // v26.136: species is a lock group (11ob)
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p };
    // v26.149 (R8): a Dwarf and an Acolyte are the 2024 records now (11oo)
    const v = get('filterPlayerPatch')({ race: 'Dwarf', background: 'Acolyte', spellbook: [STANDARD_SPELLS[0]] }, ctx);
    assert.deepEqual(J(v.refused.filter(r => r.edition)), []);
    assert.ok('race' in v.allowed && 'background' in v.allowed && 'spellbook' in v.allowed);
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14, 'condition'), true);   // v26.157: an item, as monsters have 2024 records (11ow); v26.158: a condition, as items have (11ox)
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14, 'item'), false, 'v26.158 (R12b): items have 2024 records (11ox)');
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14, 'monster'), false, 'v26.157 (R12a): monsters have 2024 records (11ow)');
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14, 'class'), false, 'v26.152 (R11): classes have 2024 records (11or)');
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14, 'feat'), false, 'feats have 2024 records');
    assert.equal(get('contentFitsCharacter')(s, s.entities.p, r14), false, 'without a kind, the R2 rule');
  });
  test('once a kind has 2024 records, the host refuses its 2014 ones again', () => {
    // v26.149 (R8): species have 2024 records; the 2014-only Half-Elf is refused (11oo)
    const s = migrateState({ ...world('dnd5e-2024', { p: pc({ ruleset: '2024', race: '' }) }), playerPermissions: { species: 'allow' } });
    const v = get('filterPlayerPatch')({ race: 'Half-Elf' }, { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p });
    assert.equal(v.refused.some(r => r.field === 'race' && r.edition), true);
    const ok = get('filterPlayerPatch')({ race: 'Orc' }, { isDM: false, owns: true, sheetMode: 'edit', state: s, entity: s.entities.p });
    assert.ok('race' in ok.allowed, 'the 2024 Orc fits');
  });
  test('pickers label each fallback option with its edition', () => {
    const cls = withRender('2024', () => H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} }));
    // v26.150 (R9): the 2024 Fighter, unlabelled; v26.151 (R10): the Wizard
    // too, so one record is taken away to show the label (11oq)
    assert.match(cls, /<option value="Fighter">Fighter<\/option>/);
    assert.match(cls, /<option value="Wizard">Wizard<\/option>/);
    const CP24 = get('CLASS_PROGRESSION_2024');
    const keepW = CP24.Wizard;
    delete CP24.Wizard;
    try {
      const fb = withRender('2024', () => H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} }));
      // v26.152 (R11): classes no longer fall back; the class is not offered (11or)
      assert.doesNotMatch(fb, /<option value="Wizard">/);
    } finally { CP24.Wizard = keepW; }
    const cls14 = withRender('2014', () => H.renderToString(get('ClassSelect'), { value: '', onCommit: () => {} }));
    assert.match(cls14, /<option value="Fighter">Fighter<\/option>/, 'no label at a 2014 table');
    // v26.149 (R8): the 2024 species, unlabelled; the 2014-only ones are gone (11oo)
    const race = withRender('2024', () => H.renderToString(get('RaceSelect'), { value: '', onCommit: () => {} }));
    assert.match(race, /<option value="Dwarf">Dwarf<\/option>/);
    assert.doesNotMatch(race, /Half-Elf/);
    assert.equal((race.match(/<option value="Elf">/g) || []).length, 1, 'one option per name');
  });
  test('every picker names the kind it lists', () => {
    const calls = SRC.match(/useContentFilter\([^)]*\)/g).filter(c => !/function useContentFilter/.test(c) && c !== 'useContentFilter(entity = null, kind = null)');
    for (const c of calls) assert.match(c, /'(class|subclass|species|background|feat|spell|item|monster|condition)'/, c);
  });
});
