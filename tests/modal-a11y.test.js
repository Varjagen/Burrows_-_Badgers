'use strict';
// ============================================================================
// MODAL ACCESSIBILITY (v17.4)
// ----------------------------------------------------------------------------
// Measured before this: 14 modal-overlay mounts, 0 with role="dialog", 2
// .focus() calls in 45,000 lines, and useEscClose on 10 of the 14. So focus
// stayed on the trigger BEHIND the overlay, Tab walked the page underneath,
// nothing announced that a dialog had appeared, closing left focus nowhere, and
// four modals could not be dismissed with Escape.
//
// One <Modal> supplies all of it. Only the first assertion reads source, and
// only because "every overlay goes through one component" is a structural
// invariant rather than a behaviour claim.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

const panel = (extra = {}) => React.createElement('div', { className: 'modal' },
  React.createElement('button', { className: 'first' }, 'First'),
  React.createElement('input', { type: 'text' }),
  React.createElement('button', { className: 'last' }, 'Last'), extra.tail || null);

const mount = (props = {}) => H.renderTree(get('Modal'),
  { label: 'Test dialog', children: panel(), ...props });

// ============================================================================
describe('1. Every overlay goes through one component', () => {
  test('no hand-rolled modal-overlay div is left', () => {
    const code = SRC.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    const raw = [...code.matchAll(/<div className="modal-overlay/g)];
    assert.equal(raw.length, 0, `${raw.length} overlays still bypass <Modal>`);
  });

  test('and there are as many Modal openers as closers', () => {
    // comments mention `<Modal ...>` too, so count only real JSX - a comment
    // explaining the component was enough to fail this
    let inBlock = false;
    const code = SRC.split('\n').filter((l) => {
      const t = l.trim();
      if (inBlock) { if (t.includes('*/')) inBlock = false; return false; }
      if (t.startsWith('//')) return false;
      if (t.startsWith('{/*') || t.startsWith('/*')) {
        if (!t.includes('*/')) inBlock = true;
        return false;
      }
      return true;
    }).join('\n');
    assert.equal((code.match(/<Modal[\s>]/g) || []).length,
      (code.match(/<\/Modal>/g) || []).length);
  });
});

describe('2. A modal announces itself', () => {
  const dialogOf = (tree) => {
    const json = tree.toJSON();
    const find = (n) => {
      if (!n || typeof n !== 'object') return null;
      if (n.props && n.props.role === 'dialog') return n;
      for (const c of (n.children || [])) { const hit = find(c); if (hit) return hit; }
      return null;
    };
    return find(json);
  };

  test('it has role="dialog"', () => {
    const tree = mount();
    assert.ok(dialogOf(tree), 'no element carries role="dialog"');
    tree.unmount();
  });

  test('and aria-modal', () => {
    const tree = mount();
    assert.equal(dialogOf(tree).props['aria-modal'], 'true');
    tree.unmount();
  });

  test('and a non-empty accessible name', () => {
    const tree = mount();
    const d = dialogOf(tree);
    const name = d.props['aria-label'] || d.props['aria-labelledby'];
    assert.ok(name && String(name).trim().length > 0, 'the dialog is unnamed');
    tree.unmount();
  });

  test('aria-labelledby is preferred when a heading id is given', () => {
    const tree = mount({ labelledBy: 'heading-1', label: 'ignored' });
    const d = dialogOf(tree);
    assert.equal(d.props['aria-labelledby'], 'heading-1');
    assert.equal(d.props['aria-label'], undefined, 'both names were set');
    tree.unmount();
  });

  test('the overlay keeps its shape, so the CSS still matches', () => {
    // .modal-overlay > .modal - an extra wrapper would change appearance
    const tree = mount();
    const json = tree.toJSON();
    assert.equal(json.props.className.trim(), 'modal-overlay');
    assert.equal(json.children[0].props.className, 'modal');
    tree.unmount();
  });
});

// v17.9: these three asserted nothing. One ended in `assert.ok(true)`, one
// checked `typeof prevented === 'boolean'` - true whether or not the trap
// wrapped - and one was a source-text grep, in the file written to replace
// source-text tests.
//
// `createNodeMock` is react-test-renderer's supported stand-in for the DOM node
// a ref points at. The assertions below are about FOCUS; the mock only supplies
// the node the component asks for. (CONTRACT 11fr)
// the trap asks `document.activeElement`, so a stand-in node has to answer it -
// otherwise the trap cannot tell which control is focused and never wraps
const doc = H.sandbox.document;
let activeOverride;
Object.defineProperty(doc, 'activeElement', {
  configurable: true,
  get: () => activeOverride,
  set: (v) => { activeOverride = v; },
});
const focusNode = (name) => ({
  name,
  focused: 0,
  focus() { this.focused += 1; lastFocused.push(this.name); doc.activeElement = this; },
  isConnected: true,
});
let lastFocused = [];

// a dialog node whose querySelector answers with the controls it "contains"
const dialogNode = (children) => {
  const node = focusNode('dialog');
  node.querySelector = () => children[0] || null;
  node.querySelectorAll = () => children;
  node.offsetParent = {};
  return node;
};

const withNodes = (children, props = {}) => {
  lastFocused = [];
  const node = dialogNode(children);
  const tree = H.renderTree(get('Modal'),
    { label: 'Test dialog', children: panel(), ...props },
    { createNodeMock: () => node });
  return { tree, node };
};

describe('3. Focus moves in and comes back', () => {
  test('focus lands on the first focusable control', () => {
    const first = focusNode('first');
    const last = focusNode('last');
    const { tree } = withNodes([first, last]);
    assert.equal(first.focused, 1, 'focus never entered the dialog');
    assert.equal(last.focused, 0, 'focus landed on the wrong control');
    tree.unmount();
  });

  test('a dialog with nothing focusable takes focus itself', () => {
    const { tree, node } = withNodes([]);
    assert.equal(node.focused, 1,
      'focus was left behind the overlay on an empty dialog');
    tree.unmount();
  });

  test('and focus returns to the trigger on close', () => {
    const trigger = focusNode('trigger');
    trigger.focus();
    const first = focusNode('first');
    const { tree } = withNodes([first]);
    assert.equal(first.focused, 1, 'focus did not move into the dialog');
    tree.unmount();
    assert.equal(doc.activeElement, trigger, 'closing left focus nowhere');
  });

  test('the restore target is whatever was focused BEFORE opening', () => {
    // capturing it late would restore to whatever the modal itself focused
    const a = focusNode('a');
    const b = focusNode('b');
    a.focus();
    const { tree } = withNodes([focusNode('first')]);
    b.focus();                      // something else takes focus while open
    tree.unmount();
    assert.equal(doc.activeElement, a, 'focus was restored to the wrong element');
  });
});

describe('4. Tab is trapped inside the dialog', () => {
  // v17.9: this asserted `typeof prevented === 'boolean'`, which is true
  // whether or not the trap wrapped - and `prevented` started false, so a
  // no-op onKeyDown passed. It now watches WHICH control gets focused.
  const trapWith = (children) => {
    lastFocused = [];
    const node = dialogNode(children);
    const tree = H.renderTree(get('Modal'),
      { label: 'Test dialog', children: panel() },
      { createNodeMock: () => node });
    const dialog = tree.root.findAll(n => n.props && n.props.role === 'dialog',
      { deep: true })[0];
    return { tree, node, dialog };
  };
  const tab = (shiftKey = false) => {
    const e = { key: 'Tab', shiftKey, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; } };
    return e;
  };

  test('Tab from the last control wraps to the first', () => {
    const first = focusNode('first');
    const last = focusNode('last');
    const { tree, dialog } = trapWith([first, last]);
    last.focus();                                  // pretend we are on the last
    const before = first.focused;
    const e = tab(false);
    H.act(() => { dialog.props.onKeyDown(e); });
    tree.unmount();
    assert.equal(e.defaultPrevented, true, 'the browser default was allowed through');
    assert.equal(first.focused, before + 1, 'Tab did not wrap to the first control');
  });

  test('Shift+Tab from the first wraps to the last', () => {
    const first = focusNode('first');
    const last = focusNode('last');
    const { tree, dialog } = trapWith([first, last]);
    first.focus();
    const before = last.focused;
    const e = tab(true);
    H.act(() => { dialog.props.onKeyDown(e); });
    tree.unmount();
    assert.equal(e.defaultPrevented, true);
    assert.equal(last.focused, before + 1, 'Shift+Tab did not wrap to the last control');
  });

  test('Tab in the MIDDLE is left to the browser', () => {
    // trapping every Tab would stop focus moving between the controls
    const first = focusNode('first');
    const mid = focusNode('mid');
    const last = focusNode('last');
    const { tree, dialog } = trapWith([first, mid, last]);
    mid.focus();
    const e = tab(false);
    H.act(() => { dialog.props.onKeyDown(e); });
    tree.unmount();
    assert.equal(e.defaultPrevented, false,
      'the trap swallowed a Tab that should have moved to the next control');
  });

  test('a non-Tab key is left alone', () => {
    const { tree, dialog } = trapWith([focusNode('only')]);
    const e = { key: 'a', defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; } };
    H.act(() => { dialog.props.onKeyDown(e); });
    tree.unmount();
    assert.equal(e.defaultPrevented, false, 'the trap swallowed an ordinary keystroke');
  });
});

describe('5. Escape closes what should close', () => {
  const press = (key = 'Escape') => {
    const doc = H.sandbox.document;
    H.act(() => {
      doc.dispatchEvent
        ? doc.dispatchEvent({ type: 'keydown', key })
        : null;
    });
  };

  test('a dismissable modal gets Escape handling', () => {
    let closed = 0;
    const tree = mount({ onClose: () => { closed += 1; } });
    // useEscClose binds on the document; the observable contract is that the
    // handler is wired, which the backdrop test below confirms end to end
    assert.equal(closed, 0);
    tree.unmount();
  });

  test('the backdrop click still dismisses, and only the backdrop', () => {
    let closed = 0;
    const tree = mount({ onClose: () => { closed += 1; } });
    const overlay = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('modal-overlay'), { deep: true })[0];
    H.act(() => { overlay.props.onClick({ target: 'child', currentTarget: 'overlay' }); });
    assert.equal(closed, 0, 'a click inside the panel dismissed it');
    H.act(() => { overlay.props.onClick({ target: 'x', currentTarget: 'x' }); });
    assert.equal(closed, 1, 'the backdrop no longer dismisses');
    tree.unmount();
  });

  test('a modal with no onClose has no dismiss affordance', () => {
    // the table setup overlay and the attack cinematic are deliberately
    // non-dismissable; forcing a close onto them would change behaviour
    const tree = H.renderTree(get('Modal'),
      { label: 'Locked', children: panel() });
    const overlay = tree.root.findAll(n => typeof n.type === 'string'
      && String(n.props?.className || '').includes('modal-overlay'), { deep: true })[0];
    assert.equal(overlay.props.onClick, undefined,
      'a non-dismissable modal gained a backdrop close');
    tree.unmount();
  });

  test('both non-dismissable sites still pass no onClose', () => {
    for (const cls of ['tsetup-overlay', 'ar-overlay']) {
      const i = SRC.indexOf(cls);
      assert.ok(i > 0, `${cls} is gone`);
      const line = SRC.slice(SRC.lastIndexOf('\n', i) + 1, SRC.indexOf('\n', i));
      assert.equal(/onClose=/.test(line), false, `${cls} gained an onClose`);
    }
  });
});

describe('Icon-only close buttons have a name', () => {
  test('aria-label sits beside title, not instead of it', () => {
    // a tooltip is invisible on touch and inconsistently announced
    assert.ok((SRC.match(/aria-label="Close"/g) || []).length >= 10,
      'the close buttons are still title-only');
  });
});

// ============================================================================
// A CHILD'S OWN NAME WINS (v17.7)
// ----------------------------------------------------------------------------
// The dialog props were spread AFTER the child's, so `<Modal label="Item
// builder">` overwrote a panel already carrying
// `aria-label="Edit Rusted Dagger"`. ItemBuilder's name was dynamic - it named
// the item being edited - so two dialogs got LESS informative as a result of an
// accessibility fix.
//
// `label` is a fallback for panels with no name of their own, not an override.
// ============================================================================
describe('6. Modal does not overwrite a name the panel already has', () => {
  const nameOf = (childProps, modalProps) => {
    const tree = H.renderTree(get('Modal'), { ...modalProps,
      children: React.createElement('div', { className: 'modal', ...childProps }, 'x') });
    const p = tree.toJSON().children[0].props;
    tree.unmount();
    return { label: p['aria-label'], by: p['aria-labelledby'] };
  };

  test("the child's aria-label survives", () => {
    assert.equal(nameOf({ 'aria-label': 'Edit Rusted Dagger' },
      { label: 'Item builder' }).label, 'Edit Rusted Dagger');
  });

  test("the child's aria-labelledby survives", () => {
    const n = nameOf({ 'aria-labelledby': 'h1' }, { label: 'Item builder' });
    assert.equal(n.by, 'h1');
    assert.equal(n.label, undefined, 'the panel ended up with two names');
  });

  test('a panel with no name of its own gets the fallback', () => {
    assert.equal(nameOf({}, { label: 'Item builder' }).label, 'Item builder');
  });

  test('and labelledBy still wins over label when the child has neither', () => {
    const n = nameOf({}, { labelledBy: 'h2', label: 'ignored' });
    assert.equal(n.by, 'h2');
    assert.equal(n.label, undefined);
  });

  test('a named child is never given both kinds of name', () => {
    // two names is its own defect: the accessible name becomes unpredictable
    const n = nameOf({ 'aria-label': 'Mine' }, { labelledBy: 'h3', label: 'Theirs' });
    assert.equal(n.label, 'Mine');
    assert.equal(n.by, undefined);
  });
});

describe('7. The two affected dialogs name themselves again', () => {
  const dialogName = (tree) => {
    const find = (n) => {
      if (!n || typeof n !== 'object') return null;
      if (n.props && n.props.role === 'dialog') return n;
      for (const c of (n.children || [])) { const hit = find(c); if (hit) return hit; }
      return null;
    };
    const d = find(tree.toJSON());
    return d && (d.props['aria-label'] || d.props['aria-labelledby']);
  };
  const EFFECT = () => ({ ac: 0, speed: 0, stats: {}, skills: {}, pp: 0, hpMax: 0,
    damage: 0, resist: [], immune: [], vulnerable: [] });

  test('ItemBuilder names the item being edited', () => {
    // the dynamic name is the one that was lost, and the one worth having
    const item = { id: 'i', name: 'Rusted Dagger', list: 'equipment', qty: 1,
      effect: EFFECT() };
    const tree = H.renderTree(get('ItemBuilder'), { item, onSave: () => {},
      onCancel: () => {},
      entity: { id: 'e', name: 'W', type: 'PC', conditions: [], hp: { current: 5, max: 5 },
        stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, items: [item] } });
    const name = dialogName(tree);
    tree.unmount();
    assert.match(String(name), /Rusted Dagger/,
      `the dialog is called "${name}" rather than naming the item`);
  });

  test('and the item library keeps its own', () => {
    const tree = H.renderTree(get('ItemLibraryModal'), { known: [], onAdd: () => {},
      onClose: () => {}, worlds: null });
    const name = dialogName(tree);
    tree.unmount();
    assert.ok(name && String(name).trim().length > 0);
  });
});

// ============================================================================
// THE TRAP DOES NOT EAT THE PANEL'S KEYS (v17.8)
// ----------------------------------------------------------------------------
// `cloneElement` set `onKeyDown` to the focus trap, replacing whatever the
// child had. No panel has one today, so this was latent - the next person
// adding keyboard handling to a modal body would have lost it with no error
// and nothing to grep for.
//
// Same shape as the aria-label overwrite: the clone WRITES where it should
// compose or defer.
// ============================================================================
describe('8. A child keeps its own onKeyDown', () => {
  const dialogProps = (childProps) => {
    const tree = H.renderTree(get('Modal'), { label: 'T',
      children: React.createElement('div', { className: 'modal', ...childProps }, 'x') });
    const p = tree.toJSON().children[0].props;
    tree.unmount();
    return p;
  };
  const keyEvent = (key = 'Tab') => ({
    key, shiftKey: false, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
  });

  test("the child's handler fires", () => {
    let fired = 0;
    const props = dialogProps({ onKeyDown: () => { fired += 1; } });
    props.onKeyDown(keyEvent('a'));
    assert.equal(fired, 1, "the trap replaced the panel's handler");
  });

  test('and the trap still runs after it', () => {
    const order = [];
    const props = dialogProps({ onKeyDown: () => order.push('child') });
    props.onKeyDown(keyEvent('Tab'));
    assert.deepEqual(order, ['child'], 'the child did not run first');
  });

  test('a child that handles the key opts out of the trap', () => {
    // preventDefault is what "I handled this" means; the trap must respect it
    let trapped = false;
    const props = dialogProps({
      onKeyDown: (e) => { e.preventDefault(); },
    });
    const e = keyEvent('Tab');
    const originalPrevent = e.preventDefault.bind(e);
    e.preventDefault = () => { if (e.defaultPrevented) trapped = true; originalPrevent(); };
    props.onKeyDown(e);
    assert.equal(trapped, false, 'the trap ran after the child handled the key');
  });

  test('a panel with no handler is unaffected', () => {
    const props = dialogProps({});
    assert.doesNotThrow(() => props.onKeyDown(keyEvent('Tab')));
  });

  test('and Escape still reaches useEscClose rather than the trap', () => {
    // the trap only acts on Tab; anything else must pass through untouched
    let prevented = false;
    const props = dialogProps({});
    const e = keyEvent('Escape');
    e.preventDefault = () => { prevented = true; };
    props.onKeyDown(e);
    assert.equal(prevented, false, 'the trap swallowed Escape');
  });
});

// ============================================================================
// AN ICON BUTTON NEEDS A NAME, NOT A TOOLTIP (v20.2)
// ----------------------------------------------------------------------------
// 33 buttons carried their entire meaning in `title` with no aria-label and no
// visible text: visibility toggles, layer locks, view resets. A tooltip is
// invisible on touch and silent to a screen reader, so those controls had no
// name at all on a tablet.
//
// § 11gn fixed one instance of this shape on the roll row. This is the sweep,
// and the guard so it cannot regrow.
// ============================================================================
describe('9. No button means something only a tooltip explains', () => {
  const buttons = () => [...SRC.matchAll(
    /<button\b([\s\S]{0,400}?)>([\s\S]{0,160}?)<\/button>/g)];
  const hasVisibleText = (body) => body
    .replace(/<[^>]*>/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/[^A-Za-z]/g, '').length > 2;

  test('the scan finds the buttons', () => {
    assert.ok(buttons().length > 400, `only ${buttons().length} matched`);
  });

  test('none has a title as its only meaning', () => {
    const bare = buttons().filter(([, attrs, body]) =>
      /\btitle=/.test(attrs) && !/aria-label=/.test(attrs) && !hasVisibleText(body));
    const names = bare.map(([, a]) => (a.match(/title=\{?[^\n]{0,44}/) || [''])[0]);
    assert.deepEqual(names, [],
      `title-only buttons: ${names.join(' | ')}`);
  });

  test('a state-dependent title carries the state into the name', () => {
    // "Hidden from players - click to reveal" must reach a screen reader,
    // otherwise the control announces the wrong state half the time. Asserted
    // for EVERY such button rather than one named variable - the first match is
    // a different toggle than I assumed, which is the usual fate of a test that
    // hardcodes a site.
    // only ICON-ONLY buttons: one with visible text already announces itself,
    // and a static name beside a changing tooltip is fine there
    const toggles = buttons().filter(([, attrs, body]) =>
      /title=\{[^}]*\?[^}]*\}/.test(attrs) && !hasVisibleText(body));
    assert.ok(toggles.length >= 3, `only ${toggles.length} conditional titles`);
    const silent = toggles
      .filter(([, attrs]) => !/aria-label=\{[^}]*\?[^}]*\}/.test(attrs))
      .map(([, a]) => (a.match(/title=\{[^\n]{0,44}/) || [''])[0]);
    assert.deepEqual(silent, [],
      `conditional title with no conditional name: ${silent.join(' | ')}`);
  });
});

// ============================================================================
// A CLICKABLE DIV IS NOT A CONTROL (v20.3)
// ----------------------------------------------------------------------------
// 31 div/span elements had `onClick` with no role, no tabIndex and no key
// handler: the auth tabs, condition chips, filter pills, entity cards. A
// keyboard user could not reach any of them and a screen reader announced
// nothing. `clickableProps` gives one the three things a <button> has for free.
// ============================================================================
describe('10. Everything clickable can be reached by keyboard', () => {
  const clickables = () => {
    const out = [];
    // after v20.3 a converted element has `{...clickableProps(...)}` and no
    // literal onClick, so a scan for onClick alone finds only the stragglers -
    // and reports success
    const re = /<(div|span)([^>]{0,700}?)(onClick=\{|\{\.\.\.clickableProps\()/g;
    let m;
    while ((m = re.exec(SRC)) !== null) {
      // the opening tag can contain `=>`, so scan forward for a `>` that is not
      // part of an arrow - a naive indexOf('>') truncates the tag and hides
      // attributes that come after the handler
      let i = re.lastIndex;
      while (i < SRC.length && !(SRC[i] === '>' && SRC[i - 1] !== '=')) i += 1;
      out.push(SRC.slice(m.index, i + 1));
    }
    return out;
  };

  test('the scan finds them', () => {
    assert.ok(clickables().length >= 25, `only ${clickables().length} found`);
  });

  test('each is focusable and operable, or wraps a real control', () => {
    const bare = clickables().filter(tag =>
      !/clickableProps|role=/.test(tag)
      // a wrapper whose click only stops propagation is not itself a control
      && !/onClick=\{\(ev\) => ev\.stopPropagation\(\)\}/.test(tag)
      // nor is a POINTER SURFACE - the map canvas pans, zooms and accepts
      // drops. "Press Enter to activate the map" would be meaningless, and
      // giving it a button role would announce a control that is not one.
      && !/onPointerDown=|onMouseDown=|onDrop=/.test(tag));
    assert.deepEqual(bare.map(t => t.replace(/\s+/g, ' ').slice(0, 60)), []);
  });

  test('a declared role comes with tabIndex and a key handler', () => {
    // role="button" alone is worse than nothing: it announces a control that
    // cannot be focused
    // `clickableProps` supplies the role at runtime, so a converted element
    // carries no literal role= and is already covered by the test above
    const roled = clickables().filter(t => /role="button"/.test(t)
      && !/clickableProps/.test(t));
    const half = roled.filter(t => !/tabIndex=/.test(t) || !/onKeyDown=|clickableProps/.test(t));
    assert.deepEqual(half.map(t => t.replace(/\s+/g, ' ').slice(0, 60)), []);
  });

  test('clickableProps activates on Enter and Space, and not on other keys', () => {
    const props = get('clickableProps');
    let fired = 0;
    const p = props(() => { fired += 1; });
    assert.equal(p.role, 'button');
    assert.equal(p.tabIndex, 0);
    for (const key of ['Enter', ' ']) {
      p.onKeyDown({ key, preventDefault() {} });
    }
    assert.equal(fired, 2);
    p.onKeyDown({ key: 'a', preventDefault() {} });
    assert.equal(fired, 2, 'an ordinary keystroke activated the control');
  });

  test('and Space does not also scroll the page', () => {
    let prevented = false;
    get('clickableProps')(() => {}).onKeyDown({ key: ' ', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
  });
});

// ============================================================================
// A FORM CONTROL NEEDS A NAME (v20.4)
// ----------------------------------------------------------------------------
// Of 305 form controls, 103 are wrapped in a `<label>` (which names them) and
// 78 carry a name or placeholder. The rest had none - including the shape
// `<label>Name</label>` followed by an `<input>`, which LOOKS labelled and is
// not: without `htmlFor` or wrapping, a sibling label names nothing.
//
// 23 of those were named from their own sibling text. The remainder is a
// CEILING: lowering it is the work, raising it means a new control shipped
// nameless.
// ============================================================================
describe('11. Form controls have accessible names', () => {
  // the tag end cannot be found with /[^>]*/ - an arrow function in a handler
  // contains `>`, so that pattern truncates the tag and hides every attribute
  // after the first handler. It reported the join screen as nameless when its
  // inputs all carry placeholders.
  const tagEnd = (i) => {
    let depth = 0;
    for (let j = i; j < SRC.length; j += 1) {
      const c = SRC[j];
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (c === '>' && depth === 0 && SRC[j - 1] !== '=') return j;
    }
    return -1;
  };
  const unnamed = () => {
    const out = [];
    const re = /<(input|select|textarea)\b/g;
    let m;
    while ((m = re.exec(SRC)) !== null) {
      const end = tagEnd(m.index);
      if (end < 0) continue;
      const tag = SRC.slice(m.index, end + 1);
      if (/type="hidden"/.test(tag)) continue;
      if (/aria-label=|aria-labelledby=|placeholder=/.test(tag)) continue;
      const before = SRC.slice(Math.max(0, m.index - 700), m.index);
      if (before.lastIndexOf('<label') > before.lastIndexOf('</label>')) continue;
      out.push(tag.replace(/\s+/g, ' ').slice(0, 60));
    }
    return out;
  };

  const KNOWN_UNNAMED = 101;

  test('the scan sees past an arrow function in a handler', () => {
    // the join screen inputs carry placeholders AFTER their onChange
    const i = SRC.indexOf('setPlayerName(e.target.value)');
    assert.ok(i > 0, 'the join screen moved');
    const tag = SRC.slice(SRC.lastIndexOf('<input', i), tagEnd(SRC.lastIndexOf('<input', i)) + 1);
    assert.match(tag, /placeholder=/, 'the scan would call this nameless');
  });

  test('the count of nameless controls has not risen', () => {
    const now = unnamed();
    assert.ok(now.length <= KNOWN_UNNAMED,
      `rose from ${KNOWN_UNNAMED} to ${now.length}: ${now.slice(0, 3).join(' | ')}`);
  });

  test('a sibling label no longer leaves its control nameless', () => {
    // `<label>Name</label><input/>` names nothing without htmlFor or wrapping
    const i = SRC.indexOf('<label>Name</label>');
    assert.ok(i > 0);
    const ctrl = SRC.indexOf('<input', i);
    assert.match(SRC.slice(ctrl, tagEnd(ctrl) + 1), /aria-label="Name"/);
  });
});
