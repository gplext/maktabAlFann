import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";
import { usePageMeta, SITE_NAME } from "@/lib/seo";

/** /guides — the list of articles. */
export default function Guides() {
  usePageMeta({
    title: `Art Guides: Buying, Framing & Gifting Paintings | ${SITE_NAME}`,
    description: "Plain guides to Pakistani art: how to buy a painting online, choose calligraphy, pick the right size, compare oil and acrylic, give art as a gift and send it abroad.",
  });
  const { data, isLoading } = useQuery<{ slug: string; heading: string; description: string }[]>({
    queryKey: ["/guides"],
    queryFn: async () => { const r = await fetch("/api/guides"); if (!r.ok) throw new Error("guides"); return r.json(); },
  });
  return (
    <div className="bg-background min-h-screen text-foreground pt-32 pb-24">
      <div className="container mx-auto px-6 md:px-10">
        <h1 className="text-4xl md:text-6xl font-display text-primary mb-5 leading-tight">Articles</h1>
        <p className="text-lg font-serif text-foreground/75 leading-relaxed mb-12">Short, practical reading on choosing, buying and looking after Pakistani art.</p>
        {isLoading && <div className="min-h-screen"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>}
        <ul className="divide-y divide-border border-y border-border">
          {(data ?? []).map((g) => (
            <li key={g.slug}>
              <Link href={`/guides/${g.slug}`} className="block group py-7">
                <h2 className="font-display text-xl md:text-2xl text-primary group-hover:text-secondary transition-colors leading-snug">{g.heading}</h2>
                <p className="mt-2 text-foreground/70 leading-relaxed">{g.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
