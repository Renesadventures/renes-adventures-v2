import { NextResponse } from 'next/server';
import { bookedDates, belizeToday } from '@/lib/availability';

/**
 * GET /api/availability
 *
 * The days the boat is already booked, for the booking calendar. Dates only.
 * `ok: false` means the Desk could not be reached: the calendar then lets the
 * guest pick any day and says the date will be confirmed.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const booked = await bookedDates();
  return NextResponse.json(
    { ok: booked !== null, today: belizeToday(), booked: booked ?? [] },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
  );
}
