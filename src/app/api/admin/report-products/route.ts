import { and, eq, gte } from 'drizzle-orm';
import { db, journeyEventsTable } from '@workspace/db';
import { GetAdminReportProductsResponse } from '@workspace/api-zod';
import { json, requireAdmin } from '@/server/lib/http';
import { buildReportProducts } from '@/server/lib/report-products';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const rows = await db.select().from(journeyEventsTable).where(and(
    eq(journeyEventsTable.editionId, 'fivi-bologna-2026'),
    eq(journeyEventsTable.isTest, false),
    gte(journeyEventsTable.createdAt, new Date(Date.now() - 180 * 86_400_000)),
  ));
  return json(GetAdminReportProductsResponse.parse(buildReportProducts(rows)), 200, { 'Cache-Control': 'private, no-store' });
}
