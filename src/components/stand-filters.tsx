'use client';

import { ChevronDown, X } from 'lucide-react';
import { RegionMap, RegionSelect } from '@/components/region-map';
import { pavilionName, pavilions, pavilionShortName, wineTypes, type StandFilters, type StandOrder } from '@/lib/stand-list';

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

export function PhoneFilters({ order, onOrder, onOpenMap, ...props }: FilterProps & OrderProps & { onOpenMap: () => void }) {
  const { filters, onChange } = props;
  return (
    <div className="phone-filters">
      <div className="filter-chips" role="group" aria-label="Filtra per regione e padiglione">
        {filters.region ? (
          <button className="filter-chip is-region" type="button" aria-label={`Togli il filtro ${filters.region}`}
            data-testid="button-clear-region" onClick={() => onChange({ region: '' })}>
            {filters.region}<X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        ) : (
          <button className="filter-chip is-map" type="button" data-testid="button-region" onClick={onOpenMap}>
            Regione<ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
        {pavilionOptions(props).map(({ value, count }) => (
          <button key={value} className="filter-chip" type="button" aria-pressed={filters.pavilion === value}
            data-testid={`button-pavilion-${value || 'tutti'}`} onClick={() => onChange({ pavilion: value })}>
            {value ? pavilionShortName(value) : 'Tutti'} <span>{count.toLocaleString('it-IT')}</span>
          </button>
        ))}
      </div>
      <div className="filter-row">
        <label>Tipo
          <select className="plain-select" value={filters.type} data-testid="select-type" onChange={(event) => onChange({ type: event.target.value })}>
            <option value="">Tutti</option>
            {wineTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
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
