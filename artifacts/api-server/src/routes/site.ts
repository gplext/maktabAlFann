import { Router, type IRouter } from "express";
import { requirePermission } from "../lib/permissions";
import { rateLimit } from "../lib/rateLimit";
import { saveSetting, soldSettings } from "../lib/settings";
import { recordVisit, visitReport } from "../lib/visits";
import { pageData } from "../lib/page-data";
import { urduPage } from "../lib/urdu";

/** Site settings, visitor statistics and the Urdu pages. */
const router: IRouter = Router();

router.post("/visit", rateLimit({ name: "visit", limit: 120, windowMs: 60_000 }), (req, res) => {
  res.status(204).end(); // the visitor never waits for it
  recordVisit(req).catch((err) => req.log?.warn({ err }, "visit not counted"));
});

/** Everything a page needs in one answer: asked for when a visitor points at a link, so the page is ready at the click. */
router.get("/page-data", rateLimit({ name: "page-data", limit: 240, windowMs: 60_000 }), async (req, res): Promise<void> => {
  const { answers, early, tiny } = await pageData(String(req.query.path ?? ""));
  res.set("Cache-Control", "no-store");
  res.json({ data: answers.map((a) => [a.key, a.data]), early, tiny });
});

router.get("/admin/visits", requirePermission("artworks.view"), async (req, res): Promise<void> => {
  const days = Number(req.query.days);
  res.set("Cache-Control", "no-store");
  res.json(await visitReport([7, 30, 90, 365].includes(days) ? days : 30));
});

router.get("/admin/sold-settings", requirePermission("artworks.view"), async (_req, res): Promise<void> => { res.json(await soldSettings()); });
router.put("/admin/sold-settings", requirePermission("artworks.approve"), async (req, res): Promise<void> => {
  const { inLists, perArtist } = (req.body ?? {}) as { inLists?: unknown; perArtist?: unknown };
  const ok = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
  if (!ok(inLists, 500) || !ok(perArtist, 100)) { res.status(400).json({ error: "Enter whole numbers: 0 to 500 for the lists, 0 to 100 for each artist." }); return; }
  await saveSetting("sold_in_lists", inLists);
  await saveSetting("sold_per_artist", perArtist);
  res.json(await soldSettings());
});

router.get("/ur/:slug", async (req, res): Promise<void> => {
  const page = await urduPage(String(req.params.slug));
  if (!page) { res.status(404).json({ error: "Page not found" }); return; }
  res.set("Cache-Control", "no-cache");
  res.json(page);
});

export default router;
