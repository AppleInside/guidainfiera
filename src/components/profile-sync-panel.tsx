'use client';

import { useState } from 'react';
import { useSignOut, useUser } from '@/lib/auth';
import { Link } from '@/lib/router';
import { ChevronLeft, LogOut, Star, Trash2 } from 'lucide-react';
import './profile-sync-panel.css';

type ProfileSyncPanelProps = {
  status: string;
  error: string | null;
  guestPreview: GuestPreviewGroup[] | null;
  onImportGuest: () => void;
  onDiscardGuest: () => void;
  onRetry: () => void;
  onDelete: () => Promise<void>;
};

export type GuestPreviewGroup = {
  title: string;
  items: { key: string; label: string; detail?: string; rating?: number }[];
};

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  loading: { label: 'Caricamento dei dati salvati…', tone: 'pending' },
  syncing: { label: 'Sincronizzazione in corso…', tone: 'pending' },
  synced: { label: 'Dati sincronizzati su questo account', tone: 'ok' },
  offline: { label: 'Sei offline: le modifiche restano sul dispositivo e verranno sincronizzate al ritorno della connessione', tone: 'warn' },
  error: { label: 'Sincronizzazione non riuscita', tone: 'error' },
};

export function ProfileSyncPanel({ status, error, guestPreview, onImportGuest, onDiscardGuest, onRetry, onDelete }: ProfileSyncPanelProps) {
  const { isLoaded, isSignedIn, user } = useUser();
  const signOut = useSignOut();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);
  const [guestOutcome, setGuestOutcome] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const guestCount = guestPreview?.reduce((sum, group) => sum + group.items.length, 0) ?? 0;

  const info = STATUS_LABELS[status] ?? { label: status, tone: 'pending' };
  const isError = status === 'error' || !!error;

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteMsg(null);
    try {
      await onDelete();
      setDeleteMsg('Dati sincronizzati eliminati. Il tuo account resta attivo.');
      setConfirming(false);
    } catch {
      setDeleteMsg('Eliminazione non riuscita. Riprova tra poco.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="psp" aria-labelledby="psp-title">
      <div className="psp-top">
        <Link href="/la-mia-fiera" className="psp-back">
          <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>La mia fiera</span>
        </Link>
        {isLoaded && isSignedIn && (
          <button type="button" className="psp-logout" onClick={() => signOut({ redirectUrl: '/' })}>
            <LogOut size={17} strokeWidth={2} aria-hidden="true" />
            <span>Esci</span>
          </button>
        )}
      </div>
      <h1 id="psp-title" className="psp-title">La tua fiera, ovunque</h1>

      {!isLoaded ? (
        <div className="psp-card" aria-busy="true">
          <div className="psp-skel" /><div className="psp-skel short" />
        </div>
      ) : !isSignedIn ? (
        <div className="psp-card">
          <h2 className="psp-h2">Accedi o crea un profilo</h2>
          <p className="psp-text">
            Se l’organizzazione lo ha abilitato, nella pagina di accesso troverai anche l’opzione Google.
          </p>
          <div className="psp-actions">
            <Link href="/sign-in" className="psp-btn psp-primary">Accedi</Link>
            <Link href="/sign-up" className="psp-btn psp-secondary">Crea un profilo</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="psp-card">
            <p className="psp-label">Connesso come</p>
            <p className="psp-email">{user?.primaryEmailAddress?.emailAddress ?? 'Account senza email'}</p>
            <div className={`psp-status tone-${isError ? 'error' : info.tone}`} role="status" aria-live="polite">
              <span className="psp-dot" aria-hidden="true" />
              <span>{isError ? STATUS_LABELS.error.label : info.label}</span>
            </div>
            {error && <p className="psp-error" role="alert">{error}</p>}
            {isError && (
              <button type="button" className="psp-btn psp-secondary" onClick={onRetry}>Riprova la sincronizzazione</button>
            )}
          </div>

          {guestPreview && (
            <div className="psp-card" aria-labelledby="psp-guest-title">
              <h2 id="psp-guest-title" className="psp-h2">Dati su questo dispositivo</h2>
              <p className="psp-text">
                Prima di accedere hai salvato {guestCount === 1 ? '1 elemento' : `${guestCount} elementi`} su questo dispositivo.
                Controllali e scegli se unirli al profilo o scartarli.
              </p>
              <div className="psp-guest-list" tabIndex={0} aria-label="Elementi salvati su questo dispositivo">
                {guestPreview.map((group) => (
                  <div key={group.title} className="psp-guest-group">
                    <p className="psp-guest-title">{group.title} <span>{group.items.length}</span></p>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.key}>
                          <span className="psp-guest-name">
                            {item.label}
                            {item.detail && <small>{item.detail}</small>}
                          </span>
                          {item.rating ? (
                            <span className="psp-guest-rating" aria-label={`${item.rating} stelle su 5`}>
                              <Star size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />{item.rating}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {!confirmingDiscard ? (
                <>
                  <div className="psp-actions">
                    <button type="button" className="psp-btn psp-primary" disabled={status !== 'synced'}
                      onClick={() => { onImportGuest(); setGuestOutcome('Dati uniti al tuo profilo.'); }}>
                      Unisci al profilo
                    </button>
                    <button type="button" className="psp-btn psp-secondary" onClick={() => setConfirmingDiscard(true)}>
                      Scarta
                    </button>
                  </div>
                  {status !== 'synced' && <p className="psp-text">Attendi la sincronizzazione prima di unirli.</p>}
                  <p className="psp-text psp-note">Unendoli, nulla di ciò che è già nel profilo viene sovrascritto.</p>
                </>
              ) : (
                <div className="psp-confirm" role="alertdialog" aria-labelledby="psp-discard-t">
                  <p id="psp-discard-t" className="psp-confirm-title">Scartare questi dati?</p>
                  <p className="psp-text">Verranno cancellati da questo dispositivo. Il tuo profilo non cambia.</p>
                  <div className="psp-actions">
                    <button type="button" className="psp-btn psp-danger"
                      onClick={() => { onDiscardGuest(); setConfirmingDiscard(false); setGuestOutcome('Dati del dispositivo scartati.'); }}>
                      Sì, scarta
                    </button>
                    <button type="button" className="psp-btn psp-secondary" onClick={() => setConfirmingDiscard(false)}>
                      Annulla
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {!guestPreview && guestOutcome && <p className="psp-outcome" role="status">{guestOutcome}</p>}

          <div className="psp-management-actions" role="group" aria-label="Azioni profilo">
            {!confirming ? (
              <button type="button" className="psp-delete-link" onClick={() => { setConfirming(true); setDeleteMsg(null); }}>
                <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                Elimina i dati sincronizzati
              </button>
            ) : (
              <div className="psp-confirm" role="alertdialog" aria-labelledby="psp-confirm-t" aria-describedby="psp-confirm-d">
                <p id="psp-confirm-t" className="psp-confirm-title">Eliminare i dati dal cloud?</p>
                <p id="psp-confirm-d" className="psp-text">
                  Verranno cancellati visitati, preferiti, assaggi e valutazioni salvati online.
                  Il tuo account resta attivo e potrai continuare ad accedere.
                </p>
                <div className="psp-actions">
                  <button type="button" className="psp-btn psp-danger" disabled={deleting} onClick={handleDelete}>
                    {deleting ? 'Eliminazione…' : 'Sì, elimina'}
                  </button>
                  <button type="button" className="psp-btn psp-secondary" disabled={deleting} onClick={() => setConfirming(false)}>
                    Annulla
                  </button>
                </div>
              </div>
            )}
            {deleteMsg && <p className="psp-text" role="status">{deleteMsg}</p>}
          </div>
        </>
      )}

    </section>
  );
}

export default ProfileSyncPanel;
