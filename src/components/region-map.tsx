'use client';

import italy from '@/data/italia-regioni.json';

export const regionNames = italy.regions.map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'it-IT'));

/** Shortcut for touch and mouse. The list next to it does the same for keyboard and screen readers. */
export function RegionMap({ region, onSelect }: { region: string; onSelect: (region: string) => void }) {
  return (
    <svg className="region-map" viewBox={italy.viewBox} aria-hidden="true" data-testid="region-map">
      {italy.regions.map(({ name, path }) => (
        <path key={name} className={name === region ? 'active' : ''} d={path} data-region={name} onClick={() => onSelect(name)}>
          <title>{name}</title>
        </path>
      ))}
    </svg>
  );
}

export function RegionSelect({ region, emptyLabel, onSelect, id }: {
  region: string; emptyLabel: string; onSelect: (region: string) => void; id?: string;
}) {
  return (
    <select id={id} className="plain-select" aria-label="Regione" value={region} data-testid="select-region"
      onChange={(event) => onSelect(event.target.value)}>
      <option value="">{emptyLabel}</option>
      {regionNames.map((name) => <option key={name} value={name}>{name}</option>)}
    </select>
  );
}
