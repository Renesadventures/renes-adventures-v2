import { NextResponse } from 'next/server';
import { bookedDates, belizeToday, EXTRA_BOATS } from '@/lib/availability';

/**
 * GET /api/availability
 *
 * The days that are closed, for the booking calendar. Dates only. None are closed
 * while EXTRA_BOATS is on.
 * `ok: false` means the Desk could not be reached: the calendar then lets the
 * guest pick any day and says the date will be confirmed.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (EXTRA_BOATS) {
    return NextResponse.json(
      { ok: true, today: belizeToday(), booked: [] },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  }
  const booked = await bookedDates();
  return NextResponse.json(
    { ok: booked !== null, today: belizeToday(), booked: booked ?? [] },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
