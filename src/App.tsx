'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { AnalyticsConsentBanner } from '@/components/analytics-consent';
import { AppSkeleton } from '@/components/app-skeleton';
import { BottomNav, type NavSection } from '@/components/bottom-nav';
import { FairSurvey } from '@/components/fair-survey';
import { FeedbackSection } from '@/components/feedback-section';
import { IntroGuide } from '@/components/intro-guide';
import { MorePage } from '@/components/more-page';
import { PersonalAccountMenu } from '@/components/personal-account-menu';
import { PersonalList } from '@/components/personal-list';
import { ProfileSyncPanel } from '@/components/profile-sync-panel';
import { PwaInstallPrompt } from '@/components/pwa-install-prompt';
import { RegionPage } from '@/components/region-page';
import { SearchHeader } from '@/components/search-header';
import { DesktopFilters, OrderSwitch, PhoneFilters } from '@/components/stand-filters';
import { StandDetail } from '@/components/stand-detail';
import { NoResults, StandResults } from '@/components/stand-results';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TopStrip } from '@/components/top-strip';
import { UndoToast } from '@/components/undo-toast';
import { useAnalyticsConsent } from '@/hooks/use-analytics-consent';
import { useAppRoute } from '@/hooks/use-app-route';
import { useIsDesktop } from '@/hooks/use-is-desktop';
import { usePersonalSync } from '@/hooks/use-personal-sync';
import { useResultExposures } from '@/hooks/use-result-exposures';
import { useSearchQueryAnalytics } from '@/hooks/use-search-query-analytics';
import { useSearchViewport } from '@/hooks/use-search-viewport';
import { homeUrl, listUrl, mapUrl, moreUrl, personalUrl, standUrl } from '@/lib/app-route';
import { useUser } from '@/lib/auth';
import { describePersonalLists, findStand, findWine, producerDirectory, standIndex } from '@/lib/catalog';
import {
  analyticsEntityId, producerKey, stableId, wineKey, type Producer, type WineRecord,
} from '@/lib/catalog-model';
import { sendJourneyEvent, setJourneySearchContext } from '@/lib/journey-tracking';
import { describeRemoval, rateProducer, rateWine, restoreItem, toggleItem, type PersonalGroup, type Removal } from '@/lib/personal-actions';
import { loadPersonalStore } from '@/lib/personal-store';
import { useIsInstalled } from '@/lib/pwa-install';
import { Redirect, useLocation } from '@/lib/router';
import { emptySearch, loadStandOrder, saveStandOrder, searchSession, type SearchState } from '@/lib/search-session';
import {
  countLabel, emptyFilters, filterStands, hasFilters, orderStands, searchStands,
  type StandFilters, type StandOrder, type StandResult,
} from '@/lib/stand-list';
import { normalizeWineQuery } from '@/lib/wine-search';
import NotFound from '@/views/not-found';
import '@/components/shell.css';
import '@/components/stand.css';

export { SignInPage, SignUpPage } from '@/components/auth-pages';

type RatingAction = 'rating-1' | 'rating-2' | 'rating-3' | 'rating-4' | 'rating-5';
const ratingAction = (rating: number): RatingAction => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Rating must be from 1 to 5');
  return `rating-${rating}` as RatingAction;
};

const pageSize = 40;

type PersonalMetric = 'producer_visited' | 'producer_favorite' | 'wine_tasted';
type RemovalNotice = { id: number; text: string; removal: Removal; metric: PersonalMetric; label: string };
const removedFrom: Record<PersonalGroup, string> = {
  favorites: 'tolto dai preferiti', visited: 'tolto dai visitati', tasted: 'tolto dagli assaggiati',
};

function Home() {
  const { isSignedIn } = useUser();
  const [location, setLocation] = useLocation();
  const { area, screen, standId, open, close } = useAppRoute();
  const desktop = useIsDesktop();
  const onSearchArea = area === 'search';
  const standScreen = screen === 'stand' && standId !== null;
  const selectedStand = standScreen ? findStand(standId) : undefined;
  // On desktop the list stays next to the open stand, and the map is already among the filters.
  const listScreen = onSearchArea && (screen === 'list' || (desktop && (screen === 'map' || screen === 'stand')));
  const personalListVisible = area === 'personal' && (screen === 'personal' || desktop);
  const registrationComplete = location === '/registrazione-completata';
  const [search, setSearch] = useState<SearchState>(searchSession.state);
  const { query, filters, limit } = search;
  const updateSearch = (patch: Partial<SearchState>) => {
    searchSession.state = { ...searchSession.state, limit: pageSize, ...patch };
    searchSession.scroll.list = 0;
    setSearch(searchSession.state);
  };
  const updateFilters = (patch: Partial<StandFilters>) => updateSearch({ filters: { ...filters, ...patch } });
  const [order, setOrder] = useState<StandOrder>(loadStandOrder);
  const changeOrder = (next: StandOrder) => { saveStandOrder(next); setOrder(next); updateSearch({}); };
  const personalSync = usePersonalSync(loadPersonalStore);
  const personalStore = personalSync.store;
  const personalStoreRef = personalSync.storeRef;
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const installed = useIsInstalled();
  const analytics = useAnalyticsConsent();
  // "Preferenze statistiche" shows the panel on any screen; otherwise it waits on the home.
  const [consentRequested, setConsentRequested] = useState(false);
  const reopenConsent = () => { analytics.reopen(); setConsentRequested(true); };
  // First visit: this is the only thing that appears by itself, and never over something else.
  const consentVisible = analytics.consent === null && (screen === 'home' || consentRequested)
    && !registrationComplete && !introOpen && !installOpen && !surveyOpen;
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
    if (!onSearchArea) return;
    if (screen === 'home') { updateSearch(emptySearch); searchSession.listOpen = false; }
    else if (screen !== 'more') searchSession.listOpen = true;
  }, [onSearchArea, screen]);
  // Unknown stand in the address: show the list it should belong to.
  useEffect(() => {
    if (standScreen && !selectedStand) open(onSearchArea ? listUrl : personalUrl, { replace: true });
  }, [standScreen, selectedStand, onSearchArea, open]);

  // Typing in the header of another page opens the results on a new page: put the cursor back.
  useEffect(() => {
    if (!searchSession.focusInput) return;
    searchSession.focusInput = false;
    const input = searchInputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);

  // Each screen starts from the top; the lists come back where they were left.
  const scrollKey = listScreen ? 'list' : personalListVisible ? 'personal' : `${area}:${screen}:${standId ?? ''}`;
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

  const [removalNotice, setRemovalNotice] = useState<RemovalNotice | null>(null);
  const togglePersonalValue = (
    group: PersonalGroup,
    value: string,
    metric: PersonalMetric,
    label: string,
    resultPosition?: number,
  ) => {
    if (onSearchArea) recordTextSearch('result_action');
    const saved = personalStoreRef.current.state;
    const action = saved[group].includes(value) ? 'removed' : 'added';
    setRemovalNotice((current) => action === 'added' ? null : {
      id: (current?.id ?? 0) + 1, text: `${label} ${removedFrom[group]}`, removal: describeRemoval(saved, group, value), metric, label,
    });
    updatePersonal((current) => toggleItem(current, group, value));
    analytics.track({
      metric,
      dimensionKey: stableId(value),
      label: label.slice(0, 120),
      action,
      resultPosition,
    }, analyticsEntityId(value));
  };

  const undoRemoval = () => {
    if (!removalNotice) return;
    const { removal, metric, label } = removalNotice;
    setRemovalNotice(null);
    updatePersonal((current) => restoreItem(current, removal));
    // The item is back in the list; its rating had already been counted.
    analytics.track({
      metric, dimensionKey: stableId(removal.key), label: label.slice(0, 120), action: 'added',
    }, analyticsEntityId(removal.key));
  };

  const saveWineRating = (wine: WineRecord, rating: number) => {
    if (onSearchArea) recordTextSearch('result_action');
    const key = wineKey(wine);
    updatePersonal((current) => rateWine(current, key, rating));
    if (rating > 0) {
      analytics.track({
        metric: 'wine_rating',
        dimensionKey: analyticsEntityId(key),
        label: `${wine.name} — ${wine.producer}`.slice(0, 120),
        action: ratingAction(rating),
      });
    }
  };

  const saveProducerRating = (producer: Producer, rating: number) => {
    if (onSearchArea) recordTextSearch('result_action');
    const key = producerKey(producer);
    updatePersonal((current) => rateProducer(current, key, rating));
    if (rating > 0) {
      analytics.track({
        metric: 'producer_rating',
        dimensionKey: analyticsEntityId(key),
        label: producer.name.slice(0, 120),
        action: ratingAction(rating),
      });
    }
  };

  // The text alone decides what counts as a search result; filters and order only arrange it.
  const hasText = normalizeWineQuery(query).length > 0;
  const textResults = useMemo(() => searchStands(standIndex(), query), [query]);
  const { stands: filteredResults, pavilionCounts, total: filteredTotal } = useMemo(
    () => filterStands(textResults, filters), [textResults, filters]);
  const results = useMemo(() => orderStands(filteredResults, order), [filteredResults, order]);

  const exposureRoot = useResultExposures(
    query, analytics.consent === 'accepted' && (listScreen || (onSearchArea && standScreen)) && hasText,
    analytics.track,
  );

  const directlySearchedProducers = useMemo(() => {
    const normalized = normalizeWineQuery(query);
    if (normalized.length < 3) return [];
    // Only the producer name counts here, never its region, location or wines.
    return textResults
      .filter(({ producer }) => normalizeWineQuery(producer.name).includes(normalized))
      .map(({ producer }) => ({
        dimensionKey: analyticsEntityId(producerKey(producer)),
        label: producer.name.slice(0, 120),
      }));
  }, [query, textResults]);

  const recordTextSearch = useSearchQueryAnalytics(
    query, textResults.length,
    analytics.consent === 'accepted', analytics.track, directlySearchedProducers,
  );

  const handleQueryChange = (nextQuery: string) => {
    updateSearch({ query: nextQuery });
    if (!nextQuery || listScreen) return;
    if (!onSearchArea) searchSession.focusInput = true;
    open(listUrl);
  };

  const goHome = () => close(homeUrl, { replace: false });
  const openSearch = () => {
    // From the results (or the home) "Cerca" starts over; from elsewhere it returns to them.
    if (onSearchArea && (screen === 'list' || screen === 'home')) { goHome(); return; }
    if (onSearchArea && screen !== 'more') close(listUrl);
    else open(searchSession.listOpen ? listUrl : homeUrl);
  };
  const exploreAll = () => { updateSearch(emptySearch); open(listUrl); };
  const openStand = ({ key, producer }: StandResult, position: number) => {
    recordTextSearch('result_action');
    if (selectedStand?.key === key) return;
    analytics.track({
      metric: 'producer_open', dimensionKey: analyticsEntityId(key),
      label: producer.name.slice(0, 120), resultPosition: position,
    });
    // On desktop the open stand is replaced, so Back always returns to the list.
    open(standUrl('search', analyticsEntityId(key)), { replace: standScreen });
  };
  // Back from the stand on a phone: the focus returns to its row, the scroll is already in place.
  const lastStandKey = useRef<string | null>(null);
  useEffect(() => {
    if (selectedStand) { lastStandKey.current = selectedStand.key; return; }
    if (!lastStandKey.current || document.activeElement !== document.body) return;
    document.querySelector<HTMLElement>(`[data-stand-key="${CSS.escape(lastStandKey.current)}"]`)?.focus({ preventScroll: true });
    lastStandKey.current = null;
  }, [selectedStand]);
  const renderStand = () => {
    if (!selectedStand) return null;
    const { key, producer } = selectedStand;
    const position = onSearchArea ? results.findIndex((result) => result.key === key) + 1 || undefined : undefined;
    return (
      <StandDetail
        key={key}
        stand={selectedStand}
        query={onSearchArea ? query : ''}
        personal={personal}
        back={desktop ? undefined : onSearchArea
          ? { label: 'Risultati', onClick: () => close(listUrl) }
          : { label: 'La mia fiera', onClick: () => close(personalUrl) }}
        onToggleVisited={() => togglePersonalValue('visited', key, 'producer_visited', producer.name, position)}
        onToggleFavorite={() => togglePersonalValue('favorites', key, 'producer_favorite', producer.name, position)}
        onRate={(rating) => saveProducerRating(producer, rating)}
        onToggleTasted={(wine) => togglePersonalValue('tasted', wineKey(wine), 'wine_tasted', wine.name)}
        onRateWine={saveWineRating}
        onWebsiteClick={() => {
          if (onSearchArea) recordTextSearch('result_action');
          void sendJourneyEvent({ kind: 'website_click', entityId: analyticsEntityId(key) });
        }}
      />
    );
  };
  const regionConfirmLabel = (region: string) => {
    if (hasText || filters.pavilion || filters.type) return 'Vedi i banchi';
    return `Vedi ${countLabel(filterStands(textResults, { ...emptyFilters, region }).total, 'banco', 'banchi')}`;
  };
  const selectSection = (section: NavSection) => {
    if (section === 'search') openSearch();
    else open(section === 'personal' ? personalUrl : moreUrl);
  };

  const searchViewportRef = useSearchViewport(listScreen, JSON.stringify([query, filters, order]));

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
    <div data-testid="home-shell" className={`app-shell screen-${listScreen ? 'list' : screen} ${searchFocused ? 'search-focused' : ''} ${consentVisible ? 'has-consent' : ''}`}>
      {!listScreen && screen !== 'home' && <TopStrip />}
      <SearchHeader
        headerRef={searchViewportRef}
        inputRef={searchInputRef}
        screen={personalListVisible ? 'personal' : screen}
        desktop={desktop}
        query={query}
        placeholder={filters.region ? `Cerca in ${filters.region}` : 'Cerca per vino, vignaiolo o regione'}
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
      >
        {listScreen && !desktop && (results.length > 0 || hasFilters(filters)) && (
          <PhoneFilters filters={filters} pavilionCounts={pavilionCounts} total={filteredTotal} onChange={updateFilters}
            order={order} onOrder={changeOrder} onOpenMap={() => open(mapUrl)} />
        )}
      </SearchHeader>

      {screen === 'map' && !desktop && (
        <RegionPage region={filters.region} confirmLabel={regionConfirmLabel} onBack={() => close(listUrl)}
          onConfirm={(region) => { updateFilters({ region }); close(listUrl); }} />
      )}

      {(listScreen || (onSearchArea && standScreen)) && (
        <div className="stand-layout" ref={exposureRoot}>
          {listScreen && desktop && (
            <DesktopFilters filters={filters} pavilionCounts={pavilionCounts} total={filteredTotal} onChange={updateFilters} />
          )}
          {listScreen && (
            <main className="results-page">
              <h1 className="sr-only">{hasText ? 'Risultati della ricerca' : 'Espositori'}</h1>
              <StandResults
                results={results}
                limit={limit}
                order={order}
                selectedKey={selectedStand?.key ?? null}
                favorites={personal.favorites}
                tools={desktop && results.length > 0 && <OrderSwitch order={order} onOrder={changeOrder} />}
                empty={(
                  <NoResults query={query} filtered={hasFilters(filters)} index={standIndex()}
                    onSearch={(suggestion) => updateSearch({ query: suggestion, filters: emptyFilters })}
                    onClearFilters={() => updateSearch({ filters: emptyFilters })}
                    onExplore={exploreAll} />
                )}
                onOpen={openStand}
                onToggleFavorite={({ key, producer }, position) => togglePersonalValue('favorites', key, 'producer_favorite', producer.name, position)}
                onMore={() => { searchSession.state = { ...searchSession.state, limit: limit + pageSize }; setSearch(searchSession.state); }}
              />
            </main>
          )}
          {selectedStand
            ? <div className="stand-column">{renderStand()}</div>
            : desktop && results.length > 0 && <p className="stand-column stand-placeholder">Scegli un banco dall’elenco.</p>}
        </div>
      )}

      {area === 'personal' && (
        <div className="stand-layout is-personal">
          {personalListVisible && (
            <main className="personal-page" data-testid="page-personal-list">
              <PersonalList
                personal={personal}
                storageStatus={personalStore.status}
                isSignedIn={Boolean(isSignedIn)}
                accountMenu={isSignedIn && !desktop ? <PersonalAccountMenu /> : undefined}
                selectedKey={selectedStand?.key ?? null}
                onToggleVisited={(key) => togglePersonalValue('visited', key, 'producer_visited', producerDirectory.get(key)?.name ?? key)}
                onRemoveTasted={(key) => togglePersonalValue('tasted', key, 'wine_tasted', findWine(key)?.name ?? key)}
                onOpenStand={(key, list) => {
                  if (selectedStand?.key === key) return;
                  if (list === 'favorites') void sendJourneyEvent({ kind: 'favorite_reopen', entityId: analyticsEntityId(key) });
                  open(standUrl('personal', analyticsEntityId(key)), { replace: standScreen });
                }}
                onSearch={() => open(homeUrl)}
              />
            </main>
          )}
          {selectedStand
            ? <div className="stand-column">{renderStand()}</div>
            : desktop && <p className="stand-column stand-placeholder">Scegli un banco dalle tue liste.</p>}
        </div>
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

      <UndoToast notice={removalNotice} onUndo={undoRemoval} onClose={() => setRemovalNotice(null)} />

      {!desktop && <BottomNav current={currentSection} toVisit={toVisit} onSelect={selectSection} />}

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
        visible={consentVisible}
        onAccept={() => chooseConsent('accepted')}
        onReject={() => chooseConsent('rejected')}
      />
      <FairSurvey open={surveyOpen} onOpenChange={setSurveyOpen}
        consented={analytics.consent === 'accepted'}
        onOpenConsent={() => { setSurveyOpen(false); reopenConsent(); }} />
      <IntroGuide
        open={introOpen}
        onFinish={() => setIntroOpen(false)}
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
