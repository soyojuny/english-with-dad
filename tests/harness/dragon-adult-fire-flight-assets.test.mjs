import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('선별한 불 성체 날기 42장은 원본 해상도와 배포 알파·보이는 RGB를 유지한다', async () => {
  // Given: the original captures stay available; the canonical set excludes repeat holds/cycles.
  const base = 'assets/dragons/source/adult-fire/flight';
  const sequence = JSON.parse(await readFile(`${base}/sequence.json`, 'utf8'));
  assert.deepEqual(sequence.selected, [1, ...Array.from({ length: 24 }, (_, i) => i + 5), 8, 9, 10, 12, 14, 16, 18, 20, 31, 33, 34, 36, 38, 40, 42, 44, 46]);
  assert.equal(sequence.takeoffFrames, 25);
  // When
  for (const record of sequence.sources) {
    const file = await readFile(`${base}/${record.file}`);
    const png = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(`public/assets/dragons/adult-fire/flight/${record.file.replace('.png', '.webp')}`).ensureAlpha().raw().toBuffer();
    // Then
    assert.equal(createHash('sha256').update(file).digest('hex'), record.pngSha256);
    assert.deepEqual([png.info.width, png.info.height], [1204, 679]);
    let visible = 0;
    for (let p = 0; p < png.data.length; p += 4) {
      assert.equal(webp[p + 3], png.data[p + 3]);
      if (png.data[p + 3]) {
        visible++;
        for (let c = 0; c < 3; c++) assert.equal(webp[p + c], png.data[p + c]);
      }
    }
    assert.ok(visible > 90000 && visible < 210000, `${record.file}: silhouette retained, backdrop removed`);
    assert.equal(png.data[(100 * 1204 + 1100) * 4 + 3], 0);
    assert.equal(png.data[3], 0, 'capture border removed');
  }
});

test('공중 비행은 지정한 장면의 핵심 8장으로 끝 자세 중복 없는 왕복을 구성한다', async () => {
  // Given
  const base = 'assets/dragons/source/adult-fire/flight';
  const sequence = JSON.parse(await readFile(`${base}/sequence.json`, 'utf8'));
  const { readdir } = await import('node:fs/promises');
  // When
  const poses = sequence.move.map(index => sequence.sources[index]);
  // Then: the wrap 009→008 is exactly the reverse of the first adjacent step.
  assert.deepEqual(poses.map(pose => pose.sourceNumber), [8, 9, 10, 12, 14, 16, 18, 20, 18, 16, 14, 12, 10, 9]);
  for (const pose of poses) {
    assert.ok(pose.original.includes('/날아가는 장면/'));
    assert.equal(createHash('sha256').update(await readFile(pose.original)).digest('hex'), pose.sha256);
  }
  assert.equal(sequence.move.length * sequence.moveFrameMs, 1400);
  assert.equal((await readdir(base)).filter(file => file.endsWith('.png')).length, 42);
  assert.equal((await readdir('public/assets/dragons/adult-fire/flight')).filter(file => file.endsWith('.webp')).length, 42);
});
