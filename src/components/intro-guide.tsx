'use client';

import { type ReactNode, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Heart, MapPin, Search, Share2, Star } from 'lucide-react';
import './intro-guide.css';

type IntroGuideProps = { open: boolean; onFinish: () => void };

const Stars = () => (
  <span className="ig-stars">
    {[0, 1, 2, 3, 4].map((i) => <Star key={i} size={14} fill="currentColor" strokeWidth={1.5} />)}
  </span>
);

const steps: { title: string; text: string; art: ReactNode }[] = [
  {
    title: 'Trova vino, vignaiolo o regione',
    text: 'Scrivi un nome, oppure esplora tutti gli espositori e filtra per regione, padiglione o tipo di vino.',
    art: (
      <div className="ig-mini">
        <div className="ig-field">
          <Search size={16} />
          <span className="ig-type">Pinot bianco</span>
        </div>
        <div className="ig-row hit"><span><b>Pinot bianco</b><small>Vino bianco</small></span></div>
        <div className="ig-row dim"><span><b>Rosso</b><small>Vino rosso</small></span></div>
      </div>
    ),
  },
  {
    title: 'Sai subito dove andare',
    text: 'Ogni banco indica padiglione, corsia e stand. Con l’ordine “Padiglione” segui il percorso senza girare a vuoto.',
    art: (
      <div className="ig-mini">
        <div className="ig-row">
          <span className="ig-pin"><MapPin size={26} /></span>
          <div className="ig-path">
            <span className="ig-chip">Padiglione</span><span>›</span>
            <span className="ig-chip">Corsia</span><span>›</span>
            <span className="ig-chip last">Stand</span>
          </div>
        </div>
        <div className="ig-row"><span><b>Il tuo vignaiolo</b><small>Posizione sempre sulla scheda</small></span><span className="ig-badge"><small>Stand</small><strong>?</strong></span></div>
      </div>
    ),
  },
  {
    title: 'La mia fiera',
    text: 'Salva i banchi con il cuore, segna visite e assaggi e, se vuoi, dai un voto. Tra i Preferiti vedi quali ti restano da visitare.',
    art: (
      <div className="ig-mini">
        <div className="ig-lists">
          <div className="ig-list">Visitati</div>
          <div className="ig-list"><Heart size={11} style={{ display: 'inline', marginRight: 3 }} />Preferiti</div>
          <div className="ig-list">Assaggiati</div>
        </div>
        <div className="ig-row">
          <span><b>Voto al vino</b><Stars /></span>
          <span className="ig-icon-btn"><Heart size={15} /></span>
        </div>
      </div>
    ),
  },
  {
    title: 'Condividi su WhatsApp',
    text: 'Preferiti, Visitati e Assaggiati si inviano separatamente: apri la lista e tocca il pulsante in fondo.',
    art: (
      <div className="ig-mini ig-share-row">
        {['Visitati', 'Preferiti', 'Assaggiati'].map((n) => (
          <div className="ig-row" key={n}>
            <b>{n}</b>
            <span className="ig-icon-btn wa pulse"><Share2 size={15} /></span>
          </div>
        ))}
      </div>
    ),
  },
];

export function IntroGuide({ open, onFinish }: IntroGuideProps) {
  const [step, setStep] = useState(0);
  useEffect(() => { if (open) setStep(0); }, [open]);
  const last = step === steps.length - 1;
  const s = steps[step];

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onFinish(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ig-overlay" />
        <Dialog.Content className="ig-content" data-testid="dialog-intro-guide">
          <div className="ig-top">
            <div className="ig-dots" aria-hidden="true">
              {steps.map((_, i) => <span key={i} className={`ig-dot ${i === step ? 'on' : ''}`} />)}
            </div>
            <button type="button" className="ig-skip" onClick={onFinish} data-testid="button-intro-skip">Chiudi</button>
          </div>
          <div key={step} className="ig-step">
            <div className="ig-stage" aria-hidden="true">{s.art}</div>
            <Dialog.Title className="ig-title">{s.title}</Dialog.Title>
            <Dialog.Description className="ig-desc">{s.text}</Dialog.Description>
          </div>
          <div className="ig-nav">
            <button type="button" className="ig-btn" disabled={step === 0} onClick={() => setStep((v) => v - 1)} data-testid="button-intro-back">Indietro</button>
            {last ? (
              <button type="button" className="ig-btn primary grow" onClick={onFinish} data-testid="button-intro-start">Ho capito</button>
            ) : (
              <button type="button" className="ig-btn primary grow" onClick={() => setStep((v) => v + 1)} data-testid="button-intro-next">Avanti</button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">Passo {step + 1} di {steps.length}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default IntroGuide;
