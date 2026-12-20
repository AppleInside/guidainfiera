import { getAuthUser } from '@/server/supabase';
import { and, eq, sql } from 'drizzle-orm';
import { db, personalProfilesTable } from '@workspace/db';
import { UpdatePersonalProfileBody } from '@workspace/api-zod';
import { json, readJson, requireSameOrigin } from '@/server/lib/http';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'private, no-store' };
const empty = () => ({ visited: [], favorites: [], tasted: [], tastedRatings: {}, producerRatings: {} });

async function currentUser() {
  const user = await getAuthUser();
  return user?.id ?? null;
}
async function ensureProfile(userId: string) {
  await db.insert(personalProfilesTable).values({ userId, state: empty() }).onConflictDoNothing();
}
const unauthorized = () => json({ error: 'Accesso richiesto' }, 401, noStore);

export async function GET() {
  const userId = await currentUser();
  if (!userId) return unauthorized();
  await ensureProfile(userId);
  const [row] = await db.select().from(personalProfilesTable).where(eq(personalProfilesTable.userId, userId));
  return json({ version: row.version, state: row.state }, 200, noStore);
}

export async function PUT(req: Request) {
  const userId = await currentUser();
  if (!userId) return unauthorized();
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const read = await readJson(req, 512 * 1024);
  if (!read.ok) return read.res;
  const parsed = UpdatePersonalProfileBody.safeParse(read.body);
  if (!parsed.success || JSON.stringify(read.body).length > 500000) {
    return json({ error: 'Elenco non valido o troppo grande' }, 400, noStore);
  }
  await ensureProfile(userId);
  const [row] = await db.update(personalProfilesTable).set({
    state: parsed.data.state,
    version: sql`${personalProfilesTable.version} + 1`,
    updatedAt: new Date(),
  }).where(and(eq(personalProfilesTable.userId, userId), eq(personalProfilesTable.version, parsed.data.version))).returning();
  if (!row) return json({ error: 'Il profilo è cambiato su un altro dispositivo' }, 409, noStore);
  return json({ version: row.version, state: row.state }, 200, noStore);
}

export async function DELETE(req: Request) {
  const userId = await currentUser();
  if (!userId) return unauthorized();
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  await ensureProfile(userId);
  const [row] = await db.update(personalProfilesTable).set({
    state: empty(), version: sql`${personalProfilesTable.version} + 1`, updatedAt: new Date(),
  }).where(eq(personalProfilesTable.userId, userId)).returning();
  return json({ version: row.version, state: row.state }, 200, noStore);
}
