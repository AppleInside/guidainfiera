import { type AnalyticsEventInput, type JourneyEventInput } from '@workspace/api-client-react';
import { editionId, isAnalyticsTest } from './journey-context';
import { clearJourneyOutbox, deliverJourneyEvent, flushJourneyOutbox } from './journey-outbox';

export const journeyConsentKey = 'fivi-anonymous-analytics-consent-v5';
const browserKey = `guidainfiera-analytics-browser-v3-${editionId}`;
const sessionKey = `guidainfiera-analytics-session-v3-${editionId}`;
let searchContext: { text: string; id: string } | null = null;
let memorySession: { id: string; last: number } | null = null;
let lastEventTime = 0;
const uuid = () => crypto.randomUUID();
export function hasJourneyConsent() {
  try { return localStorage.getItem(journeyConsentKey) === 'accepted'; } catch { return false; }
}
function mayDeliver(event?: JourneyEventInput) {
  if (!hasJourneyConsent()) return false;
  try { return !event || (event.editionId === editionId && event.browserId === localStorage.getItem(browserKey)); } catch { return false; }
}
export function clearJourneyIdentity() {
  void clearJourneyOutbox();
  try {
    localStorage.removeItem(browserKey); sessionStorage.removeItem(sessionKey);
    localStorage.removeItem('guidainfiera-analytics-browser-v3');
    sessionStorage.removeItem('guidainfiera-analytics-session-v3');
  } catch { /* unavailable storage */ }
  searchContext = null; memorySession = null;
}
export function setJourneySearchContext(text: string) {
  const normalized = text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('it-IT').slice(0, 120);
  if (!hasJourneyConsent() || normalized.length < 2) { searchContext = null; return; }
  if (searchContext?.text !== normalized) searchContext = { text: normalized, id: uuid() };
}
function acquisitionSource() {
  const p = new URLSearchParams(location.search);
  const source = p.get('utm_source') ?? p.get('source');
  const campaign = p.get('utm_campaign');
  // Only explicit campaign tags, never full URLs/referrers, arbitrary query strings or account data.
  const safe = (s: string | null) => s && /^[a-zA-Z0-9_.-]{1,30}$/.test(s) ? s : null;
  return [safe(source), safe(campaign)].filter(Boolean).join('.') || 'direct_or_unknown';
}
type JourneyPayload = Omit<JourneyEventInput, 'eventId' | 'browserId' | 'sessionId' | 'consentVersion' | 'occurredAt' | 'editionId' | 'isTest' | 'origin'> & { origin?: JourneyEventInput['origin'] };
function currentOrigin(): JourneyEventInput['origin'] {
  if (location.pathname?.endsWith('/la-mia-fiera')) return 'personal_list';
  return searchContext ? 'search' : 'home';
}
export function resumeJourneyDelivery() { void flushJourneyOutbox(mayDeliver); }
export function sendJourneyEvent(payload: JourneyPayload): Promise<boolean> {
  if (!hasJourneyConsent()) return Promise.resolve(false);
  try {
    let browserId = localStorage.getItem(browserKey);
    if (!browserId) {
      browserId = uuid(); localStorage.setItem(browserKey, browserId);
      localStorage.removeItem('guidainfiera-analytics-browser-v3');
      sessionStorage.removeItem('guidainfiera-analytics-session-v3');
    }
    const stored = sessionStorage.getItem(sessionKey);
    let session = memorySession;
    if (!session && stored) {
      try { session = JSON.parse(stored); } catch { /* replace invalid state */ }
    }
    if (!session || !session.id || !Number.isFinite(session.last) || Date.now() - session.last > 30 * 60_000) {
      session = { id: uuid(), last: Date.now() };
    }
    session.last = Date.now(); memorySession = session;
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
    lastEventTime = Math.max(Date.now(), lastEventTime + 1);
    return deliverJourneyEvent({
      ...payload, eventId: uuid(), browserId, sessionId: session.id, consentVersion: '5',
      editionId, isTest: isAnalyticsTest(),
      origin: payload.origin ?? (payload.kind === 'favorite_reopen' ? 'favorites' : currentOrigin()),
      occurredAt: new Date(lastEventTime).toISOString(),
    }, mayDeliver);
  } catch { return Promise.resolve(false); /* no storage: app stays usable */ }
}
export function journeyFromUsage(event: AnalyticsEventInput, canonicalEntityId?: string) {
  if (!hasJourneyConsent()) return;
  if (event.metric === 'search_confirmed') {
    setJourneySearchContext(event.label ?? '');
    if (searchContext) sendJourneyEvent({
      kind: 'search', query: searchContext.text, queryId: searchContext.id, resultCount: event.resultCount,
      searchConfirmation: event.searchConfirmation,
    });
    return;
  }
  const entityKinds = ['producer_exposure', 'wine_exposure', 'producer_open', 'producer_favorite', 'producer_visited', 'wine_tasted'] as const;
  if (entityKinds.some(kind => kind === event.metric)) {
    sendJourneyEvent({
      kind: event.metric as typeof entityKinds[number], entityId: canonicalEntityId ?? event.dimensionKey,
      origin: event.origin,
      resultPosition: event.resultPosition, visibleRatio: event.visibleRatio, visibleMs: event.visibleMs,
      action: event.action === 'added' || event.action === 'removed' ? event.action : 'count',
      ...(searchContext ? { queryId: searchContext.id } : {}),
    });
  } else if (event.metric === 'producer_rating' || event.metric === 'wine_rating') {
    const rating = Number(event.action?.replace('rating-', ''));
    if (rating >= 1 && rating <= 5) sendJourneyEvent({ kind: event.metric, entityId: event.dimensionKey, rating });
  } else if (event.metric === 'app_open') sendJourneyEvent({ kind: 'app_open', source: acquisitionSource() });
  else if (event.metric === 'active_seconds') sendJourneyEvent({ kind: 'active_seconds', seconds: event.seconds });
}
