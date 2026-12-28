import type { PersonalGroup } from './personal-actions.ts';
import { emptyFilters, type StandFilters, type StandOrder } from './stand-list.ts';

// Lives as long as the app page: a visit to "La mia fiera" (or a stand) and back
// finds the same search, in the same position.
export type SearchState = { query: string; filters: StandFilters; limit: number };

export const emptySearch = { query: '', filters: emptyFilters };

export const searchSession: {
  state: SearchState;
  scroll: { list: number; personal: number };
  /** Open list in "La mia fiera". */
  personalList: PersonalGroup;
  /** The list was open the last time the search section was visited. */
  listOpen: boolean;
  focusInput: boolean;
} = {
  state: { ...emptySearch, limit: 40 },
  scroll: { list: 0, personal: 0 },
  personalList: 'favorites',
  listOpen: false,
  focusInput: false,
};

const orderKey = 'guidainfiera-ordine-v1';
export function loadStandOrder(): StandOrder {
  try { return window.localStorage.getItem(orderKey) === 'padiglione' ? 'padiglione' : 'az'; } catch { return 'az'; }
}
export function saveStandOrder(order: StandOrder) {
  try { window.localStorage.setItem(orderKey, order); } catch { /* The choice lasts until the page is closed. */ }
}
