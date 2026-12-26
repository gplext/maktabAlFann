#!/usr/bin/env node
// Puts photos on artists' pages. The folder holds the pictures and photos.json:
//   { "Amir Jamil": "amir-jamil.webp", ... }     (the artist's name exactly as on the site → the file)
// Only use photos that are ours or that we have permission for.
//
//   node tools/data-intake/set-artist-photos.mjs seed/artist-photos           # preview
//   node tools/data-intake/set-artist-photos.mjs seed/artist-photos --apply   # save
//
//   --replace        also change artists that already have another photo
//   --allow-remote   allow a database that isn't on this computer (e.g. from Coolify's terminal)
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPackage } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const dir = args.find((a) => !a.startsWith("--"));
if (!dir) { console.error("Usage: node set-artist-photos.mjs <folder> [--apply] [--replace]"); process.exit(2); }
const photos = JSON.parse(fs.readFileSync(path.join(path.resolve(dir), "photos.json"), "utf8"));
const names = Object.keys(photos);

const envFile = fs.existsSync(path.join(root, ".env")) ? fs.readFileSync(path.join(root, ".env"), "utf8") : "";
const setting = (k) => process.env[k] || envFile.match(new RegExp(`^\\s*${k}\\s*=\\s*(.+)$`, "m"))?.[1]?.trim().replace(/^["']|["']$/g, "");
const url = setting("DATABASE_URL");
if (!url) { console.error("DATABASE_URL not found"); process.exit(2); }
const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && !flag("--allow-remote")) {
  console.error(`Refusing to change "${host}". Use --allow-remote only if you really mean it.`); process.exit(2);
}
const UPLOADS = path.join(path.resolve(root, setting("UPLOAD_DIR") || "uploads"), "uploads");
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
/** The picture's name in uploads comes from its content, so running this twice doesn't store it twice. */
const picture = (name) => {
  const src = path.join(path.resolve(dir), path.basename(photos[name])), type = MIME[path.extname(src).toLowerCase()];
  if (!type || !fs.existsSync(src)) return null;
  const buf = fs.readFileSync(src), h = createHash("sha1").update(buf).digest("hex");
  return { buf, type, id: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}` };
};

const { Client } = loadPackage(root, "pg");
const db = new Client({ connectionString: url });
await db.connect();
try {
  const rows = (await db.query("SELECT id, name, photo_url FROM artists WHERE name = ANY($1)", [names])).rows;
  const save = [], skip = [];
  for (const name of names) {
    const found = rows.filter((r) => r.name === name), pic = picture(name);
    if (!pic) skip.push(`${name}: the file ${photos[name]} is missing or not a jpg, png or webp`);
    else if (found.length !== 1) skip.push(`${name}: ${found.length === 0 ? "no artist with this name" : "more than one artist with this name"}`);
    else {
      const now = found[0].photo_url ?? "", next = `/api/storage/objects/uploads/${pic.id}`;
      if (now === next) skip.push(`${name}: already has this photo`);
      else if (now.trim() && !/picsum\.photos|placehold/i.test(now) && !flag("--replace")) skip.push(`${name}: has another photo (left alone, use --replace)`);
      else save.push({ id: found[0].id, name, next, pic });
    }
  }
  console.log(`Photos in the folder: ${names.length}\n  to save: ${save.length}${save.length ? ` (${save.map((s) => s.name).join(", ")})` : ""}\n  left out: ${skip.length}`);
  for (const s of skip) console.log(`    ${s}`);
  if (!flag("--apply")) console.log("\nPreview only. Add --apply to save.");
  else {
    fs.mkdirSync(UPLOADS, { recursive: true });
    for (const { pic } of save) {
      const file = path.join(UPLOADS, pic.id);
      if (fs.existsSync(file)) continue;
      fs.writeFileSync(file, pic.buf);
      fs.writeFileSync(`${file}.json`, JSON.stringify({ contentType: pic.type, size: pic.buf.length, uploadedAt: new Date().toISOString(), trimmed: true }));
    }
    await db.query("BEGIN");
    for (const s of save) await db.query("UPDATE artists SET photo_url = $1, updated_at = now() WHERE id = $2", [s.next, s.id]);
    await db.query("COMMIT");
    console.log(`\nSaved ${save.length} photos. The site shows them on the next page load.`);
  }
} catch (e) { await db.query("ROLLBACK").catch(() => undefined); throw e; } finally { await db.end(); }
