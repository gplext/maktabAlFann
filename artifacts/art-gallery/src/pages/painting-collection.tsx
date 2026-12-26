import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, Loader2 } from "lucide-react";
import { usePageMeta, clip, SITE_NAME } from "@/lib/seo";
import { CollectionLinks, WorkCard, type CollectionLink, type Work } from "@/components/work-card";

type Collection = CollectionLink & {
  title: string; description: string; summary: string; intro: string[]; faq: { q: string; a: string }[];
  artists: { id: number; name: string; count: number }[]; works: Work[]; related: CollectionLink[];
  guides: { slug: string; heading: string; description: string }[];
};
const STEP = 24;

/** /paintings/<slug> — the paintings of one subject, medium or price, with a short introduction. */
export default function PaintingCollection() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: c, isLoading, isError } = useQuery<Collection | null>({
    queryKey: ["/collections", slug],
    queryFn: async () => {
      const r = await fetch(`/api/collections/${encodeURIComponent(slug)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("collection");
      return r.json();
    },
  });
  const [shown, setShown] = useState(STEP);
  useEffect(() => setShown(STEP), [slug]);
  usePageMeta(c ? { title: c.title, description: clip(c.description, 160), image: c.works[0]?.imageUrl }
    : c === null ? { title: `Page not found | ${SITE_NAME}`, noindex: true } : null);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;
  if (!c || isError) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-background text-center px-6 pt-28">
        <p className="text-2xl font-display text-primary mb-4">{isError ? "Could not load this page." : "Page not found"}</p>
        <Link href="/paintings" className="text-secondary hover:text-primary border-b border-current pb-1 uppercase tracking-widest text-xs">All subjects</Link>
      </div>
    );
  }

  const h2 = "font-display text-2xl md:text-3xl text-primary mb-6";
  return (
    <div className="bg-background min-h-screen text-foreground pt-28 pb-24">
      <div className="container mx-auto max-w-7xl px-6 md:px-12">
        <Link href="/paintings" className="inline-flex items-center gap-2 text-secondary hover:text-primary transition-colors mb-10 uppercase tracking-widest text-xs">
          <ArrowLeft size={14} /> All subjects
        </Link>

        <header className="mb-12 max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-display text-primary leading-tight mb-5">{c.name}</h1>
          <p className="text-sm text-foreground/70 mb-6">{c.summary}</p>
          <p className="text-lg font-serif text-foreground/80 leading-relaxed">{c.intro[0]}</p>
        </header>

        <section className="mb-16">
          <h2 className="sr-only">Works</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {c.works.slice(0, shown).map((w) => <WorkCard key={w.id} w={w} />)}
          </div>
          {shown < c.works.length && (
            <div className="mt-12 text-center">
              <button type="button" onClick={() => setShown((n) => n + STEP * 2)}
                className="border border-border px-8 py-3 text-xs uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground transition-colors">
                Show more ({c.works.length - shown} left)
              </button>
            </div>
          )}
        </section>

        <div className="grid lg:grid-cols-[1.6fr_1fr] gap-14 border-t border-border pt-14 mb-16">
          <section>
            <h2 className={h2}>About these paintings</h2>
            <div className="space-y-5 font-serif text-foreground/80 leading-relaxed max-w-2xl">
              {c.intro.slice(1).map((t, i) => <p key={i}>{t}</p>)}
              {c.faq.map((f) => (
                <div key={f.q}>
                  <h3 className="font-display text-lg text-primary mb-1.5 mt-7">{f.q}</h3>
                  <p>{f.a}</p>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h2 className={h2}>Artists on this page</h2>
            <ul className="space-y-2.5 text-sm">
              {c.artists.slice(0, 16).map((a) => (
                <li key={a.id}>
                  <Link href={`/artists/${a.id}`} className="text-foreground/75 hover:text-primary transition-colors">{a.name}</Link>
                  <span className="text-foreground/70"> {a.count}</span>
                </li>
              ))}
            </ul>
            {c.guides.length > 0 && (
              <>
                <h2 className={`${h2} mt-12`}>Articles</h2>
                <ul className="space-y-3 text-sm">
                  {c.guides.map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`} className="text-secondary underline underline-offset-4 hover:text-primary">{g.heading}</Link></li>)}
                </ul>
              </>
            )}
          </section>
        </div>

        {c.related.length > 0 && (
          <section className="border-t border-border pt-12">
            <h2 className={h2}>Related paintings</h2>
            <CollectionLinks items={c.related} />
          </section>
        )}
      </div>
    </div>
  );
}
