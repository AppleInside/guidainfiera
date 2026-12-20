import { sharingFooter } from './sharing-footer.ts';

export type ProducerShareList = 'visited' | 'favorites';

export type ShareableProducer = {
  name: string;
  city: string;
  region: string;
  pavilion: string;
  aisle: string;
  stand: string;
};

export function createProducersWhatsAppUrl(
  records: readonly ShareableProducer[],
  list: ProducerShareList,
): string {
  const entries = records.map((producer, index) => {
    const location = [producer.city, producer.region].filter(Boolean).join(' · ');
    const stand = [
      producer.pavilion ? `Padiglione ${producer.pavilion}` : '',
      producer.aisle ? `Corsia ${producer.aisle}` : '',
      producer.stand ? `Stand ${producer.stand}` : '',
    ].filter(Boolean).join(' · ');
    return [`${index + 1}. ${producer.name}`, location, stand].filter(Boolean).join('\n');
  });
  const message = [
    list === 'visited' ? 'I miei vignaioli visitati' : 'I miei vignaioli preferiti',
    '',
    entries.join('\n\n'),
    '',
    sharingFooter,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
