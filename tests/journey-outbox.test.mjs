import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// A deterministic transactional store; all production enqueue/flush logic runs unchanged.
function fakeIndexedDb(rows) {
  return { open: () => {
    const request = {};
    queueMicrotask(() => {
      request.result = {
        transaction: () => {
          let pending = 0;
          const tx = {};
          const run = fn => {
            const r = {}; pending++;
            queueMicrotask(() => { r.result = fn(); r.onsuccess?.(); pending--; });
            return r;
          };
          tx.objectStore = () => ({
            getAll: () => run(() => [...rows.values()]),
            put: value => run(() => rows.set(value.eventId, structuredClone(value))),
            delete: key => run(() => rows.delete(key)),
            clear: () => run(() => rows.clear()),
          });
          const done = () => pending ? queueMicrotask(done) : tx.oncomplete?.();
          queueMicrotask(done);
          return tx;
        },
      };
      request.onsuccess?.();
    });
    return request;
  } };
}
test('offline queue persists original event ID/time, retries lost acknowledgements, clears on refusal and expires', async () => {
  const rows = new Map(), serverRows = new Map(), calls = [];
  let consent = true, online = false, loseAck = true;
  const load = () => {
    const context = vm.createContext({
      exports: {}, indexedDB: fakeIndexedDb(rows), navigator: { get onLine() { return online; } },
      require: () => ({ recordJourneyEvent: async event => {
        calls.push(structuredClone(event));
        if (!serverRows.has(event.eventId)) serverRows.set(event.eventId, event);
        if (loseAck) { loseAck = false; throw new Error('response lost'); }
        return { accepted: true };
      } }),
    });
    vm.runInContext(ts.transpileModule(readFileSync(new URL('../src/lib/journey-outbox.ts', import.meta.url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText, context);
    return context.exports;
  };
  let outbox = load();
  const event = { eventId: 'stable-id', occurredAt: new Date(Date.now() - 86400000).toISOString(), sessionId: 'original-session', editionId: 'fivi-bologna-2026' };
  assert.equal(await outbox.deliverJourneyEvent(event, () => consent), false);
  assert.equal(rows.size, 1); assert.equal(calls.length, 0);
  outbox = load(); online = true;
  await outbox.flushJourneyOutbox(() => consent);
  assert.equal(rows.size, 1, 'lost acknowledgement keeps the event for retry');
  await outbox.flushJourneyOutbox(() => consent);
  assert.equal(rows.size, 0); assert.equal(calls.length, 2); assert.equal(serverRows.size, 1);
  assert.equal(calls[0].eventId, calls[1].eventId);
  assert.equal(calls[1].occurredAt, event.occurredAt);
  assert.equal(calls[1].sessionId, 'original-session');
  online = false;
  await outbox.deliverJourneyEvent({ ...event, eventId: 'revoke' }, () => consent);
  consent = false;
  await outbox.clearJourneyOutbox(); online = true;
  await outbox.flushJourneyOutbox(() => consent);
  assert.equal(rows.size, 0); assert.equal(calls.length, 2);
  consent = true;
  rows.set('expired', { eventId: 'expired', event: { ...event, eventId: 'expired', occurredAt: new Date(Date.now() - 8 * 86400000).toISOString() } });
  await outbox.flushJourneyOutbox(() => consent);
  assert.equal(rows.size, 0); assert.equal(calls.length, 2);
});
