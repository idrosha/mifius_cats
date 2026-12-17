import sharp from "sharp";

async function stats(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let opaque = 0;
  let trans = 0;
  let blackOp = 0;
  let whiteOp = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 8) trans += 1;
    else {
      opaque += 1;
      if (data[i] <= 28 && data[i + 1] <= 28 && data[i + 2] <= 28) blackOp += 1;
      if (data[i] >= 246 && data[i + 1] >= 246 && data[i + 2] >= 246) whiteOp += 1;
    }
  }
  console.log(f, `${info.width}x${info.height}`, "opaque", opaque, "trans", trans, "blackOp", blackOp, "whiteOp", whiteOp);
}

for (const f of [
  "public/stitch-assets/pass-icons/potion-heal.webp",
  "public/stitch-assets/pass-icons/potion-trio.webp",
  "public/stitch-assets/pass-icons/cat-box.webp",
  "public/stitch-assets/pass-icons/armor-chest.webp",
  "public/stitch-assets/pass-icons/armor-rune.webp",
]) {
  await stats(f);
}
