'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import {
  getGetAdminAnalyticsQueryKey,
  useGetAdminAnalytics,
  type AnalyticsRow,
} from '@workspace/api-client-react';
import { useSignOut, useUser } from '@/lib/auth';
import { ChevronLeft, ChevronUp, CircleAlert, Download, LogOut, RefreshCw, ServerCog } from 'lucide-react';
import { Link } from '@/lib/router';
import { AdminUsagePanel, AdminAnalyticsReset } from '@/components/admin-usage-panel';
import { Button } from '@/components/ui/button';
import { AdminSearchQueries } from '@/components/admin-search-queries';
import { AdminJourneyPanel } from '@/components/admin-journey-panel';
import { AdminReportProducts } from '@/components/admin-report-products';
import { AdminFeedbackMessages } from '@/components/admin-feedback-messages';
import { escapeAnalyticsCsvCell } from '@/lib/search-query-analytics';

type MetricRow = {
  label: string;
  count: number;
  key: string;
  average?: number;
  value?: string;
  detail?: string;
};

const metricLabels: Record<string, string> = {
  app_open: 'Apertura guida',
  search_mode: 'Modalità di ricerca',
  region_selected: 'Regione selezionata',
  producer_visited: 'Banco segnato visitato',
  producer_favorite: 'Azione sui preferiti',
  wine_tasted: 'Vino segnato assaggiato',
  feedback_useful: 'Feedback positivo',
  feedback_not_useful: 'Feedback negativo',
  feedback_rating: 'Valutazione a stelle',
  producer_search: 'Inclusione vignaiolo nei risultati (storico)',
  producer_direct_search: 'Vignaiolo cercato per nome',
  producer_open: 'Lista vini del vignaiolo aperta',
  wine_search: 'Inclusione vino nei risultati (storico)',
  producer_exposure: 'Esposizione vignaiolo a schermo',
  wine_exposure: 'Esposizione vino a schermo',
  producer_rating: 'Valutazione vignaiolo',
  wine_rating: 'Valutazione vino',
  share: 'Condivisione avviata',
  active_seconds: 'Tempo attivo (secondi)',
  search_query: 'Testo storico dopo pausa — non confermato',
  search_confirmed: 'Ricerca confermata',
};

const actionLabels: Record<string, string> = {
  count: 'Selezione',
  no_results: 'Ricerca senza risultati',
  added: 'Aggiunta',
  removed: 'Rimozione',
  'rating-1': 'Valutazione 1 stella',
  'rating-2': 'Valutazione 2 stelle',
  'rating-3': 'Valutazione 3 stelle',
  'rating-4': 'Valutazione 4 stelle',
  'rating-5': 'Valutazione 5 stelle',
};

const formatCount = (count: number) => new Intl.NumberFormat('it-IT').format(count);
const formatAverage = (rating: number) =>
  new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rating);
const minimumVotesForWineRanking = 3;

function actionLabelForRow(row: AnalyticsRow) {
  if (row.metric === 'search_query' || row.metric === 'search_confirmed') return row.action === 'no_results' ? 'Ricerca senza risultati' : 'Ricerca con risultati';
  if (row.metric === 'feedback_useful') return 'Voto positivo';
  if (row.metric === 'feedback_not_useful') return 'Voto negativo';
  if (row.metric === 'feedback_rating') return 'Valutazione';
  if (row.metric === 'producer_search' || row.metric === 'wine_search') return 'Inclusione nella lista, non visualizzazione';
  if (row.metric === 'producer_exposure' || row.metric === 'wine_exposure') return 'Esposizione ≥50% per ≥1 secondo';
  return actionLabels[row.action] ?? row.action;
}

function downloadAnalyticsCsv(rows: AnalyticsRow[], days: number) {
  const escapeCell = escapeAnalyticsCsvCell;
  const records: (string | number)[][] = [
    ['Giorno', 'Attività', 'Elemento', 'Azione', 'Conteggio'],
    ...rows.map((row) => [
      row.day.split('-').reverse().join('/'),
      metricLabels[row.metric] ?? row.metric,
      row.label || '—',
      actionLabelForRow(row),
      row.count,
    ]),
  ];
  const csv = records.map((record) => record.map(escapeCell).join(';')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `statistiche-guidainfiera-${days}-giorni-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function groupRows(rows: AnalyticsRow[], metric: string, action?: string): MetricRow[] {
  const totals = new Map<string, MetricRow>();
  rows.forEach((row) => {
    if (row.metric !== metric || (action && row.action !== action)) return;
    const key = `${row.dimensionKey || metric}|${row.label}`;
    const current = totals.get(key);
    if (current) current.count += row.count;
    else totals.set(key, { key, label: row.label || 'Altro', count: row.count });
  });
  return [...totals.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it-IT')).slice(0, 5);
}

function totalFor(rows: AnalyticsRow[], metric: string) {
  return rows.reduce((total, row) => total + (row.metric === metric ? row.count : 0), 0);
}

function ratingRows(rows: AnalyticsRow[], metric: 'producer_rating' | 'wine_rating'): MetricRow[] {
  const totals = new Map<string, { key: string; label: string; count: number; score: number }>();
  rows.forEach((row) => {
    if (row.metric !== metric) return;
    const rating = Number(/^rating-([1-5])$/.exec(row.action)?.[1]);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
    const key = `${row.dimensionKey || metric}|${row.label}`;
    const current = totals.get(key);
    if (current) {
      current.count += row.count;
      current.score += rating * row.count;
    } else {
      totals.set(key, { key, label: row.label || 'Altro', count: row.count, score: rating * row.count });
    }
  });
  return [...totals.values()]
    .map(({ key, label, count, score }) => ({ key, label, count, average: score / count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it-IT'));
}

function appRatingStats(rows: AnalyticsRow[]) {
  const distribution = new Map([1, 2, 3, 4, 5].map((rating) => [rating, 0]));
  rows.forEach((row) => {
    if (row.metric !== 'feedback_rating') return;
    const rating = Number(/^rating-([1-5])$/.exec(row.dimensionKey)?.[1]);
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      distribution.set(rating, (distribution.get(rating) ?? 0) + row.count);
    }
  });
  const count = [...distribution.values()].reduce((sum, value) => sum + value, 0);
  const totalStars = [...distribution.entries()].reduce((sum, [rating, value]) => sum + rating * value, 0);
  return {
    count,
    totalStars,
    average: count ? totalStars / count : null,
    distribution: [...distribution.entries()].map(([rating, votes]) => ({ rating, votes })),
  };
}

function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const value = error as { status?: unknown; response?: { status?: unknown } };
  if (typeof value.status === 'number') return value.status;
  return typeof value.response?.status === 'number' ? value.response.status : undefined;
}

function AdminShell({ children }: { children: ReactNode }) {
  return (
    <main className="admin-shell">
      <div className="admin-wrap">
        <header className="admin-header">
          <Link className="admin-brand" href="/" data-testid="link-admin-home">
            <img className="brand-logo admin-brand-logo" src="/guidainfiera-logo-dark.png?v=2"
              width={1065} height={219} alt="Guida in Fiera — Torna alla guida" />
          </Link>
          <Link className="admin-back-link" href="/" data-testid="link-back-to-guide">
            <ChevronLeft size={16} aria-hidden="true" />
            Torna alla guida
          </Link>
        </header>
        {children}
        <footer className="admin-footer">Accesso riservato · Statistiche aggregate e anonime</footer>
      </div>
    </main>
  );
}

function TopItems({
  title,
  rows,
  emptyLabel,
  eyebrow = 'Numero di azioni · una persona può contare più volte',
}: {
  title: string;
  rows: MetricRow[];
  emptyLabel: string;
  eyebrow?: string;
}) {
  return (
    <section className="admin-panel admin-top-items">
      <div className="admin-panel-heading">
        <div>
          <p className="admin-eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="admin-empty-inline">{emptyLabel}</p>
      ) : (
        <ol className="admin-ranked-list">
          {rows.map((row, index) => (
            <li key={row.key} data-testid={`row-admin-top-${index}`}>
              <span className="admin-rank">{String(index + 1).padStart(2, '0')}</span>
              <span className="admin-ranked-label">{row.label}</span>
              <span className="admin-ranked-value">
                <strong>{row.value ?? formatCount(row.count)}</strong>
                {row.detail && <small>{row.detail}</small>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const adminSections = [
  { id: 'riepilogo', title: 'Riepilogo' },
  { id: 'pareri', title: 'Pareri' },
  { id: 'utilizzo', title: 'Utilizzo' },
  { id: 'azioni', title: 'Azioni dei visitatori' },
  { id: 'ricerche', title: 'Ricerche' },
  { id: 'valutazioni', title: 'Valutazioni' },
  { id: 'visibilita', title: 'Visibilità a schermo' },
  { id: 'percorso', title: 'Percorso nella fiera' },
  { id: 'report', title: 'Report per espositori' },
  { id: 'gestione', title: 'Gestione dati' },
] as const;
type AdminSectionId = typeof adminSections[number]['id'];

/** One numbered block of the admin page, reachable from the index at the top. */
function AdminSection({ id, description, children }: { id: AdminSectionId; description?: ReactNode; children: ReactNode }) {
  const index = adminSections.findIndex((section) => section.id === id);
  return (
    <section className="admin-section" id={`admin-${id}`} aria-labelledby={`admin-${id}-title`}>
      <header className="admin-section-head">
        <span className="admin-section-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <h2 id={`admin-${id}-title`}>{adminSections[index].title}</h2>
          {description && <p>{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export default function AdminPage() {
  const { isLoaded, isSignedIn } = useUser();
  const signOut = useSignOut();
  const [days, setDays] = useState(30);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const analyticsKey = getGetAdminAnalyticsQueryKey({ days });
  const analytics = useGetAdminAnalytics(
    { days },
    { query: { enabled: isSignedIn === true, queryKey: analyticsKey, refetchInterval: 30000 } },
  );

  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 360);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  const rows = analytics.data?.rows ?? [];
  const appRating = useMemo(() => appRatingStats(rows), [rows]);
  const topRegions = useMemo(() => groupRows(rows, 'region_selected', 'count'), [rows]);
  const topVisited = useMemo(() => groupRows(rows, 'producer_visited', 'added'), [rows]);
  const topFavorites = useMemo(() => groupRows(rows, 'producer_favorite', 'added'), [rows]);
  const topTasted = useMemo(() => groupRows(rows, 'wine_tasted', 'added'), [rows]);
  const topProducerImpressions = useMemo(
    () => groupRows(rows, 'producer_search', 'count').map((row) => ({
      ...row,
      value: `${formatCount(row.count)} inclusioni`,
    })),
    [rows],
  );
  const topSearchedProducers = useMemo(
    () => groupRows(rows, 'producer_direct_search', 'count'),
    [rows],
  );
  const topOpenedProducers = useMemo(
    () => groupRows(rows, 'producer_open', 'count'),
    [rows],
  );
  const topExposedProducers = useMemo(
    () => groupRows(rows, 'producer_exposure', 'count'),
    [rows],
  );
  const topExposedWines = useMemo(
    () => groupRows(rows, 'wine_exposure', 'count'),
    [rows],
  );
  const topSearchedWines = useMemo(
    () => groupRows(rows, 'wine_search', 'count').map((row) => ({
      ...row,
      value: `${formatCount(row.count)} inclusioni`,
    })),
    [rows],
  );
  const topVotedProducers = useMemo(
    () => ratingRows(rows, 'producer_rating').slice(0, 5).map((row) => ({
      ...row,
      value: `${formatCount(row.count)} voti`,
      detail: `Media ${formatAverage(row.average ?? 0)} / 5`,
    })),
    [rows],
  );
  const topVotedWines = useMemo(
    () => ratingRows(rows, 'wine_rating').slice(0, 5).map((row) => ({
      ...row,
      value: `${formatCount(row.count)} voti`,
      detail: `Media ${formatAverage(row.average ?? 0)} / 5`,
    })),
    [rows],
  );
  const bestWines = useMemo(
    () => ratingRows(rows, 'wine_rating')
      .filter((row) => row.count >= minimumVotesForWineRanking)
      .sort((a, b) => (b.average ?? 0) - (a.average ?? 0) || b.count - a.count || a.label.localeCompare(b.label, 'it-IT'))
      .slice(0, 5)
      .map((row) => ({
        ...row,
        value: `${formatAverage(row.average ?? 0)} / 5`,
        detail: `${formatCount(row.count)} voti`,
      })),
    [rows],
  );
  const worstWines = useMemo(
    () => ratingRows(rows, 'wine_rating')
      .filter((row) => row.count >= minimumVotesForWineRanking)
      .sort((a, b) => (a.average ?? 0) - (b.average ?? 0) || b.count - a.count || a.label.localeCompare(b.label, 'it-IT'))
      .slice(0, 5)
      .map((row) => ({
        ...row,
        value: `${formatAverage(row.average ?? 0)} / 5`,
        detail: `${formatCount(row.count)} voti`,
      })),
    [rows],
  );
  const sortedRows = useMemo(
    () => rows
      .filter((row) => row.metric !== 'hourly_open' && row.metric !== 'hourly_activity')
      .sort((a, b) => b.day.localeCompare(a.day) || b.count - a.count || a.label.localeCompare(b.label, 'it-IT')),
    [rows],
  );
  const isForbidden = getErrorStatus(analytics.error) === 403;
  const isUnauthorized = getErrorStatus(analytics.error) === 401;

  if (!isLoaded) {
    return <AdminShell><div className="admin-loading" role="status">Verifica dell’accesso…</div></AdminShell>;
  }

  if (!isSignedIn) {
    return (
      <AdminShell>
        <section className="admin-gate">
          <span className="admin-gate-icon" aria-hidden="true"><ServerCog size={22} /></span>
          <p className="admin-eyebrow">Area riservata</p>
          <h1>Accesso amministratore</h1>
          <p>Accedi per consultare le statistiche aggregate.</p>
          <Link className="admin-primary-link" href="/sign-in?admin=1" data-testid="link-admin-sign-in">Accedi</Link>
        </section>
      </AdminShell>
    );
  }

  if (isForbidden || isUnauthorized) {
    return (
      <AdminShell>
        <section className="admin-gate" role="alert">
          <span className="admin-gate-icon warning" aria-hidden="true"><CircleAlert size={22} /></span>
          <p className="admin-eyebrow">Accesso non autorizzato</p>
          <h1>Questa area è riservata</h1>
          <p>Questo account non può consultare i dati di amministrazione.</p>
          <Button
            className="admin-secondary-button"
            type="button"
            onClick={() => void signOut({ redirectUrl: '/' })}
            data-testid="button-admin-sign-out-denied"
          >
            <LogOut size={16} aria-hidden="true" />
            Esci e cambia account
          </Button>
        </section>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <section className="admin-intro">
        <div>
          <h1>Statistiche della guida</h1>
        </div>
      </section>

      <section className="admin-tab-panel">
        {analytics.isLoading ? (
          <div className="admin-loading" role="status">Caricamento delle statistiche…</div>
        ) : analytics.isError ? (
          <section className="admin-gate admin-panel-error" role="alert">
            <span className="admin-gate-icon warning" aria-hidden="true"><CircleAlert size={22} /></span>
            <h2>Dati non disponibili</h2>
            <p>Il server non ha potuto caricare le statistiche. Riprova tra poco.</p>
            <Button className="admin-secondary-button" type="button" onClick={() => void analytics.refetch()} data-testid="button-admin-retry-statistics">
              <RefreshCw size={16} aria-hidden="true" />
              Riprova
            </Button>
          </section>
        ) : (
          <>
            <div className="admin-toolbar">
              <nav className="admin-section-nav" aria-label="Sezioni delle statistiche">
                {adminSections.map((section, index) => (
                  <a key={section.id} href={`#admin-${section.id}`}><span>{index + 1}</span>{section.title}</a>
                ))}
              </nav>
              <div className="admin-period-actions">
                <label className="admin-period">
                  <span>Ultimi</span>
                  <select
                    value={days}
                    onChange={(event) => setDays(Number(event.target.value))}
                    aria-label="Intervallo statistiche"
                    data-testid="select-admin-days"
                  >
                    <option value={7}>7 giorni</option>
                    <option value={30}>30 giorni</option>
                    <option value={90}>90 giorni</option>
                  </select>
                </label>
                <Button
                  className="admin-secondary-button admin-export-button"
                  type="button"
                  onClick={() => downloadAnalyticsCsv(sortedRows, days)}
                  disabled={sortedRows.length === 0 || analytics.isFetching}
                  data-testid="button-admin-export-csv"
                >
                  <Download size={16} aria-hidden="true" />
                  Scarica CSV
                </Button>
              </div>
            </div>

            <AdminSection id="riepilogo" description="I numeri principali del periodo scelto.">
              <details className="admin-howto">
                <summary>Come leggere questi numeri</summary>
                <p>
              Questi numeri contano le azioni fatte nell’app, non le persone: la stessa persona può contare più volte. Arrivano solo da chi ha accettato le statistiche.
              Aggiunte, rimozioni e voti in questa sezione sono cronologia delle modifiche, non stato corrente.
              I voti ripetuti possono incidere sulle medie storiche: per i voti correnti deduplicati e i preferiti osservati usa i prodotti report qui sotto.
              Le ricerche per nome, le aperture, le esposizioni a schermo e le inclusioni storiche sono misure distinte.
              Le ricerche per nome corrispondono al nome del vignaiolo (almeno 3 caratteri), non ai suoi vini o alla località.
              Le esposizioni richiedono almeno il 50% visibile per un secondo con pagina attiva e senza una finestra sovrapposta;
              i vini devono essere aperti. Ogni elemento è contato una sola volta per ricerca normalizzata durante questa apertura dell’app:
              ricaricare la pagina riavvia la deduplicazione. L’esposizione non dimostra lettura o interesse.
              I dati storici non sono riclassificati. Le soglie di {minimumVotesForWineRanking} voti nelle medie dei vini sono solo filtri minimi,
              non garanzie di solidità statistica.
                </p>
              </details>
            <section className="admin-metric-grid" aria-label="Riepilogo statistiche">
              {[
                { metric: 'app_open', label: 'Aperture guida', note: 'aperture con consenso, non persone uniche' },
                { metric: 'search_mode', label: 'Modalità scelte', note: 'selezioni di ricerca' },
                { metric: 'region_selected', label: 'Regioni', note: 'selezioni di regione' },
                { metric: 'producer_visited', label: 'Visite segnate', note: 'aggiunte e rimozioni' },
                { metric: 'wine_tasted', label: 'Assaggi', note: 'aggiunte e rimozioni' },
                { metric: 'feedback_useful', label: 'Feedback positivi', note: 'voti utili ricevuti' },
                { metric: 'feedback_not_useful', label: 'Feedback negativi', note: 'voti non utili ricevuti' },
              ].map((item) => (
                <article className="admin-metric" key={item.metric} data-testid={`metric-admin-${item.metric}`}>
                  <span>{item.label}</span>
                  <strong>{formatCount(totalFor(rows, item.metric))}</strong>
                  <small>{item.note}</small>
                </article>
              ))}
              {(['added', 'removed'] as const).map((action) => (
                <article className="admin-metric" key={action} data-testid={`metric-admin-favorites-${action}`}>
                  <span>{action === 'added' ? 'Aggiunte ai preferiti' : 'Rimozioni dai preferiti'}</span>
                  <strong>{formatCount(rows.reduce((sum, row) => sum + (
                    row.metric === 'producer_favorite' && row.action === action ? row.count : 0
                  ), 0))}</strong>
                  <small>azioni ripetibili, non persone né preferiti attuali</small>
                </article>
              ))}
              <article className="admin-metric admin-app-rating-metric" data-testid="metric-admin-app-rating">
                <span>Valutazione dell’app</span>
                <strong>{appRating.average === null ? '—' : `${formatAverage(appRating.average)} / 5`}</strong>
                <small>{formatCount(appRating.totalStars)} stelle totali · {formatCount(appRating.count)} voti</small>
              </article>
            </section>
            <section className="admin-panel admin-rating-distribution" aria-label="Distribuzione delle stelle per l’app">
              <div className="admin-panel-heading">
                <div>
                  <p className="admin-eyebrow">Valutazioni dell’app</p>
                  <h3>Distribuzione delle stelle</h3>
                </div>
              </div>
              {appRating.count === 0 ? (
                <p className="admin-empty-inline">Non sono ancora arrivate valutazioni nel periodo selezionato.</p>
              ) : (
                <div className="admin-rating-bars">
                  {appRating.distribution.slice().reverse().map(({ rating, votes }) => (
                    <div className="admin-rating-bar-row" key={rating}>
                      <span>{rating} {rating === 1 ? 'stella' : 'stelle'}</span>
                      <div className="admin-rating-bar-track" aria-hidden="true">
                        <div style={{ width: `${appRating.count ? (votes / appRating.count) * 100 : 0}%` }} />
                      </div>
                      <strong>{formatCount(votes)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
            </AdminSection>

            <AdminSection id="pareri" description="I messaggi scritti dagli utenti in «Cosa possiamo migliorare?».">
              <AdminFeedbackMessages />
            </AdminSection>

            <AdminSection id="utilizzo" description="Condivisioni, tempo di utilizzo e visite giorno per giorno.">
              <AdminUsagePanel rows={rows} days={days} />
            </AdminSection>

            <AdminSection id="azioni" description="Quante volte sono state scelte regioni e segnati visitati, preferiti e assaggi.">
              <div className="admin-top-grid">
                <TopItems title="Regioni selezionate" eyebrow="Volte in cui è stata scelta · non persone diverse" rows={topRegions} emptyLabel="Nessuna regione selezionata." />
                <TopItems title="Vignaioli più aperti" eyebrow="Aperture della lista vini · esclusa la chiusura" rows={topOpenedProducers} emptyLabel="Nessuna apertura registrata dal nuovo rilevamento." />
                <TopItems title="Aggiunte ai visitati per vignaiolo" eyebrow="Volte in cui è stato segnato «Visitato»" rows={topVisited} emptyLabel="Nessuna visita segnata." />
                <TopItems title="Aggiunte ai preferiti per vignaiolo" eyebrow="Volte in cui è stato salvato" rows={topFavorites} emptyLabel="Nessun preferito aggiunto." />
                <TopItems title="Aggiunte agli assaggiati per vino" eyebrow="Volte in cui è stato segnato «Assaggiato»" rows={topTasted} emptyLabel="Nessun assaggio segnato." />
              </div>
            </AdminSection>

            <AdminSection id="ricerche" description="Cosa scrivono gli utenti nella barra di ricerca e quali vignaioli cercano per nome.">
              <AdminSearchQueries rows={rows} />
              <div className="admin-top-grid">
                <TopItems title="Vignaioli cercati per nome" eyebrow="Ricerche intenzionali · non apparizioni generiche" rows={topSearchedProducers} emptyLabel="Nessuna ricerca per nome registrata dal nuovo rilevamento." />
              </div>
            </AdminSection>

            <AdminSection id="valutazioni" description="Stelle date a vignaioli e vini.">
              <div className="admin-top-grid">
                <TopItems title="Vignaioli più votati" rows={topVotedProducers} eyebrow="Numero di valutazioni" emptyLabel="Nessuna valutazione di vignaiolo registrata." />
                <TopItems title="Vini più votati" rows={topVotedWines} eyebrow="Numero di valutazioni" emptyLabel="Nessuna valutazione di vino registrata." />
                <TopItems title="Medie dei vini più alte (indicative)" rows={bestWines} eyebrow={`Campione limitato · almeno ${minimumVotesForWineRanking} voti`} emptyLabel={`Servono almeno ${minimumVotesForWineRanking} voti per mostrare una media.`} />
                <TopItems title="Medie dei vini più basse (indicative)" rows={worstWines} eyebrow={`Campione limitato · almeno ${minimumVotesForWineRanking} voti`} emptyLabel={`Servono almeno ${minimumVotesForWineRanking} voti per mostrare una media.`} />
              </div>
            </AdminSection>

            <AdminSection id="visibilita" description="Quali vignaioli e vini sono stati davvero visti sullo schermo.">
              <div className="admin-top-grid">
                <TopItems title="Esposizioni dei vignaioli a schermo" eyebrow="≥50% per ≥1 secondo · non persone o letture" rows={topExposedProducers} emptyLabel="Nessuna esposizione registrata dal nuovo rilevamento." />
                <TopItems title="Esposizioni dei vini a schermo" eyebrow="Lista aperta · ≥50% per ≥1 secondo" rows={topExposedWines} emptyLabel="Nessuna esposizione registrata dal nuovo rilevamento." />
              </div>
              <h3 className="admin-subhead">Inclusioni nei risultati — rilevamento precedente</h3>
              <p className="admin-tab-note">
                Questi conteggi includono elementi fuori schermo e vini non aperti. Non sono esposizioni né ricerche intenzionali.
                Restano consultabili ed esportabili nel CSV, separati dalle nuove esposizioni.
                Le vecchie versioni dell’app possono ancora inviare inclusioni finché non vengono aggiornate.
              </p>
              <div className="admin-top-grid">
                <TopItems title="Inclusioni dei vignaioli nei risultati" eyebrow="Storico · non visualizzazioni" rows={topProducerImpressions} emptyLabel="Nessuna inclusione registrata nel periodo." />
                <TopItems title="Inclusioni dei vini nei risultati" eyebrow="Storico · non visualizzazioni" rows={topSearchedWines} emptyLabel="Nessuna inclusione registrata nel periodo." />
              </div>
            </AdminSection>

            <AdminSection id="percorso" description="Come si muovono nella guida i browser che hanno accettato le statistiche.">
              <AdminJourneyPanel days={days} />
            </AdminSection>

            <AdminSection id="report" description="Riepiloghi pronti da esportare: prima e dopo la fiera, e per ogni espositore.">
              <AdminReportProducts />
            </AdminSection>

            <AdminSection id="gestione">
              <AdminAnalyticsReset />
            </AdminSection>
          </>
        )}
      </section>

      {showBackToTop && (
        <button
          className="admin-back-to-top"
          type="button"
          aria-label="Torna all’inizio dell’area admin"
          title="Torna all’inizio"
          data-testid="button-admin-back-to-top"
          onClick={() => window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          })}
        >
          <ChevronUp size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </AdminShell>
  );
}