/**
 * The trips a guest can book, mapped to the names checkout charges for, and the
 * one function that turns a choice into priced lines. Shared by the booking
 * panel and the blog's price calculator so both show exactly what checkout
 * charges (the maths itself lives in checkout-catalog.ts: quote()).
 */
import { CATALOG, type PricedLine } from '@/lib/checkout-catalog';

export type Duration = 'half' | 'full' | 'single';

export type Bookable = {
  slug: string;
  tourName: string;
  half?: string;
  full?: string;
  single?: string;
  inquiry?: boolean;
  bbqIncludedOnFull?: boolean;
  noBbq?: boolean;
};

const D = '–';

export const BOOKABLE: Bookable[] = [
  { slug: 'custom-charter', tourName: "Rene's Custom Adventure", half: `Rene's Custom Adventure ${D} Half Day`, full: `Rene's Custom Adventure ${D} Full Day (BBQ Included)`, bbqIncludedOnFull: true },
  { slug: 'reef-fishing', tourName: 'Reef Fishing', half: 'Half Day Reef Fishing', full: 'Full Day Reef Fishing' },
  { slug: 'deep-sea-fishing', tourName: 'Deep Sea Fishing', half: 'Half Day Deep Sea Fishing', full: 'Full Day Deep Sea Fishing' },
  { slug: 'secret-beach', tourName: 'Secret Beach', half: 'Half Day Secret Beach Escape', full: 'Full Day Secret Beach Escape' },
  { slug: 'sunset-cruise', tourName: 'Private Sunset Cruise', single: 'Private Sunset Cruise', noBbq: true },
  { slug: 'blue-hole', tourName: 'Blue Hole Adventure', inquiry: true, noBbq: true },
];

export const INCLUDED_GUESTS = 4;
export const MAX_GUESTS = 8;
export const BBQ = `Beach BBQ Add-on (up to 4 guests)`;
export const BBQ_EXTRA = `Beach BBQ ${D} Extra Guest`;
export const SNORKEL = 'Snorkel Gear Rental';

export function bookable(slug: string): Bookable | undefined {
  return BOOKABLE.find((b) => b.slug === slug);
}

export function linesFor(b: Bookable, duration: Duration, guests: number, snorkel = 0, bbq = false): PricedLine[] {
  const name = duration === 'full' ? b.full : duration === 'half' ? b.half : b.single;
  if (!name || !CATALOG[name]) return [];
  const out: PricedLine[] = [{ name, quantity: 1, ...CATALOG[name] }];
  const extra = Math.max(0, guests - INCLUDED_GUESTS);
  if (extra) out.push({ name: 'Additional Guest', quantity: extra, ...CATALOG['Additional Guest'] });
  if (bbq) {
    out.push({ name: BBQ, quantity: 1, ...CATALOG[BBQ] });
    if (extra) out.push({ name: BBQ_EXTRA, quantity: extra, ...CATALOG[BBQ_EXTRA] });
  }
  if (snorkel) out.push({ name: SNORKEL, quantity: snorkel, ...CATALOG[SNORKEL] });
  return out;
}

export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const money0 = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
