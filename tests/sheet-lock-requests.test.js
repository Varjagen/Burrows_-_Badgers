'use strict';
// ============================================================================
// LOCKS ON THE SHEET, REQUEST CHANGE AND PER-CHARACTER LOCKS (v26.138, 11od)
// ----------------------------------------------------------------------------
// Sheet step 10. A locked field is read only on the player's sheet, with a
// lock tag; Request change opens it, and what is staged then goes to the GM
// on submit. The GM can lock or unlock a group for one character
// (`lockOverrides`), which wins over the table. A spellbook change is split
// between Spells known and Prepared spells on the client too.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = new Proxy({}, { get: (_, n) => H.get(n) });
const plain = (x) => JSON.parse(JSON.stringify(x));
const textOf0 = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf0).join(' '));
const textOf = (n) => textOf0(n).replace(/\s+/g, ' ');
const noop = () => {};

const pc = (o = {}) => ({ ...A.makeEntity({ type: 'PC', name: 'Pell', class: 'Wizard', level: 3, race: 'Human' }), id: 'p', ...o });
const world = (perms = {}, ent = pc()) => {
  const st = A.migrateState(A.makeDefaultState());
  st.entities = { p: ent };
  st.entityOrder = ['p'];
  st.claims = { pp: { pc: 'p', familiars: [], playerName: 'P' } };
  st.playerPermissions = { ...st.playerPermissions, ...perms };
  return st;
};
const ctx = (st, o = {}) => ({ isDM: false, owns: true, sheetMode: 'edit', state: st, entity: st.entities.p, ...o });

describe('a character’s own locks', () => {
  test('an override wins over the table, both ways', () => {
    const st = world({ senses: 'deny', xp: 'allow' }, pc({ lockOverrides: { senses: 'allow', xp: 'deny' } }));
    assert.equal(A.sheetLockLocked(st, 'senses', st.entities.p), false);
    assert.equal(A.sheetLockLocked(st, 'xp', st.entities.p), true);
    assert.equal(A.sheetLockLocked(st, 'senses'), true, 'the table is unchanged');
  });
  test('the host follows it', () => {
    const st = world({}, pc({ lockOverrides: { senses: 'allow', xp: 'deny' } }));
    const r = A.filterPlayerPatch({ darkvision: 60, xp: 999 }, ctx(st));
    assert.ok('darkvision' in r.allowed);
    assert.equal('xp' in r.allowed, false);
    assert.match(r.refused[0].reason, /the GM has locked experience points/);
  });
  test('only known groups and values count', () => {
    assert.equal(A.sheetLockOverrideOf({ lockOverrides: { senses: 'maybe' } }, 'senses'), null);
    assert.deepEqual(plain(A.cleanLockOverrides({ senses: 'allow', bogus: 'deny', xp: 'request' })), { senses: 'allow' });
    assert.equal(A.cleanLockOverrides({ xp: 7 }), null);
  });
  test('a player cannot write their own locks', () => {
    const st = world(Object.fromEntries(A.SHEET_LOCK_GROUPS.map(g => [g.id, 'allow'])));
    const r = A.filterPlayerPatch({ lockOverrides: { senses: 'allow' } }, ctx(st));
    assert.equal('lockOverrides' in r.allowed, false);
  });
  test('migrateState cleans them and drops an empty one', () => {
    const raw = plain(world());
    raw.entities.p.lockOverrides = { senses: 'allow', nope: 'deny' };
    raw.entities.q = { ...plain(pc()), id: 'q', lockOverrides: { xp: 'sometimes' } };
    const s = A.migrateState(raw);
    assert.deepEqual(plain(s.entities.p.lockOverrides), { senses: 'allow' });
    assert.equal('lockOverrides' in s.entities.q, false);
  });
  test('the owner is sent them; nobody else is', () => {
    const e = pc({ lockOverrides: { senses: 'allow' } });
    assert.deepEqual(plain(A.sanitizeEntityForPlayer(e, { isOwned: true }).lockOverrides), { senses: 'allow' });
    assert.equal('lockOverrides' in A.sanitizeEntityForPlayer(e, { isOwned: false }), false);
  });
});

describe('the spellbook split on the client', () => {
  const book = [{ id: 's1', name: 'Shield', level: 1, prepared: false }];
  const draftOf = (value) => ({ entityId: 'p', changes: { spellbook: value }, baseline: { spellbook: book } });
  test('a change in a locked spell group is a request, not a direct write', () => {
    const st = world({ spellsKnown: 'deny', spellPreparation: 'allow' }, pc({ spellbook: book }));
    const add = A.partitionDraft(draftOf([...book, { id: 's2', name: 'Sleep', level: 1 }]), ctx(st));
    assert.deepEqual(Object.keys(add.direct), []);
    assert.equal(add.requests[0].field, 'spellbook');
    assert.match(add.requests[0].reason, /spells known/);
    const prep = A.partitionDraft(draftOf([{ ...book[0], prepared: true }]), ctx(st));
    assert.deepEqual(Object.keys(prep.direct), ['spellbook']);
  });
  test('in play mode it is refused, not sent', () => {
    const st = world({ spellsKnown: 'deny', spellPreparation: 'allow' }, pc({ spellbook: book }));
    const p = A.partitionDraft(draftOf([]), ctx(st, { sheetMode: 'play' }));
    assert.equal(p.requests.length, 0);
  });
});

// ---------------------------------------------------------------------------
const render = ({ isDM = false, sheetMode = 'edit', tab = 'combat', st = world(), ent = st.entities.p, onField = noop } = {}) =>
  H.renderTree(A.CharacterSheet, { entity: ent, canEdit: true, isDM, sheetMode, campaignState: st, initialTab: tab,
    onField, onHpAdjust: noop, onTempHp: noop, onMaxHp: noop, onSpendSlot: noop, onToggleCondition: noop, onRequest: noop });
const bars = (t) => t.root.findAll(n => typeof n.type === 'string' && n.props['data-lock-bar']);
const bar = (t, id) => bars(t).find(b => b.props['data-lock-bar'].split(',').includes(id));
const dvInput = (t) => t.root.findAll(n => n.type === 'input' && n.props['data-field'] === 'darkvision')[0];
const ro = (t) => !!dvInput(t).props.readOnly;

describe('the player’s sheet', () => {
  test('a locked section shows its lock and a Request change; an unlocked one shows none', () => {
    const t = render({ st: world({ senses: 'deny', speeds: 'allow' }) });
    assert.match(textOf(bar(t, 'senses')), /Locked by the GM: Senses and light/);
    assert.ok(bar(t, 'senses').findAll(n => n.type === 'button' && /Request change/.test(textOf(n))).length);
    assert.equal(bar(t, 'speeds'), undefined);
    t.unmount();
  });
  test('a locked field is read only until Request change, then editable and staged as a request', () => {
    const t = render({ st: world({ senses: 'deny' }) });
    assert.equal(ro(t), true);
    const btn = bar(t, 'senses').findAll(n => n.type === 'button')[0];
    assert.equal(btn.props['aria-pressed'], false);
    H.act(() => btn.props.onClick());
    assert.equal(ro(t), false);
    const again = bar(t, 'senses').findAll(n => n.type === 'button')[0];
    assert.equal(again.props['aria-pressed'], true);
    assert.match(textOf(again), /Cancel request/);
    assert.match(textOf(bar(t, 'senses')), /goes to the GM when you submit/);
    H.act(() => again.props.onClick());
    assert.equal(ro(t), true, 'cancelling closes it again');
    t.unmount();
  });
  test('an unlocked field is editable with no request', () => {
    const t = render({ st: world({ senses: 'allow' }) });
    assert.equal(ro(t), false);
    t.unmount();
  });
  test('the character’s own lock decides the sheet too', () => {
    const st = world({ senses: 'deny' }, pc({ lockOverrides: { senses: 'allow' } }));
    const t = render({ st });
    assert.equal(bar(t, 'senses'), undefined);
    assert.equal(ro(t), false);
    t.unmount();
    const shut = world({ senses: 'allow' }, pc({ lockOverrides: { senses: 'deny' } }));
    const u = render({ st: shut });
    assert.match(textOf(bar(u, 'senses')), /Locked by the GM: Senses and light/);
    assert.equal(ro(u), true);
    u.unmount();
  });
  test('in play mode the lock says how to ask, with no button', () => {
    const t = render({ st: world({ senses: 'deny' }), sheetMode: 'play' });
    assert.match(textOf(bar(t, 'senses')), /Switch to Edit Build/);
    assert.equal(bar(t, 'senses').findAll(n => n.type === 'button').length, 0);
    t.unmount();
  });
  test('every tab with a locked group shows its lock', () => {
    const st = world(Object.fromEntries(A.SHEET_LOCK_GROUPS.map(g => [g.id, 'deny'])));
    const seen = new Set();
    for (const tab of ['combat', 'abilities', 'identity', 'spells', 'inventory', 'features']) {
      const t = render({ st, tab, ent: pc({ class: 'Wizard' }) });
      for (const b of bars(t)) for (const id of b.props['data-lock-bar'].split(',')) seen.add(id);
      t.unmount();
    }
    for (const g of A.SHEET_LOCK_GROUPS.filter(g => g.id !== 'overrides')) assert.ok(seen.has(g.id), `${g.id} has no lock on the sheet`);
  });
});

describe('the player\u2019s submit', () => {
  test('plans with the character, as the host does', () => {
    const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
    const i = SRC.indexOf('const plan = draft ? draftSubmissionPlan(draft, ctx) : null;');
    assert.ok(i > 0);
    assert.match(SRC.slice(i - 900, i), /const ctx = \{ isDM: false, owns: true, sheetMode, state, entity \};/,
      'without the entity, a character\u2019s own lock and the spellbook split are not seen');
  });
});

describe('the GM’s sheet', () => {
  test('a locked section says the player cannot change it, with no button', () => {
    const t = render({ isDM: true, st: world({ senses: 'deny' }) });
    assert.match(textOf(bar(t, 'senses')), /Locked for the player/);
    assert.equal(bar(t, 'senses').findAll(n => n.type === 'button').length, 0);
    assert.equal(ro(t), false, 'the GM always writes');
    t.unmount();
  });
  test('the GM tab sets a group for this character only', () => {
    const calls = [];
    const st = world({ senses: 'deny' }, pc({ lockOverrides: { xp: 'deny' } }));
    const t = render({ isDM: true, st, tab: 'gm', onField: (p) => calls.push(plain(p)) });
    const sel = (id) => t.root.findAll(n => n.type === 'select' && n.props.id === `lo-p-${id}`)[0];
    assert.equal(sel('senses').props.value, '');
    assert.match(textOf(sel('senses')), /Table \(Locked\)/);
    assert.equal(sel('xp').props.value, 'deny');
    H.act(() => sel('senses').props.onChange({ target: { value: 'allow' } }));
    H.act(() => sel('xp').props.onChange({ target: { value: '' } }));
    assert.deepEqual(calls, [{ lockOverrides: { xp: 'deny', senses: 'allow' } }, { lockOverrides: null }]);
    t.unmount();
  });
});
