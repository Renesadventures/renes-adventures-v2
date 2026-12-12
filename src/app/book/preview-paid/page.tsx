export const metadata = { robots: { index: false, follow: false } };

/**
 * Where the preview copy of the site lands instead of Stripe. Only reachable on a
 * preview deployment (the checkout route sends people here only there).
 */
export default async function PreviewPaid({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#F0FDFF] via-white to-[#FFF7ED] px-4 pt-28 text-slate-900">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">Test copy</div>
        <h1 className="mt-2 text-2xl font-extrabold">This is where secure payment opens</h1>
        <p className="mt-3 text-slate-700">
          On the real site, the guest would now pay <b>{p.today}</b>
          {p.deposit === '1' ? <> today (deposit). The rest of the <b>{p.total}</b> trip total is charged 48 hours before the trip.</> : <> in full.</>}
        </p>
        <p className="mt-2 text-slate-700">{p.tour}{p.date ? ` · ${p.date}` : ''}</p>
        <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Nothing was charged and nothing was booked. This copy never touches real cards or the Desk.</p>
        <a href="/book" className="mt-5 inline-block rounded-full bg-[#0FB5BA] px-6 py-3 font-bold text-white">Try another booking</a>
      </div>
    </main>
  );
}
