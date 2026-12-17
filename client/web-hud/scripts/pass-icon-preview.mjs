import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "stitch-assets", "pass-icons");
const bg = { r: 244, g: 230, b: 214, alpha: 1 };
for (const name of ["potion-trio", "armor-chest", "armor-rune"]) {
  const icon = await sharp(path.join(dir, `${name}.webp`)).resize(256, 256).png().toBuffer();
  await sharp({
    create: { width: 256, height: 256, channels: 4, background: bg },
  })
    .composite([{ input: icon }])
    .png()
    .toFile(path.join(dir, `_preview-${name}.png`));
  console.log("preview", name);
}
