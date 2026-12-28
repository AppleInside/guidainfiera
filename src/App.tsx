'use client';

import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Ban, Check, Search, Star } from 'lucide-react';
import { AnalyticsConsentBanner } from '@/components/analytics-consent';
import { AppSkeleton } from '@/components/app-skeleton';
import { BottomNav, type NavSection } from '@/components/bottom-nav';
import { FairSurvey } from '@/components/fair-survey';
import { FeedbackSection } from '@/components/feedback-section';
import { IntroGuide } from '@/components/intro-guide';
import { MorePage } from '@/components/more-page';
import { PersonalAccountMenu } from '@/components/personal-account-menu';
import { PersonalList } from '@/components/personal-list';
import { ProducerCard } from '@/components/producer-card';
import { ProfileSyncPanel } from '@/components/profile-sync-panel';
import { PwaInstallPrompt } from '@/components/pwa-install-prompt';
import { SearchHeader } from '@/components/search-header';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAnalyticsConsent } from '@/hooks/use-analytics-consent';
import { useAppRoute } from '@/hooks/use-app-route';
import { useIsDesktop } from '@/hooks/use-is-desktop';
import { usePersonalSync } from '@/hooks/use-personal-sync';
import { useResultExposures } from '@/hooks/use-result-exposures';
import { useSearchQueryAnalytics } from '@/hooks/use-search-query-analytics';
import { useSearchViewport } from '@/hooks/use-search-viewport';
import { homeUrl, listUrl, moreUrl, personalUrl } from '@/lib/app-route';
import { useUser } from '@/lib/auth';
import { describePersonalLists, producerDirectory, producers, wines } from '@/lib/catalog';
import {
  analyticsEntityId, compareAlphabetically, producerKey, stableId, wineKey, type Producer, type WineRecord,
} from '@/lib/catalog-model';
import { hasSeenIntroGuide, markIntroGuideSeen } from '@/lib/intro-preference';
import { sendJourneyEvent, setJourneySearchContext } from '@/lib/journey-tracking';
import { loadPersonalStore } from '@/lib/personal-store';
import { useIsInstalled } from '@/lib/pwa-install';
import { Link, Redirect, useLocation } from '@/lib/router';
import { emptySearch, searchSession, type SearchState } from '@/lib/search-session';
import { normalizeWineQuery, wineMatchesQuery } from '@/lib/wine-search';
import NotFound from '@/views/not-found';
import '@/components/shell.css';

export { SignInPage, SignUpPage } from '@/components/auth-pages';

type ProducerResult = {
  producer: Producer;
  wines: WineRecord[];
  allWines: WineRecord[];
  totalWineCount: number;
};

type RatingAction = 'rating-1' | 'rating-2' | 'rating-3' | 'rating-4' | 'rating-5';
const ratingAction = (rating: number): RatingAction => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Rating must be from 1 to 5');
  return `rating-${rating}` as RatingAction;
};

const pageSize = 40;

function Home() {
  const { isSignedIn } = useUser();
  const [location, setLocation] = useLocation();
  const { area, screen, open, close } = useAppRoute();
  const desktop = useIsDesktop();
  const onSearchArea = area === 'search';
  const listScreen = onSearchArea && screen === 'list';
  const registrationComplete = location === '/registrazione-completata';
  const [search, setSearch] = useState<SearchState>(searchSession.state);
  const { query, limit } = search;
  const updateSearch = (patch: Partial<SearchState>) => {
    searchSession.state = { ...searchSession.state, limit: pageSize, ...patch };
    searchSession.scroll.list = 0;
    setSearch(searchSession.state);
  };
  const [expandedProducerKey, setExpandedProducerKey] = useState<string | null>(null);
  const personalSync = usePersonalSync(loadPersonalStore);
  const personalStore = personalSync.store;
  const personalStoreRef = personalSync.storeRef;
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !registrationComplete && !hasSeenIntroGuide());
  const [installOpen, setInstallOpen] = useState(false);
  const installed = useIsInstalled();
  const [wineRatingTarget, setWineRatingTarget] = useState<WineRecord | null>(null);
  // Stars picked in the "Quanto ti è piaciuto?" dialog: shown filling in sequence before saving.
  const [wineRatingPick, setWineRatingPick] = useState<number | null>(null);
  const wineRatingTimer = useRef<number | null>(null);
  const cancelWineRatingPick = () => {
    if (wineRatingTimer.current !== null) window.clearTimeout(wineRatingTimer.current);
    wineRatingTimer.current = null;
    setWineRatingPick(null);
  };
  const [surveyOpen, setSurveyOpen] = useState(false);
  const analytics = useAnalyticsConsent();
  // "Preferenze statistiche" shows the panel on any screen; otherwise it waits on the home.
  const [consentRequested, setConsentRequested] = useState(false);
  const reopenConsent = () => { analytics.reopen(); setConsentRequested(true); };
  const chooseConsent = (choice: 'accepted' | 'rejected') => { analytics.choose(choice); setConsentRequested(false); };
  const personal = personalStore.state;
  const toVisit = personal.favorites.filter((key) => producerDirectory.has(key) && !personal.visited.includes(key)).length;
  const snapshotFingerprint = useRef('');
  useEffect(() => {
    if (analytics.consent !== 'accepted') { snapshotFingerprint.current = ''; return; }
    const state = {
      favorites: personal.favorites.map(analyticsEntityId),
      visited: personal.visited.map(analyticsEntityId),
      tasted: personal.tasted.map(analyticsEntityId),
      producerRatings: Object.entries(personal.producerRatings).map(([key, rating]) => ({ entityId: analyticsEntityId(key), rating })),
      wineRatings: Object.entries(personal.tastedRatings).map(([key, rating]) => ({ entityId: analyticsEntityId(key), rating })),
    };
    const fingerprint = JSON.stringify(state);
    if (snapshotFingerprint.current === fingerprint) return;
    snapshotFingerprint.current = fingerprint;
    void sendJourneyEvent({ kind: 'state_snapshot', state });
  }, [personal, analytics.consent]);
  const contextQuery = onSearchArea ? query : '';
  useEffect(() => { setJourneySearchContext(contextQuery); }, [contextQuery, analytics.consent]);

  // The home always starts from an empty search.
  useLayoutEffect(() => {
    if (onSearchArea && screen === 'home') updateSearch(emptySearch);
  }, [onSearchArea, screen]);

  // Typing in the header of another page opens the results on a new page: put the cursor back.
  useEffect(() => {
    if (!searchSession.focusInput) return;
    searchSession.focusInput = false;
    const input = searchInputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);

  // Each screen starts from the top; the lists come back where they were left.
  const scrollKey = listScreen ? 'list' : area === 'personal' && screen === 'personal' ? 'personal' : `${area}:${screen}`;
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);
  useLayoutEffect(() => {
    if (scrollKey !== 'list' && scrollKey !== 'personal') { window.scrollTo(0, 0); return; }
    window.scrollTo(0, searchSession.scroll[scrollKey]);
    const remember = () => { searchSession.scroll[scrollKey] = window.scrollY; };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [scrollKey]);

  const updatePersonal = personalSync.update;

  const togglePersonalValue = (
    group: 'visited' | 'favorites' | 'tasted',
    value: string,
    metric: 'producer_visited' | 'producer_favorite' | 'wine_tasted',
    label: string,
    resultPosition?: number,
  ) => {
    if (onSearchArea) recordTextSearch('result_action');
    const currentValues = personalStoreRef.current.state[group];
    const action = currentValues.includes(value) ? 'removed' : 'added';
    updatePersonal((current) => {
      const values = current[group];
      if (group === 'tasted' && values.includes(value)) {
        const tastedRatings = { ...current.tastedRatings };
        delete tastedRatings[value];
        return {
          ...current,
          tasted: values.filter((item) => item !== value),
          tastedRatings,
        };
      }
      return {
        ...current,
        [group]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
      };
    });
    analytics.track({
      metric,
      dimensionKey: stableId(value),
      label: label.slice(0, 120),
      action,
      resultPosition,
    }, analyticsEntityId(value));
  };

  const handleToggleTasted = (wine: WineRecord) => {
    if (onSearchArea) recordTextSearch('result_action');
    const key = wineKey(wine);
    if (personalStoreRef.current.state.tasted.includes(key)) {
      togglePersonalValue('tasted', key, 'wine_tasted', wine.name);
      return;
    }
    setWineRatingTarget(wine);
  };

  const saveWineRating = (rating: number) => {
    const wine = wineRatingTarget;
    if (!wine) return;
    const key = wineKey(wine);
    const alreadyTasted = personalStoreRef.current.state.tasted.includes(key);
    // rating 0 = "nessuna stella": the wine is marked as tasted, without a rating.
    updatePersonal((current) => {
      const tastedRatings = { ...current.tastedRatings };
      if (rating > 0) tastedRatings[key] = rating;
      else delete tastedRatings[key];
      return {
        ...current,
        tasted: current.tasted.includes(key) ? current.tasted : [...current.tasted, key],
        tastedRatings,
      };
    });
    if (!alreadyTasted) {
      analytics.track({
        metric: 'wine_tasted',
        dimensionKey: stableId(key),
        label: wine.name.slice(0, 120),
        action: 'added',
      }, analyticsEntityId(key));
    }
    if (rating > 0) {
      analytics.track({
        metric: 'wine_rating',
        dimensionKey: analyticsEntityId(key),
        label: `${wine.name} — ${wine.producer}`.slice(0, 120),
        action: ratingAction(rating),
      });
    }
    setWineRatingTarget(null);
  };

  const saveProducerRating = (producer: Producer, rating: number) => {
    if (onSearchArea) recordTextSearch('result_action');
    const key = producerKey(producer);
    if (personalStoreRef.current.state.producerRatings[key] === rating) return;
    updatePersonal((current) => ({
      ...current,
      producerRatings: { ...current.producerRatings, [key]: rating },
    }));
    analytics.track({
      metric: 'producer_rating',
      dimensionKey: analyticsEntityId(key),
      label: producer.name.slice(0, 120),
      action: ratingAction(rating),
    });
  };

  const wineIndex = useMemo(() => {
    const index = new Map<string, WineRecord[]>();
    wines.forEach((wine) => {
      const key = producerKey(wine);
      const current = index.get(key) ?? [];
      current.push(wine);
      index.set(key, current);
    });
    return index;
  }, []);

  const searchResults = useMemo(() => {
    const normalized = normalizeWineQuery(query);
    const hasSearch = normalized.length > 0;
    const matchesWine = (wine: WineRecord) => wineMatchesQuery(wine, normalized);
    const matchesProducerOrLocation = (producer: Producer) =>
      [producer.name, producer.region, producer.province, producer.city]
        .map(normalizeWineQuery)
        .some((value) => value.includes(normalized));
    const matchingWines = hasSearch ? wines.filter(matchesWine) : [];
    const matchingWineProducerKeys = new Set(matchingWines.map(producerKey));
    // Without text ("Esplora gli espositori") every stand is listed.
    const matchedProducers = producers.filter((producer) =>
      matchesProducerOrLocation(producer) || matchingWineProducerKeys.has(producerKey(producer)));

    const resultGroups: ProducerResult[] = matchedProducers
      .sort((a, b) => compareAlphabetically(a.name, b.name))
      .map((producer) => {
        const producerWines = wineIndex.get(producerKey(producer)) ?? [];
        const relevantWines = matchesProducerOrLocation(producer)
          ? producerWines
          : producerWines.filter(matchesWine);
        return { producer, wines: relevantWines, allWines: producerWines, totalWineCount: producerWines.length };
      });

    return {
      groups: resultGroups,
      wineCount: resultGroups.reduce((sum, group) => sum + group.wines.length, 0),
      hasSearch,
    };
  }, [query, wineIndex]);

  const exposureRoot = useResultExposures(
    query, analytics.consent === 'accepted' && listScreen && searchResults.hasSearch,
    analytics.track,
  );

  const directlySearchedProducers = useMemo(() => {
    const normalized = normalizeWineQuery(query);
    if (normalized.length < 3) return [];
    // Only the producer name counts here, never its region, location or wines.
    return searchResults.groups
      .filter(({ producer }) => normalizeWineQuery(producer.name).includes(normalized))
      .map(({ producer }) => ({
        dimensionKey: analyticsEntityId(producerKey(producer)),
        label: producer.name.slice(0, 120),
      }));
  }, [query, searchResults.groups]);

  const recordTextSearch = useSearchQueryAnalytics(
    query, searchResults.groups.length,
    analytics.consent === 'accepted', analytics.track, directlySearchedProducers,
  );

  const handleQueryChange = (nextQuery: string) => {
    setExpandedProducerKey(null);
    updateSearch({ query: nextQuery });
    if (!nextQuery || listScreen) return;
    if (!onSearchArea) searchSession.focusInput = true;
    open(listUrl);
  };

  const goHome = () => close(homeUrl, { replace: false });
  const openSearch = () => {
    // From the results (or the home) "Cerca" starts over; from elsewhere it returns to them.
    if (listScreen || (onSearchArea && screen === 'home')) { goHome(); return; }
    open(query ? listUrl : homeUrl);
  };
  const selectSection = (section: NavSection) => {
    if (section === 'search') openSearch();
    else open(section === 'personal' ? personalUrl : moreUrl);
  };

  const searchViewportRef = useSearchViewport(listScreen, query);

  // While the keyboard is open, dragging the results closes it (as native search
  // does): Safari otherwise pans the page under the keyboard and the dock jumps.
  useEffect(() => {
    if (!searchFocused) return;
    let startY: number | null = null;
    const onStart = (event: TouchEvent) => {
      const inDock = (event.target as Element | null)?.closest?.('.hero');
      startY = inDock ? null : event.touches[0]?.clientY ?? null;
    };
    const onMove = (event: TouchEvent) => {
      if (startY === null) return;
      const y = event.touches[0]?.clientY ?? startY;
      if (Math.abs(y - startY) > 8) {
        startY = null;
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
    };
  }, [searchFocused]);

  if (registrationComplete && !isSignedIn) return <Redirect to="/" />;
  if (area === 'unknown') return <NotFound />;

  const currentSection: NavSection = area === 'personal' ? 'personal' : area === 'profile' || screen === 'more' ? 'more' : 'search';

  return (
    <div data-testid="home-shell" className={`app-shell screen-${screen} ${searchFocused ? 'search-focused' : ''}`}>
      <SearchHeader
        headerRef={searchViewportRef}
        inputRef={searchInputRef}
        screen={screen}
        desktop={desktop}
        query={query}
        placeholder="Vino, vignaiolo o regione"
        toVisit={toVisit}
        isSignedIn={isSignedIn}
        onQueryChange={handleQueryChange}
        onSubmit={() => {
          recordTextSearch();
          searchInputRef.current?.blur();
        }}
        onFocusChange={setSearchFocused}
        onHome={goHome}
        onOpenPersonal={() => open(personalUrl)}
        onOpenMore={() => open(moreUrl)}
        onExplore={() => open(listUrl)}
      />

      {listScreen && (
        <main className="page results-area" aria-live="polite">
          <h1 className="sr-only">{searchResults.hasSearch ? 'Risultati della ricerca' : 'Tutti gli espositori'}</h1>
          {searchResults.groups.length > 0 && (
            <p className="results-summary">
              <strong><span data-testid="text-matching-producers">{searchResults.groups.length.toLocaleString('it-IT')}</span> {searchResults.groups.length === 1 ? 'banco' : 'banchi'}</strong>
              {' '}con <span data-testid="text-matching-wines">{searchResults.wineCount.toLocaleString('it-IT')}</span> {searchResults.wineCount === 1 ? 'vino' : 'vini'}
            </p>
          )}
          <div ref={exposureRoot} className={`result-grid ${expandedProducerKey ? 'has-expanded-card' : ''}`} data-testid="results-grid">
            {searchResults.groups.slice(0, limit).map((result, resultIndex) => {
              const key = producerKey(result.producer);
              return (
                    <ProducerCard
                      key={key}
                      resultPosition={resultIndex + 1}
                      producer={result.producer}
                      allWines={result.allWines}
                      searchQuery={query}
                      totalWineCount={result.totalWineCount}
                      isExpanded={expandedProducerKey === key}
                      onToggleExpanded={() => {
                        if (expandedProducerKey !== key) {
                          recordTextSearch('result_action');
                          analytics.track({
                            metric: 'producer_open', dimensionKey: analyticsEntityId(key),
                            label: result.producer.name.slice(0, 120),
                            resultPosition: resultIndex + 1,
                          });
                        }
                        setExpandedProducerKey((current) => current === key ? null : key);
                      }}
                      onWebsiteClick={() => { recordTextSearch('result_action'); void sendJourneyEvent({ kind: 'website_click', entityId: analyticsEntityId(key) }); }}
                      isVisited={personal.visited.includes(key)}
                      isFavorite={personal.favorites.includes(key)}
                      rating={personal.producerRatings[key] ?? 0}
                      tastedWines={personal.tasted}
                      onToggleVisited={() => togglePersonalValue('visited', key, 'producer_visited', result.producer.name, resultIndex + 1)}
                      onToggleFavorite={() => togglePersonalValue('favorites', key, 'producer_favorite', result.producer.name, resultIndex + 1)}
                      onRate={(rating) => saveProducerRating(result.producer, rating)}
                      onToggleTasted={handleToggleTasted}
                    />
              );
            })}
          </div>
          {searchResults.groups.length > limit && (
            <button className="wide-button" type="button" data-testid="button-more-results"
              onClick={() => { searchSession.state = { ...searchSession.state, limit: limit + pageSize }; setSearch(searchSession.state); }}>
              Mostra altri banchi
            </button>
          )}
          {searchResults.hasSearch && searchResults.groups.length === 0 && (
            <div className="empty-state" data-testid="empty-search-state">
              <div className="empty-symbol"><Search size={20} aria-hidden="true" /></div>
              <h3>Nessun banco trovato</h3>
              <p>Prova un termine più breve o un’altra regione.</p>
            </div>
          )}
        </main>
      )}

      {area === 'personal' && (
        <main className="page personal-page" data-testid="page-personal-list">
          {!isSignedIn
            ? <Link className="personal-login-button" href="/sign-in?return=la-mia-fiera" data-testid="link-personal-sign-in">Accedi</Link>
            : !desktop && <PersonalAccountMenu />}
          <PersonalList
            personal={personal}
            storageStatus={personalStore.status}
            onRemoveVisited={(key) => togglePersonalValue('visited', key, 'producer_visited', producerDirectory.get(key)?.name ?? key)}
            onRemoveFavorite={(key) => togglePersonalValue('favorites', key, 'producer_favorite', producerDirectory.get(key)?.name ?? key)}
            onSearchProducer={(producerName) => {
              sendJourneyEvent({ kind: 'favorite_reopen', entityId: analyticsEntityId(producerKey({ name: producerName })) });
              updateSearch({ query: producerName });
              open(listUrl);
            }}
            onRemoveTasted={(key) => togglePersonalValue('tasted', key, 'wine_tasted', wines.find((wine) => wineKey(wine) === key)?.name ?? key)}
            pageTitle
          />
        </main>
      )}

      {screen === 'more' && (
        <MorePage
          feedback={<FeedbackSection consented={analytics.consent === 'accepted'} track={analytics.track} />}
          canInstall={!installed}
          onInstall={() => setInstallOpen(true)}
          onOpenIntro={() => setIntroOpen(true)}
          onOpenSurvey={() => setSurveyOpen(true)}
          onOpenAnalyticsPreferences={reopenConsent}
        />
      )}

      {screen === 'profile' && (
        <main className="page">
          <ProfileSyncPanel status={personalSync.status} error={personalSync.error}
            guestPreview={personalSync.guestLists ? describePersonalLists(personalSync.guestLists) : null}
            onImportGuest={personalSync.importGuest} onDiscardGuest={personalSync.discardGuest}
            onRetry={personalSync.retry} onDelete={personalSync.clear} />
        </main>
      )}

      {!desktop && <BottomNav current={currentSection} toVisit={toVisit} onSelect={selectSection} />}

        <Dialog
          open={wineRatingTarget !== null}
          onOpenChange={(open) => {
            if (!open) { cancelWineRatingPick(); setWineRatingTarget(null); }
          }}
        >
          <DialogContent className="feedback-dialog-content" data-testid="dialog-wine-rating">
            <DialogHeader className="feedback-dialog-header">
              <DialogTitle className="feedback-dialog-title">Quanto ti è piaciuto?</DialogTitle>
              <DialogDescription className="feedback-dialog-description">
                {wineRatingTarget
                  ? `Valuta “${wineRatingTarget.name}” da 1 a 5 stelle, oppure senza stelle.`
                  : 'Scegli una valutazione da 1 a 5 stelle, oppure senza stelle.'}
              </DialogDescription>
            </DialogHeader>
            <div className={`feedback-star-picker ${wineRatingPick ? 'rated-a' : ''}`} role="group" aria-label="Valuta questo vino da 1 a 5 stelle">
              <button
                className="feedback-star-button feedback-star-none"
                type="button"
                aria-label="Nessuna stella"
                title="Nessuna stella"
                data-testid="button-wine-rating-0"
                onClick={() => saveWineRating(0)}
              >
                <Ban size={26} strokeWidth={1.8} aria-hidden="true" />
              </button>
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  className={`feedback-star-button ${wineRatingPick && rating <= wineRatingPick ? 'active' : ''} ${rating === wineRatingPick ? 'is-last' : ''}`}
                  style={{ '--i': rating - 1 } as CSSProperties}
                  type="button"
                  aria-label={`${rating} ${rating === 1 ? 'stella' : 'stelle'}`}
                  aria-pressed={wineRatingPick === rating}
                  data-testid={`button-wine-rating-${rating}`}
                  onClick={() => {
                    if (wineRatingPick !== null) return;
                    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { saveWineRating(rating); return; }
                    setWineRatingPick(rating);
                    // Let the stars fill and the last one shine, then save and close.
                    wineRatingTimer.current = window.setTimeout(() => {
                      wineRatingTimer.current = null;
                      saveWineRating(rating);
                      setWineRatingPick(null);
                    }, (rating - 1) * 50 + 520);
                  }}
                >
                  <Star size={30} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      <Dialog open={registrationComplete} onOpenChange={(open) => { if (!open) setLocation('/'); }}>
        <DialogContent className="registration-success-dialog" data-testid="dialog-registration-success">
          <span className="registration-success-icon" aria-hidden="true"><Check size={27} strokeWidth={2.5} /></span>
          <DialogHeader>
            <DialogTitle>Registrazione completata</DialogTitle>
            <DialogDescription>
              Il tuo profilo è pronto. Puoi usare la guida e ritrovare i tuoi dati quando accedi da un altro dispositivo.
              Se hai già salvato vini su questo browser, potrai unirli al profilo dalla sezione Profilo e sincronizzazione.
            </DialogDescription>
          </DialogHeader>
          <button className="registration-success-button" type="button" data-testid="button-registration-continue"
            onClick={() => setLocation('/')}>Vai alla guida</button>
        </DialogContent>
      </Dialog>
      <AnalyticsConsentBanner
        visible={analytics.consent === null && !introOpen && !registrationComplete && (screen === 'home' || consentRequested)}
        onAccept={() => chooseConsent('accepted')}
        onReject={() => chooseConsent('rejected')}
      />
      <FairSurvey open={surveyOpen} onOpenChange={setSurveyOpen}
        consented={analytics.consent === 'accepted'}
        onOpenConsent={() => { setSurveyOpen(false); reopenConsent(); }} />
      <IntroGuide
        open={introOpen}
        onFinish={() => {
          markIntroGuideSeen();
          setIntroOpen(false);
        }}
      />
      <PwaInstallPrompt open={installOpen} onOpenChange={setInstallOpen} />
    </div>
  );
}

export function HomeForIdentity() {
  const { isLoaded, user } = useUser();
  if (!isLoaded) return <AppSkeleton />;
  return <Home key={user?.id ?? 'guest'} />;
}
