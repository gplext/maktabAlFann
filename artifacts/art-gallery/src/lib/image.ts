/**
 * A smaller copy of a picture uploaded to the site, for cards and lists: the server makes it (WebP)
 * the first time it is asked for and keeps it. Other pictures are returned as they are.
 */
const UPLOADED = /^\/api\/storage\/objects\/uploads\/([0-9a-f-]{36})$/;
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

/**
 * src, srcSet and sizes of an artwork's picture: the browser picks the size that fits the screen.
 * `sizes` says how wide the picture is shown, e.g. "(min-width: 768px) 25vw, 50vw".
 */
export function picture(a: Pictured, sizes: string, widths: Width[] = [320, 480, 640, 960]) {
  if (!UPLOADED.test(a.imageUrl ?? "")) return { src: a.imageUrl ?? "" };
  return { srcSet: widths.map((w) => `${pictureUrl(a, w)} ${w}w`).join(", "), sizes, src: pictureUrl(a, 640) };
}
/** Sizes for a card in a grid of two (phone) to four or five columns. Pictures are cropped to fill, so a little wider than the card. */
export const CARD_SIZES = "(min-width: 768px) 380px, 40vw";
/** The large picture of the artwork page (the server asks for it early with the same sizes: lib/page-data.ts). */
export const MAIN_SIZES = "(min-width: 1152px) 1024px, 100vw";
export const MAIN_WIDTHS: Width[] = [640, 960, 1600];
