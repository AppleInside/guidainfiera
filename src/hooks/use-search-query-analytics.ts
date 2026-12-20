'use client';

import { useEffect, useMemo } from 'react';
import type { AnalyticsEventInput, AnalyticsSearchResultEntity } from '@workspace/api-client-react';
import { SearchQueryRecorder } from '@/lib/search-query-analytics';

export function useSearchQueryAnalytics(
  query: string,
  resultCount: number,
  enabled: boolean,
  track: (event: AnalyticsEventInput) => void,
  producers: AnalyticsSearchResultEntity[],
) {
  const recorder = useMemo(() => new SearchQueryRecorder(track), [track]);
  useEffect(() => {
    if (!query.trim() || !enabled) recorder.reset();
  }, [query, enabled, recorder]);
  // Filtering remains live. A pause, blur or timer is never confirmation of search intent.
  return (confirmation: 'submit' | 'result_action' = 'submit') => {
    if (enabled) recorder.record(query, resultCount, producers, confirmation);
  };
}
