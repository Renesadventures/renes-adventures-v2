import { ldCall } from '@/lib/liadesk';

/**
 * Which days already have a trip, and whether that closes the day.
 *
 * Eddy, 27 Dec 2026: more boats can always be arranged, so a day with a trip on
 * it stays open. The booking goes through and the Desk lead says another boat is
 * needed. Set EXTRA_BOATS to false to go back to one group a day.
 *
 * When days do close, the list is public (the booking calendar greys them out),
 * so it carries dates and nothing else - never a name, a tour or a group size.
 *
 * If the Desk cannot be reached the answer is `null`, not an empty list: the
 * calendar then says "we'll confirm your date" instead of pretending every
 * day is free, and checkout does not block a booking it cannot check.
 */

/** true = a second group on the same day gets another boat instead of a closed date. */
export const EXTRA_BOATS = true;

/** Belize is UTC-6 all year, no daylight saving. */
export function belizeToday(): string {
  return new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
}

let cache: { at: number; dates: string[] } | null = null;
const CACHE_MS = 60_000;

export async function bookedDates(): Promise<string[] | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.dates;
  try {
    const rows = (await ldCall(
      'ops.trip',
      'search_read',
      [[['trip_date', '>=', belizeToday()], ['state', '!=', 'cancelled']]],
      { fields: ['trip_date'], limit: 1000 },
    )) as { trip_date: string | false }[];
    const dates = [
      ...new Set(
        rows
          .map((r) => (typeof r.trip_date === 'string' ? r.trip_date.slice(0, 10) : ''))
          .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
      ),
    ].sort();
    cache = { at: Date.now(), dates };
    return dates;
  } catch (err) {
    console.error('[availability] could not read booked days from the Desk', err);
    return null;
  }
}

/** true = free, false = taken, null = could not check (let the booking through). */
export async function isDateFree(date: string): Promise<boolean | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  // A booking that just went through must be seen at once, not after the cache expires.
  cache = null;
  const booked = await bookedDates();
  if (!booked) return null;
  return !booked.includes(date);
}
