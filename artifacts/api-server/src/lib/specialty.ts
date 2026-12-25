import { and, eq, inArray } from "drizzle-orm";
import { db, artworksTable, artistsTable } from "@workspace/db";
import { ON_SHOW } from "./on-show";

/** What the Specialty Art page shows: the same two kinds as art-gallery/src/pages/specialty-art.tsx. */
export const specialtyWorks = () =>
  db.select({ id: artworksTable.id, title: artworksTable.title, artistName: artistsTable.name, type: artworksTable.specialtyType })
    .from(artworksTable).innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .where(and(eq(artworksTable.status, "approved"), eq(artistsTable.isVerified, "approved"), ON_SHOW, inArray(artworksTable.specialtyType, ["Sculpture Work", "Handicraft"])))
    .orderBy(artworksTable.id);
