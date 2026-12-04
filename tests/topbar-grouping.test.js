'use strict';
// ============================================================================
// TOOLS WAS THE LEFTOVER BIN (v14.8)
// ----------------------------------------------------------------------------
// After v11.8 grouped the top bar into Scene / Combat / Tools / Players /
// Session, Tools still held Measure, Draw, Shapes & Areas, Encounter (token
// groups), Reminder, Dice and Soundboard.
//
// A dice tray and a soundboard are things the whole table shares; they sat next
// to a polygon eraser under a heading called "Other". Token groups are
// encounter management. And "Push view / player themes..." under Players opened
// the World panel under Scene - a cross-link that admitted the grouping did not
// hold.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

const toolsMenu = () => {
  const i = SRC.indexOf('function ToolsMenu');
  return SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
};
const menuNamed = (label) => {
  const i = SRC.indexOf(`label="${label}"`);
  assert.ok(i > 0, `no ${label} menu`);
  return SRC.slice(i, SRC.indexOf(']} />', i));
};

// ============================================================================
describe('Tools holds map instruments and nothing else', () => {
  test('Measure, Draw and Shapes stay', () => {
    const m = toolsMenu();
    for (const section of ['Measure', 'Draw', 'Shapes & Areas']) {
      assert.ok(m.includes(section), `${section} left the Tools menu`);
    }
  });

  test('the Reminder pin stays, under a heading that names it', () => {
    const m = toolsMenu();
    assert.match(m, /Reminder/);
    assert.match(m, /tools-section-title">Annotate/);
    assert.equal(/tools-section-title">Other/.test(m), false,
      '"Other" is the name of a leftover bin');
  });

  test('Dice has left', () => {
    assert.equal(/Dice <span className="tools-hint"/.test(toolsMenu()), false);
  });

  test('the Soundboard has left', () => {
    assert.equal(/Soundboard <span className="tools-hint"/.test(toolsMenu()), false);
  });

  test('and token groups have left', () => {
    assert.equal(/tools-section-title">Encounter/.test(toolsMenu()), false);
  });
});

describe('Each one went somewhere it belongs', () => {
  test('Dice and the Soundboard are under Table', () => {
    const table = menuNamed('Table');
    assert.match(table, /Dice tray/);
    assert.match(table, /Soundboard/);
  });

  test('the Table menu says what it is for', () => {
    assert.match(SRC, /label="Table" title="Dice and sound for everyone"/);
  });

  test('token groups are under Combat, beside encounter presets', () => {
    const combat = menuNamed('Combat');
    assert.match(combat, /Token groups/);
    assert.match(combat, /Encounter presets/);
  });

  test('and they still open the same panel', () => {
    // regrouping a control that no longer works would be worse than the bug
    assert.match(SRC, /onSelect: \(\) => setShowGroups\(v => !v\)/);
    assert.match(SRC, /onSelect: \(\) => setShowDice\(v => !v\)/);
    assert.match(SRC, /onSelect: \(\) => setShowSounds\(v => !v\)/);
  });
});

describe('The cross-link is honest about where it goes', () => {
  test('it no longer claims to be a player-themes screen', () => {
    assert.equal(/Push view \/ player themes/.test(SRC), false);
  });

  test('it names the panel it opens', () => {
    // a menu item's title is a JS string, not a JSX attribute
    assert.match(SRC, /title: 'Opens the World panel, where the view and theme controls live'/);
  });

  test('and says what it does, not where it lives', () => {
    assert.match(SRC, /Pull players to my view/);
  });
});

describe('The menus are still wired', () => {
  test('every icon name has a glyph', () => {
    // an unknown icon renders nothing at all, silently
    const known = [...SRC.match(/const ICON_PATHS = \{([\s\S]*?)\n\};/)[1]
      .matchAll(/^\s*(\w+):/gm)].map(m => m[1]);
    const used = [...new Set([...SRC.matchAll(/icon=["']([a-zA-Z]+)["']/g)].map(m => m[1]))];
    const missing = used.filter(n => !known.includes(n));
    assert.deepEqual(missing, [], `icon names with no glyph: ${missing.join(', ')}`);
  });

  test('the five menus plus Table are all present', () => {
    for (const label of ['Scene', 'Combat', 'Table', 'Players', 'Session']) {
      assert.ok(SRC.includes(`label="${label}"`), `the ${label} menu is missing`);
    }
  });

  test('Session is still administration only', () => {
    const session = menuNamed('Session');
    assert.match(session, /Export session/);
    assert.equal(/Dice|Soundboard/.test(session), false,
      'shared-table features drifted into the admin menu');
  });
});

// ============================================================================
// THE PLAYER LOST THE DICE TRAY (v15.2)
// ----------------------------------------------------------------------------
// v14.8 moved Dice and the Soundboard out of `ToolsMenu` into the new Table
// menu - which is DM-only. `ToolsMenu` with `isDM={false}` then returned Line,
// Radius, Token-to-Token, Drawing palette and Reminder. No dice.
//
// `PlayerInterface` still held `showDice`/`setShowDice` and still rendered
// `<DiceTray>` when the flag was true, but `setShowDice` was passed only to
// `ToolsMenu`, which no longer called it. The flag could not be set by anything.
// A shared roller only the DM can open is not a shared roller.
// ============================================================================
describe('A player can reach the dice tray', () => {
  const playerBar = () => {
    const i = SRC.indexOf('\u2694 Initiative</button>');
    assert.ok(i > 0, 'the player topbar could not be found');
    return SRC.slice(i, i + 1400);
  };

  test('the player topbar has a Dice button', () => {
    assert.match(playerBar(), /Dice<\/button>/);
  });

  test('and it sets the flag the tray reads', () => {
    assert.match(playerBar(), /onClick=\{\(\) => setShowDice\(!showDice\)\}/);
  });

  test('the tray is still rendered on that flag', () => {
    const i = SRC.indexOf('\u2694 Initiative</button>');
    assert.ok(SRC.indexOf('{showDice && (', i) > 0, 'the tray lost its mount');
  });

  test('ToolsMenu still has no dice, for either role', () => {
    // the v14.8 regrouping stands: Tools is map instruments
    const i = SRC.indexOf('function ToolsMenu');
    const tools = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    assert.equal(/Dice <span className="tools-hint"/.test(tools), false);
  });

  test('the DM still reaches it through the Table menu', () => {
    const i = SRC.indexOf('label="Table"');
    assert.match(SRC.slice(i, SRC.indexOf(']} />', i)), /Dice tray/);
  });

  test('the Soundboard stays DM-only', () => {
    // it plays audio for the whole room; a player triggering it is a different
    // feature, not a missing one
    // the explanation of the split names it, so strip comments first
    const i = SRC.indexOf('\u2694 Initiative</button>');
    const code = SRC.slice(i, i + 1400)
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    assert.equal(/Soundboard/.test(code), false);
  });
});

describe('Nothing else in the player shell is stranded', () => {
  test('every dice control the player holds is wired to something', () => {
    // the shape of the bug: state with a reader and no writer
    const i = SRC.indexOf('function PlayerInterface');
    const block = SRC.slice(i, SRC.indexOf('\nfunction ', i + 10));
    const calls = (block.match(/setShowDice\(/g) || []).length;
    assert.ok(calls >= 2,
      'setShowDice is declared and read but never called from the player shell');
  });
});
