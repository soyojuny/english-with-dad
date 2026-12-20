import sharp from 'sharp';
import { test, expect } from '../support/client-fixture.mjs';

async function expectFrostPixels(page, body) {
  const clip = await body.boundingBox();
  const pixels = await sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  let frost = 0;
  for (let i = 0; i < pixels.length; i += 3) {
    if (pixels[i + 2] > 160 && pixels[i + 2] > pixels[i] + 35 && pixels[i + 1] > pixels[i] + 15) frost++;
  }
  expect(frost).toBeGreaterThan(30);
}

async function auraPixels(aura) {
  return aura.evaluate(canvas => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    let left = 0;
    let right = 0;
    let signature = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (!data[i]) continue;
      if (((i - 3) / 4) % width < width / 2) left++;
      else right++;
      signature += i;
    }
    return { left, right, signature, width };
  });
}

for (const width of [390, 1280]) {
  test(`번개 성체 서기 ${width}px: 30자세·반복 연결·장면 경계·움직임 줄이기`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const sprite = page.getByRole('img', { name: '번개 성체 드래곤' });
    await expect(sprite).toBeVisible();
    const aura = page.locator('.dragon-resident .dragon-lightning-aura');
    await expect.poll(async () => {
      await page.clock.runFor(32);
      return (await auraPixels(aura)).signature;
    }).toBeGreaterThan(0);
    let current = await auraPixels(aura);
    expect(current.left).toBeGreaterThan(0);
    expect(current.right).toBeGreaterThan(0);
    await page.clock.runFor(380);
    expect((await auraPixels(aura)).signature).not.toBe(current.signature);
    // When: sample every displayed frame and the first frame of the next loop.
    const animation = await sprite.evaluate(node => {
      const animation = node.getAnimations()[0];
      animation.pause();
      const positions = [];
      for (let frame = 0; frame <= 30; frame++) {
        animation.currentTime = frame * 100 + 20;
        positions.push(getComputedStyle(node).backgroundPosition.split(' ').map(parseFloat));
      }
      const style = getComputedStyle(node);
      return { positions, duration: animation.effect.getTiming().duration, image: style.backgroundImage, size: style.backgroundSize };
    });
    // Then
    expect(animation.duration).toBe(3000);
    expect(animation.image).toContain('/assets/dragons/adult-thunder/stand.webp');
    expect(animation.size).toBe('500% 600%');
    animation.positions.forEach((position, index) => expect(position).toEqual([(index % 30) % 5 * 25, Math.floor((index % 30) / 5) * 20]));
    // Changing the displayed sheet frame also changes the aura.
    await sprite.evaluate(node => { node.getAnimations()[0].currentTime = 20; });
    await page.clock.runFor(16);
    current = await auraPixels(aura);
    await sprite.evaluate(node => { node.getAnimations()[0].currentTime = 1520; });
    await page.clock.runFor(16);
    expect((await auraPixels(aura)).signature).not.toBe(current.signature);
    const bounds = await sprite.boundingBox();
    const scene = await page.locator('.dragon-scene').boundingBox();
    expect(bounds.width / bounds.height).toBeCloseTo(762 / 644, 2);
    expect(bounds.x).toBeGreaterThanOrEqual(scene.x);
    expect(bounds.y).toBeGreaterThanOrEqual(scene.y);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(scene.x + scene.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(scene.y + scene.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // Then
    expect(await sprite.evaluate(node => ({ animation: getComputedStyle(node).animationName, position: getComputedStyle(node).backgroundPosition }))).toEqual({ animation: 'none', position: '0% 0%' });
    await page.clock.runFor(32);
    const reduced = await auraPixels(aura);
    expect(reduced.signature).toBeGreaterThan(0);
    await page.clock.runFor(550);
    expect(await auraPixels(aura)).toEqual(reduced);
  });
}

for (const width of [390, 1280]) {
  test(`번개 성체 걷기 ${width}px: 지상 드래그·13장 반복·서기 복귀`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const scene = page.getByLabel('드래곤의 공간');
    await scene.scrollIntoViewIfNeeded();
    const resident = scene.locator('.dragon-resident');
    const walk = scene.locator('.dragon-adult-thunder-walk');
    const idle = scene.getByRole('img', { name: '번개 성체 드래곤', exact: true });
    const left = () => resident.evaluate(el => parseFloat(el.style.left));
    const initialLeft = await left();
    const { x, y, width: sceneWidth, height: sceneHeight } = await scene.boundingBox();
    const startX = x + sceneWidth / 2;
    const startY = y + sceneHeight / 2;
    const touch = width === 390 ? await page.context().newCDPSession(page) : null;
    const start = async () => {
      if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y: startY }] });
      else { await page.mouse.move(startX, startY); await page.mouse.down(); }
    };
    const move = dx => touch
      ? touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX + dx, y: startY }] })
      : page.mouse.move(startX + dx, startY);
    const release = () => touch
      ? touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      : page.mouse.up();

    // When
    await start();
    await move(50);
    await expect(walk).toBeVisible();
    await page.clock.runFor(250);

    // Then
    expect(await left()).toBeGreaterThan(initialLeft);
    await expect(idle).toBeHidden();
    const playback = await walk.evaluate(node => {
      const [animation] = node.getAnimations();
      animation.pause();
      const duration = animation.effect.getTiming().duration;
      const poses = Array.from({ length: 27 }, (_, index) => {
        animation.currentTime = (index + .5) * duration / 13;
        return getComputedStyle(node).backgroundPosition.split(' ').map(value => Math.round(parseFloat(value) * 3 / 100));
      });
      animation.play();
      return { duration, poses };
    });
    expect(playback.duration).toBe(1083);
    expect(playback.poses).toEqual(Array.from({ length: 27 }, (_, index) => [index % 13 % 4, Math.floor(index % 13 / 4)]));
    const anchorDelta = await walk.evaluate(node => {
      const walk = node.getBoundingClientRect();
      const stand = node.parentElement.querySelector('.dragon-idle').getBoundingClientRect();
      return walk.top + walk.height * 619 / 643 - stand.top - stand.height * 622 / 644;
    });
    expect(Math.abs(anchorDelta)).toBeLessThan(1);

    // When: release mid-stride, then drag in reverse and reduce motion.
    await release();
    await expect(walk).toHaveCount(0);
    await expect(idle).toBeVisible();
    const stopped = await left();
    await page.clock.runFor(250);
    expect(await left()).toBe(stopped);
    await start();
    await move(-50);
    await expect(resident).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
    await page.clock.runFor(250);
    const aura = resident.locator('.dragon-lightning-aura');
    await expect(aura).toBeVisible();
    const flipped = await aura.evaluate(node => {
      const source = node.parentElement.querySelector('.dragon-adult-thunder-walk').getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      return Math.abs(source.x + source.width / 2 - bounds.x - bounds.width / 2);
    });
    expect(flipped).toBeLessThan(1);
    expect((await auraPixels(aura)).signature).toBeGreaterThan(0);
    expect(await left()).toBeLessThan(stopped);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(walk).toBeHidden();
    await expect(idle).toBeVisible();
    const beforeReducedMove = await left();
    await page.clock.runFor(1200);
    // Then
    expect(await left()).toBeLessThan(beforeReducedMove);
    expect(await left()).toBe(4.5);
    await expect(walk).toHaveCount(0);
    await release();
    await expect(scene.locator('.dragon-stick')).toHaveCount(0);
    await expect(idle).toBeVisible();
    await page.clock.runFor(250);
    expect(await left()).toBe(4.5);
  });
}

function decor() { return { background: { itemId: 'lava-open-foreground', x: 50, y: 50 }, left: { itemId: 'ancient-dragon-relic', x: 82, y: 60 }, right: { itemId: 'lava-crystal', x: 15, y: 82 } }; }
async function dragonFixture(page, options = {}) {
  const freeItems = [
    ...['lava-open-foreground', 'lava-stone-platform', 'lava-central-volcano', 'lava-waterfall'].map((id, index) => ({ id, name: ['용암 계곡', '넓은 바위 터', '중앙 화산', '용암 폭포'][index], kind: 'background', art: id, free: true })),
    { id: 'ancient-dragon-relic', name: '고대 드래곤 석비', kind: 'prop', art: 'ancient-dragon-relic', free: true },
    { id: 'lava-crystal', name: '용암 수정', kind: 'prop', art: 'lava-crystal', free: true },
  ];
  const state = { today: '2026-10-18', credited: true, eligible: true, totalDays: 6, credits: 2,
    owned: freeItems.map(item => item.id), catalog: freeItems,
    dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element: null, decor: decor(), skills: [], version: 0 }], ...options };
  let fail = false;
  await page.route('**/rest/v1/rpc/dragon_world', async route => {
    const { p_action: action, p_payload: payload } = route.request().postDataJSON();
    if (fail) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: '연결을 확인해 주세요.' }) });
    if (action === 'skill') { const dragon = state.dragons.find(item => item.id === payload.id); if (!dragon.skills.includes(payload.skill)) { dragon.skills.push(payload.skill); state.credits--; } }
    if (action === 'upgrade') { const dragon = state.dragons.find(item => item.id === payload.id); dragon.upgradedSkills ??= []; if (!dragon.upgradedSkills.includes(payload.skill)) { dragon.upgradedSkills.push(payload.skill); state.credits--; } }
    if (action === 'claim' && !state.owned.includes(payload.itemId)) { state.owned.push(payload.itemId); state.credits--; }
    if (action === 'decorate') { const dragon = state.dragons.find(item => item.id === payload.id); dragon.decor = payload.decor; dragon.version++; }
      if (action === 'element') state.dragons.find(item => item.id === payload.id).element = payload.element;
    if (action === 'egg' && !state.dragons.some(item => item.id === payload.id)) state.dragons.push({ id: payload.id, egg: payload.egg, days: 0, element: null, decor: decor(), skills: [], version: 0, selectedDate: state.today });
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) });
  });
  return { state, fail(value) { fail = value; } };
}
async function openChild(page) {
  await page.locator('.profile-grid').getByRole('button', { name: /민준/ }).click();
  await expect(page.getByRole('button', { name: '드래곤' })).toBeEnabled();
}

for (const element of ['fire', 'thunder']) for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 950 }]) {
  test(`아동 먹이 ${element} ${viewport.width}px: 해금·재조회·조금씩 먹기·무제한 재사용`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize(viewport);
    const fixture = await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 17, selectedDate: '2026-10-01', element, decor: decor(), skills: ['fly', 'tail-attack', 'breath', 'clone'], version: 0 }] });
    fixture.state.catalog.push(...[
      ['lava-apple', '용암 열매'], ['thunder-grapes', '번개 포도'],
    ].map(([id, name]) => ({ id, name, art: id, kind: 'food', free: false })));
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const screen = page.getByRole('region', { name: '드래곤 키우기' });
    await expect(screen.getByRole('button', { name: '먹이 주기' })).toHaveCount(0);
    // When
    await screen.getByRole('button', { name: /용암 열매.*받기/ }).click();
    await screen.getByRole('button', { name: /번개 포도.*받기/ }).click();
    expect(fixture.state.credits).toBe(0);
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await screen.getByRole('combobox', { name: '먹이 고르기' }).selectOption('thunder-grapes');
    await screen.getByRole('button', { name: '먹이 주기' }).click();
    // Then
    await expect(screen.locator('.dragon-feeding.is-eating')).toBeVisible();
    for (const name of ['날기', '꼬리 공격', '브레스', '분신 놀이']) await expect(screen.getByRole('button', { name, exact: true })).toBeDisabled();
    await page.clock.runFor(1400);
    await expect(screen.locator('.dragon-feeding [data-role=food]')).toHaveAttribute('data-state', 'grapeHalf');
    await page.clock.runFor(4500);
    await expect(screen.locator('.dragon-feeding.is-eating')).toHaveCount(0);
    await expect(screen.locator('.dragon-feeding [data-role=bunch]')).toHaveAttribute('data-state', 'grapesAfterOne');
    await expect(screen.locator('.dragon-idle')).toBeVisible();
    await screen.getByRole('button', { name: '먹이 주기' }).click();
    await expect(screen.locator('.dragon-feeding.is-eating')).toBeVisible();
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.owned.filter(id => id === 'thunder-grapes')).toHaveLength(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bounds = await screen.locator('.dragon-feeding-art').boundingBox();
    expect(bounds.width).toBeGreaterThan(70);
    expect(bounds.height).toBeGreaterThan(60);

    // When: the same dragon grows up with its existing food and no skill upgrades.
    fixture.state.dragons[0].days = 18;
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await screen.getByRole('combobox', { name: '먹이 고르기' }).selectOption('thunder-grapes');
    await screen.getByRole('button', { name: '먹이 주기' }).click();
    // Then
    await expect(screen.getByRole('img', { name: '번개 포도 먹는 성체 드래곤' })).toBeVisible();
    await expect(screen.getByRole('button', { name: /번개 포도.*받았어요/ })).toBeDisabled();
    await expect(screen.getByRole('region', { name: '성체 스킬 업그레이드' })).not.toContainText('먹이');
    expect(fixture.state.credits).toBe(0);
  });
}

for (const element of ['fire', 'thunder', 'ice']) for (const width of [390, 1280]) {
  test(`성체 먹이 ${element} ${width}px: 세 번 씹기·지상 동작 잠금·서기 복귀`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, {
      credits: 0, owned: ['thunder-grapes'],
      dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element, decor: decor(), skills: ['fly', 'breath'], upgradedSkills: ['fly', 'breath'], version: 0 }],
    });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const feed = page.getByRole('button', { name: '먹이 주기' });
    const fly = page.getByRole('button', { name: '날기', exact: true });
    const breath = page.getByRole('button', { name: '브레스', exact: true });
    const eating = page.getByRole('img', { name: '번개 포도 먹는 성체 드래곤' });
    const habitat = page.locator('.dragon-scene');
    const standingHabitat = await habitat.boundingBox();
    const standing = await page.locator('.dragon-idle').boundingBox();

    // When
    await feed.click();

    // Then
    await expect(eating).toBeVisible();
    await expect(fly).toBeDisabled();
    await expect(breath).toBeDisabled();
    const artwork = await eating.locator('image').first().getAttribute('href');
    expect(artwork).toBe(element === 'ice' ? '/assets/dragons/adult-ice/eat.webp' : `/assets/dragons/adult-${element}/feed-eat.webp`);
    const aura = habitat.locator('.dragon-lightning-aura');
    if (element === 'thunder') {
      await expect.poll(async () => {
        await page.clock.runFor(32);
        return (await auraPixels(aura)).signature;
      }).toBeGreaterThan(0);
    } else {
      await expect(aura).toHaveCount(0);
    }
    expect(await page.evaluate(async url => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, artwork)).toEqual(element === 'ice' ? [1440, 1200] : [1536, 1024]);
    const resident = await page.locator('.dragon-resident').boundingBox();
    const scene = await habitat.boundingBox();
    expect(resident.x - scene.x).toBeCloseTo(standing.x - standingHabitat.x, 1);
    expect(resident.y - scene.y).toBeCloseTo(standing.y - standingHabitat.y, 1);
    expect(resident.width).toBeCloseTo(standing.width, 1);
    expect(resident.height).toBeCloseTo(standing.height, 1);
    const bowlCorner = await eating.locator('[data-role=bowl]').evaluate(bowl => {
      const { x, y, width, height, ownerSVGElement } = bowl;
      // Project the clipped sprite viewport, since getBoundingClientRect includes the source atlas.
      const point = new DOMPoint(x.baseVal.value + width.baseVal.value, y.baseVal.value + height.baseVal.value);
      return point.matrixTransform(ownerSVGElement.getScreenCTM()).toJSON();
    });
    expect(bowlCorner.x).toBeLessThan(scene.x + scene.width);
    expect(bowlCorner.y).toBeLessThan(scene.y + scene.height);
    await page.clock.runFor(1400);
    await expect(eating.locator('[data-role=food]')).toHaveAttribute('data-state', 'grapeHalf');
    await page.clock.runFor(4500);
    await expect(eating).toHaveCount(0);
    await expect(page.locator('.dragon-idle')).toBeVisible();
    await expect(page.locator('.dragon-feeding [data-role=bunch]')).toHaveAttribute('data-state', 'grapesAfterOne');
    expect(fixture.state.credits).toBe(0);
    await fly.click();
    await expect(feed).toBeDisabled();
    await expect(page.locator('.dragon-feeding')).toHaveCount(0);
  });
}

for (const element of ['fire', 'thunder']) {
for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 950 }]) {
  test(`아동 분신 ${element} ${viewport.width}px: 획득·재조회·원래 배경에서 찾기·대기 복귀`, async ({ childCompletion: f }) => {
    // Given: the real child UI receives the stored per-dragon skill through its RPC.
    const { page } = f;
    await page.setViewportSize(viewport);
    const fixture = await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element, decor: decor(), skills: ['fly', 'tail-attack', 'breath'], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const screen = page.getByRole('region', { name: '드래곤 키우기' });
    await expect(screen.getByRole('button', { name: '분신 놀이', exact: true })).toHaveCount(0);
    // When: learn once, reload the child screen, then play in the saved habitat.
    await screen.getByRole('button', { name: '분신 배우기 · 기회 1개' }).click();
    await expect(screen.getByRole('button', { name: '분신 놀이', exact: true })).toBeVisible();
    expect(fixture.state.credits).toBe(1);
    expect(fixture.state.dragons[0].skills).toEqual(['fly', 'tail-attack', 'breath', 'clone']);
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await screen.getByRole('button', { name: '분신 놀이', exact: true }).click();
    const scene = screen.getByLabel('드래곤의 공간', { exact: true });
    const background = await scene.locator('.dragon-background-art').getAttribute('src');
    const teacher = [];
    await page.clock.runFor(1500);
    teacher.push(await scene.locator('.clone-teacher .clone-sprite').evaluate(sprite => sprite.outerHTML));
    for (let step = 1; step < 3; step++) {
      await page.clock.runFor(3000);
      teacher.push(await scene.locator('.clone-teacher .clone-sprite').evaluate(sprite => sprite.outerHTML));
    }
    await expect(screen.locator('.clone-hint')).toHaveCount(0);
    await page.clock.runFor(1800);
    await expect(scene.locator('.clone-stage')).toHaveAttribute('data-phase', 'vanish');
    await page.clock.runFor(600);
    await expect(scene.locator('.clone-stage')).toHaveAttribute('data-phase', 'emerge');
    await expect(scene.locator('.clone-candidate').first()).toBeDisabled();
    await page.clock.runFor(300);
    await expect(scene.locator('.clone-stage')).toHaveAttribute('data-phase', 'observe');
    await expect(scene.locator('.clone-candidate')).toHaveCount(3);
    const positions = await scene.locator('.clone-candidate').evaluateAll(buttons => buttons.map(button => button.style.cssText));
    const candidates = [[], [], []];
    await page.clock.runFor(1500);
    for (let step = 0; step < 3; step++) {
      if (step) await page.clock.runFor(3000);
      const sprites = await scene.locator('.clone-candidate .clone-sprite').evaluateAll(sprites => sprites.map(sprite => sprite.outerHTML));
      sprites.forEach((sprite, index) => candidates[index].push(sprite));
    }
    const matching = candidates.map(candidate => JSON.stringify(candidate) === JSON.stringify(teacher));
    const real = matching.indexOf(true);
    const fake = matching.indexOf(false);
    expect(matching.filter(Boolean)).toHaveLength(1);
    expect(fake).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await scene.locator('.clone-candidate').nth(fake).click();
    await screen.getByRole('button', { name: '단서 다시 보기' }).click();
    await page.clock.runFor(10200);
    // Then: replay preserves placement/elimination and finding the real dragon restores idle without another charge.
    expect(await scene.locator('.clone-candidate').evaluateAll(buttons => buttons.map(button => button.style.cssText))).toEqual(positions);
    await expect(scene.locator('.clone-candidate').nth(fake)).toBeDisabled();
    await scene.locator('.clone-candidate').nth(real).click();
    await page.clock.runFor(600);
    await expect(scene.locator('.clone-success-sparkle')).toHaveCount(1);
    await page.clock.runFor(600);
    await expect(scene.locator('.clone-stage')).toHaveCount(0);
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    expect(await scene.locator('.dragon-background-art').getAttribute('src')).toBe(background);
    expect(fixture.state.credits).toBe(1);
    expect(fixture.state.dragons[0].skills).toEqual(['fly', 'tail-attack', 'breath', 'clone']);
  });
}
}

for (const [element, width] of [['fire', 390], ['thunder', 1280], ['ice', 390]]) {
  test(`성체 분신 ${element} ${width}px: 업그레이드·기본 단서·브레스 추가와 장면 배치`, async ({ childCompletion: f }) => {
    const ice = element === 'ice';
    const standing = ice ? '.dragon-adult-ice-ground' : '.dragon-adult-standing';
    // Given: clone and breath were learned as a baby. The fixed draw selects breath when available.
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, dragons: [
      { id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element, decor: decor(), skills: ['clone', 'breath'], version: 0 },
    ] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const screen = page.getByRole('region', { name: '드래곤 키우기' });
    const play = screen.getByRole('button', { name: '분신 놀이', exact: true });
    const scene = screen.getByLabel('드래곤의 공간', { exact: true });
    const teacher = scene.locator('.clone-teacher .clone-adult');
    await expect(play).toHaveCount(0);
    // When: upgrade clone and sample the three basic actions.
    await screen.getByRole('button', { name: '분신 업그레이드 · 기회 1개' }).click();
    await page.evaluate(() => { Math.random = () => .999; });
    await play.click();
    // Then: the adult turns, walks and stands with the original habitat still visible.
    await expect(teacher).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await page.clock.runFor(1600);
    await expect(teacher).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
    if (ice) {
      await expect(teacher.locator(standing)).toHaveCSS("background-image", /adult-ice\/ground.webp/);
      await expectFrostPixels(page, teacher.locator('[data-dragon-body]'));
      await expect(scene.locator('.dragon-lightning-aura')).toHaveCount(0);
    }
    await page.clock.runFor(1700);
    await expect(teacher.locator(ice ? standing : `.dragon-adult-${element}-walk`)).toBeVisible();
    await page.clock.runFor(3000);
    await expect(teacher.locator(standing)).toBeVisible();
    await page.clock.runFor(4200);
    const choices = scene.locator('.clone-candidate');
    await expect(choices).toHaveCount(3);
    const bounds = await scene.boundingBox();
    const candidates = await Promise.all((await choices.all()).map(choice => choice.boundingBox()));
    for (const [index, { x, y, width, height }] of candidates.entries()) {
      expect(x).toBeGreaterThanOrEqual(bounds.x);
      expect(y).toBeGreaterThanOrEqual(bounds.y);
      expect(x + width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(y + height).toBeLessThanOrEqual(bounds.y + bounds.height);
      for (const other of candidates.slice(index + 1)) {
        expect(x + width <= other.x || other.x + other.width <= x || y + height <= other.y || other.y + other.height <= y).toBe(true);
      }
    }
    await choices.first().click();
    await page.clock.runFor(1300);
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    expect(fixture.state.credits).toBe(1);

    // When: upgrade breath on the same dragon and start another round.
    await screen.getByRole('button', { name: '브레스 업그레이드 · 기회 1개' }).click();
    await expect(screen.getByText('브레스 · 성체 업그레이드 완료')).toBeVisible();
    await play.click();
    await page.clock.runFor(ice ? 1100 : 3600);
    // Then: the same draw now selects an adult breath frame.
    const breath = teacher.locator(`.dragon-adult-${element}-breath img`);
    await expect(breath).toHaveAttribute('src', ice ? /adult-ice\/attack-/ : new RegExp(`/adult-${element}/breath/`));
    await expect.poll(() => breath.evaluate(image => image.naturalWidth)).toBe(ice ? 480 : 1204);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await screen.getByRole('button', { name: '새로 놀기' }).click();
    await expect(breath).toHaveAttribute('src', ice ? '/assets/dragons/adult-ice/attack-3.webp' : `/assets/dragons/adult-${element}/breath/${element === 'fire' ? '040' : '060'}.webp`);
    if (ice) await expectFrostPixels(page, breath);
    await page.clock.runFor(1250);
    await expect(teacher.locator(standing)).toBeVisible();
    expect(fixture.state.credits).toBe(0);
  });
}

test('무속성 아기: 서기·호흡·깜빡임·걷기·앉기 시작의 날개 틈은 투명하다', async ({ childCompletion: f }) => {
  // Given: the production WebP assets loaded from the actual app origin.
  const samples = [
    ['neutral', 443, 498], ['blink', 443, 498], ['breathe', 443, 498],
    ['walk-bde', 335, 298], ['walk-bde', 1128, 293], ['walk-bde', 1948, 301],
    ['sit-sequence', 443, 498],
  ];
  // When: reading a 3×3 patch inside each formerly white opening.
  const alpha = await f.page.evaluate(async samples => Promise.all(samples.map(async ([name, x, y]) => {
    const image = new Image(); image.src = `/assets/dragons/baby/${name}.webp`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    const pixels = context.getImageData(x - 1, y - 1, 3, 3).data;
    return Math.max(...Array.from(pixels).filter((_, index) => index % 4 === 3));
  })), samples);
  // Then: the habitat can show through every opening, including all walking frames.
  expect(alpha).toEqual(samples.map(() => 0));
});

test('불 아기 정지 원화와 호흡·깜빡임은 밝은 배경 테두리와 날개 틈을 표시하지 않는다', async ({ childCompletion: f }) => {
  // Given: the actual deployed idle assets, including the breathing peak layer.
  const names = ['fire', 'fire-breathe', 'fire-blink'];
  // When: sampling the formerly opaque pale neck/horn edge and enclosed wing opening.
  const samples = await f.page.evaluate(async names => Promise.all(names.map(async name => {
    const image = new Image(); image.src = `/assets/dragons/baby/${name}.webp`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    return { edge: [[637, 297], [705, 215]].map(([x, y]) => context.getImageData(x, y, 1, 1).data[3]),
      gap: context.getImageData(443, 498, 1, 1).data[3] };
  })), names);
  // Then: resizing may leave faint antialiasing, but the white matte is transparent.
  for (const sample of samples) {
    expect(sample.gap).toBe(0);
    for (const alpha of sample.edge) expect(alpha).toBeLessThan(32);
  }
  await dragonFixture(f.page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: [], version: 0 }] });
  await openChild(f.page);
  await f.page.getByRole('button', { name: '드래곤', exact: true }).click();
  const scene = f.page.getByLabel('드래곤의 공간');
  await scene.locator('.dragon-breath').evaluate(element => {
    const animation = element.getAnimations()[0]; animation.pause(); animation.currentTime = 2000;
  });
  for (const width of [390, 1280]) {
    await f.page.setViewportSize({ width, height: 950 });
    await scene.scrollIntoViewIfNeeded();
    await expect(scene.locator('.dragon-breath')).toHaveCSS('opacity', '1');
  }
});

for (const element of [null, 'fire', 'thunder', 'ice']) {
for (const width of [390, 1280]) {
  test(`${element === 'ice' ? '얼음' : element === 'thunder' ? '번개' : element === 'fire' ? '불' : '무속성'} 아기 ${width}px: 스틱 이동과 정지`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element, decor: decor(), skills: [], version: 0 }] }); await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const scene = page.getByLabel('드래곤의 공간');
    await scene.scrollIntoViewIfNeeded();
    const box = await scene.boundingBox();
    const resident = scene.locator('.dragon-resident');
    const before = await resident.evaluate(el => parseFloat(el.style.left));
    // When
    const x = box.x + box.width * .5, y = box.y + box.height * .5;
    const cdp = width === 390 ? await page.context().newCDPSession(page) : null;
    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 50, y }] });
    } else {
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 50, y);
    }
    await expect(scene.locator('.dragon-stick')).toBeVisible();
    await page.clock.runFor(300);
    await expect.poll(() => resident.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(before);
    // Then: the approved B→D→E sheet advances at 5fps, with no standing frame or blending.
    const walk = scene.locator('.dragon-walk-frame');
    await expect(walk).toHaveCSS('animation-duration', '0.6s');
    await expect(walk).toHaveCSS('filter', 'none');
    const walkPath = `/assets/dragons/baby/${element ? `${element}-` : ''}walk-bde.webp`;
    await expect(walk).toHaveCSS('background-image', new RegExp(walkPath.replaceAll('.', '\\.')));
    const animation = await walk.evaluate(async (element, path) => {
      const image = new Image(); image.src = path; await image.decode();
      const motion = element.getAnimations()[0]; motion.pause();
      const positions = [];
      for (const time of [0, 199, 200, 399, 401, 599, 600]) {
        motion.currentTime = time;
        positions.push(getComputedStyle(element).backgroundPositionX);
      }
      motion.play();
      return { width: image.naturalWidth, height: image.naturalHeight, positions };
    }, walkPath);
    expect(animation).toEqual({ width: 2400, height: 620,
      positions: ['0%', '0%', '50%', '50%', '100%', '100%', '0%'] });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(scene.locator('.dragon-walk')).toBeHidden();
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const during = await resident.evaluate(el => parseFloat(el.style.left));
    for (let step = 1; step <= 20; step++) {
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 50 + step, y }] });
      else await page.mouse.move(x + 50 + step, y);
      await page.clock.runFor(8);
    }
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(during + 1);
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    // Then
    await expect(scene.locator('.dragon-stick')).toHaveCount(0);
    await expect(scene.locator('.dragon-walk')).toHaveCount(0);
    await page.clock.runFor(5000);
    await expect(scene.getByLabel('쉬는 아기 드래곤')).toBeVisible();
    const sitting = scene.locator('.dragon-sit');
    await expect(sitting).toHaveCSS('background-position-x', '0%');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(sitting).toHaveCSS('background-position-x', '100%');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(sitting).toHaveCSS('background-position-x', '0%');
    const sitPath = `/assets/dragons/baby/${element ? `${element}-` : ''}sit-sequence.webp`;
    const sitSheet = await sitting.evaluate(async (element, path) => {
      const image = new Image(); image.src = path; await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight, background: getComputedStyle(element).backgroundImage };
    }, sitPath);
    expect(sitSheet.width).toBe(element === 'ice' ? 4096 : 5120); expect(sitSheet.height).toBe(1024);
    expect(sitSheet.background).toContain(sitPath);
    const positions = element === 'ice' ? ['33.3333%', '66.6667%', '100%'] : ['25%', '50%', '75%', '100%'];
    await expect(sitting).toHaveCSS('background-size', element === 'ice' ? '400% 100%' : '500% 100%');
    await page.clock.runFor(299); await expect(sitting).toHaveCSS('background-position-x', '0%');
    await page.clock.runFor(1); await expect(sitting).toHaveCSS('background-position-x', positions[0]);
    for (const position of positions.slice(1)) {
      await page.clock.runFor(300); await expect(sitting).toHaveCSS('background-position-x', position);
    }
    await expect(sitting).toHaveClass(/is-seated/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(sitting).toHaveCSS('background-position-x', '100%');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await scene.click({ position: { x: 10, y: 10 } });
    await expect(sitting).toHaveClass(/is-rising/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(sitting).toHaveCSS('background-position-x', '0%');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const position of positions.slice(0, -1).reverse()) {
      await page.clock.runFor(300); await expect(sitting).toHaveCSS('background-position-x', position);
    }
    await page.clock.runFor(300);
    await expect(sitting).toHaveCount(0);
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    if (element === 'fire' || element === 'thunder' || element === 'ice') {
      await expect(scene.locator('.dragon-idle img').first()).toHaveAttribute('src', `/assets/dragons/baby/${element}.webp`);
      await expect(scene.locator('.dragon-breath')).toHaveAttribute('src', `/assets/dragons/baby/${element}-breathe.webp`);
      await expect(scene.locator('.dragon-blink')).toHaveAttribute('src', `/assets/dragons/baby/${element}-blink.webp`);
      await page.getByRole('button', { name: '공간 꾸미기', exact: true }).click();
      await expect(scene).not.toHaveClass(/is-controllable/);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}
}
for (const width of [320, 390, 800, 1280]) {
  test(`드래곤 ${width}px: 배경 선택·기본 장식·자유 배치·저장과 복원`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page); await openChild(page);
    await page.getByRole('button', { name: '드래곤' }).click();
    const dialog = page.getByRole('region', { name: '드래곤 키우기' });
    // When
    await expect(dialog.locator('.dragon-tools')).toHaveCount(0);
    await dialog.getByRole('button', { name: '공간 꾸미기', exact: true }).click();
    await expect(dialog.getByRole('button', { name: '둥지', exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: '초록 숲 기본 제공' })).toHaveCount(0);
    for (const name of ['용암 계곡', '넓은 바위 터', '중앙 화산', '용암 폭포']) {
      await dialog.getByRole('button', { name: `${name} 기본 제공`, exact: true }).click();
      await dialog.locator('.dragon-background-art').evaluate(image => image.decode());
    }
    await dialog.getByRole('button', { name: '장식 1', exact: true }).click();
    await dialog.getByRole('button', { name: '용암 수정 기본 제공' }).click();
    await dialog.getByRole('button', { name: '왼쪽', exact: true }).click();
    const prop = dialog.getByRole('button', { name: /장식 1: 용암 수정/ });
    await prop.evaluate(element => element.scrollIntoView({ block: 'center' }));
    const box = await prop.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height / 2 - 20, { steps: 4 }); await page.mouse.up();
    await dialog.getByRole('button', { name: '꾸미기 저장' }).click();
    // Then
    await expect.poll(() => fixture.state.dragons[0].version).toBe(1);
    expect(fixture.state.credits).toBe(2);
    expect(fixture.state.dragons[0].decor.left.x).toBeLessThan(79);
    expect(fixture.state.dragons[0].decor.left.y).toBeLessThan(60);
    await page.getByRole('button', { name: '오늘의 학습으로' }).click();
    await page.reload();
    if (await page.locator('.profile-grid').isVisible()) await openChild(page);
    await page.getByRole('button', { name: '드래곤' }).click();
    await expect(dialog.getByRole('button', { name: /장식 1: 용암 수정/ })).toHaveCSS('left', /px$/);
    const bounds = await dialog.evaluate(element => ({ width: element.clientWidth, scroll: element.scrollWidth }));
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.width + 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await dialog.getByRole('button', { name: '공간 꾸미기', exact: true }).click();
    await dialog.getByRole('button', { name: '장식 1', exact: true }).click();
    await dialog.getByRole('button', { name: '기본 위치' }).click();
    await dialog.getByRole('button', { name: '변경 취소', exact: true }).click();
    await expect(dialog.getByRole('button', { name: '꾸미기 저장' })).toBeDisabled();
  });
}

test('무료 원화 선택·저장과 학습 복귀, 기록 팝업 및 성체 원화 연결', async ({ childCompletion: f }) => {
  // Given: a first-release egg with supplied artwork and no reward credits.
  const { page } = f; await page.setViewportSize({ width: 1280, height: 950 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const fixture = await dragonFixture(page, { totalDays: 0, credits: 0,
    dragons: [{ id: 'dragon-1', egg: 2, days: 0, selectedDate: '2026-10-18', element: null, decor: decor(), skills: [], version: 0 }] });
  await openChild(page);
  // When: open a full page and choose free artwork.
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  const screen = page.getByRole('region', { name: '드래곤 키우기' });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('region', { name: '오늘 해야 할 학습' })).toHaveCount(0);
  await screen.getByRole('button', { name: '공간 꾸미기', exact: true }).click();
  await screen.getByRole('button', { name: '배경', exact: true }).click();
  await screen.getByRole('button', { name: '넓은 바위 터 기본 제공', exact: true }).click();
  await screen.getByRole('button', { name: '장식 1', exact: true }).click();
  await screen.getByRole('button', { name: '고대 드래곤 석비 기본 제공', exact: true }).click();
  await screen.getByRole('button', { name: '장식 2', exact: true }).click();
  await screen.getByRole('button', { name: '용암 수정 기본 제공', exact: true }).click();
  await screen.getByRole('button', { name: '꾸미기 저장', exact: true }).click();
  // Then: free decoration persists without spending credits, and real artwork loads.
  await expect.poll(() => fixture.state.dragons[0].version).toBe(1);
  expect(fixture.state.credits).toBe(0);
  expect(fixture.state.dragons[0].decor.background.itemId).toBe('lava-stone-platform');
  await expect(screen.locator('.dragon-resident img')).toHaveAttribute('src', /eggs\/diamond.webp$/);
  await expect.poll(() => screen.locator('.dragon-scene img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: '오늘의 학습으로' }).click();
  await expect(page.getByRole('button', { name: '드래곤', exact: true })).toBeFocused();
  await expect(page.getByRole('region', { name: '오늘 해야 할 학습' })).toBeVisible();
  await page.route('**/rest/v1/dvds?**', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.getByRole('button', { name: '읽기·DVD 기록' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '닫기', exact: true }).click();
  fixture.state.dragons[0].days = 30; fixture.state.dragons[0].element = 'fire';
  await page.reload();
  if (await page.locator('.profile-grid').isVisible()) await openChild(page);
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  await expect(screen.locator('.dragon-resident img')).toHaveAttribute('src', /adult-fire.webp$/);
  await expect.poll(() => screen.locator('.dragon-resident img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
});

test('첫 알 미리보기와 늦은 속성 선택, 남은 학습 이동 및 저장 오류 재확인', async ({ childCompletion: f }) => {
  // Given
  const { page } = f; const fixture = await dragonFixture(page, { dragons: [], totalDays: 0, credits: 0 }); await openChild(page);
  // When
  await page.getByRole('button', { name: '드래곤' }).click();
  const dialog = page.getByRole('region', { name: '드래곤 키우기' });
  await expect(dialog.getByText('어떤 알이든 이런 아기로 만나요.')).toBeVisible();
  await dialog.getByRole('button', { name: '물결 무늬 알' }).click();
  // Then
  await expect(dialog.getByText('알을 선택한 다음 달성일부터 자라요.')).toBeVisible();
  expect(fixture.state.dragons[0].days).toBe(0);
  await page.getByRole('button', { name: '오늘의 학습으로' }).click();
  await page.getByRole('button', { name: '오늘 완료 확인', exact: true }).click();
  const check = page.getByRole('region', { name: '오늘 완료 확인' });
  await expect(check.getByText(/이후 바뀐 학습/)).toBeVisible();
  await check.getByRole('button', { name: /다섯 활동 책 · 스스로 읽기/ }).click();
  await page.clock.runFor(32);
  await expect(page.locator('[data-task-type="self"] button').first()).toBeFocused();
  fixture.fail(true);
  await page.getByRole('button', { name: '오늘 완료 확인', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('드래곤 반영 결과를 확인하지 못했어요');
  fixture.fail(false); fixture.state.dragons[0].days = 30;
  await page.getByRole('button', { name: '반영 다시 확인' }).click();
  await page.getByRole('button', { name: '드래곤' }).click();
  await dialog.getByRole('button', { name: '얼음', exact: true }).click();
  await dialog.getByRole('button', { name: '얼음 속성으로 확정' }).click();
  await expect(dialog.getByRole('heading', { name: '얼음의 성체 드래곤 · 30/30일' })).toBeVisible();
});

test('프로필을 바꾸면 학습 화면으로 돌아가고 다른 아이의 드래곤을 표시하지 않는다', async ({ childCompletion: f }) => {
  // Given
  const { page } = f; const fixture = await dragonFixture(page); await openChild(page);
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  const screen = page.getByRole('region', { name: '드래곤 키우기' });
  await expect(screen.getByRole('heading', { name: '무속성 아기 드래곤 · 6/30일' })).toBeVisible();
  // When
  await page.getByRole('button', { name: '프로필 관리' }).click();
  fixture.state.dragons = []; fixture.state.eligible = false;
  await page.locator('.profile-grid').getByRole('button', { name: /서준/ }).click();
  // Then
  await expect(screen).toHaveCount(0);
  await expect(page.getByRole('region', { name: '오늘 해야 할 학습' })).toBeVisible();
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  await expect(screen.getByText(/오늘 배정된 학습을 모두 마치면/)).toBeVisible();
  await expect(screen.getByText('무속성 아기 드래곤 · 6/30일')).toHaveCount(0);
});

test('속성별 아기 동작과 움직임 줄이기', async ({ childCompletion: f }) => {
  // Given: a neutral baby and normal motion preferences.
  const { page } = f;
  const fixture = await dragonFixture(page);
  await openChild(page);
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  const resident = page.locator('.dragon-resident');
  const breath = resident.locator('.dragon-breath');
  const blink = resident.locator('.dragon-blink');
  // When / Then: approved layers load and animate with the intended timings.
  await expect(breath).toHaveCSS('animation-duration', '4s');
  await expect(blink).toHaveCSS('animation-duration', '6s');
  await expect.poll(() => resident.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(breath).toHaveCSS('animation-name', 'none');
  await expect(blink).toHaveCSS('opacity', '0');
  // Given / When: each elemental baby is loaded instead.
  for (const element of ['fire', 'thunder', 'ice']) {
    fixture.state.dragons[0].element = element;
    await page.reload();
    if (await page.locator('.profile-grid').isVisible()) await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    // Then: its own approved layers load and motion reduction remains respected.
    await expect(page.locator('.dragon-resident .dragon-breath')).toHaveAttribute('src', `/assets/dragons/baby/${element}-breathe.webp`);
    await expect(page.locator('.dragon-resident .dragon-blink')).toHaveAttribute('src', `/assets/dragons/baby/${element}-blink.webp`);
    await expect.poll(() => page.locator('.dragon-resident img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
    await expect(page.locator('.dragon-resident .dragon-breath')).toHaveCSS('animation-name', 'none');
  }
  fixture.state.dragons[0].days = 18;
  await page.reload();
  if (await page.locator('.profile-grid').isVisible()) await openChild(page);
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  await expect(page.locator('.dragon-resident .dragon-motion-layer')).toHaveCount(0);
});

for (const element of [null, 'fire', 'thunder']) {
for (const width of [390, 1280]) {
  test(`날기 ${element ?? '무속성'} ${width}px: 보상 획득과 재조회, 이륙·좌우 비행·대기·역순 착륙`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page);
    fixture.state.dragons[0].element = element;
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const screen = page.getByRole('region', { name: '드래곤 키우기' });
    await expect(screen.getByRole('button', { name: '날기', exact: true })).toHaveCount(0);
    // When: acquire once, then load the persisted skill again.
    await screen.getByRole('button', { name: '날기 배우기 · 기회 1개' }).click();
    await expect(screen.getByRole('button', { name: '날기', exact: true })).toBeVisible();
    expect(fixture.state.credits).toBe(1);
    // Reload restores the saved child asynchronously; wait for its action instead
    // of clicking a profile card that can disappear during automatic restoration.
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await screen.getByRole('button', { name: '날기', exact: true }).click();
    await expect(screen.getByRole('button', { name: '날아오르는 중' })).toBeDisabled();
    await expect(page.locator('.dragon-flight-frame')).toHaveCSS('background-size', element ? '400% 200%' : '600% 500%');
    if (element === 'thunder') {
      // Then: preparation lowers the body before a visible, interpolated lift.
      const resident = page.locator('.dragon-resident');
      await expect(resident).toHaveCSS('transition-property', 'top');
      await page.clock.runFor(120);
      expect(await resident.evaluate(el => parseFloat(el.style.top))).toBe(66);
      await page.clock.runFor(240);
      expect(await resident.evaluate(el => parseFloat(el.style.top))).toBeLessThan(65);
    }
    await page.clock.runFor(element === 'thunder' ? 800 : element === 'fire' ? 1100 : 2700);
    const scene = page.getByLabel('드래곤의 공간');
    await expect(scene.getByLabel('공중에 머무는 아기 드래곤')).toBeVisible();
    const resident = scene.locator('.dragon-resident');
    await expect(scene.locator('.dragon-flight-frame')).toHaveCSS('background-image', new RegExp(element ? `${element}-flight-move` : 'flight-hover'));
    const top = await resident.evaluate(el => el.style.top);
    if (element === 'thunder') {
      expect(top).toBe('37%');
      expect(Number(await scene.locator('.dragon-flight-shadow').evaluate(el => el.style.opacity))).toBeLessThan(.5);
    }
    await scene.scrollIntoViewIfNeeded();
    const box = await scene.boundingBox(), x = box.x + box.width * .5, y = box.y + box.height * .6;
    const initialX = await resident.evaluate(el => parseFloat(el.style.left));
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 45, y);
    await page.clock.runFor(300);
    await expect(scene.getByLabel('비행하는 아기 드래곤')).toBeVisible();
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(initialX);
    await page.mouse.move(x - 45, y); await page.clock.runFor(300);
    await expect(resident).toHaveCSS('transform', /matrix\(-1,/);
    await page.clock.runFor(5000);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBe(25);
    await page.mouse.move(x + 45, y); await page.clock.runFor(5000);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBe(74);
    await page.mouse.up(); await page.clock.runFor(6000);
    // Then: stay airborne without sitting or moving vertically; assets have a clear background.
    await expect(scene.getByLabel('공중에 머무는 아기 드래곤')).toBeVisible();
    await expect(scene.locator('.dragon-sit')).toHaveCount(0);
    expect(await resident.evaluate(el => el.style.top)).toBe(top);
    const alpha = await page.evaluate(async (prefix) => {
      const img = new Image(); img.src = `/assets/dragons/baby/${prefix}flight-takeoff.webp`; await img.decode();
      const canvas = document.createElement('canvas'); canvas.width = 1; canvas.height = 1;
      const context = canvas.getContext('2d'); context.drawImage(img, 0, 0);
      return context.getImageData(0, 0, 1, 1).data[3];
    }, element ? `${element}-` : '');
    expect(alpha).toBe(0);
    await screen.getByRole('button', { name: '날기', exact: true }).click();
    await expect(scene.getByLabel('착륙하는 아기 드래곤')).toBeVisible();
    await page.clock.runFor(element === 'thunder' ? 800 : element === 'fire' ? 1100 : 2700);
    await expect(scene.locator('.dragon-flight')).toHaveCount(0);
    expect(await resident.evaluate(el => el.style.top)).toBe('65%');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
}

for (const element of [null, 'fire', 'thunder']) {
test(`날기 ${element ?? '무속성'}: 움직임 줄이기와 꾸미기 진입은 반복 동작을 중단한다`, async ({ childCompletion: f }) => {
  // Given
  const { page } = f; await page.emulateMedia({ reducedMotion: 'reduce' });
  await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element, decor: decor(), skills: ['fly'], version: 0 }] });
  await openChild(page); await page.getByRole('button', { name: '드래곤', exact: true }).click();
  // When
  await page.getByRole('button', { name: '날기', exact: true }).click();
  const frame = page.locator('.dragon-flight-frame');
  await expect(frame).toBeVisible();
  const position = await frame.evaluate(el => el.style.backgroundPosition);
  await page.clock.runFor(1000);
  // Then
  expect(await frame.evaluate(el => el.style.backgroundPosition)).toBe(position);
  await page.getByRole('button', { name: '공간 꾸미기', exact: true }).click();
  await expect(page.locator('.dragon-flight')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '날기', exact: true })).toHaveCount(0);
});
}

for (const width of [390, 1280]) {
  test(`번개 꼬리 공격 ${width}px: 3일 보상 기회로 획득하고 43프레임 공격 후 서기로 복귀`, async ({ childCompletion: f }) => {
    // Given: two choices earned from six days, shared by flight and tail attack.
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: [], version: 0 }] });
    await openChild(page); await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await expect(page.getByRole('button', { name: '꼬리 공격', exact: true })).toHaveCount(0);
    // When
    await page.getByRole('button', { name: '꼬리 공격 배우기 · 기회 1개' }).click();
    await page.getByRole('button', { name: '날기 배우기 · 기회 1개' }).click();
    // Then: both skills persist in the server snapshot and share the choice balance.
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.dragons[0].skills).toEqual(['tail-attack', 'fly']);
    const attackButton = page.getByRole('button', { name: '꼬리 공격', exact: true });
    const scene = page.getByLabel('드래곤의 공간');
    const resident = scene.locator('.dragon-resident');
    const before = await resident.getAttribute('style');
    await attackButton.click();
    const attack = scene.locator('.dragon-tail-attack-frame');
    await expect(attack).toHaveCSS('background-size', '600% 800%');
    await expect(attack).toHaveCSS('background-position', '0% 0%');
    const dimensions = await page.evaluate(async () => {
      const image = new Image(); image.src = '/assets/dragons/baby/thunder-tail-attack.webp'; await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    });
    expect(dimensions).toEqual([3606, 2888]);
    await expect(page.getByRole('button', { name: '꼬리 공격 중' })).toBeDisabled();
    await expect(page.getByRole('button', { name: '날기', exact: true })).toBeDisabled();
    const box = await scene.boundingBox();
    await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5);
    await page.mouse.down(); await page.mouse.move(box.x + box.width * .6, box.y + box.height * .5); await page.mouse.up();
    await expect(scene.locator('.dragon-stick')).toHaveCount(0);
    for (let frame = 1; frame <= 42; frame++) await page.clock.runFor(56);
    await expect(attack).toHaveCSS('background-position', '0% 100%');
    expect(await resident.getAttribute('style')).toBe(before);
    await page.clock.runFor(56);
    await expect(attack).toHaveCount(0); await expect(scene.locator('.dragon-idle')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await attackButton.click();
    await expect(attack).toHaveCSS('background-position', '0% 57.1429%');
    await page.clock.runFor(300); await expect(attack).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await expect(attackButton).toBeDisabled();
    await page.clock.runFor(700);
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await page.clock.runFor(700); await expect(attackButton).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}

for (const width of [390, 1280]) {
  test(`불 꼬리 공격 ${width}px: 기능 획득 후 반대 방향의 마지막 자세로 대기한다`, async ({ childCompletion: f }) => {
    // Given: the actual production sprite and both skills share two earned choices.
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: [], version: 0 }] });
    await openChild(page); await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await page.getByRole('button', { name: '꼬리 공격 배우기 · 기회 1개' }).click();
    await page.getByRole('button', { name: '날기 배우기 · 기회 1개' }).click();
    // When
    await page.getByRole('button', { name: '꼬리 공격', exact: true }).click();
    // Then: no motion controls can interrupt the attack; the decoded sheet is transparent.
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.dragons[0].skills).toEqual(['tail-attack', 'fly']);
    const scene = page.getByLabel('드래곤의 공간');
    const resident = scene.locator('.dragon-resident');
    const sprite = scene.locator('.dragon-tail-attack-frame');
    await expect(sprite).toHaveCSS('background-size', '600% 1400%');
    await expect(page.getByRole('button', { name: '날기', exact: true })).toBeDisabled();
    const image = await page.evaluate(async () => {
      const image = new Image(); image.src = '/assets/dragons/baby/fire-tail-attack.webp'; await image.decode();
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const ctx = c.getContext('2d'); ctx.drawImage(image, 0, 0);
      return { dimensions: [image.naturalWidth, image.naturalHeight], alpha: ctx.getImageData(0, 0, 1, 1).data[3] };
    });
    expect(image).toEqual({ dimensions: [3606, 5194], alpha: 0 });
    await page.clock.runFor(2250);
    await expect(scene.getByLabel('공격 후 서 있는 아기 드래곤')).toBeVisible();
    await expect(sprite).toHaveCSS('background-position', '0% 100%');
    await expect(resident).toHaveCSS('transform', /matrix\(-1,/);
    await expect(page.getByRole('button', { name: '꼬리 공격', exact: true })).toBeEnabled();
    await page.clock.runFor(6000);
    await expect(sprite).toHaveCSS('background-position', '0% 100%');
    await expect(scene.locator('.dragon-sit')).toHaveCount(0);
    // A second attack starts facing left and ends facing right without mirroring mid-attack.
    await page.getByRole('button', { name: '꼬리 공격', exact: true }).click();
    await expect(sprite).toHaveCSS('background-position', '0% 0%');
    await expect(resident).toHaveCSS('transform', /matrix\(-1,/);
    await page.clock.runFor(2250);
    await expect(resident).toHaveCSS('transform', /matrix\(1,/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '꼬리 공격', exact: true }).click();
    await page.clock.runFor(300);
    await expect(scene.getByLabel('공격 후 서 있는 아기 드래곤')).toBeVisible();
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await expect(scene.getByLabel('공격 후 서 있는 아기 드래곤')).toHaveCount(0);
    await expect(scene.locator('.dragon-flight')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}


for (const element of ['fire', 'thunder']) for (const width of [390, 1280]) {
  const durations = element === 'thunder' ? [850, 180, 180, 300, 130, 140, 100, 130, 200, 150, 150, 180] : [650, 130, 100, 100, 110, 150, 110, 90, 100, 150, 200];
  test(`${element} 브레스 ${width}px: 기회로 획득·재조회하고 지상에서 한 번 재생한다`, async ({ childCompletion: f }) => {
    // Given: actual child UI, production sprite, and a controlled RPC snapshot.
    const { page } = f; await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 6, selectedDate: '2026-10-01', element, decor: decor(), skills: ['fly', 'tail-attack', 'clone'], version: 0 }] });
    await openChild(page); await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toHaveCount(0);
    // When: acquire and reload to prove UI availability follows the saved skill.
    await page.getByRole('button', { name: '브레스 배우기 · 기회 1개' }).click();
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toBeVisible();
    expect(fixture.state.credits).toBe(1);
    await page.reload(); await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    // Then: frames advance without moving the resident or allowing another action.
    const scene = page.getByLabel('드래곤의 공간', { exact: true });
    const resident = scene.locator('.dragon-resident');
    const before = await resident.getAttribute('style');
    const sprite = scene.locator('.dragon-fire-breath-frame');
    await expect(sprite).toHaveCSS('background-size', '400% 300%');
    await expect(sprite).toHaveCSS('background-position', '0% 0%');
    await expect(sprite).toHaveCSS('background-image', `url("${new URL(`/assets/dragons/baby/${element}-breath.webp`, page.url()).href}")`);
    if (element === 'thunder') {
      const residentBox = await resident.boundingBox(); const spriteBox = await sprite.boundingBox();
      // Native first-frame front feet end at y=533 in the 570px cell, matching idle grounding.
      const footY = spriteBox.y + spriteBox.height * 533 / 570;
      expect(Math.abs(footY - (residentBox.y + residentBox.height * 1613 / 2048))).toBeLessThan(residentBox.height * .02);
      const sceneBox = await scene.boundingBox();
      expect(spriteBox.x).toBeGreaterThanOrEqual(sceneBox.x);
      expect(spriteBox.x + spriteBox.width).toBeLessThanOrEqual(sceneBox.x + sceneBox.width);
    }
    for (const name of ['브레스 중', '꼬리 공격', '날기', '분신 놀이']) await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
    const asset = await page.evaluate(async element => {
      const image = new Image(); image.src = `/assets/dragons/baby/${element}-breath.webp`; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
      return { dimensions: [image.naturalWidth, image.naturalHeight], alpha: ctx.getImageData(0, 0, 1, 1).data[3] };
    }, element);
    expect(asset).toEqual({ dimensions: element === 'thunder' ? [3280, 1710] : [3040, 1680], alpha: 0 });
    for (let frame = 0; frame < durations.length; frame++) {
      const column = frame % 4; const row = Math.floor(frame / 4);
      await expect(sprite).toHaveCSS('background-position', `${Number((column * 100 / 3).toFixed(4))}% ${row * 50}%`);
      expect(await resident.getAttribute('style')).toBe(before);
      await page.clock.runFor(durations[frame]);
    }
    await expect(sprite).toHaveCount(0); await expect(scene.locator('.dragon-idle')).toBeVisible();
    expect(fixture.state.credits).toBe(1);
    expect(fixture.state.dragons[0].skills).toContain('breath');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    await expect(sprite).toHaveCSS('background-position', element === 'thunder' ? '66.6667% 50%' : '33.3333% 50%');
    await page.clock.runFor(300); await expect(sprite).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}


for (const width of [390, 1280]) {
  test(`성체 성장·업그레이드 저장·30일 선택 ${width}px`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 900 });
    const fixture = await dragonFixture(page, { totalDays: 18, credits: 1, dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: ['breath', 'fly'], upgradedSkills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const screen = page.getByRole('region', { name: '드래곤 키우기' });
    await expect(screen.getByRole('heading', { name: '불의 성체 드래곤 · 18/30일' })).toBeVisible();
    await expect(screen.getByRole('button', { name: '다음 알 만나기' })).toHaveCount(0);
    await expect(screen.locator('.dragon-resident img')).toHaveAttribute('src', /adult-fire.webp$/);
    // When
    await screen.getByRole('button', { name: '브레스 업그레이드 · 기회 1개' }).click();
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    // Then
    await expect(screen.getByText('브레스 · 성체 업그레이드 완료', { exact: true })).toBeVisible();
    await expect(screen.getByRole('button', { name: '날기 업그레이드 · 기회 1개' })).toBeDisabled();
    expect(fixture.state.credits).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // When: after reaching 30 days the adult remains, with either choice available.
    fixture.state.dragons[0].days = 30;
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await screen.getByRole('button', { name: '성체 드래곤 계속 키우기' }).click();
    // Then
    await expect(screen.getByRole('status')).toContainText('이 친구와 계속 함께해요');
    await screen.getByRole('button', { name: '다음 알 만나기' }).click();
    await screen.getByRole('button', { name: '반점 무늬 알', exact: true }).click();
    expect(fixture.state.dragons[0].upgradedSkills).toEqual(['breath']);
    expect(fixture.state.dragons[1]).toMatchObject({ days: 0, skills: [] });
  });
}

for (const width of [390, 1280]) {
  test(`불 성체 서기 ${width}px: 28자세 반복·투명 시트·움직임 줄이기`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const sprite = page.locator('.dragon-resident .dragon-adult-standing');
    await expect(sprite).toBeVisible();
    // When
    const animation = await sprite.evaluate(node => {
      const animation = node.getAnimations()[0];
      animation.pause();
      const duration = Number(animation.effect.getTiming().duration);
      const positions = [];
      for (const frame of [0, 1, 3, 4, 27, 28]) {
        animation.currentTime = duration * (frame + .1) / 28;
        positions.push(getComputedStyle(node).backgroundPosition.split(' ').map(parseFloat));
      }
      return { positions, duration, size: getComputedStyle(node).backgroundSize, image: getComputedStyle(node).backgroundImage };
    });
    // Then
    expect(animation.duration).toBeCloseTo(2333.333333, 3);
    expect(animation.size).toBe('400% 700%');
    expect(animation.image).toContain('/assets/dragons/adult-fire/standing.webp');
    const positions = [[0, 0], [100 / 3, 0], [100, 0], [0, 100 / 6], [100, 100], [0, 0]];
    animation.positions.forEach((actual, index) => actual.forEach((value, axis) => expect(value).toBeCloseTo(positions[index][axis], 3)));
    const bounds = await sprite.boundingBox();
    const scene = await page.locator('.dragon-scene').boundingBox();
    expect(bounds.width / bounds.height).toBeCloseTo(1.25, 2);
    expect(bounds.x).toBeGreaterThanOrEqual(scene.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(scene.x + scene.width);
    expect(bounds.y).toBeGreaterThanOrEqual(scene.y);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(scene.y + scene.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await sprite.evaluate(node => ({ name: getComputedStyle(node).animationName, position: getComputedStyle(node).backgroundPosition }));
    expect(reduced).toEqual({ name: 'none', position: '0% 0%' });
  });
}

for (const width of [390, 1280]) {
  test(`번개 성체 브레스 ${width}px: 업그레이드 후 83장 재생·서기 전환·움직임 줄이기`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, credits: 1, dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: ['breath'], upgradedSkills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toHaveCount(0);
    // When
    await page.getByRole('button', { name: '브레스 업그레이드 · 기회 1개' }).click();
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const idle = page.getByRole('img', { name: '번개 성체 드래곤', exact: true });
    await idle.evaluate(node => { const animation = node.getAnimations()[0]; animation.pause(); animation.currentTime = 0; });
    const documentBounds = node => { const b = node.getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height }; };
    const idleBounds = await idle.evaluate(documentBounds);
    const idleArtwork = await idle.evaluate(node => getComputedStyle(node).backgroundImage);
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    // Then
    const image = page.locator('.dragon-adult-thunder-breath img');
    for (let frame = 1; frame <= 83; frame++) {
      if (frame === 1) {
        const entry = page.locator('.dragon-adult-thunder-breath .dragon-adult-standing');
        await expect(entry).toBeVisible();
        expect(await entry.evaluate(documentBounds)).toEqual(idleBounds);
        expect(await entry.evaluate(node => ({ image: getComputedStyle(node).backgroundImage, animation: getComputedStyle(node).animationName }))).toEqual({ image: idleArtwork, animation: 'none' });
        await expect(image).toHaveCount(0);
      } else {
        await expect(image).toHaveAttribute('src', `/assets/dragons/adult-thunder/breath/${String(frame).padStart(3, '0')}.webp`);
        if (frame === 2) {
          await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth === 1204)).toBe(true);
          const bounds = await image.evaluate(documentBounds);
          // The native second pose uses the same front-toe anchor as the idle cell.
          const toe = { x: bounds.x + bounds.width * 640 / 1204, y: bounds.y + bounds.height * 616 / 679 };
          expect(Math.abs(toe.x - (idleBounds.x + idleBounds.width * 741 / 762))).toBeLessThan(1);
          expect(Math.abs(toe.y - (idleBounds.y + idleBounds.height * 623 / 644))).toBeLessThan(1);
          await page.clock.runFor(16);
          const aura = page.locator('.dragon-resident .dragon-lightning-aura');
          expect((await auraPixels(aura)).signature).toBeGreaterThan(0);
          const rendered = await aura.evaluate(documentBounds);
          expect(rendered.x + rendered.width / 2).toBeCloseTo(bounds.x + bounds.width / 2, 0);
          expect(rendered.y + rendered.height / 2).toBeCloseTo(bounds.y + bounds.height / 2, 0);
        }
        if (frame === 83) {
          const standing = page.locator('.dragon-thunder-breath-standing');
          expect(await standing.evaluate(documentBounds)).toEqual(idleBounds);
          const opacity = await image.evaluate(outgoing => {
            const layers = [outgoing, outgoing.previousElementSibling];
            const animations = layers.map(layer => layer.getAnimations()[0]);
            animations.forEach(animation => animation.pause());
            return [0, 120, 240].map(time => layers.map((layer, index) => {
              animations[index].currentTime = time;
              return Number(getComputedStyle(layer).opacity);
            }));
          });
          expect(opacity).toEqual([[1, 0], [0.5, 0.5], [0, 1]]);
        }
      }
      await expect(page.getByRole('button', { name: '브레스 중', exact: true })).toBeDisabled();
      await page.clock.runFor(frame === 2 ? 68 : 84);
    }
    await expect(image).toHaveAttribute('src', /083\.webp$/);
    await page.clock.runFor(240);
    await expect(image).toHaveCount(0);
    await expect(idle).toBeVisible();
    expect(await idle.evaluate(documentBounds)).toEqual(idleBounds);
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.dragons[0].upgradedSkills).toEqual(['breath']);
    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    // Then
    await expect(image).toHaveAttribute('src', '/assets/dragons/adult-thunder/breath/060.webp');
    await expect(page.locator('.dragon-thunder-breath-standing')).toHaveCount(0);
    await page.clock.runFor(300);
    await expect(image).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const width of [390, 1280]) {
  test(`불 성체 브레스 ${width}px: 업그레이드 조건·76자세·원본 해상도·일회 재생`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: ['breath'], upgradedSkills: [], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toHaveCount(0);
    const credits = fixture.state.credits;
    // When
    await page.getByRole('button', { name: '브레스 업그레이드 · 기회 1개' }).click();
    await page.clock.pauseAt(new Date('2026-10-18T15:01:00Z'));
    const standingBounds = await page.locator('.dragon-adult-standing').boundingBox();
    const standingScene = await page.locator('.dragon-scene').boundingBox();
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    // Then
    const image = page.locator('.dragon-adult-fire-breath img');
    const resident = page.locator('.dragon-resident');
    const position = await resident.getAttribute('style');
    for (let frame = 1; frame <= 76; frame++) {
      await expect(image).toHaveAttribute('src', `/assets/dragons/adult-fire/breath/${String(frame).padStart(3, '0')}.webp`);
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth === 1204 && node.naturalHeight === 679)).toBe(true);
      if (frame === 1) {
        const bounds = await image.boundingBox();
        const scene = await page.locator('.dragon-scene').boundingBox();
        // The first grounded forefoot shares the standing cell's native pixel scale and anchor.
        expect(bounds.width / 1204).toBeCloseTo(standingBounds.width / 800, 4);
        const standingFoot = { x: standingBounds.x - standingScene.x + standingBounds.width * 616.82 / 800, y: standingBounds.y - standingScene.y + standingBounds.height * 621 / 640 };
        const breathFoot = { x: bounds.x - scene.x + bounds.width * 624.05 / 1204, y: bounds.y - scene.y + bounds.height * 638 / 679 };
        expect(Math.hypot(breathFoot.x - standingFoot.x, breathFoot.y - standingFoot.y)).toBeLessThan(.1);
        const feet = bounds.y + bounds.height * 640 / 679;
        expect(feet).toBeGreaterThan(scene.y + scene.height * .9);
        expect(feet).toBeLessThan(scene.y + scene.height * .98);
      }
      await expect(page.getByRole('button', { name: '브레스 중' })).toBeDisabled();
      expect(await resident.getAttribute('style')).toBe(position);
      await page.clock.runFor(84);
    }
    await expect(image).toHaveCount(0);
    await expect(page.locator('.dragon-adult-standing')).toBeVisible();
    expect(fixture.state.credits).toBe(credits - 1);
    expect(fixture.state.dragons[0].upgradedSkills).toEqual(['breath']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // When: reduced motion shows a single peak pose then returns to standing.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '브레스', exact: true }).click();
    // Then
    await expect(image).toHaveAttribute('src', '/assets/dragons/adult-fire/breath/040.webp');
    await page.clock.runFor(300);
    await expect(image).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`번개 성체 날기 ${width}px: 업그레이드·이륙·날갯짓·역순 착지`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, credits: 1, dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: ['fly', 'breath'], upgradedSkills: ['breath'], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await expect(page.getByRole('button', { name: '날기', exact: true })).toHaveCount(0);
    // When
    await page.getByRole('button', { name: '날기 업그레이드 · 기회 1개' }).click();
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await page.getByRole('button', { name: '날기', exact: true }).click();
    // Then
    const image = page.locator('.dragon-adult-thunder-flight img');
    const takeoff = [1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32];
    const hover = [33, 35, 37, 39, 41, 43, 44, 43, 41, 39, 37, 35];
    const check = async frame => {
      const motion = typeof frame === "number" ? "flight" : "move";
      const number = typeof frame === "number" ? frame : frame.slice(5);
      await expect(image).toHaveAttribute('src', `/assets/dragons/adult-thunder/${motion}/${String(number).padStart(3, '0')}.webp`);
      await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth === 1204 && el.naturalHeight === 679)).toBe(true);
      await expect(page.getByRole('button', { name: '브레스', exact: true })).toBeDisabled();
      const bounds = await image.boundingBox();
      const scene = await page.locator('.dragon-scene').boundingBox();
      // Check visible artwork bounds, including the highest wing and lowest tail.
      const visible = motion === "move" ? ({ 1: [136,115,825,582], 4: [138,90,825,580], 7: [132,31,826,588], 10: [125,1,844,599], 13: [123,2,873,610], 16: [133,123,903,609], 19: [142,230,924,589], 22: [141,207,935,572], 25: [134,175,938,564], 27: [126,139,941,572], 30: [120,33,943,583], 33: [121,1,943,584], 36: [128,1,943,577], 39: [144,141,943,573], 41: [152,228,943,566], 43: [153,240,942,553], 45: [147,213,943,567], 47: [137,157,944,561] }[number]) : { 1: [236, 126, 815, 604], 13: [178, 1, 823, 602], 23: [183, 86, 821, 671], 44: [136, 100, 821, 647] }[number];
      if (visible) {
        const [sourceLeft, top, sourceRight, bottom] = visible;
        const mirrored = await image.evaluate(el => getComputedStyle(el.closest('.dragon-resident')).transform.startsWith('matrix(-'));
        const left = mirrored ? 1204 - sourceRight : sourceLeft;
        const right = mirrored ? 1204 - sourceLeft : sourceRight;
        expect(bounds.x + left / 1204 * bounds.width).toBeGreaterThanOrEqual(scene.x);
        expect(bounds.x + right / 1204 * bounds.width).toBeLessThanOrEqual(scene.x + scene.width);
        expect(bounds.y + top / 679 * bounds.height).toBeGreaterThanOrEqual(scene.y);
        expect(bounds.y + bottom / 679 * bounds.height).toBeLessThanOrEqual(scene.y + scene.height);
      }
      if (number === 1) {
        const feet = bounds.y + 604 / 679 * bounds.height;
        expect(feet).toBeGreaterThan(scene.y + scene.height * .9);
        expect(feet).toBeLessThan(scene.y + scene.height * .97);
      }
      await page.clock.runFor(84);
    };
    for (const number of takeoff) await check(number);
    for (let loop = 0; loop < 3; loop++) for (const number of hover) await check(number);
    await expect(image).toHaveAttribute('src', /flight\/033.webp$/);
    // When: horizontal flight starts only after an actual mouse drag.
    const sceneNode = page.locator('.dragon-scene');
    await sceneNode.scrollIntoViewIfNeeded();
    const area = await sceneNode.boundingBox();
    const resident = page.locator('.dragon-resident');
    const initialLeft = await resident.evaluate(el => parseFloat(el.style.left));
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width / 2 + 44, area.y + area.height / 2);
    for (const number of hover) await check(number);
    const transition = [1, 4, 7, 10, 13, 16, 19, 22, 25];
    for (const number of transition) await check(`move-${number}`);
    const loop = [27, 30, 33, 36, 39, 41, 43, 45, 47];
    // Then: three cycles include the final-to-first seam and right scene edge.
    for (let cycle = 0; cycle < 3; cycle++) for (const number of loop) await check(`move-${number}`);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(initialLeft);
    await expect(resident).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    // When: reverse the same drag; verify mirrored artwork also stays in the scene.
    await page.mouse.move(area.x + area.width / 2 - 44, area.y + area.height / 2);
    const right = await resident.evaluate(el => parseFloat(el.style.left));
    for (let cycle = 0; cycle < 3; cycle++) for (const number of loop) await check(`move-${number}`);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeLessThan(right);
    await expect(resident).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
    // When: stop dragging, complete this wingbeat, and reverse into hover.
    await page.mouse.up();
    const stopped = await resident.evaluate(el => el.style.left);
    for (const number of loop) await check(`move-${number}`);
    for (const number of [...transition].reverse()) await check(`move-${number}`);
    await expect(image).toHaveAttribute('src', /flight\/033.webp$/);
    expect(await resident.evaluate(el => el.style.left)).toBe(stopped);
    // When
    await page.getByRole('button', { name: '날기', exact: true }).click();
    // Then
    for (const number of hover) await check(number);
    for (const number of [...takeoff].reverse()) await check(number);
    await expect(image).toHaveCount(0);
    await expect(page.getByRole('img', { name: '번개 성체 드래곤', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toBeEnabled();
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.dragons[0].upgradedSkills).toEqual(['breath', 'fly']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '날기', exact: true }).click();
    // Then
    await expect(image).toHaveAttribute('src', /flight\/033.webp$/);
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await expect(image).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`불 성체 비행 ${width}px: 대기·드래그 양방향 비행·역순 착륙`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: ['fly', 'breath'], upgradedSkills: ['fly', 'breath'], version: 0 }] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    // When
    await page.getByRole('button', { name: '날기', exact: true }).click();
    const image = page.locator('.dragon-adult-fire-flight img');
    const move = [26, 27, 28, 29, 30, 31, 32, 33, 32, 31, 30, 29, 28, 27];
    const hover = [34, 35, 36, 37, 38, 39, 40, 41, 42];
    const check = async (number, ms) => {
      // Then: verify decoded native artwork, including visible wing/tail bounds.
      await expect(image).toHaveAttribute('src', `/assets/dragons/adult-fire/flight/${String(number).padStart(3, '0')}.webp`);
      await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth === 1204 && el.naturalHeight === 679)).toBe(true);
      const visible = await image.evaluate(el => {
        const canvas = document.createElement('canvas'); canvas.width = 1204; canvas.height = 679;
        const ctx = canvas.getContext('2d'); ctx.drawImage(el, 0, 0);
        const data = ctx.getImageData(0, 0, 1204, 679).data;
        let left = 1204, top = 679, right = 0, bottom = 0;
        for (let y = 0; y < 679; y++) for (let x = 0; x < 1204; x++) if (data[(y * 1204 + x) * 4 + 3] > 32) {
          left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
        }
        return { left, top, right, bottom };
      });
      const bounds = await image.boundingBox();
      const scene = await page.locator('.dragon-scene').boundingBox();
      const facingLeft = await page.locator('.dragon-resident').evaluate(el => getComputedStyle(el).transform.startsWith('matrix(-1'));
      const left = facingLeft ? 1204 - visible.right : visible.left;
      const right = facingLeft ? 1204 - visible.left : visible.right;
      expect(bounds.x + left / 1204 * bounds.width).toBeGreaterThanOrEqual(scene.x);
      expect(bounds.x + right / 1204 * bounds.width).toBeLessThanOrEqual(scene.x + scene.width);
      expect(bounds.y + visible.top / 679 * bounds.height).toBeGreaterThanOrEqual(scene.y);
      expect(bounds.y + visible.bottom / 679 * bounds.height).toBeLessThanOrEqual(scene.y + scene.height);
      await expect(page.getByRole('button', { name: '브레스', exact: true })).toBeDisabled();
      await page.clock.runFor(ms);
    };
    for (let number = 1; number <= 25; number++) await check(number, 84);
    for (const number of hover) await check(number, 160);
    await expect(image).toHaveAttribute('src', /034.webp$/);
    const resident = page.locator('.dragon-resident');
    const scene = await page.locator('.dragon-scene').boundingBox();
    const origin = { x: scene.x + scene.width * .5, y: scene.y + scene.height * .4 };
    const initialLeft = await resident.evaluate(el => parseFloat(el.style.left));
    await page.mouse.move(origin.x, origin.y);
    await page.mouse.down();
    await page.mouse.move(origin.x + 60, origin.y);
    await expect(image).toHaveAttribute('src', /026.webp$/);
    for (let loop = 0; loop < 3; loop++) for (const number of move) await check(number, 100);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(initialLeft);
    await expect(resident).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await page.mouse.move(origin.x - 60, origin.y);
    for (const number of move) await check(number, 100);
    expect(await resident.evaluate(el => parseFloat(el.style.left))).toBeLessThan(22);
    await expect(resident).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
    await page.mouse.up();
    await expect(image).toHaveAttribute('src', /034.webp$/);
    const stopped = await resident.evaluate(el => el.style.left);
    for (const number of hover) await check(number, 160);
    expect(await resident.evaluate(el => el.style.left)).toBe(stopped);
    await expect(image).toHaveAttribute('src', /034.webp$/);
    // When
    await page.getByRole('button', { name: '내려앉기', exact: true }).click();
    // Then: finish the wing cycle before reversing every takeoff pose.
    for (const number of hover) await check(number, 160);
    for (let number = 25; number >= 1; number--) await check(number, 84);
    await expect(image).toHaveCount(0);
    await expect(page.getByRole('button', { name: '브레스', exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await page.clock.runFor(84);
    // Then
    await expect(image).toHaveAttribute('src', /025.webp$/);
    await page.clock.runFor(1);
    await page.getByRole('button', { name: '내려앉기', exact: true }).click();
    await expect(image).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`불 성체 꼬리 공격 ${width}px: 업그레이드 후 62장과 서기 전환`, async ({ childCompletion: { page } }) => {
    // Given
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, credits: 1, dragons: [
      { id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: ['tail-attack', 'fly', 'breath'], upgradedSkills: ['fly', 'breath'], version: 0 },
    ] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const attack = page.getByRole('button', { name: '꼬리 공격', exact: true });
    await expect(attack).toHaveCount(0);

    // When
    await page.getByRole('button', { name: '꼬리 공격 업그레이드 · 기회 1개' }).click();
    await attack.click();

    // Then
    const stage = page.getByRole('img', { name: '꼬리 공격하는 불 성체 드래곤' });
    const image = stage.locator('img');
    const idle = page.locator('.dragon-idle .dragon-adult-standing');
    await expect.poll(() => image.evaluate(node => [node.naturalWidth, node.naturalHeight])).toEqual([1204, 679]);
    for (const name of ['꼬리 공격 중', '날기', '브레스']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
    }
    await page.clock.runFor(60);
    await expect(image).toHaveAttribute('src', '/assets/dragons/adult-fire/tail-attack/001.webp');
    await page.clock.runFor(3);
    for (let frame = 2; frame <= 62; frame++) {
      await expect(image).toHaveAttribute('src', `/assets/dragons/adult-fire/tail-attack/${String(frame).padStart(3, '0')}.webp`);
      if (frame < 62) await page.clock.runFor(63);
    }
    await expect(stage.locator('.dragon-adult-standing')).toBeVisible();
    expect(await image.evaluate(node => getComputedStyle(node).animationDuration)).toBe('0.34s');
    await page.clock.runFor(400);
    await expect(idle).toBeVisible();
    expect(fixture.state.dragons[0].upgradedSkills).toContain('tail-attack');
    expect(fixture.state.credits).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await attack.click();

    // Then
    await expect(image).toHaveAttribute('src', '/assets/dragons/adult-fire/tail-attack/042.webp');
    await page.clock.runFor(300);
    await expect(idle).toBeVisible();
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await expect(attack).toBeDisabled();
  });
}

for (const width of [390, 1280]) {
  test(`번개 성체 꼬리 공격 ${width}px: 업그레이드 후 55장 재생과 서기 복귀`, async ({ childCompletion: f }) => {
    // Given
    const { page } = f;
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, { totalDays: 18, credits: 1, dragons: [
      { id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'thunder', decor: decor(), skills: ['tail-attack', 'fly', 'breath'], upgradedSkills: ['fly', 'breath'], version: 0 },
    ] });
    fixture.state.catalog.push({ id: 'thunder-grapes', name: '번개 포도', art: 'thunder-grapes', kind: 'food', free: false });
    fixture.state.owned.push('thunder-grapes');
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const attack = page.getByRole('button', { name: '꼬리 공격', exact: true });
    await expect(attack).toHaveCount(0);

    // When
    await page.getByRole('button', { name: '꼬리 공격 업그레이드 · 기회 1개' }).click();
    await page.reload();
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    await attack.click();

    // Then
    const stage = page.locator('.dragon-adult-thunder-tail-attack');
    const image = stage.locator('img');
    const idle = page.getByRole('img', { name: '번개 성체 드래곤', exact: true });
    await expect(stage).toBeVisible();
    for (const name of ['꼬리 공격 중', '날기', '브레스', '먹이 주기']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
    }
    await expect.poll(() => image.evaluate(node => [node.naturalWidth, node.naturalHeight])).toEqual([1204, 679]);
    const schedule = [[6, 65], [15, 75], [26, 42], [36, 55], [55, 48]];
    let frame = 1;
    for (const [last, duration] of schedule) {
      for (; frame <= last; frame++) {
        await expect(image).toHaveAttribute('src', `/assets/dragons/adult-thunder/tail-attack/${String(frame).padStart(3, '0')}.webp`);
        await page.clock.runFor(duration);
      }
    }
    await expect(idle).toBeVisible();
    await expect(attack).toBeEnabled();
    expect(fixture.state.credits).toBe(0);
    expect(fixture.state.dragons[0].upgradedSkills).toEqual(['fly', 'breath', 'tail-attack']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await attack.click();

    // Then
    await expect(image).toHaveAttribute('src', '/assets/dragons/adult-thunder/tail-attack/022.webp');
    await page.clock.runFor(300);
    await expect(idle).toBeVisible();
    await page.getByRole('button', { name: '날기', exact: true }).click();
    await expect(attack).toBeDisabled();
  });
}

for (const width of [390, 1280]) {
  test(`불 성체 걷기 ${width}px: 좌우 드래그·경계·서기 복귀`, async ({ childCompletion: { page } }) => {
    // Given
    await page.setViewportSize({ width, height: 950 });
    await dragonFixture(page, { dragons: [
      { id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'fire', decor: decor(), skills: [], version: 0 },
    ] });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const scene = page.getByLabel('드래곤의 공간');
    await scene.scrollIntoViewIfNeeded();
    const bounds = await scene.boundingBox();
    const x = Math.round(bounds.x + bounds.width * .5);
    const y = Math.round(bounds.y + bounds.height * .45);
    const cdp = width === 390 ? await page.context().newCDPSession(page) : null;
    if (cdp) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const start = async () => {
      if (cdp) await touch('touchStart', [{ x, y }]);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
      }
    };
    const move = (dx, dy = 0) => cdp ? touch('touchMove', [{ x: x + dx, y: y + dy }]) : page.mouse.move(x + dx, y + dy);
    const end = () => cdp ? touch('touchEnd', []) : page.mouse.up();
    const resident = scene.locator('.dragon-resident');
    const walk = scene.getByRole('img', { name: '걷는 불 성체 드래곤' });
    const idle = scene.getByRole('img', { name: '성체', exact: true });
    const left = () => resident.evaluate(node => parseFloat(node.style.left));
    const initial = await left();

    // When
    await start();
    await move(0, 40);
    await page.clock.runFor(250);

    // Then
    expect(await left()).toBe(initial);
    await expect(walk).toHaveCount(0);

    // When
    await move(55);
    await expect(walk).toBeVisible();
    await page.clock.runFor(250);

    // Then
    expect(await left()).toBeGreaterThan(initial);
    await expect(idle).toBeHidden();
    const frames = await walk.evaluate(node => {
      const animations = node.getAnimations();
      for (const animation of animations) animation.pause();
      return Array.from({ length: 17 }, (_, frame) => {
        for (const animation of animations) animation.currentTime = (frame + .5) * 1000 / 12;
        const css = getComputedStyle(node);
        return [css.backgroundPositionX, css.backgroundPositionY].map(value => Math.round(parseFloat(value) * .03));
      });
    });
    expect(frames).toEqual(Array.from({ length: 17 }, (_, frame) => [frame % 4, Math.floor(frame / 4) % 4]));

    // When
    await page.clock.runFor(1000);

    // Then
    expect(await left()).toBe(22);
    await expect(idle).toBeVisible();
    await expect(walk).toHaveCount(0);

    // When
    await move(-55);
    await page.clock.runFor(250);
    await expect(walk).toBeVisible();
    await end();
    const released = await left();
    await page.clock.runFor(250);

    // Then
    expect(released).toBeLessThan(22);
    expect(await left()).toBe(released);
    await expect(idle).toBeVisible();
    await expect(resident).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');

    // When
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await start();
    await move(-55);
    await page.clock.runFor(250);

    // Then
    expect(await left()).toBeLessThan(released);
    await expect(idle).toBeVisible();
    await expect(walk).toBeHidden();
    await end();
  });
}

for (const width of [390, 1280]) {
  test(`얼음 아기 스킬과 먹이 ${width}px: 얼음 원화와 기존 지상·공중 조작을 사용한다`, async ({ childCompletion: { page } }) => {
    // Given
    await page.setViewportSize({ width, height: 950 });
    const fixture = await dragonFixture(page, {
      totalDays: 12, credits: 4, owned: ['aurora-star'],
      dragons: [{ id: 'dragon-1', egg: 0, days: 12, selectedDate: '2026-10-01', element: 'ice', decor: decor(), skills: [], version: 0 }],
    });
    await openChild(page);
    await page.getByRole('button', { name: '드래곤', exact: true }).click();
    const scene = page.getByLabel('드래곤의 공간');
    const action = name => page.getByRole('button', { name, exact: true });
    const fly = action('날기'), feed = action('먹이 주기'), breath = action('브레스');
    const attack = action('꼬리 공격'), clone = action('분신 놀이');

    // When
    for (const skill of ['날기', '꼬리 공격', '브레스', '분신']) await action(`${skill} 배우기 · 기회 1개`).click();

    // Then
    expect(fixture.state.credits).toBe(0);
    const sheets = await page.evaluate(async () => Promise.all(['flight-takeoff', 'flight-move', 'tail-attack', 'breath', 'eat'].map(async motion => {
      const image = new Image();
      image.src = `/assets/dragons/baby/ice-${motion}.webp`;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    })));
    expect(sheets).toEqual([[2400, 1600], [2400, 1600], [2400, 1600], [2880, 1600], [2880, 2400]]);

    await fly.click();
    await expect(scene.locator('.dragon-flight-frame')).toHaveCSS('background-image', /ice-flight-takeoff/);
    for (const button of [feed, breath, attack, clone]) await expect(button).toBeDisabled();
    await page.clock.runFor(800);
    const hover = scene.getByRole('img', { name: '공중에 머무는 아기 드래곤' });
    await expect(hover.locator('.dragon-flight-frame')).toHaveCSS('background-image', /ice-flight-move/);
    await scene.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const box = await scene.boundingBox();
    const x = box.x + box.width * .5, y = box.y + box.height * .6;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.clock.runFor(32);
    await expect(scene.locator('.dragon-stick')).toBeVisible();
    await page.mouse.move(x - 45, y);
    await page.clock.runFor(300);
    await expect(scene.getByRole('img', { name: '비행하는 아기 드래곤' })).toBeVisible();
    await expect(scene.locator('.dragon-resident')).toHaveCSS('transform', /matrix\(-1,/);
    await page.mouse.up();
    await expect(hover).toBeVisible();
    await fly.click();
    await page.clock.runFor(800);
    await expect(attack).toBeEnabled();

    await attack.click();
    await expect(scene.locator('.dragon-tail-attack-frame')).toHaveCSS('background-image', /ice-tail-attack/);
    await expect(feed).toBeDisabled();
    await page.clock.runFor(1250);
    await breath.click();
    await expect(scene.locator('.dragon-fire-breath-frame')).toHaveCSS('background-image', /ice-breath/);
    const breathFrames = [550, 300, 250, 650, 350, 200];
    for (const [frame, duration] of breathFrames.entries()) {
      await expect(scene.locator('.dragon-fire-breath-frame')).toHaveCSS('background-position', `${frame % 3 * 50}% ${Math.floor(frame / 3) * 100}%`);
      await page.clock.runFor(duration);
    }
    await expect(feed).toBeEnabled();
    await feed.click();
    const eating = scene.getByRole('img', { name: '오로라 별쿠키 먹는 아기 드래곤' });
    await expect(eating.locator('image').first()).toHaveAttribute('href', '/assets/dragons/baby/ice-eat.webp');
    await page.clock.runFor(1400);
    await expect(eating.locator('[data-role=food]')).toHaveAttribute('data-state', 'starBite');
    await page.clock.runFor(4300);
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    expect(fixture.state.credits).toBe(0);

    await page.evaluate(() => { Math.random = () => .4; });
    await clone.click();
    const teacher = scene.locator('.clone-teacher');
    await expect(teacher.locator('.clone-pose')).toHaveCSS('background-size', '400% 100%');
    await page.clock.runFor(800);
    await expect(teacher.locator('.clone-pose')).toHaveCSS('background-position', '100% 0%');
    await page.evaluate(() => { Math.random = () => .999; });
    await action('새로 놀기').click();
    await expect(teacher.locator('.dragon-fire-breath-frame')).toHaveCSS('background-image', /ice-breath/);
    await page.clock.runFor(10200);
    await expect(scene.locator('.clone-candidate')).toHaveCount(3);
    await action('놀이 끝내기').click();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await breath.click();
    await expect(scene.locator('.dragon-fire-breath-frame')).toHaveCSS('background-position', '0% 100%');
    await page.clock.runFor(310);
    await expect(scene.locator('.dragon-idle')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('얼음 성체 전용 원화로 걷기·꼬리 공격·브레스·비행을 이어간다', async ({ childCompletion: { page } }) => {
  // Given
  const skills = ['fly', 'tail-attack', 'breath'];
  const thunderRequests = [];
  page.on('request', request => {
    if (request.url().includes('/adult-thunder/')) thunderRequests.push(request.url());
  });
  await dragonFixture(page, { dragons: [{ id: 'dragon-1', egg: 0, days: 18, selectedDate: '2026-10-01', element: 'ice', decor: decor(), skills, upgradedSkills: skills, version: 0 }] });
  await openChild(page);
  await page.getByRole('button', { name: '드래곤', exact: true }).click();
  const scene = page.locator('.dragon-scene');
  const drag = async () => {
    await scene.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await scene.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + 35, y + height / 2);
  };
  const checkFrames = async (action, sheet, order, durations) => {
    const image = scene.locator(`.dragon-adult-ice-${action} img`);
    for (const [i, frame] of order.entries()) {
      await expect(image).toHaveAttribute('src', `/assets/dragons/adult-ice/${sheet}-${frame}.webp`);
      await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBe(480);
      await page.clock.runFor(durations[i]);
    }
  };
  // When
  await drag();
  // Then
  await expect(scene.locator('.dragon-adult-ice-walk')).toBeVisible();
  await page.mouse.up();
  // When / Then
  await page.getByRole('button', { name: '꼬리 공격', exact: true }).click();
  await checkFrames('tail-attack', 'attack', [6, 7, 8, 7, 6], [400, 130, 380, 180, 240]);
  await page.getByRole('button', { name: '브레스', exact: true }).click();
  await checkFrames('breath', 'attack', [0, 1, 2, 3, 2, 4, 5], [460, 200, 170, 580, 180, 260, 220]);
  await page.getByRole('button', { name: '날기', exact: true }).click();
  await checkFrames('flight', 'air', [0, 1, 2], [165, 165, 165]);
  await drag();
  await checkFrames('flight', 'air', [3, 4, 5, 4, 2, 6, 7, 8, 7], Array(9).fill(165));
  await page.mouse.up();
  expect(thunderRequests).toEqual([]);
});
