import { producerDirectory } from '@/lib/catalog';

export type PersonalState = {
  visited: string[];
  favorites: string[];
  tasted: string[];
  tastedRatings: Record<string, number>;
  producerRatings: Record<string, number>;
};

export type StorageStatus = 'ready' | 'unavailable' | 'invalid';
export type PersonalStore = { state: PersonalState; status: StorageStatus };

const personalStorageKey = 'fivi-personal-list-v1';

const emptyPersonalState = (): PersonalState => ({
  visited: [],
  favorites: [],
  tasted: [],
  tastedRatings: {},
  producerRatings: {},
});

export const loadPersonalStore = (): PersonalStore => {
  if (typeof window === 'undefined') return { state: emptyPersonalState(), status: 'unavailable' };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(personalStorageKey);
  } catch {
    return { state: emptyPersonalState(), status: 'unavailable' };
  }
  if (!raw) return { state: emptyPersonalState(), status: 'ready' };

  let parsed: Partial<PersonalState> | null;
  try {
    parsed = JSON.parse(raw) as Partial<PersonalState> | null;
  } catch {
    return { state: emptyPersonalState(), status: 'invalid' };
  }
  if (
    !parsed
    || !Array.isArray(parsed.visited)
    || !Array.isArray(parsed.favorites)
    || !Array.isArray(parsed.tasted)
  ) {
    return { state: emptyPersonalState(), status: 'invalid' };
  }
  const visited = parsed.visited.filter((value): value is string => typeof value === 'string');
  const favorites = parsed.favorites.filter((value): value is string => typeof value === 'string');
  const tasted = parsed.tasted.filter((value): value is string => typeof value === 'string');
  const parsedRatings = parsed.tastedRatings;
  const parsedProducerRatings = parsed.producerRatings;
  return {
    state: {
      visited,
      favorites,
      tasted,
      tastedRatings: parsedRatings
        && typeof parsedRatings === 'object'
        && !Array.isArray(parsedRatings)
        ? Object.fromEntries(
          Object.entries(parsedRatings).filter(([key, rating]) =>
            tasted.includes(key)
            && Number.isInteger(rating)
            && rating >= 1
            && rating <= 5,
          ),
        )
        : {},
      producerRatings: parsedProducerRatings
        && typeof parsedProducerRatings === 'object'
        && !Array.isArray(parsedProducerRatings)
        ? Object.fromEntries(
          Object.entries(parsedProducerRatings).filter(([key, rating]) =>
            producerDirectory.has(key)
            && Number.isInteger(rating)
            && rating >= 1
            && rating <= 5,
          ),
        )
        : {},
    },
    status: 'ready',
  };
};
