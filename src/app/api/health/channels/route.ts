import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { pageAccessToken, META_PAGE_ID } from '@/lib/lia-brain/meta-graph';

/**
 * Is anyone actually listening?
 *
 * On 11 December a guest called Kristi wrote to the Facebook page and nobody
 * was told. The code was right, the app was right, the webhook URL was right —
 * but the Page itself had no webhook fields subscribed, so Facebook never sent
 * the message anywhere. Nothing failed. Nothing errored. It was simply silent,
 * and silence looks exactly like a quiet week.
 *
 * That is the failure worth guarding against: not a crash, which announces
 * itself, but a switch that quietly goes back to off. This route asks Meta the
 * only question that matters — "if a customer writes right now, will you send
 * it to us?" — and the Watchtower asks it every hour.
 *
 * Auth: x-lia-key must match DESK_KEY or LIA_INTERNAL_KEY. It reveals how the
 * plumbing is configured, so it is not left open. Both are accepted because the
 * Watchtower on the server already holds one shared key and calls several of
 * our routes with it; making this route fussier than its neighbours bought
 * nothing and cost an evening of 401s.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GRAPH = 'https://graph.facebook.com/v21.0';

/** The fields that must be on the Page, or inbound Facebook messages vanish. */
const REQUIRED_PAGE_FIELDS = ['messages', 'feed'];

function same(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  if (x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

async function graph(path: string, token: string): Promise<{ ok: boolean; json: unknown; error?: string }> {
  try {
    const url = `${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { cache: 'no-store' });
    const json = (await res.json()) as { error?: { message?: string } };
    if (!res.ok || json?.error) {
      return { ok: false, json, error: json?.error?.message || `HTTP ${res.status}` };
    }
    return { ok: true, json };
  } catch (e) {
    return { ok: false, json: null, error: e instanceof Error ? e.message : 'request failed' };
  }
}

export async function GET(req: NextRequest) {
  const sent = req.headers.get('x-lia-key') || '';
  const allowed = [process.env.DESK_KEY, process.env.LIA_INTERNAL_KEY].filter(
    (k): k is string => Boolean(k),
  );
  if (!allowed.length || !allowed.some((k) => same(sent, k))) {
    return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  }

  const problems: string[] = [];
  const detail: Record<string, unknown> = {};

  /* ------------------------------------------------------------ Facebook */
  // The token Lia actually uses: the Page's own, traded for if production holds
  // a system-user token. Checking the configured one directly is what hid the
  // problem - it is a valid key, just not the Page's.
  const configuredToken = process.env.META_PAGE_ACCESS_TOKEN || '';
  const pageToken = await pageAccessToken();
  if (!pageToken) {
    problems.push('Facebook: no page token is configured, so nothing can be read or sent.');
  } else {
    // "me" is the Page the token belongs to, so this needs no page id.
    const who = await graph('me?fields=id,name', pageToken);
    if (!who.ok) {
      problems.push(`Facebook: the page token no longer works (${who.error}). Generate a new one.`);
    } else {
      const page = who.json as { id?: string; name?: string };
      detail.facebookPage = `${page.name ?? 'unknown'} (${page.id ?? '?'})`;
      detail.facebookTokenIsPageToken = pageToken === configuredToken;
      if (page.id !== META_PAGE_ID) {
        problems.push(
          `Facebook: the token answers as "${page.name ?? '?'}", not the Rene's Adventures Page, and could not be traded for the Page's token. Lia cannot reply on Messenger.`,
        );
      }

      const subs = await graph('me/subscribed_apps', pageToken);
      if (!subs.ok) {
        problems.push(`Facebook: could not read the page's webhook subscription (${subs.error}).`);
      } else {
        const rows = (subs.json as { data?: Array<{ subscribed_fields?: string[] }> }).data ?? [];
        const fields = rows.flatMap((r) => r.subscribed_fields ?? []);
        detail.facebookSubscribedFields = fields;
        if (rows.length === 0) {
          problems.push(
            'Facebook: the page is NOT subscribed to the app. Every message and comment is being dropped.',
          );
        } else {
          const missing = REQUIRED_PAGE_FIELDS.filter((f) => !fields.includes(f));
          if (missing.length) {
            problems.push(`Facebook: the page is missing webhook fields — ${missing.join(', ')}.`);
          }
        }
      }
    }
  }

  /* ------------------------------------------------------------ WhatsApp */
  const waToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  if (!waToken || !waPhoneId) {
    problems.push('WhatsApp: the token or phone number id is missing.');
  } else {
    const num = await graph(`${encodeURIComponent(waPhoneId)}?fields=display_phone_number,quality_rating`, waToken);
    if (!num.ok) {
      problems.push(`WhatsApp: the number could not be read (${num.error}).`);
    } else {
      const n = num.json as { display_phone_number?: string; quality_rating?: string };
      detail.whatsappNumber = n.display_phone_number ?? waPhoneId;
      detail.whatsappQuality = n.quality_rating ?? 'unknown';
      if (n.quality_rating && n.quality_rating.toUpperCase() === 'RED') {
        problems.push('WhatsApp: Meta has marked the number RED. Sending is about to be limited.');
      }
    }
  }

  /* --------------------------------------------- who hears about a lead */
  if (!(process.env.LIADESK_NOTIFY_PARTNER_IDS || '').trim()) {
    problems.push('Lia Desk: no one is on the notify list, so new leads will land silently.');
  }
  if (!(process.env.LIADESK_API_KEY || '').trim()) {
    problems.push('Lia Desk: no API key, so no lead can be written at all.');
  }

  /* ------------------------------------------------- switches, not faults */
  detail.switches = {
    facebookAndInstagramAutoReply: (process.env.LIA_SOCIAL_AUTOREPLY || 'off').toLowerCase(),
    whatsappAutoReply: (process.env.LIA_WHATSAPP_AUTOREPLY || 'off').toLowerCase(),
    notifying: process.env.LIADESK_NOTIFY_PARTNER_IDS || '',
  };

  return NextResponse.json({
    ok: problems.length === 0,
    checkedAt: new Date().toISOString(),
    problems,
    detail,
  });
}
