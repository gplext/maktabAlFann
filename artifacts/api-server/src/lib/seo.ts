/**
 * Search-engine and link-preview support for the single-page app.
 *
 * The React app renders in the browser, so crawlers and WhatsApp/Facebook link
 * previews only see the HTML shell. Before sending that shell, the server fills
 * in the page's own title, description, canonical URL, share image and
 * structured data (JSON-LD), and sends 404 for pages that don't exist.
 * It also serves /robots.txt and /sitemap.xml.
 */
import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import { db, artworksTable, artistsTable, artCategoriesTable, artStylesTable, paintMaterialsTable, baseTypesTable } from "@workspace/db";
import { and, eq, desc, sql } from "drizzle-orm";
import { artworkAvailability } from "./orders";
import { ON_SHOW } from "./on-show";
import { publicGalleries } from "./galleries";
import { pictureUrl } from "./pictures";
import { titleNumber } from "./title-number";
import { craftItems, isCraftPath } from "./specialty";
import { urduDef, urduOf, urduPages, urduPath } from "./urdu";
import { collectionPage, collectionPages, collectionsOf, guideBySlug, publishedGuides, type CollectionPage } from "./collections";

const SITE_NAME = "Maktaba Al-Fann";
const DEFAULT_TITLE = "Maktaba Al-Fann — Online Gallery of Pakistani Art";
const DEFAULT_DESC =
  "Maktaba Al-Fann is an exclusive online gallery of paintings, drawings, sculpture and printmaking by Pakistani artists — each work presented with its style, technique and the story of its maker.";
const DEFAULT_IMAGE = "/opengraph.jpg";

/** Pages that never belong in search results. */
const PRIVATE = /^\/(admin|staff|account|cart|museum|portals|collector|artist-portal|gallery-portal|sign-in|sign-up)(\/|$)/;

/** Every route the React app knows (anything else is a 404). */
const KNOWN = [
  /^\/$/, /^\/art$/, /^\/art\/\d+$/, /^\/gallery$/, /^\/gallery\/[a-z0-9-]+$/, /^\/artists$/, /^\/artists\/\d+$/, /^\/shop(\/(sculptures|handicrafts))?$/,
  /^\/paintings$/, /^\/paintings\/[a-z0-9-]+$/, /^\/guides$/, /^\/guides\/[a-z0-9-]+$/,
  /^\/about$/, /^\/delivery-returns$/, /^\/ur(\/[a-z0-9-]+)?$/, /^\/privacy$/, /^\/terms$/, /^\/sitemap$/, /^\/cart$/, /^\/museum$/, /^\/account$/, /^\/portals$/, /^\/collector$/, /^\/staff$/,
  /^\/admin(\/login)?$/, /^\/artist-portal(\/register|\/submit)?$/, /^\/gallery-portal$/, /^\/sign-(in|up)(\/.*)?$/,
];

const STATIC_PAGES: Record<string, { title: string; description: string }> = {
  "/": { title: DEFAULT_TITLE, description: DEFAULT_DESC },
  "/art": {
    title: "Buy Original Pakistani Paintings Online | Maktaba Al-Fann",
    description:
      "Browse original paintings, calligraphy, drawings and sculpture by Pakistani artists. Filter by style, medium and size, and order online with delivery in Pakistan and abroad.",
  },
  "/paintings": {
    title: "Pakistani Paintings by Subject, Size & Colour | Maktaba Al-Fann",
    description:
      "Find original Pakistani paintings by subject, medium, colour, size or price: calligraphy, old Lahore, landscapes, Sufi, oil, blue, large, and works under Rs 50,000.",
  },
  "/guides": {
    title: "Art Guides: Buying, Framing & Gifting Paintings | Maktaba Al-Fann",
    description:
      "Plain guides to Pakistani art: how to buy a painting online, choose calligraphy, pick the right size, compare oil and acrylic, give art as a gift and send it abroad.",
  },
  "/gallery": {
    title: "Partner Galleries: Pakistani Art | Maktaba Al-Fann",
    description: "Artworks from Pakistan's partner galleries on Maktaba Al-Fann, shown gallery by gallery.",
  },
  "/artists": {
    title: "Pakistani Artists — Painters & Sculptors | Maktaba Al-Fann",
    description:
      "Meet the Pakistani artists of Maktaba Al-Fann: their stories, styles, influences and original works available to buy online.",
  },
  "/shop": {
    title: "Reproductions, AI Art & Services | Maktaba Al-Fann",
    description:
      "Reproductions of Pakistani paintings, AI art prints, and our printing and framing services — from the Maktaba Al-Fann gallery shop.",
  },
  "/shop/sculptures": {
    title: "Sculptures by Pakistani Artists | Maktaba Al-Fann",
    description: "Original sculptures by Pakistani artists, each with its material, its size and the story of the person who made it. Free delivery in Pakistan.",
  },
  "/shop/handicrafts": {
    title: "Pakistani Handicrafts, Made by Hand | Maktaba Al-Fann",
    description: "Traditional handicrafts from Pakistan, made by hand, each with its material and the story of its making. Free delivery in Pakistan.",
  },
  "/delivery-returns": {
    title: "Delivery & Returns: Free in Pakistan | Maktaba Al-Fann",
    description: "Free delivery across Pakistan by TCS in 3 to 5 days, and abroad by DHL in 2 to 3 weeks. 7-day returns in Pakistan, and a full refund if a painting arrives damaged.",
  },
  "/about": {
    title: "Our Story — Maktaba Al-Fann, Lahore",
    description:
      "Maktaba Al-Fann is an online gallery from Lahore presenting Pakistani art with the story behind every work. See paintings in person in Lahore, or contact us on WhatsApp.",
  },
  "/privacy": {
    title: "Privacy Policy | Maktaba Al-Fann",
    description: "How Maktaba Al-Fann collects, uses, protects and deletes your personal information.",
  },
  "/sitemap": {
    title: "Sitemap | Maktaba Al-Fann",
    description: "Every page of Maktaba Al-Fann in one place: the gallery, every Pakistani artist and every artwork in the collection.",
  },
  "/terms": {
    title: "Terms & Conditions | Maktaba Al-Fann",
    description: "The terms for using Maktaba Al-Fann and for buying, selling and showing artworks on it.",
  },
};

export function siteUrl(req: Request): string {
  return (process.env.SITE_URL ?? `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/[\s,;:]+\S*$/, "") + "…";
};
const abs = (base: string, u: string | null | undefined) =>
  !u ? `${base}${DEFAULT_IMAGE}` : /^https?:\/\//.test(u) ? u : `${base}${u.startsWith("/") ? "" : "/"}${u}`;

export type PageMeta = {
  status: number;
  title: string;
  description: string;
  canonical: string;
  image: string;
  type: string;
  noindex: boolean;
  jsonLd: object[];
  /** Set for the Urdu pages; everything else is English. */
  lang?: "ur";
  /** The same page in English and in Urdu, when both exist. */
  languages?: { en: string; ur: string };
};

/** Our delivery and return rules (the /delivery-returns page) in the form Google Shopping reads. */
const SHIPPING = {
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "PKR" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "PK" },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
    transitTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 4, unitCode: "DAY" },
  },
};
const RETURNS = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "PK",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 7,
  returnMethod: "https://schema.org/ReturnByMail",
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  itemDefectReturnFees: "https://schema.org/FreeReturn",
  refundType: "https://schema.org/FullRefund",
};

function breadcrumbs(base: string, items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${base}${url}` })),
  };
}

function organization(base: string) {
  const phone = process.env.WHATSAPP_NUMBER;
  return [
    {
      "@context": "https://schema.org",
      "@type": "ArtGallery",
      "@id": `${base}/#gallery`,
      name: SITE_NAME,
      alternateName: "مکتبۃ الفن",
      url: `${base}/`,
      logo: `${base}/logo.svg`,
      image: `${base}${DEFAULT_IMAGE}`,
      description: DEFAULT_DESC,
      foundingDate: "2025",
      address: { "@type": "PostalAddress", addressLocality: "Lahore", addressCountry: "PK" },
      hasMerchantReturnPolicy: RETURNS,
      ...(phone ? { telephone: phone, contactPoint: { "@type": "ContactPoint", telephone: phone, contactType: "sales", availableLanguage: ["English", "Urdu"] } } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      name: SITE_NAME,
      url: `${base}/`,
      publisher: { "@id": `${base}/#gallery` },
    },
  ];
}

/** "Ali Abbas — Pakistani Artist, Watercolour | Maktaba Al-Fann": the style only when there is room for it. */
export function artistTitle(name: string, country: string | null | undefined, style: string | null | undefined): string {
  const title = `${name} — ${!country || country === "Pakistan" ? "Pakistani" : country} Artist`;
  const full = style ? `${title}, ${style}` : title;
  return clip(`${full.length + SITE_NAME.length + 3 <= 65 ? full : title} | ${SITE_NAME}`, 70);
}

const TITLE_MAX = 65;
/**
 * A painting's title and description for search results: what it is, by whom, medium and size first;
 * the gallery's name only when there is room. Keep the same in artifacts/art-gallery/src/lib/seo.ts.
 */
function artworkText(a: {
  title: string; titleNumber?: number; artistName: string; category: string; style?: string | null; material?: string | null; base?: string | null;
  widthCm?: number | null; heightCm?: number | null; year?: number | null; price?: number | null; sold: boolean; history?: string | null; shortDescription?: string | null;
}): { title: string; description: string } {
  const painting = /painting/i.test(a.category);
  const kind = painting ? `${a.style === "Calligraphy" ? "Calligraphy" : a.material ?? ""} Painting`.trim() : a.style || a.category;
  const size = a.widthCm && a.heightCm ? `${a.widthCm} × ${a.heightCm} cm` : "";
  // Google shows about 60 to 65 characters: the name and the artist always, then kind, size and our name while they fit.
  const number = (a.titleNumber ?? 1) > 1 ? ` No. ${a.titleNumber}` : "";
  let title = `${clip(a.title, Math.max(20, 66 - number.length - a.artistName.length))}${number} by ${a.artistName}`;
  for (const more of [` — ${kind}`, size && `, ${size}`, ` | ${SITE_NAME}`]) {
    if (more && title.length + more.length <= TITLE_MAX) title += more;
  }
  const history = (a.history ?? "").trim();
  const short = (a.shortDescription ?? "").trim();
  const made = [a.material, a.base].filter(Boolean).join(" on ").toLowerCase();
  const facts = [made, size, a.year ? String(a.year) : ""].filter(Boolean).join(", ");
  const price = a.sold ? "Sold." : a.price != null ? `Rs ${Math.round(a.price).toLocaleString("en-US")}.` : "";
  const text = history.length >= 70 ? history : short.length >= 70 ? short
    : `${a.title}, an original ${painting ? "painting" : kind.toLowerCase()} by Pakistani artist ${a.artistName}${facts ? `: ${facts}` : ""}. ${price ? `${price} ` : ""}See it framed in a room in 3D at ${SITE_NAME}, Lahore.`;
  return { title, description: clip(text, 160) };
}

async function artworkMeta(base: string, id: number): Promise<PageMeta | null> {
  const [a] = await db
    .select({
      id: artworksTable.id, title: artworksTable.title, imageUrl: artworksTable.imageUrl,
      shortDescription: artworksTable.shortDescription, history: artworksTable.history, year: artworksTable.year, medium: artworksTable.medium,
      widthCm: artworksTable.widthCm, heightCm: artworksTable.heightCm, displayPrice: artworksTable.displayPrice,
      artistId: artistsTable.id, artistName: artistsTable.name, artistCountry: artistsTable.country,
      category: artCategoriesTable.name, style: artStylesTable.name, material: paintMaterialsTable.name, base: baseTypesTable.name,
    })
    .from(artworksTable)
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .innerJoin(artCategoriesTable, eq(artworksTable.artCategoryId, artCategoriesTable.id))
    .leftJoin(artStylesTable, eq(artworksTable.artStyleId, artStylesTable.id))
    .leftJoin(paintMaterialsTable, eq(artworksTable.paintMaterialId, paintMaterialsTable.id))
    .leftJoin(baseTypesTable, eq(artworksTable.baseTypeId, baseTypesTable.id))
    .where(and(eq(artworksTable.id, id), eq(artworksTable.status, "approved"), eq(artistsTable.isVerified, "approved")));
  if (!a) return null;

  const url = `${base}/art/${a.id}`;
  const image = abs(base, a.imageUrl);
  const held = (await artworkAvailability([a.id])).get(a.id);
  const price = a.displayPrice != null ? Number(a.displayPrice) : null;
  const { title, description } = artworkText({ ...a, titleNumber: await titleNumber(a), price, sold: held === "sold" });

  const artwork: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": price != null ? ["VisualArtwork", "Product"] : "VisualArtwork",
    "@id": `${url}#artwork`,
    name: a.title,
    url,
    image: abs(base, pictureUrl(a, 1600)),
    description,
    creator: { "@type": "Person", name: a.artistName, url: `${base}/artists/${a.artistId}` },
    artform: a.category,
    ...(a.style ? { genre: a.style } : {}),
    ...(a.medium ? { artMedium: a.medium } : {}),
    ...(a.year ? { dateCreated: String(a.year) } : {}),
    ...(a.widthCm ? { width: { "@type": "Distance", name: `${a.widthCm} cm` } } : {}),
    ...(a.heightCm ? { height: { "@type": "Distance", name: `${a.heightCm} cm` } } : {}),
  };
  if (price != null) {
    Object.assign(artwork, {
      brand: { "@type": "Brand", name: SITE_NAME },
      sku: `MAF-${a.id}`,
      offers: {
        "@type": "Offer",
        url,
        price: price.toFixed(0),
        priceCurrency: "PKR",
        availability: held === "sold" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@id": `${base}/#gallery` },
        shippingDetails: SHIPPING,
        hasMerchantReturnPolicy: RETURNS,
      },
    });
  }
  const subject = (await collectionsOf(a.id)).find((c) => c.def.group === "Subject");
  return {
    status: 200, title, description, canonical: url, image, type: "product",
    // A sold work we have nothing to say about: still open to visitors, but not worth a place in search results.
    noindex: held === "sold" && (a.history ?? "").trim().length < 70,
    jsonLd: [artwork, breadcrumbs(base, [["Home", "/"], subject ? [subject.def.name, `/paintings/${subject.def.slug}`] : ["Artworks", "/art"], [a.title, `/art/${a.id}`]])],
  };
}

async function artistMeta(base: string, id: number): Promise<PageMeta | null> {
  const [a] = await db
    .select({ id: artistsTable.id, name: artistsTable.name, country: artistsTable.country, style: artistsTable.style, photoUrl: artistsTable.photoUrl, shortBio: artistsTable.shortBio, websiteUrl: artistsTable.websiteUrl })
    .from(artistsTable)
    .where(and(eq(artistsTable.id, id), eq(artistsTable.isVerified, "approved"),
      sql`EXISTS (SELECT 1 FROM artworks w WHERE w.artist_id = ${artistsTable.id} AND w.status = 'approved')`));
  if (!a) return null;
  const url = `${base}/artists/${a.id}`;
  const image = abs(base, a.photoUrl);
  const where = a.country || "Pakistan";
  const title = artistTitle(a.name, a.country, a.style);
  const bio = (a.shortBio ?? "").trim();
  const description = clip(bio.length >= 70 ? bio : `${bio ? bio.replace(/[.\s]*$/, ". ") : ""}${a.name} is an artist from ${where}. See their story and original works at ${SITE_NAME}.`, 160);
  return {
    status: 200, title, description, canonical: url, image, type: "profile", noindex: false,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": `${url}#artist`,
        name: a.name,
        url,
        image,
        description,
        jobTitle: "Artist",
        nationality: { "@type": "Country", name: where },
        ...(a.websiteUrl ? { sameAs: [a.websiteUrl] } : {}),
      },
      breadcrumbs(base, [["Home", "/"], ["Artists", "/artists"], [a.name, `/artists/${a.id}`]]),
    ],
  };
}

/** A list of artworks as structured data (the first 30). */
const itemList = (base: string, works: { id: number; title: string }[]) => ({
  "@type": "ItemList",
  numberOfItems: works.length,
  itemListElement: works.slice(0, 30).map((w, i) => ({ "@type": "ListItem", position: i + 1, url: `${base}/art/${w.id}`, name: w.title })),
});

function collectionMeta(base: string, c: CollectionPage): PageMeta {
  const url = `${base}/paintings/${c.def.slug}`;
  return {
    status: 200, title: c.def.title, description: clip(c.def.description, 160), canonical: url,
    image: abs(base, c.works.find((w) => w.imageUrl)?.imageUrl), type: "website", noindex: false,
    jsonLd: [
      {
        "@context": "https://schema.org", "@type": "CollectionPage", "@id": url, name: c.def.name, url, description: c.def.description,
        isPartOf: { "@id": `${base}/#website` }, mainEntity: itemList(base, c.works),
      },
      {
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: c.def.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      breadcrumbs(base, [["Home", "/"], ["Paintings", "/paintings"], [c.def.name, `/paintings/${c.def.slug}`]]),
    ],
  };
}

async function guideMeta(base: string, slug: string): Promise<PageMeta | null> {
  const g = guideBySlug(slug);
  if (!g) return null;
  const url = `${base}/guides/${g.slug}`;
  const cover = (await collectionPage(g.collections[0] ?? ""))?.works.find((w) => w.imageUrl)?.imageUrl;
  return {
    status: 200, title: g.title, description: clip(g.description, 160), canonical: url, image: abs(base, cover), type: "article", noindex: false,
    jsonLd: [
      {
        "@context": "https://schema.org", "@type": "Article", "@id": `${url}#article`, headline: g.heading, description: g.description,
        url, mainEntityOfPage: url, image: abs(base, cover), datePublished: g.published, dateModified: g.updated, inLanguage: "en",
        author: { "@type": "Organization", name: SITE_NAME, url: `${base}/` },
        publisher: { "@type": "Organization", name: SITE_NAME, url: `${base}/`, logo: { "@type": "ImageObject", url: `${base}/logo.svg` } },
      },
      breadcrumbs(base, [["Home", "/"], ["Articles", "/guides"], [g.heading, `/guides/${g.slug}`]]),
    ],
  };
}

async function urduMeta(base: string, slug: string): Promise<PageMeta | null> {
  const u = (await urduPages()).find((x) => x.slug === slug);
  if (!u) return null;
  const url = `${base}${urduPath(u)}`;
  const subject = /^\/paintings\/(.+)$/.exec(u.en)?.[1] ?? (slug === "how-to-buy" ? "paintings-under-50000-rupees" : "calligraphy-paintings");
  const c = await collectionPage(subject);
  return {
    status: 200, title: u.title, description: u.description, canonical: url, image: abs(base, slug === "home" ? null : c?.works.find((w) => w.imageUrl)?.imageUrl), type: "website", noindex: false, lang: "ur",
    jsonLd: [
      {
        "@context": "https://schema.org", "@type": c && u.en.startsWith("/paintings/") ? "CollectionPage" : "WebPage", "@id": url, name: u.heading, url, description: u.description, inLanguage: "ur",
        isPartOf: { "@id": `${base}/#website` }, ...(c && u.en.startsWith("/paintings/") ? { mainEntity: itemList(base, c.works) } : {}),
      },
      ...(slug === "home" ? [] : [breadcrumbs(base, [["صفحۂ اول", "/ur"], [u.name, urduPath(u)]])]),
    ],
  };
}

/** Meta for any path the SPA fallback serves, with the address of the same page in the other language. */
export async function pageMeta(req: Request, pathname: string): Promise<PageMeta> {
  const meta = await metaOf(req, pathname);
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const u = p === "/ur" ? urduDef("home") : p.startsWith("/ur/") ? urduDef(p.slice(4)) : urduOf(p);
  if (!u || meta.status !== 200 || meta.noindex) return meta;
  const base = siteUrl(req);
  return { ...meta, languages: { en: `${base}${u.en}`, ur: `${base}${urduPath(u)}` } };
}

async function metaOf(req: Request, pathname: string): Promise<PageMeta> {
  const base = siteUrl(req);
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const page = (title: string, description: string, extra: Partial<PageMeta> = {}): PageMeta => ({
    status: 200, title, description, canonical: `${base}${p}`, image: `${base}${DEFAULT_IMAGE}`, type: "website", noindex: false, jsonLd: [], ...extra,
  });
  const notFound = () => page(`Page not found | ${SITE_NAME}`, DEFAULT_DESC, { status: 404, noindex: true });

  if (!KNOWN.some((r) => r.test(p))) return notFound();

  try {
    let m = /^\/art\/(\d+)$/.exec(p);
    if (m) return (await artworkMeta(base, Number(m[1]))) ?? notFound();
    m = /^\/artists\/(\d+)$/.exec(p);
    if (m) return (await artistMeta(base, Number(m[1]))) ?? notFound();
    m = /^\/paintings\/([a-z0-9-]+)$/.exec(p);
    if (m) { const c = await collectionPage(m[1]!); return c ? collectionMeta(base, c) : notFound(); }
    m = /^\/ur(?:\/([a-z0-9-]+))?$/.exec(p);
    if (m) return (m[1] === "home" ? null : await urduMeta(base, m[1] ?? "home")) ?? notFound();
    m = /^\/guides\/([a-z0-9-]+)$/.exec(p);
    if (m) return (await guideMeta(base, m[1]!)) ?? notFound();
    m = /^\/gallery\/([a-z0-9-]+)$/.exec(p);
    if (m) {
      const g = (await publicGalleries()).find((x) => x.slug === m![1]);
      if (!g) return notFound();
      const where = [g.city, g.country].filter(Boolean).join(", ");
      return page(
        `${g.name}${g.city ? `, ${g.city}` : ""}: Paintings | ${SITE_NAME}`,
        clip(g.description || `${g.artworks.length} artworks from ${g.name}${where ? `, ${where}` : ""}, on ${SITE_NAME}.`, 160),
        {
          image: abs(base, g.artworks[0]?.imageUrl),
          jsonLd: [
            { "@context": "https://schema.org", "@type": "ArtGallery", name: g.name, url: `${base}/gallery/${g.slug}`,
              ...(where ? { address: { "@type": "PostalAddress", addressLocality: g.city, addressCountry: g.country } } : {}) },
            breadcrumbs(base, [["Home", "/"], ["Gallery", "/gallery"], [g.name, `/gallery/${g.slug}`]]),
          ],
        },
      );
    }
  } catch {
    // Database trouble must never take the page down: fall back to the default tags.
    return page(DEFAULT_TITLE, DEFAULT_DESC);
  }

  if (PRIVATE.test(p)) return page(SITE_NAME, DEFAULT_DESC, { noindex: true });
  const s = STATIC_PAGES[p] ?? { title: DEFAULT_TITLE, description: DEFAULT_DESC };
  const extra: Partial<PageMeta> = {};
  // Nothing to show yet: kept out of search results until the first sculpture or handicraft is added.
  if (isCraftPath(p)) extra.noindex = (await craftItems(p).catch(() => ({ count: 1 }))).count === 0;
  if (p === "/") extra.jsonLd = organization(base);
  else extra.jsonLd = [breadcrumbs(base, [["Home", "/"], [s.title.split(/ [—|] /)[0]!, p]])];
  return page(s.title, s.description, extra);
}

/** Replaces the generic head tags in index.html with the page's own. */
export function renderHead(html: string, m: PageMeta): string {
  let stripped = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="(description|robots)"[\s\S]*?\/?>/gi, "")
    .replace(/<meta\s+(property="og:[^"]*"|name="twitter:[^"]*")[\s\S]*?\/?>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "");
  if (m.lang) stripped = stripped.replace(/<html lang="en"/i, `<html lang="${m.lang}"`);
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="robots" content="${m.noindex ? "noindex, follow" : "index, follow, max-image-preview:large"}" />`,
    m.noindex ? "" : `<link rel="canonical" href="${esc(m.canonical)}" />`,
    ...(m.languages ? [["en", m.languages.en], ["ur", m.languages.ur], ["x-default", m.languages.en]].map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${esc(u!)}" />`) : []),
    `<meta property="og:locale" content="${m.lang === "ur" ? "ur_PK" : "en_US"}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="${m.type}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:url" content="${esc(m.canonical)}" />`,
    `<meta property="og:image" content="${esc(m.image)}" />`,
    `<meta property="og:image:alt" content="${esc(m.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${esc(m.image)}" />`,
    ...m.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`),
  ].filter(Boolean);
  return stripped.replace(/<\/head>/i, `    ${tags.join("\n    ")}\n  </head>`);
}

export function robotsTxt(req: Request): string {
  return [
    "User-agent: *",
    "Allow: /",
    ...["/admin", "/staff", "/account", "/cart", "/museum", "/portals", "/collector", "/artist-portal", "/gallery-portal", "/sign-in", "/sign-up", "/api/"].map((d) => `Disallow: ${d}`),
    "Allow: /api/storage/",
    "",
    `Sitemap: ${siteUrl(req)}/sitemap.xml`,
    "",
  ].join("\n");
}

export async function sitemapXml(req: Request): Promise<string> {
  const base = siteUrl(req);
  const day = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
  const artworks = await db
    .select({ id: artworksTable.id, title: artworksTable.title, artistName: artistsTable.name, updatedAt: artworksTable.updatedAt, imageUrl: artworksTable.imageUrl })
    .from(artworksTable)
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .where(and(eq(artworksTable.status, "approved"), eq(artistsTable.isVerified, "approved"), ON_SHOW, sql`(NOT ${artworksTable.isSold} OR length(trim(coalesce(${artworksTable.history}, ''))) >= 70)`))
    .orderBy(desc(artworksTable.updatedAt));
  const pages = await collectionPages();
  const artists = await db
    .select({ id: artistsTable.id, updatedAt: artistsTable.updatedAt })
    .from(artistsTable)
    .where(and(eq(artistsTable.isVerified, "approved"),
      sql`EXISTS (SELECT 1 FROM artworks w WHERE w.artist_id = ${artistsTable.id} AND w.status = 'approved')`));
  const newest = day(artworks[0]?.updatedAt);
  const urls: { loc: string; lastmod?: string; priority: string; image?: string | null }[] = [
    { loc: "/", lastmod: newest, priority: "1.0" },
    { loc: "/art", lastmod: newest, priority: "0.9" },
    { loc: "/paintings", lastmod: newest, priority: "0.9" },
    ...pages.map((c) => ({ loc: `/paintings/${c.def.slug}`, lastmod: day(c.works.reduce<Date | null>((d, w) => (w.updatedAt && (!d || w.updatedAt > d) ? w.updatedAt : d), null)), priority: "0.9" })),
    { loc: "/guides", priority: "0.6" },
    ...publishedGuides().map((g) => ({ loc: `/guides/${g.slug}`, lastmod: g.updated, priority: "0.7" })),
    { loc: "/gallery", priority: "0.7" },
    ...(await publicGalleries()).map((g) => ({ loc: `/gallery/${g.slug}`, priority: "0.6" })),
    { loc: "/artists", priority: "0.8" },
    { loc: "/shop", priority: "0.5" },
    // An empty page stays out of search.
    ...((await craftItems("/shop/sculptures")).count ? [{ loc: "/shop/sculptures", priority: "0.6" }] : []),
    ...((await craftItems("/shop/handicrafts")).count ? [{ loc: "/shop/handicrafts", priority: "0.6" }] : []),
    { loc: "/delivery-returns", priority: "0.5" },
    ...(await urduPages()).map((u) => ({ loc: urduPath(u), priority: "0.6" })),
    { loc: "/about", priority: "0.4" },
    { loc: "/privacy", priority: "0.2" },
    { loc: "/terms", priority: "0.2" },
    { loc: "/sitemap", priority: "0.3" },
    ...artworks.map((a) => ({ loc: `/art/${a.id}`, lastmod: day(a.updatedAt), priority: "0.8", image: pictureUrl(a, 1600) })),
    ...artists.map((a) => ({ loc: `/artists/${a.id}`, lastmod: day(a.updatedAt), priority: "0.7" })),
  ];
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
    ...urls.map((u) => `  <url><loc>${base}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority>${u.image ? `<image:image><image:loc>${esc(abs(base, u.image))}</image:loc></image:image>` : ""}</url>`),
    `</urlset>`,
    "",
  ].join("\n");
}

/** Reads index.html once; re-reads if the file changes (local dev). */
let cache: { file: string; mtime: number; html: string } | null = null;
export function indexHtml(staticDir: string): string {
  const file = path.join(staticDir, "index.html");
  const mtime = fs.statSync(file).mtimeMs;
  if (!cache || cache.file !== file || cache.mtime !== mtime) cache = { file, mtime, html: fs.readFileSync(file, "utf8") };
  return cache.html;
}
