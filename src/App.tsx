'use client';

import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '@/lib/auth';
import { SignInForm, SignUpForm } from '@/components/auth-forms';
import {
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Ban,
  Check,
  CircleCheck,
  ClipboardList,
  ExternalLink,
  Globe,
  Heart,
  Info,
  MapPin,
  MessageSquareText,
  Send,
  Search,
  Share2,
  Star,
  ThumbsDown,
  ThumbsUp,
  Wine,
  X,
} from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { HomeHeader } from '@/components/home-header';
import { AppSkeleton } from '@/components/app-skeleton';
import { ProducerWhatsAppShare } from '@/components/producer-whatsapp-share';
import { trackShare } from '@/lib/usage-tracking';
import { useResultExposures } from '@/hooks/use-result-exposures';
import { sharingFooter } from '@/lib/sharing-footer';
import { IntroGuide } from '@/components/intro-guide';
import { AnalyticsConsentBanner } from '@/components/analytics-consent';
import { PwaInstallPrompt } from '@/components/pwa-install-prompt';
import { useAnalyticsConsent } from '@/hooks/use-analytics-consent';
import { useSearchQueryAnalytics } from '@/hooks/use-search-query-analytics';
import { useSearchViewport } from '@/hooks/use-search-viewport';
import dataset from '@/data/catalogo.json';
import { matchingWinesFirst, normalizeWineQuery, wineMatchesQuery } from '@/lib/wine-search';
import { hasSubmittedFeedback, markFeedbackSubmitted, resetFeedbackSubmitted } from '@/lib/feedback-preference';
import { sendJourneyEvent, setJourneySearchContext } from '@/lib/journey-tracking';
import { FairSurvey } from '@/components/fair-survey';
import { usePersonalSync } from '@/hooks/use-personal-sync';
import { ProfileSyncPanel, type GuestPreviewGroup } from '@/components/profile-sync-panel';
import { PersonalAccountMenu } from '@/components/personal-account-menu';
import { hasSeenIntroGuide, markIntroGuideSeen } from '@/lib/intro-preference';
import NotFound from '@/views/not-found';
import { Link, Redirect, useLocation } from '@/lib/router';

type Producer = {
  region: string;
  province: string;
  city: string;
  name: string;
  pavilion: string;
  aisle: string;
  stand: string;
  site: string;
  wineCount: string;
};

type WineRecord = {
  region: string;
  province: string;
  city: string;
  producer: string;
  name: string;
  vintage: string;
  appellation: string;
  classification: string;
  type: string;
  grapes: string;
  pavilion: string;
  aisle: string;
  stand: string;
  url: string;
};

type ProducerResult = {
  producer: Producer;
  wines: WineRecord[];
  allWines: WineRecord[];
  totalWineCount: number;
};

type PersonalState = {
  visited: string[];
  favorites: string[];
  tasted: string[];
  tastedRatings: Record<string, number>;
  producerRatings: Record<string, number>;
};

type StorageStatus = 'ready' | 'unavailable' | 'invalid';
type PersonalStore = { state: PersonalState; status: StorageStatus };

const producers = dataset.producers as Producer[];
const wines = dataset.wines as WineRecord[];
const personalStorageKey = 'fivi-personal-list-v1';
const basePath = '';

const OPINION_MIN_LENGTH = 3;
const OPINION_MAX_LENGTH = 1000;

const normalizeText = (value: string | undefined) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’‘`´]/g, "'")
    .toLocaleLowerCase('it-IT');

const alphabeticalSortValue = (value: string) => value.trim().replace(/^[^\p{L}\p{N}]+/u, '');
const compareAlphabetically = (left: string, right: string) =>
  alphabeticalSortValue(left).localeCompare(alphabeticalSortValue(right), 'it-IT', { sensitivity: 'base' });

const producerKey = (value: { name?: string; producer?: string }) =>
  normalizeText(value.producer ?? value.name);
const producerDirectory = new Map(producers.map((producer) => [producerKey(producer), producer]));

const wineKey = (wine: WineRecord) =>
  [
    producerKey(wine),
    normalizeText(wine.name),
    normalizeText(wine.vintage),
    normalizeText(`${wine.appellation}|${wine.type}`),
  ].join('|');

let wineDirectory: Map<string, WineRecord> | null = null;
/** Readable preview of saved lists (names instead of internal keys), for the profile page. */
const describePersonalLists = (lists: PersonalState): GuestPreviewGroup[] => {
  wineDirectory ??= new Map(wines.map((wine) => [wineKey(wine), wine]));
  const producerItem = (key: string) => ({
    key, label: producerDirectory.get(key)?.name ?? key, rating: lists.producerRatings[key],
  });
  const wineItem = (key: string) => {
    const wine = wineDirectory!.get(key);
    const label = wine ? [wine.name, wine.vintage].filter(Boolean).join(' ') : key;
    const detail = wine ? producerDirectory.get(producerKey(wine))?.name ?? wine.producer : undefined;
    return { key, label, detail, rating: lists.tastedRatings[key] };
  };
  const listed = new Set([...lists.visited, ...lists.favorites]);
  return [
    { title: 'Visitati', items: lists.visited.map(producerItem) },
    { title: 'Preferiti', items: lists.favorites.map(producerItem) },
    { title: 'Assaggiati', items: lists.tasted.map(wineItem) },
    { title: 'Banchi valutati', items: Object.keys(lists.producerRatings).filter((key) => !listed.has(key)).map(producerItem) },
    { title: 'Vini valutati', items: Object.keys(lists.tastedRatings).filter((key) => !lists.tasted.includes(key)).map(wineItem) },
  ].filter((group) => group.items.length > 0);
};

const stableId = (value: string) =>
  normalizeText(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';

type RatingAction = 'rating-1' | 'rating-2' | 'rating-3' | 'rating-4' | 'rating-5';
const ratingAction = (rating: number): RatingAction => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Rating must be from 1 to 5');
  return `rating-${rating}` as RatingAction;
};

const analyticsEntityId = (value: string) => {
  const normalized = normalizeText(value);
  let hash = 2166136261;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = Math.imul(hash ^ normalized.charCodeAt(index), 16777619);
  }
  const suffix = (hash >>> 0).toString(36);
  const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'entity';
  return `${slug.slice(0, 79 - suffix.length)}-${suffix}`;
};

const emptyPersonalState = (): PersonalState => ({
  visited: [],
  favorites: [],
  tasted: [],
  tastedRatings: {},
  producerRatings: {},
});

const createTastedWinesWhatsAppUrl = (records: WineRecord[], ratings: Record<string, number>) => {
  const entries = records.map((wine, index) => {
    const details = [
      wine.producer,
      wine.vintage ? `Annata ${wine.vintage}` : '',
      wine.appellation || wine.type,
      ratings[wineKey(wine)] ? `${ratings[wineKey(wine)]}/5 stelle` : '',
    ].filter(Boolean);
    return `${index + 1}. ${wine.name}\n   ${details.join(' · ')}`;
  });
  const message = [
    '🍷 I miei vini assaggiati',
    '',
    ...entries,
    '',
    sharingFooter,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
};

const loadPersonalStore = (): PersonalStore => {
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

type HomeView = 'home' | 'personal' | 'profile';
// Survives the remount that happens when moving between "/" and "/la-mia-fiera".
let lastHomeView: HomeView | null = null;
// Search requested from "La mia fiera": the home is a new instance, so it is handed over here.
let pendingHomeSearch: string | null = null;
const requestHomeSearch = (value: string) => { pendingHomeSearch = value; };
const viewEnterClass = (from: HomeView | null, to: HomeView) => {
  if (!from || from === to) return '';
  return to === 'home' ? 'view-enter-back' : 'view-enter-forward';
};

function Home() {
  const { isSignedIn } = useUser();
  const [location, setLocation] = useLocation();
  const showPersonalList = location === '/la-mia-fiera';
  const showProfile = location === '/profilo';
  const registrationComplete = location === '/registrazione-completata';
  const [query, setQuery] = useState(() => (location === '/' && pendingHomeSearch) || '');
  const [expandedProducerKey, setExpandedProducerKey] = useState<string | null>(null);
  const personalSync = usePersonalSync(loadPersonalStore);
  const personalStore = personalSync.store;
  const personalStoreRef = personalSync.storeRef;
  const [showBackToTop, setShowBackToTop] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !registrationComplete && !hasSeenIntroGuide());
  const [showFeedbackPanel, setShowFeedbackPanel] = useState(() => !hasSubmittedFeedback());
  const [feedbackDialog, setFeedbackDialog] = useState<'rating' | 'rating-thanks' | 'opinion-ask' | 'opinion-write' | 'opinion-thanks' | null>(null);
  // Free-text opinion, saved anonymously and read in the admin panel.
  const [opinionText, setOpinionText] = useState('');
  const [opinionStatus, setOpinionStatus] = useState<'idle' | 'sending' | 'error' | 'server' | 'throttled'>('idle');
  const [opinionFlying, setOpinionFlying] = useState(false);
  const sendOpinion = async () => {
    const message = opinionText.trim();
    if (message.length < OPINION_MIN_LENGTH || opinionStatus === 'sending') return;
    setOpinionStatus('sending');
    // The text folds into a paper plane that flies away while the request runs.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) setOpinionFlying(true);
    const flight = new Promise((resolve) => window.setTimeout(resolve, reduced ? 0 : 950));
    let outcome: 'ok' | 'error' | 'server' | 'throttled' = 'error';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      outcome = res.ok ? 'ok' : res.status === 429 ? 'throttled' : 'server';
      if (!res.ok) console.warn('Parere non salvato: HTTP', res.status);
    } catch {
      outcome = 'error';
    }
    await flight;
    setOpinionFlying(false);
    if (outcome !== 'ok') { setOpinionStatus(outcome); return; }
    setOpinionText('');
    setOpinionStatus('idle');
    setFeedbackDialog('opinion-thanks');
  };
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null);
  // "No, grazie" in the email dialog: the pieces crumble and fall, then the dialog closes.
  const [mailRuins, setMailRuins] = useState(false);
  const mailRuinsTimer = useRef<number | null>(null);
  useEffect(() => {
    if (feedbackDialog !== 'opinion-ask') {
      if (mailRuinsTimer.current !== null) window.clearTimeout(mailRuinsTimer.current);
      mailRuinsTimer.current = null;
      setMailRuins(false);
    }
  }, [feedbackDialog]);
  const dismissMailWithRuins = () => {
    if (mailRuins) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setFeedbackDialog(null); return; }
    setMailRuins(true);
    mailRuinsTimer.current = window.setTimeout(() => {
      mailRuinsTimer.current = null;
      setFeedbackDialog(null);
    }, 1250);
  };
  // "Quanto ti è stata utile?": stars fill in sequence, then thanks, then the dialog closes by itself.
  const [feedbackRatingPick, setFeedbackRatingPick] = useState<number | null>(null);
  const feedbackRatingTimer = useRef<number | null>(null);
  useEffect(() => {
    if (feedbackDialog === 'rating-thanks' || feedbackDialog === 'opinion-thanks') {
      feedbackRatingTimer.current = window.setTimeout(() => {
        feedbackRatingTimer.current = null;
        setFeedbackDialog(null);
      }, 1000);
    }
    if (feedbackDialog === null) setFeedbackRatingPick(null);
    return () => {
      if (feedbackRatingTimer.current !== null) window.clearTimeout(feedbackRatingTimer.current);
      feedbackRatingTimer.current = null;
    };
  }, [feedbackDialog]);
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
  // DEBUG: forces the panel back even without statistics consent (votes are still sent only with consent).
  const [feedbackDebug, setFeedbackDebug] = useState(false);
  const feedbackPanelVisible = showFeedbackPanel && (analytics.consent === 'accepted' || feedbackDebug);
  const personal = personalStore.state;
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
  useEffect(() => { setJourneySearchContext(query); }, [query, analytics.consent]);

  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 360);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [showPersonalList]);

  const updatePersonal = personalSync.update;

  const togglePersonalValue = (
    group: 'visited' | 'favorites' | 'tasted',
    value: string,
    metric: 'producer_visited' | 'producer_favorite' | 'wine_tasted',
    label: string,
    resultPosition?: number,
  ) => {
    if (!showPersonalList) recordTextSearch('result_action');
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
    if (!showPersonalList) recordTextSearch('result_action');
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
    if (!showPersonalList) recordTextSearch('result_action');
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
    const matchedProducers = hasSearch
      ? producers.filter((producer) =>
        matchesProducerOrLocation(producer) || matchingWineProducerKeys.has(producerKey(producer)),
      )
      : [];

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
    query, analytics.consent === 'accepted' && !showPersonalList && searchResults.hasSearch,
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
    analytics.consent === 'accepted' && !showPersonalList, analytics.track, directlySearchedProducers,
  );

  const handleQueryChange = (nextQuery: string) => {
    setExpandedProducerKey(null);
    setQuery(nextQuery);
  };

  const resetSearch = () => {
    setExpandedProducerKey(null);
    setQuery('');
  };

  const handleUsefulFeedback = () => {
    markFeedbackSubmitted();
    setShowFeedbackPanel(false);
    setFeedbackRating(null);
    analytics.track({ metric: 'feedback_useful' });
    setFeedbackDialog('rating');
  };

  const handleNotUsefulFeedback = () => {
    markFeedbackSubmitted();
    setShowFeedbackPanel(false);
    analytics.track({ metric: 'feedback_not_useful' });
    setFeedbackDialog('opinion-ask');
  };

  const handleFeedbackRating = (rating: number) => {
    analytics.track({
      metric: 'feedback_rating',
      dimensionKey: `rating-${rating}`,
      label: `${rating} ${rating === 1 ? 'stella' : 'stelle'}`,
    });
    setFeedbackRating(rating);
    setFeedbackDialog('rating-thanks');
  };

  const placeholder = 'Vino, vignaiolo o regione';
  const compactSearch = searchFocused || searchResults.hasSearch;
  const searchViewportRef = useSearchViewport(compactSearch && !showPersonalList, query);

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
  // Light slide between search and "La mia fiera": forward slides in from the
  // right, going back to the search slides in from the left.
  const currentView: HomeView = showProfile ? 'profile' : showPersonalList ? 'personal' : 'home';
  const [viewFor, setViewFor] = useState<HomeView>(currentView);
  const [viewEnter, setViewEnter] = useState(() => viewEnterClass(lastHomeView, currentView));
  if (viewFor !== currentView) {
    setViewFor(currentView);
    setViewEnter(viewEnterClass(viewFor, currentView));
  }
  useEffect(() => { lastHomeView = currentView; }, [currentView]);
  useEffect(() => { if (location === '/') pendingHomeSearch = null; }, [location]);
  const searchStage = showPersonalList ? '' : compactSearch ? `search-active search-compact${searchFocused ? ' search-focused' : ''}` : 'search-idle';

  if (showProfile) return (
    <main className="app-shell"><div className={`wrap ${viewEnter}`} key={currentView}>
      <ProfileSyncPanel status={personalSync.status} error={personalSync.error}
        guestPreview={personalSync.guestLists ? describePersonalLists(personalSync.guestLists) : null}
        onImportGuest={personalSync.importGuest} onDiscardGuest={personalSync.discardGuest}
        onRetry={personalSync.retry} onDelete={personalSync.clear} />
    </div></main>
  );
  if (registrationComplete && !isSignedIn) return <Redirect to="/" />;
  if (location !== '/' && !showPersonalList && !registrationComplete) return <NotFound />;

  return (
    <main data-testid="home-shell" data-search-mode={showPersonalList ? 'personal' : searchFocused || searchResults.hasSearch ? 'compact' : 'idle'} className={`app-shell ${feedbackPanelVisible ? '' : 'feedback-dismissed'} ${searchStage}`}>
      <div className={`wrap ${viewEnter}`} key={currentView}>
        {showPersonalList ? (
          <section className="personal-page" aria-label="La mia fiera" data-testid="page-personal-list">
            <header className="personal-page-header">
              <button
                className="personal-page-back"
                type="button"
                aria-label="Torna alla ricerca"
                data-testid="button-back-to-search"
                onClick={() => setLocation('/')}
              >
                <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
                <span>Torna alla ricerca</span>
              </button>
              {!isSignedIn && (
                <Link className="personal-login-button" href="/sign-in?return=la-mia-fiera" data-testid="link-personal-sign-in">
                  Accedi
                </Link>
              )}
              {isSignedIn && <PersonalAccountMenu />}
            </header>
            <PersonalList
              personal={personal}
              storageStatus={personalStore.status}
              onRemoveVisited={(key) => togglePersonalValue('visited', key, 'producer_visited', producerDirectory.get(key)?.name ?? key)}
              onRemoveFavorite={(key) => togglePersonalValue('favorites', key, 'producer_favorite', producerDirectory.get(key)?.name ?? key)}
              onSearchProducer={(producerName) => {
                sendJourneyEvent({ kind: 'favorite_reopen', entityId: analyticsEntityId(producerKey({ name: producerName })) });
                requestHomeSearch(producerName);
                setSearchFocused(false);
                setLocation('/');
              }}
              onRemoveTasted={(key) => togglePersonalValue('tasted', key, 'wine_tasted', wines.find((wine) => wineKey(wine) === key)?.name ?? key)}
              pageTitle
            />
            <footer className="legal-disclaimer personal-page-disclaimer" data-testid="legal-disclaimer">
              Guida in Fiera è un’app indipendente.{' '}
              <button className="analytics-preferences-link" type="button" onClick={analytics.reopen} data-testid="button-analytics-preferences">
                Preferenze statistiche
              </button>
            </footer>
          </section>
        ) : (
          <>
        <HomeHeader
          basePath={basePath}
          count={personal.visited.length + personal.favorites.length + personal.tasted.length}
          hidden={compactSearch}
          onOpenPersonal={() => setLocation('/la-mia-fiera')}
          onOpenSurvey={() => setSurveyOpen(true)}
          onOpenIntro={() => {
            setSearchFocused(false);
            setIntroOpen(true);
          }}
        />

        <section className="hero" aria-label="Ricerca" ref={searchViewportRef}>
          <form
            className="search-panel"
            role="search"
            aria-label="Ricerca dei banchi"
            onSubmit={(event) => {
              event.preventDefault();
              recordTextSearch();
              searchInputRef.current?.blur();
              setSearchFocused(false);
            }}
          >
            <p className="search-guidance">
              Cerca per vino, vignaiolo o regione.
            </p>
            <div className={`search-controls ${searchResults.hasSearch ? 'with-meta' : ''}`}>
              <div className="search-input-wrap">
                <Search className="search-icon" size={18} strokeWidth={1.8} aria-hidden="true" />
                <input
                  className="search-input"
                  ref={searchInputRef}
                  type="search"
                  enterKeyHint="search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder={placeholder}
                  aria-label={placeholder}
                  data-testid="input-search"
                />
                {query && (
                  <button
                    className="clear-button"
                    type="button"
                    aria-label="Cancella la ricerca"
                    data-testid="button-clear-query"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => { handleQueryChange(''); searchInputRef.current?.focus(); }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
              {searchResults.hasSearch && (
                <div className="search-meta" aria-label="Risultati trovati">
                  <span>
                    <strong data-testid="text-matching-producers">{searchResults.groups.length}</strong>
                    <small>{searchResults.groups.length === 1 ? 'banco' : 'banchi'}</small>
                  </span>
                  <span>
                    <strong data-testid="text-matching-wines">{searchResults.wineCount.toLocaleString('it-IT')}</strong>
                    <small>{searchResults.wineCount === 1 ? 'vino' : 'vini'}</small>
                  </span>
                </div>
              )}
            </div>
          </form>
        </section>

        <section className="results-area" aria-live="polite">
          {searchResults.hasSearch && searchResults.groups.length > 0 && (
            <>
              <div ref={exposureRoot} className={`result-grid ${expandedProducerKey ? 'has-expanded-card' : ''}`} data-testid="results-grid">
                {searchResults.groups.map((result, resultIndex) => {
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
            </>
          )}

          {searchFocused && !searchResults.hasSearch && (
            // Search open but empty (also right after the X): the whole empty area takes you back home.
            <button
              className="search-back-home"
              type="button"
              data-testid="button-search-back-home"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                searchInputRef.current?.blur();
                setSearchFocused(false);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            >
              <span>Fai clic per tornare alla home</span>
            </button>
          )}

          {searchResults.hasSearch && searchResults.groups.length === 0 && (
            <div className="empty-state" data-testid="empty-search-state">
              <div className="empty-symbol"><Search size={20} aria-hidden="true" /></div>
              <h3>Nessun banco trovato</h3>
              <p>Prova un termine più breve o un’altra regione.</p>
              <button className="reset-button" type="button" data-testid="button-reset-search" onClick={resetSearch}>Azzera la ricerca</button>
            </div>
          )}

        </section>

          <div className={`feedback-footer-group ${feedbackPanelVisible ? '' : 'feedback-footer-closed'}`}>
            {feedbackPanelVisible && (
              <section className="feedback-card" aria-labelledby="feedback-title" data-testid="feedback-card">
                <div className="feedback-copy">
                  <h2 id="feedback-title">Ti è stata utile?</h2>
                </div>
                <div className="feedback-actions" aria-label="Valuta l’app">
                  <button
                    className="feedback-vote"
                    type="button"
                    aria-label="Sì, mi è stata utile"
                    onClick={handleUsefulFeedback}
                    data-testid="feedback-useful"
                  >
                    <ThumbsUp size={16} aria-hidden="true" />
                    Sì
                  </button>
                  <button
                    className="feedback-vote"
                    type="button"
                    aria-label="No, non mi è stata utile"
                    onClick={handleNotUsefulFeedback}
                    data-testid="feedback-not-useful"
                  >
                    <ThumbsDown size={16} aria-hidden="true" />
                    No
                  </button>
                </div>
                <button
                  className="contact-link"
                  type="button"
                  onClick={() => { setOpinionStatus('idle'); setFeedbackDialog('opinion-write'); }}
                  data-testid="contact-developer"
                >
                  <MessageSquareText size={15} aria-hidden="true" />
                  <span>Suggerisci</span>
                </button>
              </section>
            )}

            <footer className="legal-disclaimer" data-testid="legal-disclaimer">
              Guida in Fiera è un’app indipendente.{' '}
              <button className="analytics-preferences-link" type="button" onClick={analytics.reopen} data-testid="button-analytics-preferences">
                Preferenze statistiche
              </button>
              {/* DEBUG: bring back the rating panel. Remove before the fair. */}
              {!feedbackPanelVisible && (
                <>
                  {' · '}
                  <button
                    className="analytics-preferences-link"
                    type="button"
                    data-testid="button-debug-feedback"
                    onClick={() => {
                      resetFeedbackSubmitted();
                      setFeedbackDebug(true);
                      setShowFeedbackPanel(true);
                    }}
                  >
                    Mostra valutazione (debug)
                  </button>
                </>
              )}
            </footer>
          </div>
          </>
        )}
      </div>
      {!showPersonalList && showBackToTop && searchResults.groups.length > 0 && (
        <button
          className="back-to-top"
          type="button"
          aria-label="Torna all'inizio"
          title="Torna all'inizio"
          data-testid="button-back-to-top"
          onClick={() => window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          })}
        >
          <ChevronUp size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
        <Dialog
          open={feedbackDialog !== null}
          onOpenChange={(open) => {
            if (!open) setFeedbackDialog(null);
          }}
        >
          <DialogContent className={`feedback-dialog-content ${mailRuins ? 'is-ruins' : ''} ${opinionFlying ? 'is-flying' : ''}`} data-testid="dialog-feedback">
            {feedbackDialog === 'rating' && (
              <>
                <DialogHeader className="feedback-dialog-header">
                  <DialogTitle className="feedback-dialog-title">Quanto ti è stata utile?</DialogTitle>
                  <DialogDescription className="feedback-dialog-description">
                    Scegli da 1 a 5 stelle. La valutazione viene conteggiata in forma anonima solo se hai acconsentito alle statistiche.
                  </DialogDescription>
                </DialogHeader>
                <div className={`feedback-star-picker ${feedbackRatingPick ? 'rated-a' : ''}`} role="group" aria-label="Valuta da 1 a 5 stelle">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      className={`feedback-star-button ${feedbackRatingPick && rating <= feedbackRatingPick ? 'active' : ''} ${rating === feedbackRatingPick ? 'is-last' : ''}`}
                      style={{ '--i': rating - 1 } as CSSProperties}
                      type="button"
                      aria-label={`${rating} ${rating === 1 ? 'stella' : 'stelle'}`}
                      aria-pressed={feedbackRatingPick === rating}
                      data-testid={`button-feedback-rating-${rating}`}
                      onClick={() => {
                        if (feedbackRatingPick !== null) return;
                        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { handleFeedbackRating(rating); return; }
                        setFeedbackRatingPick(rating);
                        // Let the stars fill and the last one shine, then thank.
                        feedbackRatingTimer.current = window.setTimeout(() => {
                          feedbackRatingTimer.current = null;
                          handleFeedbackRating(rating);
                        }, (rating - 1) * 50 + 520);
                      }}
                    >
                      <Star size={30} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </>
            )}
            {feedbackDialog === 'rating-thanks' && (
              <>
                <DialogHeader className="feedback-dialog-header feedback-thanks" data-testid="feedback-thanks">
                  <DialogTitle className="feedback-dialog-title">Grazie per la valutazione!</DialogTitle>
                  <DialogDescription className="feedback-dialog-description">
                    Hai assegnato {feedbackRating ?? 0} {feedbackRating === 1 ? 'stella' : 'stelle'} alla guida.
                  </DialogDescription>
                </DialogHeader>
              </>
            )}
            {feedbackDialog === 'opinion-ask' && (
              <div className={`feedback-mail ${mailRuins ? 'is-ruins' : ''}`}>
                <span className="feedback-mail-icon" aria-hidden="true"><MessageSquareText size={26} strokeWidth={1.8} /></span>
                <DialogHeader className="feedback-dialog-header feedback-mail-header">
                  <DialogTitle className="feedback-dialog-title">Cosa possiamo migliorare?</DialogTitle>
                  <DialogDescription className="feedback-dialog-description">
                    Grazie per la sincerità. Vuoi lasciarci un parere in due righe?
                  </DialogDescription>
                </DialogHeader>
                <div className="feedback-mail-actions">
                  <button
                    className="feedback-dialog-button feedback-dialog-primary"
                    type="button"
                    data-testid="button-feedback-write"
                    onClick={() => { setOpinionStatus('idle'); setFeedbackDialog('opinion-write'); }}
                  >
                    <MessageSquareText size={17} aria-hidden="true" />
                    Sì, dacci il tuo parere
                  </button>
                  <button className="feedback-dialog-button feedback-mail-skip" type="button" data-testid="button-feedback-no-email" onClick={dismissMailWithRuins}>
                    No, grazie
                  </button>
                </div>
                <p className="feedback-mail-note">Il tuo voto resta anonimo.</p>
              </div>
            )}
            {feedbackDialog === 'opinion-write' && (
              <form
                className={`feedback-mail feedback-opinion ${opinionFlying ? 'is-flying' : ''}`}
                onSubmit={(event) => { event.preventDefault(); void sendOpinion(); }}
              >
                <DialogHeader className="feedback-dialog-header feedback-mail-header">
                  <DialogTitle className="feedback-dialog-title">Il tuo parere</DialogTitle>
                  <DialogDescription className="feedback-dialog-description">
                    Cosa ti è mancato o cosa cambieresti?
                  </DialogDescription>
                </DialogHeader>
                <div className="feedback-opinion-field">
                  <textarea
                    className="feedback-opinion-input"
                    value={opinionText}
                    onChange={(event) => { setOpinionText(event.target.value.slice(0, OPINION_MAX_LENGTH)); if (opinionStatus !== 'sending') setOpinionStatus('idle'); }}
                    placeholder="Scrivi qui il tuo parere…"
                    aria-label="Il tuo parere"
                    maxLength={OPINION_MAX_LENGTH}
                    rows={5}
                    autoFocus
                    data-testid="input-feedback-opinion"
                  />
                  <span className="opinion-plane" aria-hidden="true"><Send size={30} strokeWidth={1.8} /></span>
                  <span className="feedback-opinion-count" aria-hidden="true">{opinionText.length}/{OPINION_MAX_LENGTH}</span>
                </div>
                {opinionStatus === 'error' && <p className="feedback-opinion-error" role="alert">Invio non riuscito. Controlla la connessione e riprova.</p>}
                {opinionStatus === 'server' && <p className="feedback-opinion-error" role="alert">Il parere non è stato salvato per un problema del servizio. Riprova tra poco.</p>}
                {opinionStatus === 'throttled' && <p className="feedback-opinion-error" role="alert">Hai già inviato diversi pareri: riprova tra qualche minuto.</p>}
                <div className="feedback-mail-actions">
                  <button
                    className="feedback-dialog-button feedback-dialog-primary"
                    type="submit"
                    disabled={opinionText.trim().length < OPINION_MIN_LENGTH || opinionStatus === 'sending'}
                    data-testid="button-feedback-send"
                  >
                    <Send size={16} aria-hidden="true" />
                    {opinionStatus === 'sending' ? 'Invio…' : 'Invia parere'}
                  </button>
                  <DialogClose asChild>
                    <button className="feedback-dialog-button feedback-mail-skip" type="button" data-testid="button-feedback-cancel">
                      Annulla
                    </button>
                  </DialogClose>
                </div>
              </form>
            )}
            {feedbackDialog === 'opinion-thanks' && (
              <DialogHeader className="feedback-dialog-header feedback-thanks" data-testid="feedback-opinion-thanks">
                <DialogTitle className="feedback-dialog-title">Grazie per il tuo parere!</DialogTitle>
                <DialogDescription className="feedback-dialog-description">
                  Lo leggeremo con attenzione.
                </DialogDescription>
              </DialogHeader>
            )}
          </DialogContent>
        </Dialog>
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
        visible={analytics.consent === null && !showPersonalList && !introOpen && !registrationComplete}
        onAccept={() => analytics.choose('accepted')}
        onReject={() => analytics.choose('rejected')}
      />
      <FairSurvey open={surveyOpen} onOpenChange={setSurveyOpen}
        consented={analytics.consent === 'accepted'}
        onOpenConsent={() => { setSurveyOpen(false); analytics.reopen(); }} />
      <IntroGuide
        open={introOpen && !showPersonalList}
        onFinish={() => {
          markIntroGuideSeen();
          setIntroOpen(false);
        }}
      />
      <PwaInstallPrompt enabled={!introOpen && !showPersonalList && !registrationComplete && analytics.consent !== null} />
    </main>
  );
}

function ProducerCard({
  producer,
  allWines: producerWines,
  searchQuery,
  totalWineCount,
  isExpanded,
  isVisited,
  isFavorite,
  rating,
  tastedWines,
  onToggleExpanded,
  onToggleVisited,
  onToggleFavorite,
  onRate,
  onToggleTasted,
  onWebsiteClick,
  resultPosition,
}: Pick<ProducerResult, 'producer' | 'allWines' | 'totalWineCount'> & {
  searchQuery: string;
  isExpanded: boolean;
  isVisited: boolean;
  isFavorite: boolean;
  rating: number;
  tastedWines: string[];
  onToggleExpanded: () => void;
  onToggleVisited: () => void;
  onToggleFavorite: () => void;
  onRate: (rating: number) => void;
  onToggleTasted: (wine: WineRecord) => void;
  onWebsiteClick: () => void;
  resultPosition: number;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const cardId = stableId(producerKey(producer));
  const winesId = `wines-${cardId}`;
  const normalizedSearchQuery = normalizeWineQuery(searchQuery);
  const orderedWines = useMemo(
    () => matchingWinesFirst(producerWines, normalizedSearchQuery),
    [producerWines, normalizedSearchQuery],
  );

  useEffect(() => {
    const card = cardRef.current;
    if (!isExpanded || !card) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    card.scrollIntoView({ behavior, block: 'start' });
  }, [isExpanded]);

  // Collapse: shrink the open wine list first, then tell the parent (which
  // re-lays out the grid). Opening is animated in CSS.
  const winesRef = useRef<HTMLDivElement | null>(null);
  const collapsingRef = useRef(false);
  const collapseTopRef = useRef<number | null>(null);
  const handleToggleExpanded = () => {
    const el = winesRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isExpanded || !el || reduce) { onToggleExpanded(); return; }
    if (collapsingRef.current) return;
    collapsingRef.current = true;
    el.style.height = `${el.getBoundingClientRect().height}px`;
    el.style.flex = 'none';
    el.style.overflow = 'hidden';
    void el.offsetHeight;
    el.style.transition = 'height .17s cubic-bezier(.4, 0, .2, 1), opacity .12s ease';
    el.style.height = '0px';
    el.style.opacity = '0';
    window.setTimeout(() => {
      // Keep the inline styles until the card is really closed (cleared in the
      // layout effect below), otherwise the full list flashes back for a frame.
      collapseTopRef.current = cardRef.current?.getBoundingClientRect().top ?? null;
      onToggleExpanded();
    }, 170);
  };
  useLayoutEffect(() => {
    if (isExpanded) return;
    const el = winesRef.current;
    if (el) for (const prop of ['height', 'flex', 'overflow', 'transition', 'opacity']) el.style.removeProperty(prop);
    collapsingRef.current = false;
    // The grid re-flows once closed (2 columns on desktop): keep the card where it was on screen.
    const before = collapseTopRef.current;
    collapseTopRef.current = null;
    const card = cardRef.current;
    if (before === null || !card) return;
    const shift = card.getBoundingClientRect().top - before;
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'auto' });
  }, [isExpanded]);

  // Animate only what just changed: the wine just marked as tasted, the stars just set.
  const [justTasted, setJustTasted] = useState<string | null>(null);
  const prevTastedRef = useRef(tastedWines);
  useEffect(() => {
    const previous = prevTastedRef.current;
    prevTastedRef.current = tastedWines;
    const added = tastedWines.find((key) => !previous.includes(key));
    if (!added) return;
    setJustTasted(added);
    const timer = window.setTimeout(() => setJustTasted(null), 700);
    return () => window.clearTimeout(timer);
  }, [tastedWines]);
  const [justToggled, setJustToggled] = useState<{ kind: 'visited' | 'favorite'; n: number } | null>(null);
  useEffect(() => {
    if (!justToggled) return;
    const timer = window.setTimeout(() => setJustToggled(null), 600);
    return () => window.clearTimeout(timer);
  }, [justToggled]);
  const pulseClass = (kind: 'visited' | 'favorite') =>
    justToggled?.kind === kind ? (justToggled.n % 2 ? 'just-toggled-a' : 'just-toggled-b') : '';
  const [ratedPulse, setRatedPulse] = useState(0);
  const [ratedFrom, setRatedFrom] = useState(0);
  const prevRatingRef = useRef(rating);
  useEffect(() => {
    if (prevRatingRef.current === rating) return;
    setRatedFrom(prevRatingRef.current);
    prevRatingRef.current = rating;
    if (rating > 0) setRatedPulse((n) => n + 1);
  }, [rating]);
  // Lowering the rating: the removed stars empty one by one (top first), then the new last one shines.
  const ratingLowered = ratedPulse > 0 && ratedFrom > rating;

  return (
    <article
      ref={cardRef}
      className={`producer-card ${isExpanded ? 'is-expanded' : ''}`}
      data-testid={`card-producer-${cardId}`}
    >
      <div className="card-top" data-exposure-kind="producer"
        data-exposure-position={resultPosition}
        data-exposure-id={analyticsEntityId(producerKey(producer))} data-exposure-label={producer.name}>
        <div className="card-identity">
          <h3 data-testid={`text-producer-name-${cardId}`}>
            <button className="producer-name-button" type="button" onClick={handleToggleExpanded}
              aria-expanded={isExpanded} aria-controls={winesId}>{producer.name}</button>
          </h3>
          <p className="place"><MapPin size={12} strokeWidth={1.8} aria-hidden="true" /> {producer.city}, {producer.province} · {producer.region}</p>
          {producer.site && (
            <a className="site-link" href={producer.site} onClick={onWebsiteClick} target="_blank" rel="noreferrer" data-testid={`link-producer-site-${cardId}`}>
              <Globe size={14} aria-hidden="true" />
              Sito web <ExternalLink size={11} aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="stand-badge" data-testid={`badge-stand-${cardId}`}>
          <div className="stand-location">
            <small>Padiglione {producer.pavilion}</small>
            <small>Corsia {producer.aisle}</small>
          </div>
          <span className="stand-label">Stand</span>
          <strong>{producer.stand}</strong>
        </div>
      </div>
      <div className="card-action-row">
        <div className="card-actions" aria-label={`Azioni per ${producer.name}`}>
          <button
            className={`card-action ${isVisited ? 'selected-visited' : ''} ${pulseClass('visited')}`}
            type="button"
            aria-pressed={isVisited}
            aria-label={isVisited ? `Rimuovi ${producer.name} dai visitati` : `Segna ${producer.name} come visitato`}
            data-testid={`button-toggle-visited-${cardId}`}
            onClick={() => { setJustToggled((prev) => ({ kind: 'visited', n: (prev?.n ?? 0) + 1 })); onToggleVisited(); }}
          >
            <Check size={14} aria-hidden="true" />
            Visitato
          </button>
          <button
            className={`card-action ${isFavorite ? 'selected-favorite' : ''} ${pulseClass('favorite')}`}
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Rimuovi ${producer.name} dai preferiti` : `Aggiungi ${producer.name} ai preferiti`}
            data-testid={`button-toggle-favorite-${cardId}`}
            onClick={() => { setJustToggled((prev) => ({ kind: 'favorite', n: (prev?.n ?? 0) + 1 })); onToggleFavorite(); }}
          >
            <Heart size={14} aria-hidden="true" />
            {isFavorite ? 'Salvato' : 'Salva'}
          </button>
          <button
            className="card-toggle"
            type="button"
            aria-label={`${isExpanded ? 'Nascondi' : 'Mostra'} i vini di ${producer.name}`}
            aria-expanded={isExpanded}
            aria-controls={winesId}
            data-testid={`button-toggle-producer-${cardId}`}
            onClick={handleToggleExpanded}
          >
            <span>{totalWineCount} {totalWineCount === 1 ? 'vino' : 'vini'}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="card-wines" id={winesId} hidden={!isExpanded} ref={winesRef}>
        {isExpanded && (
          <>
            <div className="producer-rating-control">
              <span className="producer-rating-label">Valuta il vignaiolo</span>
              <div
                className={`producer-rating-stars ${ratedPulse ? (ratedPulse % 2 ? 'rated-a' : 'rated-b') : ''} ${ratingLowered ? 'lowered' : ''}`}
                style={{ '--leave': ratingLowered ? ratedFrom - rating : 0 } as CSSProperties}
                role="group"
                aria-label={`Valuta ${producer.name} da 1 a 5 stelle`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    className={`producer-rating-star ${star <= rating ? 'active' : ''} ${star === rating ? 'is-last' : ''} ${ratingLowered && star > rating && star <= ratedFrom ? 'leaving' : ''}`}
                    style={{ '--i': star - 1, '--j': ratedFrom - star } as CSSProperties}
                    type="button"
                    aria-label={`${star} ${star === 1 ? 'stella' : 'stelle'}`}
                    aria-pressed={rating === star}
                    data-testid={`button-producer-rating-${cardId}-${star}`}
                    onClick={() => onRate(star)}
                  >
                    <Star size={17} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            {producerWines.length > 0 ? (
              <>
                <div className="wine-list">
                  {orderedWines.map((wine, wineIndex) => {
                    const wineId = stableId(wineKey(wine));
                    const isSearchMatch = wineMatchesQuery(wine, normalizedSearchQuery);
                    return (
                      <div
                        className={`wine-item ${isSearchMatch ? 'is-search-match' : ''}`}
                        style={{ '--i': Math.min(wineIndex, 8) } as CSSProperties}
                        key={wineKey(wine)}
                        data-testid={`row-wine-${wineId}`}
                        data-search-match={isSearchMatch}
                        data-exposure-kind="wine"
                        data-exposure-position={wineIndex + 1}
                        data-exposure-id={analyticsEntityId(wineKey(wine))}
                        data-exposure-label={`${wine.name} — ${wine.producer}`}
                      >
                        <div className="wine-copy">
                          <span className="wine-name" title={wine.name}>{wine.name}</span>
                          <span className="wine-info">{[wine.type, wine.vintage].filter(Boolean).join(' · ') || wine.classification}</span>
                        </div>
                        <button
                          className={`wine-tasted-button ${tastedWines.includes(wineKey(wine)) ? 'selected' : ''} ${justTasted === wineKey(wine) ? 'just-tasted' : ''}`}
                          type="button"
                          aria-pressed={tastedWines.includes(wineKey(wine))}
                          aria-label={tastedWines.includes(wineKey(wine)) ? `Rimuovi ${wine.name} dagli assaggiati` : `Segna ${wine.name} come assaggiato`}
                          data-testid={`button-toggle-tasted-${wineId}`}
                          onClick={() => onToggleTasted(wine)}
                        >
                          {tastedWines.includes(wineKey(wine))
                            ? <><CircleCheck size={15} strokeWidth={2.4} aria-hidden="true" />Assaggiato</>
                            : <><Wine size={15} aria-hidden="true" />Da assaggiare</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="wine-availability-note" data-testid="notice-census" role="note">
                  <Info size={16} aria-hidden="true" />
                  <span>Disponibilità in fiera non garantita.</span>
                </div>
              </>
            ) : (
              <p className="wine-more">Nessun vino censito.</p>
            )}
          </>
        )}
      </div>
    </article>
  );
}

function PersonalList({
  personal,
  storageStatus,
  onRemoveVisited,
  onRemoveFavorite,
  onSearchProducer,
  onRemoveTasted,
  pageTitle = false,
}: {
  personal: PersonalState;
  storageStatus: StorageStatus;
  onRemoveVisited: (key: string) => void;
  onRemoveFavorite: (key: string) => void;
  onSearchProducer: (producerName: string) => void;
  onRemoveTasted: (key: string) => void;
  pageTitle?: boolean;
}) {
  const visitedProducers = personal.visited.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const favoriteProducers = personal.favorites.map((key) => producerDirectory.get(key)).filter(Boolean) as Producer[];
  const tastedRecords = personal.tasted
    .map((key) => wines.find((wine) => wineKey(wine) === key))
    .filter(Boolean) as WineRecord[];
  const hasEntries = visitedProducers.length > 0 || favoriteProducers.length > 0 || tastedRecords.length > 0;
  const [expandedGroup, setExpandedGroup] = useState<'visited' | 'favorites' | 'tasted' | null>(null);

  return (
    <section className="personal-list" id="personal-list" aria-labelledby="personal-list-title" data-testid="personal-list">
      <div className="personal-list-heading">
        <div>
          {pageTitle
            ? <h1 id="personal-list-title">La mia fiera</h1>
            : <h2 id="personal-list-title">La mia fiera</h2>}
        </div>
        {storageStatus !== 'ready' && (
          <div className="storage-note warning" role="alert" data-testid="status-personal-storage">
            {storageStatus === 'invalid' && 'I dati precedenti non sono leggibili: la lista parte vuota.'}
            {storageStatus === 'unavailable' && 'Impossibile leggere o salvare la lista in questo browser.'}
          </div>
        )}
      </div>

      {!hasEntries && (
        <div className="personal-empty" data-testid="empty-personal-list">
          <ClipboardList size={21} aria-hidden="true" />
          <p>Qui appariranno i banchi e i vini che vuoi ritrovare.</p>
          <span>Usa i comandi nelle schede della ricerca mentre cammini.</span>
        </div>
      )}

      <div className="personal-columns">
        <PersonalGroup
          title="Visitati"
          count={visitedProducers.length}
          emptyLabel="Nessun banco visitato"
          testId="personal-visited"
          action={<ProducerWhatsAppShare records={visitedProducers} list="visited" />}
          isExpanded={expandedGroup === 'visited'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'visited' ? null : 'visited')}
        >
          {visitedProducers.map((producer) => {
            const key = producerKey(producer);
            return (
              <li key={key} className="personal-item" data-testid={`item-personal-visited-${stableId(key)}`}>
                <span>
                  <strong>{producer.name}</strong>
                  <small>{producer.pavilion ? `Padiglione ${producer.pavilion} · ` : ''}Stand {producer.stand}</small>
                </span>
                <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${producer.name} dall’elenco dei visitati`} data-testid={`button-remove-visited-${stableId(key)}`} onClick={() => onRemoveVisited(key)}>Rimuovi</button>
              </li>
            );
          })}
        </PersonalGroup>
        <PersonalGroup
          title="Preferiti"
          count={favoriteProducers.length}
          emptyLabel="Nessun preferito salvato"
          testId="personal-favorites"
          action={<ProducerWhatsAppShare records={favoriteProducers} list="favorites" />}
          isExpanded={expandedGroup === 'favorites'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'favorites' ? null : 'favorites')}
        >
          {favoriteProducers.map((producer) => {
            const key = producerKey(producer);
            return (
              <li key={key} className="personal-item" data-testid={`item-personal-favorite-${stableId(key)}`}>
                <span>
                  <strong>{producer.name}</strong>
                  <small>{producer.city}, {producer.region}</small>
                </span>
                <div className="personal-item-actions">
                  <button
                    type="button"
                    className="search-personal-button"
                    aria-label={`Cerca ${producer.name} nella schermata principale`}
                    title={`Cerca ${producer.name}`}
                    data-testid={`button-search-favorite-${stableId(key)}`}
                    onClick={() => onSearchProducer(producer.name)}
                  >
                    <Search size={19} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${producer.name} dai preferiti`} data-testid={`button-remove-favorite-${stableId(key)}`} onClick={() => onRemoveFavorite(key)}>Rimuovi</button>
                </div>
              </li>
            );
          })}
        </PersonalGroup>
        <PersonalGroup
          title="Assaggiati"
          count={tastedRecords.length}
          emptyLabel="Nessun vino segnato"
          testId="personal-tasted"
          isExpanded={expandedGroup === 'tasted'}
          onToggleExpanded={() => setExpandedGroup((current) => current === 'tasted' ? null : 'tasted')}
          action={
            <div className="tasted-actions">
              {tastedRecords.length === 0 ? (
                <button
                  className="share-tasted-button"
                  type="button"
                  disabled
                  aria-label="Condividi la lista dei vini assaggiati su WhatsApp"
                  title="Nessuna voce da condividere"
                  data-testid="button-share-tasted-wines"
                >
                  <Share2 size={18} aria-hidden="true" />
                </button>
              ) : (
              <a
                className="share-tasted-button"
                href={createTastedWinesWhatsAppUrl(tastedRecords, personal.tastedRatings)}
                onClick={() => trackShare('tasted_whatsapp')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Condividi la lista dei vini assaggiati su WhatsApp"
                title="Apri WhatsApp con la lista già formattata"
                data-testid="button-share-tasted-wines"
              >
                <Share2 size={18} aria-hidden="true" />
              </a>
              )}
            </div>
          }
        >
          {tastedRecords.map((wine) => {
            const key = wineKey(wine);
            const rating = personal.tastedRatings[key] ?? 0;
            return (
              <li key={key} className="personal-item personal-tasted-item" data-testid={`item-personal-tasted-${stableId(key)}`}>
                <span className="personal-tasted-copy">
                  <strong>{wine.name}</strong>
                  <small>{wine.producer} · {[wine.vintage, wine.appellation || wine.type].filter(Boolean).join(' · ')}</small>
                </span>
                <div
                  className="personal-rating-stars"
                  role="img"
                  aria-label={rating > 0 ? `Valutazione: ${rating} su 5 stelle` : 'Valutazione non assegnata'}
                  data-testid={`stars-personal-tasted-${stableId(key)}`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`personal-rating-star ${star <= rating ? 'active' : ''}`}
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <button type="button" className="remove-personal-button" aria-label={`Rimuovi ${wine.name} dagli assaggiati`} data-testid={`button-remove-tasted-${stableId(key)}`} onClick={() => onRemoveTasted(key)}>Rimuovi</button>
              </li>
            );
          })}
        </PersonalGroup>
      </div>
    </section>
  );
}

function PersonalGroup({
  title,
  count,
  emptyLabel,
  testId,
  isExpanded,
  onToggleExpanded,
  action,
  children,
}: {
  title: string;
  count: number;
  emptyLabel: string;
  testId: string;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`personal-group ${isExpanded ? 'is-expanded' : ''}`} aria-labelledby={`${testId}-title`} data-testid={testId}>
      <div className="personal-group-heading">
        <h3 className="personal-group-title" id={`${testId}-title`}>
          <button
            className="personal-group-toggle"
            type="button"
            aria-expanded={isExpanded}
            aria-controls={`${testId}-content`}
            data-testid={`button-toggle-${testId}`}
            onClick={onToggleExpanded}
          >
            <span>{title}</span>
            <span className="personal-group-count" data-testid={`count-${testId}`}>{count}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </h3>
        {action && <div className="personal-group-action">{action}</div>}
      </div>
      <div className="personal-group-content" id={`${testId}-content`} hidden={!isExpanded}>
        {count > 0 ? <ul className="personal-items">{children}</ul> : <p className="personal-group-empty">{emptyLabel}</p>}
      </div>
    </section>
  );
}

export function HomeForIdentity() {
  const { isLoaded, user } = useUser();
  if (!isLoaded) return <AppSkeleton />;
  return <Home key={user?.id ?? 'guest'} />;
}

/** Way out of the login/sign-up pages: back to La mia fiera if that is where you came from, otherwise to the guide. */
function AuthBackLink() {
  // Same button, in the same place, as "Torna alla ricerca" in La mia fiera.
  return (
    <div className="auth-back-bar">
      <header className="personal-page-header auth-back-header">
        <Link className="personal-page-back" href="/la-mia-fiera" data-testid="link-auth-back">
          <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
          <span>Torna alla guida</span>
        </Link>
      </header>
    </div>
  );
}

export function SignInPage() {
  const params = new URLSearchParams(window.location.search);
  const admin = params.get('admin') === '1';
  const returnToList = !admin && params.get('return') === 'la-mia-fiera';
  const destination = admin ? '/admin' : returnToList ? '/la-mia-fiera' : '/profilo';
  return (
    <div className="auth-page">
      <AuthBackLink />
      <SignInForm destination={destination} allowSignUp={!admin} returnToList={returnToList} />
      <p className="auth-privacy-note">L’account è facoltativo e serve a sincronizzare le tue liste. <Link href="/privacy">Informativa privacy</Link></p>
    </div>
  );
}

export function SignUpPage() {
  const returnToList = new URLSearchParams(window.location.search).get('return') === 'la-mia-fiera';
  return (
    <div className="auth-page">
      <AuthBackLink />
      <SignUpForm returnToList={returnToList} />
      <p className="auth-privacy-note">Registrandoti richiedi il profilo per sincronizzare le tue liste, non acconsenti alle statistiche. <Link href="/privacy">Informativa privacy</Link></p>
    </div>
  );
}
