'use client';

/**
 * Pick up where you left off.
 *
 * If a guest chose a trip and a day on /book and wandered off, every other page
 * shows one small bar: "Your Reef Fishing on Saturday 12 March is waiting".
 * One tap takes them back with the choices intact. Only the trip choices are
 * kept in the browser (tour, day, guests, extras) - never a name or contact.
 */

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const SAVE_KEY = 'ra_book_v1';
const HIDE_KEY = 'ra_resume_hidden';

const NAMES: Record<string, string> = {
  'custom-charter': "Rene's Custom Adventure",
  'reef-fishing': 'Reef Fishing',
  'deep-sea-fishing': 'Deep Sea Fishing',
  'secret-beach': 'Secret Beach',
  'sunset-cruise': 'Private Sunset Cruise',
  'blue-hole': 'Blue Hole Adventure',
};

type Saved = { tour: string; date: string; guests: number; at: number };

export default function ResumeBar() {
  const path = usePathname() || '/';
  const [saved, setSaved] = useState<Saved | null>(null);

  useEffect(() => {
    // Read browser storage after paint (it does not exist on the server).
    const id = window.setTimeout(() => {
      if (path.startsWith('/book') || path.startsWith('/booking') || path.startsWith('/checkout')) {
        setSaved(null);
        return;
      }
      try {
        const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as Saved | null;
        const hidden = Number(localStorage.getItem(HIDE_KEY) || 0);
        const fresh = s && Date.now() - s.at < 7 * 86400_000;
        const future = s?.date ? s.date >= new Date().toISOString().slice(0, 10) : true;
        setSaved(s && fresh && future && NAMES[s.tour] && hidden !== s.at ? s : null);
      } catch {
        setSaved(null);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [path]);

  if (!saved) return null;
  const when = saved.date
    ? new Date(`${saved.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    : '';

  return (
    <div className="fixed bottom-3 left-3 z-[85] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border border-[#0FB5BA]/40 bg-white py-2 pl-4 pr-2 text-sm text-slate-900 shadow-lg">
      <a href="/book?resume=1" className="font-semibold">
        Your {NAMES[saved.tour]}{when ? ` on ${when}` : ''} is waiting. <span className="text-[#0b7f83] underline">Pick up where you left off →</span>
      </a>
      <button
        type="button"
        aria-label="Hide"
        className="h-8 w-8 rounded-full text-lg text-slate-400 hover:text-slate-700"
        onClick={() => {
          try { localStorage.setItem(HIDE_KEY, String(saved.at)); } catch { /* */ }
          setSaved(null);
        }}
      >
        ×
      </button>
    </div>
  );
}
