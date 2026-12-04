'use strict';
// ============================================================================
// ROSTER STATS DO NOT COLLIDE (v26.92, CONTRACT 11mj)
// ----------------------------------------------------------------------------
// Players reported roster stats overlapping. Reproduced in two browsers with
// long names, three-digit HP and many conditions, at 1440 down to 320:
//  * GM roster: the meta row (level/CR, HP, AC) could neither wrap nor shrink,
//    and the hover buttons (-, +, cog, scroll) reserved ~110px while invisible
//    (opacity 0), so "187/212" ran under the eye button and "AC" collided.
//  * Player HUD: "waiting for <long name>" ran off the panel and the HP bar was
//    squeezed to a sliver by the numbers beside it.
//  * Player party card: the name was a bare text node in a flex row, so it
//    could not truncate and pushed the YOU badge out of the card.
// The layout itself was checked in a real browser (an overlap audit of every
// row at 1440, 1024, 768, 375 and 320, GM and player, at rest and on hover);
// these tests hold the rules that made it pass.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// the declarations of every rule whose selector list contains `sel` exactly
const rulesFor = (sel) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(m => m[1].split(',').map(s => s.trim()).includes(sel)).map(m => m[2]).join(';');

describe('GM roster', () => {
  test('the meta row wraps, keeping each value whole', () => {
    assert.match(rulesFor('.entity-meta'), /flex-wrap:\s*wrap/);
    assert.match(rulesFor('.entity-meta > *'), /white-space:\s*nowrap/);
  });
  test('hidden action buttons take no width', () => {
    const d = rulesFor('.entity-actions');
    assert.match(d, /display:\s*none/);
    assert.doesNotMatch(d, /opacity:\s*0\b/, 'opacity 0 still reserves the space');
  });
  test('they appear on hover, keyboard focus and selection (touch has no hover)', () => {
    for (const s of ['.entity-card:hover .entity-actions', '.entity-card:focus-within .entity-actions', '.entity-card.selected .entity-actions']) {
      assert.match(rulesFor(s), /display:\s*flex/, s);
    }
  });
  test('a monster without a CR does not print "CR undefined"', () => {
    const state = { currentMapId: 'm', maps: { m: { id: 'm' } }, entityOrder: ['g'], tokens: {},
      entities: { g: { id: 'g', type: 'Monster', name: 'Goblin', hp: { current: 7, max: 7 }, ac: 15, conditions: [] } } };
    const tree = H.renderTree(get('EntitySidebar'), { state, dispatch: () => {}, onEditEntity: () => {}, onSelectEntity: () => {}, onOpenSheet: () => {} });
    const html = JSON.stringify(tree.toJSON());
    tree.unmount();
    assert.doesNotMatch(html, /undefined/);
    assert.match(html, /Goblin/);
  });
});

describe('player HUD', () => {
  test('the turn label shrinks and truncates', () => {
    assert.match(rulesFor('.hud-turn'), /min-width:\s*0/);
    assert.match(rulesFor('.hud-turn'), /flex:\s*0 1 auto/);
    assert.match(rulesFor('.hud-turn-text'), /text-overflow:\s*ellipsis/);
  });
  test('the HP bar keeps a width and the numbers wrap below it', () => {
    assert.match(rulesFor('.hud-hp-bar'), /min-width:\s*\d+px/);
    assert.match(rulesFor('.hud-hp'), /flex-wrap:\s*wrap/);
  });
});

describe('player party card', () => {
  test('the name is its own truncating box, and badges do not shrink', () => {
    assert.match(rulesFor('.party-name-text'), /text-overflow:\s*ellipsis/);
    assert.match(rulesFor('.party-name-text'), /min-width:\s*0/);
    assert.match(rulesFor('.party-name > :not(.party-name-text)'), /flex-shrink:\s*0/);
    const pc = { id: 'pc', type: 'PC', name: 'Wrenwhistle Thornbottom of the Eastern Marches', hp: { current: 187, max: 212 }, conditions: [], level: 1, class: 'Fighter' };
    const state = { currentMapId: 'm', maps: { m: { id: 'm' } }, entities: { pc }, entityOrder: ['pc'], tokens: {}, claims: { p: { pc: 'pc', familiars: [] } } };
    const tree = H.renderTree(get('PartySidebar'), { state, claimedEntityId: 'pc', currentMapId: 'm', onSelectPC: () => {} });
    const spans = tree.root.findAll(n => n.props && n.props.className === 'party-name-text');
    tree.unmount();
    assert.equal(spans.length, 1, 'the name is not wrapped in .party-name-text');
  });
});
