import { NextRequest, NextResponse } from 'next/server';

/** renesadventures.tours/links — the link-in-bio page (Instagram, Facebook, TikTok). */
export function GET(req: NextRequest) {
  const base = process.env.CARD_URL || 'https://card.renesadventures.tours/';
  const to = new URL('links', base);
  const ref = (req.nextUrl.searchParams.get('ref') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  if (ref) to.searchParams.set('ref', ref);
  return NextResponse.redirect(to, 307);
}
