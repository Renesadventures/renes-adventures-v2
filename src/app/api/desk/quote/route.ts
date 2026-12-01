import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { CATALOG, quote, type PricedLine } from '@/lib/checkout-catalog';
import { postLeadNote, noteHtml, updateLead } from '@/lib/liadesk';

/**
 * POST /api/desk/quote — the "Send quote" button on Rene's Desk.
 *
 * Rene's Desk (on the Lia Desk server) says WHAT (half or full day, guests,
 * snorkel sets); the price comes from the same catalog and the same maths as
 * the website booking page, so a quote can never disagree with the website.
 * Returns a Stripe payment page (valid 24 h, Stripe's maximum) plus the
 * breakdown, and writes the quote onto the guest's lead. When the guest pays,
 * the normal Stripe webhook finds the lead by its session and the Desk rings
 * "BOOKED".
 *
 * Auth: x-lia-key must equal DESK_KEY (or LIA_INTERNAL_KEY when DESK_KEY is not set).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const INCLUDED_GUESTS = 4;
// Price sheet 27 Nov 2026. bbq: extra guests also pay "Beach BBQ – Extra Guest".
const TOURS = {
  half: { item: "Rene's Custom Adventure – Half Day", label: 'Half Day Custom Adventure', bbq: false, duration: 'Half Day' },
  full: { item: "Rene's Custom Adventure – Full Day (BBQ Included)", label: 'Full Day Custom Adventure with Beach BBQ', bbq: true, duration: 'Full Day' },
  reef_half: { item: 'Half Day Reef Fishing', label: 'Half Day Reef Fishing', bbq: false, duration: 'Half Day' },
  reef_full: { item: 'Full Day Reef Fishing', label: 'Full Day Reef Fishing', bbq: false, duration: 'Full Day' },
  deep_half: { item: 'Half Day Deep Sea Fishing', label: 'Half Day Deep Sea Fishing', bbq: false, duration: 'Half Day' },
  deep_full: { item: 'Full Day Deep Sea Fishing', label: 'Full Day Deep Sea Fishing', bbq: false, duration: 'Full Day' },
  beach_half: { item: 'Half Day Secret Beach Escape', label: 'Half Day Secret Beach Escape', bbq: false, duration: 'Half Day' },
  beach_full: { item: 'Full Day Secret Beach Escape', label: 'Full Day Secret Beach Escape', bbq: false, duration: 'Full Day' },
  sunset: { item: 'Private Sunset Cruise', label: 'Private Sunset Cruise', bbq: false, duration: 'Sunset' },
} as const;
type TourKey = keyof typeof TOURS;

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : '');

export async function POST(req: NextRequest) {
  const key = process.env.DESK_KEY || process.env.LIA_INTERNAL_KEY || '';
  if (!key || !same(req.headers.get('x-lia-key') || '', key)) {
    return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return NextResponse.json({ error: 'Stripe not configured' }, { status: 500 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 });
  }
  // Desk hourly health check: prove auth + Stripe config only. Never create a live Stripe checkout.
  if (body.healthCheck === true) {
    return NextResponse.json({ ok: true, healthCheck: true });
  }
  const tourIn = String(body.tour || 'half');
  const tour: TourKey = tourIn === 'deepsea' ? 'deep_full' : (Object.prototype.hasOwnProperty.call(TOURS, tourIn) ? (tourIn as TourKey) : 'half');
  const guests = Math.max(1, Math.min(8, Math.floor(Number(body.guests)) || 1));
  const snorkel = Math.max(0, Math.min(40, Math.floor(Number(body.snorkelSets)) || 0));
  const name = clean(body.name, 120);
  const email = clean(body.email, 180);
  const tripDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.tripDate || '')) ? String(body.tripDate) : '';
  const pickup = clean(body.pickup, 120);
  const leadId = Number(body.leadId) || 0;
  const by = clean(body.by, 40) || "Rene's team";

  const t = TOURS[tour];
  // Optional Beach BBQ on any trip that doesn't already include it.
  const addBbq = !t.bbq && (body.bbq === true || body.bbq === 'on' || body.bbq === '1' || body.bbq === 1);
  const lines: PricedLine[] = [{ name: t.item, quantity: 1, amount: CATALOG[t.item].amount, boat: true }];
  const extra = Math.max(0, guests - INCLUDED_GUESTS);
  if (addBbq) lines.push({ name: 'Beach BBQ Add-on (up to 4 guests)', quantity: 1, amount: CATALOG['Beach BBQ Add-on (up to 4 guests)'].amount, boat: false });
  if (extra) {
    lines.push({ name: 'Additional Guest', quantity: extra, amount: CATALOG['Additional Guest'].amount, boat: CATALOG['Additional Guest'].boat });
    if (t.bbq || addBbq) {
      lines.push({ name: 'Beach BBQ – Extra Guest', quantity: extra, amount: CATALOG['Beach BBQ – Extra Guest'].amount, boat: false });
    }
  }
  if (snorkel) lines.push({ name: 'Snorkel Gear Rental', quantity: snorkel, amount: CATALOG['Snorkel Gear Rental'].amount, boat: false });
  const q = quote(lines);
  const cashTotal = q.total - q.cardFee;

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map((l) => ({
    price_data: { currency: 'usd', product_data: { name: l.name }, unit_amount: l.amount },
    quantity: l.quantity,
  }));
  if (q.fuel) lineItems.push({ price_data: { currency: 'usd', product_data: { name: 'Fuel Surcharge (10% of boat)' }, unit_amount: q.fuel }, quantity: 1 });
  lineItems.push({ price_data: { currency: 'usd', product_data: { name: 'Belize Sales Tax (12.5%)' }, unit_amount: q.tax }, quantity: 1 });
  lineItems.push({ price_data: { currency: 'usd', product_data: { name: 'Card Processing Fee (6%)' }, unit_amount: q.cardFee }, quantity: 1 });

  // ---- Deposit: $100 today, card saved; the balance is charged 48 h before the
  // trip unless the guest chooses cash or Venmo at the dock (cash skips the 6% card fee).
  // Trips less than ~2.5 days away, or with no boat, are paid in full as before.
  const DEPOSIT = Math.round(Number(process.env.DEPOSIT_USD || 100) * 100);
  const daysOut = tripDate ? (Date.parse(tripDate + 'T12:00:00Z') - Date.now()) / 86400000 : 99;
  const useDeposit = true && q.total > DEPOSIT && daysOut > 2.5 && process.env.DEPOSIT_OFF !== '1';
  const balanceDue = q.total - DEPOSIT;
  const money = (c: number) => `$${(c / 100).toFixed(2)}`;
  const payItems: Stripe.Checkout.SessionCreateParams.LineItem[] = useDeposit
    ? [{ price_data: { currency: 'usd', product_data: { name: `Deposit: ${t.label}`, description: `Trip total ${money(q.total)}. Balance ${money(balanceDue)} is charged to this card 48 hours before your trip, or pay cash / Venmo at the dock.` }, unit_amount: DEPOSIT }, quantity: 1 }]
    : lineItems;
  const depositParams = useDeposit
    ? {
        customer_creation: 'always' as const,
        payment_intent_data: { setup_future_usage: 'off_session' as const, description: `Deposit: ${t.label}` },
        custom_text: { submit: { message: `Today you pay a ${money(DEPOSIT)} deposit. The balance of ${money(balanceDue)} is charged to this card 48 hours before your trip, unless you choose to pay cash or Venmo at the dock. Free rescheduling up to 48 hours before your trip; within 48 hours, payments are non-refundable.` } },
      }
    : {};
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.renesadventures.tours';
  const stripe = new Stripe(stripeKey, { apiVersion: '2026-01-28.clover' });
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: payItems,
      ...depositParams,
      ...(email ? { customer_email: email } : {}),
      metadata: {
        tourName: t.label,
        quoteTotal: String(q.total),
        cardFee: String(q.cardFee),
        deposit: useDeposit ? String(DEPOSIT) : '',
        guestCount: String(guests),
        duration: t.duration,
        tripDate,
        pickup,
        source: 'renes-desk-quote',
        leadId: leadId ? String(leadId) : '',
      },
      expires_at: Math.floor(Date.now() / 1000) + 23 * 60 * 60,
      success_url: `${baseUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/tours/custom-charter`,
      phone_number_collection: { enabled: true },
      custom_fields: [{ key: 'lodging', label: { type: 'custom', custom: 'Where are you staying? Resort or villa' }, type: 'text', optional: true }, { key: 'special_requests', label: { type: 'custom', custom: 'Special requests or notes for your captain' }, type: 'text', optional: true }],
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Stripe error' }, { status: 500 });
  }

  const usd = (c: number) => `$${(c / 100).toFixed(2)}`;
  const breakdown = [
    ...lines.map((l) => `${l.quantity > 1 ? `${l.quantity} × ` : ''}${l.name}: ${usd(l.amount * l.quantity)}`),
    ...(q.fuel ? [`Fuel surcharge (10% of boat): ${usd(q.fuel)}`] : []),
    `Belize sales tax (12.5%): ${usd(q.tax)}`,
    `Card processing (6%): ${usd(q.cardFee)}`,
  ];

  if (leadId) {
    // Link the lead to this payment page so the webhook can mark it paid.
    await updateLead(leadId, { x_stripe_session: session.id, x_quoted_total: q.total / 100, x_funnel_stage: 'checkout_started' });
    await postLeadNote(
      leadId,
      noteHtml(
        `💵 Quote sent by ${by}: ${t.label}, ${guests} guest(s)${snorkel ? `, ${snorkel} snorkel set(s)` : ''}${tripDate ? `, ${tripDate}` : ''}${pickup ? `, pickup ${pickup}` : ''}.\n` +
          `${breakdown.join('\n')}\nTotal by card ${usd(q.total)} · cash/Venmo ${usd(cashTotal)}.${useDeposit ? `\nThe link takes a ${usd(DEPOSIT)} deposit and saves the card; the balance of ${usd(balanceDue)} is charged 48 h before the trip unless the guest picks cash/Venmo at the dock.` : ''}\nPayment link (24 h): ${session.url}`,
      ),
    );
  }

  return NextResponse.json({
    ok: true,
    url: session.url,
    expiresAt: session.expires_at,
    tourLabel: addBbq ? `${t.label} + Beach BBQ` : t.label,
    guests,
    snorkel,
    breakdown,
    total: q.total / 100,
    cashTotal: cashTotal / 100,
  });
}
