'use strict';
// ============================================================================
// ONE ENTITY EDITOR, ONE DOOR (v26.97, issue 1)
// ----------------------------------------------------------------------------
// v14.5 made the old `EntityForm` a tab of the sheet and kept two doors into
// it: the roster's cog opened the Entity tab and the scroll opened the sheet,
// and this file locked that in. "+ New" was a third door, the old form in a
// modal. The two editors overlapped on about twenty fields.
//
// Now the sheet is the only editor and the 📜 button its only door, in the
// roster and in the token menu. The Entity tab and `EntityForm` are gone:
// shared fields live in the sheet's own sections, and the fields only the GM
// edits are a GM-only block on Overview that no player is rendered or sent.
// "+ New" opens the same sheet on a draft that exists only when the GM presses
// Create, showing only the sections that apply to its type. (CONTRACT 11mo)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');
const { loadApp, plain } = require('./load-app.js');

const H = loadRender();
const A = loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(textOf).join(' ') : (n.children || []).map(textOf).join(' '));

const orc = { id: 'o', name: 'Orc', type: 'Monster', conditions: [], items: [], weapons: [], cr: '1/2', faction: 'Bloodfang',
  role: '', abilities: 'Aggressive.', notes: 'Carries the stolen key', passiveHiding: 14, nimbleEscape: true,
  hp: { current: 5, max: 5 }, stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
function sheet({ entity = orc, isDM = true, canEdit = true, tab = 'overview', ...over } = {}) {
  const calls = [];
  const tree = H.renderTree(get('CharacterSheet'), { entity, canEdit, isDM, sheetMode: 'edit', initialTab: tab,
    onField: (p) => calls.push(['field', p]),
    onDeleteEntity: (id) => calls.push(['delete', id]), onDuplicateEntity: (id) => calls.push(['duplicate', id]), ...over });
  const all = (p) => tree.root.findAll(p, { deep: true });
  return { tree, calls, all,
    gm: () => all(n => n.props?.['aria-label'] === 'GM only' && n.type === 'section')[0] || null,
    tabs: () => all(n => n.type === 'button' && String(n.props?.className || '').includes('csheet-tab')).map(b => textOf(b).trim()),
    labels: () => all(n => n.type === 'label').map(l => textOf(l).trim()),
    button: (label) => all(n => n.type === 'button').find(b => textOf(b).trim() === label),
    text: () => textOf(tree.toJSON()),
    done: () => tree.unmount() };
}
const world = (over = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  const map = st.currentMapId;
  const base = (o) => ({ conditions: [], items: [], weapons: [], spellbook: [], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hp: { current: 9, max: 9 }, ...o });
  st.entities = {
    hero: base({ id: 'hero', name: 'Wren', type: 'PC', faction: 'party', nimbleEscape: true, notes: 'Cursed by the lich' }),
    o: base({ ...orc, passiveHiding: 0 }),
    o2: base({ id: 'o2', name: 'Orc two', type: 'Monster', faction: 'Bloodfang', cr: '1' }),
    npc: base({ id: 'npc', name: 'Mara', type: 'NPC', faction: 'Thieves', role: 'Innkeeper', passiveHiding: 5 }),
    deer: base({ id: 'deer', name: 'Deer', type: 'Neutral Beast', role: 'forest spirit in disguise' }),
    chest: base({ id: 'chest', name: 'Chest', type: 'Object', role: 'mimic', rollsInitiative: true }),
    fam: base({ id: 'fam', name: 'Pip', type: 'Familiar', faction: 'Wren' }),
  };
  st.tokens = Object.fromEntries(Object.keys(st.entities).map((id, i) => [`t_${id}`, { id: `t_${id}`, entityId: id, mapId: map, x: 100 + i * 40, y: 100, visible: true }]));
  st.claims = { p1: { pc: 'hero', familiars: ['fam'], playerName: 'Ann' } };
  return { ...st, ...over };
};

// ============================================================================
describe('Exactly one door into the editor', () => {
  test('the old entity form is gone, not hidden', () => {
    assert.equal(/function EntityForm\b/.test(SRC), false, 'EntityForm is still defined');
    assert.equal(/<EntityForm\b/.test(SRC), false, 'EntityForm is still mounted');
  });
  test('the sheet has no Entity tab, for the GM either', () => {
    const m = sheet();
    assert.deepEqual(m.tabs().filter(t => /Entity/.test(t)), []);
    m.done();
  });
  // v26.127: a monster's GM fields are on its GM tab, and the old tab opens it (11ns)
  test('an old saved "entity" tab lands where its fields are now', () => {
    assert.equal(A.normalizeSheetTab('entity'), 'overview');
    const m = sheet({ tab: 'entity' });
    assert.ok(m.gm(), 'opening on the old tab did not reach the GM fields');
    m.done();
  });
  test('each roster card has one editor button, and it opens the sheet', () => {
    const st = world();
    const opened = [];
    const tree = H.renderTree(get('EntitySidebar'), { state: st, dispatch: () => {}, onNewEntity: () => {},
      onSelectEntity: () => {}, selectedEntityId: null, onOpenSheet: (e, tab) => opened.push([e.id, tab ?? null]) });
    const cards = Object.keys(st.entities).length;
    const doors = tree.root.findAll(n => n.type === 'button' && /sheet|entity fields/i.test(String(n.props?.title || '')), { deep: true });
    assert.equal(doors.length, cards, `expected ${cards} doors, found ${doors.length}`);
    assert.ok(doors.every(d => d.props.title === 'Open character sheet'), doors.map(d => d.props.title).join('|'));
    H.act(() => doors[0].props.onClick());
    assert.deepEqual(opened, [[Object.keys(st.entities)[0], null]], 'the door forced a tab');
    tree.unmount();
  });
  test('the token menu has one entry for it', () => {
    const st = world();
    const opened = [];
    const tree = H.renderTree(get('TokenContextMenu'), { token: st.tokens.t_o, entity: st.entities.o, x: 10, y: 10,
      dispatch: () => {}, onClose: () => {}, onOpenDetails: () => {}, onOpenSheet: (id, tab) => opened.push([id, tab ?? null]) });
    const items = tree.root.findAll(n => n.type === 'button' && /Character sheet|Entity fields|Edit entity/.test(textOf(n)), { deep: true });
    assert.deepEqual(items.map(b => textOf(b).replace(/\s+/g, ' ').trim()), ['📜 Character sheet']);
    H.act(() => items[0].props.onClick());
    assert.deepEqual(opened, [['o', null]]);
    tree.unmount();
  });
  test('nothing in the app opens the sheet on a separate entity route', () => {
    assert.equal(/onOpenSheet\([^)]*'entity'\)/.test(SRC), false);
    assert.equal(/onEditEntity|setEditingEntity/.test(SRC), false);
  });
});

describe('The GM-only block', () => {
  test('a monster keeps the whole stat block', () => {
    const m = sheet();
    const caps = m.all(n => n.props?.className === 'sb-cap').map(c => textOf(c).trim());
    for (const want of ['Saving throws', 'Skills', 'Legendary', 'Spellcasting']) assert.ok(caps.some(c => c.startsWith(want)), want);
    assert.match(m.text(), /Rolls death saves/);
    m.done();
  });
  test('the GM sees it on the GM tab with the fields only the GM edits', () => {
    const m = sheet({ tab: 'gm' });
    const gm = m.gm();
    assert.ok(gm, 'no GM-only block');
    const labels = gm.findAll(n => n.type === 'label', { deep: true }).map(l => textOf(l).trim());
    for (const l of ['Challenge rating', 'Faction', 'Passive hiding', 'Abilities', 'GM notes']) {
      assert.ok(labels.some(x => x.startsWith(l)), `${l} missing: ${labels.join('|')}`);
    }
    assert.match(textOf(gm), /Nimble Escape/);
    m.done();
  });
  test('a player\'s sheet never renders it', () => {
    for (const opts of [{ isDM: false }, { isDM: false, entity: { ...orc, type: 'PC' } }, { isDM: true, canEdit: false }, { isDM: null }]) {
      const m = sheet(opts);
      assert.equal(m.gm(), null, `rendered for ${JSON.stringify({ isDM: opts.isDM, canEdit: opts.canEdit })}`);
      assert.doesNotMatch(m.text(), /Carries the stolen key|GM notes|Challenge rating/);
      m.done();
    }
  });
  test('an edit there writes that one field and nothing else', () => {
    const m = sheet({ tab: 'gm' });
    const cr = m.gm().findAll(n => n.type === 'input' && n.props['aria-label'] === 'Challenge rating', { deep: true })[0];
    H.act(() => cr.props.onChange({ target: { value: '2' } }));
    H.act(() => cr.props.onBlur({ target: { value: '2' } }));
    assert.deepEqual(plain(m.calls.filter(c => c[0] === 'field')), [['field', { cr: '2' }]]);
    m.done();
  });
  test('Duplicate and Delete are there, for THIS entity', () => {
    const m = sheet({ tab: 'gm' });
    H.act(() => m.button('Duplicate').props.onClick());
    H.act(() => m.button('Delete entity').props.onClick());
    assert.deepEqual(plain(m.calls), [['duplicate', 'o'], ['delete', 'o']]);
    m.done();
  });
  test('without handlers (a draft), there is no Delete to press', () => {
    const m = sheet({ onDeleteEntity: null, onDuplicateEntity: null, tab: 'gm' });
    assert.ok(m.gm());
    assert.equal(m.button('Delete entity'), undefined);
    m.done();
  });
  test('its style is a top-level rule (a rule nested by mistake is dropped by the browser)', () => {
    const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
    for (const sel of ['.csheet-gm-block {', '.csheet-gm-head {', '.csheet-new-actions {']) {
      const i = CSS.indexOf(sel);
      assert.ok(i > 0, `${sel} missing`);
      const before = CSS.slice(0, i).replace(/\/\*[\s\S]*?\*\//g, '');
      const depth = (before.match(/\{/g) || []).length - (before.match(/\}/g) || []).length;
      assert.equal(depth, 0, `${sel} is nested inside another rule`);
    }
  });
  test('the field list is the one the payload filter strips', () => {
    assert.deepEqual(plain(A.GM_ONLY_ENTITY_FIELDS).sort(), ['abilities', 'cr', 'faction', 'nimbleEscape', 'notes', 'passiveHiding', 'role', 'rollsInitiative']);
  });
});

describe('No GM-only field reaches a player\'s payload', () => {
  const payload = () => A.filterStateForPlayer(world(), 'p1').entities;
  test('challenge rating, passive hiding, rolls-initiative and GM notes are not sent', () => {
    const ents = payload();
    for (const [id, e] of Object.entries(ents)) {
      assert.equal(e.cr, undefined, `${id} sent cr`);
      assert.equal(e.passiveHiding, undefined, `${id} sent passiveHiding`);
      assert.equal(e.rollsInitiative, undefined, `${id} sent rollsInitiative`);
      assert.ok(!e.notes, `${id} sent notes`);
    }
    assert.ok(!ents.o.abilities, 'a monster\'s stat-block prose was sent');
  });
  test('a beast\'s nature and an object\'s kind are not sent; an NPC\'s shown title is', () => {
    const ents = payload();
    assert.equal(ents.deer.role, '');
    assert.equal(ents.chest.role, '', 'the mimic was given away');
    assert.equal(ents.npc.role, 'Innkeeper');
  });
  test('faction names are not sent; sides still compare the same way', () => {
    const ents = payload();
    const json = JSON.stringify(ents);
    for (const name of ['Bloodfang', 'Thieves']) assert.equal(json.includes(name), false, `${name} reached the player`);
    assert.equal(ents.o.faction, ents.o2.faction, 'two orcs of one faction became enemies');
    assert.notEqual(ents.o.faction, ents.npc.faction, 'two factions became allies');
    assert.notEqual(ents.o.faction, ents.hero.faction);
    assert.match(ents.o.faction, /^side-\d+$/);
  });
  test('the side for a faction does not change between broadcasts', () => {
    assert.equal(payload().o.faction, payload().o.faction);
    assert.deepEqual(plain(A.playerFactionAliases(world())), { Bloodfang: 'side-1', Thieves: 'side-2', party: 'side-3' });
  });
  test('a familiar\'s bond is its player\'s to see, and stays', () => {
    assert.equal(payload().fam.faction, 'Wren');
  });
  test('Nimble Escape stays only on the player\'s own creature', () => {
    const ents = payload();
    assert.equal(ents.hero.nimbleEscape, true);
    assert.equal(ents.o.nimbleEscape, undefined);
  });
  test('the GM\'s own state is untouched', () => {
    const st = world();
    A.filterStateForPlayer(st, 'p1');
    assert.equal(st.entities.o.cr, '1/2');
    assert.equal(st.entities.o.faction, 'Bloodfang');
  });
  test('the token panel shows a faction only to the GM', () => {
    assert.match(SRC, /entity\.type === 'NPC' && \(isDM && entity\.faction \?/);
  });
  test('and a player cannot write any of them', () => {
    const patch = Object.fromEntries([...A.GM_ONLY_ENTITY_FIELDS, 'sickness', 'type'].map(f => [f, 'x']));
    const r = A.filterPlayerPatch(patch, { owns: true, isDM: false, sheetMode: 'edit' });
    assert.deepEqual(plain(r.allowed), {});
    const gm = A.filterPlayerPatch(patch, { isDM: true });
    assert.equal(Object.keys(gm.allowed).length, Object.keys(patch).length);
  });
});

describe('Shared fields moved into the sheet\'s own sections', () => {
  test('the GM can change the type, on the GM tab', () => {
    const m = sheet({ tab: 'gm' });
    const sel = m.all(n => n.type === 'select' && n.props.id === 'csheet-type-o')[0];
    assert.ok(sel);
    H.act(() => sel.props.onChange({ target: { value: 'NPC' } }));
    assert.deepEqual(plain(m.calls.at(-1)), ['field', { type: 'NPC' }]);
    m.done();
    const p = sheet({ isDM: false, tab: 'gm' });
    assert.equal(p.all(n => n.type === 'select' && n.props.id === 'csheet-type-o').length, 0, 'a player can change the type');
    p.done();
  });
  test('darkvision and light are edited in exactly one place, for every type', () => {
    // the old form was a second home for both; the sheet's Vision block (PCs,
    // familiars) and the stat block's Senses (everything else) are the one home
    // v26.125: a character's Vision block is on its Combat tab (11nq)
    const count = (entity, label) => { const m = sheet({ entity, tab: entity.type === 'PC' ? 'combat' : 'overview' }); const n = m.labels().filter(l => l === label).length
      + m.all(n => n.type === 'span' && textOf(n).trim() === label).length; m.done(); return n; };
    for (const type of ['PC', 'Familiar', 'Monster', 'NPC', 'Neutral Beast']) {
      assert.equal(count({ ...orc, type }, 'Darkvision'), 1, `${type}: darkvision`);
    }
    assert.equal(count(A.makeEntity({ type: 'Object' }), 'Light radius'), 1, 'object: light');
  });
  test('sickness is set by the GM on the sheet', () => {
    const m = sheet({ tab: 'gm' });
    assert.ok(m.labels().some(l => l.startsWith('Sickness')));
    m.done();
    const p = sheet({ isDM: false });
    assert.equal(p.labels().some(l => l.startsWith('Sickness')), false);
    p.done();
  });
  test('a familiar\'s bond is on the sheet, editable by the GM only', () => {
    const fam = { ...orc, id: 'f', type: 'Familiar', faction: 'Wren' };
    const m = sheet({ entity: fam });
    assert.ok(m.labels().includes('Bonded to'));
    m.done();
  });
});

describe('+ New opens the same sheet on a draft', () => {
  test('the roster\'s + New hands over a fresh entity, not one in state', () => {
    const st = world();
    const got = [];
    const tree = H.renderTree(get('EntitySidebar'), { state: st, dispatch: () => { throw new Error('dispatched'); }, onNewEntity: (e) => got.push(e),
      onSelectEntity: () => {}, selectedEntityId: null, onOpenSheet: () => {} });
    const nb = tree.root.findAll(n => n.type === 'button' && textOf(n).trim() === '\uFF0B New', { deep: true })[0];
    H.act(() => nb.props.onClick());
    assert.equal(got.length, 1);
    assert.equal(st.entities[got[0].id], undefined);
    tree.unmount();
  });
  test('a draft changes through the real reducer, and the campaign does not', () => {
    const st = world();
    const draft = A.makeEntity({ type: 'Monster', name: 'New' });
    let d = A.newEntityDraftStep(st, draft, { type: 'ENTITY_PATCH', id: draft.id, patch: { name: 'Ogre', cr: '2' } });
    d = A.newEntityDraftStep(st, d, { type: 'ENTITY_HP_SET', id: draft.id, max: 59, current: 59, source: 'GM edit' });
    assert.equal(d.name, 'Ogre');
    assert.equal(d.cr, '2');
    assert.equal(d.hp.max, 59);
    assert.equal(st.entities[draft.id], undefined, 'the draft leaked into the campaign');
    // an action about something else is ignored
    assert.equal(A.newEntityDraftStep(st, d, { type: 'ENTITY_PATCH', id: 'o', patch: { name: 'X' } }), d);
  });
  test('the draft sheet offers Create and Discard, and no Delete', () => {
    const st = world();
    const draft = A.makeEntity({ type: 'Monster', name: 'New' });
    let created = 0, closed = 0;
    const tree = H.renderTree(get('DMSheetModal'), { state: { ...st, entities: { ...st.entities, [draft.id]: draft } }, entityId: draft.id,
      dispatch: () => {}, isNew: true, onCreate: () => { created++; }, onClose: () => { closed++; },
      onDeleteEntity: () => {}, onDuplicateEntity: () => {} });
    const btn = (l) => tree.root.findAll(n => n.type === 'button' && textOf(n).trim() === l, { deep: true })[0];
    assert.ok(btn('Create') && btn('Discard'));
    assert.equal(btn('Delete entity'), undefined, 'a draft can be "deleted"');
    H.act(() => btn('Create').props.onClick());
    H.act(() => btn('Discard').props.onClick());
    assert.deepEqual([created, closed], [1, 1]);
    tree.unmount();
  });
  test('the DM shell creates the draft only on Create, then keeps it open', () => {
    const i = SRC.indexOf('const createDraft = () => {');
    const block = SRC.slice(i, i + 400);
    assert.match(block, /dispatch\(\{ type: 'ENTITY_UPSERT', entity: newDraft \}\)/);
    assert.match(block, /setSheetEntityId\(newDraft\.id\)/);
    assert.match(SRC, /<DMSheetModal state=\{draftState\} entityId=\{newDraft\.id\} dispatch=\{draftDispatch\} isNew/);
  });
  test('a new Object shows only what applies to an object', () => {
    const m = sheet({ entity: A.makeEntity({ type: 'Object', name: 'Chest' }) });
    // v26.126: an object's tabs are named for it, and the GM's fields are on GM (11nr)
    assert.deepEqual(m.tabs().map(t => t.replace(/^\S+\s/, '')), ['Object', 'Interact', 'Description', 'GM']);
    const labels = m.labels();
    for (const gone of ['Level', 'Class', 'Race / Kin', 'Background', 'XP', 'Movement speeds (ft)', 'Languages', 'Vision']) {
      assert.equal(labels.some(l => l.startsWith(gone)), false, `an object has ${gone}`);
    }
    // and the stat block keeps only what a thing has
    const caps = m.all(n => n.props?.className === 'sb-cap').map(c => textOf(c).trim());
    for (const gone of ['Saving throws', 'Skills', 'Multiattack', 'Legendary', 'Spellcasting', 'Reactions']) {
      assert.equal(caps.some(c => c.startsWith(gone)), false, `an object has ${gone}`);
    }
    assert.ok(caps.some(c => c.startsWith('Damage')) && caps.some(c => c.startsWith('Senses')), caps.join('|'));
    const t2 = m.text();
    assert.doesNotMatch(t2, /Rolls death saves|Magic Resistance|Hit Dice/);
    assert.equal(m.gm(), null, 'the GM block is on the Object tab');
    m.done();
    const g = sheet({ entity: A.makeEntity({ type: 'Object', name: 'Chest' }), tab: 'gm' });
    assert.match(textOf(g.gm()), /Kind/);
    assert.match(textOf(g.gm()), /initiative/);
    assert.doesNotMatch(textOf(g.gm()), /Passive hiding|Nimble Escape|Challenge rating/);
    g.done();
  });
  test('a new Label shows only a name, its colour, the GM block and a description', () => {
    const lab = A.makeEntity({ type: 'Label', name: 'Ruined gate' });
    const m = sheet({ entity: lab });
    assert.deepEqual(m.tabs().map(t => t.replace(/^\S+\s/, '')), ['Label', 'Description', 'GM']);
    const labels = m.labels();
    for (const gone of ['Level', 'Class', 'Hit Points', 'Conditions', 'Ability Scores', 'Vision', 'Sickness']) {
      assert.equal(labels.some(l => l.startsWith(gone)), false, `a label has ${gone}`);
    }
    assert.equal(m.all(n => n.props?.className === 'csheet-combatrow').length, 0, 'a label has AC');
    assert.equal(m.all(n => n.props?.className === 'sb-cap').length, 0, 'a label has a stat block');
    m.done();
    const g = sheet({ entity: lab, tab: 'gm' });
    assert.ok(g.gm());
    g.done();
    const b = sheet({ entity: lab, tab: 'biography' });
    assert.deepEqual(b.labels().filter(l => !/GM/.test(l)), ['Description']);
    b.done();
  });
});

describe('The reducers were never the problem', () => {
  const { loadApp } = require('./load-app.js');
  const A = loadApp();
  const world = () => {
    const st = A.migrateState(A.makeDefaultState());
    st.entities = { o: { id: 'o', name: 'Orc', type: 'Monster', conditions: [], stats: {} } };
    st.tokens = { t1: { id: 't1', entityId: 'o', mapId: 'm', x: 0, y: 0 } };
    st.maps = { m: { id: 'm' } };
    st.currentMapId = 'm';
    return st;
  };

  test('deleting removes the entity', () => {
    assert.equal(A.reducer(world(), { type: 'ENTITY_DELETE', id: 'o' }).entities.o, undefined);
  });

  test('and its tokens with it', () => {
    const after = A.reducer(world(), { type: 'ENTITY_DELETE', id: 'o' });
    assert.equal(Object.keys(after.tokens).length, 0);
  });

  test('duplicating makes a copy', () => {
    const after = A.reducer(world(), { type: 'ENTITY_DUPLICATE', id: 'o' });
    assert.equal(Object.keys(after.entities).length, 2);
    assert.ok(Object.values(after.entities).some(e => /copy/i.test(e.name)));
  });
});

describe('No reducer action is left with no caller', () => {
  // the general form of this bug: a working reducer nobody can reach. The
  // orphan audit finds actions with no CASE; this finds cases with no DISPATCH.
  const cases = [...SRC.matchAll(/case '([A-Z_]+)':/g)].map(m => m[1]);
  const dispatched = new Set([...SRC.matchAll(/type: '([A-Z_]+)'/g)].map(m => m[1]));

  // v15.1: four ENTITY_ actions have a reducer case and test coverage but no
  // UI dispatcher - reachable by tests, not by a DM. They are recorded rather
  // than asserted away, so the number cannot grow quietly while looking clean.
  // v26.54: ENTITY_RESURRECT and ENTITY_REPAIR have a door now, the DM's
  // token menu (CONTRACT 11kw)
  // v26.55: and ENTITY_TEMP_HP_GRANT is the token menu's "+ Temp" (11kx)
  // v26.84: and ENTITY_TEMP_HP_SET is the GM sheet's Temp HP field (11ma)
  const KNOWN_UNREACHABLE = [];

  test('no NEW entity action loses its dispatcher', () => {
    const orphans = [...new Set(cases)]
      .filter(c => c.startsWith('ENTITY_') && !dispatched.has(c))
      .filter(c => !KNOWN_UNREACHABLE.includes(c));
    assert.deepEqual(orphans, [], `no dispatcher for: ${orphans.join(', ')}`);
  });

  test('and the known-unreachable list has not grown', () => {
    const orphans = [...new Set(cases)]
      .filter(c => c.startsWith('ENTITY_') && !dispatched.has(c));
    assert.equal(orphans.length, KNOWN_UNREACHABLE.length,
      `unreachable entity actions: ${orphans.join(', ')}`);
  });

  test('and the two that broke are dispatched from a live path', () => {
    for (const action of ['ENTITY_DELETE', 'ENTITY_DUPLICATE']) {
      const i = SRC.indexOf(`type: '${action}'`);
      assert.ok(i > 0, `${action} is dispatched nowhere`);
      // the dispatcher must take an id rather than read editingEntity
      const fn = SRC.slice(Math.max(0, i - 400), i);
      assert.match(fn, /\(entityId\) =>/, `${action} is still gated on editingEntity`);
    }
  });
});

describe('The sheet remembers the tab you were on', () => {
  test('DMSheetModal forwards tab changes', () => {
    assert.match(SRC, /function DMSheetModal\(\{[^}]*onTabChange = null/);
    // the window follows the component rather than guessing a length
    const i = SRC.indexOf('function DMSheetModal');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.match(block, /onTabChange=\{onTabChange\}/);
  });

  test('it actually fires when a tab is clicked', () => {
    const st = { entities: { o: orc }, tokens: {}, chat: [], initiative: { active: false } };
    let seen = null;
    const tree = H.renderTree(get('DMSheetModal'), { state: st, entityId: 'o',
      dispatch: () => {}, onClose: () => {}, initialTab: 'abilities',
      onTabChange: (t) => { seen = t; } });
    const text = (n) => {
      if (n == null) return '';
      if (typeof n !== 'object') return String(n);
      return (n.children || []).map(text).join('');
    };
    const inventory = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('csheet-tab'), { deep: true })
      .find(b => text(b).includes('Loot'));   // v26.127: a monster's Inventory is Loot (11ns)
    H.act(() => { inventory.props.onClick(); });
    assert.equal(seen, 'inventory');
    tree.unmount();
  });

  test('the DM shell stores it', () => {
    assert.match(SRC, /const \[lastSheetTab, setLastSheetTab\] = useState\(null\);/);
    assert.match(SRC, /onTabChange=\{\(t\) => setLastSheetTab\(t\)\}/);
  });

  test('and opening with no explicit tab restores it', () => {
    // this is what makes the comment true
    assert.equal((SRC.match(/setSheetTab\(tab \|\| lastSheetTab\)/g) || []).length, 2,
      'a roster or context-menu route still ignores the remembered tab');
  });

  test('closing clears the one-shot tab but not the memory', () => {
    assert.match(SRC, /setSheetEntityId\(null\); setSheetTab\(null\);/);
    assert.equal(/setLastSheetTab\(null\)/.test(SRC), false,
      'the memory is wiped on close, so it can never be restored');
  });
});

