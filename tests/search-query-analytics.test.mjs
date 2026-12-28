import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const load = (path, require = () => ({}), suffix = '') => {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const context = vm.createContext({ exports: {}, require });
  vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText + suffix, context);
  return context.exports;
};
const { SearchQueryRecorder, aggregateSearchQueries, escapeAnalyticsCsvCell } = load('../src/lib/search-query-analytics.ts');

test('confirmed queries deduplicate; clearing permits another search', () => {
  const events = [];
  const recorder = new SearchQueryRecorder((event) => events.push(event));
  recorder.record('a', 10);
  recorder.record('', 0);
  assert.equal(events.length, 0);
  recorder.record(' Pinot   BIANCO ', 0);
  recorder.record('pinot bianco', 0);
  assert.equal(events.length, 1);
  assert.equal(events[0].label, 'pinot bianco');
  assert.equal(events[0].resultCount, 0);
  recorder.record('Nebbiolo', 12);
  assert.equal(events.length, 2);
  recorder.record('', 0);
  recorder.record('NEBBIOLO', 12);
  assert.equal(events.length, 3);
  recorder.record('x'.repeat(200), 0);
  assert.equal(events[3].label.length, 120);
});

test('admin aggregates query totals across dates and separates no-result searches', () => {
  const base = { day: '2026-10-16', metric: 'search_confirmed', dimensionKey: 'hash', label: 'pinot bianco', action: 'count', count: 4 };
  const rows = [
    base, { ...base, day: '2026-10-15', action: 'no_results', count: 2 },
    { ...base, label: 'nebbiolo', count: 10 },
    { ...base, metric: 'producer_search', count: 500 },
    { ...base, metric: 'search_query', label: 'catarr', count: 1000 },
  ];
  const aggregate = aggregateSearchQueries(rows);
  assert.equal(aggregate.length, 2);
  assert.equal(aggregate[0].text, 'nebbiolo');
  assert.equal(aggregate[1].count, 6);
  assert.equal(aggregate[1].noResults, 2);
  assert.equal(rows[0].count, 4);
});

test('direct producer searches share settled-query deduplication, not generic impressions', () => {
  const events = [];
  const recorder = new SearchQueryRecorder((event) => events.push(event));
  const producer = { dimensionKey: 'producer-1', label: 'Tenuta di prova' };
  recorder.record('pinot bianco', 20, []);
  assert.deepEqual(events.map((event) => event.metric), ['search_confirmed']);
  recorder.record('tenuta di prova', 1, [producer]);
  recorder.record('TENUTA DI PROVA', 1, [producer]);
  assert.equal(events.length, 3);
  assert.equal(events[2].metric, 'producer_direct_search');
  assert.equal(events[2].dimensionKey, producer.dimensionKey);
  recorder.record('', 0);
  recorder.record('tenuta di prova', 1, [producer]);
  assert.equal(events.filter((event) => event.metric === 'producer_direct_search').length, 2);
});

test('admin separates intentional searches, openings and impressions and keeps reset last', () => {
  const admin = readFileSync(new URL('../src/views/admin.tsx', import.meta.url), 'utf8');
  assert.match(admin, /groupRows\(rows, 'producer_direct_search', 'count'\)/);
  assert.match(admin, /groupRows\(rows, 'producer_open', 'count'\)/);
  assert.match(admin, /groupRows\(rows, 'producer_search', 'count'\)/);
  assert.ok(admin.indexOf('<AdminAnalyticsReset />') > admin.indexOf('title="Medie dei vini più basse (indicative)"'));
  const panel = readFileSync(new URL('../src/components/admin-usage-panel.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /Tempo attivo totale/);
  assert.match(panel, /stats\.seconds \/ stats\.opens/);
  assert.match(panel, /Tempo attivo medio per visita/);
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /normalizeWineQuery\(producer\.name\)\.includes\(normalized\)/);
  assert.match(app, /const openStand = [\s\S]*?recordTextSearch\('result_action'\);[\s\S]*?analytics\.track\(\{\s*metric: 'producer_open'/);
  // Filters, order and "Esplora" are not text searches: only the text reaches the search events.
  assert.match(app, /textResults = useMemo\(\(\) => searchStands\(standIndex\(\), query\), \[query\]\)/);
  assert.match(app, /useSearchQueryAnalytics\(\s*query, textResults\.length,/);
});

test('CSV treats untrusted query text as text rather than spreadsheet formulas', () => {
  assert.equal(escapeAnalyticsCsvCell('pinot "bianco"'), '"pinot ""bianco"""');
  for (const text of ['=1+1', '+SUM(A1)', '-1+1', '@SUM(A1)', '  =1+1', '\tformula']) {
    assert.ok(escapeAnalyticsCsvCell(text).startsWith('"\''));
  }
  assert.equal(escapeAnalyticsCsvCell(25), '"25"');
});

test('typing partial queries records nothing; only submit or result interaction consolidates', () => {
  const events = [];
  let recorder;
  const context = vm.createContext({
    exports: {},
    require: id => id === 'react'
      ? { useEffect: fn => fn(), useMemo: fn => recorder ??= fn() }
      : { SearchQueryRecorder },
  });
  const source = readFileSync(new URL('../src/hooks/use-search-query-analytics.ts', import.meta.url), 'utf8');
  vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
  const render = (text, enabled = true) => context.exports.useSearchQueryAnalytics(text, 2, enabled, e => events.push(e), []);
  for (const text of ['ca', 'cata', 'catarr']) render(text);
  assert.equal(events.length, 0);
  render('catarratto')();
  assert.equal(events.length, 1); assert.equal(events[0].label, 'catarratto');
  assert.equal(events[0].searchConfirmation, 'submit');
  render('catarratto')('result_action');
  assert.equal(events.length, 1);
  render('pinot bianco')('result_action');
  assert.equal(events[1].searchConfirmation, 'result_action');
  render('nebbiolo', false)();
  assert.equal(events.length, 2);
});

test('old opt-ins need renewed consent; old refusals remain refusals', () => {
  const storage = new Map();
  const source = readFileSync(new URL('../src/hooks/use-analytics-consent.ts', import.meta.url), 'utf8');
  const context = vm.createContext({
    exports: {},
    window: { localStorage: { getItem: (key) => storage.get(key) ?? null } },
    require: () => ({ analyticsConsentKey: 'fivi-anonymous-analytics-consent-v5' }),
  });
  vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText + '\nexports.readConsent=readConsent;', context);
  storage.set('fivi-anonymous-analytics-consent-v1', 'accepted');
  assert.equal(context.exports.readConsent(), null);
  storage.set('fivi-anonymous-analytics-consent-v1', 'rejected');
  assert.equal(context.exports.readConsent(), 'rejected');
  storage.set('fivi-anonymous-analytics-consent-v2', 'accepted');
  storage.delete('fivi-anonymous-analytics-consent-v1');
  assert.equal(context.exports.readConsent(), null);
  storage.set('fivi-anonymous-analytics-consent-v2', 'rejected');
  assert.equal(context.exports.readConsent(), 'rejected');
  storage.set('fivi-anonymous-analytics-consent-v3', 'accepted');
  assert.equal(context.exports.readConsent(), null);
  storage.set('fivi-anonymous-analytics-consent-v3', 'rejected');
  assert.equal(context.exports.readConsent(), 'rejected');
  storage.set('fivi-anonymous-analytics-consent-v4', 'accepted');
  assert.equal(context.exports.readConsent(), null);
  storage.set('fivi-anonymous-analytics-consent-v4', 'rejected');
  assert.equal(context.exports.readConsent(), 'rejected');
  storage.set('fivi-anonymous-analytics-consent-v5', 'accepted');
  assert.equal(context.exports.readConsent(), 'accepted');
  context.window.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(context.exports.readConsent(), null);
});

test('text recording is gated, has no timer, and submit retains keyboard dismissal', () => {
  const hook = readFileSync(new URL('../src/hooks/use-search-query-analytics.ts', import.meta.url), 'utf8');
  assert.match(hook, /if \(enabled\) recorder\.record/);
  assert.doesNotMatch(hook, /setTimeout|clearTimeout/);
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /useSearchQueryAnalytics\([\s\S]*?analytics\.consent === 'accepted', analytics\.track/);
  // Actions in "La mia fiera" never confirm a search.
  const calls = app.match(/recordTextSearch\('result_action'\)/g).length;
  const guarded = app.match(/if \(onSearchArea\) recordTextSearch\('result_action'\)/g).length;
  const opening = app.match(/const openStand = [\s\S]*?\n  \};/)[0].match(/recordTextSearch\('result_action'\)/g).length;
  const insideResults = app.slice(app.indexOf('ref={exposureRoot}')).match(/recordTextSearch\('result_action'\)/g)?.length ?? 0;
  assert.equal(calls, guarded + opening + insideResults);
  assert.match(app, /recordTextSearch\(\);[\s\S]*?searchInputRef\.current\?\.blur\(\)/);
});
