import 'server-only';
import { getAuthUser } from '@/server/supabase';
import { NextResponse } from 'next/server';
import { logger } from './logger';
import { eq } from 'drizzle-orm';
import { adminUsersTable, db } from '@workspace/db';

export const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  NextResponse.json(body, { status, headers });

const noStore = { 'Cache-Control': 'private, no-store' };

/** Equivalente di requireAdmin (Express): null = autorizzato, altrimenti la risposta d'errore. */
export async function requireAdmin(): Promise<NextResponse | null> {
  let user;
  try {
    user = await getAuthUser();
  } catch {
    logger.warn('Admin identity verification failed');
    return json({ error: 'Authorization unavailable' }, 503, noStore);
  }
  if (!user) return json({ error: 'Unauthorized' }, 401, noStore);
  // Email verificata (conferma via email oppure login Google), poi ADMIN_EMAIL o tabella admin_users.
  const email = user.email?.trim().toLowerCase();
  if (!email || !user.email_confirmed_at) return json({ error: 'Forbidden' }, 403, noStore);
  if (email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) return null;
  try {
    const [row] = await db.select({ email: adminUsersTable.email }).from(adminUsersTable)
      .where(eq(adminUsersTable.email, email)).limit(1);
    if (row) return null;
  } catch (error) {
    logger.warn({ err: error instanceof Error ? error.message : String(error) }, 'Admin list unavailable');
  }
  return json({ error: 'Forbidden' }, 403, noStore);
}

/** Equivalente di requireSameOrigin (Express). */
export function requireSameOrigin(req: Request): NextResponse | null {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) return json({ error: 'Forbidden' }, 403);
  try {
    if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) return json({ error: 'Forbidden' }, 403);
  } catch {
    return json({ error: 'Forbidden' }, 403);
  }
  return null;
}

/** Legge il body JSON rispettando un limite di dimensione (come express.json({ limit })). */
export async function readJson(req: Request, limitBytes = 100 * 1024): Promise<{ ok: true; body: unknown } | { ok: false; res: NextResponse }> {
  const text = await req.text();
  if (Buffer.byteLength(text) > limitBytes) return { ok: false, res: json({ error: 'Payload too large' }, 413) };
  if (!text) return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, res: json({ error: 'Invalid JSON' }, 400) };
  }
}

export const queryObject = (req: Request) => Object.fromEntries(new URL(req.url).searchParams.entries());
