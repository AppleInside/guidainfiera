'use client';

import { useEffect, useRef, useState } from 'react';
import { useSignOut, useUser } from '@/lib/auth';
import { Link } from '@/lib/router';
import './personal-account-menu.css';

export function PersonalAccountMenu() {
  const { user } = useUser();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    firstItemRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const initial = (user.firstName || user.primaryEmailAddress?.emailAddress || 'P')
    .trim().charAt(0).toLocaleUpperCase('it-IT');

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError(false);
    try {
      await signOut({ redirectUrl: '/' });
    } catch {
      setSigningOut(false);
      setError(true);
    }
  };

  return (
    <div className="personal-account-menu" ref={rootRef}>
      <button
        ref={toggleRef}
        className="personal-account-toggle"
        type="button"
        aria-label={open ? 'Chiudi menu account' : 'Apri menu account'}
        aria-expanded={open}
        aria-controls="personal-account-options"
        data-testid="button-personal-account"
        onClick={() => setOpen((current) => !current)}
      >
        {user.hasImage && user.imageUrl
          ? <img src={user.imageUrl} alt="" referrerPolicy="no-referrer" />
          : <span aria-hidden="true">{initial}</span>}
      </button>
      {open && (
        <div className="personal-account-options" id="personal-account-options" aria-label="Opzioni account">
          <Link ref={firstItemRef} href="/profilo" className="personal-account-option" onClick={() => setOpen(false)}>
            Profilo
          </Link>
          <button className="personal-account-option personal-account-signout" type="button"
            disabled={signingOut} onClick={() => void handleSignOut()} data-testid="button-personal-sign-out">
            {signingOut ? 'Uscita…' : 'Esci'}
          </button>
          {error && <p className="personal-account-error" role="alert">Impossibile uscire. Riprova.</p>}
        </div>
      )}
    </div>
  );
}
