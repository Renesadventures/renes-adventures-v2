'use client';

/**
 * The one interactive thing a post can carry. Each reads only data the site
 * already has: checkout's price list, the fishing calendar, and the facts in
 * the travel post. Nothing is sent anywhere; every result links to a real page.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { quote } from '@/lib/checkout-catalog';
import { BOOKABLE, INCLUDED_GUESTS, MAX_GUESTS, bookable, linesFor, money0, type Duration } from '@/lib/bookable';
import { AMBERGRIS_CAYE_FISHING_CALENDAR } from '@/lib/lia-knowledge/fishing-calendar';
import type { BlogBlock } from '@/data/blog-extras';

const box = 'mt-10 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-5 sm:p-6';
const label = 'text-xs uppercase tracking-[0.22em] text-emerald-400';
const chip = (on: boolean) =>
  `rounded-full border px-3.5 py-2 text-sm transition ${on ? 'border-[#d4af37] bg-[#d4af37] text-slate-950 font-semibold' : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'}`;

/* ---------- Price calculator ---------- */
function PriceCalculator({ start }: { start?: string }) {
  const priced = BOOKABLE.filter((b) => !b.inquiry);
  const [slug, setSlug] = useState(start && bookable(start) && !bookable(start)!.inquiry ? start : priced[0].slug);
  const b = bookable(slug)!;
  const durations: Duration[] = b.single ? ['single'] : ['half', 'full'];
  const [dur, setDur] = useState<Duration>('half');
  const d = durations.includes(dur) ? dur : durations[0];
  const [guests, setGuests] = useState(INCLUDED_GUESTS);
  const q = useMemo(() => quote(linesFor(b, d, guests)), [b, d, guests]);
  const cash = q.total - q.cardFee;

  return (
    <div className={box}>
      <p className={label}>Price your day</p>
      <p className="mt-1 text-white/70 text-sm">Same prices checkout charges. Nothing is booked.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {priced.map((t) => (
          <button key={t.slug} type="button" onClick={() => setSlug(t.slug)} className={chip(t.slug === slug)}>
            {t.tourName}
          </button>
        ))}
      </div>

      {durations.length > 1 && (
        <div className="mt-3 flex gap-2">
          {durations.map((x) => (
            <button key={x} type="button" onClick={() => setDur(x)} className={chip(x === d)}>
              {x === 'half' ? 'Half day (4 h)' : 'Full day (8 h)'}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center gap-3">
        <span className="text-sm text-white/70">Guests</span>
        <button type="button" aria-label="Fewer guests" onClick={() => setGuests((g) => Math.max(1, g - 1))} className="h-9 w-9 rounded-full border border-white/20 text-lg">−</button>
        <span className="w-6 text-center font-semibold">{guests}</span>
        <button type="button" aria-label="More guests" onClick={() => setGuests((g) => Math.min(MAX_GUESTS, g + 1))} className="h-9 w-9 rounded-full border border-white/20 text-lg">+</button>
        <span className="text-xs text-white/50">{INCLUDED_GUESTS} included</span>
      </div>

      <dl className="mt-5 space-y-1.5 text-sm">
        <div className="flex justify-between"><dt className="text-white/70">Trip</dt><dd>{money0(q.subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-white/70">Fuel (10% of the boat)</dt><dd>{money0(q.fuel)}</dd></div>
        <div className="flex justify-between"><dt className="text-white/70">Belize tax (12.5%)</dt><dd>{money0(q.tax)}</dd></div>
        <div className="flex justify-between border-t border-white/10 pt-2 text-base font-semibold"><dt>Cash or Venmo</dt><dd>{money0(cash)}</dd></div>
        <div className="flex justify-between text-white/70"><dt>By card (+6%)</dt><dd>{money0(q.total)}</dd></div>
      </dl>

      <Link href={`/book?tour=${b.slug}`} className="mt-5 inline-flex rounded-full bg-[#d4af37] px-5 py-2.5 font-bold text-slate-950 hover:brightness-110">
        Check dates for {b.tourName} →
      </Link>
      <p className="mt-2 text-xs text-white/50">$100 deposit holds your date. Free date change up to 48 hours before.</p>
    </div>
  );
}

/* ---------- Month picker ---------- */
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function MonthPicker() {
  const months = AMBERGRIS_CAYE_FISHING_CALENDAR.months;
  const [i, setI] = useState(() => new Date().getMonth());
  const m = months[i];
  const lobster = i >= 5 || i <= 1; // June 15 – February 14
  const dry = i === 11 || i <= 3; // December – April, per the best-time post
  const fish = [...m.primary_species.offshore_pelagic, ...m.primary_species.reef].slice(0, 6);

  return (
    <div className={box}>
      <p className={label}>Pick your month</p>
      <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
        {SHORT.map((s, k) => (
          <button key={s} type="button" onClick={() => setI(k)} className={`rounded-lg py-2 text-xs ${k === i ? 'bg-[#d4af37] text-slate-950 font-bold' : 'bg-white/5 text-white/75 hover:bg-white/10'}`}>
            {s}
          </button>
        ))}
      </div>

      <h3 className="mt-5 text-xl font-semibold">{m.month}</h3>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        {dry && <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-emerald-300">Driest, calmest stretch</span>}
        {lobster && <span className="rounded-full bg-orange-400/15 px-2.5 py-1 text-orange-300">Lobster season{i === 5 ? ' (opens June 15)' : i === 1 ? ' (closes Feb 14)' : ''}</span>}
        {i >= 5 && i <= 10 && <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-sky-300">Hurricane season: plan with flexibility</span>}
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div><dt className="text-white/50">What is biting</dt><dd className="mt-0.5 text-white/85">{fish.join(', ')}</dd></div>
        <div><dt className="text-white/50">Wind</dt><dd className="mt-0.5 text-white/85">{m.wind_conditions_and_tour_locations.dominant_winds}</dd></div>
        {m.holidays_and_availability.major_holidays_events.length > 0 && (
          <div><dt className="text-white/50">On the island</dt><dd className="mt-0.5 text-white/85">{m.holidays_and_availability.major_holidays_events.join(', ')}</dd></div>
        )}
      </dl>

      <Link href="/book" className="mt-5 inline-flex rounded-full bg-[#d4af37] px-5 py-2.5 font-bold text-slate-950 hover:brightness-110">
        See open dates →
      </Link>
    </div>
  );
}

/* ---------- Fly or water taxi ---------- */
function TravelCompare() {
  const [pick, setPick] = useState<'fly' | 'taxi' | null>(null);
  const rows: [string, string, string][] = [
    ['Time', 'About 15–20 minutes in the air', 'Around 1.5 hours, depending on stops'],
    ['Leaves from', 'The international airport near Belize City', 'Belize City water taxi terminals'],
    ['Cost', 'Costs more', 'Costs less'],
    ['Ride', 'Low-altitude view of the reef', 'Longer, sometimes choppier'],
  ];
  return (
    <div className={box}>
      <p className={label}>Fly or water taxi?</p>
      <p className="mt-1 text-sm text-white/70">What matters more to you?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setPick('fly')} className={chip(pick === 'fly')}>Time on the island</button>
        <button type="button" onClick={() => setPick('taxi')} className={chip(pick === 'taxi')}>Saving money</button>
      </div>
      {pick && (
        <p className="mt-3 text-white/85">
          {pick === 'fly' ? 'Take the domestic flight. It is the faster option and the one most visitors choose.' : 'Take the water taxi. It costs less and comes with its own scenery.'}
        </p>
      )}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-white/50"><th className="py-1.5 pr-3 font-normal"></th><th className="py-1.5 pr-3 font-normal">Flight</th><th className="py-1.5 font-normal">Water taxi</th></tr></thead>
          <tbody>
            {rows.map(([k, a, c]) => (
              <tr key={k} className="border-t border-white/10 align-top">
                <td className="py-2 pr-3 text-white/50">{k}</td>
                <td className={`py-2 pr-3 ${pick === 'fly' ? 'text-white' : 'text-white/75'}`}>{a}</td>
                <td className={`py-2 ${pick === 'taxi' ? 'text-white' : 'text-white/75'}`}>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-white/70">Either way, book the weather-dependent day before you land.</p>
      <Link href="/book" className="mt-3 inline-flex rounded-full bg-[#d4af37] px-5 py-2.5 font-bold text-slate-950 hover:brightness-110">
        Check open dates →
      </Link>
    </div>
  );
}

/* ---------- Trip finder ---------- */
type Who = 'family' | 'couple' | 'anglers' | 'friends';
type Want = 'fish' | 'beach' | 'snorkel' | 'sunset';
type Time = 'short' | 'day';

function suggest(who: Who, want: Want, time: Time): { slug: string; why: string } {
  if (want === 'sunset') return { slug: 'sunset-cruise', why: 'About 2.5 hours on calm evening water, just your group.' };
  if (want === 'fish') {
    if (who === 'family' || time === 'short') return { slug: 'reef-fishing', why: 'Calmer water minutes from the dock, steady action, and the crew coaches beginners and kids.' };
    return { slug: 'deep-sea-fishing', why: 'A short run to blue water for mahi, tuna, wahoo and a shot at billfish.' };
  }
  if (want === 'beach') return { slug: 'secret-beach', why: 'Shallow, calm water on the west side, and the boat skips the long golf-cart road.' };
  return { slug: 'custom-charter', why: 'Hol Chan and Shark Ray Alley are built into a custom day, with fishing, a beach stop or a sunset run if you like.' };
}

function TripFinder() {
  const [who, setWho] = useState<Who | null>(null);
  const [want, setWant] = useState<Want | null>(null);
  const [time, setTime] = useState<Time | null>(null);
  const done = who && want && time;
  const s = done ? suggest(who, want, time) : null;
  const trip = s ? bookable(s.slug) : undefined;

  const Q = <T extends string>(title: string, opts: [T, string][], val: T | null, set: (v: T) => void) => (
    <div className="mt-4">
      <p className="text-sm text-white/70">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {opts.map(([v, t]) => (
          <button key={v} type="button" onClick={() => set(v)} className={chip(val === v)}>{t}</button>
        ))}
      </div>
    </div>
  );

  return (
    <div className={box}>
      <p className={label}>Find your trip in 3 taps</p>
      {Q<Who>('Who is coming?', [['family', 'Family with kids'], ['couple', 'A couple'], ['anglers', 'Anglers'], ['friends', 'Friends']], who, setWho)}
      {Q<Want>('What do you want most?', [['fish', 'Fishing'], ['beach', 'Beach time'], ['snorkel', 'Snorkelling'], ['sunset', 'A sunset']], want, setWant)}
      {Q<Time>('How long?', [['short', 'Half day or less'], ['day', 'Full day']], time, setTime)}

      {s && trip && (
        <div className="mt-5 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 p-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[#d4af37]">Our pick</p>
          <p className="mt-1 text-lg font-semibold">{trip.tourName}</p>
          <p className="mt-1 text-sm text-white/80">{s.why}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/book?tour=${trip.slug}`} className="rounded-full bg-[#d4af37] px-4 py-2 text-sm font-bold text-slate-950">Check dates →</Link>
            <Link href={`/tours/${trip.slug}`} className="rounded-full border border-white/20 px-4 py-2 text-sm">See the trip</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BlogBlockView({ block, calcTour }: { block: BlogBlock; calcTour?: string }) {
  if (block === 'calculator') return <PriceCalculator start={calcTour} />;
  if (block === 'month') return <MonthPicker />;
  if (block === 'travel') return <TravelCompare />;
  return <TripFinder />;
}
