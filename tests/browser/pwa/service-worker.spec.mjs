import { test, expect } from '../support/next-fixture.mjs';

test('번개 성체 브레스 83장은 worker에 캐시되고 첫·최대·마지막 자세를 오프라인에 제공한다', async ({ context, page, nextApp }) => {
  // Given
  await openApp(context, page, nextApp);
  await controlled(page);
  // When
  const cached = await page.evaluate(async () => {
    const statuses = [];
    for (let frame = 1; frame <= 83; frame++) {
      const path = `/assets/dragons/adult-thunder/breath/${String(frame).padStart(3, '0')}.webp`;
      statuses.push((await caches.match(path))?.status);
    }
    return statuses;
  });
  await context.setOffline(true);
  const offline = await page.evaluate(async () => {
    const frames = [];
    for (const id of ['001', '060', '083']) {
      const response = await fetch(`/assets/dragons/adult-thunder/breath/${id}.webp`);
      const image = await createImageBitmap(await response.blob());
      const canvas = document.createElement('canvas'); canvas.width = 1204; canvas.height = 679;
      const drawing = canvas.getContext('2d'); drawing.drawImage(image, 0, 0);
      frames.push({ status: response.status, size: [image.width, image.height],
        chest: drawing.getImageData(550, 420, 1, 1).data[3], corner: drawing.getImageData(0, 0, 1, 1).data[3] });
      image.close();
    }
    return frames;
  });
  // Then
  expect(cached).toEqual(Array(83).fill(200));
  expect(offline).toEqual(Array(3).fill({ status: 200, size: [1204, 679], chest: 255, corner: 0 }));
});

test('번개 성체 서기 시트는 실제 Next worker가 캐시하고 오프라인에도 제공한다', async ({ context, page, nextApp }) => {
  // Given
  await openApp(context, page, nextApp);
  await controlled(page);
  const path = '/assets/dragons/adult-thunder/stand.webp';
  // When
  const cached = await page.evaluate(async path => {
    const response = await caches.match(path);
    return { status: response?.status, bytes: response ? (await response.arrayBuffer()).byteLength : 0 };
  }, path);
  await context.setOffline(true);
  const offline = await page.evaluate(async path => {
    const response = await fetch(path);
    const blob = await response.blob();
    const image = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const drawing = canvas.getContext('2d');
    drawing.drawImage(image, 0, 0);
    const chestAlpha = [];
    for (let frame = 0; frame < 30; frame++) for (const [sx, sy] of [[781, 276], [793, 298]]) {
      const x = frame % 5 * 762 + sx - 149 + 20;
      const y = Math.floor(frame / 5) * 644 + sy - 41 + 20;
      chestAlpha.push(drawing.getImageData(x, y, 1, 1).data[3]);
    }
    image.close();
    return { status: response.status, bytes: blob.size, chestAlpha };
  }, path);
  // Then
  expect(cached.status).toBe(200);
  expect(cached.bytes).toBeGreaterThan(0);
  expect(offline).toMatchObject(cached);
  expect(offline.chestAlpha).toEqual(Array(60).fill(255));
});

for (const [element, label, width, height] of [['fire', '불', 3200, 2560], ['thunder', '번개', 3472, 2572]]) {
  test(`${label} 성체 걷기 시트는 오프라인에서 전체 크기로 디코딩된다`, async ({ context, page, nextApp }) => {
    // Given
    await openApp(context, page, nextApp);
    await controlled(page);
    await context.setOffline(true);

    // When
    const size = await page.evaluate(async path => {
      const response = await fetch(path);
      const image = await createImageBitmap(await response.blob());
      const result = [response.status, image.width, image.height];
      image.close();
      return result;
    }, `/assets/dragons/adult-${element}/walk.webp`);

    // Then
    expect(size).toEqual([200, width, height]);
  });
}

test('불 성체 서기 시트는 실제 Next worker가 캐시하고 오프라인에도 제공한다', async ({ context, page, nextApp }) => {
  // Given
  await openApp(context, page, nextApp);
  await controlled(page);
  const path = '/assets/dragons/adult-fire/standing.webp';
  // When
  const cached = await page.evaluate(async path => {
    const response = await caches.match(path);
    return { status: response?.status, bytes: response ? (await response.arrayBuffer()).byteLength : 0 };
  }, path);
  await context.setOffline(true);
  const offline = await page.evaluate(async path => {
    const response = await fetch(path);
    return { status: response.status, bytes: (await response.arrayBuffer()).byteLength };
  }, path);
  // Then
  expect(cached.status).toBe(200);
  expect(cached.bytes).toBeGreaterThan(0);
  expect(offline).toEqual(cached);
});

async function openApp(context, page, nextApp) {
  await context.addCookies([nextApp.auth.sessionCookie(nextApp.origin)]);
  await page.goto(nextApp.origin);
  await expect(page.getByRole('heading', { name: '책 읽기 관리', exact: true })).toBeVisible();
}

async function controlled(page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
}

test('P01-B01: 실제 Next manifest는 설치 메타와 응답 가능한 icon 자산을 제공한다', async ({ page, nextApp }) => {
  // Given
  await page.goto(nextApp.origin);
  // When
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new URL(href, nextApp.origin);
  expect(manifestUrl.origin, 'manifest 요청은 로컬 Next origin만 허용').toBe(nextApp.origin);
  const response = await page.request.get(manifestUrl.href, { maxRedirects: 0 });
  const manifest = await response.json();
  const assets = [];
  for (const icon of manifest.icons) {
    const iconUrl = new URL(icon.src, response.url());
    expect(iconUrl.origin, 'icon 요청은 로컬 Next origin만 허용').toBe(nextApp.origin);
    const asset = await page.request.get(iconUrl.href, { maxRedirects: 0 });
    assets.push({ type: icon.type, status: asset.status(),
      contentType: asset.headers()['content-type'], length: (await asset.body()).length });
  }
  // Then
  expect(response.status()).toBe(200);
  expect(manifest).toMatchObject({ start_url: '/', scope: '/', display: 'standalone', lang: 'ko' });
  expect(manifest.icons.map(icon => icon.sizes)).toEqual(['192x192', '512x512', 'any']);
  for (const asset of assets) {
    expect(asset.status).toBe(200);
    expect(asset.contentType).toContain(asset.type);
    expect(asset.length).toBeGreaterThan(0);
  }
});

test('P01-B02: 앱 등록 worker가 shell 자산을 준비하고 온라인 navigation은 서버 문서를 반환한다', async ({ context, page, nextApp }) => {
  // Given
  await openApp(context, page, nextApp);
  await controlled(page);
  // When
  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const cache = await caches.open('ewd-reading-v47');
    return { script: registration.active.scriptURL, scope: registration.scope,
      paths: (await cache.keys()).map(request => new URL(request.url).pathname).sort() };
  });
  const response = await page.goto(`${nextApp.origin}/auth/error`);
  // Then
  expect(state.script).toBe(`${nextApp.origin}/sw.js`);
  expect(state.scope).toBe(`${nextApp.origin}/`);
  expect(state.paths).toEqual(['/', '/assets/app-icon-192.png', '/assets/app-icon-512.png',
    '/assets/app-icon.svg', '/assets/covers/berenstain-doctor.jpg', '/assets/covers/bones.jpg',
    '/assets/covers/monthly-filled.jpg', '/assets/dragons/dragons-v2.png', '/manifest.webmanifest',
    "/assets/dragons/adult-ice/ground.webp",
    "/assets/dragons/adult-ice/eat.webp",
    ...Array.from({ length: 9 }, (_, frame) => `/assets/dragons/adult-ice/air-${frame}.webp`),
    ...Array.from({ length: 9 }, (_, frame) => `/assets/dragons/adult-ice/attack-${frame}.webp`),
    '/assets/dragons/eggs/spotted.webp',
    '/assets/dragons/eggs/striped.webp',
    '/assets/dragons/eggs/diamond.webp',
    '/assets/dragons/habitats/lava-open-foreground.webp',
    '/assets/dragons/habitats/lava-stone-platform.webp',
    '/assets/dragons/habitats/lava-central-volcano.webp',
    '/assets/dragons/habitats/lava-waterfall.webp',
    '/assets/dragons/props/ancient-dragon-relic.webp',
    '/assets/dragons/props/lava-crystal.webp',
    '/assets/dragons/adult-fire.webp',
    '/assets/dragons/adult-fire/standing.webp',
    '/assets/dragons/adult-fire/walk.webp',
    ...Array.from({ length: 76 }, (_, frame) => `/assets/dragons/adult-fire/breath/${String(frame + 1).padStart(3, '0')}.webp`),
    ...Array.from({ length: 62 }, (_, frame) => `/assets/dragons/adult-fire/tail-attack/${String(frame + 1).padStart(3, '0')}.webp`),
    '/assets/dragons/adult-thunder/stand.webp',
    '/assets/dragons/adult-thunder/walk.webp',
    ...Array.from({ length: 55 }, (_, frame) => `/assets/dragons/adult-thunder/tail-attack/${String(frame + 1).padStart(3, '0')}.webp`),
    ...[1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32, 33, 35, 37, 39, 41, 43, 44].map(frame => `/assets/dragons/adult-thunder/flight/${String(frame).padStart(3, '0')}.webp`),
    ...[1, 4, 7, 10, 13, 16, 19, 22, 25, 27, 30, 33, 36, 39, 41, 43, 45, 47].map(frame => `/assets/dragons/adult-thunder/move/${String(frame).padStart(3, '0')}.webp`),
    ...Array.from({ length: 42 }, (_, frame) => `/assets/dragons/adult-fire/flight/${String(frame + 1).padStart(3, '0')}.webp`),
    ...Array.from({ length: 83 }, (_, frame) => `/assets/dragons/adult-thunder/breath/${String(frame + 1).padStart(3, '0')}.webp`),
    '/assets/dragons/baby/fire-eat.webp',
    '/assets/dragons/baby/thunder-eat.webp',
    '/assets/dragons/adult-fire/feed-eat.webp',
    '/assets/dragons/adult-thunder/feed-eat.webp',
    '/assets/dragons/food/basic.webp',
    '/assets/dragons/food/magic.webp',
    '/assets/dragons/baby/neutral.webp',
    '/assets/dragons/baby/flight-takeoff.webp',
    '/assets/dragons/baby/flight-move.webp',
    '/assets/dragons/baby/flight-hover.webp',
    '/assets/dragons/baby/fire-flight-takeoff.webp',
    '/assets/dragons/baby/fire-flight-move.webp',
    '/assets/dragons/baby/thunder-flight-takeoff.webp',
    '/assets/dragons/baby/thunder-flight-move.webp',
    '/assets/dragons/baby/thunder-tail-attack.webp',
    '/assets/dragons/baby/fire-tail-attack.webp',
    '/assets/dragons/baby/fire-breath.webp',
  '/assets/dragons/baby/thunder-breath.webp',
    '/assets/dragons/baby/walk-bde.webp',
    '/assets/dragons/baby/fire-walk-bde.webp',
    '/assets/dragons/baby/thunder-walk-bde.webp',
    '/assets/dragons/baby/ice-walk-bde.webp',
    '/assets/dragons/baby/sit-sequence.webp',
    '/assets/dragons/baby/fire-sit-sequence.webp',
    '/assets/dragons/baby/ice-sit-sequence.webp',
    '/assets/dragons/baby/ice-flight-takeoff.webp',
    '/assets/dragons/baby/ice-flight-move.webp',
    '/assets/dragons/baby/ice-tail-attack.webp',
    '/assets/dragons/baby/ice-breath.webp',
    '/assets/dragons/baby/ice-eat.webp',
    '/assets/dragons/baby/thunder-sit-sequence.webp',
    '/assets/dragons/baby/breathe.webp',
    '/assets/dragons/baby/blink.webp',
  '/assets/dragons/baby/fire-breathe.webp',
  '/assets/dragons/baby/fire-blink.webp',
  '/assets/dragons/baby/thunder-breathe.webp',
  '/assets/dragons/baby/thunder-blink.webp',
  '/assets/dragons/baby/ice-breathe.webp',
  '/assets/dragons/baby/ice-blink.webp',
    '/assets/dragons/baby/fire.webp',
    '/assets/dragons/baby/thunder.webp',
    '/assets/dragons/baby/ice.webp',].sort());
  expect(response.fromServiceWorker()).toBe(true);
  expect(response.status()).toBe(200);
  await expect(page.getByRole('heading', { name: '인증 링크를 다시 확인해 주세요' })).toBeVisible();
});

test('P01-B03: offline navigation은 cached root 문서를 반환하고 캐시 icon도 읽을 수 있다', async ({ context, page, nextApp }) => {
  // Given
  await openApp(context, page, nextApp);
  await controlled(page);
  const cachedRoot = await page.evaluate(async () => (await caches.match('/')).text());
  await context.setOffline(true);
  // When: document response is the contract; offline writes/full hydration are outside this step.
  const response = await page.goto(`${nextApp.origin}/auth/error`, { waitUntil: 'domcontentloaded' });
  const html = await response.text();
  const icon = await page.evaluate(async () => {
    const response = await fetch('/assets/app-icon.svg');
    return { status: response.status, text: await response.text() };
  });
  const motionAssets = await page.evaluate(async () => Promise.all(['flight-takeoff', 'flight-move', 'flight-hover', 'fire-flight-takeoff', 'fire-flight-move', 'thunder-flight-takeoff', 'thunder-flight-move', 'thunder-tail-attack', 'fire-tail-attack', 'fire-breath', 'thunder-breath', 'sit-sequence', 'fire-walk-bde', 'ice-walk-bde', 'fire-sit-sequence', 'thunder-sit-sequence', 'ice-sit-sequence', 'ice-flight-takeoff', 'ice-flight-move', 'ice-tail-attack', 'ice-breath', 'ice-eat'].map(async name => {
    const response = await fetch(`/assets/dragons/baby/${name}.webp`);
    return { status: response.status, type: response.headers.get('content-type'), bytes: (await response.arrayBuffer()).byteLength };
  })));
  const thunderFlightAssets = await page.evaluate(async () => Promise.all([1, 4, 7, 10, 13, 16, 19, 22, 25, 27, 30, 33, 36, 39, 41, 43, 45, 47].map(async frame => {
    const response = await fetch(`/assets/dragons/adult-thunder/move/${String(frame).padStart(3, '0')}.webp`);
    return { status: response.status, type: response.headers.get('content-type'), bytes: (await response.arrayBuffer()).byteLength };
  })));
  const tailFrames = await page.evaluate(async () => {
    const dimensions = [];
    let repairedPixel;
    for (let frame = 1; frame <= 55; frame++) {
      const image = new Image();
      image.src = `/assets/dragons/adult-thunder/tail-attack/${String(frame).padStart(3, '0')}.webp`;
      await image.decode();
      dimensions.push([image.naturalWidth, image.naturalHeight]);
      if (frame === 22) {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const drawing = canvas.getContext('2d');
        drawing.drawImage(image, 629, 571, 1, 1, 0, 0, 1, 1);
        repairedPixel = [...drawing.getImageData(0, 0, 1, 1).data];
      }
    }
    return { dimensions, repairedPixel };
  });
  const fireTailDimensions = await page.evaluate(() => Promise.all(['001', '042', '062'].map(async frame => {
    const image = new Image();
    image.src = `/assets/dragons/adult-fire/tail-attack/${frame}.webp`;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  })));
  // Then
  expect(response.fromServiceWorker()).toBe(true);
  expect(response.status()).toBe(200);
  expect(html).toBe(cachedRoot);
  expect(html).toContain('책 읽기 관리');
  expect(html).not.toContain('인증 링크를 다시 확인해 주세요');
  expect(icon.status).toBe(200);
  expect(icon.text).toContain('<svg');
  expect(tailFrames.dimensions).toEqual(Array.from({ length: 55 }, () => [1204, 679]));
  expect(tailFrames.repairedPixel).toEqual([212, 217, 239, 255]);
  expect(fireTailDimensions).toEqual([[1204, 679], [1204, 679], [1204, 679]]);
  for (const asset of [...motionAssets, ...thunderFlightAssets]) {
    expect(asset.status).toBe(200);
    expect(asset.type).toContain('image/webp');
    expect(asset.bytes).toBeGreaterThan(0);
  }
});

test('P01-B04: SW 등록 거절은 안내를 표시하며 온라인 앱 shell은 사용할 수 있다', async ({ context, page, nextApp }) => {
  // Given: registration boundary failure only, actual Next page and component run unchanged.
  await page.addInitScript(() => {
    navigator.serviceWorker.register = async () => { throw new Error('fixture registration rejected'); };
  });
  // When
  await openApp(context, page, nextApp);
  // Then
  await expect(page.getByText('PWA 캐시 등록을 건너뛰었습니다.', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '사용할 프로필을 고르세요' })).toBeVisible();
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistration())).toBeUndefined();
});
