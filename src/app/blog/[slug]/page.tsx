import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { blogPosts, getPostBySlug } from '@/data/blog-posts';
import { getTourBySlug } from '@/data/tours';
import JsonLd from '@/components/seo/JsonLd';
import { BLOG_EXTRAS } from '@/data/blog-extras';
import BlogBlockView from '@/components/blog/BlogBlocks';

const BASE_URL = 'https://www.renesadventures.tours';

export function generateStaticParams() {
  return blogPosts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: 'Not found | Rene’s Adventures' };
  const url = `${BASE_URL}/blog/${post.slug}`;
  const ex = BLOG_EXTRAS[post.slug];
  const title = ex?.title ?? post.title;
  const description = ex?.description ?? post.description;
  return {
    title: `${title} | Rene’s Adventures`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      type: 'article',
      url,
      images: [{ url: post.heroImage, width: 1200, height: 630, alt: post.heroAlt }],
      publishedTime: post.publishedAt,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [post.heroImage],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const tour = getTourBySlug(post.relatedTourSlug);
  const url = `${BASE_URL}/blog/${post.slug}`;
  const ex = BLOG_EXTRAS[post.slug];
  const title = ex?.title ?? post.title;
  const fmt = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: ex?.description ?? post.description,
    image: `${BASE_URL}${post.heroImage}`,
    datePublished: post.publishedAt,
    dateModified: ex?.updatedAt ?? post.publishedAt,
    author: { '@type': 'Person', name: post.author },
    publisher: {
      '@type': 'Organization',
      name: "Rene's Adventures",
      url: BASE_URL,
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    keywords: post.keyword,
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
      { '@type': 'ListItem', position: 2, name: 'Belize Guide', item: `${BASE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: url },
    ],
  };

  // Where to go next: one post on the same subject, one next planning step, one trip.
  const nextPost = ex ? getPostBySlug(ex.nextStep) : undefined;
  const tags = ex?.tags ?? [];
  const samePost =
    blogPosts.find(
      (p) =>
        p.slug !== post.slug &&
        p.slug !== nextPost?.slug &&
        (BLOG_EXTRAS[p.slug]?.tags ?? []).some((t) => tags.includes(t)),
    ) ?? blogPosts.find((p) => p.slug !== post.slug && p.slug !== nextPost?.slug);
  const tripHref = post.relatedTourSlug === 'blue-hole' ? `/tours/${post.relatedTourSlug}` : `/book?tour=${post.relatedTourSlug}`;

  return (
    <main className="bg-[#060608] min-h-screen text-white">
      <JsonLd data={[articleLd, breadcrumbLd]} />

      <article className="mx-auto max-w-3xl px-4 pt-28 pb-16">
        <nav className="text-xs text-white/50">
          <Link href="/" className="hover:text-white">Home</Link>
          <span className="px-2">/</span>
          <Link href="/blog" className="hover:text-white">Belize Guide</Link>
        </nav>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-400 uppercase tracking-wider">
          <span>{post.category}</span>
          <span className="text-white/40">{post.readMins} min read</span>
          <span className="text-white/40">
            {ex?.updatedAt ? `Updated ${fmt(ex.updatedAt)}` : fmt(post.publishedAt)}
          </span>
        </div>

        <h1 className="mt-3 font-semibold tracking-tight text-3xl md:text-4xl leading-tight">{title}</h1>
        <p className="mt-3 text-sm text-white/55">By Captain René · born in Punta Gorda, licensed and insured</p>

        {ex ? (
          <div className="mt-6 rounded-2xl border-l-4 border-[#d4af37] bg-white/[0.04] p-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#d4af37]">Quick answer</p>
            <p className="mt-2 text-lg leading-relaxed text-white/90">{ex.quickAnswer}</p>
          </div>
        ) : (
          <p className="mt-4 text-lg text-white/70 leading-relaxed">{post.excerpt}</p>
        )}

        <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/10">
          <Image
            src={post.heroImage}
            alt={post.heroAlt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
        </div>

        <div className="mt-10 space-y-8">
          {post.sections.map((section, i) => (
            <section key={i}>
              {section.heading && (
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  {section.heading}
                </h2>
              )}
              {section.paragraphs?.map((p, j) => (
                <p key={j} className="mt-3 text-white/75 leading-relaxed">
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-4 space-y-2">
                  {section.bullets.map((b, k) => (
                    <li key={k} className="flex gap-3 text-white/75 leading-relaxed">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {ex && (
          <aside className="mt-10 flex gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#d4af37] text-sm font-bold text-slate-950">R</div>
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#d4af37]">René’s tip</p>
              <p className="mt-1.5 leading-relaxed text-white/85">{ex.tip}</p>
            </div>
          </aside>
        )}

        {ex?.block && <BlogBlockView block={ex.block} calcTour={ex.calcTour} />}

        {ex && ex.faqs.length > 0 && (
          <section className="mt-12">
            <h2 className="text-2xl font-semibold tracking-tight">Questions people ask</h2>
            <div className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
              {ex.faqs.map((f) => (
                <details key={f.q} className="group p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {f.q}
                    <span className="text-[#d4af37] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 leading-relaxed text-white/75">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {tour && (
          <div className="mt-12 rounded-2xl border border-[#d4af37]/30 bg-[#d4af37]/10 p-6">
            <p className="text-xs uppercase tracking-[0.25em] text-[#d4af37]">Ready when you are</p>
            <h3 className="mt-2 text-xl font-semibold">Book the {post.relatedTourLabel}</h3>
            <p className="mt-2 text-white/70 leading-relaxed">
              Your day. Your boat. Your adventure. Licensed, insured and private, with Captain
              Rene.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={tripHref}
                className="inline-flex items-center justify-center rounded-full bg-[#d4af37] px-6 py-2.5 font-extrabold text-slate-950 border border-white/10 hover:brightness-110 transition"
              >
                {post.relatedTourSlug === 'blue-hole' ? 'Ask about dates' : 'Check dates'}
              </Link>
              <Link href={`/tours/${tour.slug}`} className="inline-flex items-center rounded-full border border-white/20 px-6 py-2.5 hover:bg-white/10">
                See the trip
              </Link>
            </div>
          </div>
        )}
      </article>

      <section className="mx-auto max-w-3xl px-4 pb-24">
        <h3 className="text-sm uppercase tracking-[0.25em] text-emerald-400">Keep planning</h3>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {nextPost && (
            <Link href={`/blog/${nextPost.slug}`} className="group rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/[0.07] p-4 hover:bg-[#d4af37]/15 transition">
              <div className="text-xs uppercase tracking-wider text-[#d4af37]">Next step</div>
              <div className="mt-1 text-sm font-semibold leading-snug">{BLOG_EXTRAS[nextPost.slug]?.title ?? nextPost.title}</div>
            </Link>
          )}
          {samePost && (
            <Link href={`/blog/${samePost.slug}`} className="group rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10 transition">
              <div className="text-xs uppercase tracking-wider text-emerald-400">Also read</div>
              <div className="mt-1 text-sm font-semibold leading-snug">{BLOG_EXTRAS[samePost.slug]?.title ?? samePost.title}</div>
            </Link>
          )}
        </div>
        <Link href="/blog" className="mt-5 inline-block text-sm text-white/60 hover:text-white">All Belize guides →</Link>
      </section>
    </main>
  );
}
