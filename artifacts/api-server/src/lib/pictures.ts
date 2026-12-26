/**
 * Readable addresses for artwork pictures: /pictures/960/old-lahore-street-by-m-a-bukhari-712-1f3a9c2e.webp
 * Search engines read the words in a picture's address, and the upload's own address has none.
 * The end is the artwork's id and the first 8 characters of the uploaded file's name, so a replaced
 * picture gets a new address and browsers can keep the old one for good.
 * Keep pictureUrl/pictureSet the same as in the website (artifacts/art-gallery/src/lib/image.ts).
 */
import type { RequestHandler } from "express";
import { eq } from "drizzle-orm";
import { db, artworksTable } from "@workspace/db";
import { WIDTHS, uploadedPicture } from "../routes/storage";

const UPLOADED = /^\/api\/storage\/objects\/uploads\/([0-9a-f-]{36})$/;
export type Pictured = { id: number; title: string; artistName: string; imageUrl: string | null | undefined };

const words = (s: string) => {
  const slug = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.length <= 70 ? slug : slug.slice(0, 71).replace(/-[^-]*$/, "");
};
export function pictureUrl(a: Pictured, width: number): string {
  const file = UPLOADED.exec(a.imageUrl ?? "")?.[1];
  return file ? `/pictures/${width}/${words(`${a.title} by ${a.artistName}`)}-${a.id}-${file.slice(0, 8)}.webp` : a.imageUrl ?? "";
}
/** Every size, for srcset. undefined when the picture is not an upload (it has one size only). */
export const pictureSet = (a: Pictured, widths: number[]) =>
  UPLOADED.test(a.imageUrl ?? "") ? widths.map((w) => `${pictureUrl(a, w)} ${w}w`).join(", ") : undefined;

/** The uploads behind an artwork, remembered for a minute: a page asks for many pictures at once. */
const known = new Map<number, { until: number; row: Promise<{ title: string; imageUrl: string; thumbnailUrl: string | null; status: string } | undefined> }>();
function artwork(id: number) {
  const hit = known.get(id);
  if (hit && hit.until > Date.now()) return hit.row;
  if (known.size > 5000) known.clear();
  const row = db.select({ title: artworksTable.title, imageUrl: artworksTable.imageUrl, thumbnailUrl: artworksTable.thumbnailUrl, status: artworksTable.status })
    .from(artworksTable).where(eq(artworksTable.id, id)).then((r) => r[0]);
  row.catch(() => known.delete(id));
  known.set(id, { until: Date.now() + 60_000, row });
  return row;
}

export const servePicture: RequestHandler = async (req, res, next) => {
  const m = /^\/pictures\/(\d+)\/(?:[a-z0-9-]*-)?(\d+)-([0-9a-f]{8})\.webp$/.exec(req.path);
  if (!m || !WIDTHS.has(Number(m[1]))) return next();
  try {
    const a = await artwork(Number(m[2]));
    const files = [a?.imageUrl, a?.thumbnailUrl].map((u) => UPLOADED.exec(u ?? "")?.[1]);
    const file = files.find((f) => f?.startsWith(m[3]!));
    const picture = file ? await uploadedPicture(file, Number(m[1])) : null;
    if (picture) {
      res.setHeader("Content-Type", picture.type);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(picture.data);
    } else if (!file && a?.status === "approved" && files[0]) {
      res.redirect(302, `/api/storage/objects/uploads/${files[0]}?w=${m[1]}`); // the picture was replaced: show the new one
    } else {
      res.status(404).type("text/plain").send("Picture not found");
    }
  } catch (err) {
    next(err);
  }
};
