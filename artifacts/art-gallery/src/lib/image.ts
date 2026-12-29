/**
 * A smaller copy of a picture uploaded to the site, for cards and lists: the server makes it (WebP)
 * the first time it is asked for and keeps it. Other pictures are returned as they are.
 */
const UPLOADED = /^\/api\/storage\/objects\/uploads\/([0-9a-f-]{36})$/;
/** What goes on an <img>. */
type ImgProps = { src: string; srcSet?: string; sizes?: string; style?: { backgroundImage: string; backgroundSize: string; backgroundPosition: string } };
type Width = 320 | 480 | 640 | 960 | 1600;
export const sized = (url: string | null | undefined, width: Width): string =>
  !url ? "" : UPLOADED.test(url) ? `${url}?w=${width}` : url;

/**
 * Readable addresses for artwork pictures: /pictures/960/old-lahore-street-by-m-a-bukhari-712-1f3a9c2e.webp
 * Search engines read the words in a picture's address. Keep this the same as the server's lib/pictures.ts.
 */
type Pictured = { id: number; title: string; artistName: string; imageUrl: string | null | undefined };
const words = (s: string) => {
  const slug = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.length <= 70 ? slug : slug.slice(0, 71).replace(/-[^-]*$/, "");
};
export function pictureUrl(a: Pictured, width: Width): string {
  const file = UPLOADED.exec(a.imageUrl ?? "")?.[1];
  return file ? `/pictures/${width}/${words(`${a.title} by ${a.artistName}`)}-${a.id}-${file.slice(0, 8)}.webp` : a.imageUrl ?? "";
}

/** A few blurred pixels of each picture (base64 WebP, by the first 8 characters of the upload's name), sent by the server with the page. */
const tiny: Record<string, string> = (typeof window !== "undefined" && (window as { __TINY__?: Record<string, string> }).__TINY__) || {};
export const addTiny = (more: Record<string, string>) => { Object.assign(tiny, more); };
/** Shows the blurred pixels behind a picture until it arrives. Only for pictures that fill their box (object-cover). */
const behind = (url: string) => {
  const t = tiny[UPLOADED.exec(url)?.[1]?.slice(0, 8) ?? ""];
  return t ? { style: { backgroundImage: `url(data:image/webp;base64,${t})`, backgroundSize: "cover", backgroundPosition: "center" } } : {};
};

/**
 * src, srcSet and sizes of an artwork's picture: the browser picks the size that fits the screen.
 * `sizes` says how wide the picture is shown, e.g. "(min-width: 768px) 25vw, 50vw".
 * `whole`: the picture is shown whole inside its box (object-contain).
 */
export function picture(a: Pictured, sizes: string, widths: Width[] = [320, 480, 640, 960], whole = false): ImgProps {
  const url = a.imageUrl ?? "";
  if (!UPLOADED.test(url)) return { src: url };
  return { srcSet: widths.map((w) => `${pictureUrl(a, w)} ${w}w`).join(", "), sizes, src: pictureUrl(a, 640), ...(whole ? {} : behind(url)) };
}
/** The same for any other picture uploaded to the site: shop items, artists, portfolios. The server's page-data.ts builds the same addresses. */
export function uploadProps(url: string | null | undefined, sizes: string, widths: Width[] = [320, 480, 640], whole = false): ImgProps {
  if (!url || !UPLOADED.test(url)) return { src: url ?? "" };
  return { srcSet: widths.map((w) => `${url}?w=${w} ${w}w`).join(", "), sizes, src: `${url}?w=${widths.at(-1)!}`, ...(whole ? {} : behind(url)) };
}
/** Sizes for a card in a grid of two (phone) to four or five columns. Pictures are cropped to fill, so a little wider than the card. */
export const CARD_SIZES = "(min-width: 768px) 380px, 40vw";
/** The large picture of the artwork page. These four are also in the server's page-data.ts, which asks for the pictures early. */
export const MAIN_SIZES = "(min-width: 1152px) 1024px, 100vw";
export const MAIN_WIDTHS: Width[] = [640, 960, 1600];
export const SHOP_SIZES = "(min-width: 1024px) 300px, (min-width: 768px) 32vw, 40vw";
export const PORTRAIT_SIZES = "(min-width: 1024px) 420px, 90vw";
export const PORTRAIT_WIDTHS: Width[] = [320, 480, 640, 960];
export const SLIDE_SIZES = "100vw";
