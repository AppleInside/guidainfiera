import { gte } from 'drizzle-orm';
import { db, analyticsDailyTable, journeyEventsTable } from '@workspace/db';
import { GetAdminAnalyticsQueryParams, GetAdminAnalyticsResponse, ResetAdminAnalyticsBody } from '@workspace/api-zod';
import { json, queryObject, readJson, requireAdmin, requireSameOrigin } from '@/server/lib/http';
import { dayInRome } from '@/server/lib/analytics-shared';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const parsed = GetAdminAnalyticsQueryParams.safeParse(queryObject(req));
  if (!parsed.success) return json({ error: 'Invalid days' }, 400);
  const [year, month, day] = dayInRome(new Date()).split('-').map(Number);
  const since = new Date(Date.UTC(year, month - 1, day - ((parsed.data.days ?? 30) - 1))).toISOString().slice(0, 10);
  const rows = await db.select().from(analyticsDailyTable).where(gte(analyticsDailyTable.day, since));
  const response = { rows };
  GetAdminAnalyticsResponse.parse(response);
  return json(response, 200, { 'Cache-Control': 'private, no-store' });
}

export async function DELETE(req: Request) {
  const denied = (await requireAdmin()) ?? requireSameOrigin(req);
  if (denied) return denied;
  const read = await readJson(req);
  if (!read.ok) return read.res;
  if (!ResetAdminAnalyticsBody.safeParse(read.body).success) {
    return json({ error: 'Explicit confirmation required' }, 400);
  }
  // Only aggregate statistics: never touch catalogue, configuration or local lists.
  await db.transaction(async (tx) => {
    await tx.delete(analyticsDailyTable);
    await tx.delete(journeyEventsTable);
  });
  return json({ accepted: true });
}
