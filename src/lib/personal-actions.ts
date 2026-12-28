import type { PersonalState } from './personal-store.ts';

// Changes to the saved lists. The shape of PersonalState is shared with the profile sync: never change it here.
export type PersonalGroup = 'visited' | 'favorites' | 'tasted';
/** What is needed to put one removed item back, without touching later changes. */
export type Removal = { group: PersonalGroup; key: string; position: number; rating?: number };

const without = (ratings: Record<string, number>, key: string) =>
  Object.fromEntries(Object.entries(ratings).filter(([item]) => item !== key));

/** Adds or removes. A wine is tasted without a rating; removing it also removes its rating. */
export function toggleItem(state: PersonalState, group: PersonalGroup, key: string): PersonalState {
  if (!state[group].includes(key)) return { ...state, [group]: [...state[group], key] };
  const next = { ...state, [group]: state[group].filter((item) => item !== key) };
  return group === 'tasted' ? { ...next, tastedRatings: without(state.tastedRatings, key) } : next;
}

/** Rating from 1 to 5; 0 takes the rating away and leaves the wine among the tasted ones. */
export function rateWine(state: PersonalState, key: string, rating: number): PersonalState {
  return {
    ...state,
    tasted: state.tasted.includes(key) ? state.tasted : [...state.tasted, key],
    tastedRatings: rating > 0 ? { ...state.tastedRatings, [key]: rating } : without(state.tastedRatings, key),
  };
}

export function rateProducer(state: PersonalState, key: string, rating: number): PersonalState {
  return {
    ...state,
    producerRatings: rating > 0 ? { ...state.producerRatings, [key]: rating } : without(state.producerRatings, key),
  };
}

export function describeRemoval(state: PersonalState, group: PersonalGroup, key: string): Removal {
  return { group, key, position: state[group].indexOf(key), ...(group === 'tasted' && state.tastedRatings[key] ? { rating: state.tastedRatings[key] } : {}) };
}

/** "Annulla": same place in the list, same rating. */
export function restoreItem(state: PersonalState, { group, key, position, rating }: Removal): PersonalState {
  if (state[group].includes(key)) return state;
  const items = [...state[group]];
  items.splice(position < 0 ? items.length : position, 0, key);
  return { ...state, [group]: items, ...(rating ? { tastedRatings: { ...state.tastedRatings, [key]: rating } } : {}) };
}
