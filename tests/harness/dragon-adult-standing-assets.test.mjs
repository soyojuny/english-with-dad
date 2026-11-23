import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('불 성체 서기 28개 칸은 잘림 없는 투명 여백·닫힌 틈·몸체를 유지한다', async () => {
  // Given
  const png = await sharp('assets/dragons/source/adult-fire/standing.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const meta = JSON.parse(await readFile('assets/dragons/source/adult-fire/standing.json', 'utf8'));
  // When
  const alpha = (frame, x, y) => png.data[((Math.floor(frame / 4) * 640 + y) * png.info.width + frame % 4 * 800 + x) * 4 + 3];
  // Then
  assert.deepEqual([png.info.width, png.info.height], [3200, 4480]);
  assert.equal(meta.sources.length, 28);
  assert.equal(createHash('sha256').update(png.data).digest('hex'), meta.rgbaSha256);
  for (let frame = 0; frame < 28; frame++) {
    for (let x = 0; x < 800; x++) { assert.equal(alpha(frame, x, 0), 0); assert.equal(alpha(frame, x, 639), 0); }
    for (let y = 0; y < 640; y++) { assert.equal(alpha(frame, 0, y), 0); assert.equal(alpha(frame, 799, y), 0); }
    assert.equal(alpha(frame, 200, 180), 255, `frame ${frame + 1}: wing`);
    assert.equal(alpha(frame, 620, 350), 255, `frame ${frame + 1}: chest`);
    assert.equal(alpha(frame, 0, 400), 0, `frame ${frame + 1}: exterior`);
    assert.equal(alpha(frame, 150, 400), 0, `frame ${frame + 1}: tail loop`);
  }
});

test('불 성체 서기 WebP는 PNG의 해상도·알파·보이는 RGB를 보존한다', async () => {
  // Given
  const png = await sharp('assets/dragons/source/adult-fire/standing.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // When
  const webp = await sharp('public/assets/dragons/adult-fire/standing.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Then
  assert.deepEqual([webp.info.width, webp.info.height], [3200, 4480]);
  for (let i = 0; i < png.data.length; i += 4) {
    assert.equal(webp.data[i + 3], png.data[i + 3]);
    if (png.data[i + 3]) {
      assert.equal(webp.data[i], png.data[i]);
      assert.equal(webp.data[i + 1], png.data[i + 1]);
      assert.equal(webp.data[i + 2], png.data[i + 2]);
    }
  }
});
