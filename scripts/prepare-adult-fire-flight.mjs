import sharp from "sharp";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual preparation only. The app/build consumes the canonical PNG, never tmp_dragon.
const target = "assets/dragons/source/adult-fire/flight";
const crop = { left: 0, top: 0, width: 1204, height: 679 };
const selected = [1, ...Array.from({ length: 24 }, (_, i) => i + 5), 8, 9, 10, 12, 14, 16, 18, 20, 31, 33, 34, 36, 38, 40, 42, 44, 46];
const move = [25, 26, 27, 28, 29, 30, 31, 32, 31, 30, 29, 28, 27, 26];
const hover = [33, 34, 35, 36, 37, 38, 39, 40, 41];
const frames = selected.length, fps = 12;
await mkdir(target, { recursive: true });
const sha256 = data => createHash("sha256").update(data).digest("hex");
const records = [];
for (let frame = 0; frame < frames; frame++) {
  const scene = frame < 25 || frame >= 33 ? "날아 오르는 장면" : "날아가는 장면";
  const path = `tmp_dragon/불 속성/${scene}/${scene} ${String(selected[frame]).padStart(3, "0")}.png`;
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
  const png = await sharp(rgba, { raw: { width: crop.width, height: crop.height, channels: 4 } }).png().toBuffer();
  const file = `${String(frame + 1).padStart(3, "0")}.png`;
  await writeFile(`${target}/${file}`, png);
  records.push({ frame, file, original: path, sourceNumber: selected[frame], sha256: sha256(original), pngSha256: sha256(png), opaquePixelsPreserved: opaque, estimatedMattePixels: matte });
  console.log(`Flight ${frame + 1}/${frames}: ${opaque} exact pixels, ${matte} edge pixels`);
}
await writeFile(`${target}/sequence.json`, JSON.stringify({ frames, fps, takeoffFrames: 25, hoverFrames: hover.length, hoverFrameMs: 160, hover, move, moveFrameMs: 100, size: [1204, 679], selected, selection: "Takeoff retains 001,005-028. Flight uses supplied 날아가는 장면 008,009,010,012,014,016,018,020: upright body, full wing silhouettes, no later forward body turn. Play the eight poses forward and backward without duplicated endpoints (14 steps, 1.4s); the seam is the same adjacent wing movement as inside the loop. Only pointer movement plays this loop. Idle flight uses takeoff-source 031,033,034,036,038,040,042,044,046 at 160ms. Landing reverses takeoff.", method: "Native canvas, neutral background flood and estimated edge alpha against gray 240, matching adult standing preparation. No resize, synthesis or interior RGB changes.", limitations: "Original pose variation remains. Background and shadow alpha are estimated; pale neutral detail can be lost.", sources: records }, null, 2) + "\n");
