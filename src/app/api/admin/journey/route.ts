import { and, eq, gte } from 'drizzle-orm';
import { db, journeyEventsTable } from '@workspace/db';
import { GetAdminJourneyQueryParams, GetAdminJourneyResponse } from '@workspace/api-zod';
import { json, queryObject, requireAdmin } from '@/server/lib/http';
import { buildJourneyReport } from '@/server/lib/journey-report';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const parsed = GetAdminJourneyQueryParams.safeParse(queryObject(req));
  if (!parsed.success) return json({ error: 'Invalid period' }, 400);
  const days = parsed.data.days ?? 30;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());
  const since = new Date(`${today}T00:00:00Z`); since.setUTCDate(since.getUTCDate() - days + 1);
  // Rome is +1/+2: include the complete starting calendar day, not a rolling 24h window.
  const offset = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Rome', timeZoneName: 'shortOffset' }).formatToParts(since).find(p => p.type === 'timeZoneName')?.value === 'GMT+2' ? 2 : 1;
  since.setUTCHours(-offset);
  const rows = await db.select().from(journeyEventsTable).where(and(
    gte(journeyEventsTable.createdAt, since),
    eq(journeyEventsTable.editionId, parsed.data.edition ?? 'fivi-bologna-2026'),
    ...(parsed.data.includeTests === 'yes' ? [] : [eq(journeyEventsTable.isTest, false)]),
  ));
  return json(GetAdminJourneyResponse.parse(buildJourneyReport(rows)), 200, { 'Cache-Control': 'private, no-store' });
}
