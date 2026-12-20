'use client';

import { useMemo } from 'react';

export type BrowseWine = {
  id: string;
  name: string;
  producer: string;
  region: string;
};

type DirectoryProducer = {
  name: string;
};

type BrowseDirectoryProps = {
  mode: 'wine' | 'producer' | 'region';
  producers: DirectoryProducer[];
  wines: BrowseWine[];
  regions: string[];
  onSelectWine: (name: string) => void;
  onSelectProducer: (name: string) => void;
  onSelectRegion: (region: string) => void;
};

type AlphabeticalGroup<T> = {
  letter: string;
  items: T[];
};

const groupAlphabetically = <T,>(items: T[], getName: (item: T) => string): AlphabeticalGroup<T>[] =>
  items.reduce<AlphabeticalGroup<T>[]>((groups, item) => {
    const initial = getName(item).match(/[\p{L}\p{N}]/u)?.[0] ?? '#';
    const normalizedInitial = initial.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/^Æ$/u, 'A');
    const letter = /\p{N}/u.test(initial) ? '0–9' : normalizedInitial.toLocaleUpperCase('it-IT');
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.letter === letter) {
      lastGroup.items.push(item);
    } else {
      groups.push({ letter, items: [item] });
    }
    return groups;
  }, []);

export function BrowseDirectory({
  mode,
  producers,
  wines,
  regions,
  onSelectWine,
  onSelectProducer,
  onSelectRegion,
}: BrowseDirectoryProps) {
  const wineGroups = useMemo(() => groupAlphabetically(wines, (wine) => wine.name), [wines]);
  const producerGroups = useMemo(() => groupAlphabetically(producers, (producer) => producer.name), [producers]);

  if (mode === 'wine') {
    return (
      <section className="browse-directory" aria-label="Tutti i vini in ordine alfabetico" data-testid="browse-directory">
        <section className="browse-directory-panel" aria-labelledby="browse-wines-title">
          <header className="browse-directory-heading">
            <div>
              <h2 id="browse-wines-title">Tutti i vini</h2>
              <p>Vignaiolo e regione sono indicati sotto ogni vino.</p>
            </div>
            <span className="browse-directory-count">{wines.length.toLocaleString('it-IT')}</span>
          </header>
          <div className="browse-alpha-groups" data-testid="browse-wine-list">
            {wineGroups.map(({ letter, items }) => (
              <section className="browse-alpha-group" key={letter} aria-label={`Vini con ${letter}`}>
                <h3 className="browse-alpha-letter">{letter}</h3>
                <ul className="browse-wine-entries">
                  {items.map((wine) => (
                    <li key={wine.id}>
                      <button
                        className="browse-directory-entry browse-wine-entry"
                        type="button"
                        onClick={() => onSelectWine(wine.name)}
                        aria-label={`${wine.name}, ${wine.producer}, ${wine.region}`}
                      >
                        <span>{wine.name}</span>
                        <small>{wine.producer} · {wine.region}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      </section>
    );
  }

  if (mode === 'producer') {
    return (
      <section className="browse-directory" aria-label="Tutti i vignaioli in ordine alfabetico" data-testid="browse-directory">
        <section className="browse-directory-panel" aria-labelledby="browse-producers-title">
          <header className="browse-directory-heading">
            <div>
              <h2 id="browse-producers-title">Tutti i vignaioli</h2>
              <p>Seleziona un nome per visualizzare il banco e i vini.</p>
            </div>
            <span className="browse-directory-count">{producers.length.toLocaleString('it-IT')}</span>
          </header>
          <div className="browse-alpha-groups" data-testid="browse-producer-list">
            {producerGroups.map(({ letter, items }) => (
              <section className="browse-alpha-group" key={letter} aria-label={`Vignaioli con ${letter}`}>
                <h3 className="browse-alpha-letter">{letter}</h3>
                <ul className="browse-producer-names">
                  {items.map((producer) => (
                    <li key={producer.name}>
                      <button
                        className="browse-directory-entry"
                        type="button"
                        onClick={() => onSelectProducer(producer.name)}
                        aria-label={`Cerca il vignaiolo ${producer.name}`}
                      >
                        {producer.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      </section>
    );
  }

  return (
    <section className="browse-directory" aria-label="Regioni in ordine alfabetico" data-testid="browse-directory">
      <section className="browse-directory-panel" aria-labelledby="browse-regions-title">
        <header className="browse-directory-heading">
          <div>
            <h2 id="browse-regions-title">Tutte le regioni</h2>
            <p>Seleziona una regione per vedere i suoi vignaioli.</p>
          </div>
          <span className="browse-directory-count">{regions.length}</span>
        </header>
        <ul className="browse-region-list" data-testid="browse-region-list">
          {regions.map((region) => (
            <li key={region}>
              <button
                className="browse-directory-entry"
                type="button"
                onClick={() => onSelectRegion(region)}
                aria-label={`Mostra i vignaioli della regione ${region}`}
              >
                {region}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}