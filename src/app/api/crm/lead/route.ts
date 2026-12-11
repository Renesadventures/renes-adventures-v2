import { NextRequest, NextResponse, after } from 'next/server';
import { createLead, LEAD_SOURCES, type LeadInput, type LeadSource } from '@/lib/liadesk';
import { draftAndAttach } from '@/lib/lia-brain/draft';
import { sendCapiEvent, metaCookies, capiConfigured } from '@/lib/analytics/meta-capi';
import { geoFromHeaders, describeGeo, localTimeFor } from '@/lib/analytics/geo';
import { sendTikTokEvent, tiktokCookies, tiktokConfigured } from '@/lib/analytics/tiktok-events';

/**
 * POST /api/crm/lead
 *
 * The single door every lead on the site walks through — booking enquiries,
 * brochure downloads, the AI concierge, WhatsApp. One door means one place to
 * fix things and one honest count of where business comes from.
 *
 * It always returns 200 to the browser when the submission itself was valid.
 * A visitor who filled in the form correctly should never see an error because
 * the back office is having a bad day; the failure is reported in the payload
 * and logged for us, not thrown at them.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_SOURCES: LeadSource[] = LEAD_SOURCES;

function clean(v: unknown, max = 500): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim().slice(0, max);
  return s.length ? s : undefined;
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid request' },
      { status: 400 },
    );
  }

  // Honeypot. Bots fill every field; a real person never sees this one.
  if (clean(body.company_website)) {
    return NextResponse.json({ ok: true, leadId: null });
  }

  const name = clean(body.name, 120);
  const email = clean(body.email, 180);
  const phone = clean(body.phone, 60);

  if (!name) {
    return NextResponse.json(
      { ok: false, error: 'Please tell us your name.' },
      { status: 400 },
    );
  }
  if (!email && !phone) {
    return NextResponse.json(
      { ok: false, error: 'Please leave an email or a phone number.' },
      { status: 400 },
    );
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'That email address does not look right.' },
      { status: 400 },
    );
  }

  const rawSource = clean(body.source, 40) as LeadSource | undefined;
  const source: LeadSource =
    rawSource && VALID_SOURCES.includes(rawSource) ? rawSource : 'Website';

  const guestsRaw = body.guests;
  const guests =
    typeof guestsRaw === 'number'
      ? guestsRaw
      : typeof guestsRaw === 'string' && guestsRaw.trim() !== ''
        ? Number(guestsRaw)
        : undefined;

  const input: LeadInput = {
    name,
    email,
    phone,
    interest: clean(body.interest, 160),
    message: clean(body.message, 4000),
    tripDate: clean(body.tripDate, 40),
    guests: Number.isFinite(guests) ? (guests as number) : undefined,
    source,
    extra: {
      page: clean(body.page, 300),
      referrer: req.headers.get('referer') || undefined,
      // Where they are and what time it is for them, worked out at the edge.
      // The IP itself is never read into the lead. "Amsterdam, Netherlands,
      // 09:12 their time" is the difference between a good first message and
      // waking someone at four in the morning.
      ...(() => {
        const geo = geoFromHeaders(req.headers);
        const where = describeGeo(geo);
        const when = localTimeFor(geo);
        return {
          Location: where,
          'Their local time when they wrote': when,
        };
      })(),
    },
  };

  const result = await createLead(input);

  if (!result.ok) {
    // Loud in the logs, quiet for the visitor. This is the line to watch if
    // leads ever stop appearing in the CRM.
    console.error('[crm/lead] Lia Desk rejected a lead:', result.error, {
      name: input.name,
      email: input.email,
      source: input.source,
    });
    return NextResponse.json({ ok: true, leadId: null, queued: false });
  }

  // Tell Meta and TikTok a real lead happened, from the server, with the
  // guest's hashed email and phone attached. This is the best-matched event the
  // site can produce — the browser pixels never see a verified email — and it
  // is what lets each platform find more people like the ones who actually
  // enquire. The browser sends its own copy with the same eventId, so each
  // platform keeps one. Both sends happen after the response, so a slow ad
  // platform can never make a guest wait on a form.
  const metaOn = capiConfigured();
  const tiktokOn = tiktokConfigured();
  if (metaOn || tiktokOn) {
    const cookie = req.headers.get('cookie');
    const eventId = typeof body.eventId === 'string' ? body.eventId : `lead-${result.leadId ?? Date.now()}`;
    const shared = {
      eventId,
      sourceUrl: clean(body.page, 300),
      email: input.email,
      phone: input.phone,
      clientIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
      userAgent: req.headers.get('user-agent') ?? undefined,
      contentName: input.interest,
    };
    after(async () => {
      if (metaOn) {
        const sent = await sendCapiEvent({
          name: 'Lead',
          firstName: input.name.split(' ')[0],
          ...shared,
          ...metaCookies(cookie),
        });
        if (!sent.ok) console.error('[crm/lead] Meta Conversions API rejected the lead event:', sent.error);
      }
      if (tiktokOn) {
        // TikTok calls a form fill SubmitForm; there is no 'Lead' event there.
        const sent = await sendTikTokEvent({
          name: 'SubmitForm',
          ...shared,
          ...tiktokCookies(cookie),
        });
        if (!sent.ok) console.error('[crm/lead] TikTok Events API rejected the lead event:', sent.error);
      }
    });
  }

  // Lia writes the reply and parks it on the lead as a draft. After the
  // response, so the visitor never waits on a model call, and never sent —
  // a person reads every draft before it goes anywhere.
  if (result.leadId) {
    const leadId = result.leadId;
    after(async () => {
      await draftAndAttach(leadId, {
        kind: 'form',
        name: input.name,
        email: input.email,
        body: input.message || `Enquiry about: ${input.interest || 'a charter'}`,
        facts: {
          'Interested in': input.interest,
          'Requested date': input.tripDate,
          Guests: input.guests,
          Phone: input.phone,
          'Came from': input.source,
          Page: (input.extra as Record<string, unknown> | undefined)?.page,
        },
      });
    });
  }

  return NextResponse.json({
    ok: true,
    leadId: result.leadId,
    existing: result.existing ?? false,
  });
}

/** GET is a health probe, used by the dashboard. */
export async function GET() {
  const { liadeskStatus } = await import('@/lib/liadesk');
  const status = await liadeskStatus();
  return NextResponse.json(status, { status: status.ok ? 200 : 503 });
}
