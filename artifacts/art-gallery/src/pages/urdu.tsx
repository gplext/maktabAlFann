import { Fragment, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Loader2 } from "lucide-react";
import { usePageMeta, SITE_NAME } from "@/lib/seo";
import { WorkCard, type Work } from "@/components/work-card";

type Block = string | { h: string } | { list: string[] } | { works: Work[] };
type Page = { slug: string; en: string; heading: string; title: string; description: string; body: Block[]; menu: { href: string; name: string }[] };
const link = "text-secondary underline decoration-1 underline-offset-[10px] hover:text-primary";

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\]\(\/[^)\s]*\))/).map((part, i) => {
        const m = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part);
        return m ? <Link key={i} href={m[2]!} className={link}>{m[1]}</Link> : <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** /ur and /ur/<slug>: the pages in Urdu (words in api-server/src/content/urdu.ts). */
export default function Urdu() {
  const { slug = "home" } = useParams<{ slug?: string }>();
  const { data: page, isLoading, isError } = useQuery<Page | null>({
    queryKey: ["/ur", slug],
    queryFn: async () => {
      const r = await fetch(`/api/ur/${encodeURIComponent(slug)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("urdu");
      return r.json();
    },
  });
  usePageMeta(page ? { title: page.title, description: page.description } : page === null ? { title: `Page not found | ${SITE_NAME}`, noindex: true } : null);
  useEffect(() => {
    document.documentElement.lang = "ur";
    return () => { document.documentElement.lang = "en"; };
  }, []);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;
  if (!page || isError) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-background text-center px-6 pt-28">
        <p className="urdu text-2xl text-primary mb-6" dir="rtl">{isError ? "صفحہ نہیں کھل سکا۔" : "یہ صفحہ موجود نہیں۔"}</p>
        <Link href="/ur" className="urdu text-secondary underline underline-offset-8" dir="rtl">صفحۂ اول</Link>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen text-foreground pt-32 pb-24">
      <div className="container mx-auto px-6 md:px-10 max-w-5xl">
        <p className="mb-6" lang="en"><Link href={page.en} className="text-sm text-secondary underline underline-offset-4 hover:text-primary">This page in English</Link></p>
        <article dir="rtl" className="urdu">
          <h1 className="text-3xl md:text-5xl text-primary mb-8">{page.heading}</h1>
          <div className="text-lg md:text-xl text-foreground/85 space-y-5">
            {page.body.map((b, i) => {
              if (typeof b === "string") return <p key={i}><Rich text={b} /></p>;
              if ("h" in b) return <h2 key={i} className="text-2xl md:text-3xl text-primary pt-6"><Rich text={b.h} /></h2>;
              if ("list" in b) return <ul key={i} className="list-disc pr-6 space-y-2">{b.list.map((t, j) => <li key={j}><Rich text={t} /></li>)}</ul>;
              // The cards keep the names as the artists gave them, in English.
              return b.works.length === 0 ? null : <div key={i} dir="ltr" lang="en" className="latin py-5 grid grid-cols-2 sm:grid-cols-4 gap-4 leading-normal">{b.works.map((w) => <WorkCard key={w.id} w={w} />)}</div>;
            })}
          </div>
          <nav aria-label="اردو کے صفحات" className="mt-16 pt-8 border-t border-border">
            <h2 className="text-xl text-primary mb-4">اردو کے صفحات</h2>
            <ul className="flex flex-wrap gap-2">
              {page.menu.map((m) => (
                <li key={m.href}><Link href={m.href} aria-current={(slug === "home" ? "/ur" : `/ur/${slug}`) === m.href ? "page" : undefined}
                  className="inline-block border border-border bg-card px-4 py-1 text-sm text-foreground/80 hover:text-primary hover:border-primary transition-colors aria-[current=page]:border-primary aria-[current=page]:text-primary">{m.name}</Link></li>
              ))}
            </ul>
          </nav>
        </article>
      </div>
    </div>
  );
}
