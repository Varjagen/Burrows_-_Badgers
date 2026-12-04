# Verification report (v26.89)

What was run against the v26.89 build, what it showed, and what was not run.

## Baseline (v26.88, before any change)

- `npm test`: 7480 tests, 7480 pass. Every pretest check passed.
- Orphan check: 80 test-only functions, 30 classes with no rule, 2 unwired
  tools, 6 reducer actions reported as undispatched.

## Automated suite (v26.89)

`npm test` runs these checks first, then the suite. All pass.

| Check | Result |
|---|---|
| check-engines | Node 22.23.5 satisfies `^22.18.0 \|\| >=24.11.0` |
| build + verify-build | `app.compiled.js` matches a fresh build of `app.js` |
| check-asset-versions | every asset in `index.html` tagged `?v=26.89` |
| check-dashes | no em or en dashes |
| sync-theme-whitelist | boot whitelist matches the 12 themes |
| check-vocabulary | 741 user-facing strings consistent |
| check-design-tokens | palette and type from tokens; 12px floor |
| check-orphans | nothing in an always-a-bug category |
| check-undefined | no undefined identifiers |
| check-call-arity | 1219 functions checked |
| validate-spells | 56 standard spells |
| validate-presets | 152 presets |
| integration-gate | 17 of 17 conditions |
| **Suite** | **7518 tests, 7518 pass, 0 fail, 268 files** |

Orphan check after: 79 test-only functions (each classified in
LEGACY-REGISTER.md), 0 classes without a rule (13 declared hooks), 1 unwired
tool (deliberate), 1 undispatched action (`SPELL_DELAYED_BLAST_DETONATE`,
unfinished, REMAINING-ISSUES 1).

New and changed tests were checked by breaking the code they guard:
reverting the darkvision fix fails `legacy-consolidation`; reverting the
stand-up cost fails `followups` and `legacy-consolidation`; breaking the
triage tool's shared-label rule or its comment stripping fails
`reducer-reachability`.

## Two real browsers, real WebRTC (`tools/e2e-two-browsers.js`)

A GM page and a player page in Chromium, a local PeerJS server, a seeded PC.

| Scenario | Result |
|---|---|
| default (out of combat) | player drags; both screens draw the token at the same new place |
| COMBAT | same, on the PC's turn |
| FRESH + APPROVE | the GM admits the player, the player claims the PC, the move syncs |
| COMBAT + FEATURES | text in Features no longer breaks a move; leaving the goblin's reach holds the move and both screens show the opportunity-attack prompt |
| + LETGO | the GM lets it go; both screens draw the token at the destination |
| DMRELOAD | the GM reloads; the player reconnects by itself and later moves sync |
| DMGONE | the GM's tab dies; the player shows RECONNECTING and does not fake a move |
| DMBACK | the GM returns; the player's next move reaches both screens |

The only console errors were blocked requests to Google Fonts (the sandbox
has no route to it), which the app survives with system fonts.

## Themes and widths

All 12 themes at 320, 375, 768, 1024, 1440 and 2560 px, for both the GM's
and the player's table in a live session: **144 views**. Each was checked for
horizontal overflow, drawn text under 12px, and page errors. **None in any
view.** About 100 screenshots were taken and a sample read by eye; that pass
found the floating chat covering the mobile nav, fixed and re-checked.

## Accessibility

- axe-core 4.10.2, rules color-contrast, button-name, label, image-alt and
  aria-valid-attr-value, on both tables at 1440px in all 12 themes (24 runs).
  First run: 32 contrast failures from 4 causes. After the fixes: **0**.
- Keyboard focus: one shared `:focus-visible` ring; a test fails if any
  focusable rule removes its outline.
- Not run: axe on dialogs, the sheet, the bestiary and the cast workflow;
  a screen reader; a measured touch-target audit (REMAINING-ISSUES 9, 10).

## Not verified

- Real devices (only Chromium emulation at the listed widths).
- Safari and Firefox.
- A deployed GitHub Pages copy (deployment notes were checked against
  `index.html` by `tests/no-cdn-scripts.test.js`).
