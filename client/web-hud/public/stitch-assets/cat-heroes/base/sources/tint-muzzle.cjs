const sharp = require("sharp");
const [src, dst, x0, y0, x1, y1] = process.argv.slice(2);
const box = [x0, y0, x1, y1].map(Number);
const TARGET = [172, 180, 198];
(async () => {
  const { data, info } = await sharp(src).raw().toBuffer({ resolveWithObject: true });
  const { width: w, channels: c } = info;
  const [bx0, by0, bx1, by1] = box.map((v, i) => Math.round(v * (i % 2 ? info.height : w) / (i % 2 ? 1024 : 768)));
  for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
    const o = (y * w + x) * c, r = data[o], g = data[o + 1], b = data[o + 2];
    const lum = (r + g + b) / 3, sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum < 175 || sat > 45 || g > r + 30) continue;
    const k = Math.min(1, (lum - 175) / 40);
    const scale = lum / 235;
    for (let ch = 0; ch < 3; ch++) {
      const t = Math.min(255, TARGET[ch] * scale);
      data[o + ch] = Math.round(data[o + ch] * (1 - k) + t * k);
    }
  }
  await sharp(data, { raw: info }).jpeg({ quality: 95 }).toFile(dst);
  console.log("ok", dst);
})();
