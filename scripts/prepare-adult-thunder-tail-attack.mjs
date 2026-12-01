import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const source = "tmp_dragon/번개 속성/꼬리 공격";
const output = "assets/dragons/source/adult-thunder/tail-attack";
const width = 1204, height = 679, size = width * height;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

// Exclude the capture border and the bottom-center player control.
function inside(x, y) {
  return x >= 6 && x < width - 1 && y >= 2 && y < height - 2
    && !(y >= 648 && x >= 575 && x <= 628);
}

function separate(data) {
  const low = new Uint8Array(size), high = new Uint8Array(size);
  const blue = new Uint8Array(size), body = new Uint8Array(size);
  const allowed = new Uint8Array(size), matte = new Uint8Array(height);
  const queue = new Int32Array(size);
  const neighbors = p => [p - 1, p + 1, p - width, p + width];
  for (let y = 2; y < height - 2; y++) {
    const samples = [];
    for (let x = 6; x < width - 1; x++) {
      if (!inside(x, y)) continue;
      const p = y * width + x, i = p * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      low[p] = Math.min(r, g, b);
      high[p] = Math.max(r, g, b);
      blue[p] = Math.max(0, b - low[p]);
      allowed[p] = 1;
      body[p] = low[p] < 165 ? 1 : 0;
      if (high[p] - low[p] <= 5 && low[p] > 180) samples.push(low[p]);
    }
    samples.sort((a, b) => a - b);
    matte[y] = samples[Math.floor(samples.length * 0.55)] ?? (matte[y - 1] || 220);
  }

  // Enclosed shading and light scales belong to the dragon. Openings with
  // background-colored centers stay transparent.
  const visited = new Uint8Array(size);
  for (let p = 0; p < size; p++) {
    if (!allowed[p] || body[p] || visited[p]) continue;
    let head = 0, tail = 1, exterior = false, background = false;
    visited[p] = 1;
    queue[0] = p;
    while (head < tail) {
      const q = queue[head++];
      background ||= high[q] - low[q] <= 8 && low[q] >= matte[Math.floor(q / width)] - 8;
      for (const next of neighbors(q)) {
        if (!allowed[next]) exterior = true;
        else if (!body[next] && !visited[next]) {
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }
    if (!exterior && !background) for (let i = 0; i < tail; i++) body[queue[i]] = 1;
  }

  // Bright centers become opaque when they are surrounded by the colored
  // effect. This also retains white sparks and lightning crossing the body.
  const boltDistance = new Uint8Array(size).fill(255);
  let head = 0, tail = 0;
  for (let p = 0; p < size; p++) {
    if (allowed[p] && !body[p] && blue[p] >= 24) {
      boltDistance[p] = 0;
      queue[tail++] = p;
    }
  }
  while (head < tail) {
    const p = queue[head++];
    if (boltDistance[p] >= 24) continue;
    for (const next of neighbors(p)) if (allowed[next] && !body[next] && boltDistance[next] === 255) {
      boltDistance[next] = boltDistance[p] + 1;
      queue[tail++] = next;
    }
  }

  // Bright scales and lightning reflected by the body can exceed the dark
  // silhouette threshold. Restore them only when solid body surrounds them.
  const restored = new Uint8Array(size);
  const axes = [1, width, width - 1, width + 1];
  const distanceToBody = (p, step) => {
    for (let distance = 1; distance <= 22; distance++) {
      const next = p + distance * step;
      if (!allowed[next]) break;
      if (body[next] && body[next + step] && body[next + 2 * step]) return distance;
    }
    return Infinity;
  };
  for (let p = 0; p < size; p++) {
    if (!allowed[p] || body[p]) continue;
    const backdrop = matte[Math.floor(p / width)];
    const chroma = high[p] - low[p];
    const shaded = backdrop - low[p] >= 21 && chroma >= 7;
    const coloredHighlight = chroma >= 12 && (shaded || blue[p] >= 22);
    const brightBolt = low[p] >= backdrop + 16 && boltDistance[p] <= 12;
    if (!shaded && !coloredHighlight && !brightBolt) continue;
    let enclosingAxes = 0, shortestSpan = Infinity;
    for (const step of axes) {
      const span = distanceToBody(p, step) + distanceToBody(p, -step);
      if (span <= 38) enclosingAxes++;
      shortestSpan = Math.min(shortestSpan, span);
    }
    if ((coloredHighlight && (enclosingAxes >= 2 || shortestSpan <= 9))
      || (enclosingAxes >= 2 && ((shaded && shortestSpan <= 13) || (brightBolt && shortestSpan <= 14)))) {
      restored[p] = 1;
    }
  }

  const rgba = Buffer.alloc(size * 4);
  let opaque = 0, translucent = 0;
  for (let p = 0; p < size; p++) {
    if (!allowed[p]) continue;
    const backdrop = matte[Math.floor(p / width)];
    const solidBody = body[p] || restored[p];
    let alpha = solidBody ? 1 : 0;
    let whiteCore = false;
    if (!solidBody) {
      const proximity = Math.max(0, 1 - (boltDistance[p] / 24) ** 2);
      const nearBody = neighbors(p).some(next => body[next]);
      const shadow = nearBody ? Math.max(0, (backdrop - low[p] - 10) / (backdrop - 60)) : 0;
      const glow = Math.min(1, Math.max(0, (blue[p] - 6) / 80)) * Math.min(1, blue[p] / 18);
      const light = proximity * Math.min(1, Math.max(0, (low[p] - 225) / 24)) ** 2;
      alpha = Math.max(shadow, glow, light);
      whiteCore = light > Math.max(shadow, glow);
    }
    const opacity = Math.min(255, Math.ceil(alpha * 255));
    if (!opacity) continue;
    rgba[p * 4 + 3] = opacity;
    for (let channel = 0; channel < 3; channel++) {
      const value = data[p * 3 + channel];
      rgba[p * 4 + channel] = opacity === 255 || whiteCore ? value
        : Math.max(0, Math.min(255, Math.round(backdrop + (value - backdrop) * 255 / opacity)));
    }
    if (opacity === 255) opaque++;
    else translucent++;
  }
  assert.ok(opaque > 90_000 && opaque < 500_000, "Unexpected silhouette size");
  return { rgba, opaque, translucent };
}

await mkdir(output, { recursive: true });
const frames = [];
for (let frame = 1; frame <= 55; frame++) {
  const id = String(frame).padStart(3, "0");
  const originalFile = `${source}/꼬리공격 ${id}.png`;
  const original = await readFile(originalFile);
  const { data, info } = await sharp(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3]);
  const { rgba, opaque, translucent } = separate(data);
  for (let p = 0; p < size; p++) {
    if (rgba[p * 4 + 3] === 255) {
      for (let c = 0; c < 3; c++) assert.equal(rgba[p * 4 + c], data[p * 3 + c]);
    }
  }
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  assert.ok((await sharp(png).raw().toBuffer()).equals(rgba));
  await writeFile(`${output}/${id}.png`, png);
  frames.push({ file: `${id}.png`, originalFile, originalSha256: hash(original), rgbaSha256: hash(rgba), opaque, translucent });
}
await writeFile(`${output}/sequence.json`, JSON.stringify({ width, height, frames }, null, 2) + "\n");
console.log(`Prepared ${frames.length} native-size transparent tail attack frames.`);
