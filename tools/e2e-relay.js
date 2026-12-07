// ============================================================================
// Two real browsers joined through a relay (TURN) only (v26.112, CONTRACT 11nd)
// ----------------------------------------------------------------------------
// A GM page and a player page, a local PeerJS signalling server, and a local
// TURN server. The GM sets the relay through Settings, Connection (the door a
// GM uses), presses Test connection, ticks "Always use the relay", and hosts.
// The player joins. Each side's chosen link is read from WebRTC's own stats,
// so a pass means the game link really ran through the relay.
//
//   mkdir /tmp/e2e && cd /tmp/e2e && npm i playwright@1.56.0 peer@1.0.2 express@4 node-turn@0.0.6
//   cp <this file> /tmp/e2e/relay.js
//   node relay.js /path/to/Burrows_and_Badgers
//
// Scenarios, by environment variable:
//   (none)          only the GM has a relay; the player has none (the normal case)
//   PLAYER_RELAY=1  the player also has the relay and also forces it
//   BADCRED=1       the GM's credential is wrong: Test connection must say the
//                   login was refused, the join must fail, and both sides must
//                   say why (no endless "Connecting")
//   PUBLIC=1        the built-in no-account relay (v26.113, 11ne): the GM keeps
//                   the default "Built-in free relay" and only ticks "Always
//                   use the relay"; the local TURN server stands in for the
//                   public one on port 80 and checks each login the way
//                   coturn's use-auth-secret does (HMAC-SHA1 of "expiry:name"
//                   under the shared secret, expiry in the future)
//   PUBLIC=1 BADSECRET=1  the same, with the server holding another secret:
//                   Test connection must say the login was refused
//   SHOTS=<dir>     also save screenshots there
// Each check prints PASS or FAIL; any FAIL exits 1.
// Not part of `npm test`: it needs a browser and the packages above.
// ============================================================================
const { chromium } = require('playwright');
const { ExpressPeerServer } = require('peer');
const Turn = require('node-turn');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.argv[2];
// The relay listens on this machine's network address, not 127.0.0.1: a
// player's host address is not loopback, and the relay must reach it.
const RELAY_HOST = process.env.RELAY_HOST || Object.values(require('os').networkInterfaces()).flat()
  .find(a => a && a.family === 'IPv4' && !a.internal)?.address || '127.0.0.1';
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.svg') ? 'image/svg+xml' : 'text/html' }); res.end(d); });
}).listen(8099, '127.0.0.1');
const express = require('express'); const app = express(); const psrv = app.listen(9099, '127.0.0.1'); app.use('/', ExpressPeerServer(psrv, { path: '/' }));
// PUBLIC: a use-auth-secret check. The server knows no users, only the secret;
// a login is accepted when its credential is the HMAC of its name and the
// expiry in that name has not passed.
const SECRET = process.env.BADSECRET ? 'not-the-published-secret' : 'openrelayprojectsecret';
const sharedSecretLogins = [];
const sharedSecretUsers = new Proxy({}, { get(_, user) {
  if (typeof user !== 'string') return undefined;
  const m = /^(\d+):/.exec(user);
  if (!m || Number(m[1]) < Date.now() / 1000) return undefined;
  if (!sharedSecretLogins.includes(user)) sharedSecretLogins.push(user);
  return require('crypto').createHmac('sha1', SECRET).update(user).digest('base64');
} });
const turn = new Turn(process.env.PUBLIC
  ? { authMech: 'long-term', credentials: sharedSecretUsers, realm: 'openrelay', listeningPort: 80, listeningIps: [RELAY_HOST], relayIps: [RELAY_HOST], debugLevel: 'OFF' }
  : { authMech: 'long-term', credentials: { bnb: 'relaypass' }, realm: 'bnb', listeningPort: 3478, listeningIps: [RELAY_HOST], relayIps: [RELAY_HOST], debugLevel: 'OFF' });
turn.start();
// Signalling goes to the local broker; the ICE config is the app's own.
const patch = `(() => { let real; Object.defineProperty(window, 'Peer', { configurable: true,
  get() { return real; },
  set(v) { real = class extends v { constructor(id, opts) { if (typeof id === 'object' && id) { opts = id; id = undefined; }
    super(id, { ...(opts || {}), host: '127.0.0.1', port: 9099, path: '/', secure: false }); } }; } });
  const R = window.RTCPeerConnection; window.__pcs = [];
  window.RTCPeerConnection = function (cfg) { const pc = new R(cfg); window.__pcs.push({ pc, cfg }); return pc; };
  window.RTCPeerConnection.prototype = R.prototype; })();`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, label, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? `  (${extra})` : ''}`); if (!ok) failed++; };
// The local candidate type of each open link's chosen pair, and its config.
const linkTypes = (page) => page.evaluate(async () => {
  const out = [];
  for (const { pc, cfg } of window.__pcs || []) {
    if (pc.connectionState !== 'connected') continue;
    const stats = await pc.getStats();
    let pair = null;
    stats.forEach(s => { if (s.type === 'transport' && s.selectedCandidatePairId) pair = stats.get(s.selectedCandidatePairId); });
    if (!pair) stats.forEach(s => { if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') pair = s; });
    const local = pair && stats.get(pair.localCandidateId); const remote = pair && stats.get(pair.remoteCandidateId);
    out.push({ local: local?.candidateType, remote: remote?.candidateType, policy: cfg?.iceTransportPolicy || 'all',
      turn: (cfg?.iceServers || []).some(s => [].concat(s.urls).some(u => /^turns?:/.test(u))) });
  }
  return out;
});
(async () => {
  // Without a reachable STUN server a browser offers only its host addresses,
  // which Chromium hides behind mDNS names that a TURN server cannot be given a
  // permission for. On a real network STUN supplies the public address; here
  // the host address is shown instead, which stands in for it.
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const dmCtx = await browser.newContext(); const plCtx = await browser.newContext();
  const dm = await dmCtx.newPage(); const pl = await plCtx.newPage();
  const logs = { dm: [], pl: [] };
  dm.on('console', m => logs.dm.push(m.text())); pl.on('console', m => logs.pl.push(m.text()));
  dm.on('pageerror', e => logs.dm.push('PAGEERROR ' + e.message)); pl.on('pageerror', e => logs.pl.push('PAGEERROR ' + e.message));
  await dm.addInitScript(patch); await pl.addInitScript(patch);
  await dm.goto('http://127.0.0.1:8099/');
  await dm.waitForFunction(() => typeof persistSessionToIDB === 'function');
  await pl.goto('http://127.0.0.1:8099/');
  await pl.waitForFunction(() => typeof getOrCreatePlayerId === 'function');
  const pid = await pl.evaluate(() => getOrCreatePlayerId());
  await dm.evaluate(async ({ pid }) => {
    const s = migrateState(makeDefaultState());
    s.entities = { pc: { id: 'pc', type: 'PC', name: 'Wren', faction: 'party', conditions: [], hp: { current: 10, max: 10 }, level: 1, class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 }, items: [], weapons: [], spellbook: [] } };
    s.entityOrder = ['pc'];
    s.table = { ...(s.table || {}), configured: true };
    s.tokens = { tok_pc: { id: 'tok_pc', entityId: 'pc', mapId: s.currentMapId, x: 300, y: 300, visible: true } };
    s.claims = { old_peer: { pc: 'pc', familiars: [], playerName: 'Ann', playerId: pid } };
    await persistSessionToIDB(s);
  }, { pid });
  await dm.reload();
  // PUBLIC: the built-in relay's host is this machine's stand-in
  const pointPublicRelay = (page) => page.evaluate((h) => { PUBLIC_RELAY.host = h; }, RELAY_HOST);
  if (process.env.PUBLIC) { await dm.waitForFunction(() => typeof PUBLIC_RELAY === 'object'); await pointPublicRelay(dm); }
  await dm.fill('input[type=password]', 'Hellfire');
  await dm.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
  await dm.click('text=Open the Session');
  await sleep(2500);

  // The GM sets the relay through Settings, Connection.
  const relayUrls = `turn:${RELAY_HOST}:3478?transport=udp\nturn:${RELAY_HOST}:3478?transport=tcp`;
  await dm.click('button[aria-label="Settings"]');
  await dm.click('text=🔌 Connection');
  if (process.env.PUBLIC) {
    check(await dm.isChecked('label:has-text("Built-in free relay") input'), 'the built-in no-account relay is the default');
  } else {
    await dm.click('text=Server details');
    await dm.fill('.relay-field textarea', relayUrls);
    await dm.fill('.relay-field input[type=text]', 'bnb');
    await dm.fill('.relay-field input[type=password]', process.env.BADCRED ? 'wrong' : 'relaypass');
  }
  await dm.check('label:has-text("Always use the relay") input');
  await dm.click('.relay-actions button:has-text("Save")');
  await dm.click('.relay-actions button:has-text("Test connection")');
  await dm.waitForSelector('.relay-result', { timeout: 15000 }).catch(() => {});
  const testText = (await dm.textContent('.relay-result').catch(() => '')) || '';
  if (process.env.BADSECRET) check(/refused the login|No relay address/.test(testText), 'Test connection reports the refused login', testText.trim());
  else if (process.env.BADCRED) check(/refused the login|No relay address/.test(testText), 'Test connection reports a bad login', testText.trim());
  else check(/relay address/.test(testText) && testText.includes('✓'), 'Test connection got a relay address', testText.trim() || 'no result shown');
  if (process.env.SHOTS) await dm.screenshot({ path: path.join(process.env.SHOTS, `gm-connection${process.env.BADCRED ? '-badcred' : ''}.png`) });
  const stored = await dm.evaluate(() => localStorage.getItem('plagues-call.relay.v1') || '');
  check(stored.includes('"forceRelay":true'), 'the relay is saved on the GM device');
  await dm.click('.modal .close-x');

  if (process.env.BADSECRET) {
    await browser.close(); srv.close(); psrv.close(); turn.stop();
    process.exit(failed ? 1 : 0);
  }
  if (process.env.PUBLIC) { await pl.waitForFunction(() => typeof PUBLIC_RELAY === 'object'); await pointPublicRelay(pl); }
  // Without PUBLIC or PLAYER_RELAY the player has no relay at all, which is
  // what proves the GM's relay alone is enough
  if (!process.env.PUBLIC && !process.env.PLAYER_RELAY) await pl.evaluate(() => saveRelaySettings({ mode: 'none' }));
  if (process.env.PLAYER_RELAY) {
    await pl.evaluate((urls) => saveRelaySettings({ mode: 'server', urls, username: 'bnb', credential: 'relaypass', forceRelay: true }), relayUrls);
  }
  await pl.click('text=⌂ Player');
  await pl.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
  await pl.fill('input[placeholder="e.g. Elara"]', 'Ann');
  await pl.click('text=Join the Table');

  if (process.env.BADCRED) {
    await sleep(23000);
    if (process.env.SHOTS) { await pl.screenshot({ path: path.join(process.env.SHOTS, 'player-join-failed.png') }); await dm.screenshot({ path: path.join(process.env.SHOTS, 'gm-player-could-not-join.png') }); }
    const banner = (await pl.textContent('.forced-view-banner').catch(() => '')) || '';
    check(/could not form a link/.test(banner), 'the player is told why', banner.trim().slice(0, 140));
    check(await pl.isVisible('text=Try again'), 'the player is offered Try again');
    const dmToasts = (await dm.textContent('body')) || '';
    check(/tried to join, but no link could form/.test(dmToasts), 'the GM is told a player could not get in');
  } else {
    await sleep(7000);
    const dot = await pl.getAttribute('.conn-dot', 'class');
    check(/live/.test(dot || ''), 'the player is live', dot);
    check(await pl.isVisible('text=Wren'), 'the player sees the table');
    const peers = (await dm.textContent('body')).match(/(\d+) players?/);
    check(peers && peers[1] === '1', 'the GM counts the player', peers?.[0]);
    const d = await linkTypes(dm); const p = await linkTypes(pl);
    console.log('GM links', JSON.stringify(d)); console.log('player links', JSON.stringify(p));
    check(d.length === 1 && d[0].policy === 'relay' && d[0].local === 'relay', 'the GM end of the link is the relay');
    check(p.length === 1 && p[0].remote === 'relay', 'the player reaches the GM through the relay');
    if (process.env.PLAYER_RELAY) check(p[0].local === 'relay', 'the player end is the relay too');
    else if (process.env.PUBLIC) check(p.length === 1 && p[0].turn, 'the player has the built-in relay too, with nothing entered');
    else check(p.length === 1 && !p[0].turn, 'the player needed no relay details');
    if (process.env.PUBLIC) check(sharedSecretLogins.length > 0, 'the relay accepted a shared-secret login', sharedSecretLogins.slice(0, 2).join(', '));
    // the relay details never travel: the player's state holds no trace of them
    const plState = await pl.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(Object.keys(window)));
    check(process.env.PLAYER_RELAY || !plState.includes('relaypass'), 'the player never received the credential');
  }
  const errs = [...logs.dm, ...logs.pl].filter(l => /PAGEERROR/.test(l));
  check(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close(); psrv.close(); turn.stop();
  process.exit(failed ? 1 : 0);
})().catch(async (e) => { console.error(e); process.exit(1); });
