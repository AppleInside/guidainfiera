'use client';

import './admin-usage-panel.css';
import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useResetAdminAnalytics, type AnalyticsRow } from '@workspace/api-client-react';
import { Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mondayOf, shiftDay, weeklyUsage } from '@/lib/usage-week';

const nf = new Intl.NumberFormat('it-IT');
const channels: Record<string, string> = {
  app_whatsapp: 'Condivisione app via WhatsApp',
  app_qr: 'QR code dell’app',
  visited_whatsapp: 'Lista visitati via WhatsApp',
  favorites_whatsapp: 'Lista preferiti via WhatsApp',
  tasted_whatsapp: 'Lista assaggiati via WhatsApp',
};
const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

function formatDuration(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${s % 60} s`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
const romeDay = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const fmtDay = (d: string) => d.split('-').reverse().join('/');

export function AdminUsagePanel({ rows, days }: { rows: AnalyticsRow[]; days: number }) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
  const [tip, setTip] = useState('');

  const stats = useMemo(() => {
    const shares = new Map<string, number>();
    let seconds = 0;
    let opens = 0;
    const perDay = new Map<string, { open: number[]; act: number[] }>();
    for (const r of rows) {
      if (r.metric === 'share') shares.set(r.dimensionKey, (shares.get(r.dimensionKey) ?? 0) + r.count);
      else if (r.metric === 'active_seconds') seconds += r.count;
      else if (r.metric === 'hourly_open' || r.metric === 'hourly_activity') {
        if (r.metric === 'hourly_open') opens += r.count;
        const h = Number(r.dimensionKey);
        if (!Number.isInteger(h) || h < 0 || h > 23) continue;
        const e = perDay.get(r.day) ?? { open: Array(24).fill(0), act: Array(24).fill(0) };
        (r.metric === 'hourly_open' ? e.open : e.act)[h] += r.count;
        perDay.set(r.day, e);
      }
    }
    const list = [...shares.entries()].sort((a, b) => b[1] - a[1]);
    return { shares: list, totalShares: list.reduce((s, [, c]) => s + c, 0), seconds, opens, perDay };
  }, [rows]);

  const periodDays = useMemo(() => {
    const out: string[] = [];
    const today = new Date(`${romeDay(new Date())}T12:00:00Z`);
    for (let i = 0; i < days; i += 1) {
      const date = new Date(today);
      date.setUTCDate(today.getUTCDate() - i);
      out.push(date.toISOString().slice(0, 10));
    }
    return out;
  }, [days]);
  const weeks = [...new Set(periodDays.map(mondayOf))];
  const week = selectedWeek && weeks.includes(selectedWeek) ? selectedWeek : weeks[0];
  const detail = selectedDay !== null && periodDays.includes(selectedDay) && mondayOf(selectedDay) === week;
  const day = detail ? selectedDay! : periodDays[0];
  const weekly = weeklyUsage(rows, week, periodDays);
  const data = stats.perDay.get(day) ?? { open: Array(24).fill(0), act: Array(24).fill(0) };
  const chartOpen = detail ? data.open : weekly.map((item) => item.open);
  const chartAct = detail ? data.act : weekly.map((item) => item.act);
  const max = Math.max(1, ...chartOpen, ...chartAct);
  const hasHourly = stats.perDay.has(day);
  const avg = stats.opens > 0 ? stats.seconds / stats.opens : null;

  const W = detail ? 1080 : 420, H = 200, L = 38, B = detail ? 26 : 44, T = 28;
  const pw = W - L - 6, ph = H - B - T, slot = pw / chartOpen.length, bw = Math.max(2, slot / 2 - 4);
  const y = (v: number) => T + ph - (v / max) * ph;
  const ticks = [...new Set([0, 0.5, 1].map((f) => Math.round(max * f)))];
  const dayLabel = (value: string) => new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome', weekday: 'short', day: '2-digit', month: '2-digit',
  }).format(new Date(`${value}T12:00:00Z`));
  const zoomDay = (value: string) => { setSelectedDay(value); setTip(''); };

  return (
    <div className="usage-panel" data-testid="panel-admin-usage">
      <p className="usage-note">
        La raccolta di condivisioni, tempo di utilizzo e fasce orarie inizia dopo questo aggiornamento: non esistono dati retroattivi
        e i giorni precedenti restano vuoti. Vengono registrati solo con il consenso statistico. Si contano aperture, non visitatori unici;
        le condivisioni sono avvii dell’azione, non invii o scansioni confermati.
      </p>

      <div className="usage-kpis">
        <article className="usage-kpi" data-testid="metric-usage-shares">
          <span>Condivisioni avviate</span>
          <strong>{nf.format(stats.totalShares)}</strong>
          <small>avvii totali nel periodo</small>
        </article>
        <article className="usage-kpi" data-testid="metric-usage-active-average">
          <span>Tempo attivo medio per visita</span>
          <strong>{avg === null ? '—' : formatDuration(avg)}</strong>
          <small>secondi attivi ÷ aperture registrate; non identifica persone uniche e non include chi rifiuta le statistiche</small>
        </article>
      </div>

      <section className="admin-panel" aria-label="Condivisioni per canale">
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">Avvii di condivisione</p><h3>Per canale e lista</h3></div></div>
        {stats.shares.length === 0 ? (
          <p className="admin-empty-inline">Nessuna condivisione avviata nel periodo selezionato.</p>
        ) : (
          <ul className="usage-breakdown">
            {stats.shares.map(([key, count]) => (
              <li key={key}>
                <span>{channels[key] ?? key}</span>
                <span className="usage-bar" aria-hidden="true"><i style={{ transform: `scaleX(${count / stats.shares[0][1]})`, width: '100%' }} /></span>
                <strong>{nf.format(count)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-panel" aria-label="Grafico visite settimanali e dettaglio giornaliero">
        <div className="usage-chart-head">
          <div><p className="admin-eyebrow">Europe/Rome · {detail ? 'Dettaglio orario' : 'Vista settimanale'}</p>
            <h3 aria-live="polite">{detail ? `Visite del ${fmtDay(day)}` : 'Visite della settimana'}</h3>
          </div>
          <label>
            Settimana
            <select value={week} onChange={(e) => { setSelectedWeek(e.target.value); setSelectedDay(null); setTip(''); }}
              data-testid="select-usage-week" aria-label="Settimana del grafico">
              {weeks.map((start) => <option key={start} value={start}>{fmtDay(start)} – {fmtDay(shiftDay(start, 6))}</option>)}
            </select>
          </label>
        </div>
        {detail ? (
          <div className="usage-zoom-controls">
            <button type="button" onClick={() => { setSelectedDay(null); setTip(''); }} data-testid="button-usage-week-back">← Torna alla settimana</button>
            <label className="sr-only" htmlFor="usage-detail-day">Giorno del dettaglio</label>
            <select id="usage-detail-day" value={day} onChange={(e) => zoomDay(e.target.value)} data-testid="select-usage-day">
              {weekly.filter((item) => item.available).map((item) => <option key={item.day} value={item.day}>{dayLabel(item.day)}</option>)}
            </select>
          </div>
        ) : <p className="usage-chart-help">Tocca un giorno per ingrandire e vedere le visite ora per ora. I giorni fuori dal periodo selezionato o futuri sono disattivati.</p>}
        {detail && <p className="usage-chart-help">Scorri il grafico in orizzontale per vedere tutte le ore.</p>}
        {detail && !hasHourly && <p className="admin-empty-inline">Nessun dato orario disponibile per questo giorno. I dati orari non sono retroattivi.</p>}
        <ul className="usage-legend" aria-label="Legenda">
          <li><i />Visite (aperture)</li>
          <li><i />Azioni</li>
        </ul>
        <div className="usage-chart-scroll">
        <svg className={`usage-svg ${detail ? 'usage-hour-svg' : 'usage-week-svg'}`} viewBox={`0 0 ${W} ${H}`} role={detail ? 'img' : 'group'}
          aria-label={detail ? `Visite e azioni per ora del ${fmtDay(day)}. Dati nella tabella sotto.` : `Settimana dal ${fmtDay(week)}. Seleziona un giorno per aprire il dettaglio orario.`}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={L} x2={W - 6} y1={y(t)} y2={y(t)} />
              <text x={L - 5} y={y(t) + 3} textAnchor="end">{nf.format(t)}</text>
            </g>
          ))}
          {chartOpen.map((value, i) => {
            const x0 = L + i * slot;
            const available = detail || weekly[i].available;
            const label = detail ? `Ore ${hours[i]}:00` : dayLabel(weekly[i].day);
            const description = available ? `${label}: ${nf.format(value)} visite, ${nf.format(chartAct[i])} azioni` : `${label}: fuori periodo`;
            const visitLabelY = y(value) - 6;
            const actionLabelY = y(chartAct[i]) - 6;
            const separatedActionLabelY = Math.abs(visitLabelY - actionLabelY) < 12
              ? Math.min(visitLabelY, actionLabelY) - 12
              : actionLabelY;
            return (
              <g key={detail ? hours[i] : weekly[i].day}>
                <rect className="b-open" x={x0 + 2} y={y(value)} width={bw} height={T + ph - y(value)} />
                <rect className="b-act" x={x0 + 2 + bw + 2} y={y(chartAct[i])} width={bw} height={T + ph - y(chartAct[i])} />
                {available && <>
                  <text className="usage-bar-value" x={x0 + 2 + bw / 2} y={visitLabelY} textAnchor="middle">{nf.format(value)}</text>
                  <text className="usage-bar-value" x={x0 + 4 + bw * 1.5} y={separatedActionLabelY} textAnchor="middle">{nf.format(chartAct[i])}</text>
                </>}
                {(!detail || i % 3 === 0) && <text x={x0 + slot / 2} y={detail ? H - 9 : H - 25} textAnchor="middle">
                  {detail ? hours[i] : <><tspan x={x0 + slot / 2}>{['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'][i]}</tspan>
                    <tspan x={x0 + slot / 2} dy={15}>{weekly[i].day.slice(8)}/{weekly[i].day.slice(5, 7)}</tspan></>}
                </text>}
                <rect
                  className={`hit ${available ? '' : 'unavailable'}`} x={x0} y={T} width={slot} height={ph}
                  tabIndex={available ? 0 : -1} role={!detail && available ? 'button' : undefined}
                  aria-label={description + (!detail && available ? '. Mostra dettaglio orario' : '')}
                  onClick={() => { if (!detail && available) zoomDay(weekly[i].day); }}
                  onKeyDown={(event) => {
                    if (!detail && available && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault(); zoomDay(weekly[i].day);
                    }
                  }}
                  onMouseEnter={() => setTip(description)}
                  onFocus={() => setTip(description)}
                  onMouseLeave={() => setTip('')}
                  onBlur={() => setTip('')}
                />
              </g>
            );
          })}
          <text x={W - 6} y={H - 1} textAnchor="end">{detail ? 'ora del giorno' : 'giorno'}</text>
          <text x={2} y={T + 2}>n.</text>
        </svg>
        </div>
        <p className="usage-tip" aria-live="off">{tip}</p>
        <details>
          <summary>{detail ? 'Tabella dei dati orari' : 'Tabella dei dati settimanali'}</summary>
          <div className="usage-table-wrap">
            <table>
              <caption className="sr-only">{detail ? `Dettaglio del ${fmtDay(day)}` : `Settimana dal ${fmtDay(week)}`}</caption>
              <thead><tr><th scope="col">{detail ? 'Ora' : 'Giorno'}</th><th scope="col">Visite</th><th scope="col">Azioni</th></tr></thead>
              <tbody>
                {detail
                  ? hours.map((h, i) => <tr key={h}><th scope="row">{h}:00</th><td>{data.open[i]}</td><td>{data.act[i]}</td></tr>)
                  : weekly.map((item) => <tr key={item.day}>
                    <th scope="row"><button className="usage-day-link" type="button" disabled={!item.available} onClick={() => zoomDay(item.day)}>{dayLabel(item.day)}</button></th>
                    <td>{item.available ? nf.format(item.open) : '—'}</td><td>{item.available ? nf.format(item.act) : '—'}</td>
                  </tr>)}
              </tbody>
            </table>
          </div>
        </details>
      </section>

    </div>
  );
}

export function AdminAnalyticsReset() {
  const queryClient = useQueryClient();
  const reset = useResetAdminAnalytics();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const canSubmit = typed === 'ELIMINA' && !reset.isPending;
  const submit = () => {
    if (!canSubmit) return;
    reset.mutate({ data: { confirmation: 'ELIMINA' } }, {
      onSuccess: () => {
        queryClient.setQueriesData({ queryKey: ['/api/admin/analytics'] }, { rows: [] });
        void queryClient.invalidateQueries({ queryKey: ['/api/admin/analytics'] });
        void queryClient.invalidateQueries({ queryKey: ['/api/admin/journey'] });
        void queryClient.invalidateQueries({ queryKey: ['/api/admin/report-products'] });
        setDone(true);
        setOpen(false);
        setTyped('');
      },
    });
  };
  return (
    <div className="usage-panel">
      <section className="admin-panel usage-reset" aria-label="Azzeramento statistiche">
        <div>
          <h3>Azzera statistiche</h3>
          <p>Elimina definitivamente statistiche, valutazioni aggregate e nuovi percorsi pseudonimi, di tutte le date.</p>
          {done && <p className="usage-ok" role="status" data-testid="status-usage-reset-ok">Statistiche eliminate.</p>}
        </div>
        <button className="usage-danger-button" type="button" data-testid="button-usage-reset-open"
          onClick={() => { setDone(false); reset.reset(); setTyped(''); setOpen(true); }}>
          <Trash2 size={15} aria-hidden="true" style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />
          Azzera statistiche
        </button>
      </section>

      <Dialog open={open} onOpenChange={(v) => { if (!reset.isPending) setOpen(v); }}>
        <DialogContent className="feedback-dialog-content" onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}>
          <DialogHeader className="feedback-dialog-header">
            <DialogTitle className="feedback-dialog-title">Eliminare tutte le statistiche?</DialogTitle>
            <DialogDescription className="feedback-dialog-description">
              L’operazione è irreversibile e cancella TUTTE le statistiche, le valutazioni aggregate e i percorsi pseudonimi, di tutte le date, non solo quelle del filtro attuale.
            </DialogDescription>
          </DialogHeader>
          <ul className="usage-dialog-list">
            <li>Restano invariati: catalogo, accesso admin e liste salvate sui telefoni.</li>
            <li>Vale per l’ambiente corrente.</li>
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <label htmlFor="usage-confirm">Per confermare scrivi ELIMINA</label>
            <input id="usage-confirm" ref={inputRef} className="usage-confirm-input" value={typed} autoComplete="off"
              onChange={(e) => setTyped(e.target.value)} data-testid="input-usage-reset-confirm" />
            {reset.isError && <p className="usage-err" role="alert" data-testid="error-usage-reset">Impossibile confermare l’azzeramento. Aggiorna le statistiche per verificarne lo stato prima di riprovare.</p>}
            <DialogFooter className="feedback-dialog-footer">
              <button type="button" className="feedback-dialog-button feedback-dialog-secondary" disabled={reset.isPending}
                onClick={() => setOpen(false)} data-testid="button-usage-reset-cancel">Annulla</button>
              <button type="submit" className="usage-danger-button" disabled={!canSubmit} data-testid="button-usage-reset-confirm">
                {reset.isPending ? 'Eliminazione…' : 'Elimina tutto'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
