# Burrows & Badgers

A single-page **virtual tabletop** for D&D 5e (2014 SRD rules) and other tabletop RPGs.
Static web app, **no backend** - the DM and players sync peer-to-peer over
WebRTC (PeerJS). Deploys to GitHub Pages in minutes.

*Internally codenamed **The Plague's Call** (storage keys & comments use
`plagues-call.*`); originally Shadowquill.*

> **Developing it?** See **[CONTRACT.md](CONTRACT.md)** for the architecture,
> the DM↔player data contract, the action catalog, and the `TUNING` knobs.
>
> **Which rules are automated?** See **[RULES-MATRIX.md](RULES-MATRIX.md)** - a
> traceability matrix covering 24 rules areas, each recording the implemented
> behaviour, source module, automated tests, what stays manual, known
> limitations, and how a GM overrides it.

---


## Deploying

Static hosting, no build step. **`vendor/` and `.nojekyll` must reach the
server** - dragging files onto a web uploader skips folders and hides dotfiles,
which produces `React is not defined` and three 404s. See
[DEPLOY.md](DEPLOY.md).

## What the rules engine does - and does not - automate

This is a **2014 (5th edition) rules engine**, not a rules-enforcing straitjacket.
The short version:

**Automated.** Ability checks, saving throws and attacks all resolve through one
d20 service, so conditions, exhaustion, armour proficiency, magic items and
class features compose without any of them knowing about each other. Damage and
healing run through one HP pipeline with resistance, vulnerability and immunity.
All 14 conditions plus 6 exhaustion levels are data-driven. AC uses seven
mutually exclusive formulas. Spell slots, Pact Magic, multiclassing, character
progression for all 12 classes, monster stat blocks, vision and lighting, and
the environmental subsystems are all modelled and tested.

**Deliberately manual.** The GM decides *when* things happen. Nothing watches a
clock to demand an hourly heat save, nothing auto-rolls death saves at the start
of a turn, and legendary and lair actions are offered rather than taken. Whether
a Perception check depends on sight, whether an effect is magical, and whether
an NPC is "named" for death-save purposes are all caller decisions.

**Always overridable.** An explicit value beats a derived one, everywhere. A
monster's printed save total replaces the calculation; `acOverride` beats every
AC formula; `attacksPerAction` beats Multiattack and Extra Attack; every
environmental subsystem has an on/off switch in the Environment tab.

**Known gaps** are listed per area in the matrix and collected in
[INTEGRATION-GATE-REPORT.md](INTEGRATION-GATE-REPORT.md). The honest summary:
46 of the SRD's spells are modelled, spells-known tables are not, a handful of
class features are recorded but inert, and some computed rules (underwater
combat, standalone map light sources) are not yet consulted by the paths that
would use them.

---

## Features

**Table & maps**
- Dual-mode interface: an authoritative **DM** view and a restricted **Player** view.
- Battle maps with grid, pan/zoom, per-map viewport memory, and breadcrumb navigation.
- Day↔night scalar with darkvision, light radius, and flickering flame sources.
- Shared freehand **drawings**, **hazard** zones, and movement **block zones**.

**Cast & combat**
- Full D&D 5e entities (PC / NPC / Monster / Familiar / Object / Label) with stat
  blocks, ability scores, conditions, money, inventory, and a tabbed character sheet.
- **Bestiary carousel** (left sidebar, next to Roster) with search and faceted filters (World / Kind / Type /
  Habitat) across a large built-in compendium - D&D, Plague's Call, and the full
  Burrows & Badgers compendium - plus homebrew inventory items.
- Standard token art: drop image files in `assets/tokens/` to auto-skin presets.
- Initiative tracker (auto-roll, hidden combatants), short/long rest, status
  conditions, token groups, and saveable encounter presets.

**Players**
- Claim an available PC - or **build a new one**: ability scores auto-rolled
  (4d6, drop lowest), level 1, and class-based starting HP.
- Self-service sheet (HP, conditions, whitelisted fields), a party sidebar, and a
  revealed-monsters panel that shows narrative HP labels, never exact numbers.
- Private per-viewer **reminder pins** (adjustable size + colour).

**Communication**
- Collapsible **chat**, synced to the table. Players speak as their character; the
  DM can speak as any token or custom name and **/whisper** a single player.
- Shared **dice roller** and a **soundboard** (DM uploads audio to play for all).

**DM controls & polish**
- Reveal/hide tokens, push players to a map, set each player's UI **theme**, and
  obfuscate monster HP.
- 8 UI themes, full-session JSON export/import, IndexedDB persistence,
  mobile-friendly layout, dark-fantasy aesthetic.

---

## Deploy to GitHub Pages

1. Install the build tools once, then build the bundle after editing `app.js`:
   ```sh
   npm install       # pulls @babel/core + @babel/preset-react (dev-only)
   npm run build     # regenerates app.compiled.js  (same as ./build.sh)
   ```
   `npm install` also marks `build.sh` executable, so `./build.sh` works too.
   The build needs Node `^22.18.0` or `>=24.11.0` (the `engines` field in
   `package.json`; `tools/check-engines.js` enforces it).
2. Put **all of these** in the repo root, with the folder structure intact
   (this is the whole served app; [DEPLOY.md](DEPLOY.md) lists every file):
   - **`index.html`**
   - **`app.compiled.js`**  (the app bundle)
   - **`rulesets.js`**  (the 2014 and 2024 rulesets, loaded first)
   - **`spell-schema.js`**  (the spell record, loaded before the data)
   - **`game-data.js`**  (bestiary, token presets, spells)
   - **`styles.css`**
   - the **`vendor/`** folder: React 18.2.0, ReactDOM 18.2.0 and PeerJS 1.5.4.
     These are served from your own site, not from a CDN (since v17.1), so the
     app starts with **no** script fetched from a third party.
   - the **`assets/`** folder (the favicon and the bundled token art)
   - the **`.nojekyll`** file (already included)

   `app.js`, `build.sh`, `package.json`, `tests/`, `tools/` and the docs are
   development sources and do not need to be served.
3. **Settings → Pages → Deploy from a branch → `main` / root.**

No server, no runtime bundler. `.nojekyll` stops Jekyll from dropping `vendor/`
and `assets/`.

### What still comes from the internet

- **Fonts.** `index.html` loads Cinzel, Cormorant Garamond, Inter and JetBrains
  Mono from Google Fonts. Offline, or with that host blocked, the app works and
  falls back to system fonts.
- **Signalling.** PeerJS uses its free public broker to introduce the GM's
  browser and each player's. Google's public STUN servers tell each browser its
  public address.
- **Relay (optional).** When a direct link is blocked, the link can go
  through a relay (TURN) server of your own, set in **Settings, Connection**.
  None is built in. See below.

### Players cannot join: the relay (TURN) server

Most players connect straight to the GM's browser. A player whose router,
firewall, school or office network, or mobile carrier blocks that direct link
needs a relay server to carry it. Up to v26.111 the app used a shared public
relay login that its provider (Metered's Open Relay Project) has since
retired; v26.112 left the relay to each table, which needed an account.

v26.113 built in a second shared relay that needed no account
(`staticauth.openrelay.metered.ca`); its host name stopped resolving, and
v26.131 removed it. No relay is built in now. Players on their own devices
and ordinary home networks link to the GM directly and need none.

A join that fails says why, and below that what the player's browser found
(its own address, its public address, a relay address), which is what to
send when asking for help.

**GM and player on the same computer (or the same Wi-Fi).** Two browsers on
one Windows PC find each other by a local name (`....local`, mDNS), and they
cannot go out through the router and back in, which most home routers do not
allow. If Windows Firewall blocks mDNS, the join fails even though players on
other devices get in. To test on one PC, use a phone or a second device as
the player, or turn the firewall rules back on: **Windows Defender Firewall
with Advanced Security, Inbound Rules**, enable **Google Chrome (mDNS-In)**
and **Microsoft Edge (mDNS-In)** (Allow, for your network profile), then
restart the browsers.

**With your own relay, the GM's side is enough for almost every player.** The GM's
browser gets an address on the relay, and the player's browser only has to
send to it, which any network that lets a player browse the web normally
allows. A player needs the relay details too only on a network that blocks
everything except web browsing (strict offices, some schools): then the GM
sends those details privately and the player enters them in their own
**Settings, Connection**.

The details are kept in that browser only (`plagues-call.relay.v1` in local
storage). They are never in the repository, the saved session, its export, or
anything sent to another player.

**Your own relay, free account (Metered Open Relay, 20 GB a month free):**

1. Sign up at [metered.ca/tools/openrelay](https://www.metered.ca/tools/openrelay/)
   and create an app. Note its name and your API key.
2. In the app, as GM: **Settings, Connection, Provider credentials link**, and
   paste `https://<app name>.metered.live/api/v1/turn/credentials?apiKey=<API key>`.
   Or pick **Server details** and copy the TURN URLs, username and credential
   from the Metered dashboard.
3. Press **Save**, then **Test connection**. It should say "Got a relay
   address". Players already at the table stay connected; new joins use the
   relay.
4. To check that the relay really carries the game, tick **Always use the
   relay**, have a player join, and untick it afterwards.

A text game uses very little relay traffic; map images and sounds sent through
the relay count against the allowance.

**Self-hosted alternative:** run [coturn](https://github.com/coturn/coturn) on
any small server with a public address (open UDP and TCP 3478 and, for strict
networks, TLS on 443). A minimal `turnserver.conf`:

```
listening-port=3478
tls-listening-port=443
fingerprint
lt-cred-mech
user=bnb:choose-a-long-password
realm=your-domain.example
cert=/etc/letsencrypt/live/your-domain.example/fullchain.pem
pkey=/etc/letsencrypt/live/your-domain.example/privkey.pem
```

Then in **Settings, Connection, Server details** enter
`turn:your-domain.example:3478` and `turns:your-domain.example:443?transport=tcp`,
the username `bnb` and that password.

---

## Usage

**DM:** open the site → **Dungeon Master** tab → enter the passphrase → optional
room code → **Open the Session** → share the room code.

**Player:** same URL → **Player** tab → your name + the room code → join.

**Solo / prep:** **Local-only mode (no sync)** runs the app without peers.

During play the DM builds maps, creates and places entities, and reveals them;
players see only revealed tokens plus their own character.

---

## Configuration

- **DM passphrase** - edit the `DM_PASSWORD` constant near the top of `app.js`,
  then rebuild and redeploy. It's a client-side gate, **not real security** (the
  source is public); fine for a trusted group, not for public hosting.
- **Relay (TURN) server** - per device, in **Settings, Connection** (see
  "Players cannot join" above). Nothing to edit in the code.
- **PeerJS broker** - defaults to the free public cloud broker. To self-host,
  adjust the `new Peer(...)` calls in `app.js`
  (see [peerjs-server](https://github.com/peers/peerjs-server)).
- **Behavioural knobs** - timings and limits live in the `TUNING` object at the
  top of `app.js` (see CONTRACT.md).

---

## How sync works

The DM's browser is authoritative. Players connect over WebRTC and send **action
requests** (move my PC, claim, chat, …); the DM validates each against the
sender's identity, applies it, and broadcasts a **per-player filtered** state
back - each player only receives what they're allowed to see. Room codes map to
peer IDs via the `plagues-call-` prefix. Full protocol in CONTRACT.md.

**Limitations:** if the DM closes the tab, players must rejoin; multi-MB map
images sync slowly (keep maps light or host them externally); the public broker
occasionally rate-limits.

---

## Local testing

`file://` won't work (IndexedDB/WebRTC need a real origin). Serve statically:

```sh
python -m http.server 8080   # then open http://localhost:8080
```

### Automated security tests

Real, assertion-based tests (Node's built-in runner - no browser, no Playwright)
guard the player-facing serialization boundary and map-image transport:

```sh
npm test                 # rebuilds app.compiled.js, then runs tests/ with node --test
npm run test:security    # just the security suite
```

Every check is an explicit `assert`, so a failing invariant exits non-zero (usable
in CI). See `tests/README.md` for the full list of proven invariants and the
negative-control result.

---

## Tech stack

React 18 + ReactDOM (UMD globals, served from `vendor/`) · PeerJS 1.5.4 (WebRTC, served from `vendor/`) · IndexedDB (state + map
images) with `localStorage` for auth/settings · pure CSS with custom-property
theming. JSX is pre-compiled by Babel (`./build.sh`) into `app.compiled.js`; the
browser loads the compiled bundle, never raw JSX. No bundler, no backend.

---

## Security notes

- The DM passphrase is a soft, client-side gate - not authentication.
- WebRTC traffic is encrypted in transit (DTLS); the signaling broker sees only
  connection metadata.
- State lives in each device's browser (IndexedDB); use Export/Import to back up.

---

## Version history

- **v7** - synced chat with whispers, a four-phase player character creator
  (DM-approved, animated stat & HP rolls), DM-approved sheet stat/level
  requests, combat movement ranges (max + remaining, enforced on a player's
  turn), class dropdown, per-map image layers (move/rotate/lock + DM-only),
  asset token images, DM-pushed player themes, bestiary carousel + World
  filters, homebrew inventory items, soundboard, token groups, IndexedDB.
- **v6** - shared drawings, hazard zones, durable storage, annotation overhaul.
- **v5** - worldbuilding + visibility overhaul, bestiary, block zones.
- **v3-v4** - *The Plague's Call* rebrand; themes, forced onboarding, day/night,
  vision/light, reminder pins, plus a stability + polish pass.
- **v2** - Shadowquill foundation: entities, claims, initiative.

---

## License

The code is MIT - do what you want; attribution appreciated but not required.

The built-in game content comes from the System Reference Documents 5.1 and
5.2.1 by Wizards of the Coast, under CC-BY-4.0, which requires attribution. The
statements are in [LICENSE-SRD.md](LICENSE-SRD.md) and in the app under
Settings, About and licences.
