import { Link } from "wouter";
import { SoldTag } from "@/components/sold-tag";
import { formatMoney } from "@/lib/money";
import { CARD_SIZES, picture } from "@/lib/image";

export type Work = {
  id: number; title: string; artistId: number; artistName: string; theme: string; artStyle: string | null; artCategory: string;
  medium: string; widthCm: number | null; heightCm: number | null; displayPrice: number | null; isSold: boolean; imageUrl: string; thumbnailUrl: string;
};
export type CollectionLink = { slug: string; name: string; label: string; group: "Subject" | "Medium" | "Price" | "Size" | "Colour"; count: number };

/** An artwork in a grid: picture, title, artist, medium and size, price. */
export function WorkCard({ w }: { w: Work }) {
  const facts = [w.medium, w.widthCm && w.heightCm ? `${w.widthCm} × ${w.heightCm} cm` : ""].filter(Boolean).join(", ");
  return (
    <Link href={`/art/${w.id}`} className="block group">
      <div className="relative aspect-[4/5] overflow-hidden bg-card border border-border">
        {w.isSold && <SoldTag />}
        <img {...picture(w, CARD_SIZES, [320, 480, 640])} alt={`${w.title}, ${w.medium || w.artCategory} by ${w.artistName}`} loading="lazy" decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
      </div>
      <div className="mt-3">
        <h3 className="text-sm font-display text-foreground group-hover:text-primary transition-colors line-clamp-2">{w.title}</h3>
        <p className="text-xs text-foreground/70 italic mt-0.5 line-clamp-1">{w.artistName}</p>
        {facts && <p className="text-[11px] text-foreground/70 mt-0.5 line-clamp-1">{facts}</p>}
        <p className="text-xs text-foreground/80 mt-1">{w.isSold ? "Sold" : w.displayPrice != null ? formatMoney(w.displayPrice) : "Price upon request"}</p>
      </div>
    </Link>
  );
}

/** Links to /paintings pages as a row of buttons. */
export function CollectionLinks({ items }: { items: CollectionLink[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((c) => (
        <li key={c.slug}>
          <Link href={`/paintings/${c.slug}`} className="inline-block border border-border bg-card px-4 py-2 text-xs text-foreground/70 hover:text-primary hover:border-primary transition-colors">
            {c.name} <span className="text-foreground/70">{c.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
