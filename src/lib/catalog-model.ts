// Tipi e chiavi del catalogo. Le chiavi (producerKey, wineKey) sono salvate nelle liste
// degli utenti e gli identificativi nelle statistiche: non vanno cambiate.
export type Producer = {
  region: string;
  province: string;
  city: string;
  name: string;
  pavilion: string;
  aisle: string;
  stand: string;
  site: string;
  wineCount: string;
};

export type WineRecord = {
  region: string;
  province: string;
  city: string;
  producer: string;
  name: string;
  vintage: string;
  appellation: string;
  classification: string;
  type: string;
  grapes: string;
  pavilion: string;
  aisle: string;
  stand: string;
  url: string;
};

export const normalizeText = (value: string | undefined) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’‘`´]/g, "'")
    .toLocaleLowerCase('it-IT');

const alphabeticalSortValue = (value: string) => value.trim().replace(/^[^\p{L}\p{N}]+/u, '');
export const compareAlphabetically = (left: string, right: string) =>
  alphabeticalSortValue(left).localeCompare(alphabeticalSortValue(right), 'it-IT', { sensitivity: 'base' });

export const producerKey = (value: { name?: string; producer?: string }) =>
  normalizeText(value.producer ?? value.name);

export const wineKey = (wine: WineRecord) =>
  [
    producerKey(wine),
    normalizeText(wine.name),
    normalizeText(wine.vintage),
    normalizeText(`${wine.appellation}|${wine.type}`),
  ].join('|');

export const stableId = (value: string) =>
  normalizeText(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';

export const analyticsEntityId = (value: string) => {
  const normalized = normalizeText(value);
  let hash = 2166136261;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = Math.imul(hash ^ normalized.charCodeAt(index), 16777619);
  }
  const suffix = (hash >>> 0).toString(36);
  const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'entity';
  return `${slug.slice(0, 79 - suffix.length)}-${suffix}`;
};
