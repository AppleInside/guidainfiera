type SearchableWine = {
  name: string;
  appellation: string;
  grapes: string;
  type: string;
  classification: string;
};

export const normalizeWineQuery = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/[’‘`´]/g, "'").toLocaleLowerCase('it-IT')
    .replace(/\s+/g, ' ').trim();

// Match the complete phrase within one wine field, never words spread across
// different wines or producer metadata.
export function wineMatchesQuery(wine: SearchableWine, query: string): boolean {
  const normalized = normalizeWineQuery(query);
  return normalized.length > 0
    && [wine.name, wine.appellation, wine.grapes, wine.type, wine.classification]
      .some((value) => normalizeWineQuery(value ?? '').includes(normalized));
}

// Stable partition: retain catalog order within both groups, without mutating
// the source used by personal lists and other searches.
export function matchingWinesFirst<T extends SearchableWine>(wines: readonly T[], query: string): T[] {
  const matching: T[] = [];
  const other: T[] = [];
  for (const wine of wines) {
    (wineMatchesQuery(wine, query) ? matching : other).push(wine);
  }
  return [...matching, ...other];
}
