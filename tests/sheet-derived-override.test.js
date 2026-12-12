'use strict';
// ============================================================================
// WORKED-OUT VALUES WITH A MARKED GM OVERRIDE (v26.128, CONTRACT 11nt)
// ----------------------------------------------------------------------------
// Sheet step 4a and REMAINING-ISSUES 6c. A character's AC, initiative,
// passive Perception and proficiency bonus are worked out by the rules. The
// sheet shows each with where it comes from; the GM may override it, the
// override is marked, and "Use N" clears it. Found while building it:
//   - a cleared AC override (`null`) made AC 0, because Number(null) is 0;
//   - the Passive box edited the stored number, so a Poisoned character's
//     box said 10 while the summary said 5;
//   - the proficiency bonus had two controls (Combat and Abilities).
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
const plain = (x) => JSON.parse(JSON.stringify(x));

const PC = (o = {}) => ({ ...A.applyLevelUp({ id: 'pc', name: 'Wren', type: 'PC', conditions: [], level: 5, class: 'Fighter',
  classes: [{ class: 'Fighter', level: 5 }], race: 'Human', stats: { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 },
  hp: { current: 40, max: 40 }, items: [], weapons: [], spellbook: [], money: {} }, { level: 5 }), ...o });

function sheet(entity, { isDM = true, ...over } = {}) {
  const calls = [];
  const t = H.renderTree(get('CharacterSheet'), { entity, canEdit: true, isDM, sheetMode: isDM ? 'edit' : 'play',
    campaignState: { ...A.migrateState(A.makeDefaultState()), entities: { [entity.id]: entity } },
    initialTab: 'combat', onField: (p) => calls.push(plain(p)), ...over });
  const all = (p) => t.root.findAll(p, { deep: true });
  const box = (f) => all(n => n.type === 'div' && n.props['data-derived'] === f)[0];
  const input = (f) => box(f)?.findAll(n => n.type === 'input', { deep: true })[0];
  const commit = (f, v) => {
    H.act(() => input(f).props.onChange?.({ target: { value: v } }));
    H.act(() => input(f).props.onBlur?.({ target: { value: v } }));
  };
  const summaryText = () => textOf(all(n => n.type === 'aside' && String(n.props.className).includes('csheet-summary'))[0]).replace(/\s+/g, ' ');
  return { t, calls, all, box, input, commit, summaryText, done: () => t.unmount() };
}

describe('a cleared AC override is no override', () => {
  const has = get('hasAcOverride');
  test('null, empty and missing are not set; a number is', () => {
    assert.equal(has({ acOverride: null }), false);
    assert.equal(has({ acOverride: '' }), false);
    assert.equal(has({}), false);
    assert.equal(has({ acOverride: 15 }), true);
    assert.equal(has({ acOverride: '15' }), true);
  });
  test('the AC with a cleared override is the worked-out AC, not 0', () => {
    const e = PC();
    assert.equal(A.resolveArmorClass({ ...e, acOverride: null }).ac, A.resolveArmorClass(e).ac);
    assert.ok(A.resolveArmorClass({ ...e, acOverride: null }).ac > 0);
  });
});

describe('the GM sees each value, its sources, and an override box', () => {
  for (const f of ['ac', 'initiative', 'passivePerception', 'proficiencyBonus']) {
    test(`${f}: a box, empty until overridden, with the worked-out value as its hint`, () => {
      // v26.134: passive Perception is on Abilities with the other passives (11nz)
      const m = sheet(PC(), f === 'passivePerception' ? { initialTab: 'abilities' } : {});
      const i = m.input(f);
      assert.ok(i, `no override box for ${f}`);
      assert.equal(i.props.value, '');
      assert.match(i.props['aria-label'], /override, worked out/);
      assert.equal(m.box(f).props['data-overridden'], 'false');
      m.done();
    });
  }
  test('typing an AC writes acOverride, and the summary shows it', () => {
    const m = sheet(PC());
    m.commit('ac', '19');
    assert.deepEqual(m.calls.at(-1), { acOverride: 19 });
    m.done();
    const o = sheet(PC({ acOverride: 19 }));
    assert.match(o.summaryText(), /19 AC/);
    assert.equal(o.box('ac').props['data-overridden'], 'true');
    assert.match(textOf(o.box('ac')), /GM override/);
    o.done();
  });
  test('"Use N" clears the override back to the worked-out value', () => {
    const base = A.resolveArmorClass(PC()).ac;
    const m = sheet(PC({ acOverride: 19 }));
    const clear = m.all(n => n.type === 'button' && String(n.props['aria-label'] || '').startsWith('Clear the Armour class override'))[0];
    assert.ok(clear);
    assert.match(textOf(clear), new RegExp(`Use\\s+${base}`));
    H.act(() => clear.props.onClick());
    assert.deepEqual(m.calls.at(-1), { acOverride: null });
    m.done();
  });
  test('an empty box clears too', () => {
    const m = sheet(PC({ initiativeOverride: 5 }));
    m.commit('initiative', '');
    assert.deepEqual(m.calls.at(-1), { initiativeOverride: null });
    m.done();
  });
  test('the proficiency bonus override is written as proficiencyBonus', () => {
    const m = sheet(PC());
    m.commit('proficiencyBonus', '4');
    assert.deepEqual(m.calls.at(-1), { proficiencyBonus: 4 });
    m.done();
  });
});

describe('passive Perception is one number', () => {
  test('a Poisoned character: the box shows the summary\'s number, with disadvantage', () => {
    const e = PC({ conditions: ['Poisoned'] });
    const want = A.passivePerceptionOf(e, { state: { entities: { pc: e } } }).score;
    const m = sheet(e, { isDM: false, initialTab: 'abilities' });
    const shown = textOf(m.box('passivePerception').findAll(n => n.type === 'span' && String(n.props.className).includes('csheet-combatval'), { deep: true })[0]).trim();
    assert.equal(shown, String(want));
    assert.match(m.summaryText(), new RegExp(`Passive Perception ${want}`));
    assert.match(textOf(m.box('passivePerception')), /disadvantage/);
    m.done();
  });
  test('a GM override typed while Poisoned is the number shown', () => {
    const e = PC({ conditions: ['Poisoned'] });
    const m = sheet(e, { initialTab: 'abilities' });
    m.commit('passivePerception', '14');
    const written = m.calls.at(-1).passivePerception;
    m.done();
    const after = { ...e, passivePerception: written };
    assert.equal(A.passivePerceptionOf(after, { state: { entities: { pc: after } } }).score, 14);
  });
});

describe('a player sees the value and the mark, and cannot change it', () => {
  test('no override boxes and no clear buttons', () => {
    const m = sheet(PC({ acOverride: 19 }), { isDM: false });
    for (const f of ['ac', 'initiative', 'passivePerception', 'proficiencyBonus']) assert.equal(m.input(f), undefined, f);
    assert.equal(m.all(n => n.type === 'button' && /^Clear the/.test(String(n.props['aria-label'] || ''))).length, 0);
    assert.match(textOf(m.box('ac')), /GM override/);
    m.done();
    const a = sheet(PC({ passivePerception: 16 }), { isDM: false, initialTab: 'abilities' });
    assert.ok(a.box('passivePerception'), 'the passive is shown on Abilities');
    assert.equal(a.input('passivePerception'), undefined);
    assert.match(textOf(a.box('passivePerception')), /GM override/);
    a.done();
  });
  test('the host refuses a player\'s write to any of the four', () => {
    const ctx = { isDM: false, owns: true, sheetMode: 'edit' };
    for (const f of ['acOverride', 'initiativeOverride', 'proficiencyBonus']) {
      assert.equal(A.canPlayerWriteField(f, ctx).ok, false, f);
    }
    assert.equal(A.canPlayerWriteField('passivePerception', ctx).ok, false);
  });
});

describe('the proficiency bonus has one control', () => {
  test('Abilities shows a character\'s bonus without a second box', () => {
    const m = sheet(PC(), { initialTab: 'abilities' });
    assert.equal(m.all(n => n.type === 'input' && n.props['aria-label'] === 'Proficiency bonus').length, 0);
    m.done();
  });
});

describe('a character\'s default passive of 10 was never an override', () => {
  // found in the browser check: makeEntity stored 10 on every character, and
  // a stored value wins, so passive Perception ignored Wisdom and training
  test('a new character has no printed passive', () => {
    assert.equal('passivePerception' in A.makeEntity({ type: 'PC', name: 'New' }), false);
    assert.equal(A.makeEntity({ type: 'Monster', name: 'Orc' }).passivePerception, 10);
  });
  test('an old save\'s 10 is dropped for a character, and kept for a monster', () => {
    const st = A.migrateState({ ...A.makeDefaultState(), entities: {
      pc: { ...PC(), passivePerception: 10 }, pc2: { ...PC({ id: 'pc2' }), passivePerception: 17 },
      orc: { id: 'orc', name: 'Orc', type: 'Monster', passivePerception: 10, conditions: [], stats: {} } } });
    assert.equal(st.entities.pc.passivePerception, undefined);
    assert.equal(st.entities.pc2.passivePerception, 17, 'a GM\'s own number stays');
    assert.equal(st.entities.orc.passivePerception, 10);
  });
  test('so the character\'s passive follows their Wisdom', () => {
    const e = PC({ stats: { str: 10, dex: 10, con: 10, int: 10, wis: 18, cha: 10 } });
    assert.ok(A.passivePerceptionOf(e).score >= 14);
  });
});

describe('the stored proficiency bonus is a cache as well as an override', () => {
  test('a stored bonus equal to the level\'s is not marked as an override', () => {
    const m = sheet(PC({ proficiencyBonus: 3 }));
    assert.equal(m.box('proficiencyBonus').props['data-overridden'], 'false');
    m.done();
  });
  test('one that differs is, and "Use" writes the level\'s bonus back', () => {
    const m = sheet(PC({ proficiencyBonus: 5 }));
    assert.equal(m.box('proficiencyBonus').props['data-overridden'], 'true');
    const clear = m.all(n => n.type === 'button' && String(n.props['aria-label'] || '').startsWith('Clear the Proficiency bonus'))[0];
    H.act(() => clear.props.onClick());
    assert.deepEqual(m.calls.at(-1), { proficiencyBonus: 3 });
    m.done();
  });
});
