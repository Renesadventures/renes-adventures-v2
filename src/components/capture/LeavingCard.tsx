'use client';

/**
 * "Leaving so fast?" - a last, useful word before a reader goes.
 *
 * Not a discount and not a nag: three things they probably didn't know about
 * the very page they were reading, then an offer to send René's San Pedro
 * guide so the trip stays on their list. Every fact below comes from the
 * site's own published tour data; nothing is invented for the card.
 *
 * Rules that keep it from being annoying (and from Google's mobile penalty):
 *  - only on tour pages and blog posts, never on booking or payment pages;
 *  - desktop: when the mouse leaves toward the tabs, after 8 s on the page;
 *    phone: after 20 s of reading, on a fast scroll back up toward the top;
 *  - at most once a week; "No thanks" hides it for two weeks; never again
 *    once someone has left their details;
 *  - a small card, one tap to close.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getWhatsAppLink } from '@/lib/utils/whatsapp-link';
import { sendOpsEvent } from '@/lib/analytics/ops-client';

const GUIDE_URL = 'https://reneadventures.desk.getliaison.com/web/content/1175/San-Pedro-Insider-Guide.pdf';
const SHOWN_KEY = 'ra_leave_shown';
const NO_KEY = 'ra_leave_no';
const DONE_KEY = 'ra_captured';
const WEEK = 7 * 86400_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Topic = { topic: string; facts: [string, string, string]; book?: string };

const GENERAL: Topic = {
  topic: 'a day on the water in San Pedro',
  facts: [
    'Every charter is private: one boat, one captain, one group a day. You never share it with strangers.',
    'Captain René is Belizean Maya, born in Punta Gorda, and has been on these reefs all his life.',
    'Our boat registration and insurer are published on the Safety page. Few operators in San Pedro show theirs.',
  ],
};

const BY_PAGE: Record<string, Topic> = {
  '/tours/blue-hole': {
    topic: 'the Blue Hole',
    book: 'blue-hole',
    facts: [
      'It is a two-hour run out to Lighthouse Reef. The day leaves at 6am and is back around 4pm.',
      'Lunch is on Half Moon Caye, in the red-footed booby sanctuary.',
      'Snorkellers and divers go on the same charter, so nobody in your group is left behind.',
    ],
  },
  '/tours/deep-sea-fishing': {
    topic: 'deep sea fishing',
    book: 'deep-sea-fishing',
    facts: [
      'Rods, tackle, bait and fishing licences are included.',
      'It is your boat and your group: no strangers splitting rod time.',
      'Captain René is Belizean and has fished these waters all his life.',
    ],
  },
  '/tours/reef-fishing': {
    topic: 'reef fishing',
    book: 'reef-fishing',
    facts: [
      'Reef fishing is the trip beginners and families tend to love: calmer water, steady action.',
      'Tackle, bait, ice and licences are in the price.',
      'Your boat, your group, your pace. No strangers on board.',
    ],
  },
  '/tours/secret-beach': {
    topic: 'Secret Beach',
    book: 'secret-beach',
    facts: [
      'Half day or full day: you decide how long you stay on the sand.',
      'Drinks and snacks are on board; add a beach BBQ and lunch is cooked for you.',
      'Private: just your group on the boat, no strangers.',
    ],
  },
  '/tours/sunset-cruise': {
    topic: 'a private sunset cruise',
    book: 'sunset-cruise',
    facts: [
      'It is two and a half hours, just your group, no crowded party boat.',
      'You choose the music and the pace.',
      'Drinks are on board, and the boat is yours for the evening.',
    ],
  },
  '/tours/custom-charter': {
    topic: 'a custom day with René',
    book: 'custom-charter',
    facts: [
      'You choose the stops: snorkelling, fishing, Caye Caulker, a quiet beach, or all of them.',
      'The full day includes a beach BBQ cooked by the crew.',
      'For a bigger group, René can arrange a larger boat or a second boat.',
    ],
  },
};

function topicFor(path: string): Topic {
  if (BY_PAGE[path]) return BY_PAGE[path];
  if (path.startsWith('/blog/')) {
    const words = path.replace('/blog/', '').replace(/-/g, ' ');
    return { ...GENERAL, topic: words.length < 60 ? words : GENERAL.topic };
  }
  return GENERAL;
}

const eligible = (path: string) => path.startsWith('/tours/') || path.startsWith('/blog/');

function get(key: string): number {
  try { return Number(localStorage.getItem(key) || 0); } catch { return 0; }
}
function set(key: string, v: number) {
  try { localStorage.setItem(key, String(v)); } catch { /* private mode */ }
}

export default function LeavingCard() {
  const path = usePathname() || '/';
  // The page the card was opened on; navigating away hides it without a reset in the effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [offers, setOffers] = useState(false);
  const [state, setState] = useState<'ask' | 'sending' | 'done' | 'error'>('ask');
  const fired = useRef(false);
  const t = useMemo(() => topicFor(path), [path]);

  useEffect(() => {
    fired.current = false;
    if (!eligible(path)) return;
    const now = Date.now();
    if (get(DONE_KEY) || now - get(SHOWN_KEY) < WEEK || now - get(NO_KEY) < 2 * WEEK) return;

    const start = now;
    let visibleMs = 0;
    let lastTick = now;
    const tick = () => {
      if (document.visibilityState === 'visible') visibleMs += Date.now() - lastTick;
      lastTick = Date.now();
    };
    const timer = window.setInterval(tick, 1000);

    const show = () => {
      if (fired.current) return;
      fired.current = true;
      set(SHOWN_KEY, Date.now());
      setOpenOn(path);
      sendOpsEvent('chat_opened', { item: `Leaving card: ${t.topic}` });
    };

    const onMouseOut = (e: MouseEvent) => {
      if (e.relatedTarget === null && e.clientY <= 0 && Date.now() - start > 8000) show();
    };

    let lastY = window.scrollY;
    let lastT = Date.now();
    const onScroll = () => {
      const y = window.scrollY;
      const dt = Date.now() - lastT;
      if (dt > 0 && dt < 400 && lastY - y > 300 && y < 600 && visibleMs > 20000) show();
      if (dt >= 400) { lastY = y; lastT = Date.now(); }
    };

    document.addEventListener('mouseout', onMouseOut);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('mouseout', onMouseOut);
      window.removeEventListener('scroll', onScroll);
    };
  }, [path, t.topic]);

  if (openOn !== path) return null;

  const close = (no: boolean) => {
    if (no) set(NO_KEY, Date.now());
    setOpenOn(null);
  };

  async function submit() {
    if (!name.trim() || !EMAIL_RE.test(email.trim())) {
      setState('error');
      return;
    }
    setState('sending');
    try {
      await fetch('/api/lead-magnet', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          source: 'leaving_card',
          offer: `San Pedro guide + note about ${t.topic}`,
          page: path,
          marketingOk: offers,
        }),
      });
    } catch {
      /* the guide still opens; a lost lead must never block the visitor */
    }
    set(DONE_KEY, Date.now());
    setState('done');
    window.open(GUIDE_URL, '_blank', 'noopener,noreferrer');
  }

  const waText = `Hi René, please send me the San Pedro guide. I was reading about ${t.topic}.`;

  return (
    <div role="dialog" aria-modal="false" aria-label="Before you go" className="fixed inset-x-3 bottom-3 z-[95] mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:inset-x-auto sm:right-4">
      <button type="button" aria-label="Close" onClick={() => close(true)} className="absolute right-3 top-2 h-9 w-9 text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
      {state !== 'done' ? (
        <>
          <div className="pr-6 text-lg font-extrabold">Leaving so fast? Three things you might not know about {t.topic}:</div>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-[15px] leading-snug text-slate-700">
            {t.facts.map((f) => <li key={f}>{f}</li>)}
          </ol>
          <div className="mt-4 font-semibold">No time to read now? We’ll send you René’s San Pedro insider guide (where to eat, drink, stay and get around) and a short note about {t.topic}.</div>
          <div className="mt-3 grid gap-2">
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} placeholder="First name" autoComplete="given-name" className="w-full rounded-xl border border-slate-300 p-3 text-base" />
            <input value={email} onChange={(e) => setEmail(e.target.value.slice(0, 180))} placeholder="Email" type="email" autoComplete="email" className="w-full rounded-xl border border-slate-300 p-3 text-base" />
            {state === 'error' && <div className="text-sm text-red-600">Please add your first name and a full email address.</div>}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={offers} onChange={(e) => setOffers(e.target.checked)} /> Also send tips and the occasional offer.</label>
            <button type="button" onClick={submit} disabled={state === 'sending'} className="rounded-full bg-[#0FB5BA] px-5 py-3 font-bold text-white disabled:opacity-60">{state === 'sending' ? 'Sending…' : 'Send me the guide'}</button>
            <a href={getWhatsAppLink(waText)} target="_blank" rel="noopener noreferrer" onClick={() => set(DONE_KEY, Date.now())} className="text-center text-sm font-semibold text-[#128C7E] underline">Or get it on WhatsApp</a>
            {t.book && <a href={`/book?tour=${t.book}`} className="text-center text-sm font-semibold underline">Or check which days are free</a>}
          </div>
          <p className="mt-3 text-xs text-slate-500">Only Captain René’s team sees this. One email with the guide and a note, no newsletters unless you tick the box. <a href="/privacy-policy" className="underline">Privacy</a></p>
          <button type="button" onClick={() => close(true)} className="mt-2 w-full text-center text-sm text-slate-500 underline">No thanks</button>
        </>
      ) : (
        <>
          <div className="pr-6 text-lg font-extrabold">The guide is opening in a new tab.</div>
          <p className="mt-2 text-slate-700">A note about {t.topic} is on its way to {email}. When you are ready to pick a day, the calendar shows which dates are free.</p>
          <a href={t.book ? `/book?tour=${t.book}` : '/book'} className="mt-4 inline-block rounded-full bg-[#0FB5BA] px-5 py-3 font-bold text-white">See free days</a>
        </>
      )}
    </div>
  );
}
