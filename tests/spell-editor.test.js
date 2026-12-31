'use strict';
// ============================================================================
// THE SPELL EDITOR (v26.153, Spell plan PR 9, CONTRACT 11os)
// ----------------------------------------------------------------------------
// The spell form wrote the compiled fields of a spell and left the v3 blocks
// to be rebuilt on the next load. The editor now edits the blocks and stores
// the record they compile to: five cards (Casting, Targets and area,
// Resolution, Effects, Uses and costs) under a summary in plain words that
// names what the GM will rule, each card with its own problems, six
// templates, a map preview of the area for the GM, and "Make the 2024
// version". A teleport effect resolves by its kind. A spell's GM notes reach
// no player. Shared logic: also run under the 2024 rules (shared-rules.json).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();

const get = (n) => { const v = H.get(n); assert.ok(v !== undefined, `${n} is not defined`); return v; };
const J = (v) => JSON.parse(JSON.stringify(v));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const STD = get('STANDARD_SPELLS');
const lib = (name) => get('spellFromLibrary')(STD.find(s => s.name === name));
const v3Of = (r) => get('spellEditorV3')(r);
const recordOf = (v3) => get('spellEditorRecordOf')(v3);
const runtime = (r) => J(get('spellRuntimeOf')(r));
const summary = (r) => get('spellEditorSummary')(v3Of(r));
const problems = (v3) => get('spellEditorProblems')(v3);
const errorsOf = (p) => Object.values(p).flatMap(c => c.errors);
const textOf = (node) => (node.children || []).map(c => typeof c === 'string' ? c : textOf(c)).join('');
const button = (tree, re) => tree.root.findAll(n => n.type === 'button' && re.test(textOf(n)))[0];

describe('the editor writes the v3 blocks, and the record it stores compiles from them', () => {
  test('a built-in spell opened and stored unchanged is the same record, for all of them', () => {
    for (const s of STD) {
      const r = get('spellFromLibrary')(s);
      assert.deepEqual(runtime(recordOf(v3Of(r))), runtime(r), s.name);
    }
  });
  test('an old (v2) record is read through the same conversion the loader uses', () => {
    const v2 = get('newSpell')();
    const v3 = v3Of(v2);
    assert.equal(v3.schemaVersion, 3);
    assert.ok(Array.isArray(v3.effects));
  });
  test('changing the damage dice in the form stores a consistent record with the new dice', () => {
    const changes = [];
    const tree = H.renderTree(get('SpellEditor'), { record: lib('Fireball'), onChange: (r) => changes.push(r), isDM: true });
    // the damage row is closed until it is opened
    H.act(() => tree.root.findAll(n => n.type === 'button' && n.props['aria-expanded'] === false)[0].props.onClick());
    const dice = tree.root.findAll(n => n.type === 'input' && n.props['aria-label'] === 'Damage 1 dice')[0];
    H.act(() => dice.props.onChange({ target: { value: '10' } }));
    assert.equal(changes.length, 1);
    const r = changes[0];
    assert.equal(get('spellRecordConsistent')(r), true, 'the blocks and the compiled fields agree');
    assert.equal(r.dmg.parts[0].count, 10, 'the engine reads 10d6');
    assert.equal(r.effects.find(e => e.kind === 'damage').parts[0].count, 10, 'the blocks hold 10d6');
    tree.unmount();
  });
  test('the damage block an old record kept switched off comes back on when a damage effect is added', () => {
    const r = get('spellRecordFromV2')(get('newSpell')());
    assert.equal(r.dmg.on, false, 'the old form kept it, off');
    const v3 = v3Of(r);
    const next = recordOf({ ...v3, resolution: { attack: true }, effects: [...v3.effects, get('spellEditorNewEffect')('damage')] });
    assert.equal(next.dmg.on, true);
    assert.equal(get('spellRecordConsistent')(next), true);
  });
  test('a change the schema cannot hold is refused, and the editor says why', () => {
    const changes = [];
    const tree = H.renderTree(get('SpellEditor'), { record: lib('Fire Bolt'), onChange: (r) => changes.push(r), isDM: true });
    const kind = tree.root.findAll(n => n.type === 'select' && n.props['aria-label'] === 'Kind of effect to add')[0];
    H.act(() => kind.props.onChange({ target: { value: 'damage' } }));
    H.act(() => button(tree, /^Add effect$/).props.onClick());
    assert.equal(changes.length, 0, 'a second damage effect is not stored');
    assert.match(textOf(tree.root.findAll(n => n.props && n.props.role === 'alert')[0]), /one damage effect per spell/);
    tree.unmount();
  });
  test('the name and the prepared star go through the blocks too', () => {
    const fields = [];
    const ent = { id: 'w', type: 'PC', name: 'Wren', class: 'Wizard', level: 3, classes: [{ class: 'Wizard', level: 3 }], stats: { int: 16 }, spellbook: [lib('Fireball')] };
    const tree = H.renderTree(get('SpellManager'), { entity: ent, canEdit: true, onField: (p) => fields.push(p), writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
    H.act(() => tree.root.findAll(n => n.type === 'button' && /Prepare/.test(textOf(n)))[0].props.onClick());
    assert.equal(get('spellRecordConsistent')(fields[0].spellbook[0]), true);
    tree.unmount();
    // an old (v2) entry is stored as a v3 record the first time it changes
    const old = { ...get('newSpell')(), id: 'v2', name: 'Old Bolt', level: 1 };
    const f2 = [];
    const t2 = H.renderTree(get('SpellManager'), { entity: { ...ent, spellbook: [old] }, canEdit: true, onField: (p) => f2.push(p), writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
    H.act(() => t2.root.findAll(n => n.type === 'button' && /Prepare/.test(textOf(n)))[0].props.onClick());
    assert.equal(get('spellIsV3')(f2[0].spellbook[0]), true);
    assert.equal(get('spellRecordConsistent')(f2[0].spellbook[0]), true);
    t2.unmount();
  });
});

describe('the summary says what the spell does, and what the GM rules', () => {
  test('Thunderwave reads as the design describes it', () => {
    assert.equal(summary(lib('Thunderwave')).text,
      'Thunderwave. Action, self, 15 ft side cube from you. Each creature makes a CON save. Failed: 2d8 thunder damage and pushed 10 ft away from the caster, stopping at a wall or a creature. Saved: half damage. +1d8 per slot above 1st.');
  });
  test('a status that changes nothing itself carries the duration (Bless)', () => {
    assert.match(summary(lib('Bless')).text, /The spell lasts for 10 turns on each target\./);
    assert.doesNotMatch(summary(lib('Bless')).text, /unless it makes/, 'Bless has no save');
  });
  test('a teleport of the caster is cast on self (Misty Step)', () => {
    assert.match(summary(lib('Misty Step')).text, /^Misty Step\. Bonus action, self\. Teleports the caster up to 30 ft/);
  });
  test('an attack, a heal and a repeat save', () => {
    assert.match(summary(lib('Fire Bolt')).text, /Make a ranged spell attack\. Hit: 1d10 fire damage\./);
    assert.match(summary(lib('Cure Wounds')).text, /Heals 1d8 hit points, \+1d8 per slot above the spell's level\./);
    assert.match(summary(lib('Hold Person')).text, /Paralyzed unless it makes a WIS save, for 10 turns\. It repeats the WIS save at the end of each of its turns/);
  });
  test('a clause the GM rules is listed apart; one the engine applies is not', () => {
    const web = summary(lib('Web'));
    assert.ok(web.gmSteps.some(t => /anchor points/.test(t)));
    assert.deepEqual(J(summary(lib('Thunderwave')).gmSteps), [], 'the push is applied');
    const v3 = v3Of(lib('Fire Bolt'));
    const gm = get('spellEditorSummary')({ ...v3, effects: [...v3.effects, { kind: 'text', text: 'The target must obey a one-word command.' }] });
    assert.deepEqual(J(gm.gmSteps), ['The target must obey a one-word command.']);
    // a clause from data that does not hand itself to the GM is applied (Aid's resolver)
    assert.deepEqual(J(summary(lib('Aid')).gmSteps), []);
    assert.match(summary(lib('Aid')).text, /Raises the hit point maximum by 5/);
  });
  test('a spell with no effect is called out', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    assert.match(get('spellEditorSummary')({ ...v3, resolution: {}, effects: [] }).gmSteps[0], /no effects yet/);
  });
  test('the summary is in the editor, and is announced as it changes', () => {
    const html = H.renderToString(get('SpellEditor'), { record: lib('Fireball'), onChange: () => {}, isDM: true });
    assert.match(html, /class="spell-editor-summary" role="status" aria-live="polite"/);
    assert.match(html, /Each creature makes a DEX save\. Failed: 8d6 fire damage\. Saved: half damage\./);
  });
});

describe('five cards, each with its own problems', () => {
  test('the cards in the order a spell reads', () => {
    const html = H.renderToString(get('SpellEditor'), { record: lib('Fireball'), onChange: () => {}, isDM: true });
    const order = [...html.matchAll(/data-card="([a-z]+)"/g)].map(m => m[1]);
    assert.deepEqual(order, ['casting', 'targeting', 'resolution', 'effects', 'costs']);
    assert.match(html, /<details class="spell-ed-card"/, 'a card opens and closes by keyboard');
  });
  test('a reaction with no trigger is a problem on the Casting card', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    const p = problems({ ...v3, casting: { ...v3.casting, time: { type: 'reaction', amount: 1, unit: 'reaction', trigger: '' }, reactionTrigger: '' } });
    assert.ok(p.casting.errors.some(m => /reactionTrigger/.test(m)));
    const html = H.renderToString(get('SpellEditorCard'), { id: 'casting', title: 'Casting', problems: p.casting, children: null });
    assert.match(html, /1 to fix/);
  });
  test('a lingering zone with no area is a problem on the Effects card', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    const p = problems({ ...v3, effects: [...v3.effects, get('spellEditorNewEffect')('hazard')] });
    assert.ok(p.effects.errors.some(m => /lingering zone needs an area/.test(m)));
  });
  test('an attack or save with no damage is a problem on the Resolution card', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    assert.ok(problems({ ...v3, effects: [] }).resolution.errors.some(m => /attack or save needs a damage effect/.test(m)));
  });
  test('warnings name what does nothing', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    const p = problems({ ...v3, effects: [...v3.effects, { kind: 'status', condition: '', turns: 0 }, get('spellEditorNewEffect')('text')] });
    assert.ok(p.effects.warnings.some(m => /names no condition/.test(m)));
    assert.ok(p.effects.warnings.some(m => /no text/.test(m)));
  });
  test('every built-in opens with no problem to fix', () => {
    for (const s of STD) assert.deepEqual(errorsOf(problems(v3Of(get('spellFromLibrary')(s)))), [], s.name);
  });
});

describe('effects: every kind can be added, opened and reordered', () => {
  test('each kind on the Add list makes an effect the schema accepts', () => {
    for (const [k] of get('SPELL_EDITOR_EFFECT_KINDS')) {
      const e = get('spellEditorNewEffect')(k);
      const base = { ...v3Of(lib('Fireball')), effects: k === 'damage' ? [] : [] };
      const r = recordOf({ ...base, resolution: {}, effects: [e] });
      assert.deepEqual(J(get('spellStructureProblems')(r)), [], k);
      assert.ok(H.renderToString(get('SpellEffectFields'), { effect: e, onChange: () => {} }).length > 0, `${k} has fields`);
    }
  });
  test('a push is a rider the engine reads, at the distance set in the form', () => {
    const push = get('spellEditorNewEffect')('push');
    assert.equal(get('spellTextEffectRole')(push), 'push');
    const r = recordOf({ ...v3Of(lib('Fireball')), effects: [...v3Of(lib('Fireball')).effects, push] });
    assert.deepEqual(J(r.riders), [{ on: 'fail', effect: 'push', distanceFt: 10 }]);
  });
  test('a repeat save is the field the engine reads', () => {
    const r = get('spellFromTemplate')('control', '2014');
    assert.deepEqual(J(r.repeatSave), { at: 'end', ability: 'wis' });
  });
  test('Up and Down reorder the effects, by keyboard and touch', () => {
    const changes = [];
    const tree = H.renderTree(get('SpellEditor'), { record: lib('Bless'), onChange: (r) => changes.push(r), isDM: true });
    const down = tree.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Move effect 1 down')[0];
    H.act(() => down.props.onClick());
    assert.deepEqual(changes[0].effects.map(e => e.kind), ['modifier', 'status', 'modifier']);
    assert.equal(tree.root.findAll(n => n.type === 'button' && n.props['aria-label'] === 'Move effect 1 up')[0].props.disabled, true);
    tree.unmount();
  });
});

describe('six templates', () => {
  test('the six of the design, each a valid record for the table\'s edition', () => {
    const T = get('SPELL_EDITOR_TEMPLATES');
    assert.deepEqual(J(T.map(t => t.key)), ['attack', 'saveArea', 'buff', 'control', 'zone', 'summon']);
    for (const t of T) {
      const r = get('spellFromTemplate')(t.key, '2024');
      assert.equal(get('spellRecordConsistent')(r), true, t.key);
      assert.deepEqual(errorsOf(problems(v3Of(r))), [], t.key);
      assert.equal(r.edition, '2024');
      assert.ok(r.id && r.id !== get('spellFromTemplate')(t.key, '2024').id, 'a new id each time');
    }
  });
  test('the spell list builds from one', () => {
    const fields = [];
    const ent = { id: 'w', type: 'PC', name: 'Wren', class: 'Wizard', level: 5, classes: [{ class: 'Wizard', level: 5 }], stats: { int: 16 }, spellbook: [] };
    const tree = H.renderTree(get('SpellManager'), { entity: ent, canEdit: true, onField: (p) => fields.push(p), writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
    const pick = tree.root.findAll(n => n.type === 'select' && n.props['aria-label'] === 'Build from a template')[0];
    H.act(() => pick.props.onChange({ target: { value: 'saveArea' } }));
    assert.equal(fields[0].spellbook[0].name, 'New Burst');
    assert.equal(fields[0].spellbook[0].area.shape, 'sphere');
    tree.unmount();
  });
  // The browser check found the spell list crashing on a template with no
  // area: the row read `s.area.shape`. A template is filled out like a
  // library spell, and the row reads an absent area as none.
  test('each template, and a record with no area block, shows in the spell list', () => {
    const ent = (book) => ({ id: 'w', type: 'PC', name: 'Wren', class: 'Wizard', level: 5, classes: [{ class: 'Wizard', level: 5 }], stats: { int: 16 }, spellbook: book });
    for (const t of get('SPELL_EDITOR_TEMPLATES')) {
      const r = get('spellFromTemplate')(t.key, '2014');
      for (const k of ['area', 'dmg', 'heal', 'effect', 'summon']) assert.ok(r[k] && typeof r[k] === 'object', `${t.key} has ${k}`);
      const html = H.renderToString(get('SpellManager'), { entity: ent([r]), canEdit: true, onField: () => {}, writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
      assert.match(html, new RegExp(r.name), t.key);
    }
    const bare = J(STD.find(s => s.name === 'Magic Missile'));
    delete bare.area;
    const html = H.renderToString(get('SpellManager'), { entity: ent([bare]), canEdit: true, onField: () => {}, writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
    assert.match(html, /Magic Missile/);
  });
});

describe('the other edition\'s version', () => {
  // v26.156: Cone of Cold, a 2014 record, as Fireball is one for both now (11ov)
  test('a copy for the other edition, as homebrew, not prepared, with its own id', () => {
    const fb = lib('Cone of Cold');
    assert.equal(get('spellOtherEdition')(fb), '2024');
    const c = get('spellMakeEdition')(fb, '2024');
    assert.equal(c.edition, '2024');
    assert.equal(c.rulesVersion, '2024');
    assert.equal(c.source, 'homebrew');
    assert.equal(c.prepared, false);
    assert.notEqual(c.id, fb.id);
    assert.equal(c.name, 'Cone of Cold');
    assert.equal(get('spellRecordConsistent')(c), true);
    assert.equal(get('spellOtherEdition')(c), '2014');
    assert.equal(get('spellOtherEdition')({ ...fb, edition: 'shared' }), null, 'a record for both has no other');
  });
  test('the GM gets the button; it adds the copy after the original; then it is gone', () => {
    const fb = lib('Cone of Cold');
    const fields = [];
    const ent = { id: 'w', type: 'PC', name: 'Wren', class: 'Wizard', level: 5, classes: [{ class: 'Wizard', level: 5 }], stats: { int: 16 }, spellbook: [fb, lib('Hold Person')] };   // v26.154: a 2014 record (Shield is one for both now, 11ot); v26.155: Hold Person, as Darkness is one for both now (11ou)
    const tree = H.renderTree(get('SpellManager'), { entity: ent, canEdit: true, onField: (p) => fields.push(p), writeCtx: { isDM: true, owns: true, sheetMode: 'edit' } });
    H.act(() => tree.root.findAll(n => n.type === 'button' && n.props.title === 'Edit')[0].props.onClick());
    H.act(() => button(tree, /^Make the 2024 version$/).props.onClick());
    const book = fields[0].spellbook;
    assert.deepEqual(J(book.map(s => [s.name, get('contentEditionOf')(s)])), [['Cone of Cold', '2014'], ['Cone of Cold', '2024'], ['Hold Person', '2014']]);
    tree.unmount();
    assert.equal(get('spellHasEditionCopy')(book, book[0], '2024'), true);
    assert.equal(get('spellHasEditionCopy')(book, book[2], '2024'), false, 'Hold Person has none in the book');
    assert.equal(get('spellHasEditionCopy')([fb], fb, '2024'), false, 'a spell is not its own copy');
    const html = H.renderToString(get('SpellEditor'), { record: fb, onChange: () => {}, isDM: true, onMakeEdition: () => {}, hasEditionCopy: true });
    assert.doesNotMatch(html, /Make the 2024 version/);
    assert.match(html, /The 2024 version is in this spellbook too/);
  });
  test('a player gets neither the button nor the GM notes', () => {
    const html = H.renderToString(get('SpellEditor'), { record: lib('Fireball'), onChange: () => {}, isDM: false, onMakeEdition: () => {} });
    assert.doesNotMatch(html, /Make the 2024 version/);
    assert.doesNotMatch(html, /GM notes/);
    assert.match(H.renderToString(get('SpellEditor'), { record: lib('Fireball'), onChange: () => {}, isDM: true }), /GM notes \(only the GM sees them\)/);
  });
});

describe('a spell\'s GM notes reach no player', () => {
  const withNote = () => ({ ...lib('Fireball'), id: 'fb', gmNotes: 'The scroll is cursed.' });
  test('the payload carries no GM note, the owner\'s included', () => {
    const e = { id: 'w', type: 'PC', name: 'Wren', spellbook: [withNote()] };
    for (const isOwned of [true, false]) {
      const out = A.sanitizeEntityForPlayer(e, { isOwned });
      assert.equal('gmNotes' in out.spellbook[0], false, `owned: ${isOwned}`);
      assert.doesNotMatch(JSON.stringify(out), /cursed/);
    }
  });
  test('a player\'s spellbook comes back without them, and the host keeps its own', () => {
    const ent = { id: 'w', type: 'PC', name: 'Wren', spellbook: [withNote()] };
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', entity: ent };
    const back = get('filterPlayerPatch')({ spellbook: [{ ...withNote(), gmNotes: undefined, prepared: false }] }, ctx);
    assert.equal(back.allowed.spellbook[0].gmNotes, 'The scroll is cursed.');
    const forged = get('filterPlayerPatch')({ spellbook: [{ ...lib('Shield'), id: 'sh', gmNotes: 'mine' }] }, ctx);
    assert.equal('gmNotes' in (forged.allowed.spellbook?.[0] || {}), false, 'a player writes no GM note');
  });
});

describe('the map preview of the area, for the GM', () => {
  test('an area spell offers it; a spell with no area does not', () => {
    const on = H.renderToString(get('SpellEditor'), { record: lib('Fireball'), onChange: () => {}, isDM: true, onPreviewArea: () => {} });
    assert.match(on, />Preview on map</);
    const off = H.renderToString(get('SpellEditor'), { record: lib('Fire Bolt'), onChange: () => {}, isDM: true, onPreviewArea: () => {} });
    assert.doesNotMatch(off, /Preview on map/);
  });
  test('the preview banner casts nothing and goes back with Done', () => {
    const html = H.renderToString(get('SpellAreaPreviewBanner'), { spell: lib('Fireball'), aiming: { casterId: 'w', spellId: 'x', preview: true }, onChange: () => {}, onDone: () => {} });
    assert.match(html, /Previewing <b>Fireball<\/b>/);
    assert.match(html, /Nothing is cast\./);
    assert.match(html, />Done</);
    // the map's click on a preview returns before anything is cast
    assert.match(SRC, /if \(aimingSpell\.preview\) return;\s+\/\/ v26\.153/);
    assert.match(SRC, /aimingSpell\.preview \? aimingSpell\.spell :/, 'the preview shows the record it was given');
    // the player's sheet gets no preview: only the GM's map has one
    assert.match(SRC, /onPreviewArea=\{viewerIsDM \? onPreviewArea : null\}/);
  });
});

describe('a teleport effect resolves by its kind', () => {
  test('a spell built in the editor, with no resolver named, routes to the teleport', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    const r = recordOf({ ...v3, targeting: { kind: 'point', count: 0, mustSee: true, lineOfEffect: true }, resolution: {}, effects: [get('spellEditorNewEffect')('teleport')] });
    assert.equal(r.customResolution, undefined);
    assert.equal(get('spellResolverKey')(r), 'teleport');
    assert.equal(get('spellTargeting')(r, 1).kind, 'teleport');
  });
  test('and moves the caster through the movement engine', () => {
    const v3 = v3Of(lib('Fire Bolt'));
    const spell = recordOf({ ...v3, name: 'Hop', targeting: { kind: 'point', count: 0, mustSee: false, lineOfEffect: false }, resolution: {},
      effects: [{ kind: 'teleport', teleport: { rangeFt: 30, self: true, requiresSight: false, requiresUnoccupied: true } }] });
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { w: { id: 'w', type: 'PC', name: 'Wren', hp: { current: 10, max: 10 }, conditions: [], speeds: { walk: 30 }, spellbook: [spell] } };
    st.maps = { m: { id: 'm', ambientLight: 'bright', gridSize: 50 } };
    st.currentMapId = 'm';
    st.tokens = { tw: { id: 'tw', entityId: 'w', mapId: 'm', x: 100, y: 100 } };
    const resolver = get('CUSTOM_RESOLVERS')[get('spellResolverKey')(spell)];
    const out = resolver(st, { casterId: 'w', targetIds: [], spell, point: { x: 300, y: 100 }, log: (t) => ({ text: t }) });
    assert.equal(out.state.tokens.tw.x, 300);
    assert.match(out.notes[0].text, /reappears 20 ft away/);
  });
});

// Two gaps the browser check at 390px found (v26.153). The sheet's
// `.csheet .btn.xs` rule held the effect rows' Up, Down and Remove at 32px,
// and the spell row's `overflow: hidden` made it the summary's scroll box,
// so the sticky summary scrolled away with the cards.
describe('the phone layout', () => {
  const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const phone = (() => { const i = CSS.indexOf('.spell-editor .spell-row, .spell-editor-meta { flex-direction: column'); return CSS.slice(CSS.lastIndexOf('@media', i), CSS.indexOf('\n}', i)); })();
  test('the editor\'s small buttons are 44px at 640px and below, over the sheet\'s own rule', () => {
    assert.match(phone, /@media \(max-width: 640px\)/);
    assert.match(phone, /\.csheet \.spell-editor \.btn\.xs[^{]*\{[^}]*min-height: 44px/);
  });
  test('the spell row clips without becoming a scroll box, so the summary sticks', () => {
    assert.match(CSS, /\.spell-editor-summary \{ position: sticky; top: 0;/);
    const row = CSS.match(/\n {2}\.spell-card \{ position: relative;[^}]*\}/)[0];
    assert.match(row, /overflow: clip;/);
    assert.ok(row.lastIndexOf('overflow: clip') > row.lastIndexOf('overflow: hidden'), 'clip comes last, so it wins where supported');
  });
});
