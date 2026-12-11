/**
 * Where a visitor is, without ever keeping their IP address.
 *
 * Vercel works this out at the edge and hands it to us as plain headers, so
 * there is no lookup service to pay for, nothing to go down, and — the part
 * that matters — no reason to store an IP address at all. We keep the country,
 * the region, the city and the timezone. That answers "where are our guests
 * coming from and what hour is it for them" without holding a number that
 * identifies one household.
 *
 * Everything here degrades to undefined off Vercel (local dev), which is
 * correct: no guess is better than a wrong one.
 */

export interface Geo {
  /** ISO country code, e.g. "NL". */
  country?: string;
  /** Readable country name where we know it, e.g. "Netherlands". */
  countryName?: string;
  /** Region/state code, e.g. "NH" or "TX". */
  region?: string;
  /** City, e.g. "Amsterdam". */
  city?: string;
  /** IANA timezone, e.g. "Europe/Amsterdam" — this is what makes "what time is it for them" possible. */
  timezone?: string;
}

/** The markets worth naming in a report. Anything else falls back to the code. */
const NAMES: Record<string, string> = {
  US: 'United States', CA: 'Canada', GB: 'United Kingdom', IE: 'Ireland',
  NL: 'Netherlands', DE: 'Germany', FR: 'France', ES: 'Spain', IT: 'Italy',
  BE: 'Belgium', CH: 'Switzerland', AT: 'Austria', SE: 'Sweden', NO: 'Norway',
  DK: 'Denmark', PL: 'Poland', PT: 'Portugal', AU: 'Australia', NZ: 'New Zealand',
  MX: 'Mexico', BZ: 'Belize', GT: 'Guatemala', HN: 'Honduras', CR: 'Costa Rica',
  PA: 'Panama', CO: 'Colombia', BR: 'Brazil', AR: 'Argentina', CL: 'Chile',
  NI: 'Nicaragua', SV: 'El Salvador', JP: 'Japan', CN: 'China', IN: 'India',
  ZA: 'South Africa', IL: 'Israel', AE: 'United Arab Emirates',
};

function one(h: Headers, name: string): string | undefined {
  const v = h.get(name);
  if (!v) return undefined;
  // Vercel percent-encodes city names that contain spaces or accents.
  let s = v.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    /* leave it as it came */
  }
  return s.slice(0, 80) || undefined;
}

export function geoFromHeaders(h: Headers): Geo | undefined {
  const country = one(h, 'x-vercel-ip-country')?.toUpperCase();
  const region = one(h, 'x-vercel-ip-country-region');
  const city = one(h, 'x-vercel-ip-city');
  const timezone = one(h, 'x-vercel-ip-timezone');
  if (!country && !region && !city && !timezone) return undefined;
  return {
    country,
    countryName: country ? NAMES[country] || country : undefined,
    region,
    city,
    timezone,
  };
}

/** "Amsterdam, Netherlands" — what a person reads in an alert. */
export function describeGeo(g?: Geo): string | undefined {
  if (!g) return undefined;
  const parts = [g.city, g.region && g.region !== g.city ? g.region : undefined, g.countryName]
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i);
  return parts.length ? parts.join(', ') : undefined;
}

/**
 * What time it is where the guest is. A charter is sold by someone who is
 * awake: this is what stops Rene messaging a Dutch couple at 4 a.m. their time.
 */
export function localTimeFor(g?: Geo, at: Date = new Date()): string | undefined {
  if (!g?.timezone) return undefined;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: g.timezone,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
    }).format(at);
  } catch {
    return undefined;
  }
}
