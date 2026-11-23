import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const source = new URL('../../assets/dragons/source/adult-thunder/flight/', import.meta.url);
const deployed = new URL('../../public/assets/dragons/adult-thunder/flight/', import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('77장 출처를 보존하고 중복·반복을 뺀 34장과 정확한 역순 착지를 기록한다', async () => {
  // Given
  const manifest = JSON.parse(await readFile(new URL('sequence.json', source)));
  const takeoff = [1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32];
  // When
  const names = (await readdir(source)).filter(name => name.endsWith('.png')).sort();
  // Then
  assert.equal(manifest.allSources.length, 77);
  assert.equal(manifest.allSources[56].sha256, manifest.allSources[57].sha256);
  assert.deepEqual(manifest.takeoff, takeoff);
  assert.deepEqual(manifest.landing, [...takeoff].reverse());
  assert.deepEqual(manifest.hover, [33, 35, 37, 39, 41, 43, 44, 43, 41, 39, 37, 35]);
  assert.equal(names.length, 34);
  assert.deepEqual(names, [...manifest.takeoff, ...new Set(manifest.hover)].map(n => `${String(n).padStart(3, '0')}.png`));
});

test('전체 프레임은 원본 크기·투명 배경·보호된 내부 색과 무손실 배포 픽셀을 유지한다', async () => {
  // Given
  const manifest = JSON.parse(await readFile(new URL('sequence.json', source)));
  // When
  for (const frame of manifest.frames) {
    const name = String(frame.number).padStart(3, '0');
    const png = await sharp(await readFile(new URL(`${name}.png`, source))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(await readFile(new URL(`${name}.webp`, deployed))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // Then
    assert.deepEqual([png.info.width, png.info.height], [1204, 679]);
    assert.deepEqual([webp.info.width, webp.info.height], [1204, 679]);
    assert.equal(hash(png.data), frame.rgbaSha256);
    assert.ok(frame.opaque > 100000);
    assert.ok(frame.restoredInteriorPixels > 0);
    for (let p = 0; p < png.data.length; p += 4) {
      assert.equal(webp.data[p + 3], png.data[p + 3], `${name} alpha ${p}`);
      if (png.data[p + 3]) assert.ok(webp.data.subarray(p, p + 3).equals(png.data.subarray(p, p + 3)), `${name} RGB ${p}`);
    }
    // The neutral capture border and background corners must stay transparent.
    for (const [x, y] of [[0, 0], [1, 1], [1203, 678], [1100, 500]]) assert.equal(png.data[(y * 1204 + x) * 4 + 3], 0);
  }
});


test('수평 비행은 47장 출처에서 연결 9장과 끝→처음이 이어지는 날갯짓 9장을 선정한다', async () => {
  // Given
  const source = new URL('../../assets/dragons/source/adult-thunder/move/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('sequence.json', source)));
  const transition = [1, 4, 7, 10, 13, 16, 19, 22, 25];
  const loop = [27, 30, 33, 36, 39, 41, 43, 45, 47];
  // When
  const names = (await readdir(source)).filter(name => name.endsWith('.png')).sort();
  // Then
  assert.equal(manifest.allSources.length, 47);
  assert.deepEqual(manifest.transition, transition);
  assert.deepEqual(manifest.loop, loop);
  assert.deepEqual(manifest.return, [...transition].reverse());
  assert.deepEqual(names, [...transition, ...loop].map(n => `${String(n).padStart(3, '0')}.png`));
  assert.equal(manifest.allSources.filter(frame => frame.selected).length, 18);
  for (const frame of manifest.frames) {
    const name = String(frame.number).padStart(3, '0');
    const png = await sharp(await readFile(new URL(`${name}.png`, source))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const webp = await sharp(`public/assets/dragons/adult-thunder/move/${name}.webp`).ensureAlpha().raw().toBuffer();
    assert.deepEqual([png.info.width, png.info.height], [1204, 679]);
    assert.equal(hash(png.data), frame.rgbaSha256);
    assert.ok(frame.opaque > 100000);
    for (let p = 0; p < png.data.length; p += 4) {
      assert.equal(webp[p + 3], png.data[p + 3], `${name} alpha ${p}`);
      if (png.data[p + 3]) assert.ok(webp.subarray(p, p + 3).equals(png.data.subarray(p, p + 3)), `${name} RGB ${p}`);
    }
    for (const [x, y] of [[0, 0], [1, 1], [1203, 678], [1100, 500]]) assert.equal(png.data[(y * 1204 + x) * 4 + 3], 0);
    assert.equal(hash(await readFile(frame.original)), frame.sha256);
  }
});
