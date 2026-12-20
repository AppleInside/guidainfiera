import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

test('linked collection only starts on current consent, survives reload, expires session, stops on refusal', async () => {
  const storage = new Map(), tab = new Map(), calls = [];
  const makeStorage = map => ({ getItem: key => map.get(key) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) });
  let now = Date.now();
  class Clock extends Date { static now() { return now; } }
  const load = () => {
    const context = vm.createContext({
      exports: {}, Date: Clock, localStorage: makeStorage(storage), sessionStorage: makeStorage(tab),
      crypto: { randomUUID }, URLSearchParams, location: { search: '?utm_source=qr&utm_campaign=app' },
      require: () => ({
        editionId: 'fivi-bologna-2026', isAnalyticsTest: () => false,
        clearJourneyOutbox: async () => {}, flushJourneyOutbox: async () => new Set(),
        deliverJourneyEvent: (event, allowed) => { assert.equal(allowed(event), true); calls.push({ ...event, options: { keepalive: true } }); return Promise.resolve(true); },
      }),
    });
    const source = readFileSync(new URL('../src/lib/journey-tracking.ts', import.meta.url), 'utf8');
    vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, context);
    return context.exports;
  };
  let tracker = load();
  storage.set('fivi-anonymous-analytics-consent-v2', 'accepted');
  assert.equal(await tracker.sendJourneyEvent({ kind: 'app_open' }), false);
  assert.equal(calls.length, 0); assert.equal(storage.size, 1, 'no identifier before fresh consent');
  storage.set(tracker.journeyConsentKey, 'accepted');
  tracker.journeyFromUsage({ metric: 'app_open' });
  await Promise.resolve();
  const first = calls[0];
  assert.equal(first.source, 'qr.app');
  assert.equal(first.consentVersion, '5'); assert.equal(first.options.keepalive, true);
  tracker.setJourneySearchContext('  Pinot  BIANCO ');
  tracker.journeyFromUsage({ metric: 'search_confirmed', label: 'pinot bianco', resultCount: 2, searchConfirmation: 'submit' });
  tracker.journeyFromUsage({ metric: 'producer_open', dimensionKey: 'producer' });
  assert.equal(calls[1].queryId, calls[2].queryId);
  assert.ok(calls[1].occurredAt < calls[2].occurredAt, 'network order is not the action order');
  tracker = load();
  await tracker.sendJourneyEvent({ kind: 'app_open' });
  assert.equal(calls.at(-1).browserId, first.browserId);
  assert.equal(calls.at(-1).sessionId, first.sessionId);
  now += 31 * 60_000;
  await tracker.sendJourneyEvent({ kind: 'app_open' });
  assert.equal(calls.at(-1).browserId, first.browserId);
  assert.notEqual(calls.at(-1).sessionId, first.sessionId);
  storage.set(tracker.journeyConsentKey, 'rejected');
  tracker.clearJourneyIdentity();
  const length = calls.length;
  tracker.journeyFromUsage({ metric: 'app_open' });
  assert.equal(await tracker.sendJourneyEvent({ kind: 'profile', role: 'sommelier' }), false);
  assert.equal(calls.length, length);
  assert.equal(storage.has('guidainfiera-analytics-browser-v3-fivi-bologna-2026'), false);
});
