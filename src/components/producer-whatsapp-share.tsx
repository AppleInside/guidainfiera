'use client';

import { Share2 } from 'lucide-react';
import { trackShare } from '@/lib/usage-tracking';
import {
  createProducersWhatsAppUrl,
  type ProducerShareList,
  type ShareableProducer,
} from '@/lib/producer-sharing';

export function ProducerWhatsAppShare({
  records,
  list,
}: {
  records: readonly ShareableProducer[];
  list: ProducerShareList;
}) {
  const label = `Condividi i vignaioli ${list === 'visited' ? 'visitati' : 'preferiti'} su WhatsApp`;
  if (records.length === 0) {
    return (
      <button
        className="share-personal-button"
        type="button"
        disabled
        aria-label={label}
        title="Nessuna voce da condividere"
        data-testid={`button-share-${list}-producers`}
      >
        <Share2 size={18} aria-hidden="true" />
      </button>
    );
  }
  return (
    <a
      className="share-personal-button"
      href={createProducersWhatsAppUrl(records, list)}
      onClick={() => trackShare(list === 'visited' ? 'visited_whatsapp' : 'favorites_whatsapp')}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      data-testid={`button-share-${list}-producers`}
    >
      <Share2 size={18} aria-hidden="true" />
    </a>
  );
}
