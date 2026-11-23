import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

test('번개 성체 브레스 배포 83장은 원본 치수·알파·보이는 RGB와 밝은 가슴 비늘을 보존한다', async () => {
  // Given: the approved native PNG sequence, independent of ignored input images.
  const base = 'assets/dragons/source/adult-thunder/breath';
  const record = JSON.parse(await readFile(`${base}/sequence.json`, 'utf8'));
  assert.equal(record.sources.length, 83);
  // When
  for (let frame = 1; frame <= 83; frame++) {
    const id = String(frame).padStart(3, '0');
    const source = await sharp(`${base}/${id}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(`public/assets/dragons/adult-thunder/breath/${id}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // Then: first/last frames, every interior frame and transparent pixels obey the same contract.
    assert.deepEqual([webp.info.width, webp.info.height], [1204, 679]);
    assert.equal(createHash('sha256').update(source.data).digest('hex'), record.sources[frame - 1].rgbaSha256);
    for (let i = 0; i < source.data.length; i += 4) {
      assert.equal(webp.data[i + 3], source.data[i + 3], `alpha ${id}:${i}`);
      if (source.data[i + 3]) for (let c = 0; c < 3; c++) assert.equal(webp.data[i + c], source.data[i + c], `RGB ${id}:${i + c}`);
    }
    for (const [x, y] of [[545, 400], [550, 420]]) for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) {
      assert.equal(webp.data[((y + dy) * 1204 + x + dx) * 4 + 3], 255, `pale scale ${id}`);
    }
    assert.equal(webp.data[3], 0, 'capture corner remains transparent');
  }
});
