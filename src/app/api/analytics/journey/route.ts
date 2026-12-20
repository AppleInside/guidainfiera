import { createHash } from 'node:crypto';
import { lt } from 'drizzle-orm';
import { db, journeyEventsTable } from '@workspace/db';
import { RecordJourneyEventBody } from '@workspace/api-zod';
import { json, readJson, requireSameOrigin } from '@/server/lib/http';
import { canonicalId, entityId, normalize, producerById, wineById } from '@/server/lib/journey-catalog';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
let lastPrune = 0;

export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const read = await readJson(req, 2 * 1024 * 1024);
  if (!read.ok) return read.res;
  const parsed = RecordJourneyEventBody.safeParse(read.body);
  if (!parsed.success) return json({ error: 'Invalid journey event' }, 400);
  const d = parsed.data;
  const occurredAt = new Date(d.occurredAt);
  const receivedAt = new Date();
  // Preserve actual interaction order despite concurrent network requests.
  // Arbitrary historical/future timestamps are not accepted.
  if (!Number.isFinite(occurredAt.getTime()) || occurredAt.getTime() > receivedAt.getTime() + 5 * 60_000
    || occurredAt.getTime() < receivedAt.getTime() - 7 * 86_400_000) {
    return json({ error: 'Invalid event time' }, 400);
  }
  const entity = d.entityId ? canonicalId(d.entityId) : null;
  const producerKinds = ['producer_exposure', 'producer_open', 'producer_favorite', 'producer_visited', 'website_click', 'favorite_reopen', 'contact_interest', 'producer_rating'];
  const wineKinds = ['wine_exposure', 'wine_tasted', 'wine_rating'];
  const ratingKind = ['producer_rating', 'wine_rating'].includes(d.kind);
  const actionKinds = ['producer_favorite', 'producer_visited', 'wine_tasted'];
  const exposure = ['producer_exposure', 'wine_exposure'].includes(d.kind);
  if ((producerKinds.includes(d.kind) && (!entity || !producerById.has(entity)))
    || (wineKinds.includes(d.kind) && (!entity || !wineById.has(entity)))
    || (actionKinds.includes(d.kind) && !['added', 'removed'].includes(d.action ?? ''))
    || (!actionKinds.includes(d.kind) && d.action && d.action !== 'count')
    || (d.kind === 'search' && (!d.query || d.query.trim().length < 2 || !d.queryId || d.resultCount === undefined || !d.searchConfirmation))
    || (d.kind !== 'search' && d.searchConfirmation !== undefined)
    || (d.kind !== 'search' && (d.query !== undefined || d.resultCount !== undefined))
    || (d.kind === 'active_seconds' && d.seconds === undefined)
    || (d.kind !== 'active_seconds' && d.seconds !== undefined)
    || (d.kind === 'profile' && !d.role && !d.attendance)
    || (d.kind !== 'profile' && (d.role || d.attendance))
    || (d.kind === 'experience' && (!d.feedbackCategory || !d.rating))
    || (d.kind !== 'experience' && d.feedbackCategory)
    || (ratingKind && !d.rating)
    || (d.kind !== 'experience' && !ratingKind && d.rating !== undefined)
    || (d.kind === 'state_snapshot' && (!d.state || d.entityId))
    || (d.kind !== 'state_snapshot' && d.state)
    || (d.kind !== 'app_open' && d.source)
    || (exposure && (d.resultPosition === undefined || d.visibleRatio === undefined || d.visibleMs === undefined))
    || (!exposure && (d.visibleRatio !== undefined || d.visibleMs !== undefined))
    || (d.resultPosition !== undefined && !producerKinds.includes(d.kind) && !wineKinds.includes(d.kind))) {
    return json({ error: 'Inconsistent journey event' }, 400);
  }
  const wine = entity ? wineById.get(entity) : undefined;
  const producerId = wine ? entityId(normalize(wine.producer)) : entity && producerById.has(entity) ? entity : null;
  const producer = producerId ? producerById.get(producerId) : undefined;
  const location = wine ?? producer;
  const standId = location?.pavilion && location.aisle && location.stand
    ? `stand-${hash(JSON.stringify([d.editionId, location.pavilion, location.aisle, location.stand])).slice(0, 32)}` : null;
  // A full observed baseline is not an addition history; older saved items have unknown action dates.
  const state = d.state ? {
    favorites: [...new Set(d.state.favorites.filter(id => producerById.has(id)))],
    visited: [...new Set(d.state.visited.filter(id => producerById.has(id)))],
    tasted: [...new Set(d.state.tasted.filter(id => wineById.has(id)))],
    producerRatings: [...new Map(d.state.producerRatings.filter(r => producerById.has(r.entityId)).map(r => [r.entityId, r])).values()],
    wineRatings: [...new Map(d.state.wineRatings.filter(r => wineById.has(r.entityId)).map(r => [r.entityId, r])).values()],
  } : undefined;
  await db.insert(journeyEventsTable).values({
    eventId: d.eventId, browserId: hash(`${d.editionId}:${d.browserId}`),
    sessionId: hash(`${d.editionId}:${d.sessionId}`), createdAt: occurredAt, receivedAt,
    editionId: d.editionId, producerId, wineId: wine ? entity : null, standId,
    origin: d.origin, isTest: d.isTest, resultPosition: d.resultPosition,
    visibleRatio: d.visibleRatio, visibleMs: d.visibleMs,
    kind: d.kind, action: d.action ?? 'count', entityId: entity, queryId: d.queryId,
    query: d.query?.normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('it-IT'),
    searchConfirmation: d.searchConfirmation, state,
    resultCount: d.resultCount, seconds: d.seconds, source: d.source, role: d.role,
    attendance: d.attendance, feedbackCategory: d.feedbackCategory, rating: d.rating,
  }).onConflictDoNothing();
  // Bounded retention for linked histories, never for the separate legacy aggregates.
  if (Date.now() - lastPrune > 86_400_000) {
    lastPrune = Date.now();
    await db.delete(journeyEventsTable).where(lt(journeyEventsTable.createdAt, new Date(Date.now() - 180 * 86_400_000)));
  }
  return json({ accepted: true }, 202);
}
