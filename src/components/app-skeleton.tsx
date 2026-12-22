'use client';

import { usePathname } from 'next/navigation';
import '@/components/profile-sync-panel.css';
import '@/components/auth-forms.css';

/**
 * Pulsing placeholders shown while a view loads (refresh, first visit).
 * Each variant reuses the real layout classes, so nothing jumps when the page arrives.
 */
export function AppSkeleton() {
  const pathname = usePathname() ?? '/';

  if (pathname.startsWith('/sign-') || pathname.startsWith('/reset-password') || pathname.startsWith('/auth')) {
    return <AuthSkeleton />;
  }
  if (pathname.startsWith('/la-mia-fiera')) return <PersonalSkeleton />;
  if (pathname.startsWith('/profilo') || pathname.startsWith('/privacy') || pathname.startsWith('/admin')) {
    return <PageSkeleton />;
  }
  return <HomeSkeleton />;
}

function Busy() {
  return <span className="sr-only">Caricamento</span>;
}

function HomeSkeleton() {
  return (
    <main className="app-shell feedback-dismissed search-idle" aria-busy="true" role="status" data-testid="app-skeleton">
      <Busy />
      <div className="wrap">
        <header className="topbar">
          <span className="brand">
            <span className="brand-name has-logo"><span className="skel skel-logo" /></span>
          </span>
          <div className="topbar-actions">
            <span className="skel skel-button" style={{ width: 122 }} />
            <span className="skel skel-button" style={{ width: 145 }} />
          </div>
          <div className="menu-wrap"><span className="skel skel-menu" /></div>
        </header>
        <section className="hero">
          <div className="search-panel">
            <p className="search-guidance"><span className="skel skel-on-light skel-text" style={{ width: '62%' }} /></p>
            <div className="search-controls">
              <div className="search-input-wrap"><div className="search-input skel-input" /></div>
            </div>
          </div>
        </section>
        <div className="feedback-footer-group feedback-footer-closed">
          <footer className="legal-disclaimer">
            <span className="skel skel-text" style={{ display: 'inline-block', width: 'min(420px, 80%)' }} />
          </footer>
        </div>
      </div>
    </main>
  );
}

function PersonalSkeleton() {
  return (
    <main className="app-shell" aria-busy="true" role="status" data-testid="app-skeleton">
      <Busy />
      <div className="wrap">
        <section className="personal-page">
          <header className="personal-page-header">
            <span className="skel skel-back" />
            <span className="skel skel-back" style={{ width: 87 }} />
          </header>
          <div className="skel-stack">
            <span className="skel skel-title" />
            <span className="skel skel-line" style={{ width: '70%' }} />
            <span className="skel skel-block" />
            <span className="skel skel-block" />
            <span className="skel skel-block" />
          </div>
        </section>
      </div>
    </main>
  );
}

function PageSkeleton() {
  return (
    <main className="app-shell" aria-busy="true" role="status" data-testid="app-skeleton">
      <Busy />
      <div className="wrap">
        <div className="psp">
          <div className="psp-top"><span className="skel skel-back skel-back-sm" /></div>
          <span className="skel skel-title" style={{ height: 31 }} />
          <span className="skel skel-line" style={{ width: '85%' }} />
          <div className="psp-card skel-card">
            <span className="skel skel-on-light skel-text" style={{ width: '45%' }} />
            <span className="skel skel-on-light skel-text" style={{ width: '90%' }} />
            <span className="skel skel-on-light skel-text" style={{ width: '75%' }} />
            <span className="skel skel-on-light skel-field" />
          </div>
        </div>
      </div>
    </main>
  );
}

function AuthSkeleton() {
  return (
    <div className="auth-page" aria-busy="true" role="status" data-testid="app-skeleton">
      <Busy />
      <div className="auth-back-bar">
        <header className="personal-page-header auth-back-header"><span className="skel skel-back" style={{ width: 166 }} /></header>
      </div>
      <div className="auth-card skel-card">
        <span className="skel skel-on-light" style={{ width: 40, height: 40, margin: '0 auto', borderRadius: 10 }} />
        <span className="skel skel-on-light skel-text" style={{ width: '70%', height: 28, margin: '14px auto 0' }} />
        <span className="skel skel-on-light skel-text" style={{ width: '60%', margin: '4px auto 10px' }} />
        <span className="skel skel-on-light skel-text" style={{ width: 60 }} />
        <span className="skel skel-on-light skel-field" />
        <span className="skel skel-on-light skel-text" style={{ width: 80 }} />
        <span className="skel skel-on-light skel-field" />
        <span className="skel skel-on-light skel-field" style={{ marginTop: 8 }} />
        <span className="skel skel-on-light skel-text" style={{ width: '42%', margin: '10px auto 0' }} />
        <span className="skel skel-on-light skel-text" style={{ width: '58%', margin: '8px auto 0' }} />
      </div>
      <p className="auth-privacy-note"><span className="skel skel-text" style={{ display: 'inline-block', width: 260, maxWidth: '100%' }} /></p>
    </div>
  );
}
