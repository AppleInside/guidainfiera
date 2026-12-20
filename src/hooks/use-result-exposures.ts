'use client';

import { useEffect, useRef } from 'react';
import type { AnalyticsEventInput } from '@workspace/api-client-react';
import { observeResultExposures } from '@/lib/result-exposures';
import { normalizeWineQuery } from '@/lib/wine-search';

export function useResultExposures(
  query: string, enabled: boolean, send: (event: AnalyticsEventInput) => void,
) {
  const root = useRef<HTMLDivElement>(null);
  // One exposure per normalized query, entity and kind until this app page is reloaded.
  const seen = useRef(new Set<string>());
  const normalized = normalizeWineQuery(query);
  useEffect(() => {
    if (!enabled || !normalized) return;
    let stop: (() => void) | undefined;
    // Avoid collecting every partial result set while the user is typing.
    const timer = window.setTimeout(() => {
      if (root.current) stop = observeResultExposures(root.current, normalized, seen.current, send);
    }, 1200);
    return () => { window.clearTimeout(timer); stop?.(); };
  }, [normalized, enabled, send]);
  return root;
}
