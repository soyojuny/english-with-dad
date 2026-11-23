import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Manual preparation: builds consume the canonical PNG, never tmp_dragon.
const moving = process.argv.includes("--move");
const motion = moving ? "날아가는 장면" : "날아 오르는 장면";
const directory = `tmp_dragon/번개 속성/${motion}`;
const destination = `assets/dragons/source/adult-thunder/${moving ? "move" : "flight"}`;
const selected = moving
  ? [1, 4, 7, 10, 13, 16, 19, 22, 25, 27, 30, 33, 36, 39, 41, 43, 45, 47]
  : [1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32, 33, 35, 37, 39, 41, 43, 44];
await mkdir(destination, { recursive: true });
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const frames = [];


for (const number of selected) {
  const original = `${directory}/${motion} ${String(number).padStart(3, "0")}.png`;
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
  if (silhouette.length < 100000) throw new Error(`Incomplete dragon: ${original}`);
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
  const name = String(number).padStart(3, "0");
  await sharp(pixels, { raw: { width, height, channels: 4 } }).png().toFile(`${destination}/${name}.png`);
  const decoded = await sharp(`${destination}/${name}.png`).ensureAlpha().raw().toBuffer();
  if (!decoded.equals(pixels)) throw new Error(`PNG mismatch: ${number}`);
  frames.push({ number, original, sha256: hash(bytes), bounds, opaque, partial, restoredInteriorPixels, rgbaSha256: hash(pixels) });
}
const allSources = [];
for (let number = 1; number <= (moving ? 47 : 77); number++) {
  const original = `${directory}/${motion} ${String(number).padStart(3, "0")}.png`;
  allSources.push({ number, original, sha256: hash(await readFile(original)), selected: selected.includes(number) });
}
if (!moving && allSources[56].sha256 !== allSources[57].sha256) throw new Error("Expected duplicate 057/058 changed");
await writeFile(`${destination}/sequence.json`, JSON.stringify({
  width: 1204, height: 679, fps: 12,
  ...(moving ? {
    transition: selected.filter(number => number <= 25),
    loop: selected.filter(number => number >= 27),
    return: selected.filter(number => number <= 25).reverse(),
  } : {
    takeoff: selected.filter(number => number <= 32),
    hover: [33, 35, 37, 39, 41, 43, 44, 43, 41, 39, 37, 35],
    landing: selected.filter(number => number <= 32).reverse(),
    excluded: { similarOpening: [2, 3, 5], unusedHover: [29, 31, 34, 36, 38, 40, 42, 45, 46, 47, 48], repeatedWingbeatsRange: [49, 77], exactDuplicates: [[57, 58]] },
  }),
  processing: "Native-resolution frames, no resizing or repositioning; same connected silhouette and enclosed-highlight protection as thunder standing; boundary-only matte estimation against RGB 245. Fully opaque RGB unchanged; PNG RGBA roundtrip verified.",
  limitations: "Opaque white source has estimated alpha at edges. Original pose and scale differences remain. Tall raised wings already clipped by the source canvas remain clipped.",
  frames, allSources,
}, null, 2) + "\n");
console.log(`Prepared ${frames.length} flight frames`);
