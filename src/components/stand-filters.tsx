'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { RegionMap, RegionSelect } from '@/components/region-map';
import { hasFilters, emptyFilters, pavilionName, pavilions, pavilionShortName, wineTypes, type StandFilters, type StandOrder } from '@/lib/stand-list';

type FilterProps = {
  filters: StandFilters;
  pavilionCounts: Record<string, number>;
  total: number;
  onChange: (filters: Partial<StandFilters>) => void;
};
type OrderProps = { order: StandOrder; onOrder: (order: StandOrder) => void };

const pavilionOptions = ({ filters, pavilionCounts, total }: Pick<FilterProps, 'filters' | 'pavilionCounts' | 'total'>) => [
  { value: '', count: total },
  ...pavilions.map((value) => ({ value: value as string, count: pavilionCounts[value] }))
    .filter(({ value, count }) => count > 0 || value === filters.pavilion),
];

export function OrderSwitch({ order, onOrder }: OrderProps) {
  return (
    <div className="order-switch" role="group" aria-label="Ordina i banchi">
      {([['az', 'A–Z'], ['padiglione', 'Padiglione']] as const).map(([value, label]) => (
        <button key={value} type="button" aria-pressed={order === value} data-testid={`button-order-${value}`} onClick={() => onOrder(value)}>{label}</button>
      ))}
    </div>
  );
}

/** Label, current value and the control that covers the whole box. */
function FilterField({ label, value, active, children }: { label: string; value: string; active: boolean; children: ReactNode }) {
  return (
    <div className={`filter-field ${active ? 'is-active' : ''}`}>
      <span className="filter-field-label" aria-hidden="true">{label}<ChevronDown size={16} strokeWidth={2.4} /></span>
      <span className="filter-field-value" aria-hidden="true">{value}</span>
      {children}
    </div>
  );
}

export function PhoneFilters({ order, onOrder, onOpenMap, ...props }: FilterProps & OrderProps & { onOpenMap: () => void }) {
  const { filters, onChange } = props;
  return (
    <div className="phone-filters">
      <div className="filter-fields" role="group" aria-label="Filtra i banchi">
        <FilterField label="Regione" value={filters.region || 'Tutte'} active={Boolean(filters.region)}>
          <button type="button" aria-label={`Regione: ${filters.region || 'tutte'}`} data-testid="button-region" onClick={onOpenMap} />
        </FilterField>
        <FilterField label="Padiglione" value={filters.pavilion ? pavilionShortName(filters.pavilion) : 'Tutti'} active={Boolean(filters.pavilion)}>
          <select aria-label="Padiglione" value={filters.pavilion} data-testid="select-pavilion" onChange={(event) => onChange({ pavilion: event.target.value })}>
            {pavilionOptions(props).map(({ value }) => <option key={value} value={value}>{value ? pavilionName(value) : 'Tutti'}</option>)}
          </select>
        </FilterField>
        <FilterField label="Tipo" value={filters.type || 'Tutti'} active={Boolean(filters.type)}>
          <select aria-label="Tipo di vino" value={filters.type} data-testid="select-type" onChange={(event) => onChange({ type: event.target.value })}>
            <option value="">Tutti</option>
            {wineTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </FilterField>
      </div>
      <div className="filter-row">
        {hasFilters(filters)
          ? <button className="text-button" type="button" data-testid="button-reset-filters" onClick={() => onChange(emptyFilters)}>Togli filtri</button>
          : <span>Ordina per</span>}
        <OrderSwitch order={order} onOrder={onOrder} />
      </div>
    </div>
  );
}

export function DesktopFilters(props: FilterProps) {
  const { filters, onChange } = props;
  return (
    <nav className="desktop-filters" aria-label="Filtri">
      <section>
        <h2>Padiglione</h2>
        {pavilionOptions(props).map(({ value, count }) => (
          <button key={value} type="button" aria-pressed={filters.pavilion === value}
            data-testid={`button-pavilion-${value || 'tutti'}`} onClick={() => onChange({ pavilion: value })}>
            {value ? pavilionName(value) : 'Tutti'}<span>{count.toLocaleString('it-IT')}</span>
          </button>
        ))}
      </section>
      <section>
        <h2>Tipo di vino</h2>
        {['', ...wineTypes].map((type) => (
          <button key={type} type="button" aria-pressed={filters.type === type}
            data-testid={`button-type-${type.toLowerCase().replace(' ', '-') || 'tutti'}`} onClick={() => onChange({ type })}>{type || 'Tutti'}</button>
        ))}
      </section>
      <section>
        <h2>Regione</h2>
        <RegionSelect region={filters.region} emptyLabel="Tutta Italia" onSelect={(region) => onChange({ region })} />
        <RegionMap region={filters.region} onSelect={(region) => onChange({ region: region === filters.region ? '' : region })} />
      </section>
    </nav>
  );
}
