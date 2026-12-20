import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

test('usage clock excludes background and idle time; all sharing is opt-in', () => {
  const source = readFileSync(new URL('../src/lib/usage-tracking.ts', import.meta.url), 'utf8');
  const calls = [];
  let consent = null;
  const context = vm.createContext({
    exports: {}, localStorage: { getItem: () => consent },
    require: () => ({
      recordAnalyticsEvent: (...args) => { calls.push(args); return Promise.resolve(); },
      journeyConsentKey: 'fivi-anonymous-analytics-consent-v3',
      journeyFromUsage: () => {},
      isAnalyticsTest: () => false,
    }),
  });
  vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
  const { ActiveUsageClock, trackShare } = context.exports;
  const clock = new ActiveUsageClock(0);
  assert.equal(clock.tick(15000, true), 15);
  assert.equal(clock.tick(30000, true), 15);
  assert.equal(clock.tick(45000, true), 15);
  assert.equal(clock.tick(60000, true), 15);
  assert.equal(clock.tick(75000, true), 0);
  clock.interact(75000);
  assert.equal(clock.tick(90000, true), 15);
  assert.equal(clock.tick(105000, false), 0);
  assert.equal(clock.tick(120000, false), 0);
  trackShare('app_qr');
  consent = 'rejected';
  trackShare('app_whatsapp');
  assert.equal(calls.length, 0);
  consent = 'accepted';
  trackShare('app_qr');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].dimensionKey, 'app_qr');
  assert.equal(calls[0][1].keepalive, true);
  const fractional = new ActiveUsageClock(0);
  assert.equal(fractional.tick(600, true), 0);
  assert.equal(fractional.tick(1500, true), 1);
});
