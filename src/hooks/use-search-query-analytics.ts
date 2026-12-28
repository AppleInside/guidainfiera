'use client';

import { useEffect } from 'react';
import type { AnalyticsEventInput, AnalyticsSearchResultEntity } from '@workspace/api-client-react';
import { SearchQueryRecorder } from '@/lib/search-query-analytics';

// Shared by every mount: now that the search survives a visit to "La mia fiera",
// coming back to it must not count as a new search.
let send: (event: AnalyticsEventInput) => void = () => {};
const recorder = new SearchQueryRecorder((event) => send(event));

export function useSearchQueryAnalytics(
  query: string,
  resultCount: number,
  enabled: boolean,
  track: (event: AnalyticsEventInput) => void,
  producers: AnalyticsSearchResultEntity[],
) {
  useEffect(() => { send = track; }, [track]);
  useEffect(() => {
    if (!query.trim() || !enabled) recorder.reset();
  }, [query, enabled]);
  // Filtering remains live. A pause, blur or timer is never confirmation of search intent.
  return (confirmation: 'submit' | 'result_action' = 'submit') => {
    if (enabled) recorder.record(query, resultCount, producers, confirmation);
  };
}
