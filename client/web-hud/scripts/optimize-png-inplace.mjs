/**
 * Shrink served PNGs in place: same path + format (dynamic `${id}.png` refs and D-109 gear PNGs keep working).
 * Downscales by folder, then 256-colour palette PNG; a file is replaced only if it gets ≥10% smaller.
 * Usage: node scripts/optimize-png-inplace.mjs [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// require() (not import) so NODE_PATH can point at another checkout's node_modules.
const sharp = createRequire(import.meta.url)("sharp");
sharp.concurrency(1);
sharp.cache(false);

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const DRY = process.argv.includes("--dry-run");
const SKIP = /^(_src|_pre_face_left|_pre_opaque|prototypes|art-raw|node_modules)$/;
const MIN_BYTES = 100 * 1024;

/** Longest side by folder; gear/potion icons are shown ≤190px. */
function maxLongFor(rel) {
  if (rel.startsWith("gear-sets/") || rel.startsWith("barn-icons/")) return 384;
  return 1280;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP.test(e.name)) walk(p, out);
    } else if (/\.png$/i.test(e.name) && fs.statSync(p).size >= MIN_BYTES) out.push(p);
  }
  return out;
}

let before = 0;
let after = 0;
let changed = 0;
for (const abs of walk(PUBLIC)) {
  const rel = path.relative(PUBLIC, abs).split(path.sep).join("/");
  const size = fs.statSync(abs).size;
  try {
    const meta = await sharp(abs).metadata();
    const max = maxLongFor(rel);
    let pipe = sharp(abs);
    if (Math.max(meta.width, meta.height) > max) {
      pipe = pipe.resize(meta.width >= meta.height ? { width: max } : { height: max });
    }
    const buf = await pipe.png({ palette: true, quality: 90, effort: 10, compressionLevel: 9, dither: 1 }).toBuffer();
    if (buf.length > size * 0.9) continue;
    if (!DRY) fs.writeFileSync(abs, buf);
    before += size;
    after += buf.length;
    changed++;
    console.log(`${size >> 10} → ${buf.length >> 10} KB  ${rel}`);
  } catch (err) {
    console.warn("skip", rel, err.message);
  }
}
console.log(`${DRY ? "[dry] " : ""}${changed} PNG: ${(before / 1048576).toFixed(1)} → ${(after / 1048576).toFixed(1)} MB`);
