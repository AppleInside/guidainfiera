'use client';

import { type ReactNode, useState } from 'react';
import { Check } from 'lucide-react';
import { StandSign } from '@/components/stand-sign';
import { findWine, producerDirectory } from '@/lib/catalog';
import { producerKey, stableId, type Producer, type WineRecord } from '@/lib/catalog-model';
import { displayTown } from '@/lib/display-place';
import type { PersonalGroup } from '@/lib/personal-actions';
import type { PersonalState, StorageStatus } from '@/lib/personal-store';
import { createProducersWhatsAppUrl } from '@/lib/producer-sharing';
import { Link } from '@/lib/router';
import { searchSession } from '@/lib/search-session';
import { compareStandPlaces, groupByPavilion } from '@/lib/stand-list';
import { createTastedWinesWhatsAppUrl } from '@/lib/tasted-sharing';
import { trackShare } from '@/lib/usage-tracking';
import './personal-list.css';

type TastedWine = { key: string; wine: WineRecord; producer: Producer };

const emptyTexts: Record<PersonalGroup, { title: string; text: string }> = {
  favorites: { title: 'Ancora nessun preferito', text: 'Tocca il cuore accanto a un banco: lo ritrovi qui, diviso per padiglione.' },
  visited: { title: 'Ancora nessuna visita', text: 'Segna la visita dalla scheda del banco.' },
  tasted: { title: 'Ancora nessun assaggio', text: 'Segna gli assaggi dalla scheda del banco e, se vuoi, dai un voto.' },
};

export function PersonalList({
  personal, storageStatus, isSignedIn, accountMenu, selectedKey, onToggleVisited, onRemoveTasted, onOpenStand, onSearch,
}: {
  personal: PersonalState;
  storageStatus: StorageStatus;
  isSignedIn: boolean;
  accountMenu?: ReactNode;
  selectedKey: string | null;
  onToggleVisited: (key: string) => void;
  onRemoveTasted: (key: string) => void;
  onOpenStand: (key: string, list: PersonalGroup) => void;
  onSearch: () => void;
}) {
  const [list, setList] = useState<PersonalGroup>(searchSession.personalList);
  const selectList = (next: PersonalGroup) => { searchSession.personalList = next; setList(next); };

  // Saved order for sharing, walking order on screen.
  const favorites = personal.favorites.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const visited = personal.visited.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const tasted = personal.tasted.flatMap((key): TastedWine[] => {
    const wine = findWine(key);
    const producer = wine && producerDirectory.get(producerKey(wine));
    return wine && producer ? [{ key, wine, producer }] : [];
  });
  const isVisited = (producer: Producer) => personal.visited.includes(producerKey(producer));
  const toVisit = favorites.filter((producer) => !isVisited(producer));
  const done = favorites.filter(isVisited).sort(compareStandPlaces);

  const tabs = [
    { value: 'favorites', label: 'Preferiti', count: favorites.length },
    { value: 'visited', label: 'Visitati', count: visited.length },
    { value: 'tasted', label: 'Assaggiati', count: tasted.length },
  ] as const;
  const count = { favorites, visited, tasted }[list].length;

  const standRow = (producer: Producer) => {
    const key = producerKey(producer);
    const id = stableId(key);
    const checked = isVisited(producer);
    return (
      <PersonalRow key={key} testId={`item-personal-${list}-${id}`} producer={producer} done={checked} selected={key === selectedKey}
        title={producer.name} detail={displayTown(producer)} checked={checked}
        checkLabel={checked ? `Rimuovi ${producer.name} dai visitati` : `Segna ${producer.name} come visitato`}
        checkTestId={`button-check-visited-${id}`} onCheck={() => onToggleVisited(key)} onOpen={() => onOpenStand(key, list)} />
    );
  };
  const byPavilion = <T,>(items: T[], producerOf: (item: T) => Producer, row: (item: T) => ReactNode) =>
    groupByPavilion([...items].sort((a, b) => compareStandPlaces(producerOf(a), producerOf(b))), (item) => producerOf(item).pavilion)
      .map(({ pavilion, title, items: grouped }) => <PersonalSection key={pavilion} title={title}>{grouped.map(row)}</PersonalSection>);
  const same = (producer: Producer) => producer;

  const share = {
    favorites: { href: () => createProducersWhatsAppUrl(favorites, 'favorites'), channel: 'favorites_whatsapp', label: 'Invia i preferiti su WhatsApp', testId: 'button-share-favorites-producers' },
    visited: { href: () => createProducersWhatsAppUrl(visited, 'visited'), channel: 'visited_whatsapp', label: 'Invia i visitati su WhatsApp', testId: 'button-share-visited-producers' },
    tasted: { href: () => createTastedWinesWhatsAppUrl(tasted.map(({ wine }) => wine), personal.tastedRatings), channel: 'tasted_whatsapp', label: 'Invia i vini assaggiati su WhatsApp', testId: 'button-share-tasted-wines' },
  } as const;

  return (
    <section className="personal-list" aria-labelledby="personal-list-title" data-testid="personal-list">
      <div className="personal-heading">
        <h1 className="page-title" id="personal-list-title">La mia fiera</h1>
        {accountMenu}
      </div>
      {storageStatus !== 'ready' && (
        <p className="personal-warning" role="alert" data-testid="status-personal-storage">
          {storageStatus === 'invalid' && 'I dati precedenti non sono leggibili: la lista parte vuota.'}
          {storageStatus === 'unavailable' && 'Impossibile leggere o salvare la lista in questo browser.'}
        </p>
      )}
      <div className="personal-tabs" role="group" aria-label="Scegli la lista">
        {tabs.map((tab) => (
          <button key={tab.value} type="button" aria-pressed={list === tab.value} data-testid={`button-toggle-personal-${tab.value}`} onClick={() => selectList(tab.value)}>
            {tab.label} <span data-testid={`count-personal-${tab.value}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {count === 0 ? (
        <div className="personal-empty" data-testid="empty-personal-list">
          <h2>{emptyTexts[list].title}</h2>
          <p>{emptyTexts[list].text}</p>
          <button className="solid-button" type="button" onClick={onSearch}>Cerca un banco</button>
        </div>
      ) : (
        <>
          {list === 'favorites' && (
            <>
              <div className="personal-progress">
                <strong data-testid="text-personal-progress">
                  {toVisit.length === 0 ? 'Li hai visitati tutti' : `Visitati ${done.length} su ${favorites.length}`}
                </strong>
                <span className="personal-progress-bar" aria-hidden="true"><span style={{ width: `${(done.length / favorites.length) * 100}%` }} /></span>
              </div>
              {byPavilion(toVisit, same, standRow)}
              {done.length > 0 && <PersonalSection title="Già visitati">{done.map(standRow)}</PersonalSection>}
            </>
          )}
          {list === 'visited' && byPavilion(visited, same, standRow)}
          {list === 'tasted' && byPavilion(tasted, ({ producer }) => producer, ({ key, wine, producer }) => {
            const rating = personal.tastedRatings[key] ?? 0;
            const id = stableId(key);
            return (
              <PersonalRow key={key} testId={`item-personal-tasted-${id}`} producer={producer} selected={producerKey(producer) === selectedKey}
                title={wine.name} detail={`${producer.name} · ${rating ? `${rating} su 5` : 'senza voto'}`} checked
                checkLabel={`Rimuovi ${wine.name} dagli assaggiati`} checkTestId={`button-remove-tasted-${id}`}
                onCheck={() => onRemoveTasted(key)} onOpen={() => onOpenStand(producerKey(producer), list)} />
            );
          })}
          <div className="personal-share">
            <a className="wide-button" href={share[list].href()} target="_blank" rel="noopener noreferrer"
              data-testid={share[list].testId} onClick={() => trackShare(share[list].channel)}>{share[list].label}</a>
          </div>
        </>
      )}

      <p className="personal-note">
        {isSignedIn
          ? <>Le liste sono collegate al tuo profilo. <Link href="/profilo">Vedi la sincronizzazione</Link></>
          : <>Le liste sono salvate su questo dispositivo. <Link href="/sign-in?return=la-mia-fiera" data-testid="link-personal-sign-in">Accedi</Link> per ritrovarle su altri dispositivi.</>}
      </p>
    </section>
  );
}

function PersonalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="group-title">{title}</h2>
      <ul className="stand-rows">{children}</ul>
    </section>
  );
}

function PersonalRow({ producer, done = false, selected, title, detail, checked, checkLabel, checkTestId, testId, onCheck, onOpen }: {
  producer: Producer;
  done?: boolean;
  selected: boolean;
  title: string;
  detail: string;
  checked: boolean;
  checkLabel: string;
  checkTestId: string;
  testId: string;
  onCheck: () => void;
  onOpen: () => void;
}) {
  return (
    <li className={`stand-row ${selected ? 'is-selected' : ''}`} data-testid={testId}>
      <button className="stand-row-open" type="button" aria-current={selected || undefined}
        data-stand-key={producerKey(producer)} data-testid="button-open-personal-stand" onClick={onOpen}>
        <StandSign producer={producer} done={done} />
        <span className="stand-row-copy">
          <span className="stand-row-name">{title}</span>{' '}
          <span className="stand-row-detail">{detail}</span>
        </span>
      </button>
      <button className="check-button" type="button" aria-pressed={checked} aria-label={checkLabel} data-testid={checkTestId} onClick={onCheck}>
        <Check size={22} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </li>
  );
}
