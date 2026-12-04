// ============================================================================
// Two real browsers at one table (v26.86, CONTRACT 11mc)
// ----------------------------------------------------------------------------
// A GM page and a player page, a local PeerJS signalling server, real WebRTC.
// It seeds the GM's saved session with one PC and its token, joins the player,
// drags the token on the player's map and prints where both screens draw it.
//
//   mkdir /tmp/e2e && cd /tmp/e2e && npm i playwright@1.56.0 peer@1.0.2 express@4
//   cp <this file> /tmp/e2e/run.js
//   node run.js /path/to/Burrows_and_Badgers
//
// Scenarios, by environment variable:
//   COMBAT=1    the PC's turn in initiative
//   FRESH=1     the player claims the PC from the claim screen
//   APPROVE=1   the GM must accept the join request (use with FRESH=1)
//   DMRELOAD=1  the GM reloads mid-session; the player must come back by itself
//   PLRELOAD=1  the player reloads mid-session
//   DMGONE=1    the GM's tab dies; the player must notice and refuse to fake moves
//   DMBACK=1    as DMGONE, then the GM returns and the player's move gets through
//   FEATURES=1  the sheet's Features, Traits and Inventory text fields are filled in,
//               and a goblin stands GOBX px across (default 250: beside the PC) (11md)
//   LETGO=1     the GM lets the PC go when the move provokes an opportunity attack
// Not part of `npm test`: it needs a browser and the packages above.
// ============================================================================
const { chromium } = require('playwright');
const { ExpressPeerServer } = require('peer');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.argv[2];
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html' }); res.end(d); });
}).listen(8099, '127.0.0.1');
const express = require('express'); const app = express(); const psrv = app.listen(9099, '127.0.0.1'); app.use('/', ExpressPeerServer(psrv, { path: '/' }));
const patch = `(() => { let real; Object.defineProperty(window, 'Peer', { configurable: true,
  get() { return real; },
  set(v) { real = class extends v { constructor(id, opts) { if (typeof id === 'object' && id) { opts = id; id = undefined; }
    super(id, { ...(opts || {}), host: '127.0.0.1', port: 9099, path: '/', secure: false, config: { iceServers: [] } }); } }; } }); })();`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] }).catch(() => chromium.launch());
  const dmCtx = await browser.newContext(); const plCtx = await browser.newContext();
  const dm = await dmCtx.newPage(); const pl = await plCtx.newPage();
  const logs = { dm: [], pl: [] };
  dm.on('console', m => logs.dm.push(m.text())); pl.on('console', m => logs.pl.push(m.text()));
  dm.on('pageerror', e => logs.dm.push('PAGEERROR ' + e.message)); pl.on('pageerror', e => logs.pl.push('PAGEERROR ' + e.message));
  await dm.addInitScript(patch); await pl.addInitScript(patch);
  await pl.addInitScript(() => { try { localStorage.setItem('__pid_probe', '1'); } catch {} });
  // seed the DM's saved session: a PC with a token, claimed by the player's stable id
  await dm.goto('http://127.0.0.1:8099/');
  await dm.waitForFunction(() => typeof persistSessionToIDB === 'function');
  await pl.goto('http://127.0.0.1:8099/');
  await pl.waitForFunction(() => typeof getOrCreatePlayerId === 'function');
  const pid = await pl.evaluate(() => getOrCreatePlayerId());
  await dm.evaluate(async ({ pid, opts, gobx }) => {
    const s = migrateState(makeDefaultState());
    const map = s.currentMapId;
    s.entities = { pc: { id: 'pc', type: 'PC', name: 'Wren', faction: 'party', conditions: [], hp: { current: 10, max: 10 }, level: 1, class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, speeds: { walk: 30 }, items: [], weapons: [], spellbook: [], ...(opts.features ? { features: 'Sneak Attack 1d6. Darkvision 60 ft.', traits: 'Brave', inventory: 'rope' } : {}) } };
    s.entityOrder = ['pc'];
    if (opts.features) {   // an enemy beside the PC, so leaving its reach is checked
      s.entities.gob = { id: 'gob', type: 'Monster', name: 'Goblin', faction: 'goblins', conditions: [], hp: { current: 7, max: 7 }, stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 }, speeds: { walk: 30 }, items: [], weapons: [], spellbook: [] };
      s.entityOrder.push('gob');
    }
    s.tokens = { tok_pc: { id: 'tok_pc', entityId: 'pc', mapId: map, x: 300, y: 300, visible: true } };
    if (opts.features) s.tokens.tok_gob = { id: 'tok_gob', entityId: 'gob', mapId: map, x: gobx, y: 300, visible: true };
    if (opts.combat) s.initiative = { active: true, round: 1, turn: 0, entries: [{ entityId: 'pc', initiative: 12 }] };
    s.claims = opts.fresh ? {} : { old_peer: { pc: 'pc', familiars: [], playerName: 'Ann', playerId: pid } };
    await persistSessionToIDB(s);
    if (opts.approve) localStorage.setItem('plagues-call.settings.v2', JSON.stringify({ approveNewPlayers: true }));
  }, { pid, opts: { combat: !!process.env.COMBAT, fresh: !!process.env.FRESH, approve: !!process.env.APPROVE, features: !!process.env.FEATURES }, gobx: Number(process.env.GOBX || 250) });
  await dm.reload();
  await dm.fill('input[type=password]', 'Hellfire');
  await dm.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
  await dm.click('text=Open the Session');
  await sleep(3000);
  await pl.click('text=⌂ Player');
  await pl.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
  await pl.fill('input[placeholder="e.g. Elara"]', 'Ann');
  await pl.click('text=Join the Table');
  await sleep(6000);
  if (process.env.APPROVE) {
    const acc = await dm.$$('button');
    let ok = false;
    for (const b of acc) { const t = (await b.innerText().catch(() => '')) || ''; if (/^\s*(Accept|Admit)/.test(t)) { await b.click(); ok = true; break; } }
    console.log('dm accepted', ok);
    await sleep(4000);
  }
  if (process.env.FRESH) {
    const btns = await pl.$$('button, [role=button]');
    let clicked = false;
    for (const b of btns) { const t = (await b.innerText().catch(() => '')) || ''; if (/Wren/.test(t)) { await b.click(); clicked = true; break; } }
    console.log('claim clicked', clicked);
    await sleep(4000);
  }
  const tokPos = async (page) => page.evaluate(() => { const el = document.querySelector('[data-tok="tok_pc"]'); return el ? { left: el.style.left, top: el.style.top } : null; });
  console.log('before  dm', await tokPos(dm), 'pl', await tokPos(pl));
  // drag the token on the player's map
  const el = await pl.$('[data-tok="tok_pc"]');
  if (!el) { console.log('player has no token element'); }
  else {
    const b = await el.boundingBox();
    await pl.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await pl.mouse.down();
    for (let i = 1; i <= 10; i++) await pl.mouse.move(b.x + b.width / 2 + i * 8, b.y + b.height / 2 + i * 4);
    await pl.mouse.up();
  }
  await sleep(4000);
  console.log('after   dm', await tokPos(dm), 'pl', await tokPos(pl));
  console.log('dm sees', (await dm.innerText('body')).match(/opportunity[^\n]*/i)?.[0] || '-', '| pl sees', (await pl.innerText('body')).match(/opportunity attack[^\n]*|waiting[^\n]*|could not[^\n]*/i)?.[0] || '-');
  if (process.env.LETGO) {
    await dm.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Let them go')?.click());
    await sleep(3000);
    console.log('after let go  dm', await tokPos(dm), 'pl', await tokPos(pl));
  }
  const drag = async (page, dx, dy) => {
    const e2 = await page.$('[data-tok="tok_pc"]');
    if (!e2) { console.log('no token element'); return; }
    const b = await e2.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + b.width / 2 + i * dx, b.y + b.height / 2 + i * dy);
    await page.mouse.up();
  };
  if (process.env.DMRELOAD) {
    await dm.reload();
    await sleep(1500);
    if (await dm.$('input[type=password]')) {
      await dm.fill('input[type=password]', 'Hellfire');
      await dm.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
      await dm.click('text=Open the Session');
    }
    await sleep(12000);
    console.log('pl status text', (await pl.innerText('body')).match(/offline|reconnect[^\n]*|connected/gi)?.slice(0, 5));
    console.log('after dm reload  dm', await tokPos(dm), 'pl', await tokPos(pl));
    await drag(pl, -6, 0);
    await sleep(4000);
    console.log('after 2nd drag  dm', await tokPos(dm), 'pl', await tokPos(pl));
  }
  if (process.env.DMGONE) {
    await dm.close();
    await sleep(8000);
    console.log('pl status text', (await pl.innerText('body')).match(/reconnecting[^\n]*|Offline|Connection lost[^\n]*/gi)?.slice(0, 3));
    await drag(pl, -6, 0);
    for (let i = 0; i < 6; i++) { await sleep(5000); console.log(i, 'pl', await tokPos(pl), (await pl.innerText('body')).match(/reconnecting|Offline|Connection lost|Not connected|did not|waiting[^\n]*/gi)); }
    console.log('pl after offline drag', await tokPos(pl), 'toasts', (await pl.innerText('body')).match(/Not connected[^\n]*/g));
  }
  if (process.env.DMBACK) {
    await dm.close();
    await sleep(22000);
    console.log('status', (await pl.innerText('body')).match(/reconnecting[^\n]*/i)?.[0]);
    await drag(pl, -6, 0);
    await sleep(800);
    console.log('drag while down: pl', await tokPos(pl), 'toast', (await pl.innerText('body')).match(/Not connected[^\n]*/)?.[0]);
    const dm2 = await dmCtx.newPage(); dm2.on('console', m => logs.dm.push('DM2 ' + m.text())); await dm2.addInitScript(patch);
    await dm2.goto('http://127.0.0.1:8099/');
    await sleep(1500);
    if (await dm2.$('input[type=password]')) {
      await dm2.fill('input[type=password]', 'Hellfire');
      await dm2.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
      await dm2.click('text=Open the Session');
    }
    await sleep(45000);
    console.log('dm2 status', (await dm2.innerText('body')).match(/Could not[^\n]*|LIVE|live|error[^\n]*/i)?.[0]); console.log('back: dm', await tokPos(dm2), 'pl', await tokPos(pl), 'status', (await pl.innerText('body')).match(/reconnecting|Offline/i)?.[0] || 'live');
    await drag(pl, 0, 6);
    await sleep(4000);
    console.log('after drag: dm', await tokPos(dm2), 'pl', await tokPos(pl));
    console.log('DM2:', logs.dm.filter(t => /^DM2/.test(t) && /peer|Peer|error|ERR|unavail|ID/i.test(t)).slice(-8).join('\n'));
    console.log('PL:', logs.pl.filter(t => /peer|Peer|error|ERR|unavail|Could/i.test(t)).slice(-8).join('\n'));
  }
  if (process.env.PLRELOAD) {
    await pl.reload();
    await sleep(1500);
    if (await pl.$('input[placeholder="e.g. Elara"]')) {
      await pl.click('text=⌂ Player');
      await pl.fill('input[placeholder="e.g. curse-of-strahd"]', 'e2eroom');
      await pl.fill('input[placeholder="e.g. Elara"]', 'Ann');
      await pl.click('text=Join the Table');
    }
    await sleep(6000);
    console.log('after pl reload  dm', await tokPos(dm), 'pl', await tokPos(pl));
    await drag(pl, -6, 0);
    await sleep(4000);
    console.log('after 2nd drag  dm', await tokPos(dm), 'pl', await tokPos(pl));
  }
  const pick = (arr) => arr.filter(t => /intent|REJECT|drag end|error|Error|admit|hello|plagues-call\] (move|player)/i.test(t)).slice(-25);
  
  console.log('--- PL log'); console.log(pick(logs.pl).join('\n'));
  await browser.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
