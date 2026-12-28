import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/lib/result-exposures.ts', import.meta.url), 'utf8');
function load(globals = {}) {
  const context = vm.createContext({ exports: {}, ...globals });
  vm.runInContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, context);
  return context.exports;
}

test('requires one continuous second; deduplicates per query, entity and kind in memory', () => {
  const { ExposureWindow } = load();
  const seen = new Set();
  const clock = new ExposureWindow(seen);
  assert.equal(clock.sample('pinot|producer|1', true, 0), false);
  assert.equal(clock.sample('pinot|producer|1', true, 999), false);
  assert.equal(clock.sample('pinot|producer|1', false, 1000), false);
  assert.equal(clock.sample('pinot|producer|1', true, 1500), false);
  assert.equal(clock.sample('pinot|producer|1', true, 2500), true);
  assert.equal(clock.sample('pinot|producer|1', true, 5000), false);
  clock.reset();
  assert.equal(clock.sample('pinot|producer|1', true, 10000), false);
  assert.equal(clock.sample('nebbiolo|producer|1', true, 10000), false);
  assert.equal(clock.sample('nebbiolo|producer|1', true, 11000), true);
  assert.equal(clock.sample('pinot|wine|1', true, 11000), false);
  assert.equal(clock.sample('pinot|wine|1', true, 12000), true);
});

test('clipped visual viewport excludes keyboard-covered, offscreen and zero-size elements', () => {
  const { visibleExposureArea } = load();
  const rect = { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 };
  assert.equal(visibleExposureArea(rect, { ...rect, bottom: 40, height: 40 }).ratio, 0.4);
  assert.equal(visibleExposureArea(rect, { ...rect, top: 50, height: 50 }).ratio, 0.5);
  assert.equal(visibleExposureArea({ ...rect, top: 600, bottom: 700 }, rect).ratio, 0);
  assert.equal(visibleExposureArea({ ...rect, width: 0 }, rect).ratio, 0);
});

test('observer sends only foreground visible content, handles wine expansion and cleans up', () => {
  let now = 0, interval, mutations, io, dialog = false, front = null, cleared = false;
  const listeners = new Map();
  const rect = { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 };
  const node = (kind, id) => ({
    dataset: { exposureKind: kind, exposureId: id, exposureLabel: `Name ${id}`, exposurePosition: '2' },
    getBoundingClientRect: () => rect,
    contains: (element) => element === front && element?.owner === id,
  });
  const producer = node('producer', 'p1'), wine = node('wine', 'w1');
  const children = [producer];
  const root = { contains: (element) => children.includes(element), querySelectorAll: () => children };
  const document = {
    visibilityState: 'visible',
    querySelector: () => dialog ? {} : null,
    elementFromPoint: () => front,
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name) => listeners.delete(name),
  };
  const window = {
    innerWidth: 400, innerHeight: 700,
    setInterval: (fn) => { interval = fn; return 1; },
    clearInterval: () => { cleared = true; },
  };
  const { observeResultExposures } = load({
    window, document, performance: { now: () => now },
    IntersectionObserver: class {
      nodes = new Set();
      constructor(cb) { this.cb = cb; io = this; }
      observe(element) { this.nodes.add(element); }
      unobserve(element) { this.nodes.delete(element); }
      disconnect() { this.nodes.clear(); }
    },
    MutationObserver: class {
      constructor(cb) { mutations = cb; }
      observe() {}
      disconnect() {}
    },
  });
  const events = [], seen = new Set();
  const stop = observeResultExposures(root, 'pinot', seen, (event) => events.push(event));
  const intersect = (target, ratio) => io.cb([{ target, intersectionRatio: ratio, isIntersecting: ratio > 0 }]);
  const tick = (time, id) => { now = time; front = { owner: id }; interval(); };
  assert.equal(io.nodes.has(producer), true);
  assert.equal(io.nodes.has(wine), false, 'collapsed wine does not exist in observed DOM');
  tick(0, 'p1'); tick(2000, 'p1');
  assert.equal(events.length, 0, 'no IntersectionObserver visibility, no event');
  intersect(producer, 0.49); tick(2001, 'p1'); tick(4000, 'p1');
  assert.equal(events.length, 0);
  intersect(producer, 1); tick(4001, 'p1');
  dialog = true; tick(5001, 'p1');
  assert.equal(events.length, 0, 'modal cancels the continuous interval');
  dialog = false; tick(6000, 'p1'); tick(7000, 'p1');
  assert.equal(events.length, 1);
  assert.equal(events[0].metric, 'producer_exposure');
  tick(9000, 'p1');
  assert.equal(events.length, 1, 'same search cannot double-count a visible producer');
  children.push(wine); mutations(); intersect(wine, 1); tick(10000, 'w1');
  document.visibilityState = 'hidden'; listeners.get('visibilitychange')(); tick(12000, 'w1');
  assert.equal(events.length, 1, 'background time never qualifies');
  document.visibilityState = 'visible'; listeners.get('visibilitychange')();
  intersect(wine, 1); tick(13000, 'w1'); tick(14000, 'w1');
  assert.equal(events.length, 2);
  assert.equal(events[1].metric, 'wine_exposure');
  assert.equal(events[1].dimensionKey, 'w1');
  children.pop(); mutations();
  assert.equal(io.nodes.has(wine), false);
  stop();
  assert.equal(cleared, true);
  assert.equal(io.nodes.size, 0);
  assert.equal(listeners.size, 0);
});

test('wiring is consent-gated, settled-query based and never emits legacy bulk inclusions', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /analytics\.trackSearchResults\(/);
  assert.match(app, /useResultExposures\([\s\S]*?analytics\.consent === 'accepted' && \(listScreen \|\| \(onSearchArea && standScreen\)\) && hasText/);
  assert.match(app, /listScreen = onSearchArea &&/);
  assert.match(app, /ref=\{exposureRoot\}/);
  const rows = readFileSync(new URL('../src/components/stand-results.tsx', import.meta.url), 'utf8');
  assert.match(rows, /data-exposure-kind="producer"/);
  const card = readFileSync(new URL('../src/components/producer-card.tsx', import.meta.url), 'utf8');
  assert.match(card, /data-exposure-kind="wine"/);
  const hook = readFileSync(new URL('../src/hooks/use-result-exposures.ts', import.meta.url), 'utf8');
  assert.match(hook, /if \(!enabled \|\| !normalized\) return/);
  assert.match(hook, /1200/);
  assert.match(hook, /stop\?\.\(\)/);
  const admin = readFileSync(new URL('../src/views/admin.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(admin, /title="Vini più cercati"/);
  assert.match(admin, /Inclusioni nei risultati — rilevamento precedente/);
  assert.match(admin, /metric-admin-favorites-/);
  assert.match(admin, /azioni ripetibili, non persone né preferiti attuali/);
});
