import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('불 성체 브레스 76개 WebP는 PNG의 원본 해상도·알파·보이는 RGB를 보존한다', async () => {
  // Given
  const manifest = JSON.parse(await readFile('assets/dragons/source/adult-fire/breath/sequence.json', 'utf8'));
  assert.equal(manifest.sources.length, 76);
  // When
  for (const frame of manifest.sources) {
    const source = await readFile(`assets/dragons/source/adult-fire/breath/${frame.file}`);
    const png = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(`public/assets/dragons/adult-fire/breath/${frame.file.replace('.png', '.webp')}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // Then
    assert.equal(createHash('sha256').update(source).digest('hex'), frame.pngSha256);
    assert.deepEqual([png.info.width, png.info.height, webp.info.width, webp.info.height], [1204, 679, 1204, 679]);
    let changedAlpha = 0, changedRGB = 0;
    for (let p = 0; p < png.data.length; p += 4) {
      if (png.data[p + 3] !== webp.data[p + 3]) changedAlpha++;
      if (png.data[p + 3]) for (let c = 0; c < 3; c++) if (png.data[p + c] !== webp.data[p + c]) changedRGB++;
    }
    assert.equal(changedAlpha, 0, `${frame.file}: alpha`);
    assert.equal(changedRGB, 0, `${frame.file}: visible RGB`);
    assert.equal(png.data[(380 * 1204 + 460) * 4 + 3], 255, `${frame.file}: torso`);
    assert.equal(png.data[(10 * 1204 + 1000) * 4 + 3], 0, `${frame.file}: white background`);
  }
});
