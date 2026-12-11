'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EVENTS, track } from '@/lib/analytics/events';

export interface CheckoutContact {
  name: string;
  email?: string;
  phone?: string;
  tripDate?: string;
  marketingOk: boolean;
}

interface Props {
  open: boolean;
  /** e.g. "Rene's Custom Adventure, Half Day, 4 guests" */
  summary: string;
  /** Pre-formatted total, e.g. "$524.70" */
  totalLabel: string;
  /** The 6% card fee, e.g. "$29.70" — shown as what they save with Venmo or cash. */
  cardFeeLabel?: string;
  /** Total without the card fee, e.g. "$495.00". */
  noCardTotalLabel?: string;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (c: CheckoutContact) => void;
}

/**
 * One short step before the payment page: who is coming, and how René can
 * reach them. Without it, a guest who closes the payment page is a stranger
 * we can never call back.
 */
export default function CheckoutContactModal({ open, summary, totalLabel, cardFeeLabel, noCardTotalLabel, busy, error, onClose, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [tripDate, setTripDate] = useState('');
  const [marketingOk, setMarketingOk] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  /** True once this opening of the form has already been saved to the CRM. */
  const captured = useRef(false);

  useEffect(() => {
    if (!open) return;
    captured.current = false;
    track(EVENTS.BOOKING_STARTED, { item: summary, page: window.location.pathname });
    setTimeout(() => first.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, summary, onClose]);

  /**
   * Save whoever they are the moment they have typed enough, without waiting
   * for the button.
   *
   * On 10 December two guests opened this form — one for a full day for four,
   * one for a half day for two — and closed it again. Both are gone for good:
   * no name, no email, no phone, nothing to follow up. They are invisible in
   * the CRM and show up only as a number in an alert nobody can act on.
   *
   * So once there is a name and a way to reach them, that goes to the CRM on
   * its own about a second and a half later. keepalive lets the request finish
   * even if the tab is closing, which is the exact moment we were losing them.
   * It runs once per opening of this form; if they go on and pay, the CRM
   * matches on the email or phone and adds to the same lead rather than
   * making a second one.
   */
  useEffect(() => {
    if (!open || captured.current || busy) return;
    const n = name.trim();
    const em = email.trim();
    const ph = phone.trim();
    const emailOk = !!em && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em);
    const phoneOk = ph.replace(/\D/g, '').length >= 7;
    if (!n || (!emailOk && !phoneOk)) return;

    const t = setTimeout(() => {
      if (captured.current) return;
      captured.current = true;
      void fetch('/api/crm/lead', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          name: n,
          email: emailOk ? em : undefined,
          phone: phoneOk ? ph : undefined,
          tripDate: tripDate || undefined,
          source: 'Website',
          interest: `Unfinished booking \u2014 ${summary}`,
          message:
            `Filled in the booking form for ${summary} (${totalLabel}) but has not paid yet. ` +
            `Saved as soon as they left a way to reach them, so this may be an abandoned booking ` +
            `rather than a finished one — check before treating it as a sale.`,
          page: window.location.pathname,
        }),
      }).catch(() => {
        // A lost capture must never interrupt someone trying to book.
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [open, busy, name, email, phone, tripDate, summary, totalLabel]);

  if (!open) return null;

  const today = new Date().toISOString().slice(0, 10);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setLocalError('Please tell us your name.');
    if (!email.trim() && !phone.trim()) return setLocalError('Please leave an email or a phone number so René can reach you.');
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setLocalError('That email address looks incomplete.');
    setLocalError(null);
    onSubmit({
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      tripDate: tripDate || undefined,
      marketingOk,
    });
  }

  const shown = localError || error;

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="ccm-title" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl text-slate-900 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ccm-title" className="text-xl font-extrabold">Who&apos;s coming?</h2>
            <p className="mt-1 text-sm text-slate-600">{summary}</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 text-2xl leading-none" aria-label="Close">×</button>
        </div>

        <label className="mt-5 block text-sm font-semibold">Your name
          <input ref={first} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required
            className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-amber-500 focus:outline-none" />
        </label>
        <label className="mt-3 block text-sm font-semibold">Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email"
            className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-amber-500 focus:outline-none" />
        </label>
        <label className="mt-3 block text-sm font-semibold">Phone number <span className="font-normal text-slate-500">(WhatsApp if you have it; email or phone, at least one)</span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="+1 555 123 4567"
            className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-amber-500 focus:outline-none" />
        </label>
        <label className="mt-3 block text-sm font-semibold">Trip date <span className="font-normal text-slate-500">(if you know it)</span>
          <input type="date" min={today} value={tripDate} onChange={(e) => setTripDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-amber-500 focus:outline-none" />
        </label>

        <label className="mt-4 flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" checked={marketingOk} onChange={(e) => setMarketingOk(e.target.checked)} className="mt-1 h-4 w-4" />
          <span>Send me Belize tips and the occasional offer. (Optional. Unsubscribe any time.)</span>
        </label>

        <p className="mt-3 text-xs text-slate-500">
          We use your details only to confirm and plan your trip with Captain René. See our{' '}
          <a href="/privacy-policy" target="_blank" className="underline">privacy policy</a>.
        </p>

        {shown && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{shown}</p>}

        <button type="submit" disabled={busy}
          className="mt-5 w-full rounded-full bg-amber-400 px-6 py-4 text-base font-extrabold text-black hover:bg-amber-300 disabled:opacity-60">
          {busy ? 'Opening secure payment…' : `Continue to payment · ${totalLabel}`}
        </button>
        <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <b>Save {cardFeeLabel || 'the 6% card fee'}:</b> pay with Venmo or cash instead of a card{noCardTotalLabel ? ` (${noCardTotalLabel} total)` : ''}. Venmo is paid when you book.
          <div className="mt-2 flex flex-wrap gap-2">
            <a href="https://wa.me/5016060170?text=Hi%20Ren%C3%A9%2C%20I%27d%20like%20to%20book%20and%20pay%20with%20Venmo%20or%20cash." target="_blank" rel="noopener noreferrer" className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">WhatsApp</a>
            <a href="tel:+5016060170" className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">Call +501 606-0170</a>
            <a href="mailto:renesadventuresbz@gmail.com?subject=Booking%20with%20Venmo%20or%20cash" className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">Email</a>
          </div>
        </div>
      </form>
    </div>
  );
}
