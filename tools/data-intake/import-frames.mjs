#!/usr/bin/env node
// Adds or updates frames made from photos of real frames (local database by default).
//
//   node tools/data-intake/import-frames.mjs <data-folder>            preview only
//   node tools/data-intake/import-frames.mjs <data-folder> --apply    save
//   --allow-remote   allow a database that isn't on this computer (live site: Coolify → Terminal)
//   --remove         delete every frame this folder added (with --apply); a frame already in an order is switched off
//
// <data-folder>/frames.json: [{ key, name, description, texture ("local:images/x.webp" or .png: the frame alone, transparent centre), faceWidthMm, depthMm,
//   profileShape (flat | bevel | rounded | ornate), colourHex, mount (none | white | cream), glass, price, stock, active }]
//
// Each frame = a shop item of type "Frames" (an add-on for artworks) + its moulding in frame_profiles.
// The moulding's material is "photo": the site draws the texture (the frame alone, empty centre, the
// moulding taking 15% of each side) around any artwork, in the shop, on artwork pages, in the cart and in 3D.
// Frames are matched by key (data_import_keys, entity "frames"), so re-running updates them.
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
const remove = flag("--remove");
if (!dir) { console.error("Usage: node import-frames.mjs <data-folder> [--apply] [--allow-remote]"); process.exit(2); }

const MOUNTS = { none: [0, "#F6F4EE"], white: [50, "#F6F4EE"], cream: [50, "#ECE2CB"] };
const SHAPES = ["flat", "bevel", "rounded", "ornate"];
const frames = JSON.parse(fs.readFileSync(path.join(dir, "frames.json"), "utf8"));
const problems = [];
for (const f of frames) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.key ?? "")) problems.push(`${f.key}: key must be lowercase letters, digits and dashes`);
  if (!f.name) problems.push(`${f.key}: name is required`);
  if (!/^local:/.test(f.texture ?? "") || !fs.existsSync(path.resolve(dir, f.texture.slice(6)))) problems.push(`${f.key}: texture ${f.texture} not found`);
  if (!(f.faceWidthMm > 0) || !(f.depthMm > 0)) problems.push(`${f.key}: faceWidthMm and depthMm must be above 0`);
  if (!SHAPES.includes(f.profileShape)) problems.push(`${f.key}: profileShape must be one of ${SHAPES.join(", ")}`);
  if (!MOUNTS[f.mount ?? "none"]) problems.push(`${f.key}: mount must be none, white or cream`);
  if (!(Number(f.price) >= 0)) problems.push(`${f.key}: price must be 0 or more`);
}
if (problems.length && !remove) { console.error(problems.join("\n")); process.exit(1); }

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
  const src = path.resolve(dir, u.slice(6)), buf = fs.readFileSync(src);
  const id = idFor(`local:${createHash("sha1").update(buf).digest("hex")}`), file = path.join(UPLOADS, id);
  if (apply && !fs.existsSync(file)) {
    fs.mkdirSync(UPLOADS, { recursive: true });
    fs.writeFileSync(file, buf);
    fs.writeFileSync(`${file}.json`, JSON.stringify({ contentType: MIME[path.extname(src).toLowerCase()] ?? "image/png", size: buf.length, uploadedAt: new Date().toISOString(), source: u, trimmed: true }));
  }
  return `/api/storage/objects/uploads/${id}`;
}

const { Client } = loadPackage(root, "pg");
const db = new Client({ connectionString: url });
await db.connect();
await db.query(`CREATE TABLE IF NOT EXISTS data_import_keys (
  entity text NOT NULL, key text NOT NULL, db_id integer NOT NULL, batch text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (entity, key))`);
const batch = `frames:${path.basename(path.resolve(dir))}`;
await db.query("BEGIN");
try {
  if (remove) {
    const rows = (await db.query("SELECT key, db_id FROM data_import_keys WHERE entity='frames' AND batch=$1", [batch])).rows;
    for (const r of rows) {
      const item = (await db.query("SELECT frame_profile_id FROM shop_items WHERE id=$1", [r.db_id])).rows[0];
      const used = (await db.query("SELECT 1 FROM order_line_items WHERE shop_item_id=$1 LIMIT 1", [r.db_id])).rowCount;
      if (used) await db.query("UPDATE shop_items SET status='inactive' WHERE id=$1", [r.db_id]);
      else if (item) {
        await db.query("DELETE FROM shop_items WHERE id=$1", [r.db_id]);
        if (item.frame_profile_id != null && !(await db.query("SELECT 1 FROM shop_items WHERE frame_profile_id=$1 LIMIT 1", [item.frame_profile_id])).rowCount) {
          await db.query("DELETE FROM frame_profiles WHERE id=$1", [item.frame_profile_id]);
        }
      }
      await db.query("DELETE FROM data_import_keys WHERE entity='frames' AND key=$1", [r.key]);
      console.log(`- ${r.key} (#${r.db_id}) ${used ? "switched off (in an order)" : "deleted"}`);
    }
    console.log(`${rows.length} frame(s) from ${batch}.`);
  } else {
  await db.query("INSERT INTO shop_item_types (name) VALUES ('Frames') ON CONFLICT (name) DO NOTHING");
  for (const f of frames) {
    const tex = picture(f.texture);
    const [matMm, matHex] = MOUNTS[f.mount ?? "none"];
    const profile = {
      name: `Photo frame: ${f.key}`, style: f.faceWidthMm <= 28 ? "thin" : f.faceWidthMm <= 55 ? "standard" : "wide",
      material: "photo", profile_shape: f.profileShape, face_width_mm: Math.round(f.faceWidthMm), depth_mm: Math.round(f.depthMm),
      rebate_width_mm: 5, rebate_depth_mm: Math.max(10, Math.round(f.depthMm) - 5), reveal_gap_mm: 0,
      colour_hex: f.colourHex ?? "#8B6914", metalness: 0.1, roughness: 0.55, texture_url: tex, active: true,
    };
    const cols = Object.keys(profile);
    const r = await db.query(
      `INSERT INTO frame_profiles (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})
       ON CONFLICT (name) DO UPDATE SET ${cols.slice(1).map((c) => `${c}=EXCLUDED.${c}`).join(", ")} RETURNING id`,
      cols.map((c) => profile[c]));
    const profileId = r.rows[0].id;

    const vals = [f.name, f.description ?? "", tex, f.active === false ? "inactive" : "active", f.price ?? 0, matMm, matHex, f.glass ? "glass" : "none", profileId, Math.max(0, Math.round(f.stock ?? 0))];
    const known = (await db.query("SELECT db_id FROM data_import_keys WHERE entity='frames' AND key=$1", [f.key])).rows[0];
    const exists = known && (await db.query("SELECT 1 FROM shop_items WHERE id=$1", [known.db_id])).rowCount;
    if (exists) {
      await db.query(`UPDATE shop_items SET name=$1, description=$2, image_url=$3, status=$4, price=$5, mat_width_mm=$6, mat_colour_hex=$7,
        glazing=$8, frame_profile_id=$9, stock=$10, type='Frames', is_addon=true, backing='hardboard', price_per_metre=NULL, inner_width_mm=NULL, inner_height_mm=NULL
        WHERE id=$11`, [...vals, known.db_id]);
      await db.query("UPDATE data_import_keys SET imported_at=now() WHERE entity='frames' AND key=$1", [f.key]);
      console.log(`~ ${f.name} (#${known.db_id})`);
    } else {
      const ins = await db.query(`INSERT INTO shop_items (name, description, image_url, status, price, mat_width_mm, mat_colour_hex, glazing, frame_profile_id,
        stock, type, is_addon, backing) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Frames',true,'hardboard') RETURNING id`, vals);
      await db.query("INSERT INTO data_import_keys (entity, key, db_id, batch) VALUES ('frames',$1,$2,$3) ON CONFLICT (entity, key) DO UPDATE SET db_id=EXCLUDED.db_id, batch=EXCLUDED.batch, imported_at=now()",
        [f.key, ins.rows[0].id, batch]);
      console.log(`+ ${f.name} (#${ins.rows[0].id})`);
    }
  }
  }
  if (apply) { await db.query("COMMIT"); console.log("Saved."); }
  else { await db.query("ROLLBACK"); console.log("Preview only. Add --apply to save."); }
} catch (e) { await db.query("ROLLBACK"); console.error("Nothing saved:", e.message); process.exitCode = 1; }
await db.end();
