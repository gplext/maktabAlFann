import { sql } from "drizzle-orm";
import { artworksTable } from "@workspace/db";

/**
 * Which approved artworks the public lists show: everything not sold, plus the sold pieces
 * marked "show when sold" (the showcase). Lists put the showcase last, with a Sold tag.
 * Other sold work stays in the database and Admin, and its own page still opens from an old
 * link, but it isn't listed anywhere. Same for every visitor.
 */
export const ON_SHOW = sql`(${artworksTable.isSold} = false OR ${artworksTable.showWhenSold} = true)`;

/** The same rule for raw SQL, for an artworks table aliased as `alias`. */
export const onShowRaw = (alias: string) => sql.raw(`(${alias}.is_sold = false OR ${alias}.show_when_sold = true)`);

/** Front-of-site spots (home carousels, featured stories, frame previews): available work only. */
export const AVAILABLE = sql`(${artworksTable.isSold} = false)`;
export const availableRaw = (alias: string) => sql.raw(`(${alias}.is_sold = false)`);
