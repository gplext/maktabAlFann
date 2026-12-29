import express, { type Express } from "express";
import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import { handleStripeEvent, verifyStripeSignature } from "./lib/orders";
import router from "./routes";
import { logger } from "./lib/logger";
import { pageMeta, renderHead, robotsTxt, sitemapXml, indexHtml } from "./lib/seo";
import { pageBody, withBody } from "./lib/page-body";
import { withData } from "./lib/page-data";
import { servePicture } from "./lib/pictures";

const app: Express = express();

// Security headers (also a trust signal for search engines). No "X-Powered-By: Express".
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000");
  next();
});

// Domain move: requests to an old address (REDIRECT_FROM_HOSTS, e.g. "art.saadgul.com") are sent
// permanently (301) to the same page on SITE_URL, so links, bookmarks and Google rankings carry over.
// Off until both settings are set. Search Console verification files stay reachable on the old host.
// "www." + the site's own address always goes to the address without www, so Google sees one site, not two.
const siteUrl = (process.env.SITE_URL ?? "").replace(/\/$/, "");
const oldHosts = (process.env.REDIRECT_FROM_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
if (siteUrl) {
  const target = new URL(siteUrl).hostname.toLowerCase();
  oldHosts.push(target.startsWith("www.") ? target.slice(4) : `www.${target}`);
  app.use((req, res, next) => {
    const host = (req.headers.host ?? "").split(":")[0]!.toLowerCase();
    if (host === target || !oldHosts.includes(host) || /^\/google[0-9a-f]+\.html$/.test(req.path)) return next();
    res.redirect(req.method === "GET" || req.method === "HEAD" ? 301 : 308, siteUrl + req.originalUrl);
  });
}

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// Credentialed CORS must not reflect every origin. Same-origin requests (the
// site and /api on one domain) don't need CORS at all; list any other front-end
// origins in CORS_ORIGINS (comma-separated). Development stays permissive.
const corsOrigins = (process.env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({
  credentials: true,
  origin: corsOrigins.length ? corsOrigins : process.env.NODE_ENV !== "production",
}));

// Stripe webhook needs the raw body for its signature check, so it is mounted
// before the JSON parser.
app.post("/api/payments/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  if (!verifyStripeSignature(req.body as Buffer, req.header("stripe-signature"))) {
    res.status(400).json({ error: "Invalid signature" });
    return;
  }
  try {
    await handleStripeEvent(JSON.parse((req.body as Buffer).toString("utf8")));
    res.json({ received: true });
  } catch (err) {
    req.log?.error({ err }, "Stripe webhook failed");
    res.status(500).json({ error: "Webhook handling failed" });
  }
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const isProduction = process.env.NODE_ENV === "production";

// A predictable session secret means anyone can forge an admin session cookie.
// Fail at boot rather than run insecurely.
if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set in production.");
}

// Required for `secure` cookies to be set at all behind a TLS-terminating
// proxy: without it Express sees plain HTTP on the internal hop, decides the
// connection is insecure, and silently drops the cookie — which would lock you
// out of the admin console.
if (isProduction) app.set("trust proxy", 1);

// Sessions live in Postgres so sign-ins survive restarts and multiple processes.
const PgStore = connectPgSimple(session);

app.use(
  session({
    store: new PgStore({ pool, tableName: "user_sessions", createTableIfMissing: false, pruneSessionInterval: 60 * 15 }),
    secret: process.env.SESSION_SECRET ?? "dev-secret-change-in-prod",
    resave: false,
    saveUninitialized: false,
    // Don't advertise Express in the cookie name.
    name: "maktaba.sid",
    cookie: {
      httpOnly: true,
      // Was hardcoded to false, so the admin session cookie travelled in clear
      // over plain HTTP and could be lifted off the wire.
      secure: isProduction,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

// Visitors stay on HTTP/2. HTTP/3 runs over UDP, which internet providers in Pakistan slow down badly: from
// Lahore the same 1 MB picture took 1.6 seconds over HTTP/2 and more than a minute over HTTP/3. The server's
// proxy offers HTTP/3 to browsers; this tells them to forget it.
app.use((_req, res, next) => { res.setHeader("Alt-Svc", "clear"); next(); });

app.use("/api", router);
// Artwork pictures at readable addresses.
app.get("/pictures/*path", servePicture);

// Production (Docker / Coolify): the same server also serves the built website,
// so the site and /api share one domain. STATIC_DIR = artifacts/art-gallery/dist/public.
const staticDir = process.env.STATIC_DIR;
if (staticDir && fs.existsSync(path.join(staticDir, "index.html"))) {
  // Vite bundles have a content hash in the file name, so they never change: cache for a year.
  app.use("/assets", express.static(path.join(staticDir, "assets"), { immutable: true, maxAge: "365d", index: false }));
  // Other public files (logo, artwork images, frame textures): cache for a week.
  // redirect:false: folders such as /artworks share names with site pages, so never redirect to "/artworks/".
  app.use(express.static(staticDir, { maxAge: "7d", index: false, redirect: false }));
  // robots.txt and sitemap.xml are generated (sitemap lists every public artwork and artist).
  app.get("/robots.txt", (req, res) => {
    res.type("text/plain").setHeader("Cache-Control", "public, max-age=3600");
    res.send(robotsTxt(req));
  });
  app.get("/sitemap.xml", async (req, res) => {
    try {
      res.type("application/xml").setHeader("Cache-Control", "public, max-age=3600");
      res.send(await sitemapXml(req));
    } catch (err) {
      req.log?.error({ err }, "sitemap failed");
      res.status(500).type("text/plain").send("Sitemap unavailable");
    }
  });
  // Every other GET outside /api, /assets and /pictures is a page of the single-page app. The server
  // fills in that page's title, description, share image and structured data, and answers
  // 404 for pages that don't exist. index.html is never cached, so a new deploy shows at once.
  // Contact details now live at the end of Our Story.
  app.get("/contact", (_req, res) => res.redirect(301, "/about#contact"));
  // Sculptures and handicrafts moved from Specialty Art to the shop.
  app.get("/specialty", (_req, res) => res.redirect(301, "/shop"));
  app.get(/^(?!\/(api|assets|pictures)(\/|$)).*/, async (req, res) => {
    const meta = await pageMeta(req, req.path);
    res.status(meta.status).setHeader("Cache-Control", "no-cache");
    if (meta.noindex) res.setHeader("X-Robots-Tag", "noindex");
    let html = renderHead(indexHtml(staticDir), meta);
    // What the page would ask for next (never holds the page back).
    const page = req.path.length > 1 ? req.path.replace(/\/+$/, "") : req.path;
    if (meta.status === 200) html = await withData(html, page, req.originalUrl.includes("?"), staticDir).catch(() => html);
    // The page's words and links, for search engines and slow connections (never holds the page back).
    const body = meta.status === 200 && !meta.noindex ? await pageBody(req.path, staticDir).catch(() => "") : "";
    res.type("html").send(withBody(html, body));
  });
}

export default app;
