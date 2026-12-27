/**
 * Visitor statistics (Admin → Visitors). No cookies and no outside service: a visitor is a code made from the
 * day, the address and the browser, so it can't be traced back and is different every day.
 */
import { createHash } from "node:crypto";
import type { Request } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { clientIp } from "./rateLimit";

const ROBOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|curl|wget|python|axios|node|monitor|facebookexternalhit|whatsapp|go-http|scan/i;
/** Pages of the shop front only: consoles, portals and sign-in are left out. */
const COUNTED = /^\/(?!(admin|staff|account|portals|collector|artist-portal|gallery-portal|sign-in|sign-up|api|assets)(\/|$))[a-z0-9/_-]{0,120}$/i;
const today = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10); // Pakistan time

const NAMES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"], [/bing\.com$/, "Bing"], [/(^|\.)(facebook|fb)\.com$/, "Facebook"], [/instagram\.com$/, "Instagram"], [/pinterest\./, "Pinterest"],
  [/whatsapp\.com$|wa\.me$/, "WhatsApp"], [/youtube\.com$|youtu\.be$/, "YouTube"], [/^t\.co$|twitter\.com$|x\.com$/, "X"], [/tiktok\.com$/, "TikTok"],
  [/chatgpt\.com$|openai\.com$/, "ChatGPT"], [/claude\.ai$/, "Claude"], [/perplexity\.ai$/, "Perplexity"], [/duckduckgo\.com$/, "DuckDuckGo"], [/yahoo\./, "Yahoo"],
];
/** Where the visit started: "" when it came from inside the site. */
function sourceOf(req: Request, referrer: unknown): string {
  if (typeof referrer !== "string") return "";
  if (!referrer) return "Direct";
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (host === (req.headers.host ?? "").split(":")[0]!.toLowerCase().replace(/^www\./, "")) return "";
    return (NAMES.find(([re]) => re.test(host))?.[1] ?? host).slice(0, 80);
  } catch { return "Direct"; }
}

export async function recordVisit(req: Request): Promise<void> {
  const agent = String(req.headers["user-agent"] ?? "");
  const raw = String((req.body as { path?: unknown })?.path ?? "");
  const path = raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  if (!agent || ROBOT.test(agent) || !COUNTED.test(path) || req.session?.isAdmin) return;
  const day = today();
  const visitor = createHash("sha256").update(`${day}|${clientIp(req)}|${agent}|${process.env.SESSION_SECRET ?? ""}`).digest("hex").slice(0, 20);
  const device = /ipad|tablet/i.test(agent) || (/android/i.test(agent) && !/mobile/i.test(agent)) ? "Tablet" : /mobi|iphone|android/i.test(agent) ? "Phone" : "Computer";
  await db.execute(sql`INSERT INTO site_visits (day, visitor, path, source, device) VALUES (${day}, ${visitor}, ${path}, ${sourceOf(req, (req.body as { from?: unknown }).from)}, ${device})
    ON CONFLICT (day, visitor, path) DO UPDATE SET views = LEAST(site_visits.views + 1, 1000)`);
}

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];

export async function visitReport(days: number) {
  const from = new Date(Date.parse(today()) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  await db.execute(sql`DELETE FROM site_visits WHERE day < ${today()}::date - 400`);
  const [perDay, pages, sources, devices, total] = await Promise.all([
    rows<{ day: string; visitors: number; views: number }>(sql`SELECT to_char(d, 'YYYY-MM-DD') AS day, count(DISTINCT v.visitor)::int AS visitors, coalesce(sum(v.views), 0)::int AS views
      FROM generate_series(${from}::date, ${today()}::date, '1 day') d LEFT JOIN site_visits v ON v.day = d::date GROUP BY d ORDER BY d`),
    rows<{ path: string; name: string | null; visitors: number; views: number }>(sql`SELECT p.path, coalesce(w.title || ' by ' || wa.name, a.name) AS name, p.visitors, p.views FROM (
        SELECT path, count(DISTINCT (day, visitor))::int AS visitors, sum(views)::int AS views FROM site_visits WHERE day >= ${from}::date GROUP BY path ORDER BY visitors DESC, views DESC, path LIMIT 25) p
      LEFT JOIN artworks w ON p.path = '/art/' || w.id LEFT JOIN artists wa ON wa.id = w.artist_id LEFT JOIN artists a ON p.path = '/artists/' || a.id ORDER BY p.visitors DESC, p.views DESC, p.path`),
    rows<{ name: string; visitors: number }>(sql`SELECT source AS name, count(DISTINCT (day, visitor))::int AS visitors FROM site_visits WHERE day >= ${from}::date AND source <> '' GROUP BY source ORDER BY visitors DESC, source LIMIT 15`),
    rows<{ name: string; visitors: number }>(sql`SELECT device AS name, count(DISTINCT (day, visitor))::int AS visitors FROM site_visits WHERE day >= ${from}::date GROUP BY device ORDER BY visitors DESC`),
    rows<{ visitors: number; views: number }>(sql`SELECT count(DISTINCT (day, visitor))::int AS visitors, coalesce(sum(views), 0)::int AS views FROM site_visits WHERE day >= ${from}::date`),
  ]);
  return { days, perDay, pages, sources, devices, visitors: total[0]?.visitors ?? 0, views: total[0]?.views ?? 0 };
}
