'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useRecordSearchResults,
  type AnalyticsEventInput,
  type AnalyticsSearchResultEntity,
} from '@workspace/api-client-react';
import { ActiveUsageClock, sendUsageEvent, analyticsConsentKey } from '@/lib/usage-tracking';
import { clearJourneyIdentity, resumeJourneyDelivery } from '@/lib/journey-tracking';

const consentStorageKey = analyticsConsentKey;
export type AnalyticsConsent = 'accepted' | 'rejected' | null;

function readConsent(): AnalyticsConsent {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(consentStorageKey);
    if (stored === 'accepted' || stored === 'rejected') return stored;
    // Preserve refusals; old acceptances did not cover storing the search text.
    const previous = window.localStorage.getItem('fivi-anonymous-analytics-consent-v4')
      ?? window.localStorage.getItem('fivi-anonymous-analytics-consent-v3')
      ?? window.localStorage.getItem('fivi-anonymous-analytics-consent-v2')
      ?? window.localStorage.getItem('fivi-anonymous-analytics-consent-v1');
    return previous === 'rejected' ? 'rejected' : null;
  } catch {
    return null;
  }
}

export function useAnalyticsConsent() {
  const [consent, setConsent] = useState<AnalyticsConsent>(readConsent);
  const appOpenSent = useRef(false);
  const { mutate: recordSearchResults } = useRecordSearchResults();
  useEffect(() => {
    if (consent !== 'accepted') return;
    resumeJourneyDelivery();
    const timer = window.setInterval(resumeJourneyDelivery, 60_000);
    window.addEventListener('online', resumeJourneyDelivery);
    return () => { clearInterval(timer); window.removeEventListener('online', resumeJourneyDelivery); };
  }, [consent]);

  useEffect(() => {
    if (consent !== 'accepted') return;
    const clock = new ActiveUsageClock(performance.now());
    let visible = document.visibilityState === 'visible';
    let lastInteraction = performance.now();
    const flush = () => {
      const seconds = clock.tick(performance.now(), visible);
      if (seconds) sendUsageEvent({ metric: 'active_seconds', seconds });
    };
    const interact = () => {
      const now = performance.now();
      // Settle an idle interval before renewing activity, without sending on every scroll.
      if (now - lastInteraction > 60_000) flush();
      lastInteraction = now;
      clock.interact(now);
    };
    const visibility = () => {
      flush();
      visible = document.visibilityState === 'visible';
      if (visible) interact();
    };
    const timer = window.setInterval(flush, 15_000);
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((event) => window.addEventListener(event, interact, { passive: true }));
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, interact));
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [consent]);

  useEffect(() => {
    if (consent !== 'accepted' || appOpenSent.current) return;
    appOpenSent.current = true;
    sendUsageEvent({ metric: 'app_open' });
  }, [consent]);

  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === consentStorageKey || e.key === null) setConsent(readConsent());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const choose = useCallback((next: Exclude<AnalyticsConsent, null>) => {
    if (next === 'rejected') { clearJourneyIdentity(); appOpenSent.current = false; }
    try {
      window.localStorage.setItem(consentStorageKey, next);
    } catch {
      // Keep the explicit choice for this page session even when storage is unavailable.
    }
    setConsent(next);
  }, []);

  const reopen = useCallback(() => {
    clearJourneyIdentity();
    appOpenSent.current = false;
    try {
      window.localStorage.removeItem(consentStorageKey);
    } catch {
      // The banner still reopens for this page session.
    }
    setConsent(null);
  }, []);

  const track = useCallback((event: AnalyticsEventInput, canonicalEntityId?: string) => {
    if (consent !== 'accepted') return;
    sendUsageEvent(event, canonicalEntityId);
  }, [consent]);

  const trackSearchResults = useCallback((
    producers: AnalyticsSearchResultEntity[],
    wines: AnalyticsSearchResultEntity[],
  ) => {
    if (consent !== 'accepted' || (producers.length === 0 && wines.length === 0)) return;

    const entities = [
      ...producers.map((entity) => ({ kind: 'producer' as const, entity })),
      ...wines.map((entity) => ({ kind: 'wine' as const, entity })),
    ];
    const batchSize = 200;
    for (let index = 0; index < entities.length; index += batchSize) {
      const batch = entities.slice(index, index + batchSize);
      recordSearchResults({
        data: {
          producers: batch.filter((item) => item.kind === 'producer').map((item) => item.entity),
          wines: batch.filter((item) => item.kind === 'wine').map((item) => item.entity),
        },
      });
    }
  }, [consent, recordSearchResults]);

  return { consent, choose, reopen, track, trackSearchResults };
}