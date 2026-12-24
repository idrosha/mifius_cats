// Chroma key for green-clothed heroes: removes only bright #00FF00 background
// (flood from borders + any very bright green), softens/despills a thin edge ring.
// Usage: node cutout-green-safe.cjs in.jpg out.webp
const sharp = require("sharp");
const [src, dst] = process.argv.slice(2);

(async () => {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const N = w * h;
  const dom = new Int16Array(N), gv = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4, r = data[o], g = data[o + 1], b = data[o + 2];
    dom[i] = g - Math.max(r, b); gv[i] = g;
  }
  const bgLike = (i) => gv[i] >= 120 && dom[i] >= 60;
  const bg = new Uint8Array(N);
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || !bgLike(i)) continue;
    bg[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  for (let i = 0; i < N; i++) if (!bg[i] && gv[i] >= 150 && dom[i] >= 90) bg[i] = 1;

  const RING = 3;
  const dist = new Uint8Array(N).fill(255);
  let frontier = [];
  for (let i = 0; i < N; i++) if (bg[i]) { dist[i] = 0; frontier.push(i); }
  for (let d = 1; d <= RING; d++) {
    const next = [];
    for (const i of frontier) {
      const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && dist[j] === 255) { dist[j] = d; next.push(j); }
      }
    }
    frontier = next;
  }

  const LO = 25, HI = 70;
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    if (bg[i]) { data[o + 3] = 0; continue; }
    if (dist[i] <= RING) {
      const d = dom[i];
      if (d > LO) data[o + 3] = Math.round(255 * Math.max(0, HI - d) / (HI - LO));
      if (d > 0) data[o + 1] = Math.max(data[o], data[o + 2]);
    }
  }
  const res = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true })
    .toFile(dst);
  console.log(`${dst}: ${res.width}x${res.height} ${res.size} bytes`);
})();
