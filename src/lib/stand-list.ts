import { compareAlphabetically, producerKey, type Producer, type WineRecord } from './catalog-model.ts';
import { normalizeWineQuery } from './wine-search.ts';

export type StandOrder = 'az' | 'padiglione';
export type StandFilters = { region: string; pavilion: string; type: string };

export const emptyFilters: StandFilters = { region: '', pavilion: '', type: '' };
export const hasFilters = (filters: StandFilters) => Boolean(filters.region || filters.pavilion || filters.type);
export const wineTypes = ['Rosso', 'Bianco', 'Rosato', 'Spumante', 'Metodo Classico', 'Passito', 'Orange'] as const;
export const pavilions = ['29', '30', 'MALL'] as const;
export const pavilionName = (pavilion: string) => (pavilion === 'MALL' ? 'Mall' : `Padiglione ${pavilion}`);
export const pavilionShortName = (pavilion: string) => (pavilion === 'MALL' ? 'Mall' : `Pad. ${pavilion}`);

export const countLabel = (count: number, one: string, many: string) =>
  `${count.toLocaleString('it-IT')} ${count === 1 ? one : many}`;

type IndexedWine = { wine: WineRecord; texts: string[] };
export type IndexedStand = { key: string; producer: Producer; wines: WineRecord[]; texts: string[]; indexedWines: IndexedWine[] };

export type StandResult = {
  key: string;
  producer: Producer;
  /** Wines relevant to the text and to the wine type. */
  wines: WineRecord[];
  allWines: WineRecord[];
  /** The relevant wines are worth naming: they were selected one by one, not with the whole stand. */
  namesWines: boolean;
};

/** Normalizes the catalog once, alphabetically, so that typing only compares strings. */
export function indexStands(producers: readonly Producer[], wines: readonly WineRecord[]): IndexedStand[] {
  const winesByProducer = new Map<string, WineRecord[]>();
  for (const wine of wines) {
    const key = producerKey(wine);
    const current = winesByProducer.get(key);
    if (current) current.push(wine); else winesByProducer.set(key, [wine]);
  }
  return [...producers].sort((a, b) => compareAlphabetically(a.name, b.name)).map((producer) => {
    const key = producerKey(producer);
    const own = winesByProducer.get(key) ?? [];
    return {
      key, producer, wines: own,
      texts: [producer.name, producer.region, producer.province, producer.city].map(normalizeWineQuery),
      // Same fields as wineMatchesQuery.
      indexedWines: own.map((wine) => ({
        wine,
        texts: [wine.name, wine.appellation, wine.grapes, wine.type, wine.classification].map((value) => normalizeWineQuery(value ?? '')),
      })),
    };
  });
}

/** Text search: a stand matches as a whole (name or place) or through its wines. No text = every stand. */
export function searchStands(index: readonly IndexedStand[], query: string): StandResult[] {
  const text = normalizeWineQuery(query);
  const results: StandResult[] = [];
  for (const { key, producer, wines, texts, indexedWines } of index) {
    const whole = !text || texts.some((value) => value.includes(text));
    const relevant = whole
      ? wines
      : indexedWines.filter((item) => item.texts.some((value) => value.includes(text))).map((item) => item.wine);
    if (whole || relevant.length > 0) results.push({ key, producer, wines: relevant, allWines: wines, namesWines: !whole });
  }
  return results;
}

/** Filters combine with each other and with the text. Pavilion counts ignore the chosen pavilion. */
export function filterStands(results: readonly StandResult[], filters: StandFilters) {
  const matching: StandResult[] = [];
  for (const result of results) {
    if (filters.region && result.producer.region !== filters.region) continue;
    if (!filters.type) { matching.push(result); continue; }
    const wines = result.wines.filter((wine) => wine.type === filters.type);
    if (wines.length > 0) matching.push({ ...result, wines, namesWines: true });
  }
  const pavilionCounts = Object.fromEntries(pavilions.map((pavilion) =>
    [pavilion, matching.filter(({ producer }) => producer.pavilion === pavilion).length]));
  return {
    pavilionCounts,
    total: matching.length,
    stands: filters.pavilion ? matching.filter(({ producer }) => producer.pavilion === filters.pavilion) : matching,
  };
}

type Place = Pick<Producer, 'pavilion' | 'aisle' | 'stand'>;
const pavilionRank = (pavilion: string) => {
  const rank = (pavilions as readonly string[]).indexOf(pavilion);
  return rank < 0 ? pavilions.length : rank;
};
/** The order in which the stands are met walking: pavilion, aisle, stand number. */
export const compareStandPlaces = (a: Place, b: Place) =>
  pavilionRank(a.pavilion) - pavilionRank(b.pavilion)
  || a.aisle.localeCompare(b.aisle, 'it-IT')
  || a.stand.localeCompare(b.stand, 'it-IT', { numeric: true });

export const orderStands = (results: readonly StandResult[], order: StandOrder) =>
  order === 'az' ? results : [...results].sort((a, b) => compareStandPlaces(a.producer, b.producer));

export function groupByPavilion<T>(items: readonly T[], pavilionOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const pavilion = pavilionOf(item);
    const current = groups.get(pavilion);
    if (current) current.push(item); else groups.set(pavilion, [item]);
  }
  return [...groups].sort(([a], [b]) => pavilionRank(a) - pavilionRank(b))
    .map(([pavilion, grouped]) => ({ pavilion, title: pavilionName(pavilion), items: grouped }));
}

export function levenshtein(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

const vocabularies = new WeakMap<readonly IndexedStand[], Map<string, { label: string; count: number }>>();
/** Catalog words of at least 4 letters, with the number of stands using them. Built on first need. */
function vocabularyOf(index: readonly IndexedStand[]) {
  const known = vocabularies.get(index);
  if (known) return known;
  const vocabulary = new Map<string, { label: string; count: number }>();
  for (const { producer, wines } of index) {
    const own = new Set<string>();
    const texts = [producer.name, producer.region, producer.city, ...wines.flatMap((wine) => [wine.name, wine.appellation, wine.grapes])];
    for (const label of texts.join(' ').split(/[^\p{L}\p{N}]+/u)) {
      const word = normalizeWineQuery(label);
      if (word.length < 4 || own.has(word)) continue;
      own.add(word);
      const entry = vocabulary.get(word);
      if (entry) entry.count += 1; else vocabulary.set(word, { label, count: 1 });
    }
  }
  vocabularies.set(index, vocabulary);
  return vocabulary;
}

/** "Forse cercavi": at most 3 catalog words close to a search that found nothing. */
export function suggestSearches(index: readonly IndexedStand[], query: string): string[] {
  const text = normalizeWineQuery(query);
  if (text.length < 4) return [];
  const close: { label: string; count: number; distance: number }[] = [];
  for (const [word, { label, count }] of vocabularyOf(index)) {
    if (Math.abs(word.length - text.length) > 2) continue;
    const distance = levenshtein(text, word);
    if (distance <= 2) close.push({ label, count, distance });
  }
  return close.sort((a, b) => a.distance - b.distance || b.count - a.count).slice(0, 3)
    .map(({ label }) => label.charAt(0).toLocaleUpperCase('it-IT') + label.slice(1).toLocaleLowerCase('it-IT'));
}
