'use client';

import { usePathname } from 'next/navigation';
import '@/components/shell.css';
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
  if (pathname.startsWith('/profilo') || pathname.startsWith('/admin')) return <PageSkeleton />;
  return <HomeSkeleton />;
}

const busy = { 'aria-busy': true, role: 'status', 'data-testid': 'app-skeleton' } as const;

function Busy() {
  return <span className="sr-only">Caricamento</span>;
}

function HomeSkeleton() {
  return (
    <div className="app-shell screen-home" {...busy}>
      <Busy />
      <div className="hero search-header">
        <span className="header-brand"><img src="/guidainfiera-logo-dark.png?v=2" width={1065} height={219} alt="Guida in Fiera" /></span>
        <p className="home-title">Cerca un vino, un vignaiolo o una regione</p>
        <div className="search-form"><div className="search-input" /></div>
      </div>
      <div className="bottom-nav" />
    </div>
  );
}

function PersonalSkeleton() {
  return (
    <div className="app-shell screen-personal" {...busy}>
      <Busy />
      <div className="page">
        <div className="skel-stack">
          <span className="skel skel-title" />
          <span className="skel skel-field" />
        </div>
        {[0, 1, 2, 3, 4].map((row) => (
          <div className="skel-row" key={row}>
            <span className="skel skel-sign" />
            <span className="skel-copy">
              <span className="skel skel-text" style={{ width: '60%' }} />
              <span className="skel skel-text" style={{ width: '40%' }} />
            </span>
          </div>
        ))}
      </div>
      <div className="bottom-nav" />
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="app-shell screen-profile" {...busy}>
      <Busy />
      <div className="page">
        <div className="skel-stack">
          <span className="skel skel-title" />
          <span className="skel skel-text" style={{ width: '85%' }} />
          <span className="skel skel-field" />
          <span className="skel skel-field" />
        </div>
      </div>
    </div>
  );
}

function AuthSkeleton() {
  return (
    <div className="auth-page" {...busy}>
      <span className="skel skel-field" style={{ width: 166 }} />
      <div className="auth-card skel-stack">
        <Busy />
        <span className="skel skel-title" style={{ marginInline: 'auto' }} />
        <span className="skel skel-field" />
        <span className="skel skel-field" />
        <span className="skel skel-field" />
      </div>
    </div>
  );
}
