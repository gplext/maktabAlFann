import { db, artworksTable, artistsTable, artCategoriesTable, artStylesTable, paintMaterialsTable, baseTypesTable } from "@workspace/db";
import { and, asc, eq, sql, type SQL } from "drizzle-orm";
import { ON_SHOW, onShowOfArtist } from "./on-show";
import { COLLECTIONS, type CollectionDef, type CollectionWork } from "../content/collections";
import { GUIDES, type GuideDef } from "../content/guides";

/** A page with fewer works than this isn't shown, linked or listed for search engines. */
const MIN_WORKS = 6;
const TTL = 60_000;

let cache: { at: number; works: Promise<CollectionWork[]> } | null = null;

const worksWhere = (shown: SQL): Promise<CollectionWork[]> =>
  db
    .select({
      id: artworksTable.id, title: artworksTable.title, artistId: artistsTable.id, artistName: artistsTable.name,
      theme: artworksTable.theme, style: artStylesTable.name, category: artCategoriesTable.name,
      material: paintMaterialsTable.name, base: baseTypesTable.name, medium: artworksTable.medium,
      widthCm: artworksTable.widthCm, heightCm: artworksTable.heightCm, price: artworksTable.displayPrice, isSold: artworksTable.isSold,
      imageUrl: artworksTable.imageUrl, thumbnailUrl: artworksTable.thumbnailUrl,
      shortDescription: artworksTable.shortDescription, updatedAt: artworksTable.updatedAt,
    })
    .from(artworksTable)
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .innerJoin(artCategoriesTable, eq(artworksTable.artCategoryId, artCategoriesTable.id))
    .leftJoin(artStylesTable, eq(artworksTable.artStyleId, artStylesTable.id))
    .leftJoin(paintMaterialsTable, eq(artworksTable.paintMaterialId, paintMaterialsTable.id))
    .leftJoin(baseTypesTable, eq(artworksTable.baseTypeId, baseTypesTable.id))
    .where(and(eq(artworksTable.status, "approved"), eq(artistsTable.isVerified, "approved"), shown))
    .orderBy(asc(artworksTable.isSold), sql`(${artworksTable.displayPrice} IS NULL)`, asc(artworksTable.id))
    .then((rows) => rows.map((r) => ({
      ...r, theme: r.theme ?? "", medium: r.medium ?? "", shortDescription: r.shortDescription ?? "",
      widthCm: r.widthCm == null ? null : Number(r.widthCm), heightCm: r.heightCm == null ? null : Number(r.heightCm),
      price: r.price == null ? null : Number(r.price),
    })));

/** The works on an artist's own page: for sale, then some of the sold ones. */
export const worksOfArtist = (artistId: number) => worksWhere(and(eq(artworksTable.artistId, artistId), onShowOfArtist(artistId))!);

/** Every public artwork: for sale first (priced ones before "on request"), sold showpieces last. Refreshed once a minute. */
export function publicWorks(): Promise<CollectionWork[]> {
  if (!cache || Date.now() - cache.at > TTL) {
    const works = worksWhere(ON_SHOW);
    works.catch(() => { cache = null; });
    cache = { at: Date.now(), works };
  }
  return cache.works;
}

export type CollectionPage = {
  def: CollectionDef; works: CollectionWork[]; forSale: number;
  artists: { id: number; name: string; count: number }[];
  minPrice: number | null; maxPrice: number | null; priced: number;
};

/** All pages that have enough works right now. */
export async function collectionPages(): Promise<CollectionPage[]> {
  const all = await publicWorks();
  return COLLECTIONS.map((def) => {
    const works = all.filter(def.match);
    const forSale = works.filter((w) => !w.isSold);
    const by = new Map<number, { id: number; name: string; count: number }>();
    for (const w of works) by.set(w.artistId, { id: w.artistId, name: w.artistName, count: (by.get(w.artistId)?.count ?? 0) + 1 });
    const prices = forSale.map((w) => w.price).filter((p): p is number => p != null);
    return {
      def, works, forSale: forSale.length,
      artists: [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      minPrice: prices.length ? Math.min(...prices) : null, maxPrice: prices.length ? Math.max(...prices) : null, priced: prices.length,
    };
  }).filter((c) => c.works.length >= MIN_WORKS);
}

export async function collectionPage(slug: string): Promise<CollectionPage | null> {
  return (await collectionPages()).find((c) => c.def.slug === slug) ?? null;
}

const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;

/** "143 paintings for sale by 18 artists. 60 have a price shown, from Rs 15,000 to Rs 210,000; the rest are priced on request." */
export function summaryLine(c: CollectionPage): string {
  const parts = [`${c.forSale} ${c.forSale === 1 ? "work" : "works"} for sale by ${c.artists.length} ${c.artists.length === 1 ? "artist" : "artists"}.`];
  if (c.minPrice != null && c.maxPrice != null) {
    const range = c.minPrice === c.maxPrice ? `at ${rs(c.minPrice)}` : `from ${rs(c.minPrice)} to ${rs(c.maxPrice)}`;
    parts.push(c.priced === c.forSale ? `Prices run ${range}.` : `${c.priced} ${c.priced === 1 ? "has a price" : "have prices"} shown, ${range}; the rest are priced on request.`);
  } else parts.push("Prices are given on request.");
  return parts.join(" ");
}

export const linkOf = (c: CollectionPage) => ({ slug: c.def.slug, name: c.def.name, label: c.def.label, group: c.def.group, count: c.works.length });

/** The pages a painting belongs to, most specific (smallest) first. */
export async function collectionsOf(artworkId: number): Promise<CollectionPage[]> {
  return (await collectionPages())
    .filter((c) => c.works.some((w) => w.id === artworkId))
    .sort((a, b) => Number(a.def.group !== "Subject") - Number(b.def.group !== "Subject") || a.works.length - b.works.length);
}

/**
 * Works to show under a painting: from the same subject first, other artists and the same artist mixed.
 * Starts at the painting's own place in the list, so each painting links to different neighbours.
 */
export async function similarWorks(artworkId: number, limit = 8): Promise<CollectionWork[]> {
  const all = await publicWorks();
  const self = all.find((w) => w.id === artworkId);
  const pools = (await collectionsOf(artworkId)).filter((c) => c.def.group === "Subject").map((c) => c.works);
  if (self) pools.push(all.filter((w) => w.artistId === self.artistId));
  pools.push(all);
  const out = new Map<number, CollectionWork>();
  for (const pool of pools) {
    const list = pool.filter((w) => !w.isSold || w.id === artworkId);
    const at = Math.max(0, list.findIndex((w) => w.id === artworkId));
    for (let i = 1; i < list.length && out.size < limit; i++) {
      const w = list[(at + i) % list.length]!;
      if (w.id !== artworkId) out.set(w.id, w);
    }
    if (out.size >= limit) break;
  }
  return [...out.values()];
}

/** Guides that are published (a later date keeps a guide hidden until then). */
export const publishedGuides = (): GuideDef[] => {
  const today = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10); // Pakistan time
  return GUIDES.filter((g) => g.published <= today).sort((a, b) => b.published.localeCompare(a.published));
};
export const guideBySlug = (slug: string) => publishedGuides().find((g) => g.slug === slug) ?? null;

/** Works for a { works } row in a guide: for sale, one per artist where possible, none twice in the same guide. */
async function guideRow(slug: string, count: number, used: Set<number>): Promise<CollectionWork[]> {
  const c = await collectionPage(slug);
  if (!c) return [];
  const list = c.works.filter((w) => !w.isSold && !used.has(w.id));
  const seen = new Set<number>();
  const first = list.filter((w) => !seen.has(w.artistId) && seen.add(w.artistId));
  const row = [...first, ...list.filter((w) => !first.includes(w))].slice(0, count);
  for (const w of row) used.add(w.id);
  return row;
}

/** The guide's blocks, with each { works } row replaced by real paintings. */
export async function guideBlocks(g: Pick<GuideDef, "body">) {
  const used = new Set<number>();
  const out: (string | { h: string } | { list: string[] } | { works: CollectionWork[]; from: CollectionPage | null })[] = [];
  for (const b of g.body) {
    out.push(typeof b === "object" && "works" in b ? { works: await guideRow(b.works, b.count ?? 4, used), from: await collectionPage(b.works) } : b);
  }
  return out;
}

/** What the browser needs to draw a card. */
export const card = (w: CollectionWork) => ({
  id: w.id, title: w.title, artistId: w.artistId, artistName: w.artistName, theme: w.theme, artStyle: w.style, artCategory: w.category,
  medium: w.medium, widthCm: w.widthCm, heightCm: w.heightCm, displayPrice: w.price, isSold: w.isSold, imageUrl: w.imageUrl, thumbnailUrl: w.thumbnailUrl,
});
