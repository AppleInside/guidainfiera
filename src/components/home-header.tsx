'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Bookmark, CircleHelp, FileText, LayoutDashboard, Menu, Share2, ShieldCheck, Star, UserRound, X } from 'lucide-react';
import { AppQrDialog } from '@/components/app-qr-dialog';
import { Link } from '@/lib/router';
import { useIsAdmin } from '@/hooks/use-is-admin';

type HomeHeaderProps = {
  basePath: string;
  count: number;
  hidden: boolean;
  onOpenPersonal: () => void;
  onOpenIntro: () => void;
  onOpenSurvey: () => void;
};

export function HomeHeader({ basePath, count, hidden, onOpenPersonal, onOpenIntro, onOpenSurvey }: HomeHeaderProps) {
  const [open, setOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const isAdmin = useIsAdmin();
  const menuId = useId();
  const rootRef = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const firstItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (hidden) root.setAttribute('inert', '');
    else root.removeAttribute('inert');
    if (hidden) setOpen(false);
  }, [hidden]);

  useEffect(() => {
    if (!open) return;
    firstItemRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.querySelector('.menu-wrap')?.contains(target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <>
    <header className={`topbar ${hidden ? 'is-hidden' : ''}`} ref={rootRef}>
      <a className="brand" href={`${basePath}/` || '/'} data-testid="link-home" onClick={(event) => {
        // Already on the home: no reload, just go back to the top. Ctrl/⌘-click still opens a new tab.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}>
        <h1 className="brand-name has-logo">
          <img className="brand-logo" src={`${basePath}/guidainfiera-logo-dark.png?v=2`}
            width={1065} height={219} alt="Guida in Fiera" />
        </h1>
      </a>
      <div className="topbar-actions">
        <button className="admin-shortcut" type="button" data-testid="button-open-intro" onClick={onOpenIntro}>Guida rapida</button>
        {isAdmin && (
          <Link className="admin-shortcut admin-entry" href="/admin" data-testid="link-admin">
            <LayoutDashboard size={17} strokeWidth={2} aria-hidden="true" />
            <span>Amministrazione</span>
          </Link>
        )}
        <button className="personal-list-toggle" type="button" data-testid="button-toggle-personal-list" onClick={onOpenPersonal}>
          <span className="personal-list-toggle-copy"><span>La mia fiera</span></span>
          <span className="personal-count" data-testid="text-personal-count">{count}</span>
        </button>
      </div>
      <div className="menu-wrap">
        <button
          ref={toggleRef}
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? 'Chiudi il menu' : 'Apri il menu'}
          data-testid="button-menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={24} strokeWidth={2.2} aria-hidden="true" /> : <Menu size={24} strokeWidth={2.2} aria-hidden="true" />}
        </button>
        {open && (
          <nav className="menu-panel" id={menuId} aria-label="Menu principale">
            <button
              ref={firstItemRef}
              className="menu-item"
              type="button"
              data-testid="menu-personal-list"
              onClick={() => { setOpen(false); onOpenPersonal(); }}
            >
              <span>La mia fiera</span>
              <span className="menu-item-end">
                <span className="personal-count">{count}</span>
                <Bookmark size={19} aria-hidden="true" />
              </span>
            </button>
            {isAdmin && (
              <Link className="menu-item" href="/admin" data-testid="menu-admin" onClick={() => setOpen(false)}>
                <span>Amministrazione</span>
                <LayoutDashboard size={19} aria-hidden="true" />
              </Link>
            )}
            <Link className="menu-item" href="/profilo" onClick={() => setOpen(false)}>
              <span>Profilo e sincronizzazione</span>
              <UserRound size={19} aria-hidden="true" />
            </Link>
            <button
              className="menu-item"
              type="button"
              aria-label="Condividi l’app"
              data-testid="menu-share-app"
              onClick={() => { setOpen(false); setQrOpen(true); }}
            >
              <span>Condividi</span>
              <Share2 size={19} aria-hidden="true" />
            </button>
            <button className="menu-item menu-item-secondary menu-item-group-start" type="button" data-testid="menu-intro-guide" onClick={() => { setOpen(false); onOpenIntro(); }}>
              <span>Guida rapida</span>
              <CircleHelp size={18} aria-hidden="true" />
            </button>
            <Link className="menu-item menu-item-secondary" href="/privacy" onClick={() => setOpen(false)}>
              <span>Privacy</span>
              <ShieldCheck size={18} aria-hidden="true" />
            </Link>
            <Link className="menu-item menu-item-secondary" href="/termini" onClick={() => setOpen(false)}>
              <span>Termini di servizio</span>
              <FileText size={18} aria-hidden="true" />
            </Link>
            <button className="menu-item menu-item-secondary" type="button" data-testid="menu-fair-survey" onClick={() => { setOpen(false); onOpenSurvey(); }}>
              <span>Lascia una recensione</span>
              <Star size={18} aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </header>
    <AppQrDialog open={qrOpen} onOpenChange={setQrOpen} onCloseFocus={() => toggleRef.current?.focus()} />
    </>
  );
}
