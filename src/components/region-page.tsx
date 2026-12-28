'use client';

import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { RegionMap, RegionSelect } from '@/components/region-map';

/** Phone only: pick a region on the map or in the list, then confirm. */
export function RegionPage({ region, confirmLabel, onConfirm, onBack }: {
  region: string;
  confirmLabel: (region: string) => string;
  onConfirm: (region: string) => void;
  onBack: () => void;
}) {
  const [picked, setPicked] = useState(region);
  return (
    <main className="region-page" data-testid="page-region">
      <div className="region-page-heading">
        <button className="header-back" type="button" aria-label="Torna all’elenco" data-testid="button-back-list" onClick={onBack}>
          <ChevronLeft size={26} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <h1>Da quale regione?</h1>
      </div>
      <RegionMap region={picked} onSelect={setPicked} />
      <div className="region-page-choice">
        <div className="region-page-select">
          <span>{picked ? 'Hai scelto' : 'Tocca la cartina'}</span>
          <RegionSelect region={picked} emptyLabel={region ? 'Tutta Italia' : 'Scegli dall’elenco'} onSelect={setPicked} />
        </div>
        <button className="solid-button" type="button" disabled={!picked && !region} data-testid="button-confirm-region" onClick={() => onConfirm(picked)}>
          {picked ? confirmLabel(picked) : region ? 'Vedi tutta Italia' : 'Nessuna regione scelta'}
        </button>
      </div>
    </main>
  );
}
