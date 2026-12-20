'use client';

import { useMemo, useState } from 'react';
import type { AnalyticsRow } from '@workspace/api-client-react';
import { aggregateSearchQueries } from '@/lib/search-query-analytics';
import './admin-search-queries.css';

const nf = new Intl.NumberFormat('it-IT');
const pageSize = 25;

export function AdminSearchQueries({ rows }: { rows: AnalyticsRow[] }) {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const queries = useMemo(() => aggregateSearchQueries(rows), [rows]);
  const filtered = queries.filter((row) => row.text.includes(filter.trim().toLocaleLowerCase('it-IT')));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  return (
    <section className="admin-panel admin-search-queries" aria-labelledby="admin-queries-title" data-testid="panel-admin-search-queries">
      <div className="admin-panel-heading">
        <div>
          <p className="admin-eyebrow">Testi cercati · periodo selezionato</p>
          <h3 id="admin-queries-title">Cosa cercano gli utenti</h3>
        </div>
        <strong>{nf.format(queries.reduce((sum, row) => sum + row.count, 0))} ricerche</strong>
      </div>
      <p>Termini raggruppati senza distinzione tra maiuscole e minuscole. Una ricerca viene contata solo con Cerca o un’azione su un risultato, mai per una pausa nella digitazione.
        Le vecchie query dopo pausa restano nell’export storico, separate dalle ricerche confermate.
        Solo con consenso aggiornato; nessun dato retroattivo. Le ricerche sono incluse nell’esportazione CSV.</p>
      <label>
        Filtra i termini
        <input type="search" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); }}
          placeholder="Es. pinot bianco" data-testid="input-admin-query-filter" />
      </label>
      {filtered.length === 0 ? (
        <p className="admin-empty-inline">{queries.length ? 'Nessun termine corrisponde al filtro.' : 'Nessuna ricerca testuale registrata nel periodo.'}</p>
      ) : (
        <>
          <div className="usage-table-wrap">
            <table>
              <caption className="sr-only">Termini cercati, numero di ricerche e ricerche senza risultati</caption>
              <thead><tr><th scope="col">Termine cercato</th><th scope="col">Ricerche</th><th scope="col">Senza risultati</th></tr></thead>
              <tbody>
                {filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row) => (
                  <tr key={row.text}><th scope="row">{row.text}</th><td>{nf.format(row.count)}</td><td>{nf.format(row.noResults)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && <nav className="admin-query-pages" aria-label="Pagine dei termini cercati">
            <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Precedenti</button>
            <span>{currentPage + 1} / {pages}</span>
            <button type="button" disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>Successivi</button>
          </nav>}
        </>
      )}
    </section>
  );
}
