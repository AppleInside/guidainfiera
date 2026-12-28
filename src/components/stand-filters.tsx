'use client';

import { type ReactNode, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { regionNames } from '@/components/region-map';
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
export function FilterField({ label, value, active, children }: { label: string; value: string; active: boolean; children?: ReactNode }) {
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

type FilterGroup = keyof StandFilters;

/** Three compact sections: closed they show the current choice, and only one is open at a time. */
export function DesktopFilters(props: FilterProps) {
  const { filters, onChange } = props;
  const [openGroup, setOpenGroup] = useState<FilterGroup | null>(null);
  const groups: { group: FilterGroup; title: string; all: string; options: { value: string; label: string; count?: number }[] }[] = [
    { group: 'pavilion', title: 'Padiglione', all: 'Tutti', options: pavilionOptions(props).map(({ value, count }) => ({ value, label: value ? pavilionName(value) : 'Tutti', count })) },
    { group: 'type', title: 'Tipo di vino', all: 'Tutti', options: ['', ...wineTypes].map((value) => ({ value, label: value || 'Tutti' })) },
    { group: 'region', title: 'Regione', all: 'Tutta Italia', options: ['', ...regionNames].map((value) => ({ value, label: value || 'Tutta Italia' })) },
  ];
  return (
    <nav className="desktop-filters" aria-label="Filtri">
      {groups.map(({ group, title, all, options }) => {
        const open = openGroup === group;
        const current = filters[group] && options.find(({ value }) => value === filters[group])?.label;
        return (
          <section key={group} className="filter-section">
            <h2>
              <button className="filter-section-toggle" type="button" aria-expanded={open} aria-controls={`filter-${group}`}
                data-testid={`button-filter-${group}`} onClick={() => setOpenGroup(open ? null : group)}>
                <span>{title}<span className={`filter-section-value ${current ? 'is-active' : ''}`}>{current || all}</span></span>
                <ChevronDown size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </h2>
            <div className="filter-options" id={`filter-${group}`} hidden={!open}>
              {options.map(({ value, label, count }) => (
                <button key={value} type="button" aria-pressed={filters[group] === value} data-value={value}
                  onClick={() => onChange({ [group]: value })}>
                  {label}{count !== undefined && <span>{count.toLocaleString('it-IT')}</span>}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {hasFilters(filters) && (
        <button className="text-button" type="button" data-testid="button-reset-filters" onClick={() => onChange(emptyFilters)}>Togli filtri</button>
      )}
    </nav>
  );
}
