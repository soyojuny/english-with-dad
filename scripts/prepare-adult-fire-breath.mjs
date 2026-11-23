import sharp from "sharp";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual asset preparation. Does not change the app or its asset build/cache.
const source = "tmp_dragon/불 속성/브레스 장면";
const output = "assets/dragons/source/adult-fire/breath";
const width = 1204, height = 679, count = width * height;
const hash = data => createHash("sha256").update(data).digest("hex");
const records = [];
let captureBorderHash;
await mkdir(output, { recursive: true });
for (let frame = 1; frame <= 76; frame++) {
  const id = String(frame).padStart(3, "0");
  const originalPath = `${source}/브레스 장면 ${id}.png`;
  const original = await readFile(originalPath);
  const { data, info } = await sharp(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3]);
  const captureBorder = [];
  for (let p = 0; p < count; p++) {
    if (p % width === 0 || p < width || p >= count - width) captureBorder.push(...data.subarray(p * 3, p * 3 + 3));
  }
  const borderHash = hash(Buffer.from(captureBorder));
  captureBorderHash ??= borderHash;
  assert.equal(borderHash, captureBorderHash, `Frame ${id}: capture border must match the first frame`);
  const background = new Uint8Array(count), matte = new Uint8Array(count);
  const queue = new Int32Array(count);
  let head = 0, tail = 0;
  const bounds = p => {
    const i = p * 3;
    const low = Math.min(data[i], data[i + 1], data[i + 2]);
    return [low, Math.max(data[i], data[i + 1], data[i + 2]) - low];
  };
  // Neutral near-white also occurs in closed gaps between limbs and wings.
  // Yellow/cream flame cores are colored, so they are not white-background seeds.
  for (let p = 0; p < count; p++) {
    const x = p % width, y = Math.floor(p / width);
    if (x === 0 || y === 0 || y === height - 1) continue;
    const [low, chroma] = bounds(p);
    if (low >= 245 && chroma <= 8) {
      background[p] = 1;
      matte[p] = 1;
      queue[tail++] = p;
    }
  }
  const visit = q => {
    if (matte[q]) return;
    const x = q % width, y = Math.floor(q / width);
    if (x === 0 || y === 0 || y === height - 1) return;
    const [low, chroma] = bounds(q);
    if (low < 100 || chroma >= 120) return;
    matte[q] = 1;
    queue[tail++] = q;
  };
  // Follow the white matte into pale glow and smoke, stopping at dark outlines
  // and saturated fire. Keep this soft region instead of erasing the smoke.
  while (head < tail) {
    const p = queue[head++], x = p % width, y = Math.floor(p / width);
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (y) visit(p - width);
    if (y + 1 < height) visit(p + width);
  }
  const edge = new Uint8Array(count);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width; x++) {
    const p = y * width + x;
    if (!matte[p]) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 1 && nx < width && ny >= 1 && ny < height - 1) edge[ny * width + nx] = 1;
    }
  }
  const rgba = Buffer.alloc(count * 4);
  let opaque = 0, separated = 0, removed = 0, maxRoundtripError = 0;
  let changedOpaqueChannels = 0, sourceBorderPixels = 0;
  for (let p = 0; p < count; p++) {
    const i = p * 3, j = p * 4, x = p % width, y = Math.floor(p / width);
    // The supplied captures have a fixed one-pixel black top/bottom and gray
    // left border. Keep the canvas and coordinates; clear only that capture UI.
    if (x === 0 || y === 0 || y === height - 1) { sourceBorderPixels++; continue; }
    if (background[p]) { removed++; continue; }
    data.copy(rgba, j, i, i + 3);
    const [low] = bounds(p);
    const alpha = matte[p] || (edge[p] && low > 80) ? 255 - low : 255;
    rgba[j + 3] = alpha;
    if (alpha < 255) {
      for (let c = 0; c < 3; c++) {
        rgba[j + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - 255 + alpha) * 255 / alpha)));
      }
      separated++;
    } else opaque++;
    for (let c = 0; c < 3; c++) {
      if (alpha === 255 && rgba[j + c] !== data[i + c]) changedOpaqueChannels++;
      const white = Math.round(rgba[j + c] * alpha / 255 + 255 - alpha);
      maxRoundtripError = Math.max(maxRoundtripError, Math.abs(white - data[i + c]));
    }
  }
  assert.equal(changedOpaqueChannels, 0, `Frame ${id}: opaque RGB changed`);
  assert.ok(maxRoundtripError <= 1, `Frame ${id}: white recomposite differs`);
  // Central torso patch remains the source RGB and fully opaque in every pose.
  const patch = { left: 460, top: 380, width: 25, height: 25 };
  for (let y = patch.top; y < patch.top + patch.height; y++) for (let x = patch.left; x < patch.left + patch.width; x++) {
    const p = y * width + x;
    assert.equal(rgba[p * 4 + 3], 255, `Frame ${id}: body patch alpha`);
    assert.ok(rgba.subarray(p * 4, p * 4 + 3).equals(data.subarray(p * 3, p * 3 + 3)));
  }
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  const decoded = await sharp(png).ensureAlpha().raw().toBuffer();
  assert.ok(decoded.equals(rgba), `Frame ${id}: PNG encoding changed RGBA`);
  await writeFile(`${output}/${id}.png`, png);
  records.push({ frame, file: `${id}.png`, source: originalPath, sourceSha256: hash(original), pngSha256: hash(png), rgbaSha256: hash(rgba), bytes: png.length, opaquePixelsPreserved: opaque, mattePixelsSeparated: separated, nearWhitePixelsRemoved: removed, sourceBorderPixelsRemoved: sourceBorderPixels, changedOpaqueChannels, maxVisibleWhiteRecompositeError: maxRoundtripError, opaqueBodyPatch: patch });
  console.log(`Breath ${id}/076: ${opaque} exact, ${separated} matte, ${removed} white`);
}
await writeFile(`${output}/sequence.json`, JSON.stringify({
  width, height, frames: records.length, fps: 12, timing: "Preview assumption: 12 fps, 6.333 seconds. Original timing was not supplied.", captureBorderSha256: captureBorderHash,
  order: records.map(r => r.file),
  method: "Native 1204x679 PNG sequence. No crop, resize, translation, synthesis, sharpening or opaque interior color changes. Neutral near-white >=245 with channel spread <=8 removed, including closed gaps. Connected pale matte (min channel >=100, spread <120) and two-pixel edges use alpha=1-min/255. Matte RGB unmixed using C=aF+(1-a)white. Opaque RGB is exact. Capture border cleared in place on x=0, y=0 and y=678; right edge artwork retained.",
  limitations: ["Original white-composited images do not uniquely determine glow/smoke alpha. Very pale neutral details may be removed; dark-background appearance is estimated. Faint color noise, matte boundaries and light edge remnants remain in some frames.", "Original left wing/tail and right flame clipping, pose changes and relative position changes are retained.", "Only surviving visible pixels are covered by the <=1 white recomposite error. Removed near-white pixels can differ by up to 10 levels; the capture border is excluded."],
  sources: records,
}, null, 2) + "\n");
