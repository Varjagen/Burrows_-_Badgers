'use strict';
// Render harness: loads app.compiled.js into a vm sandbox with the REAL React,
// so gameplay components can actually be rendered. The plain loader stubs
// React.createElement to return {}, which means component bodies never execute
// and render-time errors (undefined variables in a JSX branch) go unnoticed.
// This harness renders for real, so such bugs throw and fail the test.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const TestRenderer = require('react-test-renderer');

const ROOT = path.resolve(__dirname, '..');
const noop = () => {};

// v17.4: a shared record of what has focus. `focus()` was a no-op and
// `document.activeElement` did not exist, so no test could observe focus
// moving - which is part of why 14 modals shipped without managing it.
const focusState = { active: null };
function makeStubElement() {
  const el = {
    style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop, getAttribute: () => null, removeAttribute: noop,
    appendChild: (c) => c, removeChild: noop, insertBefore: (c) => c, remove: noop,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: () => true,
    querySelector: () => null, querySelectorAll: () => [], focus() { focusState.active = this; }, blur() { if (focusState.active === this) focusState.active = null; }, click: noop,
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }),
    getContext: () => ({ fillRect: noop, clearRect: noop, drawImage: noop, getImageData: () => ({ data: [] }) }),
    childNodes: [], children: [], firstChild: null, parentNode: null, innerHTML: '', textContent: '',
  };
  return el;
}

let cached = null;
function loadRender() {
  if (cached) return cached;
  const storageBack = new Map();
  const storage = {
    getItem: (k) => (storageBack.has(k) ? storageBack.get(k) : null),
    setItem: (k, v) => storageBack.set(k, String(v)),
    removeItem: (k) => storageBack.delete(k),
    clear: () => storageBack.clear(),
    key: (i) => Array.from(storageBack.keys())[i] ?? null,
    get length() { return storageBack.size; },
  };
  const doc = {
    createElement: makeStubElement, createElementNS: makeStubElement,
    createTextNode: (t) => ({ textContent: t }),
    getElementById: () => makeStubElement(), querySelector: () => null, querySelectorAll: () => [],
    addEventListener: noop, removeEventListener: noop,
    body: makeStubElement(), documentElement: makeStubElement(), head: makeStubElement(),
    cookie: '', title: '', hidden: false, visibilityState: 'visible',
    get activeElement() { return focusState.active; },
  };
  // Real React; ReactDOM's mount is a no-op so the bundle's bootstrap does not run.
  const ReactDOM = { createRoot: () => ({ render: noop, unmount: noop }), render: noop, createPortal: (c) => c, flushSync: (f) => f() };
  const sandbox = {
    window: null, document: doc, React, ReactDOM,
    localStorage: storage, sessionStorage: storage,
    navigator: { userAgent: 'node', language: 'en', clipboard: { writeText: async () => {} }, maxTouchPoints: 0 },
    location: { href: 'http://localhost/', search: '', hash: '', protocol: 'http:', host: 'localhost', reload: noop },
    history: { pushState: noop, replaceState: noop, back: noop },
    console, Math, JSON, Date, Promise, Symbol, Map, Set, WeakMap, WeakSet,
    // v16.1: the sandbox lacked `structuredClone`, which `deepClone` uses.
    // Browsers have had it since 2022, so this was a harness gap, not an app
    // one - but it meant any test reaching that path died with
    // "structuredClone is not defined" rather than testing anything.
    structuredClone,
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: (f) => setTimeout(() => f(Date.now()), 0), cancelAnimationFrame: clearTimeout,
    alert: noop, confirm: () => true, prompt: () => null,
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }),
    fetch: async () => ({ ok: false, json: async () => ({}), text: async () => '' }),
    Image: function Image() { return makeStubElement(); },
    Peer: function Peer() { return { on: noop, connect: () => ({ on: noop, send: noop }), destroy: noop, id: 'peer_test' }; },
    indexedDB: { open: () => ({ addEventListener: noop, onsuccess: null, onerror: null, onupgradeneeded: null }) },
    crypto: { getRandomValues: (a) => a, randomUUID: () => 'uuid-test' },
    performance: { now: () => Date.now() },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: noop },
    btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
    atob: (s) => Buffer.from(String(s), 'base64').toString('binary'),
  };
  // v9.39: the DOM event surface a real component tree touches. Without these,
  // rendering `PlayerInterface` throws on the first `addEventListener` and the
  // mount test cannot run at all. They are inert: listeners are recorded so a
  // test can inspect them, and nothing is ever dispatched.
  const listeners = new Map();
  sandbox.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  };
  sandbox.removeEventListener = (type, fn) => { listeners.get(type)?.delete(fn); };
  sandbox.dispatchEvent = () => true;
  sandbox.__listeners = listeners;
  sandbox.matchMedia = (q) => ({ matches: false, media: q, addListener: noop,
    removeListener: noop, addEventListener: noop, removeEventListener: noop, onchange: null });
  // UNREF'd: a component that schedules a frame or an interval must not hold
  // the test process open. Without this the mount test hangs rather than fails.
  const unref = (t) => (t && typeof t.unref === 'function' ? t.unref() : t, t);
  sandbox.requestAnimationFrame = (fn) => unref(setTimeout(() => fn(Date.now()), 0));
  sandbox.cancelAnimationFrame = (id) => clearTimeout(id);
  sandbox.setTimeout = (fn, ms, ...a) => unref(setTimeout(fn, ms, ...a));
  sandbox.setInterval = (fn, ms, ...a) => unref(setInterval(fn, ms, ...a));
  sandbox.clearTimeout = clearTimeout;
  sandbox.clearInterval = clearInterval;

  // v22.2: an OPT-IN fake clock. The sandbox passes real timers through, so a
  // component driven by `setTimeout` - the attack cinematic, the dice roll, the
  // save grace period - can never reach a later phase inside a test, and its
  // controls are untestable. Installed only inside `withFakeTimers`, and
  // restored in a `finally`, so the 6,000+ tests that rely on real timers are
  // untouched. (CONTRACT 11hi)
  const realTimers = {
    setTimeout: sandbox.setTimeout, setInterval: sandbox.setInterval,
    clearTimeout: sandbox.clearTimeout, clearInterval: sandbox.clearInterval,
    requestAnimationFrame: sandbox.requestAnimationFrame,
  };
  let clock = null;
  sandbox.__installFakeClock = () => {
    let now = 0;
    let seq = 0;
    const pending = new Map();
    const schedule = (fn, ms, repeat, args) => {
      const id = `t${seq += 1}`;
      pending.set(id, { fn, at: now + (Number(ms) || 0), repeat: repeat ? (Number(ms) || 0) : null, args });
      return id;
    };
    sandbox.setTimeout = (fn, ms, ...a) => schedule(fn, ms, false, a);
    sandbox.setInterval = (fn, ms, ...a) => schedule(fn, ms, true, a);
    sandbox.clearTimeout = (id) => { pending.delete(id); };
    sandbox.clearInterval = (id) => { pending.delete(id); };
    sandbox.requestAnimationFrame = (fn) => schedule(() => fn(now), 16, false, []);
    clock = {
      now: () => now,
      pending: () => pending.size,
      advance: (ms) => {
        const until = now + (Number(ms) || 0);
        // fire in time order, and allow a callback to schedule more
        for (let guard = 0; guard < 10000; guard += 1) {
          let next = null;
          for (const [id, t] of pending) {
            if (t.at <= until && (!next || t.at < next[1].at)) next = [id, t];
          }
          if (!next) break;
          const [id, t] = next;
          now = t.at;
          if (t.repeat != null) pending.set(id, { ...t, at: now + t.repeat });
          else pending.delete(id);
          t.fn(...(t.args || []));
        }
        now = until;
      },
    };
    return clock;
  };
  sandbox.__restoreRealClock = () => {
    Object.assign(sandbox, realTimers);
    clock = null;
  };
  sandbox.history = { pushState: noop, replaceState: noop, back: noop, state: null };
  sandbox.location = { href: 'http://localhost/', search: '', hash: '', pathname: '/' };
  sandbox.navigator = sandbox.navigator || { userAgent: 'node', clipboard: { writeText: async () => {} } };
  sandbox.getComputedStyle = () => ({ getPropertyValue: () => '' });
  sandbox.scrollTo = noop;
  doc.addEventListener = sandbox.addEventListener;
  doc.removeEventListener = sandbox.removeEventListener;

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'rulesets.js'), 'utf8'), context, { filename: 'rulesets.js' });   // v26.108
  vm.runInContext(`RULESET_CONTEXT.fallback = ${JSON.stringify(process.env.BNB_TEST_RULESET || null)};`, context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'spell-schema.js'), 'utf8'), context, { filename: 'spell-schema.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'game-data.js'), 'utf8'), context, { filename: 'game-data.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'app.compiled.js'), 'utf8'), context, { filename: 'app.compiled.js' });

  // Render a component to static markup. Throws on any render-time error,
  // including undefined identifiers inside a JSX branch.
  const renderToString = (Component, props) => ReactDOMServer.renderToStaticMarkup(React.createElement(Component, props));

  // Render into a test renderer tree so real event handlers can be invoked.
  // v9.52: wrapped in `act`, so EFFECTS RUN. Without this, `useEffect` never
  // fires in a render test - which meant a component whose whole job is done in
  // an effect (marking chat read, registering a listener) appeared to do
  // nothing, and a test asserting that it did would fail against correct code.
  // v17.9: `options` reaches TestRenderer.create, which is how `createNodeMock`
  // is supplied. Without it host refs are null, so nothing could observe focus
  // moving - and three modal tests were written around that limit instead of
  // around the behaviour. It is the renderer's supported stand-in for a DOM
  // node, not a fake of the thing under test.
  const renderTree = (Component, props, options) => {
    let tree;
    TestRenderer.act(() => {
      tree = TestRenderer.create(React.createElement(Component, props), options);
    });
    // v17.9: unmount inside act, so effect CLEANUPS actually run. Every test in
    // this suite calls `tree.unmount()` bare, which leaves cleanups unflushed -
    // so nothing that happens on unmount (focus restore, listener removal,
    // persistence) was being exercised anywhere.
    const rawUnmount = tree.unmount.bind(tree);
    tree.unmount = () => { TestRenderer.act(() => { rawUnmount(); }); };
    return tree;
  };
  // Every onClick handler in render order.
  const clickHandlers = (Component, props) => {
    const tree = renderTree(Component, props);
    const out = [];
    const seen = new Set();
    tree.root.findAll((n) => n.props && typeof n.props.onClick === 'function', { deep: true })
      .forEach((n) => { if (!seen.has(n.props.onClick)) { seen.add(n.props.onClick); out.push(n.props.onClick); } });
    return out;
  };
  // v9.61: `act`, so a test can flush a state update after firing a handler.
  // Without it a click is applied and the very next query still reads the
  // PRE-CLICK render - a test then passes or fails for the wrong reason.
  const act = (fn) => { let out; TestRenderer.act(() => { out = fn(); }); return out; };
  // v22.2: run `fn` with the fake clock installed. `tick(ms)` fires every timer
  // due in that window, inside `act` so React flushes the resulting renders.
  // Always restores, so a throwing test cannot leave the clock fake for the
  // rest of the file. (CONTRACT 11hi)
  const withFakeTimers = (fn) => {
    const clock = sandbox.__installFakeClock();
    const tick = (ms) => { TestRenderer.act(() => { clock.advance(ms); }); };
    try {
      return fn({ tick, now: clock.now, pending: clock.pending });
    } finally {
      sandbox.__restoreRealClock();
    }
  };

  cached = { sandbox, React, renderToString, renderTree, clickHandlers, act, withFakeTimers, get: (name) => {
      // v17.0: `function foo(){}` at top level becomes a property of the vm
      // context; `const` and `class` do NOT - they are block-scoped in a
      // script. So APP_VERSION and ErrorBoundary were invisible to tests while
      // every function was reachable. Fall back to evaluating the identifier
      // inside the context, which sees every binding.
      if (name in sandbox) return sandbox[name];
      try { return vm.runInContext(name, context); } catch { return undefined; }
    } };
  return cached;
}

module.exports = { loadRender };
