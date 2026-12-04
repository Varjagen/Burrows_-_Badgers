'use strict';
// ============================================================================
// SPACE AND ENTER TYPE IN A DIALOG'S FIELDS (v26.82)
// ----------------------------------------------------------------------------
// `clickableProps` makes a div behave like a button: Enter or Space activates
// it, and the default (page scroll) is cancelled. Key events bubble, and every
// dialog's backdrop is such a div, so a Space or Enter typed in ANY field inside
// a dialog reached the backdrop and was cancelled there. Editing a sheet, a
// player could type no spaces and no new lines. (CONTRACT 11ly)
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./load-app-render.js').loadRender();
const A = require('./load-app.js').loadApp();
const get = H.get;
const React = H.React;

const key = (k, target, currentTarget) => {
  const e = { key: k, target, currentTarget, prevented: false };
  e.preventDefault = () => { e.prevented = true; };
  return e;
};

describe('clickableProps', () => {
  test('a key typed in a field inside it is left alone', () => {
    let fired = 0;
    const p = get('clickableProps')(() => { fired += 1; });
    const self = {}, field = {};
    for (const k of [' ', 'Enter', 'Spacebar']) {
      const e = key(k, field, self);
      p.onKeyDown(e);
      assert.equal(e.prevented, false, `${JSON.stringify(k)} was cancelled`);
    }
    assert.equal(fired, 0);
  });
  test('pressed on the element itself, it still activates it and stops the scroll', () => {
    let fired = 0;
    const p = get('clickableProps')(() => { fired += 1; });
    const self = {};
    const e = key(' ', self, self);
    p.onKeyDown(e);
    assert.equal(e.prevented, true);
    assert.equal(fired, 1);
    const enter = key('Enter', self, self);
    p.onKeyDown(enter);
    assert.equal(fired, 2);
  });
  test('other keys are never touched', () => {
    const self = {};
    const e = key('a', self, self);
    get('clickableProps')(() => assert.fail('activated')).onKeyDown(e);
    assert.equal(e.prevented, false);
  });
});

describe('A dialog', () => {
  const overlayOf = (tree) => tree.root.find(n => typeof n.props.className === 'string' && n.props.className.split(' ').includes('modal-overlay'));
  test('Space and Enter in a field reach the field; the dialog stays open', () => {
    let closed = 0;
    const tree = H.renderTree(get('Modal'), { label: 'Test', onClose: () => { closed += 1; },
      children: React.createElement('div', { className: 'modal' }, React.createElement('textarea', null)) });
    const overlay = overlayOf(tree);
    const field = tree.root.findByType('textarea');
    for (const k of [' ', 'Enter']) {
      const e = key(k, field, overlay);
      H.act(() => { overlay.props.onKeyDown(e); });
      assert.equal(e.prevented, false, `${JSON.stringify(k)} was cancelled by the backdrop`);
    }
    assert.equal(closed, 0);
    tree.unmount();
  });

  test('the player\'s sheet editor: every field inside takes Space and Enter', () => {
    const st = A.migrateState(A.makeDefaultState());
    const hero = { id: 'hero', type: 'PC', name: 'Hero', conditions: [], hp: { current: 10, max: 10 }, level: 1,
      class: 'Fighter', classes: [{ class: 'Fighter', level: 1 }], stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      playerDescription: 'A tall elf', backstory: '', items: [], weapons: [], spellbook: [] };
    const state = { ...st, entities: { hero }, claims: { p1: { pc: 'hero', familiars: [] } } };
    const tree = H.renderTree(get('EditMySheetModal'), { state, myPeerId: 'p1', claim: state.claims.p1,
      playerActionSender: () => {}, onClose: () => {} });
    const overlay = overlayOf(tree);
    const fields = tree.root.findAll(n => n.type === 'input' || n.type === 'textarea');
    assert.ok(fields.length > 0, 'the sheet editor rendered no fields');
    for (const f of fields) {
      for (const k of [' ', 'Enter']) {
        const e = key(k, f, overlay);
        H.act(() => { overlay.props.onKeyDown(e); });
        assert.equal(e.prevented, false, `${JSON.stringify(k)} cancelled in a ${f.type}`);
      }
    }
    tree.unmount();
  });
});
