#!/usr/bin/env node
// Adds or updates shop items from <data-folder>/shop-items.json (local database by default).
//
//   node tools/data-intake/import-shop.mjs <data-folder>            preview only
//   node tools/data-intake/import-shop.mjs <data-folder> --apply    save
//   --allow-remote   allow a database that isn't on this computer (live site: Coolify → Terminal)
//   --prune          delete shop items this folder added earlier that are no longer in its shop-items.json
//                    (items listed in another seed folder's shop-items.json are never touched)
//
// Each item: { key, name, type, description, imageUrl ("local:images/x.jpg" or https link),
//              price (PKR, 0 = price on request), stock, status ("active" | "inactive") }.
// Items are matched by key (remembered in data_import_keys), so re-running updates them.
// A missing shop type (e.g. "Reproductions") is added to shop_item_types.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { loadPackage } from "./lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const dir = args.find((a) => !a.startsWith("--"));
const apply = flag("--apply");
const batch = `shop:${path.basename(path.resolve(dir ?? "."))}`;
if (!dir) { console.error("Usage: node import-shop.mjs <data-folder> [--apply] [--allow-remote]"); process.exit(2); }

const items = JSON.parse(fs.readFileSync(path.join(dir, "shop-items.json"), "utf8"));
const problems = [];
for (const it of items) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(it.key ?? "")) problems.push(`${it.key}: key must be lowercase letters, digits and dashes`);
  if (!it.name || !it.type) problems.push(`${it.key}: name and type are required`);
  if (/^local:/.test(it.imageUrl ?? "") && !fs.existsSync(path.resolve(dir, it.imageUrl.slice(6)))) problems.push(`${it.key}: ${it.imageUrl} not found`);
}
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

const envFile = fs.existsSync(path.join(root, ".env")) ? fs.readFileSync(path.join(root, ".env"), "utf8") : "";
const env = (k) => process.env[k] || envFile.match(new RegExp(`^\\s*${k}\\s*=\\s*(.+)$`, "m"))?.[1]?.trim().replace(/^["']|["']$/g, "");
const url = env("DATABASE_URL");
if (!url) { console.error("DATABASE_URL not found (set it, or put it in the project's .env)"); process.exit(2); }
const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && !flag("--allow-remote")) {
  console.error(`Refusing to write to "${host}". Use --allow-remote only if you really mean it.`); process.exit(2);
}
const UPLOADS = path.join(path.resolve(root, env("UPLOAD_DIR") || "uploads"), "uploads");
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const idFor = (u) => { const h = createHash("sha1").update(u).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
function picture(u) {
  if (!/^local:/.test(u ?? "")) return u ?? "";
  const src = path.resolve(dir, u.slice(6)), buf = fs.readFileSync(src);
  const id = idFor(`local:${createHash("sha1").update(buf).digest("hex")}`), file = path.join(UPLOADS, id);
  if (apply && !fs.existsSync(file)) {
    fs.mkdirSync(UPLOADS, { recursive: true });
    fs.writeFileSync(file, buf);
    fs.writeFileSync(`${file}.json`, JSON.stringify({ contentType: MIME[path.extname(src).toLowerCase()] ?? "image/jpeg", size: buf.length, uploadedAt: new Date().toISOString(), source: u, trimmed: true }));
  }
  return `/api/storage/objects/uploads/${id}`;
}

const { Client } = loadPackage(root, "pg");
const db = new Client({ connectionString: url });
await db.connect();
await db.query(`CREATE TABLE IF NOT EXISTS data_import_keys (
  entity text NOT NULL, key text NOT NULL, db_id integer NOT NULL, batch text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (entity, key))`);
await db.query("BEGIN");
try {
  for (const t of [...new Set(items.map((i) => i.type))]) {
    const r = await db.query("INSERT INTO shop_item_types (name) VALUES ($1) ON CONFLICT (name) DO NOTHING RETURNING id", [t]);
    if (r.rowCount) console.log(`+ shop type "${t}"`);
  }
  for (const it of items) {
    const vals = [it.name, it.description ?? "", it.type, picture(it.imageUrl), it.stock ?? 1, it.status ?? "active", it.price ?? 0];
    const known = (await db.query("SELECT db_id FROM data_import_keys WHERE entity='shop_items' AND key=$1", [it.key])).rows[0];
    const exists = known && (await db.query("SELECT 1 FROM shop_items WHERE id=$1", [known.db_id])).rowCount;
    if (exists) {
      await db.query("UPDATE shop_items SET name=$1, description=$2, type=$3, image_url=$4, stock=$5, status=$6, price=$7 WHERE id=$8", [...vals, known.db_id]);
      await db.query("UPDATE data_import_keys SET batch=$2, imported_at=now() WHERE entity='shop_items' AND key=$1", [it.key, batch]);
      console.log(`~ ${it.name} (#${known.db_id})`);
    } else {
      const r = await db.query("INSERT INTO shop_items (name, description, type, image_url, stock, status, price) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id", vals);
      await db.query("INSERT INTO data_import_keys (entity, key, db_id, batch) VALUES ('shop_items',$1,$2,$3) ON CONFLICT (entity, key) DO UPDATE SET db_id=EXCLUDED.db_id, batch=EXCLUDED.batch, imported_at=now()", [it.key, r.rows[0].id, batch]);
      console.log(`+ ${it.name} (#${r.rows[0].id})`);
    }
  }
  if (flag("--prune")) {
    // Keep every key listed in this folder or in any other seed folder's shop-items.json.
    const keep = new Set(items.map((i) => i.key));
    const seedDir = path.join(root, "seed");
    for (const d of fs.existsSync(seedDir) ? fs.readdirSync(seedDir) : []) {
      const f = path.join(seedDir, d, "shop-items.json");
      if (fs.existsSync(f)) for (const i of JSON.parse(fs.readFileSync(f, "utf8"))) keep.add(i.key);
    }
    // This folder's items, plus items from before batches were named per folder ("shop").
    const old = (await db.query("SELECT key, db_id FROM data_import_keys WHERE entity='shop_items' AND batch = ANY($1)", [[batch, "shop"]])).rows.filter((r) => !keep.has(r.key));
    for (const r of old) {
      // An item already in an order is hidden instead of deleted, so the order keeps its line.
      const used = (await db.query("SELECT 1 FROM order_line_items WHERE shop_item_id=$1 LIMIT 1", [r.db_id])).rowCount;
      if (used) await db.query("UPDATE shop_items SET status='inactive' WHERE id=$1", [r.db_id]);
      else await db.query("DELETE FROM shop_items WHERE id=$1", [r.db_id]);
      await db.query("DELETE FROM data_import_keys WHERE entity='shop_items' AND key=$1", [r.key]);
      console.log(`- ${r.key} (#${r.db_id}) ${used ? "hidden (in an order)" : "deleted"}`);
    }
  }
  if (apply) { await db.query("COMMIT"); console.log("Saved."); }
  else { await db.query("ROLLBACK"); console.log("Preview only. Add --apply to save."); }
} catch (e) { await db.query("ROLLBACK"); console.error("Nothing saved:", e.message); process.exitCode = 1; }
await db.end();
