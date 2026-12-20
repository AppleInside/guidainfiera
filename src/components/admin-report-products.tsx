'use client';

import './admin-usage-panel.css';
import './admin-journey-panel.css';
import { useMemo, useState } from 'react';
import { useGetAdminReportProducts, getGetAdminReportProductsQueryKey, type ReportProduct } from '@workspace/api-client-react';
import { CircleAlert, Download, RefreshCw } from 'lucide-react';
import { escapeAnalyticsCsvCell } from '@/lib/search-query-analytics';

const nf = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
type Tab = 'pre' | 'post' | 'exhibitors';
const HEAD = ['Prodotto', 'Periodo', 'Sezione', 'Voce', 'Valore', 'Unità', 'Dettaglio'];

function fmtTime(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' });
}
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report';

function productRows(p: ReportProduct, prefix: (string | number)[] = []): (string | number)[][] {
  const rows: (string | number)[][] = [];
  const base = (section: string, label: string, value: string | number, unit: string, detail: string) =>
    rows.push([...prefix, p.title, p.period, section, label, value, unit, detail]);
  base('Riepilogo', 'Browser', p.browsers, 'browser', 'Browser distinti, non persone');
  p.notes.forEach((n) => base('Nota', n, '', '', ''));
  p.sections.forEach((s) => s.items.forEach((i) => base(s.title, i.label, i.value, i.unit, i.detail)));
  return rows;
}

function save(rows: (string | number)[][], name: string) {
  const csv = rows.map((r) => r.map(escapeAnalyticsCsvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ProductView({ p, testid }: { p: ReportProduct; testid: string }) {
  return (
    <div className="journey-panel" data-testid={testid}>
      <div className="usage-kpis">
        <article className="usage-kpi"><span>Browser</span><strong>{nf.format(p.browsers)}</strong><small>browser distinti, non persone</small></article>
        <article className="usage-kpi"><span>Periodo</span><strong style={{ fontSize: 16 }}>{p.period}</strong><small>{p.title}</small></article>
      </div>
      {p.notes.length > 0 && (
        <div className="usage-note">
          <strong>Limiti e copertura</strong>
          <ul className="journey-explain">{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      )}
      {p.sections.length === 0 ? <p className="admin-empty-inline">Nessuna sezione disponibile per questo periodo.</p> :
        p.sections.map((s, si) => (
          <section className="admin-panel" key={`${s.title}-${si}`} aria-label={s.title}>
            <div className="admin-panel-heading"><div><h3>{s.title}</h3></div></div>
            {s.items.length === 0 ? <p className="admin-empty-inline">Nessuna voce in questa sezione.</p> : (
              <div className="usage-table-wrap">
                <table>
                  <caption className="sr-only">{s.title}</caption>
                  <thead><tr><th scope="col">Voce</th><th scope="col">Valore</th><th scope="col">Unità</th><th scope="col">Dettaglio</th></tr></thead>
                  <tbody>{s.items.map((it, ii) => (
                    <tr key={`${it.label}-${ii}`}><th scope="row">{it.label}</th><td>{nf.format(it.value)}</td><td>{it.unit}</td><td style={{ whiteSpace: 'normal' }}>{it.detail}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        ))}
    </div>
  );
}

export function AdminReportProducts() {
  const q = useGetAdminReportProducts({ query: { queryKey: getGetAdminReportProductsQueryKey(), refetchInterval: 60000 } });
  const [tab, setTab] = useState<Tab>('pre');
  const [search, setSearch] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const data = q.data;
  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return (data?.exhibitors ?? []).map((e, i) => ({ e, i })).filter(({ e }) => !t || `${e.name} ${e.location}`.toLowerCase().includes(t));
  }, [data, search]);

  if (q.isLoading) return <div className="admin-loading" role="status" data-testid="status-report-loading">Caricamento dei report…</div>;
  if (q.isError || !data) {
    return (
      <section className="admin-gate admin-panel-error" role="alert">
        <span className="admin-gate-icon warning" aria-hidden="true"><CircleAlert size={22} /></span>
        <h2>Report non disponibili</h2>
        <p>Il server non ha potuto caricare i report. Riprova tra poco.</p>
        <button className="admin-secondary-button" type="button" onClick={() => void q.refetch()} data-testid="button-report-retry">
          <RefreshCw size={16} aria-hidden="true" /> Riprova
        </button>
      </section>
    );
  }

  const chosen = sel !== null ? data.exhibitors[sel] : undefined;
  const current: ReportProduct | undefined = tab === 'pre' ? data.pre : tab === 'post' ? data.post : chosen?.report;
  const tabs: [Tab, string][] = [['pre', 'Pre-fiera'], ['post', 'Post-fiera'], ['exhibitors', 'Pacchetto espositori']];

  const exportCurrent = () => {
    if (tab === 'exhibitors' && chosen) save([HEAD.slice(0, 0).concat(['Espositore', 'Località', ...HEAD]), ...productRows(chosen.report, [chosen.name, chosen.location])], `report-${slug(chosen.name)}`);
    else if (tab !== 'exhibitors' && current) save([HEAD, ...productRows(current)], `report-${tab === 'pre' ? 'pre-fiera' : 'post-fiera'}`);
  };
  const exportAll = () => save(
    [['Espositore', 'Località', ...HEAD], ...data.exhibitors.flatMap((e) => productRows(e.report, [e.name, e.location]))],
    'pacchetto-espositori',
  );

  return (
    <section className="journey-panel" aria-label="Prodotti di report" data-testid="panel-admin-reports">
      <div className="admin-panel-heading">
        <div>
          <p className="admin-eyebrow">{data.edition} · generato il {fmtTime(data.generatedAt)}</p>
          <h2>Prodotti di report</h2>
        </div>
        <div className="journey-tools">
          <button className="admin-secondary-button admin-export-button" type="button" onClick={exportCurrent}
            disabled={!current || q.isFetching} data-testid="button-report-csv">
            <Download size={16} aria-hidden="true" /> Scarica CSV
          </button>
          {tab === 'exhibitors' && (
            <button className="admin-secondary-button admin-export-button" type="button" onClick={exportAll}
              disabled={data.exhibitors.length === 0 || q.isFetching} data-testid="button-report-csv-all">
              <Download size={16} aria-hidden="true" /> Scarica tutto il pacchetto
            </button>
          )}
        </div>
      </div>
      <p className="usage-note">Si contano browser, non persone. Le attività sono azioni registrate nell’app, non visite fisiche verificate né vendite.</p>

      <div className="admin-panel-tabs" role="tablist" aria-label="Prodotti di report">
        {tabs.map(([k, l]) => (
          <button key={k} className={`admin-panel-tab ${tab === k ? 'active' : ''}`} type="button" role="tab"
            aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`tab-report-${k}`}>{l}</button>
        ))}
      </div>

      {tab === 'exhibitors' && (
        <div className="admin-panel">
          <div className="journey-tools">
            <label>Cerca <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome o località" data-testid="input-report-search" style={{ minHeight: 44 }} /></label>
            <label>Espositore
              <select value={sel ?? ''} onChange={(e) => setSel(e.target.value === '' ? null : Number(e.target.value))} data-testid="select-report-exhibitor">
                <option value="">Seleziona…</option>
                {filtered.map(({ e, i }) => <option key={i} value={i}>{e.name}{e.location ? ` — ${e.location}` : ''}</option>)}
              </select>
            </label>
          </div>
          <p className="journey-sub">{nf.format(filtered.length)} di {nf.format(data.exhibitors.length)} espositori.</p>
        </div>
      )}

      {tab === 'exhibitors' && data.exhibitors.length === 0 ? (
        <p className="admin-empty-inline" data-testid="text-report-empty">Nessun report espositore disponibile.</p>
      ) : tab === 'exhibitors' && !chosen ? (
        <p className="admin-empty-inline">Scegli un espositore per vederne il report.</p>
      ) : current ? (
        <>
          {tab === 'exhibitors' && chosen && <h3>{chosen.name}{chosen.location ? ` · ${chosen.location}` : ''}</h3>}
          <ProductView p={current} testid={`report-${tab}`} />
        </>
      ) : null}
    </section>
  );
}
