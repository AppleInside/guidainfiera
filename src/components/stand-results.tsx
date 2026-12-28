'use client';

import { type ReactNode, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowUp, ChevronRight, Heart } from 'lucide-react';
import { StandSign } from '@/components/stand-sign';
import { analyticsEntityId, stableId } from '@/lib/catalog-model';
import { displayPlace } from '@/lib/display-place';
import { countLabel, groupByPavilion, suggestSearches, type IndexedStand, type StandOrder, type StandResult } from '@/lib/stand-list';

/** More names than fit on the line would only be read aloud. */
const namedWines = 6;
const winesLabel = ({ wines, allWines, namesWines }: StandResult) => {
  if (allWines.length === 0) return 'Nessun vino censito';
  const count = countLabel(wines.length, 'vino', 'vini');
  return namesWines ? `${count}: ${wines.slice(0, namedWines).map(({ name }) => name).join(', ')}${wines.length > namedWines ? '…' : ''}` : count;
};

export function StandResults({
  results, limit, order, selectedKey, favorites, tools, empty, onOpen, onToggleFavorite, onMore,
}: {
  results: readonly StandResult[];
  limit: number;
  order: StandOrder;
  selectedKey: string | null;
  favorites: readonly string[];
  tools?: ReactNode;
  empty: ReactNode;
  onOpen: (result: StandResult, position: number) => void;
  onToggleFavorite: (result: StandResult, position: number) => void;
  onMore: () => void;
}) {
  const saved = useMemo(() => new Set(favorites), [favorites]);
  const shown = results.slice(0, limit).map((result, index) => ({ result, position: index + 1 }));
  const groups = order === 'az'
    ? [{ pavilion: '', title: '', items: shown }]
    : groupByPavilion(shown, ({ result }) => result.producer.pavilion);
  const wineCount = results.reduce((sum, { wines }) => sum + wines.length, 0);
  return (
    <>
      <div className="results-heading">
        <p className="results-summary" role="status">
          {results.length > 0 && (
            <>
              <strong><span data-testid="text-matching-producers">{results.length.toLocaleString('it-IT')}</span> {results.length === 1 ? 'banco' : 'banchi'}</strong>
              {' '}con <span data-testid="text-matching-wines">{wineCount.toLocaleString('it-IT')}</span> {wineCount === 1 ? 'vino' : 'vini'}
            </>
          )}
        </p>
        {tools}
      </div>
      {results.length === 0 ? empty : (
        <div data-testid="results-grid">
          {groups.map(({ pavilion, title, items }) => (
            <section key={pavilion} aria-label={title || undefined}>
              {title && <h2 className="group-title is-sticky">{title}</h2>}
              <ul className="stand-rows">
                {items.map(({ result, position }) => {
                  const { key, producer } = result;
                  const id = stableId(key);
                  const favorite = saved.has(key);
                  return (
                    <li key={key} className={`stand-row ${key === selectedKey ? 'is-selected' : ''}`} data-testid={`card-producer-${id}`}
                      data-exposure-kind="producer" data-exposure-position={position}
                      data-exposure-id={analyticsEntityId(key)} data-exposure-label={producer.name}>
                      <button className="stand-row-open" type="button" aria-current={key === selectedKey || undefined}
                        data-stand-key={key} data-testid={`button-toggle-producer-${id}`} onClick={() => onOpen(result, position)}>
                        <StandSign producer={producer} testId={`badge-stand-${id}`} />
                        <span className="stand-row-copy">
                          <span className="stand-row-name" data-testid={`text-producer-name-${id}`}>{producer.name}</span>{' '}
                          <span className="stand-row-place">{displayPlace(producer)}</span>{' '}
                          <span className="stand-row-wines">{winesLabel(result)}</span>
                        </span>
                      </button>
                      <button className="heart-button" type="button" aria-pressed={favorite}
                        aria-label={favorite ? `Rimuovi ${producer.name} dai preferiti` : `Aggiungi ${producer.name} ai preferiti`}
                        data-testid={`button-toggle-favorite-${id}`} onClick={() => onToggleFavorite(result, position)}>
                        <Heart size={24} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {results.length > limit && (
            <div className="list-footer">
              <button className="wide-button" type="button" data-testid="button-more-results" onClick={onMore}>Mostra altri banchi</button>
            </div>
          )}
        </div>
      )}
      <BackToTop />
    </>
  );
}

export function NoResults({ query, filtered, index, onSearch, onClearFilters, onExplore }: {
  query: string;
  filtered: boolean;
  index: readonly IndexedStand[];
  onSearch: (query: string) => void;
  onClearFilters: () => void;
  onExplore: () => void;
}) {
  // The suggestions follow the typing instead of slowing it down.
  const deferredQuery = useDeferredValue(query, '');
  const suggestions = useMemo(() => suggestSearches(index, deferredQuery), [index, deferredQuery]);
  return (
    <div className="no-results" data-testid="empty-search-state">
      <h2>{query.trim() ? `Nessun banco per “${query.trim()}”` : 'Nessun banco con questi filtri'}</h2>
      {deferredQuery === query && suggestions.length > 0 && (
        <>
          <p>Forse cercavi</p>
          <ul>
            {suggestions.map((label) => (
              <li key={label}>
                <button type="button" data-testid="button-suggestion" onClick={() => onSearch(label)}>{label}<ChevronRight size={20} strokeWidth={2.2} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </>
      )}
      {filtered && <button className="solid-button" type="button" data-testid="button-clear-filters" onClick={onClearFilters}>Togli i filtri</button>}
      <button className="text-button" type="button" data-testid="button-explore-all" onClick={onExplore}>Esplora tutti gli espositori</button>
    </div>
  );
}

function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > 1200);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  if (!visible) return null;
  return (
    <button className="back-to-top" type="button" aria-label="Torna all'inizio" title="Torna all'inizio" data-testid="button-back-to-top"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
      <ArrowUp size={24} aria-hidden="true" />
    </button>
  );
}
