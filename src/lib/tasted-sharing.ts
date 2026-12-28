import { sharingFooter } from './sharing-footer.ts';
import { wineKey, type WineRecord } from './catalog-model.ts';

export const createTastedWinesWhatsAppUrl = (records: WineRecord[], ratings: Record<string, number>) => {
  const entries = records.map((wine, index) => {
    const details = [
      wine.producer,
      wine.vintage ? `Annata ${wine.vintage}` : '',
      wine.appellation || wine.type,
      ratings[wineKey(wine)] ? `${ratings[wineKey(wine)]}/5 stelle` : '',
    ].filter(Boolean);
    return `${index + 1}. ${wine.name}\n   ${details.join(' · ')}`;
  });
  const message = [
    '🍷 I miei vini assaggiati',
    '',
    ...entries,
    '',
    sharingFooter,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
};
