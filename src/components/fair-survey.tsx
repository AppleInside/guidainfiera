'use client';

import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { sendJourneyEvent } from '@/lib/journey-tracking';
import './fair-survey.css';

type Role = 'enthusiast' | 'sommelier' | 'restaurateur' | 'distributor' | 'other';
type Attendance = 'first' | 'returning';
type Cat = 'navigation' | 'discovery' | 'problems';

const roles: [Role, string][] = [
  ['enthusiast', 'Appassionato'], ['sommelier', 'Sommelier'], ['restaurateur', 'Ristoratore'],
  ['distributor', 'Distributore'], ['other', 'Altro'],
];
const attendances: [Attendance, string][] = [['first', 'Prima volta'], ['returning', 'Ci sono già stato']];
const cats: [Cat, string, string, string][] = [
  ['navigation', 'Orientarsi in fiera', 'Difficile', 'Facile'],
  ['discovery', 'Scoprire vignaioli e vini', 'Poco utile', 'Molto utile'],
  ['problems', 'Problemi riscontrati', 'Molti problemi', 'Nessun problema'],
];

export function FairSurvey({ open, onOpenChange, consented, onOpenConsent }: {
  open: boolean; onOpenChange: (open: boolean) => void; consented: boolean; onOpenConsent: () => void;
}) {
  const [role, setRole] = useState<Role | ''>('');
  const [attendance, setAttendance] = useState<Attendance | ''>('');
  const [ratings, setRatings] = useState<Partial<Record<Cat, number>>>({});
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestGeneration = useRef(0);
  const has = !!role || !!attendance || Object.keys(ratings).length > 0;

  const handleOpen = (next: boolean) => {
    if (!next) { requestGeneration.current++; setRole(''); setAttendance(''); setRatings({}); setDone(false); setSending(false); setFailed(false); }
    onOpenChange(next);
  };
  const submit = async () => {
    if (!consented || !has || sending) return;
    setSending(true); setFailed(false);
    const generation = ++requestGeneration.current;
    const requests: Promise<boolean>[] = [];
    if (role || attendance) requests.push(sendJourneyEvent({ kind: 'profile', ...(role ? { role } : {}), ...(attendance ? { attendance } : {}) }));
    for (const [c] of cats) {
      const rating = ratings[c];
      if (rating) requests.push(sendJourneyEvent({ kind: 'experience', feedbackCategory: c, rating }));
    }
    const results = await Promise.all(requests);
    if (generation !== requestGeneration.current) return;
    setSending(false);
    if (results.every(Boolean)) setDone(true);
    else setFailed(true);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="fair-survey" data-testid="dialog-fair-survey">
        <DialogHeader>
          <DialogTitle>Questionario facoltativo</DialogTitle>
          <DialogDescription>Rispondi solo a ciò che vuoi, anche a una sola domanda. Puoi chiudere in qualsiasi momento.</DialogDescription>
        </DialogHeader>
        {!consented ? (
          <div className="grid gap-3" data-testid="survey-no-consent">
            <p className="text-sm">Le statistiche sono facoltative e al momento sono disattivate: non inviamo né conserviamo risposte. La guida funziona comunque in ogni sua parte.</p>
            <div className="fs-actions">
              <button type="button" className="fs-btn primary" onClick={onOpenConsent} data-testid="button-survey-review-consent">Rivedi il consenso</button>
              <button type="button" className="fs-btn" onClick={() => handleOpen(false)} data-testid="button-survey-close">Chiudi</button>
            </div>
          </div>
        ) : done ? (
          <div className="grid gap-3" role="status" data-testid="survey-success">
            <p className="text-sm"><strong>Grazie per il contributo.</strong> Le risposte selezionate sono state ricevute.</p>
            <button type="button" className="fs-btn primary" onClick={() => handleOpen(false)} data-testid="button-survey-done">Torna alla guida</button>
          </div>
        ) : (
          <form className="grid gap-5" onSubmit={e => { e.preventDefault(); void submit(); }}>
            <div className="grid gap-3">
              <div>
                <label className="fs-label" htmlFor="survey-role">Chi sei in fiera? (facoltativo)</label>
                <select id="survey-role" value={role} onChange={e => setRole(e.target.value as Role | '')} data-testid="select-survey-role">
                  <option value="">Nessuna risposta</option>
                  {roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="fs-label" htmlFor="survey-attendance">Partecipazione (facoltativo)</label>
                <select id="survey-attendance" value={attendance} onChange={e => setAttendance(e.target.value as Attendance | '')} data-testid="select-survey-attendance">
                  <option value="">Nessuna risposta</option>
                  {attendances.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            {cats.map(([c, label, low, high]) => (
              <fieldset key={c}>
                <legend>{label} (facoltativo)</legend>
                <div className="fs-scale">
                  {[1, 2, 3, 4, 5].map(n => (
                    <label key={n}>
                      <input type="radio" name={`survey-${c}`} value={n} checked={ratings[c] === n}
                        onChange={() => setRatings(r => ({ ...r, [c]: n }))} data-testid={`radio-survey-${c}-${n}`} />
                      <span aria-hidden="true">{n}</span><span className="sr-only">{n} su 5</span>
                    </label>
                  ))}
                </div>
                <div className="fs-ends" aria-hidden="true"><span>1 {low}</span><span>5 {high}</span></div>
              </fieldset>
            ))}
            <p className="text-xs" style={{ color: 'var(--muted)' }}>Nessun testo libero e nessun dato personale. Vengono inviate solo le risposte selezionate, quando premi Invia.</p>
            {failed && <p role="alert" className="text-sm">Non tutte le risposte sono state ricevute. Controlla la connessione e riprova: non sono obbligatorie.</p>}
            <div className="fs-actions">
              <button type="submit" className="fs-btn primary" disabled={!has || sending} data-testid="button-survey-submit">{sending ? 'Invio…' : 'Invia risposte'}</button>
              <button type="button" className="fs-btn" onClick={() => handleOpen(false)} data-testid="button-survey-skip">Salta</button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
