#!/usr/bin/env node
// Sets which imported artworks a carousel shows, by their data keys, in order (same as saving it in Admin → Carousels).
//
//   node tools/data-intake/set-carousel.mjs --carousel home-hero --batch artbliss-v1 --keys ab-2645,ab-1072,...           # preview
//   node tools/data-intake/set-carousel.mjs --carousel home-hero --batch artbliss-v1 --keys ab-2645,ab-1072,... --apply   # save
//   --keys-file <file>   one key per line (# comments allowed) instead of --keys
//   --allow-remote       allow a database that isn't on this computer (e.g. from Coolify's terminal)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPackage } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };

const carousel = opt("--carousel") ?? "home-hero";
const batch = opt("--batch");
let keys = (opt("--keys") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (opt("--keys-file")) keys = fs.readFileSync(path.resolve(opt("--keys-file")), "utf8").split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim()).filter(Boolean);
if (!batch || keys.length === 0) { console.error("Usage: node set-carousel.mjs --carousel home-hero --batch <batch> --keys k1,k2,... [--apply]"); process.exit(2); }
if (!["home-hero", "artists-featured", "artworks-top"].includes(carousel)) { console.error(`Unknown carousel "${carousel}"`); process.exit(2); }

let url = process.env.DATABASE_URL;
if (!url && fs.existsSync(path.join(root, ".env"))) {
  const line = fs.readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/).find((l) => /^\s*DATABASE_URL\s*=/.test(l));
  if (line) url = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^["']|["']$/g, "");
}
if (!url) { console.error("DATABASE_URL not found"); process.exit(2); }
const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && !flag("--allow-remote")) {
  console.error(`Refusing to change "${host}". Use --allow-remote only if you really mean it.`); process.exit(2);
}
const { Client } = loadPackage(root, "pg");
const db = new Client({ connectionString: url });
await db.connect();
try {
  const entity = carousel === "artists-featured" ? "artists" : "artworks";
  const rows = (await db.query("SELECT key, db_id FROM data_import_keys WHERE batch = $1 AND entity = $2 AND key = ANY($3)", [batch, entity, keys])).rows;
  const byKey = new Map(rows.map((r) => [r.key, Number(r.db_id)]));
  const missing = keys.filter((k) => !byKey.has(k));
  if (missing.length) console.log(`Not found in batch "${batch}" (skipped): ${missing.join(", ")}`);
  const ids = keys.filter((k) => byKey.has(k)).map((k) => byKey.get(k));
  if (ids.length === 0) { console.error("Nothing to save."); process.exit(1); }
  const table = entity === "artworks" ? "artworks" : "artists";
  const names = (await db.query(`SELECT id, ${table === "artworks" ? "title" : "name"} AS label FROM ${table} WHERE id = ANY($1)`, [ids])).rows;
  const label = new Map(names.map((r) => [Number(r.id), r.label]));
  console.log(`Carousel "${carousel}" — ${ids.length} item(s), in this order:`);
  ids.forEach((id, i) => console.log(`  ${i + 1}. #${id} ${label.get(id) ?? "?"}`));
  if (!flag("--apply")) { console.log("\nPreview only. Add --apply to save."); process.exit(0); }
  await db.query(
    `INSERT INTO site_carousels (key, mode, pool_size, show_count, pool, items, updated_at)
     VALUES ($1, 'manual', $2, $2, '[]'::jsonb, $3::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET mode = 'manual', show_count = $2, items = $3::jsonb, updated_at = now()`,
    [carousel, ids.length, JSON.stringify(ids)]);
  console.log("\nSaved. The site shows it on the next page load.");
} finally { await db.end(); }
