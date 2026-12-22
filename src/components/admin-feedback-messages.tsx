'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CircleAlert, Download, MessageSquareText, RefreshCw } from 'lucide-react';
import { escapeAnalyticsCsvCell } from '@/lib/search-query-analytics';

type FeedbackMessage = { id: number; message: string; createdAt: string };

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'medium', timeStyle: 'short' });
};

function downloadCsv(messages: FeedbackMessage[]) {
  const rows = [['Data', 'Parere'], ...messages.map((m) => [fmtTime(m.createdAt), m.message])];
  const csv = rows.map((r) => r.map(escapeAnalyticsCsvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `pareri-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opinions written in the app ("Il tuo parere"), newest first. */
export function AdminFeedbackMessages() {
  const q = useQuery({
    queryKey: ['admin-feedback-messages'],
    queryFn: async (): Promise<FeedbackMessage[]> => {
      const res = await fetch('/api/admin/feedback', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) as { messages: FeedbackMessage[] }).messages;
    },
    refetchInterval: 60000,
  });
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => {
    const t = search.trim().toLocaleLowerCase('it-IT');
    return (q.data ?? []).filter((m) => !t || m.message.toLocaleLowerCase('it-IT').includes(t));
  }, [q.data, search]);

  return (
    <section className="admin-panel admin-feedback" aria-labelledby="admin-feedback-title" data-testid="admin-feedback-messages">
      <div className="admin-panel-heading">
        <div>
          <p className="admin-eyebrow">Scritti dagli utenti</p>
          <h3 id="admin-feedback-title">Pareri{q.data ? ` (${q.data.length})` : ''}</h3>
        </div>
        <div className="admin-period-actions">
          <button className="admin-secondary-button" type="button" onClick={() => void q.refetch()} disabled={q.isFetching} data-testid="button-feedback-refresh">
            <RefreshCw size={16} aria-hidden="true" /> Aggiorna
          </button>
          <button className="admin-secondary-button" type="button" onClick={() => downloadCsv(q.data ?? [])} disabled={!q.data?.length} data-testid="button-feedback-export">
            <Download size={16} aria-hidden="true" /> CSV
          </button>
        </div>
      </div>
      {q.isLoading ? (
        <p className="admin-empty-inline" role="status">Caricamento dei pareri…</p>
      ) : q.isError ? (
        <p className="admin-feedback-error" role="alert"><CircleAlert size={16} aria-hidden="true" /> Pareri non disponibili. Riprova tra poco.</p>
      ) : !q.data?.length ? (
        <p className="admin-feedback-empty"><MessageSquareText size={18} aria-hidden="true" /> Nessun parere ricevuto finora.</p>
      ) : (
        <>
          {q.data.length > 5 && (
            <input
              className="admin-feedback-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cerca nei pareri"
              aria-label="Cerca nei pareri"
            />
          )}
          <ul className="admin-feedback-list">
            {filtered.map((m) => (
              <li key={m.id} className="admin-feedback-item">
                <time dateTime={m.createdAt}>{fmtTime(m.createdAt)}</time>
                <p>{m.message}</p>
              </li>
            ))}
          </ul>
          {filtered.length === 0 && <p className="admin-empty-inline">Nessun parere contiene “{search}”.</p>}
        </>
      )}
    </section>
  );
}
