import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, Loader2 } from "lucide-react";
import { usePageMeta, clip, SITE_NAME } from "@/lib/seo";
import { CollectionLinks, WorkCard, type CollectionLink, type Work } from "@/components/work-card";

type Block = string | { h: string } | { list: string[] } | { works: Work[]; from: CollectionLink | null };
type Guide = {
  slug: string; heading: string; title: string; description: string; published: string; updated: string; body: Block[];
  collections: CollectionLink[]; more: { slug: string; heading: string; description: string }[];
};

/** Text with [words](/path) links. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\]\(\/[^)\s]*\))/).map((part, i) => {
        const m = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part);
        return m ? <Link key={i} href={m[2]!} className="text-secondary underline underline-offset-4 hover:text-primary">{m[1]}</Link> : <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** /guides/<slug> — one article, with paintings from the collection inside it. */
export default function GuideArticle() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: g, isLoading, isError } = useQuery<Guide | null>({
    queryKey: ["/guides", slug],
    queryFn: async () => {
      const r = await fetch(`/api/guides/${encodeURIComponent(slug)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("guide");
      return r.json();
    },
  });
  usePageMeta(g ? { title: g.title, description: clip(g.description, 160) } : g === null ? { title: `Page not found | ${SITE_NAME}`, noindex: true } : null);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;
  if (!g || isError) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-background text-center px-6 pt-28">
        <p className="text-2xl font-display text-primary mb-4">{isError ? "Could not load this article." : "Article not found"}</p>
        <Link href="/guides" className="text-secondary hover:text-primary border-b border-current pb-1 uppercase tracking-widest text-xs">All articles</Link>
      </div>
    );
  }

  const date = new Date(`${g.updated}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="bg-background min-h-screen text-foreground pt-36 pb-24">
      <div className="container mx-auto px-6 md:px-10">
        <Link href="/guides" className="inline-flex items-center gap-2 text-secondary hover:text-primary transition-colors mb-10 uppercase tracking-widest text-xs">
          <ArrowLeft size={14} /> All articles
        </Link>
        <article>
          <header className="mb-10">
            <h1 className="text-3xl md:text-5xl font-display text-primary leading-tight mb-4">{g.heading}</h1>
            <p className="text-sm text-foreground/70"><time dateTime={g.updated}>{date}</time> · {SITE_NAME}</p>
          </header>
          <div className="font-serif text-lg lg:text-xl text-foreground/85 leading-relaxed space-y-5">
            {g.body.map((b, i) => {
              if (typeof b === "string") return <p key={i}><Rich text={b} /></p>;
              if ("h" in b) return <h2 key={i} className="font-display text-2xl text-primary pt-6">{b.h}</h2>;
              if ("list" in b) return <ul key={i} className="list-disc pl-6 space-y-2.5">{b.list.map((t, j) => <li key={j}><Rich text={t} /></li>)}</ul>;
              return b.works.length === 0 ? null : (
                <div key={i} className="py-5 font-sans">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{b.works.map((w) => <WorkCard key={w.id} w={w} />)}</div>
                  {b.from && <Link href={`/paintings/${b.from.slug}`} className="inline-block mt-5 text-sm text-secondary underline underline-offset-4 hover:text-primary">All {b.from.count} works: {b.from.name}</Link>}
                </div>
              );
            })}
          </div>
        </article>

        {g.collections.length > 0 && (
          <section className="mt-16 pt-10 border-t border-border">
            <h2 className="font-display text-xl text-primary mb-5">Paintings for this article</h2>
            <CollectionLinks items={g.collections} />
          </section>
        )}
        {g.more.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-xl text-primary mb-5">More articles</h2>
            <ul className="space-y-3">
              {g.more.map((x) => <li key={x.slug}><Link href={`/guides/${x.slug}`} className="text-secondary underline underline-offset-4 hover:text-primary">{x.heading}</Link></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
