import type { AnalyticsEventInput, AnalyticsRow, AnalyticsSearchResultEntity } from '@workspace/api-client-react';

export const normalizeSearchText = (value: string) =>
  value.normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('it-IT').slice(0, 120);

export function aggregateSearchQueries(rows: AnalyticsRow[]) {
  const queries = new Map<string, { text: string; count: number; noResults: number }>();
  for (const row of rows) {
    if (row.metric !== 'search_confirmed') continue;
    const current = queries.get(row.label) ?? { text: row.label, count: 0, noResults: 0 };
    current.count += row.count;
    if (row.action === 'no_results') current.noResults += row.count;
    queries.set(row.label, current);
  }
  return [...queries.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'it-IT'));
}

export function escapeAnalyticsCsvCell(value: string | number) {
  const text = String(value);
  // Search text is untrusted: quoting alone does not stop spreadsheet formulas.
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Records only explicit confirmation or interaction with a result, never typing pauses. */
export class SearchQueryRecorder {
  private last: string | null = null;
  constructor(private readonly send: (event: AnalyticsEventInput) => void) {}
  reset() { this.last = null; }
  record(query: string, resultCount: number, producers: AnalyticsSearchResultEntity[] = [], searchConfirmation: 'submit' | 'result_action' = 'submit') {
    const label = normalizeSearchText(query);
    if (label.length < 2) { this.reset(); return; }
    if (this.last === label) return;
    this.last = label;
    this.send({ metric: 'search_confirmed', label, resultCount, searchConfirmation });
    for (const producer of producers) {
      this.send({ metric: 'producer_direct_search', ...producer });
    }
  }
}
