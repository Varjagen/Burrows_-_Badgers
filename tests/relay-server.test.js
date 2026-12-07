'use strict';
// ============================================================================
// THE TABLE'S OWN RELAY (TURN) SERVER (v26.112)
// ----------------------------------------------------------------------------
// Players could not join a table on the live site: the player sat on
// "Connecting to the table..." and the GM read "0 players". The app shipped a
// public TURN login (openrelay.metered.ca, 'openrelayproject') that Metered
// has retired, so no relay address was ever obtained, and any player whose
// router or mobile network blocks a direct link could not get in. The relay is
// now the table's own, set in Settings, Connection, kept on that device only;
// and a join that fails says why, on both sides. (CONTRACT 11nd)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const H = require('./load-app-render.js').loadRender();
const get = (n) => H.get(n);
const ROOT = path.join(__dirname, '..');

const SERVER = { mode: 'server', urls: 'turn:relay.example.com:3478\nturns:relay.example.com:443?transport=tcp', username: 'gm', credential: 's3cret' };
const turnEntries = (cfg) => cfg.iceServers.filter(s => [].concat(s.urls).some(u => /^turns?:/.test(u)));

// A PeerJS stand-in that records its constructor arguments and connections.
const fakePeers = () => {
  const peers = [];
  const Fake = function FakePeer(id, opts) {
    const h = {};
    const p = { id, opts, options: { ...(opts || {}) }, h, destroyed: false, conns: [],
      on: (ev, fn) => { h[ev] = fn; },
      destroy() { p.destroyed = true; },
      reconnect() {},
      connect(to, o) {
        const c = { to, o, h: {}, sent: [], open: false, peerConnection: { iceConnectionState: 'new' },
          on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); }, emit(ev, ...a) { (this.h[ev] || []).forEach(f => f(...a)); },
          send(m) { this.sent.push(m); }, close() { this.closed = true; } };
        p.conns.push(c);
        return c;
      } };
    peers.push(p);
    return p;
  };
  return { peers, Fake };
};
const withPeers = (body) => {
  const real = H.sandbox.Peer;
  const fp = fakePeers();
  H.sandbox.Peer = fp.Fake;
  try { return body(fp.peers); } finally { H.sandbox.Peer = real; }
};
const flush = () => new Promise(r => setImmediate(r));

describe('No shared relay login in the app', () => {
  test('the retired openrelay login is gone, and the default config is STUN only', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/username: 'openrelayproject'|turn:openrelay\.metered\.ca/.test(src), 'no retired static relay login in code');
    const cfg = get('ICE_SERVERS');
    assert.ok(cfg.iceServers.length >= 1);
    assert.equal(turnEntries(cfg).length, 0, 'no TURN server unless the table sets one');
    assert.ok(cfg.iceServers.every(s => /^stun:/.test(s.urls)), 'the STUN servers stay');
  });
});

describe('Relay settings', () => {
  test('server details become a TURN entry beside the STUN servers', () => {
    const cfg = get('buildIceConfig')(SERVER);
    const t = turnEntries(cfg);
    assert.equal(t.length, 1);
    assert.deepEqual([...t[0].urls], ['turn:relay.example.com:3478', 'turns:relay.example.com:443?transport=tcp']);
    assert.equal(t[0].username, 'gm');
    assert.equal(t[0].credential, 's3cret');
    assert.ok(cfg.iceServers.some(s => /^stun:/.test(s.urls)), 'STUN kept');
    assert.equal(cfg.iceTransportPolicy, undefined);
  });
  test('"Always use the relay" forces relay only when there is a relay', () => {
    assert.equal(get('buildIceConfig')({ ...SERVER, forceRelay: true }).iceTransportPolicy, 'relay');
    assert.equal(get('buildIceConfig')({ mode: 'none', forceRelay: true }).iceTransportPolicy, undefined, 'never block every link');
  });
  test('broken settings are named, and do not reach the config', () => {
    const problem = get('relaySettingsProblem');
    assert.equal(problem(SERVER), null);
    assert.match(problem({ ...SERVER, urls: '' }), /at least one relay URL/);
    assert.match(problem({ ...SERVER, urls: 'relay.example.com' }), /not a relay URL/);
    assert.match(problem({ ...SERVER, urls: 'stun:stun.example.com' }), /turn: or turns:/);
    assert.match(problem({ ...SERVER, credential: '' }), /username and credential/);
    assert.match(problem({ mode: 'provider', credentialsUrl: 'http://x.example.com/' }), /https/);
    assert.equal(turnEntries(get('buildIceConfig')({ ...SERVER, username: '' })).length, 0);
  });
  test('a provider credentials link is fetched, and its relay list used', async () => {
    const answer = [{ urls: 'stun:stun.relay.metered.ca:80' },
      { urls: 'turn:global.relay.metered.ca:80', username: 'u1', credential: 'c1' },
      { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'u1', credential: 'c1' },
      { urls: 'javascript:alert(1)' }, null];
    let asked = null;
    const { config, error } = await get('resolveIceConfig')(
      { mode: 'provider', credentialsUrl: 'https://mytable.metered.live/api/v1/turn/credentials?apiKey=K' },
      async (url) => { asked = url; return { ok: true, json: async () => answer }; });
    assert.equal(error, null);
    assert.equal(asked, 'https://mytable.metered.live/api/v1/turn/credentials?apiKey=K');
    assert.equal(turnEntries(config).length, 2);
    assert.ok(!JSON.stringify(config).includes('javascript:'), 'junk entries dropped');
  });
  test('a provider that refuses leaves the table on STUN, and says why', async () => {
    const r = get('resolveIceConfig');
    const refused = await r({ mode: 'provider', credentialsUrl: 'https://x.example.com/c' }, async () => ({ ok: false, status: 401 }));
    assert.match(refused.error, /refused.*401/);
    assert.equal(turnEntries(refused.config).length, 0);
    const down = await r({ mode: 'provider', credentialsUrl: 'https://x.example.com/c' }, async () => { throw new Error('offline'); });
    assert.match(down.error, /Could not reach/);
  });
});

describe('Kept on this device only', () => {
  test('saved under its own key, not the settings, and not in the session state', () => {
    const ls = H.sandbox.localStorage;
    const before = ls.getItem('plagues-call.settings.v2');
    get('saveRelaySettings')(SERVER);
    assert.equal(get('RELAY_KEY'), 'plagues-call.relay.v1');
    assert.match(ls.getItem('plagues-call.relay.v1'), /s3cret/);
    assert.equal(ls.getItem('plagues-call.settings.v2'), before, 'the settings blob is untouched');
    const state = get('migrateState')(get('makeDefaultState')());
    assert.ok(!JSON.stringify(state).includes('s3cret'), 'not in the session (or its export, which is the state)');
    assert.equal(get('loadRelaySettings')().credential, 's3cret');
    ls.removeItem('plagues-call.relay.v1');
  });
  test('the session export writes the state and nothing else', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    const m = src.match(/const exportSession = \(\) => \{([\s\S]*?)\n  \};/);
    assert.ok(m, 'exportSession found');
    assert.ok(!/relay|RELAY|localStorage/.test(m[1]));
  });
});

describe('The links use the relay', () => {
  test('host and player make their Peer with the configured relay', () => withPeers((peers) => {
    const cfg = get('buildIceConfig')(SERVER);
    const SM = get('SyncManager');
    const dm = new SM({ mode: 'dm', iceConfig: cfg });
    dm.hostSession('room');
    const pl = new SM({ mode: 'player', iceConfig: cfg });
    pl.joinSession('room', 'pid', 'Ann');
    assert.equal(peers.length, 2, 'both made in the same tick, as before');
    for (const p of peers) assert.equal(turnEntries(p.opts.config).length, 1);
    dm.destroy(); pl.destroy();
  }));
  test('a provider\'s credentials are awaited before the link is made', async () => {
    const real = H.sandbox.Peer;
    const fp = fakePeers();
    H.sandbox.Peer = fp.Fake;
    try {
      let release;
      const pending = new Promise(r => { release = r; });
      const pl = new (get('SyncManager'))({ mode: 'player', iceConfig: pending });
      pl.joinSession('room', 'pid', 'Ann');
      assert.equal(fp.peers.length, 0);
      release(get('buildIceConfig')(SERVER));
      await flush();
      assert.equal(fp.peers.length, 1);
      assert.equal(turnEntries(fp.peers[0].opts.config).length, 1);
      pl.destroy();
    } finally { H.sandbox.Peer = real; }
  });
  test('a relay saved while the table is open reaches the next link', () => withPeers((peers) => {
    const dm = new (get('SyncManager'))({ mode: 'dm' });
    dm.hostSession('room');
    assert.equal(turnEntries(peers[0].options.config).length, 0);
    dm.setIceConfig(get('buildIceConfig')(SERVER));
    assert.equal(turnEntries(peers[0].options.config).length, 1);
    dm.destroy();
  }));
  test('the player\'s name rides on the request, capped', () => withPeers((peers) => {
    const pl = new (get('SyncManager'))({ mode: 'player' });
    pl.joinSession('room', 'pid', 'A'.repeat(90));
    peers[0].h.open('p0');
    assert.equal(peers[0].conns[0].o.metadata.playerName.length, 40);
    pl.destroy();
  }));
});

describe('A join that fails says why', () => {
  const join = (drive) => withPeers((peers) => H.withFakeTimers(({ tick }) => {
    const errors = [];
    const pl = new (get('SyncManager'))({ mode: 'player', onError: (e) => errors.push(e) });
    pl.joinSession('burrows', 'pid', 'Ann');
    drive(peers, tick);
    const out = { status: pl.status, stage: pl.lastFailure, msg: pl.lastError, errors };
    pl.destroy();
    return out;
  }));
  test('a link that never forms: blocked network, ask the GM for a relay', () => {
    const r = join((peers, tick) => {
      peers[0].h.open('p0');
      peers[0].conns[0].peerConnection.iceConnectionState = 'checking';
      tick(20000);
    });
    assert.equal(r.status, 'error', 'not an endless spinner');
    assert.equal(r.stage, 'link');
    assert.match(r.msg, /could not form a link/);
    assert.match(r.msg, /relay server/);
    assert.deepEqual(r.errors, [r.msg]);
  });
  test('PeerJS giving up on the link says the same, at once', () => {
    const r = join((peers) => {
      peers[0].h.open('p0');
      peers[0].conns[0].peerConnection.iceConnectionState = 'failed';
      peers[0].conns[0].emit('error', { type: 'negotiation-failed' });
    });
    assert.equal(r.stage, 'link');
  });
  test('answered, but no address to try (a relay that refused the GM): still the link', () => {
    const r = join((peers, tick) => {
      peers[0].h.open('p0');
      peers[0].conns[0].peerConnection.remoteDescription = { type: 'answer' };
      tick(20000);
    });
    assert.equal(r.stage, 'link');
  });
  test('no table by that name', () => {
    const r = join((peers) => { peers[0].h.open('p0'); peers[0].h.error({ type: 'peer-unavailable', message: 'Could not connect to peer bnb-burrows' }); });
    assert.equal(r.stage, 'no-table');
    assert.match(r.msg, /No table called "burrows"/);
  });
  test('the table never answers', () => {
    const r = join((peers, tick) => { peers[0].h.open('p0'); tick(20000); });
    assert.equal(r.stage, 'no-answer');
    assert.match(r.msg, /did not answer/);
  });
  test('the connection server is never reached', () => {
    const r = join((peers, tick) => { tick(20000); });
    assert.equal(r.stage, 'broker');
    assert.match(r.msg, /connection server/);
  });
  test('Try again starts a fresh join', () => withPeers((peers) => {
    const pl = new (get('SyncManager'))({ mode: 'player' });
    pl.joinSession('burrows', 'pid', 'Ann');
    pl.lastError = 'x';
    assert.equal(pl.retryJoin(), true);
    assert.equal(peers.length, 2);
    assert.equal(peers[0].destroyed, true);
    assert.equal(pl.lastError, '');
    pl.destroy();
  }));
  test('the GM hears about a player whose link did not form', () => withPeers((peers) => H.withFakeTimers(({ tick }) => {
    const failed = [];
    const dm = new (get('SyncManager'))({ mode: 'dm', onLinkFailed: (x) => failed.push(x) });
    dm.hostSession('burrows');
    const mk = (peer, name) => ({ peer, metadata: { playerName: name }, open: false, h: {},
      on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); }, emit(ev) { (this.h[ev] || []).forEach(f => f()); }, send() {}, close() {} });
    const stuck = mk('p1', 'Ann'); const ok = mk('p2', 'Bo');
    peers[0].h.connection(stuck); peers[0].h.connection(ok);
    ok.open = true; ok.emit('open');
    tick(20000);
    assert.deepEqual(failed.map(f => f.playerName), ['Ann']);
    assert.match(get('hostLinkFailureMessage')('Ann'), /^Ann tried to join.*relay server in Settings, Connection/);
    dm.destroy();
  })));
});

describe('Test connection', () => {
  const fakeRTC = (events) => function RTC() {
    const pc = { closed: false, close() { pc.closed = true; }, createDataChannel() {},
      createOffer: async () => ({}), setLocalDescription: async () => { setImmediate(() => events(pc)); } };
    return pc;
  };
  const cfg = () => get('buildIceConfig')(SERVER);
  test('a relay candidate: the relay works', async () => {
    const r = await get('testRelayConfig')(cfg(), { RTC: fakeRTC((pc) => pc.onicecandidate({ candidate: { type: 'relay', address: '203.0.113.5', candidate: 'candidate:1 1 udp 1 203.0.113.5 5000 typ relay' } })) });
    assert.equal(r.ok, true);
    assert.match(r.detail, /relay address/);
  });
  test('a refused login: says so', async () => {
    const r = await get('testRelayConfig')(cfg(), { RTC: fakeRTC((pc) => { pc.onicecandidateerror({ errorCode: 401 }); pc.onicecandidate({ candidate: null }); }) });
    assert.equal(r.ok, false);
    assert.match(r.detail, /refused the login/);
  });
  test('an unreachable relay: says so', async () => {
    const r = await get('testRelayConfig')(cfg(), { RTC: fakeRTC((pc) => { pc.onicecandidateerror({ errorCode: 701 }); pc.onicecandidate({ candidate: null }); }) });
    assert.match(r.detail, /could not be reached/);
  });
  test('nothing to test without a relay', async () => {
    const r = await get('testRelayConfig')(get('buildIceConfig')({ mode: 'none' }));
    assert.equal(r.ok, false);
    assert.match(r.detail, /No relay server is set/);
  });
});

describe('The door: Settings, Connection', () => {
  const textOf = (tree) => JSON.stringify(tree.toJSON());
  test('Settings has a Connection tab with the relay section and its Test button', () => {
    const tree = H.renderTree(get('SettingsModal'), { settings: {}, onChange() {}, onClose() {}, mode: 'dm', initialTab: 'connection' });
    const t = textOf(tree);
    assert.match(t, /Relay \(TURN\) server/);
    assert.match(t, /Test connection/);
    tree.unmount();
  });
  test('saving server details stores them; Test connection reports the result', async () => {
    let tested = null;
    const tree = H.renderTree(get('RelaySettingsSection'), { mode: 'dm', testImpl: async (c) => { tested = c; return { ok: true, ms: 5, detail: 'Got a relay address.' }; } });
    const radio = (label) => tree.root.findAll(n => n.type === 'label' && n.props.className === 'relay-mode')
      .find(l => l.findByType('span').props.children === label).findByType('input');
    assert.equal(radio('Built-in free relay').props.checked, true, 'the no-account relay is the default');
    H.act(() => radio('Server details').props.onChange());
    const field = (label) => tree.root.findAll(n => n.type === 'label' && n.props.className === 'relay-field')
      .find(l => l.findByType('span').props.children === label).findByType(label === 'Relay URLs, one per line' ? 'textarea' : 'input');
    H.act(() => field('Relay URLs, one per line').props.onChange({ target: { value: SERVER.urls } }));
    H.act(() => field('Username').props.onChange({ target: { value: 'gm' } }));
    H.act(() => field('Credential').props.onChange({ target: { value: 's3cret' } }));
    const btn = (txt) => tree.root.findAll(n => n.type === 'button').find(b => [].concat(b.props.children).join('').includes(txt));
    H.act(() => btn('Save').props.onClick());
    assert.equal(get('loadRelaySettings')().username, 'gm');
    let p;
    H.act(() => { p = btn('Test connection').props.onClick(); });
    await p; await flush();
    H.act(() => {});
    assert.equal(turnEntries(tested).length, 1);
    assert.match(textOf(tree), /Got a relay address/);
    tree.unmount();
    H.sandbox.localStorage.removeItem('plagues-call.relay.v1');
  });
});

// ============================================================================
// v26.113: THE BUILT-IN PUBLIC RELAY, NO ACCOUNT (CONTRACT 11ne)
// Players must be able to join with no account of any kind, as they did for a
// year. The default relay is Metered's published shared-secret relay, its
// login made in the browser by the standard TURN REST scheme.
// ============================================================================
const nodeCrypto = require('crypto');
const nodeHmac = (secret, text) => nodeCrypto.createHmac('sha1', secret).update(text).digest('base64');

describe('The built-in relay needs no account', () => {
  test('with nothing saved, the relay is the built-in one', () => {
    H.sandbox.localStorage.removeItem('plagues-call.relay.v1');
    assert.equal(get('loadRelaySettings')().mode, 'public');
    assert.equal(get('normalizeRelaySettings')({}).mode, 'public');
    assert.equal(get('normalizeRelaySettings')({ mode: 'none' }).mode, 'none', 'a GM who chose no relay keeps that');
  });
  test('its login is the TURN REST scheme: expiry:name, and HMAC-SHA1 of it under the secret', () => {
    const nowMs = Date.UTC(2026, 11, 7, 12, 0, 0);
    const login = get('sharedSecretCredential')('openrelayprojectsecret', { nowMs, ttlSeconds: 3600 });
    assert.equal(login.username, `${nowMs / 1000 + 3600}:bnb`);
    assert.equal(login.credential, nodeHmac('openrelayprojectsecret', login.username));
  });
  test('the in-page HMAC-SHA1 matches the standard one (RFC 2202 vectors and odd inputs)', () => {
    const h = get('hmacSha1Base64');
    const b64 = (hex) => Buffer.from(hex, 'hex').toString('base64');
    assert.equal(h('Jefe', 'what do ya want for nothing?'), b64('effcdf6ae5eb2fa2d27416d5f184df9c259a7c79'), 'RFC 2202 case 2');
    assert.equal(h('', ''), nodeHmac('', ''));
    assert.equal(h('k'.repeat(80), 'a long key is hashed first'), nodeHmac('k'.repeat(80), 'a long key is hashed first'));
    assert.equal(h('openrelayprojectsecret', 'x'.repeat(200)), nodeHmac('openrelayprojectsecret', 'x'.repeat(200)), 'several blocks');
    assert.equal(h('sécret', '1765113600:bnb ✓'), nodeHmac('sécret', '1765113600:bnb ✓'), 'UTF-8');
  });
  test('the config carries the relay with a login valid for a week, made in the same tick', () => {
    const t0 = Math.floor(Date.now() / 1000);
    const config = get('buildIceConfig')({ mode: 'public' });
    const t = turnEntries(config);
    assert.equal(t.length, 1);
    assert.ok([...t[0].urls].every(u => /staticauth\.openrelay\.metered\.ca:(80|443)/.test(u)));
    assert.ok([...t[0].urls].some(u => /^turns:.*:443\?transport=tcp$/.test(u)), 'TLS on 443 for strict networks');
    const expiry = Number(t[0].username.split(':')[0]);
    assert.ok(expiry >= t0 + 7 * 24 * 3600 - 5 && expiry <= t0 + 7 * 24 * 3600 + 5);
    assert.equal(t[0].credential, nodeHmac('openrelayprojectsecret', t[0].username));
    assert.ok(config.iceServers.some(s => /^stun:/.test(s.urls)), 'STUN kept for direct links');
  });
  test('GM and player both start with it, so a player on a strict network needs nothing either', () => withPeers((peers) => {
    H.sandbox.localStorage.removeItem('plagues-call.relay.v1');
    const cfg = get('buildIceConfig')(get('loadRelaySettings')());
    const SM = get('SyncManager');
    const dm = new SM({ mode: 'dm', iceConfig: cfg }); dm.hostSession('room');
    const pl = new SM({ mode: 'player', iceConfig: cfg }); pl.joinSession('room', 'pid', 'Ann');
    for (const p of peers) assert.ok(turnEntries(p.opts.config).some(e => [].concat(e.urls).some(u => /staticauth/.test(u))));
    dm.destroy(); pl.destroy();
  }));
});

describe('A link that did not form is diagnosed in words', () => {
  test('what the browser offered, and why the relay gave nothing', () => {
    const d = get('linkDiagnosis');
    assert.match(d({ types: new Set(['host']), relaySet: true, errors: [{ code: 701 }] }),
      /offered: this device\. It could not learn its public address.*relay gave no address: The relay could not be reached/);
    assert.match(d({ types: new Set(['host', 'srflx']), relaySet: true, errors: [{ code: 401 }] }), /your public address.*refused the login/);
    assert.match(d({ types: new Set(['host', 'srflx']), relaySet: false }), /No relay is set/);
    assert.doesNotMatch(d({ types: new Set(['host', 'srflx', 'relay']), relaySet: true }), /relay gave no address/);
  });
  test('the player\'s failed join records it from the link\'s own candidates', () => withPeers((peers) => H.withFakeTimers(({ tick }) => {
    const pl = new (get('SyncManager'))({ mode: 'player', iceConfig: get('buildIceConfig')(SERVER) });
    const listeners = {};
    const real = peers.length;
    pl.joinSession('burrows', 'pid', 'Ann');
    const p = peers[real];
    const origConnect = p.connect;
    p.connect = (to, o) => { const c = origConnect(to, o); c.peerConnection.addEventListener = (ev, fn) => { listeners[ev] = fn; }; return c; };
    p.h.open('p0');
    listeners.icecandidate({ candidate: { type: 'host' } });
    listeners.icecandidate({ candidate: { candidate: 'candidate:2 1 udp 1 198.51.100.4 5000 typ srflx raddr 0.0.0.0' } });
    listeners.icecandidateerror({ errorCode: 401, url: 'turn:relay.example.com:3478' });
    p.conns[0].peerConnection.remoteDescription = { type: 'answer' };
    tick(20000);
    assert.equal(pl.lastFailure, 'link');
    assert.match(pl.lastDetail, /this device, your public address\. The relay gave no address: The relay refused the login/);
    pl.destroy();
  })));
});

