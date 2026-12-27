/**
 * The words and links of a page as plain HTML, placed inside <div id="root"> before the page is sent.
 *
 * The site itself is drawn in the browser by React, which replaces this as soon as it starts. Search
 * engines, link previews and AI assistants that don't run JavaScript would otherwise get an empty page.
 * It says the same as the real page, and visitors only see it when the scripts take over 3 seconds to load.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, artworksTable, artistsTable, artCategoriesTable, artStylesTable, paintMaterialsTable, baseTypesTable, shopItemsTable } from "@workspace/db";
import { galleryAbout } from "./about";
import { galleryPage, publicGalleries } from "./galleries";
import { pictureUrl } from "./pictures";
import { collectionPage, collectionPages, collectionsOf, guideBlocks, guideBySlug, publicWorks, publishedGuides, similarWorks, summaryLine, worksOfArtist, type CollectionPage } from "./collections";
import type { CollectionWork } from "../content/collections";
import { CRAFT_PAGES, craftItems } from "./specialty";
import { urduDef, urduPages, urduPath } from "./urdu";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;
const p = (s: string | null | undefined) => (s?.trim() ? `<p>${esc(s.trim())}</p>` : "");
const paras = (s: string | null | undefined) => (s ?? "").split(/\n\s*\n/).map(p).join("");
const ul = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : "");
const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
const size = (w: number | null, h: number | null) => (w && h ? `${w} × ${h} cm` : "");

/** "Title by Artist, oil on canvas, 76 × 61 cm, Rs 45,000" with a link. */
const workItem = (w: CollectionWork) =>
  `${link(`/art/${w.id}`, w.title)} by ${esc(w.artistName)}${[w.medium, size(w.widthCm, w.heightCm), w.isSold ? "sold" : w.price != null ? rs(w.price) : ""].filter(Boolean).map((x) => `, ${esc(x)}`).join("")}`;
const works = (list: CollectionWork[]) => ul(list.map(workItem));
const pageLinks = (list: CollectionPage[]) => ul(list.map((c) => `${link(`/paintings/${c.def.slug}`, c.def.name)} (${c.works.length})`));
const guideLinks = () => ul(publishedGuides().map((g) => link(`/guides/${g.slug}`, g.heading)));

/** [words](/path) in a guide's text → a link; everything else is plain text. */
const rich = (s: string) => s.split(/(\[[^\]]+\]\(\/[^)\s]*\))/).map((part) => {
  const m = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part);
  return m ? link(m[2]!, m[1]!) : esc(part);
}).join("");

const approvedArtists = () =>
  db.select({ id: artistsTable.id, name: artistsTable.name }).from(artistsTable)
    .where(and(eq(artistsTable.isVerified, "approved"), sql`EXISTS (SELECT 1 FROM artworks w WHERE w.artist_id = ${artistsTable.id} AND w.status = 'approved')`))
    .orderBy(asc(artistsTable.name));

async function artworkBody(id: number): Promise<string> {
  const [a] = await db
    .select({
      title: artworksTable.title, imageUrl: artworksTable.imageUrl, shortDescription: artworksTable.shortDescription, history: artworksTable.history,
      medium: artworksTable.medium, theme: artworksTable.theme, year: artworksTable.year, widthCm: artworksTable.widthCm, heightCm: artworksTable.heightCm,
      price: artworksTable.displayPrice, isSold: artworksTable.isSold, category: artCategoriesTable.name, style: artStylesTable.name,
      material: paintMaterialsTable.name, base: baseTypesTable.name,
      artistId: artistsTable.id, artistName: artistsTable.name, bio: artistsTable.biography,
    })
    .from(artworksTable)
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .innerJoin(artCategoriesTable, eq(artworksTable.artCategoryId, artCategoriesTable.id))
    .leftJoin(artStylesTable, eq(artworksTable.artStyleId, artStylesTable.id))
    .leftJoin(paintMaterialsTable, eq(artworksTable.paintMaterialId, paintMaterialsTable.id))
    .leftJoin(baseTypesTable, eq(artworksTable.baseTypeId, baseTypesTable.id))
    .where(eq(artworksTable.id, id));
  if (!a) return "";
  const facts: [string, string | null | undefined][] = [
    ["Artist", a.artistName], ["Subject", a.theme], ["Style", a.style], ["Art type", a.category], ["Medium", a.medium || [a.material, a.base].filter(Boolean).join(" on ")],
    ["Size", size(a.widthCm, a.heightCm)], ["Year", a.year ? String(a.year) : ""],
    ["Price", a.isSold ? "Sold" : a.price != null ? rs(Number(a.price)) : "Price upon request"],
  ];
  const [pages, similar] = await Promise.all([collectionsOf(id), similarWorks(id)]);
  return [
    `<h1>${esc(a.title)}</h1><p>by ${link(`/artists/${a.artistId}`, a.artistName)}</p>`,
    a.imageUrl ? `<img src="${esc(pictureUrl({ id, title: a.title, artistName: a.artistName, imageUrl: a.imageUrl }, 960))}" alt="${esc(`${a.title} — ${a.style || a.category} by ${a.artistName}`)}" />` : "",
    `<h2>About This Work</h2>`, a.history?.trim() ? paras(a.history) : p(a.shortDescription),
    ul(facts.filter(([, v]) => v).map(([k, v]) => `${k}: ${esc(v!)}`)),
    // The first paragraph only: the whole biography belongs to the artist's own page.
    a.bio?.trim() ? `<h2>The Artist</h2>${p(a.bio.trim().split(/\n\s*\n/)[0])}<p>${link(`/artists/${a.artistId}`, `More about ${a.artistName}`)}</p>` : "",
    pages.length ? `<h2>More like this</h2>${pageLinks(pages)}` : "",
    similar.length ? `<h2>Similar works</h2>${works(similar)}` : "",
  ].join("");
}

async function artistBody(id: number): Promise<string> {
  const [a] = await db.select().from(artistsTable).where(eq(artistsTable.id, id));
  if (!a) return "";
  const own = await worksOfArtist(id), forSale = own.filter((w) => !w.isSold), sold = own.filter((w) => w.isSold);
  return [
    `<h1>${esc(a.name)}</h1>`, p([a.country, a.style].filter(Boolean).join(" · ")),
    `<h2>Biography</h2>`, paras(a.biography || a.shortBio),
    a.influences?.trim() ? `<h2>Influences</h2>${paras(a.influences)}` : "",
    a.awards?.trim() ? `<h2>Recognitions</h2>${paras(a.awards)}` : "",
    a.exhibitions?.trim() ? `<h2>Notable Exhibitions</h2>${paras(a.exhibitions)}` : "",
    forSale.length ? `<h2>Works in Gallery</h2>${works(forSale)}` : "",
    sold.length ? `<h2>Sold Works</h2>${works(sold)}` : "",
    `<p>${link("/artists", "All artists")}</p>`,
  ].join("");
}

function collectionBody(c: CollectionPage, all: CollectionPage[]): string {
  const guides = publishedGuides().filter((g) => c.def.guides.includes(g.slug));
  return [
    `<h1>${esc(c.def.name)}</h1>`, p(summaryLine(c)), c.def.intro.map(p).join(""),
    `<h2>Works</h2>${works(c.works)}`,
    `<h2>Artists on this page</h2>${ul(c.artists.map((a) => `${link(`/artists/${a.id}`, a.name)} (${a.count})`))}`,
    `<h2>Good to know</h2>${c.def.faq.map((f) => `<h3>${esc(f.q)}</h3>${p(f.a)}`).join("")}`,
    guides.length ? `<h2>Articles</h2>${ul(guides.map((g) => link(`/guides/${g.slug}`, g.heading)))}` : "",
    `<h2>Related pages</h2>${pageLinks(c.def.related.map((s) => all.find((x) => x.def.slug === s)).filter((x): x is CollectionPage => !!x))}`,
  ].join("");
}

const blocksHtml = async (g: Parameters<typeof guideBlocks>[0]) => (await guideBlocks(g)).map((b) =>
  typeof b === "string" ? `<p>${rich(b)}</p>`
  : "h" in b ? `<h2>${rich(b.h)}</h2>`
  : "list" in b ? ul(b.list.map(rich))
  : works(b.works));

async function urduBody(slug: string): Promise<string> {
  const u = urduDef(slug), all = await urduPages();
  if (!u || !all.includes(u)) return "";
  return `<article lang="ur" dir="rtl"><h1>${esc(u.heading)}</h1>${(await blocksHtml(u)).join("")}<h2>اردو کے صفحات</h2>${ul(all.map((x) => link(urduPath(x), x.name)))}</article><p>${link(u.en, "This page in English")}</p>`;
}

async function guideBody(slug: string): Promise<string> {
  const g = guideBySlug(slug);
  if (!g) return "";
  const blocks = await blocksHtml(g);
  const pages = (await collectionPages()).filter((c) => g.collections.includes(c.def.slug));
  return `<article><h1>${esc(g.heading)}</h1><p><time datetime="${g.updated}">${g.updated}</time> · Maktaba Al-Fann</p>${blocks.join("")}</article><h2>Paintings for this article</h2>${pageLinks(pages)}<h2>More articles</h2>${guideLinks()}`;
}

const list = (items: { id: number; name: string }[]) => ul(items.map((a) => link(`/artists/${a.id}`, a.name)));

/** Text written in the website's code (Terms, Privacy, parts of Paintings and Our Story), saved by its build (art-gallery/src/prerender.tsx). */
let saved: Promise<Record<string, string>> | null = null;
const savedText = async (staticDir: string, page: string) =>
  (await (saved ??= readFile(path.join(staticDir, "page-text.json"), "utf8").then(JSON.parse).catch(() => ({}))))[page] ?? "";

/** The page's own words and links. "" when there is nothing useful to add. */
export async function pageBody(pathname: string, staticDir: string): Promise<string> {
  const page = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const pages = await collectionPages();
  let main = "";
  let m: RegExpExecArray | null;
  if ((m = /^\/art\/(\d+)$/.exec(page))) main = await artworkBody(Number(m[1]));
  else if ((m = /^\/artists\/(\d+)$/.exec(page))) main = await artistBody(Number(m[1]));
  else if ((m = /^\/paintings\/([a-z0-9-]+)$/.exec(page))) { const c = await collectionPage(m[1]!); main = c ? collectionBody(c, pages) : ""; }
  else if ((m = /^\/ur(?:\/([a-z0-9-]+))?$/.exec(page))) main = await urduBody(m[1] ?? "home");
  else if ((m = /^\/guides\/([a-z0-9-]+)$/.exec(page))) main = await guideBody(m[1]!);
  else if ((m = /^\/gallery\/([a-z0-9-]+)$/.exec(page))) {
    const g = await galleryPage(m[1]!);
    if (g) {
      const own = new Set(g.artworks.map((a) => a.id));
      main = `<h1>${esc(g.name)}</h1>${p([g.city, g.country].filter(Boolean).join(", "))}${paras(g.description)}${p(g.summary)}<h2>Works</h2>${works((await publicWorks()).filter((w) => own.has(w.id)))}<h2>Artists in this gallery</h2>${ul(g.artists.map((a) => `${link(`/artists/${a.id}`, a.name)} (${a.count})`))}`;
    }
  } else switch (page) {
    case "/": {
      const all = await publicWorks();
      main = `<h1>Maktaba Al-Fann: Online Gallery of Pakistani Art</h1><p>Original paintings, calligraphy and drawings by Pakistani artists, from our gallery in Lahore. Every work is shown with its style, its technique and the artist who made it, and can be viewed framed in a room in 3D.</p><h2>Paintings by subject, medium, colour and size</h2>${pageLinks(pages)}<h2>From the collection</h2>${works(all.filter((w) => !w.isSold).slice(0, 24))}<h2>Artists</h2>${list(await approvedArtists())}<h2>Articles</h2>${guideLinks()}`;
      break;
    }
    case "/art": {
      const all = await publicWorks();
      main = `<h1>Artworks</h1><p>Original paintings, calligraphy and drawings by Pakistani artists: ${all.filter((w) => !w.isSold).length} works for sale.</p>${pageLinks(pages)}${works(all.slice(0, 100))}<p>${link("/sitemap", "All artworks")}</p>`;
      break;
    }
    case "/sitemap": main = `<h1>Sitemap</h1><h2>Paintings</h2>${pageLinks(pages)}<h2>Articles</h2>${guideLinks()}<h2>Artists</h2>${list(await approvedArtists())}<h2>Artworks</h2>${works(await publicWorks())}`; break;
    case "/paintings":
      main = `<h1>Paintings by subject, medium, colour and size</h1>${(["Subject", "Medium", "Colour", "Size", "Price"] as const).map((g) => `<h2>By ${g.toLowerCase()}</h2>${pageLinks(pages.filter((c) => c.def.group === g))}`).join("")}${await savedText(staticDir, page)}`;
      break;
    case "/guides": main = `<h1>Articles</h1>${publishedGuides().map((g) => `<h2>${link(`/guides/${g.slug}`, g.heading)}</h2>${p(g.description)}`).join("")}`; break;
    case "/artists": main = `<h1>Pakistani Artists</h1><p>Meet the painters of Maktaba Al-Fann, with their stories and original works.</p>${list(await approvedArtists())}`; break;
    case "/gallery": main = `<h1>Partner Galleries</h1>${(await publicGalleries()).map((g) => `<h2>${link(`/gallery/${g.slug}`, g.name)}</h2>${p([g.city, g.country].filter(Boolean).join(", "))}${paras(g.description)}`).join("")}`; break;
    case "/shop": {
      const items = await db.select({ name: shopItemsTable.name, type: shopItemsTable.type, description: shopItemsTable.description }).from(shopItemsTable).where(eq(shopItemsTable.status, "active"));
      // Only the kinds the shop page shows (the paid museum unlock and add-ons are not products to browse).
      main = `<h1>Reproductions, AI Art &amp; Services</h1>${items.filter((i) => /^(reproductions?|ai art|services?|stationary|sculptures|handicrafts)$/i.test(i.type)).map((i) => `<h2>${esc(i.name)}</h2>${p(i.description)}`).join("")}`;
      break;
    }
    case "/privacy": case "/terms": case "/delivery-returns": main = await savedText(staticDir, page); break;
    case "/shop/sculptures": case "/shop/handicrafts": {
      const c = await craftItems(page);
      main = `<h1>${CRAFT_PAGES[page].name}</h1>${ul(c.works.map((a) => `${link(`/art/${a.id}`, a.title)} by ${esc(a.artistName)}`))}${c.items.map((i) => `<h2>${esc(i.name)}</h2>${p(i.description)}`).join("")}`;
      break;
    }
    case "/about": { const a = await galleryAbout(); main = `<h1>Our Story</h1>${p(a.mission)}${paras(a.history)}${paras(a.vision)}${await savedText(staticDir, page)}`; break; }
  }
  if (!main) return "";
  const nav = [["/", "Home"], ["/art", "Artworks"], ["/paintings", "Paintings by subject"], ["/artists", "Artists"], ["/gallery", "Partner Galleries"], ["/shop", "Shop"], ["/guides", "Articles"], ["/about", "Our Story"], ["/delivery-returns", "Delivery & Returns"], ["/ur", "اردو"], ["/sitemap", "Sitemap"]];
  return `<nav>${nav.map(([h, t]) => link(h!, t!)).join(" ")}</nav><main>${main}</main>`;
}

const STYLE = `<style>#pre{opacity:0;animation:pre 0s 3s forwards;max-width:60rem;margin:0 auto;padding:2rem 1.5rem;line-height:1.7;font-family:Georgia,serif}@keyframes pre{to{opacity:1}}#pre h1{font-size:2.25rem;margin:1.5rem 0 1rem}#pre h2{font-size:1.4rem;margin:2rem 0 .75rem}#pre h3{font-weight:600;margin-top:1rem}#pre p{margin:.75rem 0}#pre a{text-decoration:underline}#pre nav a{margin-right:1rem}#pre img{max-width:100%;max-height:70vh}</style>`;

export function withBody(html: string, body: string): string {
  if (!body) return html;
  return html.replace('<div id="root"></div>', () => `<div id="root"><div id="pre">${STYLE}${body}</div></div>`);
}
