import type { Metadata } from 'next';

// Own canonical so Google does not treat this page as a copy of the homepage.
export const metadata: Metadata = {
  alternates: { canonical: '/tours/custom-charter' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
