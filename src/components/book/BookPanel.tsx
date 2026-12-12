'use client';

/**
 * The booking panel - the FareHarbor way.
 *
 * One clear path, the price always in view:  Date -> Your details -> Guests & extras -> Pay.
 *
 *  - DATE FIRST, against the real calendar: days the boat is already booked are
 *    greyed out (from Rene's Desk, dates only).
 *  - DETAILS SECOND, two fields: anyone who stops after this has left a way to
 *    reach them (saved 1.5 s after they finish typing). This is the step that
 *    was missing when two guests walked away in December with no name.
 *  - PRICES COME FROM checkout-catalog.ts, the same file the server charges
 *    from, so the number on screen is the number on the card.
 *  - PICK UP WHERE YOU LEFT OFF: the trip choices (never names or contacts)
 *    are kept in this browser for 7 days.
 *  - BLUE HOLE has no posted price: it is a request, nothing is charged.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { tours } from '@/data/tours';
import { CATALOG, quote, type PricedLine } from '@/lib/checkout-catalog';
import { getWhatsAppLink } from '@/lib/utils/whatsapp-link';
import { sendOpsEvent } from '@/lib/analytics/ops-client';

type Duration = 'half' | 'full' | 'single';
type Step = 'tour' | 'date' | 'details' | 'guests' | 'pay' | 'sent';

type Bookable = {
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
const BOOKABLE: Bookable[] = [
  { slug: 'custom-charter', tourName: "Rene's Custom Adventure", half: `Rene's Custom Adventure ${D} Half Day`, full: `Rene's Custom Adventure ${D} Full Day (BBQ Included)`, bbqIncludedOnFull: true },
  { slug: 'reef-fishing', tourName: 'Reef Fishing', half: 'Half Day Reef Fishing', full: 'Full Day Reef Fishing' },
  { slug: 'deep-sea-fishing', tourName: 'Deep Sea Fishing', half: 'Half Day Deep Sea Fishing', full: 'Full Day Deep Sea Fishing' },
  { slug: 'secret-beach', tourName: 'Secret Beach', half: 'Half Day Secret Beach Escape', full: 'Full Day Secret Beach Escape' },
  { slug: 'sunset-cruise', tourName: 'Private Sunset Cruise', single: 'Private Sunset Cruise', noBbq: true },
  { slug: 'blue-hole', tourName: 'Blue Hole Adventure', inquiry: true, noBbq: true },
];

const INCLUDED = 4;
const MAX_GUESTS = 8;
const DEPOSIT = 100;
const SAVE_KEY = 'ra_book_v1';
const SAVE_DAYS = 7;
const BBQ = `Beach BBQ Add-on (up to 4 guests)`;
const BBQ_EXTRA = `Beach BBQ ${D} Extra Guest`;
const SNORKEL = 'Snorkel Gear Rental';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pretty = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

function tourInfo(slug: string) {
  return tours.find((t) => t.slug === slug);
}

function linesFor(b: Bookable, duration: Duration, guests: number, snorkel: number, bbq: boolean): PricedLine[] {
  const name = duration === 'full' ? b.full : duration === 'half' ? b.half : b.single;
  if (!name || !CATALOG[name]) return [];
  const out: PricedLine[] = [{ name, quantity: 1, ...CATALOG[name] }];
  const extra = Math.max(0, guests - INCLUDED);
  if (extra) out.push({ name: 'Additional Guest', quantity: extra, ...CATALOG['Additional Guest'] });
  if (bbq) {
    out.push({ name: BBQ, quantity: 1, ...CATALOG[BBQ] });
    if (extra) out.push({ name: BBQ_EXTRA, quantity: extra, ...CATALOG[BBQ_EXTRA] });
  }
  if (snorkel) out.push({ name: SNORKEL, quantity: snorkel, ...CATALOG[SNORKEL] });
  return out;
}

type Saved = { tour: string; duration: Duration; date: string; guests: number; snorkel: number; bbq: boolean; step: Step; at: number };

function readSaved(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as Saved | null;
    if (!s || Date.now() - s.at > SAVE_DAYS * 86400_000) return null;
    return s;
  } catch {
    return null;
  }
}

export default function BookPanel() {
  const params = useSearchParams();
  const [step, setStep] = useState<Step>('tour');
  const [tourSlug, setTourSlug] = useState<string>('');
  const [duration, setDuration] = useState<Duration>('half');
  const [date, setDate] = useState('');
  const [guests, setGuests] = useState(2);
  const [snorkel, setSnorkel] = useState(0);
  const [bbq, setBbq] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [staying, setStaying] = useState('');
  const [notSure, setNotSure] = useState(false);
  const [offers, setOffers] = useState(false);
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);

  const [booked, setBooked] = useState<string[]>([]);
  const [availOk, setAvailOk] = useState(true);
  const [today, setToday] = useState(iso(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const captured = useRef(false);
  const started = useRef(false);

  const b = BOOKABLE.find((x) => x.slug === tourSlug);
  const info = tourInfo(tourSlug);

  // ---- availability -------------------------------------------------------
  const loadAvailability = useCallback(async () => {
    try {
      const r = await fetch('/api/availability', { cache: 'no-store' });
      const j = (await r.json()) as { ok: boolean; booked: string[]; today: string };
      setBooked(j.booked || []);
      setAvailOk(!!j.ok);
      if (j.today) setToday(j.today);
    } catch {
      setAvailOk(false);
    }
  }, []);
  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  // ---- start: ?tour=..., or pick up where they left off ---------------------
  useEffect(() => {
    const fromUrl = params.get('tour') || '';
    const saved = readSaved();
    const valid = (s: string) => BOOKABLE.some((x) => x.slug === s);
    if (saved && valid(saved.tour) && (!fromUrl || fromUrl === saved.tour)) {
      setTourSlug(saved.tour);
      setDuration(saved.duration);
      setDate(saved.date);
      setGuests(saved.guests);
      setSnorkel(saved.snorkel);
      setBbq(saved.bbq);
      // Contact details are never stored, so anything past "date" restarts at details.
      setStep(saved.step === 'tour' || saved.step === 'date' ? saved.step : saved.date ? 'details' : 'date');
      setResumed(true);
    } else if (valid(fromUrl)) {
      setTourSlug(fromUrl);
      const bk = BOOKABLE.find((x) => x.slug === fromUrl)!;
      setDuration(bk.single ? 'single' : 'half');
      setStep('date');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the trip choices (no personal details) so a guest can come back to them.
  useEffect(() => {
    if (!tourSlug || step === 'sent') return;
    try {
      const s: Saved = { tour: tourSlug, duration, date, guests, snorkel, bbq, step, at: Date.now() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* private mode */
    }
  }, [tourSlug, duration, date, guests, snorkel, bbq, step]);

  // Each step starts at the top of the page, not wherever the last one was scrolled to.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  // ---- money --------------------------------------------------------------
  const lines = useMemo(() => (b && !b.inquiry ? linesFor(b, duration, guests, snorkel, bbq) : []), [b, duration, guests, snorkel, bbq]);
  const q = useMemo(() => quote(lines), [lines]);
  const fromPrice = useCallback((d: Duration) => (b ? quote(linesFor(b, d, INCLUDED, 0, false)).total : 0), [b]);
  const daysOut = date ? (Date.parse(`${date}T12:00:00Z`) - Date.now()) / 86400_000 : 99;
  const useDeposit = q.total > DEPOSIT * 100 && daysOut > 2.5;
  const balance = q.total - DEPOSIT * 100;

  // ---- contact, saved as soon as there is a way to reach them --------------
  const emailOk = EMAIL_RE.test(email.trim());
  const phoneOk = phone.replace(/\D/g, '').length >= 7;
  const contactOk = name.trim().length > 0 && (emailOk || phoneOk);
  const pickup = notSure ? 'Not sure yet' : staying.trim();

  useEffect(() => {
    if (step !== 'details' || !contactOk || captured.current || !b || b.inquiry) return;
    const t = setTimeout(() => {
      if (captured.current) return;
      captured.current = true;
      void fetch('/api/crm/lead', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          name: name.trim(),
          email: emailOk ? email.trim() : undefined,
          phone: phoneOk ? phone.trim() : undefined,
          tripDate: date || undefined,
          source: 'Website',
          interest: `Started booking ${D} ${b.tourName}`,
          message:
            `Started booking ${b.tourName} for ${date ? pretty(date) : 'a date not yet picked'}` +
            `${pickup ? `, staying at ${pickup}` : ''}. Saved as soon as they left a way to reach them; ` +
            'not paid yet, so this may be an abandoned booking.',
          marketingOk: offers,
          page: '/book',
        }),
      }).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, [step, contactOk, name, email, phone, emailOk, phoneOk, date, pickup, offers, b]);

  // ---- navigation -----------------------------------------------------------
  const order: Step[] = b?.inquiry ? ['tour', 'date', 'details'] : ['tour', 'date', 'details', 'guests', 'pay'];
  const idx = order.indexOf(step);
  const back = () => {
    setError(null);
    if (idx > 0) setStep(order[idx - 1]);
  };
  const canNext =
    step === 'date' ? !!date && (!!b?.inquiry || duration === 'single' || duration === 'half' || duration === 'full')
      : step === 'details' ? contactOk
        : step === 'guests' ? guests >= 1 && guests <= MAX_GUESTS
          : false;

  function pickTour(slug: string) {
    const bk = BOOKABLE.find((x) => x.slug === slug)!;
    setTourSlug(slug);
    setDuration(bk.single ? 'single' : 'half');
    setBbq(false);
    setStep('date');
    setResumed(false);
  }

  function pickDate(d: string) {
    setDate(d);
    setError(null);
    if (!started.current) {
      started.current = true;
      sendOpsEvent('booking_started', { item: b?.tourName });
    }
  }

  async function sendRequest() {
    if (!b) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/crm/lead', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: emailOk ? email.trim() : undefined,
          phone: phoneOk ? phone.trim() : undefined,
          tripDate: date || undefined,
          source: 'Website',
          interest: `Blue Hole request ${D} ${pretty(date)}`,
          message: `Asked for the Blue Hole on ${pretty(date)} for ${guests} guest(s)${pickup ? `, staying at ${pickup}` : ''}.${note.trim() ? ` They wrote: ${note.trim()}` : ''}`,
          marketingOk: offers,
          page: '/book?tour=blue-hole',
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (j.ok === false) throw new Error(j.error || 'We could not send that.');
      setStep('sent');
      try { localStorage.removeItem(SAVE_KEY); } catch { /* */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not send that. Please try WhatsApp.');
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!b || !lines.length) return;
    if (useDeposit && !agree) {
      setError('Please tick the box about the balance so we both know the plan.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lineItems: lines.map((l) => ({ price_data: { currency: 'usd', product_data: { name: l.name }, unit_amount: l.amount }, quantity: l.quantity })),
          guestCount: guests,
          duration: duration === 'full' ? 'Full Day' : duration === 'half' ? 'Half Day' : '',
          tourName: b.tourName,
          contact: {
            name: name.trim(),
            email: emailOk ? email.trim() : undefined,
            phone: phoneOk ? phone.trim() : undefined,
            tripDate: date,
            marketingOk: offers,
            pickup: pickup || undefined,
          },
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string; taken?: boolean };
      if (j.url) {
        window.location.href = j.url;
        return;
      }
      if (j.taken) {
        await loadAvailability();
        setDate('');
        setStep('date');
      }
      setError(j.error || 'Payment could not start. Please try again, or message René on WhatsApp.');
    } catch {
      setError('Network trouble. Please try again, or message René on WhatsApp.');
    } finally {
      setBusy(false);
    }
  }

  const waText = b
    ? `Hi René, I'm looking at the ${b.tourName}${date ? ` on ${pretty(date)}` : ''}${guests ? ` for ${guests}` : ''}. Can you help?`
    : "Hi René, I'm looking at a day on the boat. Can you help?";

  // ---- render ---------------------------------------------------------------
  const stepLabels = b?.inquiry ? ['Date', 'Your details'] : ['Date', 'Your details', 'Guests & extras', 'Pay'];
  const stepIndex = Math.max(0, idx - 1);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-40 pt-24 text-slate-900">
      {step !== 'tour' && step !== 'sent' && b && (
        <div className="mb-5">
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={back} className="text-sm font-semibold text-slate-600 underline-offset-4 hover:underline">
              ← Back
            </button>
            <div className="text-right">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Booking</div>
              <div className="text-base font-bold">{b.tourName}</div>
            </div>
          </div>
          <ol className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${stepLabels.length}, minmax(0, 1fr))` }} aria-label="Booking steps">
            {stepLabels.map((l, i) => (
              <li key={l} className="text-center">
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? 'bg-[#0FB5BA]' : 'bg-slate-200'}`} />
                <div className={`mt-1 text-xs ${i === stepIndex ? 'font-bold text-slate-900' : 'text-slate-500'}`}>{l}</div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {resumed && step !== 'tour' && step !== 'sent' && (
        <div className="mb-4 rounded-xl border border-[#0FB5BA]/40 bg-[#F2FBFB] px-4 py-3 text-sm">
          Welcome back: we kept your trip choices. <button type="button" className="font-semibold underline" onClick={() => { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } setResumed(false); setStep('tour'); setDate(''); }}>Start over</button>
        </div>
      )}

      {/* ---------------- choose a trip ---------------- */}
      {step === 'tour' && (
        <section>
          <h1 className="text-3xl font-extrabold tracking-tight">Book your day on the boat</h1>
          <p className="mt-2 text-slate-600">Your day. Your boat. Your adventure. One boat, one group a day: yours.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {BOOKABLE.map((x) => {
              const t = tourInfo(x.slug);
              const from = x.inquiry ? 0 : quote(linesFor(x, x.single ? 'single' : 'half', INCLUDED, 0, false)).total;
              return (
                <button key={x.slug} type="button" onClick={() => pickTour(x.slug)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[#0FB5BA] hover:shadow-md">
                  <div className="text-lg font-bold">{x.tourName}</div>
                  <div className="mt-1 text-sm text-slate-600">{t?.duration}</div>
                  <div className="mt-3 text-sm font-semibold text-[#0b7f83]">{x.inquiry ? 'Ask for a price and date' : `From ${money0(from)} all-in, up to 4 guests`}</div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------------- date ---------------- */}
      {step === 'date' && b && (
        <section>
          <h2 className="text-2xl font-extrabold">Pick your day</h2>
          {!availOk && <p className="mt-2 text-sm text-amber-700">We could not check the calendar just now. Pick a day and we will confirm it with you.</p>}
          <Calendar today={today} booked={booked} value={date} onPick={pickDate} />
          {!b.inquiry && !b.single && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(['half', 'full'] as Duration[]).map((d) => (
                <button key={d} type="button" onClick={() => { setDuration(d); if (d === 'full' && b.bbqIncludedOnFull) setBbq(false); }} className={`rounded-2xl border p-4 text-left ${duration === d ? 'border-[#0FB5BA] bg-[#F2FBFB] ring-2 ring-[#0FB5BA]/30' : 'border-slate-200 bg-white'}`}>
                  <div className="font-bold">{d === 'half' ? info?.duration || 'Half day' : info?.fullDayDuration || 'Full day'}</div>
                  <div className="mt-1 text-sm text-slate-600">From {money0(fromPrice(d))} all-in for up to 4{d === 'full' && b.bbqIncludedOnFull ? ' · beach BBQ included' : ''}</div>
                </button>
              ))}
            </div>
          )}
          {b.inquiry && <p className="mt-4 text-sm text-slate-600">The Blue Hole has no set price: the boat, the weather and your group decide the day. Pick a date and René will send you a quote. Nothing is charged.</p>}
          {!b.inquiry && <p className="mt-4 text-sm text-slate-600">{useDeposit || !date ? `$${DEPOSIT} today holds your date. The rest is charged 48 hours before your trip, or pay cash or Venmo at the dock.` : 'Trips less than 3 days away are paid in full today.'}</p>}
        </section>
      )}

      {/* ---------------- details ---------------- */}
      {step === 'details' && b && (
        <section>
          <h2 className="text-2xl font-extrabold">Who’s coming?</h2>
          <p className="mt-1 text-sm text-slate-600">So René can hold {date ? pretty(date) : 'your day'} and reach you about pickup.</p>
          <div className="mt-5 space-y-4">
            <Field label="First name" value={name} onChange={setName} autoComplete="given-name" />
            <Field label="Email" value={email} onChange={setEmail} type="email" autoComplete="email" hint={email && !emailOk ? 'That email looks incomplete.' : undefined} />
            <Field label="WhatsApp or phone (with country code)" value={phone} onChange={setPhone} type="tel" autoComplete="tel" />
            <p className="text-xs text-slate-500">An email or a phone number is enough.</p>
            <div>
              <Field label="Where are you staying?" value={notSure ? '' : staying} onChange={setStaying} disabled={notSure} hint="We pick up from resort docks where we can." />
              <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={notSure} onChange={(e) => setNotSure(e.target.checked)} /> Not sure yet</label>
            </div>
            {b.inquiry && (
              <>
                <div>
                  <div className="mb-1 text-sm font-semibold">Guests</div>
                  <Stepper value={guests} min={1} max={20} onChange={setGuests} />
                </div>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Anything René should know? (optional)</span>
                  <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 600))} rows={3} className="w-full rounded-xl border border-slate-300 p-3 text-base" placeholder="Divers in the group, flexible dates…" />
                </label>
              </>
            )}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={offers} onChange={(e) => setOffers(e.target.checked)} /> Send me tips and the occasional offer. You can stop them any time.</label>
            <p className="text-xs text-slate-500">Only Captain René’s team sees this. One reply about your trip, no newsletters unless you tick the box. See our <a href="/privacy-policy" className="underline">privacy policy</a>.</p>
          </div>
        </section>
      )}

      {/* ---------------- guests & extras ---------------- */}
      {step === 'guests' && b && (
        <section>
          <h2 className="text-2xl font-extrabold">Guests and extras</h2>
          <div className="mt-5">
            <div className="mb-1 font-semibold">How many guests?</div>
            <Stepper value={guests} min={1} max={MAX_GUESTS} onChange={(n) => { setGuests(n); setSnorkel((s) => Math.min(s, n)); }} />
            <p className="mt-2 text-sm text-slate-600">The price covers up to {INCLUDED}; each extra guest is $75. Up to {MAX_GUESTS} on the standard boat.{' '}
              <a className="font-semibold underline" href={getWhatsAppLink(`Hi René, we are a group of more than ${MAX_GUESTS}${date ? ` for ${pretty(date)}` : ''}. Can you arrange a bigger boat?`)} target="_blank" rel="noopener noreferrer">Bigger group? We will arrange it.</a>
            </p>
          </div>
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div><div className="font-semibold">Snorkel gear</div><div className="text-sm text-slate-600">$15 a set · bring your own and save</div></div>
                <Stepper value={snorkel} min={0} max={guests} onChange={setSnorkel} />
              </div>
            </div>
            {!b.noBbq && !(duration === 'full' && b.bbqIncludedOnFull) && (
              <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div><div className="font-semibold">Beach BBQ</div><div className="text-sm text-slate-600">$75 for up to 4, $25 each extra guest</div></div>
                <input type="checkbox" className="h-5 w-5" checked={bbq} onChange={(e) => setBbq(e.target.checked)} />
              </label>
            )}
          </div>
        </section>
      )}

      {/* ---------------- pay ---------------- */}
      {step === 'pay' && b && (
        <section>
          <h2 className="text-2xl font-extrabold">Review and pay</h2>
          <p className="mt-1 text-sm text-slate-600">{pretty(date)} · {guests} guest{guests === 1 ? '' : 's'}{pickup ? ` · pickup: ${pickup}` : ''}</p>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            {q.lines.map((l) => (
              <Row key={l.name} label={`${l.name}${l.quantity > 1 ? ` × ${l.quantity}` : ''}`} value={money(l.amount * l.quantity)} />
            ))}
            {q.fuel > 0 && <Row label="Fuel surcharge (10% of the boat)" value={money(q.fuel)} />}
            <Row label="Belize sales tax (12.5%)" value={money(q.tax)} />
            <Row label="Card fee (6%)" value={money(q.cardFee)} />
            <div className="mt-2 border-t border-slate-200 pt-2"><Row label="Trip total" value={money(q.total)} bold /></div>
            {q.fuel > 0 && <p className="mt-3 text-xs text-slate-500">Why a fuel surcharge? Fuel prices have climbed around the world. Rather than raise every charter price, the extra fuel cost is shown as its own line on the boat only, never on food or gear.</p>}
          </div>

          <div className="mt-4 rounded-2xl bg-[#F2FBFB] p-4 text-sm">
            {useDeposit ? (
              <>
                <div className="font-bold">Today you pay {money(DEPOSIT * 100)}.</div>
                <div className="mt-1">The balance of {money(balance)} is charged to the same card 48 hours before your trip, or pay cash or Venmo at the dock and skip the card fee.</div>
                <label className="mt-3 flex items-start gap-2"><input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I understand the balance is charged 48 hours before my trip unless I choose cash or Venmo.</label>
              </>
            ) : (
              <div className="font-bold">Your trip is less than 3 days away, so it is paid in full today: {money(q.total)}.</div>
            )}
          </div>

          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li>✓ Free to move your date up to 48 hours before your trip. Within 48 hours, payments are non-refundable.</li>
            <li>✓ If the captain calls off a day for weather, your day moves to another date. It is never lost.</li>
            <li>✓ Private: one boat, one group a day. Insured with Insurance Corporation of Belize; boat SPR-0760. <a href="/safety" className="underline">See the papers</a></li>
          </ul>
        </section>
      )}

      {/* ---------------- request sent (Blue Hole) ---------------- */}
      {step === 'sent' && (
        <section className="text-center">
          <h2 className="text-3xl font-extrabold">Request sent. Nothing charged.</h2>
          <p className="mx-auto mt-3 max-w-md text-slate-600">Captain René’s team replies the same day, 7am to 6pm Belize time (US Central), with a price and a plan for {date ? pretty(date) : 'your day'}.</p>
          <a href={getWhatsAppLink(waText)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block rounded-full bg-[#25D366] px-6 py-3 font-bold text-white">Message René on WhatsApp now</a>
        </section>
      )}

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* ---------------- sticky bar: price + next ---------------- */}
      {step !== 'tour' && step !== 'sent' && b && (
        <div className="fixed inset-x-0 bottom-0 z-[90] border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div>
              {b.inquiry ? (
                <div className="text-sm font-semibold">Price on request</div>
              ) : (
                <>
                  <div className="text-xs text-slate-500">Trip total, all-in</div>
                  <div className="text-lg font-extrabold">{money(q.total)}</div>
                </>
              )}
              <a href={getWhatsAppLink(waText)} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#128C7E] underline">WhatsApp René about this date</a>
            </div>
            {step === 'pay' ? (
              <button type="button" onClick={pay} disabled={busy} className="rounded-full bg-[#0FB5BA] px-6 py-3 font-bold text-white disabled:opacity-60">{busy ? 'Opening secure payment…' : useDeposit ? `Pay ${money(DEPOSIT * 100)} deposit` : `Pay ${money(q.total)}`}</button>
            ) : b.inquiry && step === 'details' ? (
              <button type="button" onClick={sendRequest} disabled={busy || !contactOk} className="rounded-full bg-[#0FB5BA] px-6 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Sending…' : 'Request this date'}</button>
            ) : (
              <button type="button" onClick={() => { setError(null); setStep(order[idx + 1]); }} disabled={!canNext} className="rounded-full bg-[#0FB5BA] px-6 py-3 font-bold text-white disabled:opacity-50">Continue</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- pieces */

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1 ${bold ? 'text-base font-extrabold' : ''}`}>
      <span>{label}</span>
      <span className="shrink-0">{value}</span>
    </div>
  );
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; hint?: string; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{props.label}</span>
      <input
        type={props.type || 'text'}
        value={props.value}
        disabled={props.disabled}
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value.slice(0, 180))}
        className="w-full rounded-xl border border-slate-300 p-3 text-base disabled:bg-slate-100"
      />
      {props.hint && <span className="mt-1 block text-xs text-slate-500">{props.hint}</span>}
    </label>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-full border border-slate-300 bg-white">
      <button type="button" aria-label="Fewer" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="h-11 w-11 text-xl font-bold disabled:opacity-30">−</button>
      <span className="w-10 text-center text-lg font-bold">{value}</span>
      <button type="button" aria-label="More" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="h-11 w-11 text-xl font-bold disabled:opacity-30">+</button>
    </div>
  );
}

function Calendar({ today, booked, value, onPick }: { today: string; booked: string[]; value: string; onPick: (d: string) => void }) {
  const first = new Date(`${today}T12:00:00`);
  const [month, setMonth] = useState(() => {
    const start = value ? new Date(`${value}T12:00:00`) : first;
    return new Date(start.getFullYear(), start.getMonth(), 1);
  });
  const minMonth = new Date(first.getFullYear(), first.getMonth(), 1);
  const maxMonth = new Date(first.getFullYear() + 1, first.getMonth() + 6, 1);
  const takenSet = useMemo(() => new Set(booked), [booked]);
  const days: (string | null)[] = [];
  for (let i = 0; i < month.getDay(); i++) days.push(null);
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= dim; d++) days.push(iso(new Date(month.getFullYear(), month.getMonth(), d)));

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Previous month" disabled={month <= minMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="h-10 w-10 rounded-full text-xl disabled:opacity-30">‹</button>
        <div className="font-bold">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
        <button type="button" aria-label="Next month" disabled={month >= maxMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="h-10 w-10 rounded-full text-xl disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          if (!d) return <div key={`b${i}`} />;
          const past = d <= today;
          const taken = takenSet.has(d);
          const on = d === value;
          return (
            <button
              key={d}
              type="button"
              disabled={past || taken}
              onClick={() => onPick(d)}
              aria-label={`${pretty(d)}${taken ? ', already booked' : ''}`}
              className={`h-11 rounded-lg text-sm ${on ? 'bg-[#0FB5BA] font-bold text-white' : taken ? 'bg-slate-100 text-slate-400 line-through' : past ? 'text-slate-300' : 'hover:bg-[#F2FBFB]'}`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-slate-500">
        <span><span className="mr-1 inline-block h-3 w-3 rounded bg-slate-100 align-middle" />Booked</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded bg-[#0FB5BA] align-middle" />Your day</span>
      </div>
    </div>
  );
}
