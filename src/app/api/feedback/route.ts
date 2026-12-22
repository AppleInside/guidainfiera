import { db, feedbackMessagesTable } from '@workspace/db';
import { json, readJson } from '@/server/lib/http';
import { logger } from '@/server/lib/logger';

export const dynamic = 'force-dynamic';

const FEEDBACK_MIN_LENGTH = 3;
const FEEDBACK_MAX_LENGTH = 1000;

// Light per-instance throttle against floods: at most 5 messages every 10 minutes per address.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recent = new Map<string, number[]>();

function throttled(req: Request): boolean {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    recent.set(ip, hits);
    return true;
  }
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return false;
}

/**
 * Accept only requests made by the app's own pages. Browsers set Sec-Fetch-Site themselves (scripts cannot
 * forge it); the Origin/Host comparison is the fallback for older browsers. Behind Vercel and a custom
 * domain the host can arrive in x-forwarded-host as a list, so every candidate is checked.
 */
function fromOwnPage(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site === 'same-origin') return true;
  if (site === 'cross-site') return false;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  let originHost: string;
  try { originHost = new URL(origin).host.toLowerCase(); } catch { return false; }
  const hosts = [req.headers.get('x-forwarded-host'), req.headers.get('host')]
    .flatMap((h) => (h ?? '').split(','))
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return hosts.includes(originHost);
}

export async function POST(req: Request) {
  if (!fromOwnPage(req)) {
    logger.warn({
      origin: req.headers.get('origin'),
      host: req.headers.get('host'),
      forwardedHost: req.headers.get('x-forwarded-host'),
      secFetchSite: req.headers.get('sec-fetch-site'),
    }, 'Feedback rejected: request not from the app');
    return json({ error: 'Forbidden' }, 403);
  }
  const read = await readJson(req, 8 * 1024);
  if (!read.ok) return read.res;
  const raw = (read.body as { message?: unknown })?.message;
  if (typeof raw !== 'string') return json({ error: 'Invalid message' }, 400);
  // Keep line breaks, drop other control characters, collapse runs of blank lines.
  const message = raw.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/gu, '')
    .replace(/\n{3,}/g, '\n\n').trim();
  if (message.length < FEEDBACK_MIN_LENGTH || message.length > FEEDBACK_MAX_LENGTH) {
    return json({ error: 'Invalid message' }, 400);
  }
  if (throttled(req)) return json({ error: 'Too many messages' }, 429);
  try {
    await db.insert(feedbackMessagesTable).values({ message });
  } catch (error) {
    logger.error({ err: error instanceof Error ? error.message : String(error) }, 'Feedback not saved');
    return json({ error: 'Not saved' }, 500);
  }
  return json({ ok: true }, 201);
}
