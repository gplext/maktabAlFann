import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";
import { usePageMeta, SITE_NAME } from "@/lib/seo";
import { uploadProps } from "@/lib/image";
import type { CollectionLink } from "@/components/work-card";
import { PaintingsNotes } from "@/components/page-notes";

const GROUPS = [["Subject", "By subject"], ["Medium", "By medium"], ["Colour", "By colour"], ["Size", "By size"], ["Price", "By price"]] as const;

/** /paintings — every subject, medium, colour, size and price page. */
export default function Paintings() {
  usePageMeta({
    title: `Pakistani Paintings by Subject, Size & Colour | ${SITE_NAME}`,
    description: "Find original Pakistani paintings by subject, medium, colour, size or price: calligraphy, old Lahore, landscapes, Sufi, oil, blue, large, and works under Rs 50,000.",
  });
  const { data, isLoading } = useQuery<(CollectionLink & { imageUrl: string })[]>({
    queryKey: ["/collections"],
    queryFn: async () => { const r = await fetch("/api/collections"); if (!r.ok) throw new Error("collections"); return r.json(); },
  });

  return (
    <div className="bg-background min-h-screen text-foreground pt-32 pb-24">
      <div className="container mx-auto max-w-7xl px-6 md:px-12">
        <header className="mb-14 max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-display text-primary mb-5 leading-tight">Paintings by subject, medium, colour and size</h1>
          <p className="text-lg font-serif text-foreground/75 leading-relaxed">
            Pick a starting point, or see <Link href="/art" className="text-secondary underline underline-offset-4 hover:text-primary">all artworks</Link> with search and filters.
          </p>
        </header>
        {isLoading && <div className="min-h-screen"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>}
        {GROUPS.map(([group, heading]) => {
          const items = (data ?? []).filter((c) => c.group === group);
          return items.length === 0 ? null : (
            <section key={group} className="mb-16">
              <h2 className="font-display text-2xl md:text-3xl text-primary mb-6 border-b border-border pb-3">{heading}</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {items.map((c) => (
                  <Link key={c.slug} href={`/paintings/${c.slug}`} className="block group">
                    <div className="aspect-[4/3] overflow-hidden bg-card border border-border">
                      <img {...uploadProps(c.imageUrl, "(min-width: 1024px) 300px, (min-width: 768px) 32vw, 40vw")} alt="" loading="lazy" decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    </div>
                    <h3 className="mt-3 font-display text-base text-foreground group-hover:text-primary transition-colors leading-snug">{c.name}</h3>
                    <p className="text-xs text-foreground/70 mt-0.5">{c.count} works</p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
        <PaintingsNotes />
      </div>
    </div>
  );
}
