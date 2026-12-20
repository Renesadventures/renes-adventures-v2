import { NextRequest, NextResponse } from 'next/server';
import { cors, overLimit, clientIp } from '@/lib/card/guard';

/**
 * POST /api/card/event — counts taps on the card (WhatsApp, book, save contact, scene, link).
 * A WhatsApp tap is a click, not a lead: the lead is made when the guest's message arrives.
 * Body: { e: string, ref?: string }. Logged only; nothing personal is stored.
 */
export const runtime = 'nodejs';
const ALLOWED = new Set(['open', 'whatsapp', 'book', 'save', 'talk', 'scene', 'link', 'privacy']);

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  const h = cors(req);
  try {
    if (await overLimit(`ev:${clientIp(req)}`, 120, 600)) return new NextResponse(null, { status: 204, headers: h });
    const b = (await req.json()) as { e?: string; ref?: string; d?: string };
    if (b?.e && ALLOWED.has(b.e)) {
      console.log('[card-event]', {
        e: b.e,
        ref: typeof b.ref === 'string' ? b.ref.slice(0, 40) : undefined,
        d: typeof b.d === 'string' ? b.d.slice(0, 40) : undefined,
      });
    }
  } catch {
    /* ignore */
  }
  return new NextResponse(null, { status: 204, headers: h });
}
