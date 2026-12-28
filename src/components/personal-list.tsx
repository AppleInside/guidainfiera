'use client';

import { type ReactNode, useState } from 'react';
import { ChevronDown, ClipboardList, Search, Share2, Star } from 'lucide-react';
import { ProducerWhatsAppShare } from '@/components/producer-whatsapp-share';
import { producerDirectory, wines } from '@/lib/catalog';
import { producerKey, stableId, wineKey, type Producer, type WineRecord } from '@/lib/catalog-model';
import type { PersonalState, StorageStatus } from '@/lib/personal-store';
import { createTastedWinesWhatsAppUrl } from '@/lib/tasted-sharing';
import { trackShare } from '@/lib/usage-tracking';

export function PersonalList({
  personal,
  storageStatus,
  onRemoveVisited,
  onRemoveFavorite,
  onSearchProducer,
  onRemoveTasted,
  pageTitle = false,
}: {
  personal: PersonalState;
  storageStatus: StorageStatus;
  onRemoveVisited: (key: string) => void;
  onRemoveFavorite: (key: string) => void;
  onSearchProducer: (producerName: string) => void;
  onRemoveTasted: (key: string) => void;
  pageTitle?: boolean;
}) {
  const visitedProducers = personal.visited.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const favoriteProducers = personal.favorites.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const tastedRecords = personal.tasted
    .map((key) => wines.find((wine) => wineKey(wine) === key))
    .filter(Boolean) as WineRecord[];
  const hasEntries = visitedProducers.length > 0 || favoriteProducers.length > 0 || tastedRecords.length > 0;
  const [expandedGroup, setExpandedGroup] = useState<'visited' | 'favorites' | 'tasted' | null>(null);

  return (
    <section className="personal-list" id="personal-list" aria-labelledby="personal-list-title" data-testid="personal-list">
      <div className="personal-list-heading">
        <div>
          {pageTitle
            ? <h1 id="personal-list-title">La mia fiera</h1>
            : <h2 id="personal-list-title">La mia fiera</h2>}
        </div>
        {storageStatus !== 'ready' && (
          <div className="storage-note warning" role="alert" data-testid="status-personal-storage">
            {storageStatus === 'invalid' && 'I dati precedenti non sono leggibili: la lista parte vuota.'}
            {storageStatus === 'unavailable' && 'Impossibile leggere o salvare la lista in questo browser.'}
          </div>
        )}
      </div>

      {!hasEntries && (
        <div className="personal-empty" data-testid="empty-personal-list">
          <ClipboardList size={21} aria-hidden="true" />
          <p>Qui appariranno i banchi e i vini che vuoi ritrovare.</p>
          <span>Usa i comandi nelle schede della ricerca mentre cammini.</span>
        </div>
      )}

      <div className="personal-columns">
        <PersonalGroup
          title="Visitati"
          count={visitedProducers.length}
          emptyLabel="Nessun banco visitato"
          testId="personal-visited"
          action={<ProducerWhatsAppShare records={visitedProducers} list="visited" />}
          isExpanded={expandedGroup === 'visited'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'visited' ? null : 'visited')}
        >
          {visitedProducers.map((producer) => {
            const key = producerKey(producer);
            return (
              <li key={key} className="personal-item" data-testid={`item-personal-visited-${stableId(key)}`}>
                <span>
                  <strong>{producer.name}</strong>
                  <small>{producer.pavilion ? `Padiglione ${producer.pavilion} · ` : ''}Stand {producer.stand}</small>
                </span>
                <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${producer.name} dall’elenco dei visitati`} data-testid={`button-remove-visited-${stableId(key)}`} onClick={() => onRemoveVisited(key)}>Rimuovi</button>
              </li>
            );
          })}
        </PersonalGroup>
        <PersonalGroup
          title="Preferiti"
          count={favoriteProducers.length}
          emptyLabel="Nessun preferito salvato"
          testId="personal-favorites"
          action={<ProducerWhatsAppShare records={favoriteProducers} list="favorites" />}
          isExpanded={expandedGroup === 'favorites'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'favorites' ? null : 'favorites')}
        >
          {favoriteProducers.map((producer) => {
            const key = producerKey(producer);
            return (
              <li key={key} className="personal-item" data-testid={`item-personal-favorite-${stableId(key)}`}>
                <span>
                  <strong>{producer.name}</strong>
                  <small>{producer.city}, {producer.region}</small>
                </span>
                <div className="personal-item-actions">
                  <button
                    type="button"
                    className="search-personal-button"
                    aria-label={`Cerca ${producer.name} nella schermata principale`}
                    title={`Cerca ${producer.name}`}
                    data-testid={`button-search-favorite-${stableId(key)}`}
                    onClick={() => onSearchProducer(producer.name)}
                  >
                    <Search size={19} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${producer.name} dai preferiti`} data-testid={`button-remove-favorite-${stableId(key)}`} onClick={() => onRemoveFavorite(key)}>Rimuovi</button>
                </div>
              </li>
            );
          })}
        </PersonalGroup>
        <PersonalGroup
          title="Assaggiati"
          count={tastedRecords.length}
          emptyLabel="Nessun vino segnato"
          testId="personal-tasted"
          isExpanded={expandedGroup === 'tasted'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'tasted' ? null : 'tasted')}
          action={
            <div className="tasted-actions">
              {tastedRecords.length === 0 ? (
                <button
                  className="share-tasted-button"
                  type="button"
                  disabled
                  aria-label="Condividi la lista dei vini assaggiati su WhatsApp"
                  title="Nessuna voce da condividere"
                  data-testid="button-share-tasted-wines"
                >
                  <Share2 size={18} aria-hidden="true" />
                </button>
              ) : (
              <a
                className="share-tasted-button"
                href={createTastedWinesWhatsAppUrl(tastedRecords, personal.tastedRatings)}
                onClick={() => trackShare('tasted_whatsapp')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Condividi la lista dei vini assaggiati su WhatsApp"
                title="Apri WhatsApp con la lista già formattata"
                data-testid="button-share-tasted-wines"
              >
                <Share2 size={18} aria-hidden="true" />
              </a>
              )}
            </div>
          }
        >
          {tastedRecords.map((wine) => {
            const key = wineKey(wine);
            const rating = personal.tastedRatings[key] ?? 0;
            return (
              <li key={key} className="personal-item personal-tasted-item" data-testid={`item-personal-tasted-${stableId(key)}`}>
                <span className="personal-tasted-copy">
                  <strong>{wine.name}</strong>
                  <small>{wine.producer} · {[wine.vintage, wine.appellation || wine.type].filter(Boolean).join(' · ')}</small>
                </span>
                <div
                  className="personal-rating-stars"
                  role="img"
                  aria-label={rating > 0 ? `Valutazione: ${rating} su 5 stelle` : 'Valutazione non assegnata'}
                  data-testid={`stars-personal-tasted-${stableId(key)}`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`personal-rating-star ${star <= rating ? 'active' : ''}`}
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${wine.name} dagli assaggiati`} data-testid={`button-remove-tasted-${stableId(key)}`} onClick={() => onRemoveTasted(key)}>Rimuovi</button>
              </li>
            );
          })}
        </PersonalGroup>
      </div>
    </section>
  );
}

function PersonalGroup({
  title,
  count,
  emptyLabel,
  testId,
  isExpanded,
  onToggleExpanded,
  action,
  children,
}: {
  title: string;
  count: number;
  emptyLabel: string;
  testId: string;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`personal-group ${isExpanded ? 'is-expanded' : ''}`} aria-labelledby={`${testId}-title`} data-testid={testId}>
      <div className="personal-group-heading">
        <h3 className="personal-group-title" id={`${testId}-title`}>
          <button
            className="personal-group-toggle"
            type="button"
            aria-expanded={isExpanded}
            aria-controls={`${testId}-content`}
            data-testid={`button-toggle-${testId}`}
            onClick={onToggleExpanded}
          >
            <span>{title}</span>
            <span className="personal-group-count" data-testid={`count-${testId}`}>{count}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </h3>
        {action && <div className="personal-group-action">{action}</div>}
      </div>
      <div className="personal-group-content" id={`${testId}-content`} hidden={!isExpanded}>
        {count > 0 ? <ul className="personal-items">{children}</ul> : <p className="personal-group-empty">{emptyLabel}</p>}
      </div>
    </section>
  );
}
