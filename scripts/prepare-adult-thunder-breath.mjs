import sharp from "sharp";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual asset preparation; app builds continue to use their existing assets.
const source = "tmp_dragon/번개 속성/브레스 장면";
const output = "assets/dragons/source/adult-thunder/breath";
const width = 1204, height = 679, count = width * height;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const records = [];
await mkdir(output, { recursive: true });

for (let frame = 1; frame <= 83; frame++) {
  const id = String(frame).padStart(3, "0");
  const originalPath = `${source}/브레스 장면 ${id}.png`;
  const original = await readFile(originalPath);
  const { data, info } = await sharp(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3]);
  const low = new Uint8Array(count), chroma = new Uint8Array(count);
  const candidate = new Uint8Array(count), mask = new Uint8Array(count);
  const queue = new Int32Array(count);
  const neighbors = p => {
    const x = p % width, y = Math.floor(p / width);
    return [x > 1 ? p - 1 : -1, x + 1 < width ? p + 1 : -1,
      y > 1 ? p - width : -1, y + 2 < height ? p + width : -1];
  };
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width; x++) {
    const p = y * width + x, i = p * 3;
    low[p] = Math.min(data[i], data[i + 1], data[i + 2]);
    chroma[p] = Math.max(data[i], data[i + 1], data[i + 2]) - low[p];
    candidate[p] = low[p] < 175 || chroma[p] > 24 ? 1 : 0;
  }
  // Keep the dragon and colored lightning, including detached sparks. Neutral
  // background/floor noise must not become part of the silhouette.
  for (let p = width + 1; p < count - width; p++) {
    if (!candidate[p]) continue;
    let head = 0, tail = 1, colored = 0;
    candidate[p] = 0; queue[0] = p;
    while (head < tail) {
      const q = queue[head++];
      if (chroma[q] > 24) colored++;
      for (const n of neighbors(q)) if (n >= 0 && candidate[n]) {
        candidate[n] = 0; queue[tail++] = n;
      }
    }
    if (tail > 10000 || (tail >= 8 && colored > tail / 2)) {
      for (let i = 0; i < tail; i++) mask[queue[i]] = 1;
    }
  }
  // A separate dark-outline mask protects the body without making the colored
  // atmosphere around the lightning an opaque cutout.
  const body = new Uint8Array(count);
  for (let p = 0; p < count; p++) body[p] = mask[p] && low[p] < 175 ? 1 : 0;
  const bodyVisited = new Uint8Array(count);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width; x++) {
    const p = y * width + x;
    if (body[p] || bodyVisited[p]) continue;
    let head = 0, tail = 1, exterior = false, whiteCore = false;
    bodyVisited[p] = 1; queue[0] = p;
    while (head < tail) {
      const q = queue[head++], qx = q % width, qy = Math.floor(q / width);
      exterior ||= qx === 1 || qx === width - 1 || qy === 1 || qy === height - 2;
      whiteCore ||= low[q] >= 235 && chroma[q] <= 10;
      for (const n of neighbors(q)) if (n >= 0 && !body[n] && !bodyVisited[n]) {
        bodyVisited[n] = 1; queue[tail++] = n;
      }
    }
    if (!exterior && !whiteCore) for (let i = 0; i < tail; i++) body[queue[i]] = 1;
  }
  const visited = new Uint8Array(count), lightning = new Uint8Array(count);
  let protectedInteriorPixels = 0, protectedWhiteLightningPixels = 0;
  const restoredRegions = [];
  // Enclosed gray/white scales are foreground. Genuine limb/wing gaps have a
  // neutral white core; lightning cores instead have a cyan enclosure.
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width; x++) {
    const p = y * width + x;
    if (mask[p] || visited[p]) continue;
    let head = 0, tail = 1, exterior = false, whiteCore = false;
    let boundary = 0, cyanBoundary = 0;
    visited[p] = 1; queue[0] = p;
    while (head < tail) {
      const q = queue[head++], qx = q % width, qy = Math.floor(q / width);
      exterior ||= qx === 1 || qx === width - 1 || qy === 1 || qy === height - 2;
      whiteCore ||= low[q] >= 235 && chroma[q] <= 10;
      for (const n of neighbors(q)) {
        if (n < 0) continue;
        if (mask[n]) {
          boundary++;
          const i = n * 3;
          if (data[i + 1] - data[i] > 20 && data[i + 2] - data[i] > 20) cyanBoundary++;
        } else if (!visited[n]) { visited[n] = 1; queue[tail++] = n; }
      }
    }
    const lightningCore = tail < 50000 && boundary > 0 && cyanBoundary / boundary > 0.5;
    if ((!exterior && !whiteCore) || lightningCore) {
      for (let i = 0; i < tail; i++) {
        mask[queue[i]] = 1;
        if (lightningCore && whiteCore && tail >= 20) lightning[queue[i]] = 1;
      }
      protectedInteriorPixels += tail;
      if (whiteCore) protectedWhiteLightningPixels += tail;
      restoredRegions.push({ pixels: tail, whiteCore, lightningCore });
    }
  }
  // Blend the bright lightning center into its colored atmosphere gradually;
  // a hard core/halo alpha boundary would draw a dark contour around the bolt.
  const coreDistance = new Uint8Array(count);
  coreDistance.fill(255);
  let distanceHead = 0, distanceTail = 0;
  for (let p = 0; p < count; p++) if (lightning[p]) {
    coreDistance[p] = 0; queue[distanceTail++] = p;
  }
  while (distanceHead < distanceTail) {
    const p = queue[distanceHead++];
    if (coreDistance[p] >= 20) continue;
    for (const n of neighbors(p)) if (n >= 0 && coreDistance[n] === 255 && !body[n]) {
      coreDistance[n] = coreDistance[p] + 1; queue[distanceTail++] = n;
    }
  }
  const rgba = Buffer.alloc(count * 4);
  let opaque = 0, partial = 0, maxWhiteRecompositeError = 0;
  let protectedBrightBodyPixels = 0;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width; x++) {
    const p = y * width + x, i = p * 3, j = p * 4;
    const edge = body[p] && neighbors(p).some(n => n >= 0 && !body[n]);
    let alpha = body[p] || lightning[p] ? 255 : 0;
    // Only external edge pixels are unmatted. Enclosed pale scales and white
    // lightning centers retain their original RGB and full opacity.
    if (edge || (!body[p] && !lightning[p])) {
      let reference = -1, darkest = Infinity;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 1 || nx >= width || ny < 1 || ny >= height - 1) continue;
        const q = ny * width + nx;
        if (body[q] && low[q] < darkest) { reference = q; darkest = low[q]; }
      }
      if (reference >= 0) alpha = Math.max(0, Math.min(255, Math.round((245 - low[p]) / (245 - low[reference]) * 255)));
      // Preserve the pale cyan/purple glow and disconnected lightning filaments.
      if (chroma[p] > 8) alpha = Math.max(alpha, Math.min(255,
        Math.ceil(255 * Math.max((255 - low[p]) / 155, chroma[p] / 120)
          * Math.min(1, (chroma[p] - 8) / 16))));
      if (chroma[p] > 8 && coreDistance[p] < 20) alpha = Math.max(alpha,
        Math.round(255 * (1 - coreDistance[p] / 20) ** 2));
      if (alpha) alpha = Math.max(alpha, 255 - low[p]);
    }
    if (!alpha) continue;
    rgba[j + 3] = alpha;
    for (let c = 0; c < 3; c++) {
      rgba[j + c] = alpha === 255 ? data[i + c]
        : Math.max(0, Math.min(255, Math.round((data[i + c] - 255 + alpha) * 255 / alpha)));
      const recomposite = Math.round(rgba[j + c] * alpha / 255 + 255 - alpha);
      maxWhiteRecompositeError = Math.max(maxWhiteRecompositeError, Math.abs(recomposite - data[i + c]));
      if (alpha === 255) assert.equal(rgba[j + c], data[i + c]);
    }
    if (alpha === 255) opaque++; else partial++;
    if (body[p] && !edge && low[p] >= 175 && x < 670 && y > 250 && y < 530) {
      assert.equal(alpha, 255, `Frame ${id}: pale body scale lost`);
      protectedBrightBodyPixels++;
    }
  }
  assert.ok(opaque > 150000, `Frame ${id}: incomplete dragon`);
  assert.ok(protectedBrightBodyPixels > 100, `Frame ${id}: missing pale scales`);
  assert.ok(maxWhiteRecompositeError <= 1, `Frame ${id}: matte RGB mismatch`);
  const bodyPatches = [[545, 400, 8, 8], [550, 420, 8, 8]];
  for (const [x, y, w, h] of bodyPatches) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const p = (y + dy) * width + x + dx;
      assert.equal(rgba[p * 4 + 3], 255, `Frame ${id}: body patch alpha`);
      assert.ok(rgba.subarray(p * 4, p * 4 + 3).equals(data.subarray(p * 3, p * 3 + 3)), `Frame ${id}: body patch RGB`);
    }
  }
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  assert.ok((await sharp(png).ensureAlpha().raw().toBuffer()).equals(rgba));
  await writeFile(`${output}/${id}.png`, png);
  records.push({ frame, file: `${id}.png`, source: originalPath, sourceSha256: hash(original),
    pngSha256: hash(png), rgbaSha256: hash(rgba), opaquePixelsPreserved: opaque,
    partialPixels: partial, protectedInteriorPixels, protectedWhiteLightningPixels,
    protectedBrightBodyPixels, maxVisibleWhiteRecompositeError: maxWhiteRecompositeError,
    opaqueBodyPatches: bodyPatches,
    restoredRegions: restoredRegions.filter(region => region.pixels >= 10) });
  console.log(`Thunder breath ${id}/083: ${opaque} opaque, ${partial} edge/glow, ${protectedBrightBodyPixels} pale body`);
}
await writeFile(`${output}/sequence.json`, JSON.stringify({
  width, height, frames: records.length, order: records.map(r => r.file),
  previewFps: 12, timing: "Preview assumption only: 12 fps; source frame timing was not supplied.",
  method: "Native-size transparent PNG sequence; no crop, resize, translation, synthesis or sharpening. Dark/chromatic silhouettes with enclosed pale scales and cyan-enclosed white lightning cores protected. Neutral exterior and genuine white gaps removed. External two-pixel boundary and pale colored glow have estimated alpha, unmatted against white. Fully opaque RGB is unchanged. Capture border at x=0, y=0 and y=678 cleared in place.",
  limitations: ["Opaque source images do not uniquely determine edge/glow alpha; transparent edges are estimates. Near-neutral exterior glow cannot be distinguished from the backdrop.",
    "Source wing/tail/lightning clipping and pose/position differences remain.",
    "White recomposite error <=1 covers surviving visible pixels; removed background and capture borders are excluded.",
    "Asset preparation only; app integration and deployment are not performed."],
  sources: records,
}, null, 2) + "\n");
