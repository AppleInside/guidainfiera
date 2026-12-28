'use client';

import { useEffect, useRef } from 'react';
import { Check, ChevronLeft, Heart } from 'lucide-react';
import { StarRating } from '@/components/star-rating';
import { analyticsEntityId, stableId, wineKey, type WineRecord } from '@/lib/catalog-model';
import { displayPlace } from '@/lib/display-place';
import type { PersonalState } from '@/lib/personal-store';
import { producerLink } from '@/lib/producer-site';
import { countLabel, searchStands, type IndexedStand } from '@/lib/stand-list';
import { matchingWinesFirst } from '@/lib/wine-search';

export function StandDetail({
  stand, query, personal, back, onToggleVisited, onToggleFavorite, onRate, onToggleTasted, onRateWine, onWebsiteClick,
}: {
  stand: IndexedStand;
  query: string;
  personal: PersonalState;
  /** Phone only: on desktop the stand sits next to its list. */
  back?: { label: string; onClick: () => void };
  onToggleVisited: () => void;
  onToggleFavorite: () => void;
  onRate: (rating: number) => void;
  onToggleTasted: (wine: WineRecord) => void;
  onRateWine: (wine: WineRecord, rating: number) => void;
  onWebsiteClick: () => void;
}) {
  const { key, producer } = stand;
  const id = stableId(key);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const ownScreen = back !== undefined;
  useEffect(() => { if (ownScreen) headingRef.current?.focus({ preventScroll: true }); }, [ownScreen]);

  const visited = personal.visited.includes(key);
  const favorite = personal.favorites.includes(key);
  const rating = personal.producerRatings[key] ?? 0;
  const link = producerLink(producer.site);

  // Same rules as the list: a match on the name or the place concerns the whole stand.
  const match = searchStands([stand], query)[0];
  const foundCount = match?.namesWines ? match.wines.length : 0;
  const ordered = matchingWinesFirst(stand.wines, query);
  const sections = [
    { title: `Trovati per “${query.trim()}”`, found: true, first: 0, wines: ordered.slice(0, foundCount) },
    { title: foundCount ? 'Altri vini' : countLabel(ordered.length, 'vino', 'vini'), found: false, first: foundCount, wines: ordered.slice(foundCount) },
  ].filter(({ wines }) => wines.length > 0);
  const tasted = new Set(personal.tasted);

  return (
    <article className="stand-detail" aria-labelledby={`stand-${id}`} data-testid="stand-detail">
      {back && (
        <button className="stand-back" type="button" data-testid="button-stand-back" onClick={back.onClick}>
          <ChevronLeft size={24} strokeWidth={2.2} aria-hidden="true" />{back.label}
        </button>
      )}
      <h1 id={`stand-${id}`} ref={headingRef} tabIndex={-1}>{producer.name}</h1>
      <p className="stand-place">{displayPlace(producer)}</p>
      <dl className="stand-board" data-testid={`board-stand-${id}`}>
        <div><dt>Padiglione</dt><dd className={producer.pavilion === 'MALL' ? 'is-word' : ''}>{producer.pavilion === 'MALL' ? 'Mall' : producer.pavilion}</dd></div>
        <div><dt>Corsia</dt><dd>{producer.aisle}</dd></div>
        <div><dt>Stand</dt><dd>{producer.stand}</dd></div>
      </dl>
      <div className="stand-actions">
        <button type="button" aria-pressed={favorite} data-testid={`button-stand-favorite-${id}`}
          aria-label={favorite ? `Salvato: rimuovi ${producer.name} dai preferiti` : `Salva ${producer.name} nei preferiti`} onClick={onToggleFavorite}>
          <Heart className="heart" size={21} aria-hidden="true" />{favorite ? 'Salvato' : 'Salva'}
        </button>
        <button type="button" aria-pressed={visited} data-testid={`button-toggle-visited-${id}`}
          aria-label={visited ? `Visitato: rimuovi ${producer.name} dai visitati` : `Segna visita a ${producer.name}`} onClick={onToggleVisited}>
          <Check size={21} strokeWidth={2.4} aria-hidden="true" />{visited ? 'Visitato' : 'Segna visita'}
        </button>
      </div>
      {(visited || rating > 0) && (
        <div className="stand-vote">
          <span>Il tuo voto</span>
          <StarRating rating={rating} label={`Valuta ${producer.name} da 1 a 5 stelle`} testId={`button-producer-rating-${id}`} onRate={onRate} />
        </div>
      )}
      {link && (
        <a className="stand-link" href={link.href} data-testid={`link-producer-site-${id}`}
          {...(link.kind === 'site' ? { target: '_blank', rel: 'noreferrer', onClick: onWebsiteClick } : {})}>
          {link.kind === 'site' ? 'Sito del vignaiolo' : 'Email'}
        </a>
      )}
      {sections.map(({ title, found, first, wines }) => (
        <section key={title} className="stand-wines">
          <h2>{title}</h2>
          <ul>
            {wines.map((wine, index) => {
              const own = wineKey(wine);
              const wineId = stableId(own);
              const isTasted = tasted.has(own);
              const wineRating = personal.tastedRatings[own] ?? 0;
              return (
                <li key={own} data-testid={`row-wine-${wineId}`} data-search-match={found}
                  data-exposure-kind="wine" data-exposure-position={first + index + 1}
                  data-exposure-id={analyticsEntityId(own)} data-exposure-label={`${wine.name} — ${wine.producer}`}>
                  <div className="wine-line">
                    <div>
                      <span className="wine-title">{wine.name}</span>
                      <span className="wine-facts">{[wine.type, wine.vintage, wine.appellation].filter(Boolean).join(' · ') || wine.classification}</span>
                    </div>
                    <button className="taste-button" type="button" aria-pressed={isTasted} data-testid={`button-toggle-tasted-${wineId}`}
                      aria-label={isTasted ? `Assaggiato: rimuovi ${wine.name} dagli assaggiati` : `Segna assaggio di ${wine.name}`}
                      onClick={() => onToggleTasted(wine)}>{isTasted ? 'Assaggiato' : 'Segna assaggio'}</button>
                  </div>
                  {isTasted && (
                    <div className="wine-vote">
                      <span>{wineRating ? 'Il tuo voto' : 'Voto facoltativo'}</span>
                      <StarRating rating={wineRating} label={`Valuta ${wine.name} da 1 a 5 stelle`}
                        testId={`button-wine-rating-${wineId}`} onRate={(value) => onRateWine(wine, value)} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="stand-note" role="note" data-testid="notice-census">
        {ordered.length > 0 ? 'Disponibilità in fiera non garantita.' : 'Nessun vino censito per questo banco.'}
      </p>
    </article>
  );
}
