import { and, eq, sql } from "drizzle-orm";
import { db, artworksTable } from "@workspace/db";
import { ON_SHOW } from "./on-show";

/**
 * Some artists give several paintings the same name. In page titles the second becomes "Surah Rahman No. 2",
 * the third "No. 3", in the order they were added, so search results can tell them apart. The name shown on
 * the site doesn't change. 1 = the only one, or the first.
 */
export async function titleNumber(a: { id: number; title: string; artistId: number }): Promise<number> {
  const same = await db.select({ id: artworksTable.id }).from(artworksTable)
    .where(and(eq(artworksTable.artistId, a.artistId), sql`lower(trim(${artworksTable.title})) = lower(trim(${a.title}))`, eq(artworksTable.status, "approved"), ON_SHOW))
    .orderBy(artworksTable.id);
  return Math.max(1, same.findIndex((w) => w.id === a.id) + 1);
}
