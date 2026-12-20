'use client';

import './admin-usage-panel.css';
import './admin-journey-panel.css';
import { useMemo, useState } from 'react';
import { useGetAdminJourney, getGetAdminJourneyQueryKey, type JourneyReport } from '@workspace/api-client-react';
import { CircleAlert, Download, RefreshCw } from 'lucide-react';
import { escapeAnalyticsCsvCell } from '@/lib/search-query-analytics';
import { editionId, isAnalyticsTest, setAnalyticsTest } from '@/lib/journey-context';

const nf = new Intl.NumberFormat('it-IT');
const groupTitles: Record<string, string> = {
  interest_grapes: 'Interessi: vitigni',
  interest_appellation: 'Interessi: denominazioni',
  interest_region: 'Interessi: regioni',
  interest_type: 'Interessi: tipologie (diretto, ricerca o catalogo)',
  phase: 'Fase (prima, durante, dopo la fiera)',
  time_slot: 'Fascia oraria (giorno e ora)',
  affinity: 'Affinità tra vignaioli (almeno 3 browser)',
  area: 'Area',
  acquisition: 'Provenienza',
  profile_role: 'Profilo: ruolo',
  profile_attendance: 'Profilo: partecipazione',
  experience: 'Esperienza',
  post_fair: 'Dopo la fiera',
};
const groupOrder = Object.keys(groupTitles);
const groupName = (g: string) => groupTitles[g] ?? g;
const fmtSeconds = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);
const pct = (a: number, b: number) => (b > 0 ? `${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format((a / b) * 100)}%` : '—');

function downloadCsv(report: JourneyReport, days: number, includeTests: boolean) {
  const rows: (string | number)[][] = [
    ['Sezione', 'Gruppo/Termine/Vignaiolo', 'Voce', 'Valori'],
    ['Ambito', 'edizione', '', editionId],
    ['Ambito', 'test inclusi', '', includeTests ? 'sì' : 'no'],
    ['Riepilogo', 'browser', '', report.browsers], ['Riepilogo', 'sessioni', '', report.sessions],
    ['Riepilogo', 'eventi', '', report.events], ['Riepilogo', 'secondi attivi medi', '', report.activeSecondsMean],
    ['Riepilogo', 'preferiti aggiunti (coppie browser-vignaiolo)', '', report.favoritePairs],
    ['Riepilogo', 'coppie convertite in visita', '', report.convertedPairs],
    ['Riepilogo', 'dal', '', report.from ?? ''], ['Riepilogo', 'fiera', '', report.fair],
    ...report.measures.map((m) => ['Misure', m.group, m.label, `valore ${m.value}; browser ${m.browsers}`]),
    ...report.demand.map((d) => ['Domanda', d.query, '', `ricerche ${d.searches}; senza risultati ${d.noResults}; pochi risultati ${d.fewResults}; senza apertura ${d.withoutOpen}; in attesa ${d.pending}`]),
    ...report.exhibitors.map((e) => ['Vignaioli', e.name, '', `browser distinti: esposti ${e.exposed}; aperti ${e.opened}; preferiti ${e.favorited}; visitati ${e.visited}; percorso ordinato: aperti ${e.funnelOpened}; preferiti ${e.funnelFavorited}; visitati ${e.funnelVisited}`]),
  ];
  const csv = rows.map((r) => r.map(escapeAnalyticsCsvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `percorso-${editionId}-${includeTests ? 'con-test' : 'senza-test'}-${days}-giorni-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminJourneyPanel({ days }: { days: number }) {
  const [includeTests, setIncludeTests] = useState(false);
  const [testMode, setTestMode] = useState(isAnalyticsTest);
  const params = { days, edition: editionId, includeTests: includeTests ? 'yes' as const : 'no' as const };
  const q = useGetAdminJourney(params, { query: { queryKey: getGetAdminJourneyQueryKey(params), refetchInterval: 60000 } });
  const [group, setGroup] = useState('all');
  const report = q.data;
  const groups = useMemo(() => {
    const present = new Set((report?.measures ?? []).map((m) => m.group));
    return [...groupOrder.filter((g) => present.has(g)), ...[...present].filter((g) => !groupOrder.includes(g))];
  }, [report]);
  const shown = group === 'all' || !groups.includes(group) ? groups : [group];

  if (q.isLoading) return <div className="admin-loading" role="status" data-testid="status-journey-loading">Caricamento del percorso dei browser…</div>;
  if (q.isError || !report) {
    return (
      <section className="admin-gate admin-panel-error" role="alert">
        <span className="admin-gate-icon warning" aria-hidden="true"><CircleAlert size={22} /></span>
        <h2>Percorso non disponibile</h2>
        <p>Il server non ha potuto caricare i dati del percorso. Riprova tra poco.</p>
        <button className="admin-secondary-button" type="button" onClick={() => void q.refetch()} data-testid="button-journey-retry">
          <RefreshCw size={16} aria-hidden="true" /> Riprova
        </button>
      </section>
    );
  }
  const empty = report.events === 0 && report.measures.length === 0 && report.demand.length === 0 && report.exhibitors.length === 0;

  return (
    <section className="journey-panel" aria-label="Percorso dei browser" data-testid="panel-admin-journey">
      <div className="admin-panel-heading">
        <div><p className="admin-eyebrow">Dati pseudonimi con consenso · esplorativi</p><h2>Percorso nella fiera</h2></div>
        <button className="admin-secondary-button admin-export-button" type="button" disabled={empty || q.isFetching}
          onClick={() => downloadCsv(report, days, includeTests)} data-testid="button-journey-csv">
          <Download size={16} aria-hidden="true" /> Scarica CSV
        </button>
      </div>
      <div className="journey-tools">
        <label>Edizione <select aria-label="Edizione"><option value={editionId}>FIVI Bologna 2026</option></select></label>
        <label><input type="checkbox" checked={includeTests} onChange={e => setIncludeTests(e.target.checked)} /> Includi eventi di test nel report</label>
        <label><input type="checkbox" checked={testMode} onChange={e => { setAnalyticsTest(e.target.checked); setTestMode(isAnalyticsTest()); }} /> Segna come test le prossime attività di questo browser</label>
      </div>

      <div className="usage-note">
        <strong>Come leggere questi dati</strong>
        <ul className="journey-explain">
          <li>Solo nuovi dati pseudonimi di browser che hanno dato il consenso: nulla è ricostruito dal passato.</li>
          <li>Edizione: FIVI Bologna 2026. I record precedenti senza edizione restano conservati, ma non sono attribuiti a questa edizione. Test esclusi salvo scelta esplicita; le prove storiche non possono essere riconosciute retroattivamente.</li>
          <li>L’ora usata è quella dell’azione, dichiarata dal dispositivo; l’ora di ricezione è registrata separatamente dal server. Un orologio del telefono errato può influire sul dato. Una quota visibile è un campione al raggiungimento di almeno un secondo continuo, non il tempo totale di lettura. La posizione è 1-based: banco nella ricerca, vino nella lista del banco.</li>
          <li>Si contano browser, non persone: una persona può usare più browser o dispositivi.</li>
          <li>Sono azioni registrate nell’app, non lo stato attuale dei preferiti né visite fisiche verificate.</li>
          <li>Valgono solo per il periodo osservato ({days} giorni{report.from ? `, dal ${report.from.slice(0, 10).split('-').reverse().join('/')}` : ''}) e per la fiera: {report.fair}.</li>
        </ul>
      </div>
      <p className="usage-note" data-testid="text-journey-low-sample">Dati esplorativi ({nf.format(report.browsers)} browser consenzienti): non rappresentano tutti i visitatori della fiera. Non esiste una soglia che renda automaticamente solida una classifica.</p>

      <div className="usage-kpis">
        {[
          ['Browser', nf.format(report.browsers), 'browser distinti, non persone'],
          ['Sessioni', nf.format(report.sessions), 'stessa scheda, nuova sessione dopo 30 minuti senza attività'],
          ['Eventi', nf.format(report.events), 'eventi ricevuti'],
          ['Tempo attivo medio', fmtSeconds(report.activeSecondsMean), 'secondi attivi nel periodo / browser distinti; stima, non persone'],
          ['Preferiti aggiunti', nf.format(report.favoritePairs), 'coppie browser-vignaiolo distinte osservate'],
          ['Convertite in visita', nf.format(report.convertedPairs), `segnate visitate dopo l’aggiunta, ancora salvate · ${pct(report.convertedPairs, report.favoritePairs)}`],
        ].map(([l, v, n]) => (
          <article className="usage-kpi" key={l} data-testid={`metric-journey-${l.toLowerCase().replace(/\s+/g, '-')}`}>
            <span>{l}</span><strong>{v}</strong><small>{n}</small>
          </article>
        ))}
      </div>
      <p className="journey-sub">La conversione considera solo nuove aggiunte osservate dopo il consenso: non importiamo preferiti o visite già salvati sul telefono. “Durante” va dall’apertura del 21 novembre alla chiusura del 23; le fasce orarie permettono di distinguere anche le ore fuori apertura (09–21). Le affinità sono mostrate solo da 3 browser in comune: è una cautela di riservatezza, non una prova statistica.</p>

      {empty ? (
        <p className="admin-empty-inline" data-testid="text-journey-empty">Nessun dato nel periodo: la raccolta riguarda solo i browser che hanno attivato il nuovo consenso.</p>
      ) : (
        <>
          <section className="admin-panel" aria-label="Misure per gruppo">
            <div className="journey-tools">
              <div><p className="admin-eyebrow">Browser distinti per voce</p><h3>Misure</h3></div>
              <label>Gruppo
                <select value={group} onChange={(e) => setGroup(e.target.value)} data-testid="select-journey-group">
                  <option value="all">Tutti i gruppi</option>
                  {groups.map((g) => <option key={g} value={g}>{groupName(g)}</option>)}
                </select>
              </label>
            </div>
            {shown.length === 0 && <p className="admin-empty-inline">Nessuna misura nel periodo.</p>}
            {shown.map((g) => (
              <div className="usage-table-wrap" key={g}>
                <table data-testid={`table-journey-${g}`}>
                  <caption style={{ textAlign: 'left', fontWeight: 700, padding: '8px 0' }}>{groupName(g)}</caption>
                  <thead><tr><th scope="col">Voce</th><th scope="col">Valore</th><th scope="col">Browser</th></tr></thead>
                  <tbody>
                    {report.measures.filter((m) => m.group === g).map((m, i) => (
                      <tr key={`${m.label}-${i}`}><th scope="row">{m.label}</th><td>{nf.format(m.value)}</td><td>{nf.format(m.browsers)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>

          <section className="admin-panel" aria-label="Domanda dalle ricerche">
            <div className="admin-panel-heading"><div><p className="admin-eyebrow">Ricerche testuali</p><h3>Domanda</h3></div></div>
            <p className="journey-sub">Senza risultati: 0 banchi. Pochi risultati: da 1 a 3 banchi. Senza apertura: ricerca con risultati ma nessun vignaiolo aperto entro 30 minuti nella stessa sessione, solo se il tempo è trascorso. In attesa: non ancora valutabile. Non aprire una scheda non prova disinteresse: il risultato può essere già sufficiente.</p>
            {report.demand.length === 0 ? <p className="admin-empty-inline">Nessuna ricerca registrata nel periodo.</p> : (
              <div className="usage-table-wrap">
                <table data-testid="table-journey-demand">
                  <caption className="sr-only">Domanda per termine cercato</caption>
                  <thead><tr><th scope="col">Termine</th><th scope="col">Ricerche</th><th scope="col">Senza risultati</th><th scope="col">Pochi risultati</th><th scope="col">Senza apertura</th><th scope="col">In attesa</th></tr></thead>
                  <tbody>{report.demand.map((d, i) => (
                    <tr key={`${d.query}-${i}`}><th scope="row">{d.query}</th><td>{nf.format(d.searches)}</td><td>{nf.format(d.noResults)}</td><td>{nf.format(d.fewResults)}</td><td>{nf.format(d.withoutOpen)}</td><td>{nf.format(d.pending)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="admin-panel" aria-label="Vignaioli">
            <div className="admin-panel-heading"><div><p className="admin-eyebrow">Browser distinti per vignaiolo</p><h3>Vignaioli</h3></div></div>
            <p className="journey-sub">Le prime quattro colonne contano browser distinti in modo indipendente: un browser può comparire in una senza le altre. Le ultime tre seguono il percorso ordinato nel periodo: esposizione, poi apertura, poi preferito aggiunto, poi visita aggiunta.</p>
            {report.exhibitors.length === 0 ? <p className="admin-empty-inline">Nessun vignaiolo con attività nel periodo.</p> : (
              <div className="usage-table-wrap">
                <table data-testid="table-journey-exhibitors">
                  <caption className="sr-only">Vignaioli: conteggi indipendenti e percorso ordinato</caption>
                  <thead>
                    <tr><th scope="col" rowSpan={2}>Vignaiolo</th><th scope="colgroup" colSpan={4}>Indipendenti</th><th scope="colgroup" colSpan={3}>Percorso ordinato</th></tr>
                    <tr><th scope="col">Esposti</th><th scope="col">Aperti</th><th scope="col">Preferiti</th><th scope="col">Visitati</th><th scope="col">Aperti dopo esposizione</th><th scope="col">Preferiti dopo apertura</th><th scope="col">Visitati dopo preferito</th></tr>
                  </thead>
                  <tbody>{report.exhibitors.map((e, i) => (
                    <tr key={`${e.name}-${i}`}><th scope="row">{e.name}</th><td>{nf.format(e.exposed)}</td><td>{nf.format(e.opened)}</td><td>{nf.format(e.favorited)}</td><td>{nf.format(e.visited)}</td><td>{nf.format(e.funnelOpened)}</td><td>{nf.format(e.funnelFavorited)}</td><td>{nf.format(e.funnelVisited)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
