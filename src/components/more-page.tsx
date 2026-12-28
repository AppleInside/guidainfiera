'use client';

import { type ReactNode, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { AppQrDialog } from '@/components/app-qr-dialog';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { Link } from '@/lib/router';
import './more-page.css';

export function MorePage({ feedback, canInstall, onInstall, onOpenIntro, onOpenSurvey, onOpenAnalyticsPreferences }: {
  feedback: ReactNode;
  canInstall: boolean;
  onInstall: () => void;
  onOpenIntro: () => void;
  onOpenSurvey: () => void;
  onOpenAnalyticsPreferences: () => void;
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const shareRef = useRef<HTMLButtonElement | null>(null);
  const isAdmin = useIsAdmin();
  const body = (label: string, detail?: string) => (
    <>
      <span className="more-copy"><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
      <ChevronRight size={21} strokeWidth={2.2} aria-hidden="true" />
    </>
  );

  return (
    <main className="page more-page" data-testid="page-more">
      <h1 className="page-title">Altro</h1>
      <ul className="more-list">
        <li><Link className="more-item" href="/profilo" data-testid="menu-profile">{body('Profilo e sincronizzazione', 'Ritrova le liste su altri dispositivi')}</Link></li>
        <li><button ref={shareRef} className="more-item" type="button" data-testid="menu-share-app" onClick={() => setQrOpen(true)}>{body('Condividi l’app', 'Con un link o un codice QR')}</button></li>
        {canInstall && <li><button className="more-item" type="button" data-testid="menu-install" onClick={onInstall}>{body('Aggiungi alla schermata Home', 'Si apre come un’app')}</button></li>}
        <li><button className="more-item" type="button" data-testid="menu-intro-guide" onClick={onOpenIntro}>{body('Guida rapida', 'Come funziona, in 4 passi')}</button></li>
        <li><button className="more-item" type="button" data-testid="menu-fair-survey" onClick={onOpenSurvey}>{body('Lascia una recensione')}</button></li>
        <li><button className="more-item" type="button" data-testid="button-analytics-preferences" onClick={onOpenAnalyticsPreferences}>{body('Preferenze statistiche')}</button></li>
        <li><Link className="more-item" href="/privacy">{body('Privacy')}</Link></li>
        <li><Link className="more-item" href="/termini">{body('Termini di servizio')}</Link></li>
        {isAdmin && <li><Link className="more-item" href="/admin" data-testid="menu-admin">{body('Amministrazione')}</Link></li>}
      </ul>
      {feedback}
      <p className="legal-disclaimer" data-testid="legal-disclaimer">
        Guida in Fiera è un’app indipendente. Cartina:{' '}
        <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noreferrer">svg-maps</a>, CC BY 4.0.
      </p>
      <AppQrDialog open={qrOpen} onOpenChange={setQrOpen} onCloseFocus={() => shareRef.current?.focus()} />
    </main>
  );
}
