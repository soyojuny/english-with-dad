import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DragonScene } from "../../app/dragon-scene";
import { defaultDragonDecor } from "../../lib/dragon-data";
import type { Dragon } from "../../lib/dragon-types";

const decor = defaultDragonDecor();
const dragon: Dragon = { id: "fire", egg: 0, selectedDate: "", days: 18, element: "fire", skills: ["fly", "breath"], upgradedSkills: ["fly", "breath"], decor, version: 0 };
const tick = async (ms = 84) => { await act(async () => vi.advanceTimersByTime(ms)); };
const image = (view: ReturnType<typeof render>) => view.container.querySelector(".dragon-adult-fire-flight img")?.getAttribute("src");
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.resolve(); } });
});

test("불 성체는 이륙 후 날갯짓을 마치고 이륙 전체를 역순 재생해 땅에 선다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then: launch is complete before landing becomes available; breath is locked.
  for (let frame = 1; frame <= 25; frame++) {
    expect(image(view)).toMatch(new RegExp(`${String(frame).padStart(3, "0")}.webp$`));
    expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(true);
    await tick();
  }
  // When: request landing during the wing cycle.
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "내려앉기" })));
  for (const frame of [34, 35, 36, 37, 38, 39, 40, 41, 42]) {
    expect(image(view)).toMatch(new RegExp(`${String(frame).padStart(3, "0")}.webp$`));
    await tick(160);
  }
  // Then: every takeoff pose is visited in reverse, including grounded pose 001.
  for (let frame = 25; frame >= 1; frame--) {
    expect(image(view)).toMatch(new RegExp(`${String(frame).padStart(3, "0")}.webp$`));
    await tick();
  }
  expect(image(view)).toBeUndefined();
  expect(screen.getByRole("img", { name: "성체" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(false);
});

test("일시정지는 이륙 자세를 유지하고 재개 후 계속한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  await tick();
  // When
  view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} paused />);
  await act(async () => vi.advanceTimersByTime(10000));
  // Then
  expect(image(view)).toMatch(/002.webp$/);
  await act(async () => view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} />));
  await tick();
  expect(image(view)).toMatch(/003.webp$/);
});

test.each([
  { days: 18, skills: ["fly"], upgradedSkills: [] },
  { days: 30, skills: [], upgradedSkills: ["fly"] },
  { days: 18, skills: ["fly"], upgradedSkills: ["fly"], element: "ice" },
] as const)("성체 날기 습득·업그레이드·속성이 맞지 않으면 날기를 제공하지 않는다", entry => {
  // Given: invalid skill strings are excluded by the domain type.
  const candidate: Dragon = { ...dragon, ...entry, skills: [...entry.skills], upgradedSkills: [...entry.upgradedSkills] };
  // When
  render(<DragonScene dragon={candidate} decor={decor} catalog={[]} />);
  // Then
  expect(screen.queryByRole("button", { name: "날기" })).toBeNull();
});

test("움직임 줄이기는 공중 정지 자세와 지상 서기로 즉시 전환한다", async () => {
  // Given
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  await tick();
  // Then
  expect(image(view)).toMatch(/025.webp$/);
  await act(async () => vi.advanceTimersByTime(5000));
  expect(image(view)).toMatch(/025.webp$/);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "내려앉기" })));
  expect(image(view)).toBeUndefined();
});

test("이미지 오류는 지상으로 복귀하고 다시 날 수 있다", async () => {
  // Given
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.reject(new Error("decode")); } });
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  expect(image(view)).toBeUndefined();
  expect(screen.getByText("날기 이미지를 불러오지 못했어요. 다시 눌러 주세요.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "날기" }) as HTMLButtonElement).disabled).toBe(false);
});

test("편집 모드로 전환하면 비행을 취소하고 복귀 시 지상에서 시작한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // When
  await act(async () => view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} editing />));
  // Then
  expect(image(view)).toBeUndefined();
  expect(screen.queryByRole("button", { name: "날기" })).toBeNull();
  await act(async () => view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} />));
  expect(image(view)).toBeUndefined();
  expect(screen.getByRole("button", { name: "날기" }).getAttribute("aria-pressed")).toBe("false");
});

test("성장 17일에는 성체 원화를 제공하지 않고 기존 아기 날기를 유지한다", async () => {
  // Given
  const baby = { ...dragon, days: 17 };
  // When
  const view = render(<DragonScene dragon={baby} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  expect(view.container.querySelector(".dragon-adult-fire-flight")).toBeNull();
  expect(screen.getByRole("img", { name: "날아오르는 아기 드래곤" })).toBeTruthy();
});

test("공중 8자세는 1.4초 왕복하며 두 반복 경계에서 끝 자세를 중복하지 않는다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < 25; i++) await tick();
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 1, clientX: 100, clientY: 50 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 140, clientY: 50 }));
  // When: traverse two complete cycles, including both wrap boundaries.
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const frame of [26, 27, 28, 29, 30, 31, 32, 33, 32, 31, 30, 29, 28, 27]) {
      // Then
      expect(image(view)).toMatch(new RegExp(`${String(frame).padStart(3, "0")}.webp$`));
      await tick(100);
    }
  }
  expect(image(view)).toMatch(/026.webp$/);
  expect(screen.queryByRole("button", { name: "착륙하는 중" })).toBeNull();
});

test("공중 크기는 이륙 직전 크기의 85% 이상을 유지하고 착지 시 같은 크기로 돌아온다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scale = () => Number(view.container.querySelector<HTMLElement>('.dragon-adult-fire-flight img')?.style.transform.match(/scale\(([^)]+)\)/)?.[1]);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  const groundedScale = scale();
  // When
  for (let i = 0; i < 25; i++) await tick();
  // Then
  expect(scale()).toBeGreaterThanOrEqual(groundedScale * .85);
  expect(scale()).toBeLessThanOrEqual(groundedScale);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "내려앉기" })));
  for (let i = 0; i < 9; i++) await tick(160);
  for (let i = 0; i < 24; i++) await tick();
  // Then: the grounded pose is displayed before returning to standing.
  expect(image(view)).toMatch(/001.webp$/);
  expect(scale()).toBe(groundedScale);
});

test("이륙 뒤 입력이 없으면 이동 비행 대신 공중 대기 원화를 재생한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < 25; i++) await tick();
  // Then
  expect(image(view)).toMatch(/034.webp$/);
});

 test("공중 드래그는 양방향으로 이동하고 놓거나 취소하면 대기로 복귀한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  const resident = view.container.querySelector<HTMLElement>(".dragon-resident")!;
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < 25; i++) await tick();
  const start = parseFloat(resident.style.left);
  // When
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 1, clientX: 100, clientY: 50 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 150, clientY: 50 }));
  await tick(300);
  // Then
  expect(screen.getByLabelText("비행하는 불 성체 드래곤")).toBeTruthy();
  expect(parseFloat(resident.style.left)).toBeGreaterThan(start);
  expect(resident.style.transform).toBe("scaleX(1)");
  const right = parseFloat(resident.style.left);
  // When
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 50, clientY: 50 }));
  await tick(300);
  // Then
  expect(parseFloat(resident.style.left)).toBeLessThan(right);
  expect(resident.style.transform).toBe("scaleX(-1)");
  // When
  await act(async () => fireEvent.pointerUp(scene, { pointerId: 1 }));
  // Then
  expect(image(view)).toMatch(/034.webp$/);
  const stopped = resident.style.left;
  await tick(500);
  expect(resident.style.left).toBe(stopped);
  // When: vertical-only input stays idle; cancellation also releases the control.
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 2, clientX: 100, clientY: 50 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 2, clientX: 100, clientY: 100 }));
  await tick(100);
  // Then
  expect(screen.queryByLabelText("비행하는 불 성체 드래곤")).toBeNull();
  await act(async () => fireEvent.pointerCancel(scene, { pointerId: 2 }));
  expect(view.container.querySelector(".dragon-stick")).toBeNull();
});
