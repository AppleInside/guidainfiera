import { sql } from 'drizzle-orm';
import { db, analyticsDailyTable } from '@workspace/db';
import { RecordSearchResultsBody } from '@workspace/api-zod';
import { publishEvent } from '@/server/lib/mqtt';
import { json, readJson } from '@/server/lib/http';
import { dayInRome } from '@/server/lib/analytics-shared';

export async function POST(req: Request) {
  const read = await readJson(req);
  if (!read.ok) return read.res;
  const parsed = RecordSearchResultsBody.safeParse(read.body);
  if (!parsed.success) return json({ error: 'Invalid search results' }, 400);

  const day = dayInRome(new Date());
  const values = [
    ...parsed.data.producers.map((entity) => ({
      day, metric: 'producer_search', dimensionKey: entity.dimensionKey, label: entity.label, action: 'count', count: 1,
    })),
    ...parsed.data.wines.map((entity) => ({
      day, metric: 'wine_search', dimensionKey: entity.dimensionKey, label: entity.label, action: 'count', count: 1,
    })),
  ];
  const uniqueValues = [...new Map(
    values.map((value) => [`${value.metric}|${value.dimensionKey}`, value]),
  ).values()];

  if (uniqueValues.length > 0) {
    const rows = await db.insert(analyticsDailyTable).values(uniqueValues)
      .onConflictDoUpdate({
        target: [analyticsDailyTable.day, analyticsDailyTable.metric, analyticsDailyTable.dimensionKey, analyticsDailyTable.label, analyticsDailyTable.action],
        set: { count: sql`${analyticsDailyTable.count} + 1` },
      })
      .returning();
    rows.forEach((row) => publishEvent({
      day: row.day, metric: row.metric, dimensionKey: row.dimensionKey, label: row.label, action: row.action, count: row.count,
    }));
  }
  return json({ accepted: true }, 202);
}
