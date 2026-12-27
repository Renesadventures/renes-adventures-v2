import type { Metadata } from 'next';
import { Suspense } from 'react';
import BookPanel from '@/components/book/BookPanel';

export const metadata: Metadata = {
  title: "Book your day | Rene's Adventures",
  description: "Pick your day, see which dates are free and book a private boat charter in San Pedro, Belize. Your day. Your boat. Your adventure.",
  alternates: { canonical: '/book' },
};

export default function BookPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#F0FDFF] via-white to-[#FFF7ED]">
      <Suspense fallback={<div className="px-4 pt-28 text-center text-slate-500">Loading the calendar…</div>}>
        <BookPanel />
      </Suspense>
    </main>
  );
}
