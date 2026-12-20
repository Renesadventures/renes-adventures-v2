/**
 * Rene's hologram card (card.renesadventures.tours) — shared guards for /api/card/*.
 *
 * - CORS: only the card's own addresses may call these routes.
 * - Off switch WITHOUT a redeploy: set the Upstash key `card:off` to "1" (talking stops,
 *   the card keeps its WhatsApp / booking buttons). Env CARD_TALK=off also works (needs redeploy).
 * - Cost guard: per IP and per visit limits, kept in Upstash when configured, else in memory.
 */
import { Redis } from '@upstash/redis';

const ORIGINS = [
  'https://card.renesadventures.tours',
  'https://renes-card.pages.dev',
  'http://localhost:8765',
];

export function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin') || '';
  const ok = ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.renes-card\.pages\.dev$/.test(o);
  return ok
    ? {
        'access-control-allow-origin': o,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
        vary: 'origin',
      }
    : {};
}

let redis: Redis | null | undefined;
function kv(): Redis | null {
  if (redis !== undefined) return redis;
  try {
    redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? Redis.fromEnv() : null;
  } catch {
    redis = null;
  }
  return redis;
}

export async function talkingOff(): Promise<boolean> {
  if ((process.env.CARD_TALK || '').toLowerCase() === 'off') return true;
  const r = kv();
  if (!r) return false;
  try {
    return String((await r.get('card:off')) ?? '') === '1';
  } catch {
    return false;
  }
}

const mem = new Map<string, { n: number; until: number }>();
/** true = over the limit. `limit` calls per `windowSec` for this key. */
export async function overLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const r = kv();
  if (r) {
    try {
      const k = `card:rl:${key}`;
      const n = await r.incr(k);
      if (n === 1) await r.expire(k, windowSec);
      return n > limit;
    } catch {
      /* fall through to memory */
    }
  }
  const now = Date.now();
  const e = mem.get(key);
  if (!e || e.until < now) {
    mem.set(key, { n: 1, until: now + windowSec * 1000 });
    if (mem.size > 5000) mem.clear();
    return false;
  }
  e.n += 1;
  return e.n > limit;
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
}

/** A visit id the card makes once per page load (random, no personal data). */
export function visitId(v: unknown): string {
  return typeof v === 'string' && /^[a-z0-9-]{8,40}$/i.test(v) ? v : 'none';
}
