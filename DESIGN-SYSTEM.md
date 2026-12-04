# Burrows & Badgers design system (v26.89)

One stylesheet (`styles.css`), twelve themes, and a small set of tokens every
rule draws from. This page is what a new rule should use. The guards that hold
it are `tools/check-design-tokens.js` (run before every test run) and
`tests/design-system.test.js`.

## Themes

Twelve, selected per viewer and pushable by the GM: `dark` (default), `forest`,
`darkcherry`, `ocean`, `light`, `cherry`, `river`, `meadow`, `paperlight`,
`paperdark`, `cbdark`, `cblight` (the last two are colour-blind safe). A theme
sets the palette (`--bg-*`, `--ink-*`, `--gold*`, `--blood*`, `--emerald`,
`--azure`, `--amber`, `--border*`) and its shadows. Everything else derives.

## Colour: use the semantic layer

Write the meaning, not the hue, so a rule themes for free.

| Token | Meaning |
|---|---|
| `--accent`, `--accent-strong` | the active, chosen or primary thing |
| `--accent-wash`, `--accent-wash-strong` | a tinted background behind it |
| `--warning`, `--warning-wash` | needs attention, not an error |
| `--critical`, `--critical-wash`, `--danger` | harm, failure, a destructive action |
| `--selected` | the current selection |
| `--focus-ring` | keyboard focus, and nothing else |
| `--surface-overlay` | a panel floating over the map |
| `--ink`, `--ink-dim`, `--ink-mute` | body, secondary and tertiary text |

| `--cond-*`, `--cond-other` | one per condition; pills and chips (v26.94) |
| `--fx-damage`, `--fx-heal` | floating damage and heal numbers |
| `--on-status` | text on a solid status colour |

A literal of the dark theme's gold is rejected by the checker.

**Counters, badges and pips use tokens only** (v26.94). In a rule whose
selector names a counter (hp, slot, pip, cond, badge, exh, conc, temp, hud-,
status-, roster- ...), every colour is a token or a `color-mix` of tokens;
black in a shadow is allowed. A condition pill or chip takes its colour as
`--chip` (`style={{ '--chip': CONDITION_COLORS[c] || CONDITION_COLOR_OTHER }}`)
and the stylesheet tints it. A rule that sits on a colour the theme does not
own (a token's own colour) says `/* token-exempt: why */`.

## Type

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 12px | **the floor**: captions, badges, meta |
| `--fs-sm` | 13px | dense UI text, form fields |
| `--fs-md` | 14px | default UI text |
| `--fs-base` | 15px | reading text |
| `--fs-lg` | 16px | emphasised text |
| `--fs-xl` | 18px | panel titles |
| `--fs-2xl` | 20px | section titles |
| `--fs-3xl` | 22px | dialog titles |
| `--fs-4xl` | 24px | page titles |

Nothing is smaller than 12px, in the stylesheet or inline (v26.89 retired the
10px and 11px rungs; their 422 uses read 12px). Display numbers above 24px may
be literal. Text under 12px may not also be under 0.75 opacity.

Families: Cinzel (headings and names), Cormorant Garamond (flavour text),
Inter (interface), JetBrains Mono (numbers that must line up: `.mono`).

## Space, shape, depth

| Token | Value |
|---|---|
| `--space-1` .. `--space-6` | 4, 8, 12, 16, 24, 32 px |
| `--radius-xs` / `sm` / `md` / `lg` / `xl` | 3, 4, 6, 8, 10 px |
| `--radius-pill` | 999px |
| `--shadow-soft` | raised (per theme) |
| `--shadow-deep` | floating: menus, popovers, panels (per theme) |
| `--shadow-modal` | a dialog over the whole table |

Radii are fully converted: every single-value radius from 2px to 12px is a
rung. **Spacing is converted as rules are touched**: new rules use the tokens;
most older padding and margin values are still literal (REMAINING-ISSUES).

## Breakpoints

Six widths, all `max-width`:

| Width | Meaning |
|---|---|
| 1200px | narrow desktop: labels shrink |
| 900px | tablet: the dock shows icons, the roll breakdown wraps |
| 768px | phone landscape and small tablet: the mobile nav appears, touch targets grow |
| 640px | large phone: drawers replace sidebars |
| 480px | phone: floating panels pin to both edges |
| 360px | small phone |

## Controls

- `.btn` with one of: `primary` (the one thing to do), `ghost` (a quiet
  alternative), `danger` (destructive), and a size: `xs`, `sm`, default, `lg`.
  `.btn.icon` is a square icon button; give it an `aria-label`.
- A clickable non-button uses `clickableProps` in app.js, which gives it a
  role, a tab stop and Enter/Space handling.
- **Focus.** One ring for every control: `2px solid var(--focus-ring)` on
  `:focus-visible`, at zero specificity so a component may draw its own.
  Fields draw it on focus. Never write `outline: none` on anything focusable.
- **Touch.** At 768px and below, row actions and dock tabs grow to about 40px.

## Layout utilities

Named for what they do, to replace repeated inline style objects:

| Class | Does |
|---|---|
| `.u-row` | a row, centred, 8px gap |
| `.u-row-end` | a row of actions aligned right |
| `.u-stack` | a column, 6px gap |
| `.u-note` | secondary 12px text |
| `.dock-content` | the player dock's tab body (clears the mobile nav) |
| `.settings-label-sub` | the quiet clause after a field label |

## Icons and words

- Icons come from `Icon` (`ICON_PATHS` in app.js): 24px grid, 1.7 stroke,
  `currentColor`. An emoji is fine as decoration, never as the only label.
- `tools/check-vocabulary.js` holds the four nouns: an **entity** is the record,
  a **token** is its piece on a map, a **character** is a player's entity, a
  **stat block** is a bestiary entry. Buttons are sentence case.
- No em dashes in any user-facing text or source (`tools/check-dashes.js`).

## Branding

**Burrows & Badgers**, with the paw favicon in `assets/brand/favicon.svg`
(original artwork). Storage keys keep the internal `plagues-call.*` prefix so
saved sessions load; see CONTRACT §1.

## What a class without a rule means

`tools/check-orphans.js` lists every class in the markup with no rule. A class
may be a deliberate hook (an SVG layer drawn with attributes, a modifier on a
styled base); each such hook is declared in `CLASS_HOOKS` with its reason.
