'use strict';
// ============================================================================
// THE BUTTON THAT SAID NOTHING (v9.92)
// ----------------------------------------------------------------------------
// A player presses "Request a new character". The request is sent, the GM sees
// it - and the player's screen does not change at all.
//
// The "Waiting for the DM to approve…" element existed at THREE call sites, and
// all three were guarded by `status === 'pending'`. No live request carries
// that string: `'pending'` is the LEGACY spelling of `'submitted'`, which is
// why `normalizeRequestStatus` exists to translate it. The waiting state was
// unreachable everywhere, so the only evidence the button worked was the GM
// saying so out loud.
//
// Underneath that sits a second problem no status check can fix: the request
// lives in synced state, so nothing local can change until the host has
// received it and echoed back. Even a correct check leaves a round trip of
// silence.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

const view = get('newCharacterGrantView');
// `const` declarations are not visible on the render sandbox's global, so the
// state names are mirrored here. Asserting the app's own constants match keeps
// the mirror honest.
const GRANT = { NONE: 'none', SENDING: 'sending', WAITING: 'waiting',
  GRANTED: 'granted', DECLINED: 'declined', LAPSED: 'lapsed' };
const req = (status) => ({ id: 'r1', peerId: 'p1', kind: 'new_character', status, ts: Date.now() });

test('the mirrored state names match the app\'s own constant', () => {
  const block = SRC.match(/const NEW_CHARACTER_GRANT = \{([\s\S]*?)\};/)[1];
  for (const [k, v] of Object.entries(GRANT)) {
    assert.match(block, new RegExp(`${k}: '${v}'`), `${k} has drifted from the app`);
  }
});

// ============================================================================
describe('A submitted request tells the player it was sent', () => {
  test('the status the app ACTUALLY writes produces a waiting state', () => {
    // this is the whole bug: 'submitted', not 'pending'
    const v = view(req('submitted'));
    assert.equal(v.state, GRANT.WAITING, 'a sent request still looks like nothing happened');
    assert.match(v.text, /DM/, 'the message does not say who is being waited on');
  });

  test('the wording says it reached the DM, not merely that something is loading', () => {
    assert.match(view(req('submitted')).text, /sent/i);
  });

  test('and the control is busy, so it cannot be pressed twice', () => {
    assert.equal(view(req('submitted')).busy, true);
    assert.equal(view(req('submitted')).canAsk, false);
  });

  test('the legacy spelling is still understood, for old saves', () => {
    assert.equal(view(req('pending')).state, GRANT.WAITING);
  });

  test('a draft handed to the sender counts as waiting too', () => {
    assert.equal(view(req('draft')).state, GRANT.WAITING);
  });
});

// ============================================================================
describe('The round trip is covered locally', () => {
  // the request cannot appear in synced state until the host answers, so
  // without this there is a gap of silence however correct the status check is
  test('before the request exists, sending shows immediately', () => {
    const v = view(null, { sending: true });
    assert.equal(v.state, GRANT.SENDING);
    assert.equal(v.busy, true);
    assert.match(v.text, /sending/i);
  });

  test('with nothing sent and nothing pending, the button is offered', () => {
    const v = view(null);
    assert.equal(v.state, GRANT.NONE);
    assert.equal(v.canAsk, true);
    assert.equal(v.busy, false);
  });

  test('once the real request arrives it takes over from the optimistic state', () => {
    const v = view(req('submitted'), { sending: true });
    assert.equal(v.state, GRANT.WAITING, 'the local guess outranked the real answer');
  });
});

// ============================================================================
describe('Every other outcome is reported too', () => {
  test('accepted reads as granted', () => {
    assert.equal(view(req('accepted')).state, GRANT.GRANTED);
  });

  test('a CORRECTED grant is also a grant - the GM approved a modified version', () => {
    assert.equal(view(req('corrected')).state, GRANT.GRANTED,
      'an approved-with-changes request left the player stuck');
  });

  test('rejected says so and offers another try', () => {
    const v = view(req('rejected'));
    assert.equal(v.state, GRANT.DECLINED);
    assert.equal(v.canAsk, true, 'a declined player can never ask again');
  });

  test('an EXPIRED request is not reported as a refusal', () => {
    // nobody answered; saying "the DM declined" would be a lie about the GM
    const v = view(req('expired'));
    assert.equal(v.state, GRANT.LAPSED);
    assert.equal(/declin/i.test(v.text), false, 'silence was reported as a refusal');
    assert.equal(v.canAsk, true);
  });

  test('a withdrawn request returns to the plain button', () => {
    const v = view(req('cancelled'));
    assert.equal(v.state, GRANT.NONE);
    assert.equal(v.canAsk, true);
  });

  test('an unknown status fails safe as waiting, never as an offer to re-ask', () => {
    const v = view(req('something-new'));
    assert.equal(v.busy, true, 'an unrecognised state would let a player double-request');
  });

  test('every state has a message except the plain button', () => {
    for (const s of ['submitted', 'accepted', 'rejected', 'expired']) {
      assert.ok(view(req(s)).text, `${s} says nothing to the player`);
    }
  });
});

// ============================================================================
describe('All three call sites were broken, and all three are converted', () => {
  test("no code compares a request status to 'pending' any more", () => {
    const bad = SRC.match(/(?:newCharStatus|grantStatus)\s*===\s*'pending'/g) || [];
    assert.equal(bad.length, 0, `${bad.length} site(s) still test the legacy spelling`);
  });

  test("and nothing tests a status AGAINST 'pending' anywhere else either", () => {
    // `status !== 'pending'` is always TRUE, so two more guards elsewhere were
    // firing unconditionally. `normalizeRequestStatus` is the only place the
    // legacy spelling may legitimately appear.
    const lines = SRC.split('\n')
      .map((l, i) => [i + 1, l])
      .filter(([, l]) => /\bstatus\s*[!=]==\s*'pending'/.test(l))
      .filter(([, l]) => !/^\s*(\/\/|\*)/.test(l))          // comments explaining the bug
      // the translator itself is the one legitimate mention: it is the function
      // that turns the legacy spelling into the current one
      .filter(([n]) => {
        const fn = SRC.indexOf('function normalizeRequestStatus');
        const upto = SRC.slice(0, fn).split('\n').length;
        return !(n >= upto && n <= upto + 4);
      });
    assert.deepEqual(lines.map(([n]) => n), [],
      `these still compare a status to the legacy spelling: ${lines.map(([n, l]) => `${n}: ${l.trim()}`).join(' | ')}`);
  });

  test('the old status variables are gone entirely, not just unused', () => {
    assert.equal(/\bnewCharStatus\b/.test(SRC), false);
    assert.equal(/\bgrantStatus\b/.test(SRC), false);
  });

  test('all three sites read the shared helper', () => {
    const uses = (SRC.match(/newCharacterGrantView\(/g) || []).length;
    assert.ok(uses >= 3, `only ${uses} site(s) use the helper; the others can drift again`);
  });

  test('the onboarding gate confirms the send in a toast as well', () => {
    assert.match(SRC, /Request sent to the DM/,
      'the gate sends silently - the original complaint');
  });

  test('the gate is actually GIVEN a toast to call', () => {
    // it had no `toast` prop at all; calling one would have thrown
    assert.match(SRC, /function PlayerOnboardingGate\(\{[^}]*toast[^}]*\}\)/);
  });

  test('a second press while in flight is refused', () => {
    assert.match(SRC, /if \(asking \|\| !grant\.canAsk\) return;/);
    assert.match(SRC, /if \(askingNewChar \|\| !newCharGrant\.canAsk\) return;/);
  });

  test('the optimistic flag has a timeout, so a dropped packet is not a permanent spinner', () => {
    const gate = SRC.slice(SRC.indexOf('function PlayerOnboardingGate'));
    assert.match(gate.slice(0, 3000), /setTimeout\(\(\) => setAsking\(false\), TUNING\.claimGiveUpMs\)/);
  });
});

// ============================================================================
describe('The waiting state is visible when it renders', () => {
  test('the state names the helper emits all have styles', () => {
    for (const cls of ['sending', 'waiting', 'declined', 'lapsed']) {
      assert.match(CSS, new RegExp(`\\.grant-status\\.${cls}[\\s,]`),
        `.grant-status.${cls} has no rule, so the banner renders unstyled`);
    }
  });

  test('something actually moves - the complaint was that nothing did', () => {
    assert.match(CSS, /\.grant-status-spinner \{[^}]*animation: spin/);
  });

  test('and it is announced to a screen reader', () => {
    assert.match(SRC, /className=\{`grant-status \$\{grant\.state\}`\} aria-live="polite"/);
  });
});
