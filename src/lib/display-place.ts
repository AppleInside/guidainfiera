import type { Producer } from './catalog-model.ts';

const smallWords = new Set(['di', 'del', 'dei', 'degli', 'della', 'delle', 'dello', 'dell', 'd', 'da', 'al', 'alla', 'all', 'allo', 'sul', 'sulla', 'in', 'nel', 'e', 'a']);
const graveVowels: Record<string, string> = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' };

/** City names as read on screen: "SANT’ANGELO ALL’ESCA" → "Sant’Angelo all’Esca". The catalog is untouched. */
export function displayCity(city: string) {
  const clean = city.replace(/\s*\([A-Z]{2}\)\s*$/, '').trim();
  let first = true;
  return clean.replace(/\p{L}+/gu, (word) => {
    const lower = word.toLocaleLowerCase('it-IT');
    const isFirst = first;
    first = false;
    if (word !== lower && word !== word.toLocaleUpperCase('it-IT')) return word;
    if (!isFirst && smallWords.has(lower)) return lower;
    return lower.charAt(0).toLocaleUpperCase('it-IT') + lower.slice(1);
  }).replace(/([aeiou])'(?=\s|$)/g, (_, vowel: string) => graveVowels[vowel]);
}

/** "Quattro Castella (RE)"; where the catalog repeats the province as city, only the province. */
export function displayTown({ city, province }: Pick<Producer, 'city' | 'province'>) {
  if (!city || city.trim() === province) return province;
  return province ? `${displayCity(city)} (${province})` : displayCity(city);
}
export const displayPlace = (producer: Pick<Producer, 'city' | 'province' | 'region'>) =>
  [displayTown(producer), producer.region].filter(Boolean).join(', ');
