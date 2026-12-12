'use strict';
// ============================================================================
// SHEET LOCKS (v26.136, CONTRACT 11ob)
// ----------------------------------------------------------------------------
// Sheet step 9. Each group of sheet fields is Locked (only the GM changes it;
// a player may ask) or Unlocked (the owning player changes it). The five old
// areas and their three modes are five of the groups; "Ask" and "Locked" are
// both Locked now. An old save gets the defaults (XP unlocked), the groups
// split from an old area follow it, and the GM a one-time notice of what a
// player could change before and cannot now. No stored value on any
// character changes.
//
// The host's `field_set` runs `filterPlayerPatch` with its own context
// ({ isDM: false, owns, sheetMode, state: curr, entity }); these tests call it
// with that context, and pin the handler to it.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));

const pc = (id, name, o = {}) => ({ ...A.makeEntity({ type: 'PC', name, class: 'Wizard', level: 3, race: 'Human' }), id, ...o });
const world = (perms = {}) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: pc('p', 'Pell'), q: pc('q', 'Quill'),
    g: { id: 'g', name: 'Goblin', type: 'Monster', conditions: [], hp: { current: 7, max: 7 }, stats: {} } };
  st.entityOrder = ['p', 'q', 'g'];
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.playerPermissions = { ...st.playerPermissions, ...perms };
  return st;
};
// the host's own context for a player's field_set
const hostCtx = (st, id = 'p', o = {}) => ({ isDM: false, owns: id === 'p', sheetMode: 'edit', state: st, entity: st.entities[id], ...o });
const send = (patch, st, id, o) => A.filterPlayerPatch(patch, hostCtx(st, id, o));

// one value per group the host would take
const SAMPLE = {
  size: { sizeCategory: 'Small' },
  creatureType: { creatureType: 'fey' },
  senses: { darkvision: 60 },
  speeds: { speeds: { walk: 35 } },
  abilityScores: { stats: { str: 18, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } },
  overrides: { acOverride: 19 },
  maxHp: { hpMax: 40 },
  levelUp: { level: 4 },
  multiclass: { subclass: 'School of Evocation' },
  species: { languages: 'Common, Elvish' },
  proficiencies: { skillProfs: { Arcana: true } },
  defences: { resist: 'fire' },
  xp: { xp: 900 },
  appearance: { color: '#336699' },
  currency: { money: { gp: 12 } },
  inventory: { items: [{ id: 'rope', name: 'Rope' }] },
  spellsKnown: { spellbook: [] },
  spellPreparation: { preparedSpells: ['Shield'] },
  identity: { alignment: 'Neutral' },
};

describe('the groups', () => {
  test('every group has a sample, and every field is in at most one group', () => {
    assert.deepEqual(plain(A.SHEET_LOCK_GROUPS.map(g => g.id).sort()), Object.keys(SAMPLE).sort());
    const seen = new Map();
    for (const g of A.SHEET_LOCK_GROUPS) for (const f of g.fields) {
      assert.equal(seen.has(f), false, `${f} is in ${seen.get(f)} and ${g.id}`);
      seen.set(f, g.id);
    }
  });
  test('every field in a group is one the gate knows', () => {
    for (const g of A.SHEET_LOCK_GROUPS) for (const f of g.fields) assert.notEqual(A.fieldCategory(f), null, f);
  });
  test('the defaults: XP, appearance, currency, inventory, spells and identity unlocked; the rest locked', () => {
    const open = A.SHEET_LOCK_GROUPS.filter(g => !g.locked).map(g => g.id).sort();
    assert.deepEqual(plain(open), ['appearance', 'currency', 'identity', 'inventory', 'spellPreparation', 'spellsKnown', 'xp']);
    for (const g of A.SHEET_LOCK_GROUPS) assert.equal(A.PLAYER_PERMISSIONS_DEFAULT[g.id], g.locked ? 'deny' : 'allow', g.id);
  });
  test('GM-only fields are in no group, so no lock opens them', () => {
    for (const f of ['dmNotes', 'faction', 'hidden', 'legendaryActions', 'magicResistance', 'saveBonuses']) {
      assert.equal(A.sheetLockGroupOf(f), null, f);
    }
  });
});

describe('the host, group by group', () => {
  for (const g of A.SHEET_LOCK_GROUPS) {
    const field = Object.keys(SAMPLE[g.id])[0];
    test(`${g.id}: refused while locked, taken once unlocked`, () => {
      const locked = send(SAMPLE[g.id], world({ [g.id]: 'deny', ...(g.id === 'spellsKnown' ? { spellPreparation: 'deny' } : {}) }), 'p');
      assert.equal(field in locked.allowed, false, 'a locked group was written');
      const r = locked.refused.find(x => x.field === field);
      assert.match(r.reason, new RegExp(`the GM has locked ${g.label.toLowerCase()}`));
      assert.equal(r.action, 'submit_request', 'a locked change is still the player’s to ask for');
      const open = send(SAMPLE[g.id], world({ [g.id]: 'allow' }), 'p');
      assert.ok(field in open.allowed, `${field} refused when unlocked: ${plain(open.refused).map(x => x.reason).join('; ')}`);
    });
  }
  test('an old "request" value is locked, the same as "deny"', () => {
    const r = send({ stats: SAMPLE.abilityScores.stats }, world({ abilityScores: 'request' }), 'p');
    assert.equal('stats' in r.allowed, false);
    assert.equal(r.refused[0].action, 'submit_request');
  });
  test('another player’s character is refused, every group unlocked', () => {
    const all = Object.fromEntries(A.SHEET_LOCK_GROUPS.map(g => [g.id, 'allow']));
    const st = world(all);
    for (const g of A.SHEET_LOCK_GROUPS) {
      const r = send(SAMPLE[g.id], st, 'q');
      assert.deepEqual(Object.keys(r.allowed), [], g.id);
      assert.match(r.refused[0].reason, /you do not control this creature/);
    }
  });
  test('and so is a GM creature', () => {
    const all = Object.fromEntries(A.SHEET_LOCK_GROUPS.map(g => [g.id, 'allow']));
    const r = send({ darkvision: 120, resist: 'all' }, world(all), 'g');
    assert.deepEqual(Object.keys(r.allowed), []);
  });
  test('with player sheet edits off, a locked group is not even a request', () => {
    const r = send({ darkvision: 60 }, world({ buildEditing: false }), 'p');
    assert.equal(r.refused[0].action, null);
  });
  test('in play mode the reason names the next step', () => {
    const r = send({ darkvision: 60 }, world(), 'p', { sheetMode: 'play' });
    assert.match(r.refused[0].reason, /edit mode to ask the GM/);
  });
  test('a DM field the GM delegated stays the player’s, whatever its group', () => {
    const r = send({ resist: 'fire' }, world({ dmDelegated: ['resist'] }), 'p');
    assert.ok('resist' in r.allowed);
  });
  test('the host’s field_set runs the filter with its own context', () => {
    const i = SRC.indexOf("} else if (op === 'field_set') {");
    assert.ok(i > 0);
    assert.match(SRC.slice(i, i + 900), /filterPlayerPatch\(raw, \{ isDM: false, owns, sheetMode, state: curr, entity \}\)/);
  });
});

describe('maximum hit points go through the HP pipeline', () => {
  test('the host turns an unlocked hpMax into ENTITY_HP_SET, not a field on the record', () => {
    const i = SRC.indexOf("} else if (op === 'field_set') {");
    const body = SRC.slice(i, SRC.indexOf("case 'reminder_upsert'", i));
    assert.match(body, /if \('hpMax' in patch\) \{[\s\S]*?delete patch\.hpMax;[\s\S]*?type: 'ENTITY_HP_SET', id: targetId, max, source: 'player edit'/);
  });
  test('and the GM’s accept of a requested one does too', () => {
    const i = SRC.indexOf("if (ent && r.kind === 'build_change') {");
    assert.ok(i > 0);
    assert.match(SRC.slice(i, i + 4000), /field === 'hpMax'\) \{\s*dispatch\(\{ type: 'ENTITY_HP_SET', id: ent\.id, max:/);
  });
  test('ENTITY_HP_SET with a max sets the maximum and keeps current within it', () => {
    const st = world();
    st.entities.p.hp = { current: 20, max: 20 };
    const s1 = A.reducer(st, { type: 'ENTITY_HP_SET', id: 'p', max: 12, source: 'player edit' });
    assert.equal(s1.entities.p.hp.max, 12);
    assert.ok(s1.entities.p.hp.current <= 12);
  });
});

describe('spells known and prepared spells are two groups', () => {
  const book = [{ id: 's1', name: 'Shield', level: 1, prepared: false }];
  const withBook = (perms) => { const st = world(perms); st.entities.p = { ...st.entities.p, spellbook: book }; return st; };
  test('what a spellbook change changes', () => {
    assert.deepEqual(plain(A.spellbookChangeKinds(book, [{ ...book[0], prepared: true }])), { known: false, prepared: true });
    assert.deepEqual(plain(A.spellbookChangeKinds(book, [])), { known: true, prepared: false });
    assert.deepEqual(plain(A.spellbookChangeKinds(book, book)), { known: false, prepared: false });
  });
  test('known locked, preparation open: preparing is taken, removing a spell is not', () => {
    const st = withBook({ spellsKnown: 'deny', spellPreparation: 'allow' });
    const prep = send({ spellbook: [{ ...book[0], prepared: true }] }, st, 'p');
    assert.ok('spellbook' in prep.allowed, plain(prep.refused).map(x => x.reason).join('; '));
    const drop = send({ spellbook: [] }, st, 'p');
    assert.equal('spellbook' in drop.allowed, false);
    assert.match(drop.refused.find(r => r.field === 'spellbook').reason, /the GM has locked spells known/);
  });
  test('preparation locked, known open: removing is taken, preparing is not', () => {
    const st = withBook({ spellsKnown: 'allow', spellPreparation: 'deny' });
    assert.ok('spellbook' in send({ spellbook: [] }, st, 'p').allowed);
    const prep = send({ spellbook: [{ ...book[0], prepared: true }] }, st, 'p');
    assert.equal('spellbook' in prep.allowed, false);
    assert.match(prep.refused.find(r => r.field === 'spellbook').reason, /the GM has locked prepared spells/);
  });
});

describe('an old save', () => {
  const OLD = (perms, entities) => {
    const raw = plain(A.makeDefaultState());
    if (perms === undefined) delete raw.playerPermissions; else raw.playerPermissions = perms;
    raw.entities = entities || { p: plain(pc('p', 'Pell', { darkvision: 60, resist: 'fire', xp: 300, stats: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 13 } })) };
    raw.entityOrder = Object.keys(raw.entities);
    return raw;
  };
  test('gets every group’s default; XP stays unlocked', () => {
    const s = A.migrateState(OLD(undefined));
    for (const g of A.SHEET_LOCK_GROUPS) assert.equal(s.playerPermissions[g.id], g.locked ? 'deny' : 'allow', g.id);
    assert.equal(s.playerPermissions.xp, 'allow');
    assert.equal(s.playerPermissions.locksVersion, A.SHEET_LOCKS_VERSION);
  });
  test('keeps the choice it made for an old area', () => {
    const s = A.migrateState(OLD({ abilityScores: 'allow', levelUp: 'request', inventory: 'deny', spellPreparation: 'request' }));
    assert.equal(s.playerPermissions.abilityScores, 'allow');
    assert.equal(A.sheetLockLocked(s, 'levelUp'), true);
    assert.equal(A.sheetLockLocked(s, 'inventory'), true);
  });
  test('a group split from an old area follows it', () => {
    const s = A.migrateState(OLD({ inventory: 'request', spellPreparation: 'deny' }));
    assert.equal(A.sheetLockLocked(s, 'currency'), true, 'currency follows inventory');
    assert.equal(A.sheetLockLocked(s, 'spellsKnown'), true, 'spells known follow spell preparation');
    const t = A.migrateState(OLD({ inventory: 'allow', spellPreparation: 'allow' }));
    assert.equal(A.sheetLockLocked(t, 'currency'), false);
    assert.equal(A.sheetLockLocked(t, 'spellsKnown'), false);
  });
  test('a DM field the GM delegated unlocks its group', () => {
    const s = A.migrateState(OLD({ dmDelegated: ['resist'] }));
    assert.equal(s.playerPermissions.defences, 'allow');
  });
  test('the GM gets a notice of what a player could change before and cannot now', () => {
    const s = A.migrateState(OLD(undefined));
    const groups = s.sheetLockNotice.groups;
    for (const id of ['senses', 'proficiencies', 'species', 'levelUp']) assert.ok(groups.includes(id), id);
    // ability scores already needed approval by default; damage defences and
    // creature type were always the GM's; XP and inventory stay unlocked
    for (const id of ['abilityScores', 'xp', 'inventory', 'identity', 'defences', 'creatureType']) assert.equal(groups.includes(id), false, id);
  });
  test('a save that already asked for approval is not told about that area again', () => {
    // (levelling's group also holds hit dice and feats, and the class group
    // `class`, which the old gate let a player write freely, so those are
    // still named)
    const s = A.migrateState(OLD({ abilityScores: 'deny' }));
    for (const id of ['abilityScores']) assert.equal(s.sheetLockNotice.groups.includes(id), false, id);
  });
  test('a save with no player characters gets no notice', () => {
    const s = A.migrateState(OLD(undefined, { g: { id: 'g', name: 'Goblin', type: 'Monster', conditions: [], hp: { current: 7, max: 7 }, stats: {} } }));
    assert.equal('sheetLockNotice' in s, false);
  });
  test('a new campaign gets no notice', () => {
    assert.equal('sheetLockNotice' in A.migrateState(A.makeDefaultState()), false);
  });
  test('migrating twice changes nothing, and gives no second notice', () => {
    const once = A.migrateState(OLD(undefined));
    const dismissed = A.reducer(once, { type: 'SHEET_LOCK_NOTICE_DISMISS' });
    const twice = A.migrateState(plain(dismissed));
    assert.deepEqual(plain(twice.playerPermissions), plain(once.playerPermissions));
    assert.equal('sheetLockNotice' in twice, false);
  });
  test('an undismissed notice survives a reload', () => {
    const once = A.migrateState(OLD(undefined));
    const again = A.migrateState(plain(once));
    assert.deepEqual(plain(again.sheetLockNotice), plain(once.sheetLockNotice));
  });
  test('no value on any character changes', () => {
    const raw = OLD(undefined);
    const before = plain(raw.entities.p);
    const s = A.migrateState(raw);
    for (const k of ['darkvision', 'resist', 'xp', 'stats', 'name', 'level']) assert.deepEqual(plain(s.entities.p[k]), before[k], k);
  });
});

describe('the notice', () => {
  test('dismissing removes it', () => {
    const st = { ...world(), sheetLockNotice: { groups: ['senses'] } };
    assert.equal('sheetLockNotice' in A.reducer(st, { type: 'SHEET_LOCK_NOTICE_DISMISS' }), false);
  });
  test('it is never sent to a player', () => {
    assert.equal(typeof A.PLAYER_SNAPSHOT_RULES.sheetLockNotice, 'function');
    const st = { ...world(), sheetLockNotice: { groups: ['senses'] } };
    assert.equal(A.filterStateForPlayer(st, 'pp').sheetLockNotice ?? null, null);
  });
  test('it names the groups and offers the settings and a dismiss', () => {
    let opened = 0, dismissed = 0;
    const tree = H.renderTree(A.SheetLockNotice, { notice: { groups: ['senses', 'abilityScores'] },
      onOpen: () => { opened += 1; }, onDismiss: () => { dismissed += 1; } });
    const t = textOf(tree.toJSON());
    assert.match(t, /Senses and light, Ability scores/);
    assert.match(t, /Nothing on any character has changed/);
    const btn = (re) => tree.root.findAll(n => n.type === 'button' && re.test(textOf(n)))[0];
    H.act(() => btn(/Open sheet locks/).props.onClick());
    H.act(() => btn(/Dismiss/).props.onClick());
    assert.equal(opened, 1); assert.equal(dismissed, 1);
    tree.unmount();
  });
  test('the GM screen shows it only while settings are closed', () => {
    const i = SRC.indexOf('{state.sheetLockNotice && !showSettings && (');
    assert.ok(i > 0);
    assert.match(SRC.slice(i, i + 400), /SHEET_LOCK_NOTICE_DISMISS/);
  });
});

describe('the settings', () => {
  const render = (perms) => {
    const changes = [];
    const tree = H.renderTree(A.SettingsModal, { settings: A.DEFAULT_SETTINGS, onChange: () => {}, onClose: () => {},
      mode: 'dm', perms: { ...A.PLAYER_PERMISSIONS_DEFAULT, ...perms }, onPermsChange: (p) => changes.push(p), initialTab: 'gameplay' });
    return { tree, changes };
  };
  test('one toggle per group, each named by its group and showing its state', () => {
    const { tree } = render({ senses: 'allow' });
    const rows = tree.root.findAll(n => n.type === 'button' && String(n.props.className || '').includes('lock-toggle'));
    assert.equal(rows.length, A.SHEET_LOCK_GROUPS.length);
    const senses = rows.find(b => b.props['aria-labelledby'] === 'lock-senses');
    assert.equal(senses.props['aria-pressed'], false);
    assert.match(textOf(senses), /Unlocked/);
    const stats = rows.find(b => b.props['aria-labelledby'] === 'lock-abilityScores');
    assert.equal(stats.props['aria-pressed'], true);
    tree.unmount();
  });
  test('a click flips the group, and nothing else', () => {
    const { tree, changes } = render({});
    const btn = (id) => tree.root.findAll(n => n.type === 'button' && n.props['aria-labelledby'] === `lock-${id}`)[0];
    H.act(() => btn('senses').props.onClick());
    H.act(() => btn('xp').props.onClick());
    assert.deepEqual(plain(changes), [{ senses: 'allow' }, { xp: 'deny' }]);
    tree.unmount();
  });
  test('the log names the group', () => {
    const s1 = A.reducer(world(), { type: 'PLAYER_PERMS_SET', patch: { senses: 'allow' } });
    assert.equal(s1.playerPermissions.senses, 'allow');
    assert.match(s1.chat[s1.chat.length - 1].text, /Senses and light: unlocked/);
  });
});
