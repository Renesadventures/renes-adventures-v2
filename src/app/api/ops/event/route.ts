import { NextRequest, NextResponse, after } from 'next/server';
import { attributionFromCookieHeader } from '@/lib/attribution';
import { logOpsEvent, type OpsKind } from '@/lib/liadesk';
import { geoFromHeaders, describeGeo } from '@/lib/analytics/geo';

/**
 * POST /api/ops/event
 *
 * The browser's half of the funnel, written into Lia Desk (Ops > Activity).
 * Attribution comes from the visitor's first-party cookies, not the body.
 * Those cookies can be faked by a determined person, so the endpoint is kept
 * harmless: a fixed list of kinds, one record per session (or per minute),
 * a per-IP rate limit, and beacons can never create new campaign names in
 * Lia Desk; they only match ones that already exist.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED: Record<string, { kind: OpsKind; oncePer: 'session' | 'minute' | 'ref'; note?: string }> = {
  visit: { kind: 'visit', oncePer: 'session' },
  chat_opened: { kind: 'chat_opened', oncePer: 'session' },
  chat_message: { kind: 'chat_message', oncePer: 'minute' },
  chat_handoff: { kind: 'chat_handoff', oncePer: 'session' },
  whatsapp_click: { kind: 'whatsapp_click', oncePer: 'minute' },
  phone_click: { kind: 'phone_click', oncePer: 'minute' },
  booking_started: { kind: 'booking_started', oncePer: 'session' },
  // The guest landing on the confirmation page after paying. Recorded as
  // 'other', NOT 'payment_succeeded': the Stripe webhook owns that kind, keyed
  // on the Stripe session id, and it is the only source that knows the real
  // amount. If this public endpoint could write 'payment_succeeded' it would
  // either steal the webhook's idempotency key — so the lead never gets marked
  // paid — or add a second row and double every paid count on /ops. Keyed on
  // the Stripe session id so a refresh or a second device writes once.
  purchase: { kind: 'other', oncePer: 'ref', note: 'Booking confirmed on the website' },
  // The whole path through the site with seconds on each page, sent when a
  // page is hidden or closed. Capped at one row a minute per session; the most
  // recent row for a session is the fullest one, so a report reads the last.
  journey: { kind: 'other', oncePer: 'minute', note: 'Visit path' },
};

/** Simple per-instance limit: 30 beacons per IP per minute. */
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > 30;
}

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|bingpreview/i;

export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  if (BOT.test(ua)) return NextResponse.json({ ok: true, skipped: 'bot' });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (limited(ip)) return NextResponse.json({ ok: true, skipped: 'rate' });

  let body: { kind?: string; page?: string; item?: string; value?: number; ref?: string; path?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const rule = body.kind ? ALLOWED[body.kind] : undefined;
  if (!rule) return NextResponse.json({ ok: false, error: 'unknown kind' }, { status: 400 });

  const attribution = attributionFromCookieHeader(req.headers.get('cookie'));
  // No visitor cookie = cookies blocked or a script; nothing trustworthy to record.
  if (!attribution.visitorId) return NextResponse.json({ ok: true, skipped: 'no visitor' });

  const sid = attribution.sessionId || attribution.visitorId;
  const minute = new Date().toISOString().slice(0, 16);
  const ref = typeof body.ref === 'string' ? body.ref.slice(0, 180) : undefined;
  const externalRef =
    rule.oncePer === 'session' ? `${sid}`
    : rule.oncePer === 'minute' ? `${sid}:${minute}`
    : ref ? `web:${ref}`
    : `${sid}`;

  const page = typeof body.page === 'string' ? body.page.slice(0, 200) : undefined;
  const item = typeof body.item === 'string' ? body.item.slice(0, 120) : undefined;
  const t = attribution.last || attribution.first;

  // Where they are, worked out at the edge from headers Vercel already set.
  // The IP itself is never read into the record — only the country, region,
  // city and timezone, which is what anyone actually wants to know.
  const geo = geoFromHeaders(req.headers);
  const where = describeGeo(geo);

  // The visit path: [{ p: '/tours/blue-hole', s: 42 }, ...] in order, seconds
  // on each. Trimmed hard, because this is a public endpoint.
  const path = Array.isArray(body.path)
    ? (body.path as unknown[])
        .slice(0, 40)
        .map((row) => {
          const r = row as { p?: unknown; s?: unknown };
          const pg = typeof r?.p === 'string' ? r.p.slice(0, 120) : undefined;
          const sec = typeof r?.s === 'number' && Number.isFinite(r.s)
            ? Math.max(0, Math.min(7200, Math.round(r.s)))
            : undefined;
          return pg ? { p: pg, s: sec ?? 0 } : undefined;
        })
        .filter(Boolean)
    : undefined;

  const dwell = path?.length
    ? (path as { s: number }[]).reduce((n, r) => n + r.s, 0)
    : undefined;

  // Answer the browser at once; write to Lia Desk after the response.
  after(async () => {
    const res = await logOpsEvent({
      kind: rule.kind,
      channel: 'website',
      summary:
        [
          rule.note,
          item,
          path?.length ? `${path.length} page${path.length === 1 ? '' : 's'}` : undefined,
          typeof dwell === 'number' && dwell > 0 ? `${Math.round(dwell / 60) || 1} min on site` : undefined,
          where ? `from ${where}` : undefined,
          t ? `via ${t.source}` : undefined,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      page,
      value: typeof body.value === 'number' ? body.value : undefined,
      externalRef,
      attribution,
      payload: geo || path ? { geo, path, dwellSeconds: dwell } : undefined,
    });
    if (!res.ok && !/already recorded/i.test(res.error || '')) {
      console.error('[ops/event] Lia Desk rejected', rule.kind, res.error);
    }
  });

  return NextResponse.json({ ok: true });
}
