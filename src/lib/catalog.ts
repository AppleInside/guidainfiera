import dataset from '@/data/catalogo.json';
import { analyticsEntityId, producerKey, wineKey, type Producer, type WineRecord } from '@/lib/catalog-model';
import type { GuestPreviewGroup } from '@/components/profile-sync-panel';
import type { PersonalState } from '@/lib/personal-store';
import { indexStands, type IndexedStand } from '@/lib/stand-list';

export const producers = dataset.producers as Producer[];
export const wines = dataset.wines as WineRecord[];
export const producerDirectory = new Map(producers.map((producer) => [producerKey(producer), producer]));

let index: IndexedStand[] | null = null;
export const standIndex = () => (index ??= indexStands(producers, wines));
let standDirectory: Map<string, IndexedStand> | null = null;
/** Stand from the identifier used in the address. */
export const findStand = (id: string) => {
  standDirectory ??= new Map(standIndex().map((stand) => [analyticsEntityId(stand.key), stand]));
  return standDirectory.get(id);
};

let wineDirectory: Map<string, WineRecord> | null = null;
export const findWine = (key: string) => {
  wineDirectory ??= new Map(wines.map((wine) => [wineKey(wine), wine]));
  return wineDirectory.get(key);
};
/** Readable preview of saved lists (names instead of internal keys), for the profile page. */
export const describePersonalLists = (lists: PersonalState): GuestPreviewGroup[] => {
  const producerItem = (key: string) => ({
    key, label: producerDirectory.get(key)?.name ?? key, rating: lists.producerRatings[key],
  });
  const wineItem = (key: string) => {
    const wine = findWine(key);
    const label = wine ? [wine.name, wine.vintage].filter(Boolean).join(' ') : key;
    const detail = wine ? producerDirectory.get(producerKey(wine))?.name ?? wine.producer : undefined;
    return { key, label, detail, rating: lists.tastedRatings[key] };
  };
  const listed = new Set([...lists.visited, ...lists.favorites]);
  return [
    { title: 'Visitati', items: lists.visited.map(producerItem) },
    { title: 'Preferiti', items: lists.favorites.map(producerItem) },
    { title: 'Assaggiati', items: lists.tasted.map(wineItem) },
    { title: 'Banchi valutati', items: Object.keys(lists.producerRatings).filter((key) => !listed.has(key)).map(producerItem) },
    { title: 'Vini valutati', items: Object.keys(lists.tastedRatings).filter((key) => !lists.tasted.includes(key)).map(wineItem) },
  ].filter((group) => group.items.length > 0);
};
