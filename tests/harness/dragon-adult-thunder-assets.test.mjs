import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";

test("밝은 가슴·어깨 비늘을 배경으로 오인해 투명 구멍을 만들지 않는다", async () => {
  // Given: manually checked interior highlights in native images 002, 012, 015 and 031.
  const highlights = [[0, 771, 260], [0, 781, 276], [0, 793, 298], [0, 708, 343], [0, 723, 386], [10, 710, 351], [13, 709, 348], [29, 790, 311], [29, 790, 312]];
  // When
  const { data, info } = await sharp("assets/dragons/source/adult-thunder/stand.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Then: these are scales within the dark outline, not background or antialiasing.
  for (const [frame, x, y] of highlights) {
    const offset = ((Math.floor(frame / 5) * 644 + y - 41 + 20) * info.width + frame % 5 * 762 + x - 149 + 20) * 4;
    assert.equal(data[offset + 3], 255, `opaque scale in frame ${frame} at source (${x}, ${y})`);
  }
});

test("번개 성체는 원본 30자세의 얼굴·몸체 색과 투명 여백을 보존한다", async () => {
  // Given: native source patch hashes recorded before extraction; no source folder required.
  const record = JSON.parse(await readFile("assets/dragons/source/adult-thunder/stand.json", "utf8"));
  // When
  const { data, info } = await sharp("assets/dragons/source/adult-thunder/stand.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Then: exclude the unrelated fire flight image and keep the native resolution.
  assert.deepEqual([info.width, info.height], [3810, 3864]);
  assert.equal(record.sources.length, 30);
  assert.match(record.sources[0].original, /002\.png$/);
  assert.match(record.sources.at(-1).original, /031\.png$/);
  for (const source of record.sources) {
    const cellX = source.frame % 5 * 762, cellY = Math.floor(source.frame / 5) * 644;
    for (const rect of [[781, 276, 1, 1], [793, 298, 1, 1]]) {
      assert.ok(source.opaqueSourcePatches.some(patch => JSON.stringify(patch.sourceRect) === JSON.stringify(rect)), `chest highlight reference in frame ${source.frame}`);
    }
    for (const patch of source.opaqueSourcePatches) {
      const [sx, sy, width, height] = patch.sourceRect;
      const x = cellX + sx - record.sourceCrop[0] + record.margin;
      const y = cellY + sy - record.sourceCrop[1] + record.margin;
      const actual = Buffer.alloc(width * height * 4);
      for (let py = 0; py < height; py++) {
        const offset = ((y + py) * info.width + x) * 4;
        data.copy(actual, py * width * 4, offset, offset + width * 4);
      }
      assert.equal(createHash("sha256").update(actual).digest("hex"), patch.rgbaSha256, `native patch in frame ${source.frame}`);
    }
    for (let y = 0; y < 644; y++) for (let x = 0; x < 762; x++) {
      if (x < 20 || x >= 742 || y < 20 || y >= 624) {
        assert.equal(data[((cellY + y) * info.width + cellX + x) * 4 + 3], 0, `margin in frame ${source.frame}`);
      }
    }
    // Known empty regions within the tail loop and between the legs must be transparent.
    for (const [sx, sy] of [[290, 500], [560, 600], [950, 570]]) {
      const x = sx - record.sourceCrop[0] + record.margin;
      const y = sy - record.sourceCrop[1] + record.margin;
      if (x >= 0 && x < 762 && y >= 0 && y < 644) assert.equal(data[((cellY + y) * info.width + cellX + x) * 4 + 3], 0);
    }
  }
});

test("번개 성체 배포 시트는 PNG의 알파와 보이는 RGB를 무손실로 보존한다", async () => {
  // Given
  const png = await sharp("assets/dragons/source/adult-thunder/stand.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // When
  const webp = await sharp("public/assets/dragons/adult-thunder/stand.webp").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Then
  assert.deepEqual([webp.info.width, webp.info.height], [png.info.width, png.info.height]);
  let differences = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i + 3] !== webp.data[i + 3]) differences++;
    if (png.data[i + 3] && !png.data.subarray(i, i + 3).equals(webp.data.subarray(i, i + 3))) differences++;
  }
  assert.equal(differences, 0);
});
