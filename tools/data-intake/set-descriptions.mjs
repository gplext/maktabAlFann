#!/usr/bin/env node
// Saves long descriptions on imported artworks (the text under "About This Work"), by their data keys.
// The texts are in descriptions.json: { "<artwork key>": "first paragraph\n\nsecond paragraph", ... }
//
//   node tools/data-intake/set-descriptions.mjs seed/artbliss --batch artbliss-v1           # preview
//   node tools/data-intake/set-descriptions.mjs seed/artbliss --batch artbliss-v1 --apply   # save
// If the folder has artist-biographies.json, the artists' biographies are saved too. "replaces" holds
// the fingerprint (SHA-1) of the old text: a biography that was changed in Admin since then is left alone.
//
// If it has corrections.json, those artworks' wrong details are put right too (title, size, hidden or shown).
// "from" is what the artwork must still say: anything changed in Admin since then is left alone.
//
// Data that came from more than one import: --batch artbliss-v1,maktaba-collection
//
//   --replace        also overwrite artworks and artists that have a different text
//   --allow-remote   allow a database that isn't on this computer (e.g. from Coolify's terminal)
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPackage } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
/** One batch, or several with commas: --batch artbliss-v1,maktaba-collection */
const batch = args[args.indexOf("--batch") + 1];
const batches = (batch ?? "").split(",").map((b) => b.trim()).filter(Boolean);
const dir = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--batch");
if (!dir || !args.includes("--batch") || !batch) { console.error("Usage: node set-descriptions.mjs <data-folder> --batch <batch> [--apply] [--replace]"); process.exit(2); }
const texts = JSON.parse(fs.readFileSync(path.join(path.resolve(dir), "descriptions.json"), "utf8"));
const keys = Object.keys(texts);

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
  const rows = (await db.query(
    `SELECT k.key, a.id, a.title, a.history FROM data_import_keys k JOIN artworks a ON a.id = k.db_id
     WHERE k.batch = ANY($1) AND k.entity = 'artworks' AND k.key = ANY($2)`, [batches, keys])).rows;
  const found = new Set(rows.map((r) => r.key));
  const same = rows.filter((r) => (r.history ?? "").trim() === texts[r.key].trim());
  const other = rows.filter((r) => (r.history ?? "").trim() && !same.includes(r));
  const save = rows.filter((r) => !same.includes(r) && (flag("--replace") || !other.includes(r)));
  console.log(`Descriptions in the file: ${keys.length}`);
  console.log(`  to save: ${save.length}, already saved: ${same.length}, have another text${flag("--replace") ? " (will be replaced)" : " (left alone, use --replace)"}: ${other.length}, not in this database: ${keys.filter((k) => !found.has(k)).length}`);
  const biosFile = path.join(path.resolve(dir), "artist-biographies.json");
  const bios = fs.existsSync(biosFile) ? JSON.parse(fs.readFileSync(biosFile, "utf8")) : {};
  const allArtists = (await db.query(
    `SELECT k.key, a.id, a.name, a.biography FROM data_import_keys k JOIN artists a ON a.id = k.db_id
     WHERE k.batch = ANY($1) AND k.entity = 'artists' AND k.key = ANY($2)`, [batches, Object.keys(bios)])).rows;
  const fingerprint = (t) => createHash("sha1").update((t ?? "").trim()).digest("hex");
  const newBio = (r) => bios[r.key].biography.trim();
  const artistsDone = allArtists.filter((r) => (r.biography ?? "").trim() === newBio(r));
  const artists = allArtists.filter((r) => !artistsDone.includes(r)
    && (flag("--replace") || !(r.biography ?? "").trim() || bios[r.key].replaces.includes(fingerprint(r.biography))));
  if (Object.keys(bios).length) {
    const left = allArtists.length - artistsDone.length - artists.length;
    console.log(`Artist biographies in the file: ${Object.keys(bios).length}`);
    const missing = Object.keys(bios).filter((k) => !allArtists.some((r) => r.key === k));
    console.log(`  to save: ${artists.length}, already saved: ${artistsDone.length}, changed in Admin (left alone, use --replace): ${left}, not in this database: ${missing.length}${missing.length ? ` (${missing.join(", ")})` : ""}`);
  }
  const fixFile = path.join(path.resolve(dir), "corrections.json");
  const fixes = fs.existsSync(fixFile) ? JSON.parse(fs.readFileSync(fixFile, "utf8")) : {};
  const COLUMNS = ["title", "width_cm", "height_cm", "dimensions", "status", "image_url"];
  const is = (row, want) => Object.entries(want).every(([c, v]) => (typeof v === "number" ? Number(row[c]) === v : (row[c] ?? "") === v));
  const fixRows = (await db.query(
    `SELECT k.key, a.id, ${COLUMNS.map((c) => `a.${c}`).join(", ")} FROM data_import_keys k JOIN artworks a ON a.id = k.db_id
     WHERE k.batch = ANY($1) AND k.entity = 'artworks' AND k.key = ANY($2)`, [batches, Object.keys(fixes)])).rows;
  const fix = fixRows.filter((r) => !is(r, fixes[r.key].to) && is(r, fixes[r.key].from));
  if (Object.keys(fixes).length) {
    const done = fixRows.filter((r) => is(r, fixes[r.key].to)).length;
    console.log(`Corrections in the file: ${Object.keys(fixes).length}`);
    console.log(`  to save: ${fix.length}, already saved: ${done}, changed in Admin (left alone): ${fixRows.length - done - fix.length}, not in this database: ${Object.keys(fixes).length - fixRows.length}`);
    for (const r of fix) console.log(`  /art/${r.id} ${r.title}: ${Object.entries(fixes[r.key].to).map(([c, v]) => `${c} = ${v}`).join(", ")}`);
  }
  if (!flag("--apply")) { console.log("\nPreview only. Add --apply to save."); process.exitCode = 0; }
  else {
    await db.query("BEGIN");
    for (const r of save) await db.query("UPDATE artworks SET history = $1, updated_at = now() WHERE id = $2", [texts[r.key], r.id]);
    for (const r of artists) {
      const b = bios[r.key];
      await db.query(
        `UPDATE artists SET short_bio = $1, biography = $2, exhibitions = COALESCE($3, exhibitions), birth_year = COALESCE($4, birth_year),
           awards = COALESCE($5, awards), updated_at = now() WHERE id = $6`,
        [b.shortBio, b.biography, b.exhibitions ?? null, b.birthYear ?? null, b.awards ?? null, r.id]);
    }
    for (const r of fix) {
      const to = Object.entries(fixes[r.key].to);
      if (to.some(([c]) => !COLUMNS.includes(c))) throw new Error(`Unknown column in corrections.json: ${r.key}`);
      await db.query(`UPDATE artworks SET ${to.map(([c], i) => `${c} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`, [r.id, ...to.map(([, v]) => v)]);
    }
    await db.query("COMMIT");
    console.log(`\nSaved ${save.length} descriptions${artists.length ? ` and ${artists.length} artist biographies` : ""}${fix.length ? ` and ${fix.length} corrections` : ""}. The site shows them on the next page load.`);
  }
} catch (e) { await db.query("ROLLBACK").catch(() => undefined); throw e; } finally { await db.end(); }
