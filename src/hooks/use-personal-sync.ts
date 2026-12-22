'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@/lib/auth';
import { clearPersonalProfile, getPersonalProfile, updatePersonalProfile, type PersonalLists } from '@workspace/api-client-react';
import { applyChanges, diffLists, emptyLists, importLists, type PersonalChange } from '@/lib/personal-sync';

type Store = { state: PersonalLists; status: 'ready' | 'invalid' | 'unavailable' };
type Cache = { state: PersonalLists; pending: PersonalChange[] };
const guestKey = 'fivi-personal-list-v1';

// Home is keyed by user ID; changing identity unmounts this hook and its
// in-flight requests. Account caches and guest lists never share a storage key.
export function usePersonalSync(loadGuest: () => Store) {
  const { user } = useUser();
  const userId = user?.id;
  const key = userId ? `fivi-account-lists-v1:${userId}` : guestKey;
  const initial = useRef<{ store: Store; pending: PersonalChange[] } | null>(null);
  if (!initial.current) {
    if (!userId) initial.current = { store: loadGuest(), pending: [] };
    else {
      try {
        const raw = localStorage.getItem(key);
        const cache: Cache | null = raw ? JSON.parse(raw) : null;
        if (cache && (!Array.isArray(cache.pending) || !cache.state || !Array.isArray(cache.state.tasted))) throw new Error();
        initial.current = { store: { state: cache?.state ?? emptyLists(), status: 'ready' }, pending: cache?.pending ?? [] };
      } catch { initial.current = { store: { state: emptyLists(), status: 'invalid' }, pending: [] }; }
    }
  }
  const [store, setStore] = useState<Store>(initial.current.store);
  const storeRef = useRef(store);
  const pending = useRef(initial.current.pending);
  const active = useRef(true);
  const deleting = useRef(false);
  const flight = useRef<Promise<void> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [status, setStatus] = useState(userId ? 'loading' : 'local');
  const [error, setError] = useState<string | null>(null);
  // Lists saved on this device before signing in: shown for review, then merged or discarded.
  const [guestLists, setGuestLists] = useState<PersonalLists | null>(() => {
    if (!userId) return null;
    const guest = loadGuest().state;
    return guest.visited.length || guest.favorites.length || guest.tasted.length ||
      Object.keys(guest.tastedRatings).length || Object.keys(guest.producerRatings).length ? guest : null;
  });
  const guestHasData = guestLists !== null;
  const forgetGuest = () => {
    try { localStorage.removeItem(guestKey); } catch { /* storage unavailable: nothing to remove */ }
    setGuestLists(null);
  };
  const persist = useCallback((state: PersonalLists) => {
    let storageStatus: Store['status'] = 'ready';
    try { localStorage.setItem(key, JSON.stringify(userId ? { state, pending: pending.current } : state)); }
    catch { storageStatus = 'unavailable'; }
    if (storageStatus !== storeRef.current.status || JSON.stringify(state) !== JSON.stringify(storeRef.current.state)) {
      storeRef.current = { state, status: storageStatus };
      setStore(storeRef.current);
    }
  }, [key, userId]);

  const sync = useCallback((): Promise<void> => {
    if (!userId || !active.current || deleting.current) return Promise.resolve();
    if (flight.current) return flight.current;
    const abort = new AbortController();
    controller.current = abort;
    const work = async () => {
      if (!navigator.onLine) setStatus('offline');
      else if (pending.current.length) setStatus('syncing');
      try {
        for (let attempt = 0; attempt < 5; attempt++) {
          const remote = await getPersonalProfile({ signal: abort.signal });
          if (!active.current || deleting.current) return;
          const batch = [...pending.current];
          let saved = remote;
          if (batch.length) {
            try {
              saved = await updatePersonalProfile({ version: remote.version, state: applyChanges(remote.state, batch) }, { signal: abort.signal });
            } catch (e) {
              if ((e as { status?: number }).status === 409) continue;
              throw e;
            }
          }
          if (!active.current || deleting.current) return;
          pending.current = pending.current.slice(batch.length);
          persist(applyChanges(saved.state, pending.current));
          if (pending.current.length) continue;
          setStatus('synced'); setError(null);
          return;
        }
        throw new Error('Conflitti tra dispositivi: riprova tra poco.');
      } catch (e) {
        if (!active.current || abort.signal.aborted || deleting.current) return;
        console.warn('Sincronizzazione non riuscita:', (e as { status?: number }).status ?? (e as Error)?.message ?? e);
        setStatus(navigator.onLine ? 'error' : 'offline');
        setError((e as { status?: number }).status === 401
          ? 'La sessione è scaduta. Accedi di nuovo: le modifiche restano su questo browser.'
          : 'Sincronizzazione non riuscita. Le modifiche restano su questo browser e verranno ritentate.');
      }
    };
    const run: Promise<void> = work().finally(() => { if (flight.current === run) flight.current = null; });
    flight.current = run;
    return run;
  }, [userId, persist]);

  useEffect(() => {
    active.current = true;
    void sync();
    const retry = () => { void sync(); };
    const visible = () => { if (document.visibilityState === 'visible') retry(); };
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    document.addEventListener('visibilitychange', visible);
    const interval = window.setInterval(visible, 15000);
    return () => {
      // An aborted run must not be reused when the effect mounts again.
      active.current = false; controller.current?.abort(); flight.current = null;
      window.clearInterval(interval);
      window.removeEventListener('online', retry);
      window.removeEventListener('focus', retry);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [sync]);

  const update = (change: (state: PersonalLists) => PersonalLists) => {
    if (deleting.current) return;
    const next = change(storeRef.current.state);
    if (userId) pending.current.push(...diffLists(storeRef.current.state, next));
    persist(next);
    if (userId) { setStatus('syncing'); void sync(); }
  };
  // The merged lists are queued in the account cache first, so the device copy can go.
  const importGuest = () => {
    update((state) => importLists(state, loadGuest().state));
    forgetGuest();
  };
  const discardGuest = forgetGuest;
  const clear = async () => {
    if (!userId) return;
    deleting.current = true;
    setStatus('syncing');
    try {
      await flight.current;
      const saved = await clearPersonalProfile();
      if (!active.current) return;
      pending.current = [];
      persist(saved.state);
      setStatus('synced'); setError(null);
    } catch (e) {
      setStatus('error'); setError('Eliminazione non riuscita. I dati non sono stati rimossi da questo browser.');
      throw e;
    } finally { deleting.current = false; }
  };
  return { store, storeRef, update, status, error, guestHasData, guestLists, importGuest, discardGuest, retry: () => { void sync(); }, clear };
}
