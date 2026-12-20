import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db, analyticsDailyTable, type InsertAnalyticsDaily } from '@workspace/db';
import { RecordAnalyticsEventBody } from '@workspace/api-zod';
import { publishEvent } from '@/server/lib/mqtt';
import { json, readJson } from '@/server/lib/http';
import { dayInRome } from '@/server/lib/analytics-shared';

const metrics = new Set([
  'app_open', 'search_mode', 'region_selected', 'producer_visited', 'producer_favorite', 'wine_tasted',
  'feedback_useful', 'feedback_not_useful', 'feedback_rating', 'producer_search', 'wine_search',
  'producer_rating', 'wine_rating', 'share', 'active_seconds', 'search_query', 'search_confirmed',
  'producer_direct_search', 'producer_open', 'producer_exposure', 'wine_exposure',
]);
const actions = new Set(['count', 'added', 'removed', 'rating-1', 'rating-2', 'rating-3', 'rating-4', 'rating-5']);
const ratingMetrics = new Set(['producer_rating', 'wine_rating']);

export async function POST(req: Request) {
  const read = await readJson(req);
  if (!read.ok) return read.res;
  const parsed = RecordAnalyticsEventBody.safeParse(read.body);
  if (!parsed.success || !metrics.has(parsed.data?.metric ?? '') || !actions.has(parsed.data?.action ?? 'count')) {
    return json({ error: 'Invalid analytics event' }, 400);
  }
  const data = parsed.data;
  if (['producer_direct_search', 'producer_open', 'producer_exposure', 'wine_exposure'].includes(data.metric) &&
      (!data.dimensionKey || !data.label?.trim() || (data.action ?? 'count') !== 'count')) {
    return json({ error: 'Invalid producer interest event' }, 400);
  }
  const isSearch = ['search_query', 'search_confirmed'].includes(data.metric);
  const searchText = isSearch
    ? (data.label ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('it-IT')
    : '';
  if (
    (isSearch && (
      searchText.length < 2 || /[\u0000-\u001f\u007f]/u.test(searchText)
      || data.resultCount === undefined || data.dimensionKey !== undefined
      || (data.action ?? 'count') !== 'count'
    ))
    || (!isSearch && data.resultCount !== undefined)
    || (data.metric === 'search_confirmed' && !data.searchConfirmation)
    || (data.metric !== 'search_confirmed' && data.searchConfirmation !== undefined)
  ) {
    return json({ error: 'Invalid search query event' }, 400);
  }
  if (
    (data.metric === 'active_seconds' && (!data.seconds || data.dimensionKey || data.label))
    || (data.metric !== 'active_seconds' && data.seconds !== undefined)
    || (data.metric === 'share' && !['app_whatsapp', 'app_qr', 'visited_whatsapp', 'favorites_whatsapp', 'tasted_whatsapp'].includes(data.dimensionKey ?? ''))
    || (['share', 'active_seconds', 'app_open'].includes(data.metric) && (data.action ?? 'count') !== 'count')
  ) {
    return json({ error: 'Invalid usage event' }, 400);
  }
  if (data.metric === 'producer_search' || data.metric === 'wine_search') {
    return json({ error: 'Search impressions must use the search-results endpoint' }, 400);
  }
  if (data.metric === 'feedback_rating' && (!/^rating-[1-5]$/.test(data.dimensionKey ?? '') || (data.action ?? 'count') !== 'count')) {
    return json({ error: 'Invalid feedback rating' }, 400);
  }
  if (ratingMetrics.has(data.metric) && (
    !/^rating-[1-5]$/.test(data.action ?? '')
    || !data.dimensionKey
    || !data.label
  )) {
    return json({ error: 'Invalid entity rating' }, 400);
  }
  if (!ratingMetrics.has(data.metric) && data.metric !== 'feedback_rating' && (data.action ?? 'count').startsWith('rating-')) {
    return json({ error: 'Invalid analytics action' }, 400);
  }
  const now = new Date();
  const day = dayInRome(now);
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(now);
  const dimensionKey = isSearch
    ? createHash('sha256').update(searchText).digest('hex')
    : data.dimensionKey ?? '';
  const label = isSearch ? searchText : data.label ?? '';
  const action = isSearch
    ? (data.resultCount === 0 ? 'no_results' : 'count')
    : data.action ?? 'count';
  const count = data.metric === 'active_seconds' ? data.seconds! : 1;
  const values: InsertAnalyticsDaily[] = [{ day, metric: data.metric, dimensionKey, label, action, count }];
  // Server-owned hour buckets contain no identifiers or visitor histories.
  if (!['active_seconds', 'producer_exposure', 'wine_exposure'].includes(data.metric)) {
    values.push({ day, metric: data.metric === 'app_open' ? 'hourly_open' : 'hourly_activity', dimensionKey: hour, label: '', action: 'count', count: 1 });
  }
  const [row] = await db.insert(analyticsDailyTable).values(values)
    .onConflictDoUpdate({ target: [analyticsDailyTable.day, analyticsDailyTable.metric, analyticsDailyTable.dimensionKey, analyticsDailyTable.label, analyticsDailyTable.action], set: { count: sql`${analyticsDailyTable.count} + excluded.count` } }).returning();
  publishEvent({ day, metric: row.metric, dimensionKey: row.dimensionKey, label: row.label, action: row.action, count: row.count });
  return json({ accepted: true }, 202);
}
