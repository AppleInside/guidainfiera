import { db, feedbackMessagesTable } from '@workspace/db';
import { json, readJson, requireSameOrigin } from '@/server/lib/http';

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

export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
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
  await db.insert(feedbackMessagesTable).values({ message });
  return json({ ok: true }, 201);
}
