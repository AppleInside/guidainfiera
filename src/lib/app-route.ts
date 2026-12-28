// Le schermate dell'app stanno nell'indirizzo, così il tasto Indietro le chiude una alla volta.
export type AppArea = 'search' | 'personal' | 'profile' | 'unknown';
export type AppScreen = 'home' | 'list' | 'map' | 'more' | 'stand' | 'personal' | 'profile' | 'unknown';
export type AppRoute = { area: AppArea; screen: AppScreen; standId: string | null };

export const homeUrl = '/';
export const listUrl = '/?vista=elenco';
export const mapUrl = '/?vista=regione';
export const moreUrl = '/?vista=altro';
export const personalUrl = '/la-mia-fiera';
export const standUrl = (area: AppArea, standId: string) =>
  `${area === 'personal' ? personalUrl : homeUrl}?banco=${encodeURIComponent(standId)}`;

export function parseRoute(pathname: string, search: string): AppRoute {
  const params = new URLSearchParams(search);
  const standId = params.get('banco');
  if (pathname === '/profilo') return { area: 'profile', screen: 'profile', standId: null };
  if (pathname === '/la-mia-fiera') {
    return { area: 'personal', screen: standId ? 'stand' : 'personal', standId };
  }
  if (pathname !== '/' && pathname !== '/registrazione-completata') {
    return { area: 'unknown', screen: 'unknown', standId: null };
  }
  if (standId) return { area: 'search', screen: 'stand', standId };
  const view = params.get('vista');
  const screen = view === 'elenco' ? 'list' : view === 'regione' ? 'map' : view === 'altro' ? 'more' : 'home';
  return { area: 'search', screen, standId: null };
}
