'use client';

import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, CircleCheck, ExternalLink, Globe, Heart, Info, Mail, MapPin, Star, Wine } from 'lucide-react';
import { analyticsEntityId, producerKey, stableId, wineKey, type Producer, type WineRecord } from '@/lib/catalog-model';
import { producerLink } from '@/lib/producer-site';
import { matchingWinesFirst, normalizeWineQuery, wineMatchesQuery } from '@/lib/wine-search';

export function ProducerCard({
  producer,
  allWines: producerWines,
  searchQuery,
  totalWineCount,
  isExpanded,
  isVisited,
  isFavorite,
  rating,
  tastedWines,
  onToggleExpanded,
  onToggleVisited,
  onToggleFavorite,
  onRate,
  onToggleTasted,
  onWebsiteClick,
  resultPosition,
}: {
  producer: Producer;
  allWines: WineRecord[];
  totalWineCount: number;
  searchQuery: string;
  isExpanded: boolean;
  isVisited: boolean;
  isFavorite: boolean;
  rating: number;
  tastedWines: string[];
  onToggleExpanded: () => void;
  onToggleVisited: () => void;
  onToggleFavorite: () => void;
  onRate: (rating: number) => void;
  onToggleTasted: (wine: WineRecord) => void;
  onWebsiteClick: () => void;
  resultPosition: number;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const cardId = stableId(producerKey(producer));
  const winesId = `wines-${cardId}`;
  const link = producerLink(producer.site);
  const normalizedSearchQuery = normalizeWineQuery(searchQuery);
  const orderedWines = useMemo(
    () => matchingWinesFirst(producerWines, normalizedSearchQuery),
    [producerWines, normalizedSearchQuery],
  );

  useEffect(() => {
    const card = cardRef.current;
    if (!isExpanded || !card) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    card.scrollIntoView({ behavior, block: 'start' });
  }, [isExpanded]);

  // Collapse: shrink the open wine list first, then tell the parent (which
  // re-lays out the grid). Opening is animated in CSS.
  const winesRef = useRef<HTMLDivElement | null>(null);
  const collapsingRef = useRef(false);
  const collapseTopRef = useRef<number | null>(null);
  const handleToggleExpanded = () => {
    const el = winesRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isExpanded || !el || reduce) { onToggleExpanded(); return; }
    if (collapsingRef.current) return;
    collapsingRef.current = true;
    el.style.height = `${el.getBoundingClientRect().height}px`;
    el.style.flex = 'none';
    el.style.overflow = 'hidden';
    void el.offsetHeight;
    el.style.transition = 'height .17s cubic-bezier(.4, 0, .2, 1), opacity .12s ease';
    el.style.height = '0px';
    el.style.opacity = '0';
    window.setTimeout(() => {
      // Keep the inline styles until the card is really closed (cleared in the
      // layout effect below), otherwise the full list flashes back for a frame.
      collapseTopRef.current = cardRef.current?.getBoundingClientRect().top ?? null;
      onToggleExpanded();
    }, 170);
  };
  useLayoutEffect(() => {
    if (isExpanded) return;
    const el = winesRef.current;
    if (el) for (const prop of ['height', 'flex', 'overflow', 'transition', 'opacity']) el.style.removeProperty(prop);
    collapsingRef.current = false;
    // The grid re-flows once closed (2 columns on desktop): keep the card where it was on screen.
    const before = collapseTopRef.current;
    collapseTopRef.current = null;
    const card = cardRef.current;
    if (before === null || !card) return;
    const shift = card.getBoundingClientRect().top - before;
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'auto' });
  }, [isExpanded]);

  // Animate only what just changed: the wine just marked as tasted, the stars just set.
  const [justTasted, setJustTasted] = useState<string | null>(null);
  const prevTastedRef = useRef(tastedWines);
  useEffect(() => {
    const previous = prevTastedRef.current;
    prevTastedRef.current = tastedWines;
    const added = tastedWines.find((key) => !previous.includes(key));
    if (!added) return;
    setJustTasted(added);
    const timer = window.setTimeout(() => setJustTasted(null), 700);
    return () => window.clearTimeout(timer);
  }, [tastedWines]);
  const [justToggled, setJustToggled] = useState<{ kind: 'visited' | 'favorite'; n: number } | null>(null);
  useEffect(() => {
    if (!justToggled) return;
    const timer = window.setTimeout(() => setJustToggled(null), 600);
    return () => window.clearTimeout(timer);
  }, [justToggled]);
  const pulseClass = (kind: 'visited' | 'favorite') =>
    justToggled?.kind === kind ? (justToggled.n % 2 ? 'just-toggled-a' : 'just-toggled-b') : '';
  const [ratedPulse, setRatedPulse] = useState(0);
  const [ratedFrom, setRatedFrom] = useState(0);
  const prevRatingRef = useRef(rating);
  useEffect(() => {
    if (prevRatingRef.current === rating) return;
    setRatedFrom(prevRatingRef.current);
    prevRatingRef.current = rating;
    if (rating > 0) setRatedPulse((n) => n + 1);
  }, [rating]);
  // Lowering the rating: the removed stars empty one by one (top first), then the new last one shines.
  const ratingLowered = ratedPulse > 0 && ratedFrom > rating;

  return (
    <article
      ref={cardRef}
      className={`producer-card ${isExpanded ? 'is-expanded' : ''}`}
      data-testid={`card-producer-${cardId}`}
    >
      <div className="card-top" data-exposure-kind="producer"
        data-exposure-position={resultPosition}
        data-exposure-id={analyticsEntityId(producerKey(producer))} data-exposure-label={producer.name}>
        <div className="card-identity">
          <h3 data-testid={`text-producer-name-${cardId}`}>
            <button className="producer-name-button" type="button" onClick={handleToggleExpanded}
              aria-expanded={isExpanded} aria-controls={winesId}>{producer.name}</button>
          </h3>
          <p className="place"><MapPin size={12} strokeWidth={1.8} aria-hidden="true" /> {producer.city}, {producer.province} · {producer.region}</p>
          {link && (
            <a className="site-link" href={link.href} onClick={link.kind === 'site' ? onWebsiteClick : undefined} target={link.kind === 'site' ? '_blank' : undefined} rel="noreferrer" data-testid={`link-producer-site-${cardId}`}>
              {link.kind === 'site'
                ? <><Globe size={14} aria-hidden="true" /> Sito web <ExternalLink size={11} aria-hidden="true" /></>
                : <><Mail size={14} aria-hidden="true" /> Email</>}
            </a>
          )}
        </div>
        <div className="stand-badge" data-testid={`badge-stand-${cardId}`}>
          <div className="stand-location">
            <small>Padiglione {producer.pavilion}</small>
            <small>Corsia {producer.aisle}</small>
          </div>
          <span className="stand-label">Stand</span>
          <strong>{producer.stand}</strong>
        </div>
      </div>
      <div className="card-action-row">
        <div className="card-actions" aria-label={`Azioni per ${producer.name}`}>
          <button
            className={`card-action ${isVisited ? 'selected-visited' : ''} ${pulseClass('visited')}`}
            type="button"
            aria-pressed={isVisited}
            aria-label={isVisited ? `Rimuovi ${producer.name} dai visitati` : `Segna ${producer.name} come visitato`}
            data-testid={`button-toggle-visited-${cardId}`}
            onClick={() => { setJustToggled((prev) => ({ kind: 'visited', n: (prev?.n ?? 0) + 1 })); onToggleVisited(); }}
          >
            <Check size={14} aria-hidden="true" />
            Visitato
          </button>
          <button
            className={`card-action ${isFavorite ? 'selected-favorite' : ''} ${pulseClass('favorite')}`}
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Rimuovi ${producer.name} dai preferiti` : `Aggiungi ${producer.name} ai preferiti`}
            data-testid={`button-toggle-favorite-${cardId}`}
            onClick={() => { setJustToggled((prev) => ({ kind: 'favorite', n: (prev?.n ?? 0) + 1 })); onToggleFavorite(); }}
          >
            <Heart size={14} aria-hidden="true" />
            {isFavorite ? 'Salvato' : 'Salva'}
          </button>
          <button
            className="card-toggle"
            type="button"
            aria-label={`${isExpanded ? 'Nascondi' : 'Mostra'} i vini di ${producer.name}`}
            aria-expanded={isExpanded}
            aria-controls={winesId}
            data-testid={`button-toggle-producer-${cardId}`}
            onClick={handleToggleExpanded}
          >
            <span>{totalWineCount} {totalWineCount === 1 ? 'vino' : 'vini'}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="card-wines" id={winesId} hidden={!isExpanded} ref={winesRef}>
        {isExpanded && (
          <>
            <div className="producer-rating-control">
              <span className="producer-rating-label">Valuta il vignaiolo</span>
              <div
                className={`producer-rating-stars ${ratedPulse ? (ratedPulse % 2 ? 'rated-a' : 'rated-b') : ''} ${ratingLowered ? 'lowered' : ''}`}
                style={{ '--leave': ratingLowered ? ratedFrom - rating : 0 } as CSSProperties}
                role="group"
                aria-label={`Valuta ${producer.name} da 1 a 5 stelle`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    className={`producer-rating-star ${star <= rating ? 'active' : ''} ${star === rating ? 'is-last' : ''} ${ratingLowered && star > rating && star <= ratedFrom ? 'leaving' : ''}`}
                    style={{ '--i': star - 1, '--j': ratedFrom - star } as CSSProperties}
                    type="button"
                    aria-label={`${star} ${star === 1 ? 'stella' : 'stelle'}`}
                    aria-pressed={rating === star}
                    data-testid={`button-producer-rating-${cardId}-${star}`}
                    onClick={() => onRate(star)}
                  >
                    <Star size={17} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            {producerWines.length > 0 ? (
              <>
                <div className="wine-list">
                  {orderedWines.map((wine, wineIndex) => {
                    const wineId = stableId(wineKey(wine));
                    const isSearchMatch = wineMatchesQuery(wine, normalizedSearchQuery);
                    return (
                      <div
                        className={`wine-item ${isSearchMatch ? 'is-search-match' : ''}`}
                        style={{ '--i': Math.min(wineIndex, 8) } as CSSProperties}
                        key={wineKey(wine)}
                        data-testid={`row-wine-${wineId}`}
                        data-search-match={isSearchMatch}
                        data-exposure-kind="wine"
                        data-exposure-position={wineIndex + 1}
                        data-exposure-id={analyticsEntityId(wineKey(wine))}
                        data-exposure-label={`${wine.name} — ${wine.producer}`}
                      >
                        <div className="wine-copy">
                          <span className="wine-name" title={wine.name}>{wine.name}</span>
                          <span className="wine-info">{[wine.type, wine.vintage].filter(Boolean).join(' · ') || wine.classification}</span>
                        </div>
                        <button
                          className={`wine-tasted-button ${tastedWines.includes(wineKey(wine)) ? 'selected' : ''} ${justTasted === wineKey(wine) ? 'just-tasted' : ''}`}
                          type="button"
                          aria-pressed={tastedWines.includes(wineKey(wine))}
                          aria-label={tastedWines.includes(wineKey(wine)) ? `Rimuovi ${wine.name} dagli assaggiati` : `Segna ${wine.name} come assaggiato`}
                          data-testid={`button-toggle-tasted-${wineId}`}
                          onClick={() => onToggleTasted(wine)}
                        >
                          {tastedWines.includes(wineKey(wine))
                            ? <><CircleCheck size={15} strokeWidth={2.4} aria-hidden="true" />Assaggiato</>
                            : <><Wine size={15} aria-hidden="true" />Da assaggiare</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="wine-availability-note" data-testid="notice-census" role="note">
                  <Info size={16} aria-hidden="true" />
                  <span>Disponibilità in fiera non garantita.</span>
                </div>
              </>
            ) : (
              <p className="wine-more">Nessun vino censito.</p>
            )}
          </>
        )}
      </div>
    </article>
  );
}
