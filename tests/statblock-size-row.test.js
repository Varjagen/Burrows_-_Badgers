// ============================================================================
// The stat block's size dropdown is usable (v26.117, CONTRACT 11ni)
// ----------------------------------------------------------------------------
// The reach box beside it had no class, so the global `input { width: 100% }`
// filled the row and the size select (`flex: 1; min-width: 0`, basis 0) was
// squeezed to 12px: on every monster sheet, at every width. Neither control
// had a name a screen reader could read.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadRender } = require('./load-app-render.js');
const H = loadRender();
const get = H.get;
const CSS = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const render = () => H.renderTree(get('StatblockEditor'), {
  entity: { id: 'm', type: 'Monster', name: 'Ogre', size: 'Large', sizeCategory: 'Large', stats: {}, hp: { current: 59, max: 59 } },
  canEdit: true, onField: () => {},
});
const rule = (sel) => {
  const m = CSS.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}'));
  return m ? m[1] : null;
};

describe('Size and reach in the stat block', () => {
  test('the size select is named and keeps a usable width', () => {
    const t = render();
    const sel = t.root.find(n => n.type === 'select' && n.props['aria-label'] === 'Size');
    assert.match(sel.props.className, /\bsb-size\b/);
    assert.match(rule('.sb-input.sb-size') || '', /min-width: 9em/);
  });
  test('the reach box is named and is a fixed narrow box, not a full-width input', () => {
    const t = render();
    const reach = t.root.find(n => n.type === 'input' && (n.props['aria-label'] || '').startsWith('Reach in feet'));
    assert.match(reach.props.className || '', /\bsb-input\b/);
    assert.match(reach.props.className || '', /\btiny\b/);
    assert.match(rule('.sb-input.tiny') || '', /flex: 0 0 52px/);
  });
  test('the select still writes the one size the rules read', () => {
    let patch = null;
    const t = H.renderTree(get('StatblockEditor'), {
      entity: { id: 'm', type: 'Monster', name: 'Ogre', size: 'Large', sizeCategory: 'Large', stats: {}, hp: { current: 59, max: 59 } },
      canEdit: true, onField: (p) => { patch = p; },
    });
    const sel = t.root.find(n => n.type === 'select' && n.props['aria-label'] === 'Size');
    sel.props.onChange({ target: { value: 'Huge' } });
    assert.deepEqual(JSON.parse(JSON.stringify(patch)), { size: 'Huge', sizeCategory: 'Huge' });
  });
});
