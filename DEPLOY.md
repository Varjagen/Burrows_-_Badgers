# Deploying

The app is static. There is no build step on the server, and no script is
fetched from a third party at runtime: React, ReactDOM and PeerJS are served
from `vendor/`. Two things do come from the internet: the web fonts (Google
Fonts; the app falls back to system fonts without them) and the PeerJS broker
and relay that introduce peers to each other.

## What must be uploaded

Every one of these, **with the folder structure intact**:

```
index.html
app.compiled.js
rulesets.js                    <- the 2014 and 2024 rulesets (v26.108)
spell-schema.js                <- the spell record (v26.107)
game-data.js
styles.css
.nojekyll                      <- easy to miss: dotfiles are hidden by default
vendor/react-18.2.0.min.js
vendor/react-dom-18.2.0.min.js
vendor/peerjs-1.5.4.min.js
assets/brand/favicon.svg       <- the tab icon
assets/                        <- the rest only if you use the bundled token art
```

`app.js`, `tests/`, `tools/`, `package.json` and the Markdown files are
development sources. They do no harm on the server and are not needed there.

## The failure this page exists to prevent

Dragging files onto GitHub's web uploader takes **files and skips folders**. The
repository then has every root file and no `vendor/` at all, the three script
tags 404, and the app stops at `React is not defined`.

Check it from the deployed site, not from your computer:

```
https://<your-site>/vendor/react-18.2.0.min.js
```

A 404 there means the folder is not on the server, whatever your local copy
looks like. Use `git add vendor/` and push, or drag the **folder** rather than
its contents.

## GitHub Pages specifically

Pages runs Jekyll, which does not publish `vendor/`. `.nojekyll` next to
`index.html` turns Jekyll off. It is in this repository already - make sure it
survives the upload, because most file browsers hide dotfiles.

Both faults produce the same message in the app, so rule out the missing folder
first: it is far more common.

## Players cannot join a deployed table

A deploy that loads but where players stay on "Connecting to the table..." is
a network matter, not a missing file: the player's network blocks a direct
link to the GM's browser. Since v26.112 the player is told so after about 20
seconds, and the GM sees "... tried to join, but no link could form". Two
browsers on one Windows PC can also fail this way when Windows Firewall blocks
mDNS; a player on another device still gets in. The README section "Players
cannot join: the relay (TURN) server" covers both, with a free relay account
and a self-hosted option. No relay is built in (v26.131). Relay details stay in the browser that enters them and are never part
of the deploy.

To check the relay path before a session, run the two-browser relay check
(`tools/e2e-relay.js`, instructions at its top). It joins a player through a
local relay only and reads WebRTC's own statistics to confirm the link really
ran through it.
