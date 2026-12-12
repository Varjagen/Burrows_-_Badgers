'use strict';
// ============================================================================
// THE SHEET OFFERS A CLASS'S OR SPECIES' DEFAULTS (v26.132, CONTRACT 11nx)
// ----------------------------------------------------------------------------
// Sheet step 5b, finding 8 of the sheet review. Choosing a class or species on
// the sheet (the GM's "+ New" route) wrote only the name. Now the name is
// written and the sheet lists what the choice sets, from and to, ticked unless
// typed by hand or not the viewer's to write. Nothing else changes until
// "Apply N changes"; "Not now" leaves the sheet as it is.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));

const blank = (o = {}) => ({ ...get('makeEntity')({ type: 'PC', name: 'New' }), id: 'pc', ...o });

function sheet(entity, { isDM = true, sheetMode = isDM ? 'edit' : 'play' } = {}) {
  const calls = [];
  const state = { ...A.migrateState(A.makeDefaultState()), entities: { [entity.id]: entity } };
  if (!isDM) state.claims = { p1: { pc: entity.id, familiars: [], playerName: 'Ann' } };
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode,
    campaignState: state, initialTab: 'identity', onField: (p) => calls.push(plain(p)) });
  const all = (p) => t.root.findAll(p, { deep: true });
  const select = (label) => all(n => n.type === 'select' && n.props['aria-label'] === label)[0];
  const pick = (label, v) => H.act(() => select(label).props.onChange({ target: { value: v } }));
  const offer = () => all(n => n.props && n.props['data-defaults-offer'])[0] || null;
  const row = (id) => all(n => n.type === 'li' && n.props['data-default-row'] === id)[0];
  const box = (id) => row(id)?.findAll(n => n.type === 'input', { deep: true })[0];
  const button = (re) => all(n => n.type === 'button' && re.test(textOf(n)))[0];
  return { t, calls, all, pick, offer, row, box, button };
}

describe('Picking a species on the sheet', () => {
  test('writes only the name, then lists what the species sets', () => {
    const s = sheet(blank());
    s.pick('Race or kin', 'Elf');
    assert.deepEqual(s.calls, [{ race: 'Elf' }], 'nothing but the name is written');
    assert.equal(s.offer().props['data-defaults-offer'], 'species');
    assert.ok(s.row('darkvision') && s.row('languages') && s.row('raceSkills') && s.row('creatureType'));
    assert.match(s.box('darkvision').props['aria-label'], /^Darkvision: none to 60 ft$/);
    assert.equal(s.box('darkvision').props.checked, true);
  });
  test('Apply writes the ticked rows in one patch and closes the list', () => {
    const s = sheet(blank());
    s.pick('Race or kin', 'Elf');
    H.act(() => s.box('languages').props.onChange());
    H.act(() => s.button(/^Apply \d+ changes?$/).props.onClick());
    const patch = s.calls[1];
    assert.equal(patch.darkvision, 60);
    assert.equal(patch.creatureType, 'humanoid');
    assert.deepEqual(patch.raceProfs, { skills: ['Perception'] });
    assert.equal('languages' in patch, false, 'the unticked row is not written');
    assert.equal(patch.speciesEdition, '2014');
    assert.equal(s.offer(), null);
  });
  test('Not now writes nothing more', () => {
    const s = sheet(blank());
    s.pick('Race or kin', 'Dwarf');
    H.act(() => s.button(/^Not now$/).props.onClick());
    assert.deepEqual(s.calls, [{ race: 'Dwarf' }]);
    assert.equal(s.offer(), null);
  });
  test('a darkvision typed by hand is offered unticked, and says so', () => {
    const s = sheet(blank({ race: 'Human', darkvision: 90 }));
    s.pick('Race or kin', 'Elf');
    assert.equal(s.box('darkvision').props.checked, false);
    assert.match(textOf(s.row('darkvision')), /You typed 90 ft; left as is/);
    assert.match(textOf(s.button(/^Apply/)), /^Apply \d+ changes?$/);
  });
  test('a species with nothing to change offers nothing', () => {
    const e = get('newCharacterEntityFrom')({ name: 'Ivy', class: 'Druid', race: 'Elf', level: 1, stats: {}, hp: 9 }, {}, { manual: true });
    const s = sheet({ ...e, id: 'pc' });
    s.pick('Race or kin', 'Elf');
    assert.equal(s.offer(), null);
  });
});

describe('Picking a class on the sheet', () => {
  test('lists hit dice and saving throws; Apply writes them', () => {
    const s = sheet(blank());
    s.pick('Class', 'Druid');
    assert.deepEqual(s.calls, [{ class: 'Druid' }]);
    assert.match(s.box('saveProfs').props['aria-label'], /^Saving throws: none to INT, WIS$/);
    assert.match(s.box('hitDice').props['aria-label'], /^Hit dice: none to 1d8$/);
    H.act(() => s.button(/^Apply/).props.onClick());
    assert.deepEqual(s.calls[1].saveProfs, { int: true, wis: true });
    assert.equal(s.calls[1].hitDice, '1d8');
  });
});

describe('A player sees only what they may write as tickable', () => {
  test('rows the host would refuse are shown but cannot be ticked', () => {
    const e = blank({ race: '' });
    const ctx = { isDM: false, owns: true, sheetMode: 'edit', state: A.migrateState(A.makeDefaultState()) };
    const s = sheet(e, { isDM: false, sheetMode: 'edit' });
    // v26.138: species is locked at a default table; the player asks first (11od)
    H.act(() => s.button(/^Request change$/).props.onClick());
    const raceSelect = s.all(n => n.type === 'select' && n.props['aria-label'] === 'Race or kin')[0];
    assert.ok(!raceSelect.props.disabled, 'a player in edit mode may pick a species at a default table');
    s.pick('Race or kin', 'Elf');
    assert.ok(s.offer(), 'the list appears for the player too');
    let refused = 0;
    for (const li of s.all(n => n.type === 'li' && n.props['data-default-row'])) {
      const id = li.props['data-default-row'];
      const cb = li.findAll(n => n.type === 'input', { deep: true })[0];
      const fields = { darkvision: ['darkvision'], creatureType: ['creatureType'], languages: ['languages'], raceSkills: ['raceProfs'], speed: ['speed', 'speeds'], size: ['size', 'sizeCategory'], resist: ['resist'] }[id];
      const ok = fields.every(f => { const v = get('canPlayerWriteField')(f, ctx); return v.ok || v.action === 'submit_request'; });
      assert.equal(!cb.props.disabled, ok, `${id}: tickable exactly when the host would take it`);
      if (!ok) { refused += 1; assert.match(textOf(li), /The GM sets this/); }
    }
    // v26.136 (11ob): a locked group is still the player's to ask for, so at a
    // default table every row is tickable and travels as a request
    assert.equal(refused, 0, 'a locked row is a request, not a refusal');
  });
});
