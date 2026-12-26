import { and, asc, desc, eq } from "drizzle-orm";
import {
  db, artworksTable, artistsTable, galleriesTable, galleryArtworksTable, artCategoriesTable, artStylesTable,
} from "@workspace/db";
import { ON_SHOW } from "./on-show";
import { publicWorks } from "./collections";

/** "Noor Atelier" → "noor-atelier" (used in /gallery/<slug>). */
export function slugify(name: string): string {
  return name
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 80) || "gallery";
}

export type PublicGalleryArtwork = {
  id: number; title: string; imageUrl: string; year: number; theme: string;
  artistId: number; artistName: string; artCategory: string; artStyle: string | null; displayPrice: number | null; isSold: boolean;
};
export type PublicGallery = {
  id: number; slug: string; name: string; description: string; city: string; country: string;
  websiteUrl: string; logoUrl: string; artworks: PublicGalleryArtwork[];
};

/**
 * Approved partner galleries with the public artworks they uploaded (newest first).
 * Galleries without public artworks are left out. Each gets a unique slug; if two
 * galleries share a name, the later one gets "-<id>" added.
 */
export async function publicGalleries(): Promise<PublicGallery[]> {
  const rows = await db
    .select({
      galleryId: galleriesTable.id,
      galleryName: galleriesTable.name,
      description: galleriesTable.description,
      city: galleriesTable.city,
      country: galleriesTable.country,
      websiteUrl: galleriesTable.websiteUrl,
      logoUrl: galleriesTable.logoUrl,
      id: artworksTable.id,
      title: artworksTable.title,
      imageUrl: artworksTable.imageUrl,
      thumbnailUrl: artworksTable.thumbnailUrl,
      year: artworksTable.year,
      theme: artworksTable.theme,
      artistId: artistsTable.id,
      artistName: artistsTable.name,
      artCategory: artCategoriesTable.name,
      artStyle: artStylesTable.name,
      displayPrice: artworksTable.displayPrice,
      isSold: artworksTable.isSold,
    })
    .from(galleryArtworksTable)
    .innerJoin(galleriesTable, eq(galleryArtworksTable.galleryId, galleriesTable.id))
    .innerJoin(artworksTable, eq(galleryArtworksTable.artworkId, artworksTable.id))
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .innerJoin(artCategoriesTable, eq(artworksTable.artCategoryId, artCategoriesTable.id))
    .leftJoin(artStylesTable, eq(artworksTable.artStyleId, artStylesTable.id))
    .where(and(
      eq(galleriesTable.status, "approved"),
      eq(artworksTable.status, "approved"),
      eq(artistsTable.isVerified, "approved"),
      ON_SHOW,
    ))
    .orderBy(asc(galleriesTable.name), asc(galleriesTable.id), asc(artworksTable.isSold), desc(galleryArtworksTable.createdAt), desc(artworksTable.id)); // sold showcase last

  const galleries = new Map<number, PublicGallery>();
  const usedSlugs = new Set<string>();
  for (const r of rows) {
    if (!galleries.has(r.galleryId)) {
      let slug = slugify(r.galleryName);
      if (usedSlugs.has(slug)) slug = `${slug}-${r.galleryId}`;
      usedSlugs.add(slug);
      galleries.set(r.galleryId, {
        id: r.galleryId, slug, name: r.galleryName, description: r.description, city: r.city,
        country: r.country, websiteUrl: r.websiteUrl, logoUrl: r.logoUrl, artworks: [],
      });
    }
    galleries.get(r.galleryId)!.artworks.push({
      id: r.id, title: r.title, imageUrl: r.thumbnailUrl || r.imageUrl, year: r.year, theme: r.theme,
      artistId: r.artistId, artistName: r.artistName, artCategory: r.artCategory, artStyle: r.artStyle,
      displayPrice: r.displayPrice == null ? null : Number(r.displayPrice), isSold: r.isSold,
    });
  }
  return [...galleries.values()];
}

export type GalleryPage = PublicGallery & { summary: string; artists: { id: number; name: string; count: number }[] };

/** One gallery with a line of facts about its works and the artists it shows, most works first. */
export async function galleryPage(slug: string): Promise<GalleryPage | null> {
  const g = (await publicGalleries()).find((x) => x.slug === slug);
  if (!g) return null;
  const artists = new Map<number, { id: number; name: string; count: number }>();
  for (const a of g.artworks) {
    const known = artists.get(a.artistId);
    if (known) known.count++; else artists.set(a.artistId, { id: a.artistId, name: a.artistName, count: 1 });
  }
  const own = new Set(g.artworks.map((a) => a.id));
  const works = (await publicWorks()).filter((w) => own.has(w.id));
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  // The three most used mediums, written the way the works are labelled ("oil on canvas").
  const mediums = new Map<string, number>();
  for (const w of works) { const m = w.medium.trim().toLowerCase(); if (m) mediums.set(m, (mediums.get(m) ?? 0) + 1); }
  const top = [...mediums].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m]) => m);
  const sized = works.filter((w) => w.widthCm && w.heightCm).sort((a, b) => a.widthCm! * a.heightCm! - b.widthCm! * b.heightCm!);
  const dims = (w: { widthCm: number | null; heightCm: number | null }) => `${w.widthCm} × ${w.heightCm} cm`;
  const summary = [
    `${count(g.artworks.length, "work")} by ${count(artists.size, "artist")}.`,
    top.length ? `Mostly ${top.length > 1 ? `${top.slice(0, -1).join(", ")} and ${top.at(-1)}` : top[0]}.` : "",
    sized.length > 1 ? `Sizes run from ${dims(sized[0]!)} to ${dims(sized.at(-1)!)}.` : "",
  ].filter(Boolean).join(" ");
  return { ...g, summary, artists: [...artists.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) };
}
