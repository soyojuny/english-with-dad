import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const source = "tmp_dragon/불 속성/꼬리공격";
const output = "assets/dragons/source/adult-fire/tail-attack";
const width = 1204, height = 679;
const count = width * height;
const sha256 = data => createHash("sha256").update(data).digest("hex");
const ramp = (low, high, value) => Math.max(0, Math.min(1, (value - low) / (high - low)));
const sources = (await readdir(source)).filter(name => /^꼬리공격 \d{3}\.png$/.test(name)).sort();
const fileName = frame => `${String(frame).padStart(3, "0")}.png`;
assert.deepEqual(sources, Array.from({ length: 62 }, (_, i) => `꼬리공격 ${fileName(i + 1)}`));

// Broad guides for the near wing, far wing, and body/legs in 320×180 review coordinates.
// They constrain the solid-body matte while the figure turns through smoke and fire.
const bodyGuides = [
  [1, 76, 61, 60, 34, 138, 64, 26, 23, 134, 119, 67, 49],
  [13, 77, 60, 65, 34, 151, 64, 30, 23, 137, 119, 66, 49],
  [19, 85, 54, 70, 34, 167, 64, 32, 25, 140, 118, 67, 50],
  [25, 78, 69, 62, 39, 139, 65, 42, 23, 124, 117, 67, 53],
  [28, 129, 64, 37, 49, 171, 52, 32, 39, 136, 116, 54, 51],
  [31, 183, 56, 37, 53, 119, 61, 37, 48, 135, 110, 57, 55],
  [34, 230, 49, 63, 49, 110, 49, 56, 44, 146, 105, 59, 55],
  [37, 221, 43, 78, 47, 58, 40, 65, 46, 128, 95, 55, 62],
  [40, 222, 42, 69, 47, 113, 38, 54, 42, 150, 103, 61, 64],
  [43, 210, 48, 77, 51, 130, 40, 37, 40, 145, 104, 58, 65],
  [46, 76, 40, 65, 39, 187, 51, 38, 35, 146, 108, 63, 63],
  [49, 61, 52, 69, 42, 140, 65, 29, 29, 130, 117, 62, 52],
  [55, 65, 50, 70, 40, 135, 63, 28, 26, 128, 119, 66, 49],
  [62, 75, 60, 65, 37, 137, 64, 27, 24, 130, 119, 68, 50],
];

function bodyGuide(frame) {
  const next = bodyGuides.findIndex(([number]) => number >= frame);
  const right = bodyGuides[next], left = bodyGuides[Math.max(0, next - 1)];
  const weight = left === right ? 0 : (frame - left[0]) / (right[0] - left[0]);
  const guide = right.slice(1).map((value, i) => left[i + 1] * (1 - weight) + value * weight);
  return Array.from({ length: 3 }, (_, i) => {
    const [x, y, rx, ry] = guide.slice(i * 4, i * 4 + 4);
    return [x * width / 320, y * height / 180, rx * width / 320, ry * height / 180];
  });
}

function clearCaptureTooltip(rgb) {
  // The first frame and 039 lack the "이동" overlay. Detect its white text.
  if (rgb[(657 * width + 600) * 3] < 200) return false;
  const at = (x, y, channel) => rgb[(y * width + x) * 3 + channel];
  for (let y = 647; y <= 676; y++) {
    const inset = Number(y === 647 || y === 676);
    for (let x = 582 + inset; x <= 623 - inset; x++) {
      // Match the surrounding glow on all four sides of the obscured area.
      const u = (x - 581) / 43, v = (y - 646) / 31;
      for (let c = 0; c < 3; c++) {
        const horizontal = at(581, y, c) * (1 - u) + at(624, y, c) * u;
        const vertical = at(x, 646, c) * (1 - v) + at(x, 677, c) * v;
        const corners = (at(581, 646, c) * (1 - u) + at(624, 646, c) * u) * (1 - v)
          + (at(581, 677, c) * (1 - u) + at(624, 677, c) * u) * v;
        rgb[(y * width + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(horizontal + vertical - corners)));
      }
    }
  }
  return true;
}

function extractAlpha(rgb, frame) {
  const stride = width + 1;
  const ink = new Uint32Array(stride * (height + 1));
  const color = new Uint32Array(ink.length);
  const lit = new Uint32Array(ink.length);
  const guide = bodyGuide(frame);
  for (let y = 0; y < height; y++) {
    let textureRow = 0, colorRow = 0, litRow = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const red = rgb[i], green = rgb[i + 1], blue = rgb[i + 2];
      const right = x + 2 < width ? rgb[i + 7] : green;
      const below = y + 2 < height ? rgb[i + width * 6 + 1] : green;
      const difference = Math.max(Math.abs(green - right), Math.abs(green - below));
      // Moderate, repeated contrast identifies scales and wing membranes.
      // Exclude isolated spark gradients and saturated fire from this estimate.
      if (green >= 19 && red < 165 && difference >= 4 && difference <= 25
        && (red - blue >= 12 || difference >= 8)) textureRow++;
      if (red >= 25 && red < 190 && blue >= red * 0.3 && blue <= red * 0.8) colorRow++;
      if (green >= 15 || (red >= 25 && red - blue >= 13 && green >= 7)) litRow++;
      ink[(y + 1) * stride + x + 1] = ink[y * stride + x + 1] + textureRow;
      color[(y + 1) * stride + x + 1] = color[y * stride + x + 1] + colorRow;
      lit[(y + 1) * stride + x + 1] = lit[y * stride + x + 1] + litRow;
    }
  }

  const rgba = Buffer.alloc(count * 4);
  let opaquePixels = 0, maxBlackRecompositeError = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 3; x < width - 1; x++) {
      const p = y * width + x;
      const i = p * 3, j = p * 4;
      const peak = Math.max(rgb[i], rgb[i + 1], rgb[i + 2]);
      const coverage = (table, radius = 9) => {
        const left = Math.max(3, x - radius), right = Math.min(width - 1, x + radius + 1);
        const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
        return (table[bottom * stride + right] - table[bottom * stride + left]
          - table[top * stride + right] + table[top * stride + left]) / ((right - left) * (bottom - top));
      };
      const proximity = ([cx, cy, rx, ry]) => 1 - ramp(0.82, 1.22, ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
      const surroundingLight = coverage(lit);
      const pigment = ramp(0.09, 0.32, coverage(color));
      const texture = ramp(0.06, 0.22, coverage(ink));
      // Diffuse light beneath the tail can fall within the body guide. Require
      // nearby detail or muted pigment there before treating the region as solid.
      const surface = Math.max(ramp(0.022, 0.083, coverage(ink, 19)), ramp(0.045, 0.24, coverage(color, 19)));
      const nearbyBody = Math.max(proximity(guide[0]), proximity(guide[1]), proximity(guide[2]) * surface);
      const warmShade = ramp(9, 22, rgb[i] - rgb[i + 2]) * ramp(6, 13, rgb[i + 1]);
      // Solid interior is determined by its neighborhood. Dark scale seams and
      // gray wing membranes must not become transparent just because they lack pigment.
      const solid = nearbyBody * Math.max(
        ramp(0.52, 0.81, surroundingLight) * Math.max(warmShade, ramp(9, 23, rgb[i + 1])),
        ramp(0.82, 0.95, surroundingLight)
      );
      const low = Math.min(rgb[i], rgb[i + 1], rgb[i + 2]);
      const neutral = peak ? low / peak : 0;
      // Highly saturated glow and uncolored smoke stay soft even near a textured silhouette.
      const glow = (1 - ramp(0.10, 0.36, neutral)) * ramp(20, 65, peak) * (1 - pigment);
      const smoke = ramp(0.78, 0.98, neutral) * (1 - pigment);
      const body = Math.max(pigment, texture) * (1 - Math.max(glow, smoke * 0.6));
      const effectAlpha = Math.min(255, peak * (1 + 1.5 * neutral ** 2));
      const interiorAlpha = body * 255 * ramp(4, 29, peak);
      const alpha = Math.round(Math.max(effectAlpha, interiorAlpha, solid * 255));
      if (!alpha) continue;
      rgba[j + 3] = alpha;
      if (alpha === 255) opaquePixels++;
      for (let c = 0; c < 3; c++) {
        rgba[j + c] = Math.round(rgb[i + c] * 255 / alpha);
        const recomposited = Math.round(rgba[j + c] * alpha / 255);
        maxBlackRecompositeError = Math.max(maxBlackRecompositeError, Math.abs(recomposited - rgb[i + c]));
      }
    }
  }
  assert.equal(maxBlackRecompositeError, 0);
  return { rgba, opaquePixels };
}

const records = [];
await mkdir(output, { recursive: true });
for (const [index, name] of sources.entries()) {
  const original = await readFile(`${source}/${name}`);
  const { data, info } = await sharp(original).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3], name);
  // Zero the capture's fixed side bars before estimating the surrounding texture.
  for (let y = 0; y < height; y++) {
    data.fill(0, y * width * 3, (y * width + 3) * 3);
    data.fill(0, (y * width + width - 1) * 3, (y + 1) * width * 3);
  }
  const tooltipRemoved = clearCaptureTooltip(data);
  const { rgba, opaquePixels } = extractAlpha(data, index + 1);
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png({ adaptiveFiltering: true }).toBuffer();
  assert.ok((await sharp(png).raw().toBuffer()).equals(rgba), name);
  const file = fileName(index + 1);
  await writeFile(`${output}/${file}`, png);
  records.push({ file, source: name, sourceSha256: sha256(original), pngSha256: sha256(png), opaquePixels, tooltipRemoved });
}

await writeFile(`${output}/sequence.json`, JSON.stringify({
  width,
  height,
  frames: records.length,
  fps: 16,
  timing: "Suggested preview timing; the source has no frame-rate metadata.",
  source,
  order: records.map(record => record.file),
  method: "Full-size lossless PNG. Tracked wing/body guides and neighborhood coverage protect solid dark scales and gray membranes while estimating fire and smoke alpha. Fixed capture sidebars are cleared and the Move tooltip is locally reconstructed where present. Outside these regions, opaque pixels retain the original RGB and all pixels recompose exactly against the original black backdrop.",
  limitations: "Edge, smoke, and flame opacity are estimates from flattened RGB. The source's star mark and artwork already clipped by the source canvas remain.",
  sources: records
}, null, 2) + "\n");
console.log(`Prepared and verified ${records.length} native-size transparent tail attack frames.`);
