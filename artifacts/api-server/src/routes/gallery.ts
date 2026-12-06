import { Router, type IRouter } from "express";
import { db, galleryAboutTable, artworksTable, artistsTable } from "@workspace/db";
import { GetGalleryAboutResponse, GetGalleryStatsResponse } from "@workspace/api-zod";
import { publicGalleries } from "../lib/galleries";
import { sql, countDistinct } from "drizzle-orm";

const router: IRouter = Router();

/**
 * Shown on "Our Story" until the gallery_about table has its own row (a new, empty database has none).
 * Without it the page kept spinning while the browser retried a "not found".
 */
const DEFAULT_ABOUT = {
  id: 0,
  name: "Maktaba Al-Fann",
  founded: 2023,
  mission:
    "To bring the soulful art of Pakistan to collectors and art lovers everywhere — every work shown with its style, its technique and the story of the artist who made it.",
  history:
    "Maktaba Al-Fann — \"the library of art\" — is an online gallery of original Pakistani art, based in Lahore. " +
    "We work with established masters, practising painters and partner galleries to present landscapes, cityscapes, calligraphy, " +
    "miniatures, figurative work and modern painting from across the country, so collectors can discover each piece and the artist behind it.",
  vision:
    "A world where the visual culture of Pakistan — its Mughal miniatures, Sufi devotional art, calligraphy, city streets and mountain landscapes — " +
    "is recognised among the finest art anywhere, and where its artists can reach the collectors who love their work.",
  team: [],
};

router.get("/gallery/about", async (_req, res): Promise<void> => {
  const rows = await db.select().from(galleryAboutTable).limit(1);
  res.json(GetGalleryAboutResponse.parse(rows[0] ?? DEFAULT_ABOUT));
});

/** Public contact details for the footer and Contact page (from env; empty when not set). */
router.get("/gallery/contact", (_req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.json({
    whatsapp: (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, ""),
    email: (process.env.CONTACT_EMAIL ?? "").trim(),
    city: "Lahore, Pakistan",
  });
});

router.get("/gallery/stats", async (_req, res): Promise<void> => {
  const [artworkStats] = await db
    .select({
      totalArtworks: sql<number>`count(*)::int`,
      artTypes: sql<number>`count(distinct ${artworksTable.artStyleId})::int`,
      featuredCount: sql<number>`sum(case when ${artworksTable.isFeatured} then 1 else 0 end)::int`,
      availableArtworks: sql<number>`count(*) filter (where ${artworksTable.status} = 'approved' and ${artworksTable.isSold} = false)::int`,
      soldArtworks: sql<number>`count(*) filter (where ${artworksTable.status} = 'approved' and ${artworksTable.isSold} = true)::int`,
    })
    .from(artworksTable);

  const [artistStats] = await db
    .select({
      totalArtists: sql<number>`count(*)::int`,
      countriesRepresented: countDistinct(artistsTable.country),
    })
    .from(artistsTable);

  res.json(
    GetGalleryStatsResponse.parse({
      totalArtworks: artworkStats?.totalArtworks ?? 0,
      totalArtists: artistStats?.totalArtists ?? 0,
      countriesRepresented: artistStats?.countriesRepresented ?? 0,
      artTypes: artworkStats?.artTypes ?? 0,
      featuredCount: artworkStats?.featuredCount ?? 0,
      availableArtworks: artworkStats?.availableArtworks ?? 0,
      soldArtworks: artworkStats?.soldArtworks ?? 0,
    })
  );
});

/** Public "Gallery" page: every approved partner gallery that has public artworks. */
router.get("/galleries/artworks", async (_req, res): Promise<void> => {
  res.json(await publicGalleries());
});

/** One gallery's own page: /gallery/<slug>, e.g. /gallery/noor-atelier. */
router.get("/galleries/:slug", async (req, res): Promise<void> => {
  const gallery = (await publicGalleries()).find((g) => g.slug === String(req.params.slug).toLowerCase());
  if (!gallery) return void res.status(404).json({ error: "Gallery not found" });
  res.json(gallery);
});

export default router;
