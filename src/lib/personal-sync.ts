import type { PersonalLists } from '@workspace/api-client-react';

export type PersonalChange = { group: keyof PersonalLists; key: string; value: number | boolean | null };
export const emptyLists = (): PersonalLists => ({
  visited: [], favorites: [], tasted: [], tastedRatings: {}, producerRatings: {},
});
const listGroups = ['visited', 'favorites', 'tasted'] as const;
const ratingGroups = ['tastedRatings', 'producerRatings'] as const;

// Record intentions, not an entire stale snapshot: replaying a deletion must not
// reintroduce it, and unrelated changes from a second device must survive.
export function diffLists(before: PersonalLists, after: PersonalLists): PersonalChange[] {
  const changes: PersonalChange[] = [];
  for (const group of listGroups) {
    const a = new Set(before[group]), b = new Set(after[group]);
    for (const key of a) if (!b.has(key)) changes.push({ group, key, value: false });
    for (const key of b) if (!a.has(key)) changes.push({ group, key, value: true });
  }
  for (const group of ratingGroups) {
    for (const key of new Set([...Object.keys(before[group]), ...Object.keys(after[group])])) {
      if (before[group][key] !== after[group][key]) changes.push({ group, key, value: after[group][key] ?? null });
    }
  }
  return changes;
}
export function applyChanges(base: PersonalLists, changes: PersonalChange[]): PersonalLists {
  const next = structuredClone(base);
  for (const { group, key, value } of changes) {
    if (group === 'visited' || group === 'favorites' || group === 'tasted') {
      const set = new Set(next[group]);
      if (value === true) set.add(key); else set.delete(key);
      next[group] = [...set];
    } else {
      if (typeof value === 'number') Object.defineProperty(next[group], key, { value, enumerable: true, configurable: true, writable: true });
      else delete next[group][key];
    }
  }
  return next;
}
export function importLists(account: PersonalLists, guest: PersonalLists): PersonalLists {
  return {
    visited: [...new Set([...account.visited, ...guest.visited])],
    favorites: [...new Set([...account.favorites, ...guest.favorites])],
    tasted: [...new Set([...account.tasted, ...guest.tasted])],
    tastedRatings: { ...guest.tastedRatings, ...account.tastedRatings },
    producerRatings: { ...guest.producerRatings, ...account.producerRatings },
  };
}
