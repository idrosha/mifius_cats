/**
 * RGBA PNG cutout → WebP (pairs with cutout-white-png.ps1).
 * Usage: node scripts/png-to-webp.mjs in.png out.webp
 */
import { createRequire } from "module";

// require() (not import) so NODE_PATH can point at another checkout's node_modules.
const sharp = createRequire(import.meta.url)("sharp");

const [src, dst] = process.argv.slice(2);
if (!src || !dst) {
  console.error("Usage: node scripts/png-to-webp.mjs in.png out.webp");
  process.exit(1);
}
const info = await sharp(src)
  .webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true })
  .toFile(dst);
console.log(`${dst}: ${info.width}x${info.height} ${info.size} bytes`);
