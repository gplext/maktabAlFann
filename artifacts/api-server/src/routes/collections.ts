import { Router, type IRouter } from "express";
import { card, collectionPage, collectionPages, collectionsOf, guideBlocks, guideBySlug, linkOf, publishedGuides, similarWorks, summaryLine } from "../lib/collections";

/** The /paintings pages (by subject, medium and price) and the /guides articles. */
const router: IRouter = Router();

router.get("/collections", async (_req, res): Promise<void> => {
  const pages = await collectionPages();
  // A different picture for each tile, even when a painting is on several pages.
  const used = new Set<number>();
  res.set("Cache-Control", "no-cache");
  res.json(pages.map((c) => {
    const w = c.works.find((x) => !x.isSold && x.imageUrl && !used.has(x.id)) ?? c.works[0]!;
    used.add(w.id);
    return { ...linkOf(c), imageUrl: w.imageUrl };
  }));
});

router.get("/collections/:slug", async (req, res): Promise<void> => {
  const pages = await collectionPages();
  const c = pages.find((x) => x.def.slug === req.params.slug);
  if (!c) { res.status(404).json({ error: "Page not found" }); return; }
  const { slug, name, label, group, title, description, intro, faq } = c.def;
  const guides = publishedGuides().filter((g) => c.def.guides.includes(g.slug)).map((g) => ({ slug: g.slug, heading: g.heading, description: g.description }));
  res.set("Cache-Control", "no-cache");
  res.json({
    slug, name, label, group, title, description, intro, faq, summary: summaryLine(c),
    artists: c.artists, works: c.works.map(card), guides,
    related: c.def.related.map((s) => pages.find((x) => x.def.slug === s)).filter((x) => !!x).map((x) => linkOf(x!)),
  });
});

/** For a painting's page: the /paintings pages it belongs to, and similar works. */
router.get("/artworks/:id/similar", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid artwork" }); return; }
  const [pages, works] = await Promise.all([collectionsOf(id), similarWorks(id)]);
  res.set("Cache-Control", "no-cache");
  res.json({ collections: pages.map(linkOf), works: works.map(card) });
});

router.get("/guides", (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json(publishedGuides().map((g) => ({ slug: g.slug, heading: g.heading, description: g.description, published: g.published })));
});

router.get("/guides/:slug", async (req, res): Promise<void> => {
  const g = guideBySlug(req.params.slug);
  if (!g) { res.status(404).json({ error: "Guide not found" }); return; }
  const body = (await guideBlocks(g)).map((b) =>
    typeof b === "object" && "works" in b ? { works: b.works.map(card), from: b.from ? linkOf(b.from) : null } : b);
  const pages = await collectionPages();
  res.set("Cache-Control", "no-cache");
  res.json({
    slug: g.slug, heading: g.heading, title: g.title, description: g.description, published: g.published, updated: g.updated, body,
    collections: g.collections.map((s) => pages.find((x) => x.def.slug === s)).filter((x) => !!x).map((x) => linkOf(x!)),
    more: publishedGuides().filter((x) => x.slug !== g.slug).slice(0, 3).map((x) => ({ slug: x.slug, heading: x.heading, description: x.description })),
  });
});

export default router;
