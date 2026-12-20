import { NextRequest, NextResponse } from 'next/server';

/**
 * renesadventures.tours/card — the fixed short link printed on every NFC card and QR code.
 * Sends the guest to Rene's hologram card and keeps ?ref= (which card or partner it came from),
 * so the card's address can change later without reprinting anything.
 */
export function GET(req: NextRequest) {
  const base = process.env.CARD_URL || 'https://card.renesadventures.tours/';
  const ref = (req.nextUrl.searchParams.get('ref') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const to = new URL(base);
  if (ref) to.searchParams.set('ref', ref);
  return NextResponse.redirect(to, 307);
}
