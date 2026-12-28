'use client';

import { type ReactNode, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Heart, Search } from 'lucide-react';
import { FilterField, OrderSwitch } from '@/components/stand-filters';
import { StandSign } from '@/components/stand-sign';
import { StarRating } from '@/components/star-rating';
import './stand.css';
import './personal-list.css';
import './intro-guide.css';

type IntroGuideProps = { open: boolean; onFinish: () => void };

const nothing = () => {};
const example = { region: '', province: '', city: '', name: '', pavilion: '30', aisle: 'E', stand: '48', site: '', wineCount: '' };

// The pictures are made with the app's own components, so they always look like the real screens.
// The stage is inert: nothing in it can be touched, focused or read aloud.
const steps: { title: string; text: string; art: ReactNode }[] = [
  {
    title: 'Cerca o esplora',
    text: 'Scrivi un vino, un vignaiolo o una regione, oppure esplora tutti gli espositori. Poi scegli regione, padiglione e tipo di vino.',
    art: (
      <>
        <div className="ig-field"><Search size={19} strokeWidth={2.1} />Lambrusco</div>
        <div className="filter-fields">
          <FilterField label="Regione" value="Tutte" active={false} />
          <FilterField label="Padiglione" value="Tutti" active={false} />
          <FilterField label="Tipo" value="Rosso" active />
        </div>
      </>
    ),
  },
  {
    title: 'Sai subito dove andare',
    text: 'Ogni banco mostra padiglione, corsia e stand. Con l’ordine “Padiglione” segui il percorso; aprendo il banco trovi la scheda con i vini.',
    art: (
      <>
        <div className="ig-order"><OrderSwitch order="padiglione" onOrder={nothing} /></div>
        <div className="stand-row">
          <span className="stand-row-open">
            <StandSign producer={example} />
            <span className="stand-row-copy">
              <span className="stand-row-name">Il tuo vignaiolo</span>
              <span className="stand-row-place">Città e regione</span>
              <span className="stand-row-wines">2 vini trovati</span>
            </span>
          </span>
          <span className="heart-button"><Heart size={24} strokeWidth={2} /></span>
        </div>
      </>
    ),
  },
  {
    title: 'Salva, visita, assaggia',
    text: 'Nella scheda salvi il banco, segni la visita e i vini assaggiati. Il voto con le stelle è facoltativo.',
    art: (
      <>
        <div className="stand-actions">
          <button type="button" aria-pressed="true"><Heart className="heart" size={21} />Salvato</button>
          <button type="button" aria-pressed="false"><Check size={21} strokeWidth={2.4} />Segna visita</button>
        </div>
        <div className="ig-wine">
          <div className="wine-line">
            <div><span className="wine-title">Un vino</span><span className="wine-facts">Rosso</span></div>
            <button className="taste-button" type="button" aria-pressed="true">Assaggiato</button>
          </div>
          <div className="wine-vote"><span>Il tuo voto</span><StarRating rating={4} label="" testId="guide-star" onRate={nothing} /></div>
        </div>
      </>
    ),
  },
  {
    title: 'Ritrova tutto in La mia fiera',
    text: 'Preferiti, Visitati e Assaggiati sono divisi per padiglione. Vedi chi ti resta da visitare e invii ogni lista su WhatsApp.',
    art: (
      <>
        <div className="personal-tabs">
          <button type="button" aria-pressed="true">Preferiti <span>6</span></button>
          <button type="button" aria-pressed="false">Visitati <span>2</span></button>
          <button type="button" aria-pressed="false">Assaggiati <span>3</span></button>
        </div>
        <div className="personal-progress">
          <strong>Visitati 2 su 6</strong>
          <span className="personal-progress-bar"><span style={{ width: '33%' }} /></span>
        </div>
        <span className="wide-button">Invia i preferiti su WhatsApp</span>
      </>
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
            <div className="ig-stage" inert>{s.art}</div>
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
