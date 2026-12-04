'use strict';
// ============================================================================
// THE ERROR BOUNDARY (v17.0)
// ----------------------------------------------------------------------------
// There was no error handling of this kind anywhere: a throw during render took
// the whole tree down and left a white page holding unsaved campaign state. The
// boot diagnostic in index.html looks like a net and is not one - it returns
// early when the root already has children, so it covers a failure to mount and
// nothing else.
//
// Every assertion here RENDERS. Nothing reads app.js as text.
// ============================================================================
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadRender } = require('./load-app-render.js');

const H = loadRender();
const get = H.get;
const React = H.React;

const Boom = ({ go }) => {
  if (go) throw new Error('kaboom');
  return React.createElement('div', { className: 'child-ok' }, 'fine');
};
const text = (n) => {
  if (n == null) return '';
  if (typeof n !== 'object') return String(n);
  return (n.children || []).map(text).join(' ');
};
// React logs caught errors; keep the suite readable and capture what it says
const quietly = (fn) => {
  const realError = console.error;
  const seen = [];
  console.error = (...a) => seen.push(a);
  try { return { out: fn(), seen }; } finally { console.error = realError; }
};

// ============================================================================
describe('1. A throw renders the fallback, not a blank tree', () => {
  test('the fallback appears', () => {
    const { out } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      const html = JSON.stringify(tree.toJSON() ?? '');
      tree.unmount();
      return html;
    });
    assert.match(out, /err-boundary/, 'the tree came back empty');
    assert.match(out, /Something broke/);
  });

  test('a healthy child is left alone', () => {
    const tree = H.renderTree(get('ErrorBoundary'),
      { label: 'test', children: React.createElement(Boom, { go: false }) });
    const html = JSON.stringify(tree.toJSON() ?? '');
    assert.match(html, /child-ok/);
    assert.equal(/err-boundary/.test(html), false);
    tree.unmount();
  });

  test('chrome outside the boundary survives', () => {
    // this is the point of nesting one per interface rather than one at the top
    const Shell = () => React.createElement('div', null,
      React.createElement('div', { className: 'topbar-survives' }, 'topbar'),
      React.createElement(get('ErrorBoundary'), { label: 'panel' },
        React.createElement(Boom, { go: true })));
    const { out } = quietly(() => {
      const tree = H.renderTree(Shell, {});
      const html = JSON.stringify(tree.toJSON() ?? '');
      tree.unmount();
      return html;
    });
    assert.match(out, /topbar-survives/, 'the crash took the whole shell down');
    assert.match(out, /err-boundary/);
  });

  test('the error is not swallowed', () => {
    const { seen } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      tree.unmount();
    });
    const ours = seen.filter(a => String(a[0]).includes('[error boundary]'));
    assert.equal(ours.length >= 1, true, 'nothing was logged');
  });
});

describe('2. componentDidCatch receives a component stack', () => {
  test('the log carries one', () => {
    const { seen } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      tree.unmount();
    });
    const ours = seen.find(a => String(a[0]).includes('[error boundary]'));
    assert.ok(ours, 'componentDidCatch did not log');
    const stack = ours[ours.length - 1];
    assert.equal(typeof stack, 'string', 'no component stack was passed');
    assert.match(stack, /Boom/, `the stack does not name the thrower: ${stack}`);
  });

  test('and the error itself', () => {
    const { seen } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      tree.unmount();
    });
    const ours = seen.find(a => String(a[0]).includes('[error boundary]'));
    assert.ok(ours.some(x => x instanceof Error && /kaboom/.test(x.message)));
  });
});

describe('3. Try again clears the boundary', () => {
  // v17.7: this asserted `resetKey`, a prop compared in componentDidUpdate
  // against `const [retryKey] = useState(0)` - no setter, so it never changed
  // and the branch could never run. The test passed by supplying the prop
  // itself, which no caller could do. Recovery is a button now.
  const textOf = (n) => {
    if (n == null) return '';
    if (typeof n !== 'object') return String(n);
    return (n.children || []).map(textOf).join(' ');
  };

  test('pressing it re-renders the children', () => {
    let boom = true;
    const Child = () => {
      if (boom) throw new Error('kaboom');
      return React.createElement('div', { className: 'recovered' }, 'ok');
    };
    const { out } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Child) });
      const crashed = JSON.stringify(tree.toJSON() ?? '');
      boom = false;
      const again = tree.root.findAll(n => n.type === 'button', { deep: true })
        .find(b => textOf(b).trim() === 'Try again');
      assert.ok(again, 'there is no way back except a reload');
      H.act(() => { again.props.onClick(); });
      const after = JSON.stringify(tree.toJSON() ?? '');
      tree.unmount();
      return { crashed, after };
    });
    assert.match(out.crashed, /err-boundary/);
    assert.match(out.after, /recovered/, 'the fallback is permanent');
    assert.equal(/err-boundary/.test(out.after), false);
  });

  test('a still-broken child lands back on the fallback, not a blank page', () => {
    const { out } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      const again = tree.root.findAll(n => n.type === 'button', { deep: true })
        .find(b => textOf(b).trim() === 'Try again');
      H.act(() => { again.props.onClick(); });
      const after = JSON.stringify(tree.toJSON() ?? '');
      tree.unmount();
      return after;
    });
    assert.match(out, /err-boundary/, 'retrying a deterministic crash lost the panel');
  });

  test('nothing retries on its own', () => {
    // an automatic retry would loop on a deterministic crash, and the user may
    // want to copy the error first
    const { out } = quietly(() => {
      const tree = H.renderTree(get('ErrorBoundary'),
        { label: 'test', children: React.createElement(Boom, { go: true }) });
      const first = JSON.stringify(tree.toJSON() ?? '');
      H.act(() => {});
      const second = JSON.stringify(tree.toJSON() ?? '');
      tree.unmount();
      return { first, second };
    });
    assert.equal(out.first, out.second, 'the boundary retried by itself');
  });
});

describe('4. The fallback says what a user needs', () => {
  const fallback = () => quietly(() => {
    const tree = H.renderTree(get('ErrorBoundary'),
      { label: 'test', children: React.createElement(Boom, { go: true }) });
    const node = tree.toJSON();
    const buttons = tree.root.findAll(n => n.type === 'button', { deep: true });
    const out = { html: JSON.stringify(node ?? ''), labels: buttons.map(b => text(b).trim()) };
    tree.unmount();
    return out;
  }).out;

  test('it offers a reload control', () => {
    assert.ok(fallback().labels.includes('Reload'));
  });

  test('and a way to copy the details', () => {
    assert.ok(fallback().labels.some(l => /copy error details/i.test(l)));
  });

  test('it shows the version', () => {
    const version = get('APP_VERSION');
    assert.ok(version, 'APP_VERSION is not exported');
    assert.ok(fallback().html.includes(version),
      `the fallback does not carry v${version}`);
  });

  test('it says the session is saved', () => {
    assert.match(fallback().html, /session is saved/i);
  });

  test('and that it is not the user fault', () => {
    assert.match(fallback().html, /not something you did/i);
  });

  test('it offers a retry that is cheaper than a reload', () => {
    // v17.7 added Try again, so the count is three. Asserting a COUNT was the
    // brittle part; what matters is which controls exist.
    assert.deepEqual(fallback().labels.sort(),
      ['Copy error details', 'Reload', 'Try again']);
  });

  test('and nothing reloads on its own', () => {
    // behavioural, not a source scan: mounting the fallback must not touch
    // location.reload. The user may want to copy the error first.
    const loc = H.sandbox.location;
    const realReload = loc.reload;
    let reloads = 0;
    loc.reload = () => { reloads += 1; };
    try {
      quietly(() => {
        const tree = H.renderTree(get('ErrorBoundary'),
          { label: 'test', children: React.createElement(Boom, { go: true }) });
        H.act(() => {});
        tree.unmount();
      });
    } finally { loc.reload = realReload; }
    assert.equal(reloads, 0, 'the fallback reloaded without being asked');
  });
});
