'use client';

import { useEffect, useState } from 'react';

type LiveStory = { id: number; name: string; text: string; photos: string[]; date: string };

const FEED = 'https://reneadventures.desk.getliaison.com/stories.json';

/** Stories guests sent us after their trip, shown only after the team approved them (and the guest said OK). */
export default function GuestStoriesLive() {
  const [items, setItems] = useState<LiveStory[]>([]);
  useEffect(() => {
    fetch(FEED, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { stories: [] }))
      .then((d) => setItems(Array.isArray(d?.stories) ? d.stories : []))
      .catch(() => setItems([]));
  }, []);
  if (!items.length) return null;
  return (
    <div className="mt-14">
      <h3 className="text-center text-2xl font-bold text-white">Fresh From Our Guests</h3>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((s) => (
          <figure key={s.id} className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            {s.photos[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.photos[0]} alt={`${s.name}'s day with Rene's Adventures`} className="w-full h-64 object-cover" loading="lazy" />
            )}
            <figcaption className="p-5">
              <p className="text-white/85 text-sm leading-relaxed whitespace-pre-line">{s.text}</p>
              <p className="mt-3 text-[#D4AF37] text-sm font-semibold">— {s.name}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}