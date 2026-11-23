import sharp from "sharp";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual preparation only. The app/build consumes the canonical PNG, never tmp_dragon.
const source = "tmp_dragon/불 속성/서있는 장면";
const target = "assets/dragons/source/adult-fire/standing";
const crop = { left: 100, top: 20, width: 800, height: 640 };
const columns = 4, rows = 7, frames = 28, fps = 12;
const width = crop.width * columns, height = crop.height * rows;
const atlas = Buffer.alloc(width * height * 4);
const sha256 = data => createHash("sha256").update(data).digest("hex");
const records = [];
for (let frame = 0; frame < frames; frame++) {
  const path = `${source}/서있는 장면 ${String(frame + 1).padStart(3, "0")}.png`;
  const original = await readFile(path);
  const { data, info } = await sharp(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [1204, 679, 3], path);
  const count = info.width * info.height;
  const background = new Uint8Array(count), queue = new Int32Array(count);
  let head = 0, tail = 0;
  const pale = (p, minimum) => {
    const i = p * 3, lo = Math.min(data[i], data[i + 1], data[i + 2]);
    return lo >= minimum && Math.max(data[i], data[i + 1], data[i + 2]) - lo <= 35;
  };
  // Bright neutral seeds also find closed gaps between limbs, wings and the tail.
  for (let p = 0; p < count; p++) if (pale(p, 190)) { background[p] = 1; queue[tail++] = p; }
  while (head < tail) {
    const p = queue[head++], x = p % info.width, y = Math.floor(p / info.width);
    for (const q of [x ? p - 1 : -1, x + 1 < info.width ? p + 1 : -1, y ? p - info.width : -1, y + 1 < info.height ? p + info.width : -1]) {
      if (q < 0 || background[q] || !pale(q, 145)) continue;
      background[q] = 1; queue[tail++] = q;
    }
  }
  const rgba = Buffer.alloc(crop.width * crop.height * 4);
  let opaque = 0, matte = 0, clipped = 0;
  for (let y = 1; y < info.height - 1; y++) for (let x = 1; x < info.width - 1; x++) {
    const p = y * info.width + x, i = p * 3;
    if (background[p]) continue;
    // Ignore the one-pixel source border, but reject any cropped visible artwork.
    if (x < crop.left || y < crop.top || x >= crop.left + crop.width || y >= crop.top + crop.height) { clipped++; continue; }
    const out = ((y - crop.top) * crop.width + x - crop.left) * 4;
    data.copy(rgba, out, i, i + 3); rgba[out + 3] = 255;
    let nearest = -1, distance = Infinity, edge = false;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= info.width || ny >= info.height) continue;
      const q = ny * info.width + nx;
      if (background[q]) { edge = true; continue; }
      const j = q * 3, d = dx * dx + dy * dy;
      const lo = Math.min(data[j], data[j + 1], data[j + 2]);
      const chroma = Math.max(data[j], data[j + 1], data[j + 2]) - lo;
      if (d < distance && (lo < 100 || (lo < 180 && chroma > 65))) { nearest = j; distance = d; }
    }
    // Estimate mixed edges from a nearby dark outline or saturated ember core.
    // Interior scales and opaque fire pixels stay exact.
    if (edge && nearest >= 0 && Math.min(data[i], data[i + 1], data[i + 2]) > 100) {
      let numerator = 0, denominator = 0;
      for (let c = 0; c < 3; c++) { numerator += (240 - data[i + c]) * (240 - data[nearest + c]); denominator += (240 - data[nearest + c]) ** 2; }
      const alpha = Math.max(0, Math.min(1, numerator / denominator));
      rgba[out + 3] = Math.round(alpha * 255);
      for (let c = 0; c < 3; c++) rgba[out + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - 240 * (1 - alpha)) / (alpha || 1))));
      matte++;
    } else opaque++;
  }
  assert.equal(clipped, 0, `${path}: visible artwork outside shared crop`);
  const col = frame % columns, row = Math.floor(frame / columns);
  for (let y = 0; y < crop.height; y++) rgba.copy(atlas, ((row * crop.height + y) * width + col * crop.width) * 4, y * crop.width * 4, (y + 1) * crop.width * 4);
  records.push({ frame, original: path, sha256: sha256(original), sourceSize: [info.width, info.height], crop, rect: [col * crop.width, row * crop.height, crop.width, crop.height], opaquePixelsPreserved: opaque, estimatedMattePixels: matte });
  console.log(`Standing ${frame + 1}/${frames}: ${opaque} exact pixels, ${matte} edge pixels`);
}
await mkdir("assets/dragons/source/adult-fire", { recursive: true });
const png = await sharp(atlas, { raw: { width, height, channels: 4 } }).png().toBuffer();
const decoded = await sharp(png).ensureAlpha().raw().toBuffer();
assert.ok(decoded.equals(atlas), "PNG must preserve RGBA bytes");
await writeFile(`${target}.png`, png);
await writeFile(`${target}.json`, JSON.stringify({ columns, rows, frames, fps, cell: [crop.width, crop.height], size: [width, height], order: records.map(r => r.frame), pngSha256: sha256(png), rgbaSha256: sha256(atlas), method: "Common integer crop; neutral background flood including closed gaps; pale edge matte estimated against 240 gray. No resize, synthesis, sharpening or interior RGB changes.", limitations: "Original background/shadow alpha cannot be recovered uniquely. Very pale neutral details and faint sparks may be lost; source pose differences remain.", sources: records }, null, 2) + "\n");
