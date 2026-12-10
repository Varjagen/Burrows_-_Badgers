'use strict';
// ============================================================================
// HAND-ENTERED CHARACTERS (v26.96, issue 4)
// ----------------------------------------------------------------------------
// A player with a character on paper had no way in: the builder only rolled.
// Character creation now offers "Enter by hand" next to the rolled path. The
// player types the final numbers; ranges are checked, rolling rules are not.
// Nothing is created until the GM has read the WHOLE sheet and approved it,
// and the new character is marked hand-entered for the GM to see later.
// The existing grant (the GM approves a new character at all) and the field
// permissions still apply: manual entry bypasses neither. (CONTRACT 11mn)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const { plain } = require('./load-app.js');

const get = (n) => (H.get(n) !== undefined ? H.get(n) : A[n]);
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const act = H.act || ((fn) => fn());
const types = (acts) => plain(acts.map(a => a.type));
const run = (st, acts) => acts.reduce((s, a) => A.reducer(s, a), st);

const SCORES = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
const payload = (o = {}) => ({
  manual: true, name: 'Tamsin', race: 'Halfling', class: 'Rogue', level: 3,
  stats: { ...SCORES }, hp: 21, speed: 25, background: 'Urchin',
  traits: 'Quiet', languages: 'Common, Halfling', playerName: 'Rowan', submissionId: 'sub_1', ...o });
const grant = (o = {}) => ({ id: 'g1', peerId: 'p1', playerName: 'Rowan', kind: 'new_character', payload: {},
  ts: Date.now(), status: 'accepted', resolvedTs: Date.now(), statPool: [18, 17, 16, 15, 14, 13], ...o });
const world = (reqs = { g1: grant() }, over = {}) => ({ ...A.migrateState(A.makeDefaultState()),
  claims: { p1: { pc: null, familiars: [], playerName: 'Rowan', spectator: false } }, pendingRequests: reqs, ...over });
// submit, then put the request into state the way the host does
function submitted(st = world(), p = payload()) {
  const sub = A.manualCharacterSubmission(st, 'p1', p, { playerName: 'Rowan' });
  assert.ok(sub.request, `not queued: ${JSON.stringify(plain(sub))}`);
  return { st: A.reducer(st, { type: 'REQUEST_ADD', request: sub.request }), req: sub.request };
}

// ============================================================================
describe('Ranges are checked; rolling rules are not', () => {
  test('a sensible paper character has no problems', () => {
    assert.deepEqual(plain(A.manualCharacterProblems(payload())), []);
  });
  test('scores outside 1 to 30 are refused, by name', () => {
    const out = A.manualCharacterProblems(payload({ stats: { ...SCORES, str: 0, cha: 31 } }));
    assert.equal(out.length, 2);
    assert.match(out[0], /^STR must be a whole number from 1 to 30/);
    assert.match(out[1], /^CHA /);
  });
  test('a missing, fractional or non-number score is refused', () => {
    for (const bad of ['', null, 12.5, 'x']) {
      const out = A.manualCharacterProblems(payload({ stats: { ...SCORES, dex: bad } }));
      assert.equal(out.length, 1, `accepted DEX ${JSON.stringify(bad)}`);
      assert.match(out[0], /^DEX /);
    }
  });
  test('the limits are exactly 1 and 30', () => {
    assert.deepEqual(plain(A.manualCharacterProblems(payload({ stats: { str: 1, dex: 30, con: 1, int: 30, wis: 1, cha: 30 } }))), []);
  });
  test('hit points 1 to 999, level 1 to 20, a class and a race are required', () => {
    assert.match(A.manualCharacterProblems(payload({ hp: 0 })).join(' '), /Hit point maximum/);
    assert.match(A.manualCharacterProblems(payload({ hp: 1000 })).join(' '), /Hit point maximum/);
    assert.deepEqual(plain(A.manualCharacterProblems(payload({ hp: 999 }))), []);
    assert.match(A.manualCharacterProblems(payload({ level: 21 })).join(' '), /Level/);
    assert.match(A.manualCharacterProblems(payload({ level: 0 })).join(' '), /Level/);
    assert.match(A.manualCharacterProblems(payload({ class: '' })).join(' '), /class/);
    assert.match(A.manualCharacterProblems(payload({ race: ' ' })).join(' '), /race/);
  });
  test('no rolling rule applies: an array that 4d6 could never give is fine', () => {
    // standard array and point buy are irrelevant here; 3s and 20s are legal
    assert.deepEqual(plain(A.manualCharacterProblems(payload({ stats: { str: 20, dex: 20, con: 20, int: 3, wis: 3, cha: 3 } }))), []);
  });
  test('and hit points above what the dice allow are fine too', () => {
    // a level 1 wizard with 60 HP: the rolled path would clamp this; manual does not
    assert.deepEqual(plain(A.manualCharacterProblems(payload({ level: 1, class: 'Wizard', hp: 60 }))), []);
    const ent = A.newCharacterEntityFrom(payload({ level: 1, class: 'Wizard', hp: 60 }), grant(), { manual: true });
    assert.equal(ent.hp.max, 60);
  });
});

describe('Manual entry does not bypass the GM\'s approval', () => {
  test('without an accepted grant nothing is queued', () => {
    for (const reqs of [{}, { g1: grant({ status: 'submitted' }) }, { g1: grant({ status: 'rejected' }) }, { g1: grant({ peerId: 'p2' }) }]) {
      const sub = A.manualCharacterSubmission(world(reqs), 'p1', payload());
      assert.ok(sub.refused, `queued with ${JSON.stringify(Object.values(reqs).map(r => [r.peerId, r.status]))}`);
      assert.equal(sub.request, undefined);
    }
  });
  test('a player who already has a character cannot send one', () => {
    const st = world(undefined, { claims: { p1: { pc: 'pc_x', familiars: [], playerName: 'Rowan' } } });
    assert.ok(A.manualCharacterSubmission(st, 'p1', payload()).refused);
  });
  test('out-of-range numbers are refused by the HOST, not just the form', () => {
    const sub = A.manualCharacterSubmission(world(), 'p1', payload({ stats: { ...SCORES, con: 40 } }));
    assert.match(sub.refused, /CON must be/);
  });
  test('a valid sheet becomes a review for the GM, not a character', () => {
    const { st, req } = submitted();
    assert.equal(req.kind, 'character_review');
    assert.equal(req.status, 'submitted');
    assert.equal(req.payload.grantId, 'g1');
    assert.equal(Object.values(st.entities).filter(e => e.type === 'PC').length, 0, 'a character exists before review');
    assert.equal(st.claims.p1.pc, null);
    assert.ok(st.pendingRequests.g1, 'the grant was used up before the GM approved');
  });
  test('a second send while the first waits is a duplicate, not a second review', () => {
    const { st } = submitted();
    const again = A.manualCharacterSubmission(st, 'p1', payload({ submissionId: 'sub_2' }));
    assert.equal(again.duplicate, true);
    assert.equal(again.request, undefined);
  });
  test('the review is a centred decision for the GM with a one-hour clock', () => {
    assert.equal(A.requestTtlMs('character_review'), A.CHARACTER_REVIEW_TTL_MS);
    assert.ok(A.CHARACTER_REVIEW_TTL_MS >= 30 * 60 * 1000);
    assert.match(SRC, /const CENTERED_KINDS = \[[^\]]*'character_review'/);
  });
  test('the host handler routes a manual payload to review BEFORE the create path', () => {
    const i = SRC.indexOf("case 'create_and_claim_pc': {");
    const block = SRC.slice(i, i + 5000);
    const m = block.indexOf('manualCharacterSubmission(');
    const create = block.indexOf("dispatch({ type: 'ENTITY_UPSERT'");
    assert.ok(m > 0 && create > 0 && m < create);
    // and the manual branch ends in a return, before the grant gate and the
    // entity are reached
    const b0 = block.indexOf('if (action.payload?.manual) {');
    const b1 = block.indexOf('// Gate: there must be an accepted new_character grant');
    assert.ok(b0 > 0 && b1 > b0);
    assert.match(block.slice(b0, b1), /pushSoon\(\);\s*return;\s*\}\s*$/);
  });
});

describe('The GM sees the whole sheet', () => {
  test('the summary carries the draft sheet and the approve and send-back labels', () => {
    const { st, req } = submitted();
    const s = A.requestSummary(st, st.pendingRequests[req.id]);
    assert.equal(s.acceptLabel, 'Approve and create');
    assert.equal(s.rejectLabel, 'Send back');
    assert.equal(s.sheet.name, 'Tamsin');
    assert.deepEqual(plain(s.sheet.stats), SCORES);
    assert.equal(s.sheet.hp.max, 21);
    assert.equal(s.sheet.background, 'Urchin');
    assert.equal(s.sheet.handEntered, true);
  });
  test('the request overlay renders a read-only CharacterSheet for it', () => {
    const { st, req } = submitted();
    const tree = H.renderTree(get('DMRequestsOverlay'), { state: st, dispatch: () => {}, toast: () => {} });
    const sheets = tree.root.findAll(n => n.type === get('CharacterSheet'), { deep: true });
    assert.equal(sheets.length, 1, 'no sheet in the review');
    assert.equal(sheets[0].props.canEdit, false);
    // read only: the body's fieldset is disabled, and the tabs stay outside it
    assert.equal(sheets[0].props.readOnly, true);
    const lock = sheets[0].findAll(n => n.type === 'fieldset' && n.props.className === 'csheet-lock', { deep: true })[0];
    assert.ok(lock, 'the review sheet body is not locked');
    assert.equal(lock.props.disabled, true);
    assert.equal(lock.findAll(n => n.props?.className?.startsWith?.('csheet-tab ') || false, { deep: true }).length, 0, 'the tabs are locked too');
    assert.equal(sheets[0].props.entity.name, 'Tamsin');
    const labels = tree.root.findAll(n => n.type === 'button', { deep: true }).map(b => (b.children || []).join(''));
    assert.ok(labels.includes('Approve and create') && labels.includes('Send back'), labels.join('|'));
    tree.unmount();
    assert.ok(req);
  });
});

describe('Approve creates exactly the reviewed sheet; send back keeps the grant', () => {
  test('approve: created, claimed, marked hand-entered, grant used up', () => {
    const { st, req } = submitted();
    const acts = A.characterReviewApproveActions(st, req.id);
    assert.deepEqual(types(acts), ['REQUEST_RESOLVE', 'ENTITY_UPSERT', 'CLAIM_PC', 'REQUEST_REMOVE']);
    const after = run(st, acts);
    const pcs = Object.values(after.entities).filter(e => e.type === 'PC');
    assert.equal(pcs.length, 1);
    const pc = pcs[0];
    assert.deepEqual(plain(pc.stats), SCORES);
    assert.equal(pc.hp.max, 21);
    assert.equal(pc.level, 3);
    assert.equal(pc.handEntered, true);
    assert.equal(after.claims.p1.pc, pc.id);
    assert.equal(after.pendingRequests.g1, undefined, 'the grant survived approval');
    assert.equal(after.pendingRequests[req.id].status, 'accepted');
  });
  test('the HOST pool is NOT used for a hand-entered sheet, and the rolled path still is', () => {
    const manual = A.newCharacterEntityFrom(payload(), grant(), { manual: true });
    assert.deepEqual(plain(manual.stats), SCORES);
    // the rolled path ignores the client's stats and reads the pool
    const rolled = A.newCharacterEntityFrom({ ...payload(), manual: false, assign: { str: 0, dex: 1, con: 2, int: 3, wis: 4, cha: 5 }, stats: { str: 30, dex: 30, con: 30, int: 30, wis: 30, cha: 30 } }, grant());
    assert.deepEqual(plain(rolled.stats), { str: 18, dex: 17, con: 16, int: 15, wis: 14, cha: 13 });
    assert.equal(rolled.handEntered, undefined, 'a rolled character was marked hand-entered');
  });
  test('the rolled path still clamps HP to what the dice allow', () => {
    const rolled = A.newCharacterEntityFrom({ ...payload({ hp: 500, level: 1 }), manual: false }, grant({ statPool: null }));
    assert.ok(rolled.hp.max < 20, `rolled HP not clamped: ${rolled.hp.max}`);
  });
  test('a review already sent back cannot then be approved', () => {
    const { st, req } = submitted();
    const back = A.reducer(st, { type: 'REQUEST_RESOLVE', id: req.id, status: 'rejected' });
    assert.deepEqual(plain(A.characterReviewApproveActions(back, req.id)), []);
  });
  test('approving twice, or after the grant is gone, does nothing', () => {
    const { st, req } = submitted();
    const after = run(st, A.characterReviewApproveActions(st, req.id));
    assert.deepEqual(plain(A.characterReviewApproveActions(after, req.id)), []);
    const noGrant = { ...st, pendingRequests: { [req.id]: st.pendingRequests[req.id] } };
    assert.deepEqual(plain(A.characterReviewApproveActions(noGrant, req.id)), []);
  });
  test('send back: no character, the grant stays, and a corrected sheet can be sent', () => {
    const { st, req } = submitted();
    const back = A.reducer(st, { type: 'REQUEST_RESOLVE', id: req.id, status: 'rejected' });
    assert.equal(Object.values(back.entities).filter(e => e.type === 'PC').length, 0);
    assert.ok(back.pendingRequests.g1, 'sending back used up the grant');
    assert.equal(A.latestCharacterReview(back, 'p1').status, 'rejected');
    const again = A.manualCharacterSubmission(back, 'p1', payload({ submissionId: 'sub_2', hp: 18 }));
    assert.ok(again.request, 'a sent-back character could not be sent again');
    assert.equal(again.request.payload.draft.hp.max, 18);
  });
  test('withdrawing the grant cancels a waiting review', () => {
    const { st, req } = submitted();
    const acts = A.playerWithdrawActions(st, 'p1', { kind: 'new_character' });
    const after = run(st, acts);
    assert.equal(after.pendingRequests.g1, undefined);
    assert.equal(after.pendingRequests[req.id].status, 'cancelled');
  });
  test('and the player can withdraw the review alone to edit it', () => {
    const { st, req } = submitted();
    const after = run(st, A.playerWithdrawActions(st, 'p1', { id: req.id }));
    assert.equal(after.pendingRequests[req.id].status, 'cancelled');
    assert.ok(after.pendingRequests.g1, 'withdrawing the review used up the grant');
  });
});

describe('Who sees what', () => {
  test('the review reaches only its own player', () => {
    const { st, req } = submitted();
    const two = { ...st, claims: { ...st.claims, p2: { pc: null, familiars: [], playerName: 'Ash' } } };
    assert.ok(A.filterStateForPlayer(two, 'p1').pendingRequests[req.id]);
    assert.equal(A.filterStateForPlayer(two, 'p2').pendingRequests[req.id], undefined);
  });
  test('the draft holds the player\'s own fields: nothing GM-only is filled in', () => {
    const { req } = submitted(world(), payload({ dmNotes: 'injected', secretNotes: 'x', hidden: true, faction: 'Cult', cr: 9, handEntered: false }));
    const d = req.payload.draft;
    assert.ok(!d.dmNotes, 'a player wrote dmNotes');
    assert.ok(!d.secretNotes);
    assert.ok(!d.hidden);
    assert.equal(d.handEntered, true, 'the player cleared the hand-entered mark');
  });
  test('hand-entered is visible to the player but only the GM can change it', () => {
    assert.ok(A.DM_FIELDS.has('handEntered'));
    const r = A.filterPlayerPatch({ handEntered: false }, { owns: true, isDM: false, sheetMode: 'edit' });
    assert.equal(r.allowed.handEntered, undefined);
    assert.equal(r.refused[0].field, 'handEntered');
    assert.equal(A.filterPlayerPatch({ handEntered: false }, { isDM: true }).allowed.handEntered, false);
    const { st, req } = submitted();
    const after = run(st, A.characterReviewApproveActions(st, req.id));
    const pc = Object.values(after.entities).find(e => e.type === 'PC');
    assert.equal(A.sanitizeEntityForPlayer(pc, 'p1', after).handEntered, true);
  });
  test('the GM sees the mark on the sheet later; a player\'s own view does not', () => {
    const { st, req } = submitted();
    const after = run(st, A.characterReviewApproveActions(st, req.id));
    const pc = Object.values(after.entities).find(e => e.type === 'PC');
    const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
    // v26.123: a character opens on Resources (11no). v26.125: the mark is
    // the GM's, on the GM tab (11nq)
    const gm = H.renderTree(get('CharacterSheet'), { entity: pc, canEdit: true, isDM: true, onField: () => {}, campaignState: after, initialTab: 'gm' });
    assert.match(textOf(gm.toJSON ? { children: [gm.toJSON()].flat() } : gm), /Hand-entered/);
    gm.unmount();
    const pl = H.renderTree(get('CharacterSheet'), { entity: pc, canEdit: true, isDM: false, onField: () => {}, campaignState: after, initialTab: 'overview' });
    assert.doesNotMatch(textOf({ children: [pl.toJSON()].flat() }), /Hand-entered/);
    pl.unmount();
  });
});

// ============================================================================
// The builder
const resetCreation = () => { try { H.get('clearCreation')?.(); } catch { /* */ } };
function builder(over = {}, saved = null) {
  resetCreation();
  if (saved) H.get('saveCreation')(saved);
  const created = [];
  const withdrawn = [];
  const tree = H.renderTree(get('NewCharacterBuilder'), {
    playerName: 'Rowan', busy: false, onCancel: () => {}, onRoll: () => {},
    onCreate: (p) => created.push(p), onWithdrawReview: (id) => withdrawn.push(id), ...over });
  const textOf = (n) => (n == null ? '' : typeof n !== 'object' ? String(n) : (n.children || []).map(textOf).join(' '));
  return { tree, created, withdrawn,
    click: (node) => act(() => node.props.onClick()),
    change: (node, value) => act(() => node.props.onChange({ target: { value } })),
    buttons: () => tree.root.findAll(n => n.type === 'button', { deep: true }),
    button: (re) => tree.root.findAll(n => n.type === 'button', { deep: true }).find(b => re.test(textOf(b))),
    byLabel: (s) => tree.root.findAll(n => n.props?.['aria-label'] === s, { deep: true })[0],
    text: () => [tree.toJSON()].flat().map(textOf).join(' '),
    done: () => { tree.unmount(); resetCreation(); } };
}
const atPhase = (phase, o = {}) => ({ phase, entryMode: 'manual', name: 'Tamsin', cls: 'Rogue', race: 'Halfling', level: 3,
  background: 'Urchin', manualStats: { str: '15', dex: '14', con: '13', int: '12', wis: '10', cha: '8' }, manualHp: '21', ...o });

describe('The builder offers Enter by hand', () => {
  test('both paths are offered on the first step, rolled by default', () => {
    const m = builder();
    const roll = m.button(/Roll them/), hand = m.button(/Enter by hand/);
    assert.ok(roll && hand, 'no choice of path');
    assert.equal(roll.props['aria-checked'], true);
    m.click(hand);
    assert.equal(m.button(/Enter by hand/).props['aria-checked'], true);
    assert.match(m.text(), /GM sees the whole sheet/);
    m.done();
  });
  test('the score step has six inputs, not dice', () => {
    const m = builder({}, atPhase(3, { manualStats: { str: '', dex: '', con: '', int: '', wis: '', cha: '' } }));
    for (const n of ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']) assert.ok(m.byLabel(`${n} score`), `no ${n} input`);
    assert.equal(m.tree.root.findAll(n => n.type === get('RollSlot'), { deep: true }).length, 0, 'dice on the manual path');
    assert.equal(m.button(/Next: Background/).props.disabled, true, 'empty scores let the player on');
    m.done();
  });
  test('an out-of-range score is named and blocks the next step', () => {
    const m = builder({}, atPhase(3));
    m.change(m.byLabel('Strength score'), '31');
    assert.match(m.text(), /STR must be a whole number from 1 to 30/);
    assert.equal(m.byLabel('Strength score').props['aria-invalid'], true);
    assert.equal(m.button(/Next: Background/).props.disabled, true);
    m.change(m.byLabel('Strength score'), '18');
    assert.equal(m.button(/Next: Background/).props.disabled, false);
    m.done();
  });
  test('the background step adds no boost on top of typed scores', () => {
    const m = builder({}, atPhase(4));
    assert.match(m.text(), /no boost is added/);
    assert.equal(m.button(/\+2 \/ \+1/), undefined);
    assert.equal(m.button(/Next: Health/).props.disabled, false);
    m.done();
  });
  test('the health step takes a typed maximum: no lock-in, no roll', () => {
    const m = builder({}, atPhase(5, { manualHp: '' }));
    assert.doesNotMatch(m.text(), /Lock in/);
    assert.equal(m.tree.root.findAll(n => n.type === get('HpRoller'), { deep: true }).length, 0);
    const hp = m.tree.root.findAll(n => n.props?.id === 'cc-manual-hp', { deep: true })[0];
    assert.ok(hp);
    m.change(hp, '1200');
    // three digits at most, so 120
    assert.equal(m.tree.root.findAll(n => n.props?.id === 'cc-manual-hp', { deep: true })[0].props.value, '120');
    m.done();
  });
  test('the last step sends the sheet to the GM, marked manual, with a submission id', () => {
    const m = builder({}, atPhase(6));
    assert.equal(m.button(/Create &|Create and play|✓ Create/), undefined, 'the create-now button is offered');
    m.click(m.button(/Send to the GM for review/));
    assert.equal(m.created.length, 1);
    const p = m.created[0];
    assert.equal(p.manual, true);
    assert.ok(p.submissionId);
    assert.deepEqual(plain(p.stats), SCORES);
    assert.equal(p.hp, 21);
    assert.equal(p.statPool, undefined, 'the hand-entered payload carried a rolled pool');
    assert.match(m.text(), /Sending your character to the GM/);
    // the button itself says so, where the player's eyes are
    assert.equal(m.button(/Send to the GM for review/), undefined);
    assert.equal(m.button(/Waiting for the GM/).props.disabled, true, 'it can be sent twice');
    m.done();
  });
  test('the send button stays off while any number is out of range', () => {
    const m = builder({}, atPhase(6, { manualHp: '0' }));
    assert.equal(m.button(/Send to the GM for review/).props.disabled, true);
    assert.match(m.text(), /Hit point maximum must be/);
    // and pressing it anyway (a stale click) sends nothing
    act(() => m.button(/Send to the GM for review/).props.onClick());
    assert.equal(m.created.length, 0);
    m.done();
  });
  test('while the GM reads it the builder says so, is locked, and can be withdrawn', () => {
    const review = { id: 'rv1', kind: 'character_review', status: 'submitted', peerId: 'p1', ts: 1 };
    const m = builder({ review }, atPhase(6, { sentId: 'sub_1' }));
    assert.match(m.text(), /Waiting for the GM to review your character/);
    const lock = m.tree.root.findAll(n => n.type === 'fieldset' && /cc-lock/.test(n.props.className || ''), { deep: true })[0];
    assert.equal(lock.props.disabled, true, 'the sheet can be edited while under review');
    m.click(m.button(/Withdraw and edit/));
    assert.deepEqual(m.withdrawn, ['rv1']);
    m.done();
  });
  test('a sheet sent back says so and can be sent again', () => {
    const review = { id: 'rv1', kind: 'character_review', status: 'rejected', peerId: 'p1', ts: 1 };
    const m = builder({ review }, atPhase(6));
    assert.match(m.text(), /sent your character back/);
    assert.equal(m.button(/Send to the GM for review/).props.disabled, false);
    m.done();
  });
  test('the rolled path is unchanged: still Create and play', () => {
    const m = builder({}, { phase: 6, entryMode: 'rolled', name: 'R', cls: 'Rogue', race: 'Halfling', level: 1, hp: 9, classLocked: true });
    assert.ok(m.button(/Create &|Create and play/), 'the rolled finish button is gone');
    assert.equal(m.button(/Send to the GM/), undefined);
    m.done();
  });
  test('both mounts pass the review to the builder and do not create a manual character locally', () => {
    const mounts = SRC.split('<NewCharacterBuilder').slice(1);
    assert.equal(mounts.length, 2);
    for (const m of mounts) assert.match(m.slice(0, 900), /review=\{latestCharacterReview\(state, myPeerId\)\}/);
    for (const fn of ['const createCharacter = (payload) => {', 'const createNewCharacter = (payload) => {']) {
      const i = SRC.indexOf(fn);
      assert.match(SRC.slice(i, i + 400), /if \(payload\?\.manual\) \{ playerActionSender\(\{ type: 'create_and_claim_pc', payload \}\); return; \}/);
    }
  });
  test('the review sheet scrolls inside the request card, with tokens only', () => {
    assert.match(CSS, /\.req-review-sheet \{[^}]*overflow-y: auto/);
    assert.match(CSS, /\.req-center-card\.wide \{/);
    assert.match(CSS, /\.cc-problems \{[^}]*var\(--critical\)/);
  });
});
