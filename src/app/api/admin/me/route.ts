import { json, requireAdmin } from '@/server/lib/http';

export const dynamic = 'force-dynamic';

/** Tells the client whether to show the admin entry. Access to the data stays checked on every admin route. */
export async function GET() {
  const denied = await requireAdmin();
  return json({ admin: denied === null }, 200, { 'Cache-Control': 'private, no-store' });
}
