import { desc } from 'drizzle-orm';
import { db, feedbackMessagesTable } from '@workspace/db';
import { json, requireAdmin } from '@/server/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const rows = await db.select().from(feedbackMessagesTable).orderBy(desc(feedbackMessagesTable.createdAt)).limit(500);
  return json(
    { messages: rows.map((r) => ({ id: r.id, message: r.message, createdAt: r.createdAt.toISOString() })) },
    200,
    { 'Cache-Control': 'private, no-store' },
  );
}
