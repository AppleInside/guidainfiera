'use client';

import { Heart, Menu, Search } from 'lucide-react';

export type NavSection = 'search' | 'personal' | 'more';

export function BottomNav({ current, toVisit, onSelect }: {
  current: NavSection;
  toVisit: number;
  onSelect: (section: NavSection) => void;
}) {
  const item = (section: NavSection, label: string, icon: React.ReactNode, testId: string, ariaLabel?: string) => (
    <button
      className="bottom-nav-item"
      type="button"
      aria-current={current === section ? 'page' : undefined}
      aria-label={ariaLabel}
      data-testid={testId}
      onClick={() => onSelect(section)}
    >
      <span className="bottom-nav-icon">{icon}</span>
      <span>{label}</span>
    </button>
  );
  return (
    <nav className="bottom-nav" aria-label="Principale">
      {item('search', 'Cerca', <Search size={23} strokeWidth={2.1} aria-hidden="true" />, 'nav-search')}
      {item('personal', 'La mia fiera', (
        <>
          <Heart size={23} strokeWidth={2.1} aria-hidden="true" />
          {toVisit > 0 && <span className="nav-count" data-testid="text-personal-count">{toVisit}</span>}
        </>
      ), 'button-toggle-personal-list', toVisit > 0 ? `La mia fiera, ${toVisit} da visitare` : undefined)}
      {item('more', 'Altro', <Menu size={23} strokeWidth={2.1} aria-hidden="true" />, 'button-menu')}
    </nav>
  );
}
