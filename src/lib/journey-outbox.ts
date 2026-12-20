import { recordJourneyEvent, type JourneyEventInput } from '@workspace/api-client-react';

type Entry = { eventId: string; event: JourneyEventInput };
const maxAge = 7 * 86_400_000;
let database: Promise<IDBDatabase> | null = null;
function open() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('guidainfiera-statistics-outbox', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('events', { keyPath: 'eventId' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = null; reject(request.error); };
  });
  return database;
}
async function edit<T>(fn: (store: IDBObjectStore, resolve: (value: T) => void) => void): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('events', 'readwrite');
    let value: T;
    fn(tx.objectStore('events'), next => { value = next; });
    tx.oncomplete = () => resolve(value);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export async function clearJourneyOutbox() {
  try { await edit<void>((store, resolve) => { store.clear(); resolve(); }); } catch { /* unavailable storage */ }
}
let flushing: Promise<Set<string>> | null = null;
export function flushJourneyOutbox(allowed: (event?: JourneyEventInput) => boolean): Promise<Set<string>> {
  if (flushing) return flushing;
  flushing = (async () => {
    const delivered = new Set<string>();
    if (!allowed()) return delivered;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return delivered;
    try {
      const rows = await edit<Entry[]>((store, resolve) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
      });
      rows.sort((a, b) => a.event.occurredAt.localeCompare(b.event.occurredAt));
      for (const entry of rows) {
        if (!allowed()) break;
        if (!allowed(entry.event) || Date.now() - Date.parse(entry.event.occurredAt) > maxAge) {
          await edit<void>((store, resolve) => { store.delete(entry.eventId); resolve(); }); continue;
        }
        try {
          const result = await recordJourneyEvent(entry.event, { keepalive: JSON.stringify(entry.event).length < 45_000 });
          if (!result.accepted) break;
          delivered.add(entry.eventId);
          await edit<void>((store, resolve) => { store.delete(entry.eventId); resolve(); });
        } catch (error) {
          const status = (error as { status?: number }).status;
          if (status && status >= 400 && status < 500 && status !== 429) {
            await edit<void>((store, resolve) => { store.delete(entry.eventId); resolve(); });
            continue;
          }
          break; // Keep original ID, session and action time for network/5xx/429 retries.
        }
      }
    } catch { /* IndexedDB unavailable; caller uses direct delivery instead. */ }
    return delivered;
  })().finally(() => { flushing = null; });
  return flushing;
}
export async function deliverJourneyEvent(event: JourneyEventInput, allowed: (event?: JourneyEventInput) => boolean): Promise<boolean> {
  if (!allowed(event)) return false;
  try {
    await edit<void>((store, resolve) => {
      // Transactional across tabs: no read-modify-write localStorage queue.
      const all = store.getAll();
      all.onsuccess = () => {
        const rows = all.result as Entry[];
        rows.sort((a, b) => a.event.occurredAt.localeCompare(b.event.occurredAt));
        for (const stale of rows.filter(row => Date.now() - Date.parse(row.event.occurredAt) > maxAge)) store.delete(stale.eventId);
        if (rows.length >= 500) store.delete(rows[0].eventId);
        store.put({ eventId: event.eventId, event }); resolve();
      };
    });
    // A flush already in progress may have read before this enqueue. Wait, then include this event.
    if (flushing && (await flushing).has(event.eventId)) return true;
    return (await flushJourneyOutbox(allowed)).has(event.eventId);
  } catch {
    if (!allowed(event)) return false;
    return recordJourneyEvent(event, { keepalive: JSON.stringify(event).length < 45_000 }).then(r => r.accepted).catch(() => false);
  }
}
