/**
 * What a page needs, sent along with it: the answers of its /api calls and its own script, so the
 * browser can draw the page as soon as it arrives instead of asking for each thing one after another.
 * Only public answers are included (they are fetched without the visitor's cookies).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { pictureSet, pictureUrl, type Pictured } from "./pictures";

/** A react-query key of the website, and the address that answers it. */
type Call = [key: unknown[], url: string];

function calls(page: string): Call[] {
  let m: RegExpExecArray | null;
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

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const preloadImage = (srcset: string, sizes: string, src = "") =>
  `<link rel="preload" as="image"${src ? ` href="${attr(src)}"` : ""} imagesrcset="${attr(srcset)}" imagesizes="${attr(sizes)}" fetchpriority="high" />`;

/** Adds the page's data and early downloads to its HTML. Anything slow or missing is left out: the page then asks for it itself. */
export async function withData(html: string, page: string, query: boolean, staticDir: string): Promise<string> {
  // /art?artStyle=… asks for a filtered list; the answers of the plain page would be the wrong ones.
  const wanted = query && page === "/art" ? [] : calls(page);
  const base = `http://127.0.0.1:${process.env.PORT}/api`;
  const answers = (await Promise.all(wanted.map(async ([key, url]) => {
    try {
      const r = await fetch(base + url, { signal: AbortSignal.timeout(700), headers: { accept: "application/json" } });
      return r.ok ? { key, data: await r.json() as unknown } : null;
    } catch { return null; }
  }))).filter((a) => a !== null);

  const head = scripts(page, staticDir).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`);
  if (page === "/") {
    // The same picture and sizes as LogoPoster (art-gallery/src/components/logo-mark.tsx).
    head.push(preloadImage("/images/logo-poster-448.webp 448w, /images/logo-poster-680.webp 680w, /images/logo-poster.webp 864w", "(min-width: 1024px) 18rem, (min-width: 640px) 16rem, 14rem"));
  } else if (/^\/art\/\d+$/.test(page)) {
    // The same sizes as MAIN_WIDTHS and MAIN_SIZES (art-gallery/src/lib/image.ts).
    const a = answers.find((x) => x.key.length === 2 && x.key[0] === "/artworks")?.data as Pictured | undefined;
    const set = a && pictureSet(a, [640, 960, 1600]);
    if (a && set) head.push(preloadImage(set, "(min-width: 1152px) 1024px, 100vw", pictureUrl(a, 640)));
  }
  if (/^\/artists\/\d+$/.test(page)) {
    // The picture ArtistImage shows first (art-gallery/src/components/artist-image.tsx).
    const a = answers[0]?.data as { photoUrl?: string | null; coverImageUrl?: string | null } | undefined;
    const photo = [a?.photoUrl, a?.coverImageUrl].find((u) => u?.trim() && !/picsum|placehold|placeholder/i.test(u));
    if (photo?.startsWith("/api/storage/objects/uploads/")) head.push(`<link rel="preload" as="image" href="${attr(photo)}?w=960" fetchpriority="high" />`);
  }
  const data = answers.length ? `<script>window.__DATA__=${JSON.stringify(answers.map((a) => [a.key, a.data])).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")}</script>\n  ` : "";
  return html
    .replace(/<\/head>/i, () => `${head.map((h) => `  ${h}\n  `).join("")}</head>`)
    .replace(/<\/body>/i, () => `${data}</body>`);
}
