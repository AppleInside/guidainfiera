import 'server-only';
import { getAuthUser } from '@/server/supabase';
import { NextResponse } from 'next/server';
import { logger } from './logger';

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
  const expected = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!expected) return json({ error: 'Forbidden' }, 403, noStore);
  // Email uguale e verificata (conferma via email oppure login Google).
  const isAllowed = user.email?.trim().toLowerCase() === expected && Boolean(user.email_confirmed_at);
  if (!isAllowed) return json({ error: 'Forbidden' }, 403, noStore);
  return null;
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
