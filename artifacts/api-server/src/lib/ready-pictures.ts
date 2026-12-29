/**
 * Makes the smaller copies of every picture the site shows, so no visitor waits while one is being made.
 * Runs quietly after a start and then every half hour, for pictures added since. One picture at a time, with
 * pauses, because the server is shared; copies that exist are only looked up.
 */
import { and, eq, ne } from "drizzle-orm";
import { db, artworksTable, artistsTable, shopItemsTable } from "@workspace/db";
import { prepareCopies, tinyCopy } from "../routes/storage";
import { logger } from "./logger";
import { onShowOfArtist } from "./on-show";

const id = (u: string | null | undefined) => /^\/api\/storage\/objects\/uploads\/([0-9a-f-]{36})$/.exec(u ?? "")?.[1];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms).unref());

async function wanted(): Promise<Map<string, number[]>> {
  const out = new Map<string, number[]>();
  const add = (url: string | null | undefined, widths: number[]) => { const i = id(url); if (i) out.set(i, [...new Set([...(out.get(i) ?? []), ...widths])]); };
  for (const s of await db.select({ url: shopItemsTable.imageUrl }).from(shopItemsTable).where(eq(shopItemsTable.status, "active"))) add(s.url, [320, 480, 640, 960]);
  const artists = await db.select({ id: artistsTable.id, photo: artistsTable.photoUrl }).from(artistsTable).where(eq(artistsTable.isVerified, "approved"));
  for (const a of artists) add(a.photo, [320, 480, 640, 960]);
  for (const a of artists) {
    const works = await db.select({ url: artworksTable.imageUrl }).from(artworksTable)
      .where(and(eq(artworksTable.artistId, a.id), eq(artworksTable.status, "approved"), ne(artworksTable.imageUrl, ""), onShowOfArtist(a.id)));
    for (const w of works) add(w.url, [320, 480, 640, 960, 1600]);
  }
  return out;
}

export function keepPicturesReady(): void {
  const run = async () => {
    try {
      let made = 0;
      const all = await wanted();
      for (const upload of all.keys()) await tinyCopy(upload); // the blurred ones first: they are quick
      for (const [upload, widths] of all) {
        if (await prepareCopies(upload, widths)) { made++; await pause(400); }
      }
      if (made) logger.info({ pictures: made }, "Smaller copies made");
    } catch (err) {
      logger.warn({ err }, "Could not prepare the smaller copies");
    }
    setTimeout(run, 30 * 60_000).unref();
  };
  setTimeout(run, 5_000).unref();
}
