import { useEffect } from "react";

/**
 * Keeps the page title, description, canonical URL and share tags in step with
 * the page shown. The server already sends the right tags on the first load;
 * this updates them when the visitor moves around inside the app.
 */
export const SITE_NAME = "Maktaba Al-Fann";
export const DEFAULT_TITLE = "Maktaba Al-Fann — Online Gallery of Pakistani Art";
export const DEFAULT_DESC =
  "Maktaba Al-Fann is an exclusive online gallery of paintings, drawings, sculpture and printmaking by Pakistani artists — each work presented with its style, technique and the story of its maker.";

export const clip = (s: string, n: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/[\s,;:]+\S*$/, "") + "…";
};

/** "Ali Abbas — Pakistani Artist, Watercolour | Maktaba Al-Fann": the style only when there is room for it. */
export function artistTitle(name: string, country: string | null | undefined, style: string | null | undefined): string {
  const title = `${name} — ${!country || country === "Pakistan" ? "Pakistani" : country} Artist`;
  const full = style ? `${title}, ${style}` : title;
  return clip(`${full.length + SITE_NAME.length + 3 <= 65 ? full : title} | ${SITE_NAME}`, 70);
}

const TITLE_MAX = 65;
/**
 * A painting's title and description for search results: what it is, by whom, medium and size first;
 * the gallery's name only when there is room. Keep the same in artifacts/api-server/src/lib/seo.ts.
 */
export function artworkText(a: {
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

function setMeta(attr: "name" | "property", key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
}

const FIRST_PATH = typeof window === "undefined" ? "" : window.location.pathname.replace(/\/+$/, "");

export function applyPageMeta({ title, description = DEFAULT_DESC, image, noindex = false }: { title: string; description?: string; image?: string | null; noindex?: boolean }) {
  const path = window.location.pathname.replace(/\/+$/, "");
  const url = window.location.origin + (path || "/");
  // The links between the English and Urdu version belong to the page the server sent, not to the next one.
  if (path !== FIRST_PATH) document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => l.remove());
  document.title = title;
  setMeta("name", "description", description);
  setMeta("name", "robots", noindex ? "noindex, follow" : "index, follow, max-image-preview:large");
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  if (image) {
    const abs = /^https?:\/\//.test(image) ? image : window.location.origin + image;
    setMeta("property", "og:image", abs);
    setMeta("name", "twitter:image", abs);
  }
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (noindex) {
    link?.remove();
  } else {
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = url;
  }
}

/** Use in a page: usePageMeta({ title, description }). Pass null while data is loading. */
export function usePageMeta(meta: { title: string; description?: string; image?: string | null; noindex?: boolean } | null) {
  const key = meta ? `${meta.title}|${meta.description}|${meta.image}|${meta.noindex}` : "";
  useEffect(() => {
    if (meta) applyPageMeta(meta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
