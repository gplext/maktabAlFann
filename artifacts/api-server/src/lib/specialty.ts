import { and, eq, inArray, or, type SQL } from "drizzle-orm";
import { db, artworksTable, artistsTable, artCategoriesTable, shopItemsTable } from "@workspace/db";
import { ON_SHOW } from "./on-show";

/** The two shop pages for work that is not a painting: /shop/sculptures and /shop/handicrafts. */
export const CRAFT_PAGES = {
  "/shop/sculptures": { name: "Sculptures", specialty: "Sculpture Work" },
  "/shop/handicrafts": { name: "Handicrafts", specialty: "Handicraft" },
} as const;
export type CraftPath = keyof typeof CRAFT_PAGES;
export const isCraftPath = (p: string): p is CraftPath => p in CRAFT_PAGES;

/** Artworks of that kind: marked as such, or with that art type. */
export const isCraft = (path: CraftPath): SQL =>
  or(eq(artworksTable.specialtyType, CRAFT_PAGES[path].specialty), eq(artCategoriesTable.name, CRAFT_PAGES[path].name))!;

/** What the page shows: such artworks, and shop items of that type. */
export async function craftItems(path: CraftPath) {
  const [works, items] = await Promise.all([
    db.select({ id: artworksTable.id, title: artworksTable.title, artistName: artistsTable.name })
      .from(artworksTable).innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id)).innerJoin(artCategoriesTable, eq(artworksTable.artCategoryId, artCategoriesTable.id))
      .where(and(eq(artworksTable.status, "approved"), eq(artistsTable.isVerified, "approved"), ON_SHOW, isCraft(path))).orderBy(artworksTable.id),
    db.select({ id: shopItemsTable.id, name: shopItemsTable.name, description: shopItemsTable.description })
      .from(shopItemsTable).where(and(eq(shopItemsTable.status, "active"), inArray(shopItemsTable.type, [CRAFT_PAGES[path].name]))).orderBy(shopItemsTable.id),
  ]);
  return { works, items, count: works.length + items.length };
}
