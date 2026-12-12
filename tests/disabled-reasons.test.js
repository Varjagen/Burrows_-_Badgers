'use strict';
// ============================================================================
// A DISABLED CONTROL SHOULD SAY WHY (v18.9)
// ----------------------------------------------------------------------------
// 137 disabled controls across 86 distinct gates; 17 carried a reason. The rest
// went grey and said nothing. The convention already existed twice in this
// codebase - `fieldIsEditable` mirrors `canPlayerWriteField`, and § 11fv
// unified `contestEligibility` with `prepareAction` for exactly this - so this
// applies a decision rather than inventing one.
//
// Only the controls whose reason lives OFF SCREEN were changed. A stepper at
// its bound, a button that relabels to "Rolling...", a wizard Next with the
// missing field in view: those explain themselves and adding tooltips would be
// noise.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const noop = () => {};

const html = (tree) => JSON.stringify(tree.toJSON() ?? '');
const PC = (over = {}) => ({ id: 'p', name: 'Wren', type: 'PC', conditions: [],
  hp: { current: 8, max: 12 }, stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  level: 3, items: [], weapons: [], spells: [], saveProfs: {}, ...over });

// ============================================================================
describe('1. The Environment panel names the rule that is off', () => {
  const RULES = [['falling', /Falling is disabled/],
    ['extremeWeather', /Extreme weather is disabled/],
    ['forcedMarch', /Forced march is disabled/]];

  // the notes sit on different tabs, so the panel is read the way a user reads
  // it: open each tab and collect what is reachable
  const panel = (rules, entities) => {
    const tokens = Object.fromEntries(Object.keys(entities)
      .map(id => [`t_${id}`, { id: `t_${id}`, entityId: id, mapId: 'm', x: 0, y: 0 }]));
    const state = { entities, tokens, maps: { m: { id: 'm' } }, currentMapId: 'm',
      chat: [], campaignRules: rules, initiative: { active: false } };
    const tree = H.renderTree(get('EnvironmentPanel'), { state, dispatch: noop,
      toast: noop, onClose: noop, selectedIds: [] });
    let seen = html(tree);
    const tabs = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('env-tab'), { deep: true });
    for (const tab of tabs) {
      H.act(() => { tab.props.onClick(); });
      seen += html(tree);
    }
    tree.unmount();
    return seen;
  };
  const withTargets = { p: PC() };
  const allOn = { falling: true, extremeWeather: true, forcedMarch: true, foodAndWater: true };

  for (const [rule, expected] of RULES) {
    test(`${rule} off shows its own note`, () => {
      const out = panel({ ...allOn, [rule]: false }, withTargets);
      assert.match(out, expected, `nothing explains why ${rule} is disabled`);
    });

    test(`${rule} on does not`, () => {
      assert.equal(expected.test(panel(allOn, withTargets)), false,
        `${rule} is enabled and still warns`);
    });
  }

  test('forced march used to be the silent one - a three-part gate', () => {
    // it could be off for no targets, the campaign rule, or hours <= 8, and
    // stated only the hours
    const out = panel({ ...allOn, forcedMarch: false }, withTargets);
    assert.match(out, /Forced march is disabled/);
  });
});

describe('1b. And names the gate common to every button', () => {
  const panel = (entities) => {
    const tokens = Object.fromEntries(Object.keys(entities)
      .map(id => [`t_${id}`, { id: `t_${id}`, entityId: id, mapId: 'm', x: 0, y: 0 }]));
    const state = { entities, tokens, maps: { m: { id: 'm' } }, currentMapId: 'm',
      chat: [], campaignRules: { falling: true, extremeWeather: true, forcedMarch: true },
      initiative: { active: false } };
    const tree = H.renderTree(get('EnvironmentPanel'), { state, dispatch: noop,
      toast: noop, onClose: noop, selectedIds: [] });
    const out = html(tree);
    tree.unmount();
    return out;
  };

  test('with nothing selected, the panel says so', () => {
    assert.match(panel({}), /Nothing to apply this to/,
      '`!targets.length` disables every button and explains itself nowhere');
  });

  test('with a target present it does not', () => {
    assert.equal(/Nothing to apply this to/.test(panel({ p: PC() })), false);
  });
});

describe('2. The build chips show the verdict VERBATIM', () => {
  const verdict = (mode) => get('canPlayerWriteField')('saveProfs',
    { sheetMode: mode, isDM: false, owns: true });

  const chips = (canEdit, v) => {
    const tree = H.renderTree(get('ProficiencyManager'), { entity: PC(),
      canEdit, onField: noop, writeVerdict: v });
    const out = html(tree);
    tree.unmount();
    return out;
  };

  test('the reason rendered is the string canPlayerWriteField returns', () => {
    // not a paraphrase - the equality IS the test
    const v = verdict('play');
    assert.equal(v.ok, false);
    assert.ok(chips(false, v).includes(v.reason),
      `the chips do not carry "${v.reason}"`);
  });

  test('and it is the edit-mode sentence, not a generic one', () => {
    assert.match(verdict('play').reason, /edit mode/);
  });

  test('an editable sheet shows no note', () => {
    assert.equal(/Read only/.test(chips(true, verdict('edit'))), false);
  });

  test('the statblock editor carries the same verdict', () => {
    const v = get('canPlayerWriteField')('ac', { sheetMode: 'play', isDM: false, owns: true });
    const tree = H.renderTree(get('StatblockEditor'), {
      entity: PC({ type: 'Monster' }), canEdit: false, onField: noop, writeVerdict: v });
    const out = html(tree);
    tree.unmount();
    assert.ok(out.includes(v.reason), `the statblock does not carry "${v.reason}"`);
  });
});

describe('3. The disabled state and the reason cannot drift', () => {
  test('both come from the same verdict object', () => {
    // if the verdict says ok, nothing is disabled and nothing is explained; if
    // it says no, both follow from the same `reason`
    const v = get('canPlayerWriteField')('saveProfs',
      { sheetMode: 'play', isDM: false, owns: true });
    const tree = H.renderTree(get('ProficiencyManager'),
      { entity: PC(), canEdit: v.ok, onField: noop, writeVerdict: v });
    const out = html(tree);
    const chipsDisabled = tree.root.findAll(n => n.type === 'button'
      && String(n.props?.className || '').includes('prof-chip'), { deep: true })
      .every(b => b.props.disabled);
    tree.unmount();
    assert.equal(chipsDisabled, !v.ok, 'the chips disagree with the verdict');
    assert.equal(out.includes(v.reason), !v.ok,
      'the note disagrees with the verdict');
  });

  test('a granting verdict disables nothing and says nothing', () => {
    // (v26.136: proficiencies are a locked group by default; this one is opened)
    const v = get('canPlayerWriteField')('saveProfs',
      { sheetMode: 'edit', isDM: false, owns: true, state: { playerPermissions: { proficiencies: 'allow' } } });
    assert.equal(v.ok, true);
    const tree = H.renderTree(get('ProficiencyManager'),
      { entity: PC(), canEdit: v.ok, onField: noop, writeVerdict: v });
    const out = html(tree);
    tree.unmount();
    assert.equal(/Read only/.test(out), false);
  });
});

// ============================================================================
// THE SAME NOTE EVERYWHERE (v19.0)
// ----------------------------------------------------------------------------
// v18.9 threaded the verdict into two components and wrote the note by hand in
// both. Three more needed it, so the note is one component - a copy per caller
// is how the wording drifts and how one of them ends up saying nothing.
//
// It also exposed a careless field choice: StatblockEditor cited `ac`, whose
// verdict reads "ac is calculated from your character sheet and cannot be set
// directly". True of AC, false of that panel. Its fields are GM-owned, and
// `size` returns the reason that applies.
// ============================================================================
describe('4. Every read-only note comes from one component', () => {
  const verdictFor = (field) => get('canPlayerWriteField')(field,
    { sheetMode: 'play', isDM: false, owns: true });
  const render = (name, props) => {
    const tree = H.renderTree(get(name), { entity: PC(), canEdit: false,
      onField: noop, ...props });
    const out = html(tree);
    tree.unmount();
    return out;
  };

  const CASES = [
    ['BackgroundSelector', 'background'],
    ['LevelUpPanel', 'level'],
    ['ArmorManager', 'armor'],
    ['ProficiencyManager', 'saveProfs'],
  ];

  for (const [component, field] of CASES) {
    test(`${component} shows the verdict for ${field}, verbatim`, () => {
      const v = verdictFor(field);
      assert.equal(v.ok, false, `${field} is writable in play mode`);
      assert.ok(render(component, { writeVerdict: v }).includes(v.reason),
        `${component} does not carry "${v.reason}"`);
    });

    test(`${component} shows the NEXT reason once the first is met`, () => {
      // not every field becomes writable in edit mode: `level` then answers
      // "levelling up needs GM approval" with action submit_request. The note
      // must track the verdict, not assume edit mode grants everything.
      const v = get('canPlayerWriteField')(field,
        { sheetMode: 'edit', isDM: false, owns: true });
      const out = render(component, { canEdit: v.ok, writeVerdict: v });
      if (v.ok) {
        assert.equal(/Read only/.test(out), false, 'a granted field still warns');
      } else {
        assert.ok(out.includes(v.reason), `does not carry "${v.reason}"`);
        assert.notEqual(v.reason,
          get('canPlayerWriteField')(field, { sheetMode: 'play', isDM: false, owns: true }).reason,
          'edit mode repeats the play-mode reason, which would be a dead end');
      }
    });
  }

  test('the statblock cites a field it actually owns', () => {
    // `ac` would explain something else entirely
    const size = verdictFor('size');
    const ac = verdictFor('ac');
    assert.match(size.reason, /ask the GM to change size/);  // v26.136: size is a lock group (11ob)
    assert.match(ac.reason, /calculated/);
    const out = render('StatblockEditor', { entity: PC({ type: 'Monster' }),
      writeVerdict: size });
    assert.ok(out.includes(size.reason));
    assert.equal(out.includes(ac.reason), false,
      'the statblock still explains itself with the AC rule');
  });

  test('a missing verdict renders no note rather than an empty one', () => {
    // every caller must pass one; the component must not invent wording
    assert.equal(/Read only/.test(render('ArmorManager', {})), false);
  });

  test('and an allowing verdict renders nothing even when disabled', () => {
    const ok = get('canPlayerWriteField')('armor',
      { sheetMode: 'edit', isDM: false, owns: true });
    assert.equal(/Read only/.test(render('ArmorManager', { writeVerdict: ok })), false);
  });
});
