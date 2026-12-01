import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

const source = "assets/dragons/source/adult-fire/tail-attack";
const output = "public/assets/dragons/adult-fire/tail-attack";

test("불 성체 꼬리 공격 배포 WebP 62장은 PNG의 크기와 보이는 픽셀을 유지한다", async () => {
  // Given
  const frames = Array.from({ length: 62 }, (_, i) => String(i + 1).padStart(3, "0"));
  for (const frame of frames) {
    // When
    const [png, webp] = await Promise.all([
      sharp(`${source}/${frame}.png`).raw().toBuffer({ resolveWithObject: true }),
      sharp(`${output}/${frame}.webp`).raw().toBuffer({ resolveWithObject: true }),
    ]);
    // Then
    assert.deepEqual([png.info.width, png.info.height, png.info.channels], [1204, 679, 4]);
    assert.deepEqual(webp.info, png.info);
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i + 3] === 0) webp.data.fill(0, i, i + 3);
    }
    assert.ok(webp.data.equals(png.data), frame);
  }
});

test("불 성체 꼬리 공격의 뒷날개와 몸이 가려져도 원래 색과 불투명도를 유지한다", async () => {
  // Given: sample points from the original wing, leg, and shaded body artwork.
  const patches = [
    ["001", 500, 250, [68, 64, 67]],
    ["001", 495, 489, [46, 44, 44]],
    ["042", 655, 110, [108, 45, 21]],
    ["042", 710, 210, [165, 75, 31]],
    ["062", 520, 253, [71, 68, 69]],
    ["062", 474, 520, [52, 47, 46]],
  ];
  const frames = [...new Set(patches.map(([frame]) => frame))];

  // When
  const images = new Map(await Promise.all(frames.map(async frame => [frame,
    await sharp(`${source}/${frame}.png`).raw().toBuffer({ resolveWithObject: true })
  ])));

  // Then
  for (const [frame, x, y, rgb] of patches) {
    const { data, info } = images.get(frame);
    assert.deepEqual([info.width, info.height, info.channels], [1204, 679, 4]);
    const offset = (y * info.width + x) * info.channels;
    assert.deepEqual([...data.subarray(offset, offset + 4)], [...rgb, 255], `${frame} at ${x},${y}`);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      assert.equal(data[((y + dy) * info.width + x + dx) * 4 + 3], 255, `${frame} around ${x},${y}`);
    }
  }
  const final = images.get("062").data;
  const smoke = final[(251 * 1204 + 1035) * 4 + 3];
  assert.ok(smoke > 0 && smoke < 255);
  assert.equal(final[3], 0);
});
