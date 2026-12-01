import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const base = 'assets/dragons/source/adult-thunder/tail-attack';
const webpBase = 'public/assets/dragons/adult-thunder/tail-attack';

test('번개 성체 꼬리 공격 55장은 원본 크기와 보이는 픽셀을 무손실로 유지한다', async () => {
  // Given
  const manifest = JSON.parse(await readFile(`${base}/sequence.json`, 'utf8'));
  const ids = Array.from({ length: 55 }, (_, frame) => String(frame + 1).padStart(3, '0'));
  assert.deepEqual(manifest.frames.map(frame => frame.file), ids.map(id => `${id}.png`));
  for (const [index, id] of ids.entries()) {
    // When
    const png = await sharp(`${base}/${id}.png`).raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(`${webpBase}/${id}.webp`).raw().toBuffer({ resolveWithObject: true });

    // Then
    assert.deepEqual([png.info.width, png.info.height, png.info.channels], [1204, 679, 4], id);
    assert.deepEqual(webp.info, png.info, id);
    assert.equal(createHash('sha256').update(png.data).digest('hex'), manifest.frames[index].rgbaSha256, id);
    for (let i = 0; i < png.data.length; i += 4) {
      assert.equal(webp.data[i + 3], png.data[i + 3], `alpha ${id}:${i}`);
      if (png.data[i + 3] > 0) {
        for (let channel = 0; channel < 3; channel++) {
          assert.equal(webp.data[i + channel], png.data[i + channel], `RGB ${id}:${i + channel}`);
        }
      }
    }
    for (let y = 0; y < 679; y++) assert.equal(png.data[(y * 1204 + 3) * 4 + 3], 0, id);
  }
});

test('번개에 밝아진 날개·꼬리·다리와 밝은 가슴 비늘은 불투명하고 실제 틈은 투명하다', async () => {
  // Given: RGB and coordinates sampled from the original artwork at the missing body pixels.
  const patches = [
    ['001', 689, 341, [195, 195, 220]],
    ['009', 452, 186, [232, 252, 255]],
    ['020', 745, 534, [196, 200, 236]],
    ['022', 629, 571, [212, 217, 239]],
    ['031', 732, 568, [191, 191, 217]],
    ['055', 779, 303, [193, 210, 219]],
  ];
  const gaps = [
    ['001', 290, 488],
    ['001', 670, 260],
    ['017', 380, 370],
    ['034', 738, 280],
    ['055', 315, 495],
  ];
  const ids = new Set([...patches, ...gaps].map(([id]) => id));

  // When
  const images = new Map(await Promise.all([...ids].map(async id => [id, await sharp(`${base}/${id}.png`).raw().toBuffer()])));

  // Then
  for (const [id, x, y, rgb] of patches) {
    const pixels = images.get(id);
    const offset = (y * 1204 + x) * 4;
    assert.deepEqual([...pixels.subarray(offset, offset + 4)], [...rgb, 255], id);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      assert.equal(pixels[((y + dy) * 1204 + x + dx) * 4 + 3], 255, id);
    }
  }
  for (const [id, x, y] of gaps) {
    assert.equal(images.get(id)[(y * 1204 + x) * 4 + 3], 0, id);
  }
});
