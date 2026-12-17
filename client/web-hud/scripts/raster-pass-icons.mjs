/** Composite pass reward icons from existing cutouts. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const outDir = path.join(root, "stitch-assets", "pass-icons");

function floodClear(data, w, h, pred) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (seen[i]) return;
    seen[i] = 1;
    if (pred(i * 4)) stack.push(i);
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length) {
    const i = stack.pop();
    data[i * 4 + 3] = 0;
    const x = i % w;
    const y = (i / w) | 0;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }
}

async function cutFlood(abs, pred) {
  const { data, info } = await sharp(abs).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  floodClear(data, info.width, info.height, (o) => pred(data[o], data[o + 1], data[o + 2], data[o + 3]));
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const nearBlack = (r, g, b) => r <= 28 && g <= 28 && b <= 28;
const nearWhite = (r, g, b) => r >= 232 && g >= 232 && b >= 232;
const chestMatte = (r, g, b) => nearBlack(r, g, b) || nearWhite(r, g, b) || (r >= 210 && g >= 210 && b >= 210);

async function fit(buf, w, h) {
  return sharp(buf).resize(w, h, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

async function saveWebp(name, pipeline) {
  const out = path.join(outDir, `${name}.webp`);
  await pipeline.webp({ quality: 88, alphaQuality: 92 }).toFile(out);
  const st = fs.statSync(out);
  if (st.size < 2000) throw new Error(`${name}.webp too small`);
  console.log(name, st.size);
}

const heal = await fit(await cutFlood(path.join(outDir, "potion-heal.webp"), nearBlack), 96, 176);
const energy = await fit(await cutFlood(path.join(outDir, "potion-energy.webp"), nearBlack), 108, 196);
const cleanse = await fit(await cutFlood(path.join(outDir, "potion-cleanse.webp"), nearBlack), 96, 176);
await saveWebp(
  "potion-trio",
  sharp({
    create: { width: 256, height: 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([
    { input: heal, left: 6, top: 52 },
    { input: cleanse, left: 154, top: 52 },
    { input: energy, left: 74, top: 28 },
  ]),
);

const chest = await fit(await cutFlood(path.join(outDir, "cat-box.webp"), chestMatte), 220, 220);
const helm = await fit(await cutFlood(path.join(root, "gear-sets", "pve", "green", "helm.png"), nearBlack), 108, 108);
const sword = await fit(
  await cutFlood(path.join(root, "gear-sets", "thumbs", "fighter-greatsword.png"), nearWhite),
  118,
  118,
);
await saveWebp(
  "armor-chest",
  sharp({
    create: { width: 256, height: 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([
    { input: chest, left: 18, top: 36 },
    { input: helm, left: 4, top: 4 },
    { input: sword, left: 142, top: 128 },
  ]),
);

await saveWebp(
  "armor-rune",
  sharp(path.join(root, "barn-icons", "seal-paw.webp")).resize(256, 256, { fit: "cover" }),
);
