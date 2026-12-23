const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

function load(filename, mocks) {
  const code = ts.transpileModule(readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    (name) => Object.hasOwn(mocks, name) ? mocks[name] : require(name), module, module.exports,
  );
  return module.exports;
}

const items = (count) => Array.from({ length: count }, (_, i) => ({
  id: i + 1, title: `기사 ${i + 1}`, link: `https://example.com/${i + 1}`,
  publishedDate: '2026-11-28', sourceName: 'example.com',
}));
const page = (count) => ({ items: items(count), nextCursor: null, hasNext: false });
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

// Exercise the actual App hooks, including dependency changes and effect cleanup,
// without requiring a browser or rendering unrelated child components.
function mount(fetchArticlesByDate) {
  const slots = [];
  let index = 0;
  let effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useState(initial) {
      const i = index++;
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], (value) => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }];
    },
    useRef(initial) { const i = index++; return slots[i] ?? (slots[i] = { current: initial }); },
    useCallback(fn, deps) {
      const i = index++;
      if (!slots[i] || !same(slots[i].deps, deps)) slots[i] = { fn, deps };
      return slots[i].fn;
    },
    useEffect(fn, deps) {
      const i = index++;
      if (!slots[i] || !same(slots[i].deps, deps)) {
        const previous = slots[i];
        slots[i] = { deps };
        effects.push(() => { previous?.cleanup?.(); slots[i].cleanup = fn(); });
      }
    },
  };
  const SubMenu = () => null;
  const App = load('src/App.tsx', {
    react,
    'next/link': { default: () => null },
    './components/ArticleCalendar': { default: () => null },
    './lib/koreaDate': { getKoreaIsoDate: () => '2026-11-28' },
    './components/SubMenu': { default: SubMenu },
    './components/MainContent': { default: () => null },
    './services/articleApi': { fetchArticlesByDate },
  }).default;
  function find(node) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) return node.map(find).find(Boolean);
    return node.type === SubMenu ? node : find(node.props?.children);
  }
  let props = {
    initialSelectedDate: '2026-11-28', initialArticles: items(2),
    initialDateTree: [{ year: 2026, months: [] }],
  };
  return (updates = {}) => {
    props = { ...props, ...updates };
    index = 0;
    const result = find(App(props)).props;
    const pending = effects;
    effects = [];
    const previousWindow = global.window;
    global.window = {
      history: { state: null }, location: { pathname: '/explore' },
      addEventListener() {}, removeEventListener() {},
    };
    try { pending.forEach((fn) => fn()); } finally { global.window = previousWindow; }
    return result;
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('initial server snapshot is refreshed even when it says there are no more articles', async () => {
  let calls = 0;
  const render = mount(async () => { calls++; return page(7); });
  assert.equal(render().items.length, 2);
  await settle();
  assert.equal(render().items.length, 7);
  assert.equal(calls, 1);
});

test('same-date server updates synchronize items, cursor and pagination before revalidation finishes', async () => {
  const render = mount(() => new Promise(() => {}));
  render();
  render({ initialArticles: items(7), initialNextCursor: 'next-page', initialHasMore: true });
  const result = render();
  assert.equal(result.items.length, 7);
  assert.equal(result.hasMore, true);
  assert.equal(result.isLoading, true);
});

test('failed revalidation preserves the server articles and pagination', async () => {
  const render = mount(async () => { throw new Error('offline'); });
  render({ initialNextCursor: 'next-page', initialHasMore: true });
  await settle();
  const result = render();
  assert.equal(result.items.length, 2);
  assert.equal(result.hasMore, true);
  assert.equal(result.isLoading, false);
});

test('late responses from an earlier date do not overwrite the selected date', async () => {
  const old = deferred();
  const render = mount((date) => date === '2026-11-28' ? old.promise : Promise.resolve(page(5)));
  render();
  render({ initialSelectedDate: '2026-11-27', initialArticles: items(3) });
  render(); // Apply the selected date set by the props effect and cancel the old request.
  await settle();
  assert.equal(render().items.length, 5);
  old.resolve(page(9));
  await settle();
  assert.equal(render().items.length, 5);
});

test('a deep article still restores list pages through its offset after the detail renders', async () => {
  const calls = [];
  const render = mount(async (_date, cursor) => {
    calls.push(cursor);
    return cursor ? { ...page(25), items: items(25).slice(20) }
      : { items: items(20), nextCursor: 'page-2', hasNext: true };
  });
  const article = { ...items(25)[24], offset: 24, summary: '내용', sentiment: null };
  render({ initialArticleId: article.id, initialArticleDetail: article,
    initialArticles: [article], deferInitialArticleList: true });
  await settle();
  const result = render();
  assert.equal(result.items.length, 25);
  assert.deepEqual(calls, [null, 'page-2']);
  assert.equal(result.hasMore, false);
});

test('loading more articles can be retried after a failure without discarding the cursor', async () => {
  let attempts = 0;
  const render = mount(async (_date, cursor) => {
    if (!cursor) return { ...page(2), nextCursor: 'next-page', hasNext: true };
    if (++attempts === 1) throw new Error('offline');
    return { ...page(4), items: items(4).slice(2) };
  });
  render();
  await settle();
  await render().onLoadMore();
  const failed = render();
  assert.equal(failed.loadMoreError, true);
  assert.equal(failed.hasMore, true);
  assert.equal(failed.items.length, 2);
  await failed.onLoadMore();
  const retried = render();
  assert.equal(retried.loadMoreError, false);
  assert.equal(retried.items.length, 4);
  assert.equal(attempts, 2);
});

test('load-more responses cannot mix articles from different dates', async () => {
  const oldPage = deferred();
  let moreCalls = 0;
  const render = mount(async (date, cursor) => {
    if (cursor) { moreCalls++; return oldPage.promise; }
    return date === '2026-11-28'
      ? { ...page(2), nextCursor: 'next-page', hasNext: true }
      : page(3);
  });
  render();
  await settle();
  const initial = render();
  const loading = initial.onLoadMore();
  await initial.onLoadMore();
  assert.equal(moreCalls, 1);
  render({ initialSelectedDate: '2026-11-27', initialArticles: items(3) });
  render();
  await settle();
  oldPage.resolve({ ...page(100), items: items(100).slice(2) });
  await loading;
  assert.equal(render().items.length, 3);
});

test('server bypasses the article cache for today and keeps historical caching', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ ...page(7), date: '20261128' }) };
  };
  try {
    const api = load('src/services/articleServerApi.ts', {
      '../lib/koreaDate': { getKoreaIsoDate: () => '2026-11-28' },
      './mockArticleData': {}, './dailyBriefing': {},
    });
    await api.getArticlesByDate('2026-11-28');
    await api.getArticlesByDate('20261128');
    await api.getArticlesByDate('2026-11-27');
    assert.equal(calls.length, 3);
    for (const { init } of calls.slice(0, 2)) {
      assert.equal(init.cache, 'no-store');
      assert.equal(init.next, undefined);
    }
    assert.equal(calls[2].init.next.revalidate, 300);
  } finally { global.fetch = originalFetch; }
});

test('client list errors propagate instead of replacing real articles with mock data', async () => {
  const originalFetch = global.fetch;
  let init;
  global.fetch = async (_url, options) => { init = options; return { ok: false, status: 503 }; };
  try {
    const api = load('src/services/articleApi.ts', { './mockArticleData': {} });
    await assert.rejects(api.fetchArticlesByDate('2026-11-28', null), /503/);
    assert.equal(init.cache, 'no-store');
  } finally { global.fetch = originalFetch; }
});
