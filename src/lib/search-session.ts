// Lives as long as the app page: a visit to "La mia fiera" (or a stand) and back
// finds the same search, in the same position.
export type SearchState = { query: string; limit: number };

export const emptySearch = { query: '' };

export const searchSession: {
  state: SearchState;
  scroll: { list: number; personal: number };
  focusInput: boolean;
} = {
  state: { query: '', limit: 40 },
  scroll: { list: 0, personal: 0 },
  focusInput: false,
};
