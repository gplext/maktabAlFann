import { sql } from "drizzle-orm";
import { artworksTable } from "@workspace/db";
import { SOLD_PER_ARTIST } from "./settings";

/**
 * The sold works shown in the site's lists: the hand-picked ones first (Admin: "show when sold"), then the
 * newest, up to the number set in Admin → Artwork Submissions. Until a number is set, only the hand-picked ones.
 */
const SOLD_IN_LISTS = `SELECT s.id FROM artworks s JOIN artists sa ON sa.id = s.artist_id AND sa.is_verified = 'approved'
  WHERE s.is_sold AND s.status = 'approved' AND (s.show_when_sold OR (s.image_url <> '' AND s.image_url NOT LIKE '%placehold.co%'))
  ORDER BY s.show_when_sold DESC, s.id DESC
  LIMIT COALESCE((SELECT value FROM site_settings WHERE key = 'sold_in_lists'),
    (SELECT count(*) FROM artworks c WHERE c.is_sold AND c.show_when_sold AND c.status = 'approved'))`;

/**
 * Which approved artworks the public lists show: everything not sold, plus the sold works above. Lists put
 * them last, with a Sold tag. Other sold work stays in the database and Admin, and its own page still opens,
 * but it isn't listed anywhere except on the artist's page (below). Same for every visitor.
 */
export const ON_SHOW = sql`(${artworksTable.isSold} = false OR ${artworksTable.id} IN (${sql.raw(SOLD_IN_LISTS)}))`;

/** An artist's own page: the same, plus this artist's latest sold works, up to the number set in Admin. */
export const onShowOfArtist = (artistId: number) => sql`(${ON_SHOW} OR ${artworksTable.id} IN (
  SELECT p.id FROM artworks p WHERE p.artist_id = ${artistId} AND p.is_sold AND p.status = 'approved' AND p.image_url <> '' AND p.image_url NOT LIKE '%placehold.co%'
  ORDER BY p.show_when_sold DESC, p.id DESC
  LIMIT COALESCE((SELECT value FROM site_settings WHERE key = 'sold_per_artist'), ${sql.raw(String(SOLD_PER_ARTIST))})))`;

/** Front-of-site spots (home carousels, featured stories, frame previews): available work only. */
export const AVAILABLE = sql`(${artworksTable.isSold} = false)`;
export const availableRaw = (alias: string) => sql.raw(`(${alias}.is_sold = false)`);
