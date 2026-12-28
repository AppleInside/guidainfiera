'use client';

import { useState, type ReactNode, type RefObject } from 'react';
import { ChevronLeft, List, Menu, Search, X } from 'lucide-react';
import { HomeTitle } from '@/components/home-title';
import { PersonalAccountMenu } from '@/components/personal-account-menu';
import { Link } from '@/lib/router';

/**
 * Home and results share this header, and above all the same input element: moving from one
 * to the other never loses focus, so the keyboard stays open while typing.
 */
export function SearchHeader({
  headerRef, inputRef, screen, desktop, query, placeholder, toVisit, isSignedIn,
  onQueryChange, onSubmit, onFocusChange, onHome, onOpenPersonal, onOpenMore, onExplore, children,
}: {
  headerRef: RefObject<HTMLElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  screen: string;
  desktop: boolean;
  query: string;
  placeholder: string;
  toVisit: number;
  isSignedIn: boolean;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
  onFocusChange: (focused: boolean) => void;
  onHome: () => void;
  onOpenPersonal: () => void;
  onOpenMore: () => void;
  onExplore: () => void;
  children?: ReactNode;
}) {
  const home = screen === 'home';
  const [focused, setFocused] = useState(false);
  return (
    <header className="hero search-header" ref={headerRef}>
      {!home && !desktop && (
        <button className="header-back" type="button" aria-label="Torna alla home" data-testid="button-back-home" onClick={onHome}>
          <ChevronLeft size={26} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      {(home || desktop) && (
        <a className="header-brand" href="/" data-testid="link-home" onClick={(event) => {
          // No reload. Ctrl/⌘-click still opens a new tab.
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onHome();
        }}>
          <img src="/guidainfiera-logo-dark.png?v=2" width={1065} height={219} alt="Guida in Fiera, home" />
        </a>
      )}
      {home && <HomeTitle paused={focused} />}
      <form
        key="search"
        className="search-form"
        role="search"
        aria-label="Ricerca dei banchi"
        onSubmit={(event) => { event.preventDefault(); onSubmit(); }}
      >
        <Search className="search-icon" size={21} strokeWidth={2.1} aria-hidden="true" />
        <input
          className="search-input"
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onFocus={() => { setFocused(true); onFocusChange(true); }}
          onBlur={() => { setFocused(false); onFocusChange(false); }}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={placeholder}
          aria-label="Cerca un vino, un vignaiolo o una regione"
          data-testid="input-search"
        />
        {query && (
          <button
            className="clear-button"
            type="button"
            aria-label="Cancella la ricerca"
            data-testid="button-clear-query"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => { onQueryChange(''); inputRef.current?.focus(); }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </form>
      {home && (
        <button className="explore-button" type="button" data-testid="button-explore" onClick={onExplore}>
          <List size={22} strokeWidth={2.2} aria-hidden="true" />Esplora gli espositori
        </button>
      )}
      {desktop && (
        <nav className="header-nav" aria-label="Principale">
          <button className="header-button" type="button" aria-current={screen === 'personal' ? 'page' : undefined}
            data-testid="button-toggle-personal-list" onClick={onOpenPersonal}>
            La mia fiera
            {toVisit > 0 && <span className="nav-count" data-testid="text-personal-count">{toVisit}<span className="sr-only"> da visitare</span></span>}
          </button>
          {isSignedIn
            ? <PersonalAccountMenu />
            : <Link className="header-button" href="/sign-in" data-testid="link-header-sign-in">Accedi</Link>}
          <button className="header-button is-icon" type="button" aria-label="Altro" title="Altro" aria-current={screen === 'more' ? 'page' : undefined}
            data-testid="button-menu" onClick={onOpenMore}><Menu size={22} strokeWidth={2.2} aria-hidden="true" /></button>
        </nav>
      )}
      {children}
    </header>
  );
}
