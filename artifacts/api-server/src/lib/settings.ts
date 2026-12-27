import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

/** Same as migrations/migration-15-settings-visits.sql; run on start-up. */
export async function ensureSettingsTables(): Promise<unknown> {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS site_settings (key text PRIMARY KEY, value integer NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`);
  return db.execute(sql`CREATE TABLE IF NOT EXISTS site_visits (
    day date NOT NULL, visitor text NOT NULL, path text NOT NULL, source text NOT NULL DEFAULT '', device text NOT NULL DEFAULT '',
    views integer NOT NULL DEFAULT 1, PRIMARY KEY (day, visitor, path))`);
}

/** Numbers the gallery sets in Admin → Artwork Submissions → "Sold works on the site". */
export const SOLD_PER_ARTIST = 6;
const num = (v: unknown) => (v == null ? null : Number(v));

export async function soldSettings() {
  const rows = (await db.execute(sql`SELECT
    (SELECT value FROM site_settings WHERE key = 'sold_in_lists') AS in_lists,
    (SELECT value FROM site_settings WHERE key = 'sold_per_artist') AS per_artist,
    (SELECT count(*)::int FROM artworks WHERE is_sold AND show_when_sold AND status = 'approved') AS picked,
    (SELECT count(*)::int FROM artworks WHERE is_sold AND status = 'approved') AS sold`)).rows as Record<string, unknown>[];
  const r = rows[0] ?? {};
  return { inLists: num(r.in_lists) ?? Number(r.picked ?? 0), perArtist: num(r.per_artist) ?? SOLD_PER_ARTIST, picked: Number(r.picked ?? 0), sold: Number(r.sold ?? 0) };
}

export async function saveSetting(key: "sold_in_lists" | "sold_per_artist", value: number): Promise<void> {
  await db.execute(sql`INSERT INTO site_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`);
}
