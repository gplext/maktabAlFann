/**
 * What a page needs, sent along with it: the answers of its /api calls and its own script, so the
 * browser can draw the page as soon as it arrives instead of asking for each thing one after another.
 * Only public answers are included (they are fetched without the visitor's cookies).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { tinyReady } from "../routes/storage";
import { pictureSet, pictureUrl, type Pictured } from "./pictures";

/** A react-query key of the website, and the address that answers it. */
type Call = [key: unknown[], url: string];

function calls(page: string): Call[] {
  let m: RegExpExecArray | null;
  if ((m = /^\/shop(?:\/(sculptures|handicrafts))?$/.exec(page))) {
    const type = m[1] === "sculptures" ? "Sculptures" : "Handicrafts";
    return [
      ...(m[1] ? [[["/shop/items", { type }], `/shop/items?type=${type}`], [["/artworks", { craft: m[1] }], `/artworks?craft=${m[1]}&limit=200`]] as Call[] : [[["/shop/items", {}], "/shop/items"]] as Call[]),
      [["/shop/items", { type: "Frames" }], "/shop/items?type=Frames"], [["/frames"], "/frames"], [["/frames/preview-paintings"], "/frames/preview-paintings"],
    ];
  }
  if ((m = /^\/art\/(\d+)$/.exec(page))) {
    const id = Number(m[1]);
    return [
      [["/artworks", id], `/artworks/${id}`], [["/artworks/similar", id], `/artworks/${id}/similar`],
      [["/artworks", id, "addons"], `/artworks/${id}/addons`], [["/artworks/compatible-frames", id], `/artworks/${id}/compatible-frames`],
    ];
  }
  if ((m = /^\/artists\/(\d+)$/.exec(page))) { const id = Number(m[1]); return [[["/artists", id], `/artists/${id}`], [["/artists", id, "portfolio"], `/artists/${id}/portfolio`]]; }
  if ((m = /^\/paintings\/([a-z0-9-]+)$/.exec(page))) return [[["/collections", m[1]], `/collections/${m[1]}`]];
  if ((m = /^\/ur(?:\/([a-z0-9-]+))?$/.exec(page))) return [[["/ur", m[1] ?? "home"], `/ur/${m[1] ?? "home"}`]];
  if ((m = /^\/guides\/([a-z0-9-]+)$/.exec(page))) return [[["/guides", m[1]], `/guides/${m[1]}`]];
  if ((m = /^\/gallery\/([a-z0-9-]+)$/.exec(page))) return [[["/galleries", m[1]], `/galleries/${m[1]}`]];
  switch (page) {
    case "/": return [
      [["/artworks/featured"], "/artworks/featured"], [["/gallery/stats"], "/gallery/stats"], [["/carousels", "home-hero"], "/carousels/home-hero"],
      [["/artworks", { limit: 40 }], "/artworks?limit=40"], [["/artworks/discover-chips"], "/artworks/discover-chips"],
    ];
    case "/art": return [[["/artworks", { limit: 101, offset: 0 }], "/artworks?limit=101&offset=0"], [["/artworks/filters", {}], "/artworks/filters"]];
    case "/artists": return [[["/artists", {}], "/artists"], [["/artists", { level: "master" }], "/artists?level=master"], [["/artists/filters", "level=master"], "/artists/filters?level=master"], [["/carousels", "artists-featured"], "/carousels/artists-featured"]];
    case "/paintings": return [[["/collections"], "/collections"]];
    case "/guides": return [[["/guides"], "/guides"]];
    case "/gallery": return [[["/galleries/artworks"], "/galleries/artworks"]];
    case "/about": return [[["/gallery/about"], "/gallery/about"]];
  }
  return [];
}

/** The pages that are not in the main script (art-gallery/src/App.tsx). */
const LAZY: [RegExp, string][] = [
  [/^\/paintings$/, "paintings"], [/^\/paintings\/./, "painting-collection"], [/^\/guides$/, "guides"], [/^\/guides\/./, "guide-article"],
  [/^\/gallery\/./, "gallery-detail"], [/^\/about$/, "about"], [/^\/shop(\/|$)/, "shop"], [/^\/privacy$/, "privacy"], [/^\/terms$/, "terms"], [/^\/sitemap$/, "sitemap"], [/^\/delivery-returns$/, "delivery-returns"], [/^\/ur(\/|$)/, "urdu"],
];
type Manifest = Record<string, { file: string; imports?: string[] }>;
let manifest: Manifest | null = null;
/** The page's script and the shared pieces it needs, from the website's build. */
function scripts(page: string, staticDir: string): string[] {
  const name = LAZY.find(([re]) => re.test(page))?.[1];
  if (!name) return [];
  if (!manifest) {
    try { manifest = JSON.parse(readFileSync(path.join(staticDir, ".vite", "manifest.json"), "utf8")) as Manifest; } catch { manifest = {}; }
  }
  const found = new Set<string>();
  const add = (key: string) => {
    const chunk = manifest![key];
    if (!chunk || key === "index.html" || found.has(chunk.file)) return;
    found.add(chunk.file);
    chunk.imports?.forEach(add);
  };
  add(`src/pages/${name}.tsx`);
  return [...found];
}

/** A picture the page shows at once: the browser is told to fetch it early, at the size it will use. */
type Early = { src: string; srcset?: string; sizes?: string; media?: string; first?: boolean };
type Answer = { key: unknown[]; data: unknown };

const uploadId = (u: unknown) => /^\/api\/storage\/objects\/uploads\/([0-9a-f-]{36})$/.exec(String(u ?? ""))?.[1];
/** Any uploaded picture in several sizes. The same as uploadProps in art-gallery/src/lib/image.ts. */
const upload = (url: string, widths: number[], sizes: string): Early => ({ src: `${url}?w=${widths.at(-1)}`, srcset: widths.map((w) => `${url}?w=${w} ${w}w`).join(", "), sizes });

/** The sizes here are the ones the pages use: SHOP_SIZES, SLIDE_SIZES, MAIN_SIZES and PORTRAIT_SIZES in art-gallery/src/lib/image.ts. */
function earlyPictures(page: string, answers: Answer[]): Early[] {
  const of = <T>(first: string) => answers.find((a) => a.key[0] === first)?.data as T | undefined;
  if (page === "/") {
    // The first painting of the big slide show; upright phones get its middle (PHONE in art-gallery/src/components/hero-crossfade.tsx).
    const url = of<{ items?: { slideUrl?: string }[] }>("/carousels")?.items?.[0]?.slideUrl, phone = "(max-width: 640px) and (max-aspect-ratio: 5/8)";
    const slide: Early[] = url?.startsWith("/api/carousels/slide/") ? [{ src: `${url}&v=phone`, media: phone }, { src: url, media: `not all and ${phone}` }] : [];
    // The same picture and sizes as LogoPoster (art-gallery/src/components/logo-mark.tsx).
    return [{ src: "", srcset: "/images/logo-poster-448.webp 448w, /images/logo-poster-680.webp 680w, /images/logo-poster.webp 864w", sizes: "(min-width: 1024px) 18rem, (min-width: 640px) 16rem, 14rem", first: true }, ...slide];
  }
  if (/^\/art\/\d+$/.test(page)) {
    const a = answers.find((x) => x.key.length === 2 && x.key[0] === "/artworks")?.data as Pictured | undefined;
    const set = a && pictureSet(a, [640, 960, 1600]);
    return a && set ? [{ src: pictureUrl(a, 640), srcset: set, sizes: "(min-width: 1152px) 1024px, 100vw", first: true }] : [];
  }
  if (/^\/artists\/\d+$/.test(page)) {
    // The picture ArtistImage shows first (art-gallery/src/components/artist-image.tsx).
    const a = of<{ photoUrl?: string | null; coverImageUrl?: string | null }>("/artists");
    const photo = [a?.photoUrl, a?.coverImageUrl].find((u) => u?.trim() && !/picsum|placehold|placeholder/i.test(u));
    return photo && uploadId(photo) ? [{ ...upload(photo, [320, 480, 640, 960], "(min-width: 1024px) 420px, 90vw"), first: true }] : [];
  }
  if (page === "/shop") {
    const items = (of<{ type: string; imageUrl: string }[]>("/shop/items") ?? []).filter((i) => uploadId(i.imageUrl));
    // In the order of the page (TYPE_ORDER in art-gallery/src/pages/shop.tsx).
    return ["Reproductions", "AI Art"].flatMap((t) => items.filter((i) => i.type === t)).slice(0, 4)
      .map((i) => upload(i.imageUrl, [320, 480, 640], "(min-width: 1024px) 300px, (min-width: 768px) 32vw, 40vw"));
  }
  if (page === "/artists") {
    const slide = of<{ items?: { slideUrl?: string; imageUrl: string }[] }>("/carousels")?.items?.[0];
    const url = slide?.slideUrl ?? slide?.imageUrl;
    return url && uploadId(url) ? [{ ...upload(url, [640, 960, 1600], "100vw"), first: true }] : [];
  }
  return [];
}

/** The answers of the page's calls, the pictures it shows first, and a few blurred pixels of each picture in it. */
export async function pageData(page: string, query = false): Promise<{ answers: Answer[]; early: Early[]; tiny: Record<string, string> }> {
  // /art?artStyle=… asks for a filtered list; the answers of the plain page would be the wrong ones.
  const wanted = query && page === "/art" ? [] : calls(page);
  const base = `http://127.0.0.1:${process.env.PORT}/api`;
  const answers = (await Promise.all(wanted.map(async ([key, url]) => {
    try {
      const r = await fetch(base + url, { signal: AbortSignal.timeout(700), headers: { accept: "application/json" } });
      return r.ok ? { key, data: await r.json() as unknown } : null;
    } catch { return null; }
  }))).filter((a) => a !== null);
  const tiny: Record<string, string> = {};
  for (const [, id] of [...JSON.stringify(answers).matchAll(/\/objects\/uploads\/([0-9a-f-]{36})/g)].slice(0, 150)) {
    const ready = tinyReady(id!); // made by lib/ready-pictures.ts; a page never waits for them
    if (ready) tiny[id!.slice(0, 8)] = ready;
  }
  return { answers, early: earlyPictures(page, answers), tiny };
}

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const preload = (e: Early) =>
  `<link rel="preload" as="image"${e.src ? ` href="${attr(e.src)}"` : ""}${e.srcset ? ` imagesrcset="${attr(e.srcset)}" imagesizes="${attr(e.sizes ?? "100vw")}"` : ""}${e.media ? ` media="${attr(e.media)}"` : ""}${e.first ? ' fetchpriority="high"' : ""} />`;
const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

/** Adds the page's data and early downloads to its HTML. Anything slow or missing is left out: the page then asks for it itself. */
export async function withData(html: string, page: string, query: boolean, staticDir: string): Promise<string> {
  const { answers, early, tiny } = await pageData(page, query);
  const head = [...scripts(page, staticDir).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`), ...early.map(preload)];
  const data = answers.length ? `<script>window.__DATA__=${json(answers.map((a) => [a.key, a.data]))};window.__TINY__=${json(tiny)}</script>\n  ` : "";
  return html
    .replace(/<\/head>/i, () => `${head.map((h) => `  ${h}\n  `).join("")}</head>`)
    .replace(/<\/body>/i, () => `${data}</body>`);
}
