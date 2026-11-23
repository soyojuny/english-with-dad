import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual preparation: builds consume the canonical PNG, never tmp_dragon.
const directory = "tmp_dragon/번개 속성/서있는 장면";
const destination = "assets/dragons/source/adult-thunder";
const columns = 5, rows = 6, margin = 20;
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const frames = [];
let left = Infinity, top = Infinity, right = 0, bottom = 0;

for (let number = 2; number <= 31; number++) {
  const original = `${directory}/서있는 장면 ${String(number).padStart(3, "0")}.png`;
  const bytes = await readFile(original);
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  if (width !== 1204 || height !== 679) throw new Error(`Unexpected source size: ${original}`);
  const count = width * height;
  const candidate = new Uint8Array(count);
  // The character is dark or blue/purple; the source backdrop and floor are neutral.
  for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) {
    const p = y * width + x, i = p * 4;
    const low = Math.min(data[i], data[i + 1], data[i + 2]);
    const high = Math.max(data[i], data[i + 1], data[i + 2]);
    candidate[p] = low < 175 || high - low > 24 ? 1 : 0;
  }
  // Keep only the connected dragon; discard the source border, floor and corner mark.
  const queue = new Int32Array(count);
  let silhouette = [];
  for (let p = 0; p < count; p++) {
    if (!candidate[p]) continue;
    let head = 0, tail = 1;
    candidate[p] = 0; queue[0] = p;
    while (head < tail) {
      const q = queue[head++], x = q % width, y = Math.floor(q / width);
      for (const n of [x ? q - 1 : -1, x < width - 1 ? q + 1 : -1, y ? q - width : -1, y < height - 1 ? q + width : -1]) {
        if (n >= 0 && candidate[n]) { candidate[n] = 0; queue[tail++] = n; }
      }
    }
    if (tail > silhouette.length) silhouette = Array.from(queue.subarray(0, tail));
  }
  if (silhouette.length < 200000) throw new Error(`Incomplete dragon: ${original}`);
  const mask = new Uint8Array(count);
  for (const p of silhouette) mask[p] = 1;
  // Neutral scale highlights can fail the color threshold even though the dark
  // outline encloses them. Restore enclosed regions without a white backdrop core.
  // Real holes between wings/legs or inside the tail retain their white cores.
  const visited = new Uint8Array(count);
  let restoredInteriorPixels = 0;
  for (let p = 0; p < count; p++) {
    if (mask[p] || visited[p]) continue;
    let head = 0, tail = 1, exterior = false, whiteCore = false;
    visited[p] = 1; queue[0] = p;
    while (head < tail) {
      const q = queue[head++], x = q % width, y = Math.floor(q / width), i = q * 4;
      exterior ||= x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const low = Math.min(data[i], data[i + 1], data[i + 2]);
      const high = Math.max(data[i], data[i + 1], data[i + 2]);
      whiteCore ||= low >= 240 && high - low <= 8;
      for (const n of [x ? q - 1 : -1, x < width - 1 ? q + 1 : -1, y ? q - width : -1, y < height - 1 ? q + width : -1]) {
        if (n >= 0 && !mask[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
      }
    }
    if (!exterior && !whiteCore) {
      for (let i = 0; i < tail; i++) mask[queue[i]] = 1;
      restoredInteriorPixels += tail;
    }
  }
  const pixels = Buffer.alloc(data.length);
  let opaque = 0, partial = 0;
  const bounds = [width, height, 0, 0];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const p = y * width + x, i = p * 4;
    let nearest = -1, distance = Infinity;
    // One antialiased pixel outside the silhouette, using nearby opaque outline color.
    if (!mask[p]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = (y + dy) * width + x + dx, d = dx * dx + dy * dy;
      if (mask[q] && d < distance) { nearest = q; distance = d; }
    }
    if (!mask[p] && nearest < 0) continue;
    data.copy(pixels, i, i, i + 4);
    // Only the silhouette boundary is unmatted; all interior RGB remains native.
    const edge = !mask[p] || !mask[p - 1] || !mask[p + 1] || !mask[p - width] || !mask[p + width];
    if (edge) {
      {
        let darkest = Infinity;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          const q = (y + dy) * width + x + dx;
          const value = data[q * 4] + data[q * 4 + 1] + data[q * 4 + 2];
          if (q >= 0 && q < count && mask[q] && value < darkest) { nearest = q; darkest = value; }
        }
      }
      if (nearest >= 0) {
        const reference = nearest * 4;
        const foreground = (data[reference] + data[reference + 1] + data[reference + 2]) / 3;
        const observed = (data[i] + data[i + 1] + data[i + 2]) / 3;
        const alpha = Math.max(0, Math.min(255, Math.round((245 - observed) / (245 - foreground) * 255)));
        if (alpha < 255) {
          pixels[i + 3] = alpha;
          for (let c = 0; c < 3; c++) pixels[i + c] = alpha ? Math.max(0, Math.min(255, Math.round((data[i + c] - 245 * (1 - alpha / 255)) * 255 / alpha))) : 0;
        }
      }
    }
    if (!pixels[i + 3]) continue;
    if (pixels[i + 3] === 255) {
      if (!pixels.subarray(i, i + 3).equals(data.subarray(i, i + 3))) throw new Error("Opaque RGB changed");
      opaque++;
    } else partial++;
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y);
  }
  left = Math.min(left, bounds[0]); top = Math.min(top, bounds[1]);
  right = Math.max(right, bounds[2]); bottom = Math.max(bottom, bounds[3]);
  const opaqueSourcePatches = [];
  for (const [x, y, patchWidth, patchHeight] of [[735, 190, 25, 25], [650, 400, 25, 25], [430, 440, 25, 25], [781, 276, 1, 1], [793, 298, 1, 1]]) {
    const patch = Buffer.alloc(patchWidth * patchHeight * 4);
    for (let py = 0; py < patchHeight; py++) {
      const offset = ((y + py) * width + x) * 4;
      data.copy(patch, py * patchWidth * 4, offset, offset + patchWidth * 4);
      if (!pixels.subarray(offset, offset + patchWidth * 4).equals(data.subarray(offset, offset + patchWidth * 4))) throw new Error(`Source patch changed: ${number}, ${x}, ${y}`);
    }
    opaqueSourcePatches.push({ sourceRect: [x, y, patchWidth, patchHeight], rgbaSha256: hash(patch) });
  }
  frames.push({ pixels, original, sha256: hash(bytes), bounds, opaque, partial, restoredInteriorPixels, opaqueSourcePatches });
}

const cellWidth = right - left + 1 + margin * 2, cellHeight = bottom - top + 1 + margin * 2;
const sheetWidth = cellWidth * columns, sheetHeight = cellHeight * rows;
const sheet = Buffer.alloc(sheetWidth * sheetHeight * 4);
const records = [];
for (const [frame, entry] of frames.entries()) {
  const x = frame % columns * cellWidth, y = Math.floor(frame / columns) * cellHeight;
  for (let py = top; py <= bottom; py++) {
    const start = (py * 1204 + left) * 4;
    entry.pixels.copy(sheet, ((y + margin + py - top) * sheetWidth + x + margin) * 4, start, start + (right - left + 1) * 4);
  }
  records.push({ frame, original: entry.original, sha256: entry.sha256, bounds: entry.bounds, opaquePixels: entry.opaque, partialPixels: entry.partial, restoredInteriorPixels: entry.restoredInteriorPixels, opaqueSourcePatches: entry.opaqueSourcePatches });
}
await mkdir(destination, { recursive: true });
await sharp(sheet, { raw: { width: sheetWidth, height: sheetHeight, channels: 4 } }).png().toFile(`${destination}/stand.png`);
await writeFile(`${destination}/stand.json`, JSON.stringify({
  columns, rows, frames: frames.length, frameMs: 100, cellWidth, cellHeight, margin,
  sourceCrop: [left, top, right - left + 1, bottom - top + 1],
  processing: "Native-size integer crop and placement; largest dark/chromatic connected silhouette with enclosed neutral highlights restored when no white background core is present; neutral background, floor and corner mark removed; boundary-only matte inversion against estimated RGB 245. No regeneration, resizing or interior RGB changes.",
  limitations: "Source background is opaque and uneven; alpha and boundary color are estimates. Original pose differences remain.",
  decodedRgbaSha256: hash(sheet), sources: records,
}, null, 2) + "\n");
console.log(JSON.stringify({ cellWidth, cellHeight, sheetWidth, sheetHeight, sourceCrop: [left, top, right, bottom] }));
