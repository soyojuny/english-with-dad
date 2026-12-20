import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DragonScene } from "../../app/dragon-scene";
import { defaultDragonDecor } from "../../lib/dragon-data";
import type { Dragon } from "../../lib/dragon-types";

const decor = defaultDragonDecor();
const dragon: Dragon = { id: "thunder", egg: 0, selectedDate: "", days: 18, element: "thunder", skills: ["fly", "breath"], upgradedSkills: ["fly", "breath"], decor, version: 0 };
const takeoff = [1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32];
const hover = [33, 35, 37, 39, 41, 43, 44, 43, 41, 39, 37, 35];
const tick = () => act(async () => { vi.advanceTimersByTime(1000 / 12); });
const image = () => document.querySelector(".dragon-adult-thunder-flight img");
const expectFrame = (frame: number | string) => {
  const motion = typeof frame === "number" ? "flight" : "move";
  const number = typeof frame === "number" ? frame : frame.slice(5);
  expect(image()?.getAttribute("src")).toBe(`/assets/dragons/adult-thunder/${motion}/${String(number).padStart(3, "0")}.webp`);
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.resolve(); } });
});

test("이륙 후 입력 없이는 공중 대기를 반복하고 정확한 역순으로 착지한다", async () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  for (const number of takeoff) {
    expectFrame(number);
    expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(true);
    await tick();
  }
  // Complete three loops to check both turning points and the last-to-first boundary.
  for (let loop = 0; loop < 3; loop++) {
    for (const number of hover) { expectFrame(number); await tick(); }
  }
  expectFrame(33);
  // When: landing waits for the remainder of this wingbeat cycle.
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  for (const number of hover) { expectFrame(number); await tick(); }
  for (const number of [...takeoff].reverse()) { expectFrame(number); await tick(); }
  expect(image()).toBeNull();
  expect(screen.getByRole("img", { name: "번개 성체 드래곤" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(false);
});

test("일시정지는 현재 자세를 유지하고 재개하면 다음 자세로 진행한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  await tick();
  // When
  view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} paused />);
  await act(async () => vi.advanceTimersByTime(10000));
  // Then
  expectFrame(4);
  // When
  await act(async () => view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} />));
  await tick();
  // Then
  expectFrame(6);
});

test("움직임 줄이기는 한 자세로 공중에 머물고 다시 누르면 바로 서기로 돌아온다", async () => {
  // Given
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  await act(async () => vi.advanceTimersByTime(10000));
  // Then
  expectFrame(33);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  expect(image()).toBeNull();
});

test.each([
  { skills: ["fly"], upgradedSkills: [] },
  { skills: [], upgradedSkills: ["fly"] },
  { days: 18, element: null, skills: ["fly"], upgradedSkills: ["fly"] },
] as const)("습득과 업그레이드·속성이 맞지 않으면 성체 날기를 제공하지 않는다: %j", entry => {
  // Given
  const candidate: Dragon = { ...dragon, ...entry, skills: [...entry.skills], upgradedSkills: [...entry.upgradedSkills] };
  // When
  render(<DragonScene dragon={candidate} decor={decor} catalog={[]} />);
  // Then
  expect(screen.queryByRole("button", { name: "날기" })).toBeNull();
});

test("이미지 오류는 서기로 복귀하며 다시 시도할 수 있다", async () => {
  // Given
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.reject(new Error("failed")); } });
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  expect(image()).toBeNull();
  expect(screen.getByText("날기 이미지를 불러오지 못했어요. 다시 눌러 주세요.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "날기" }) as HTMLButtonElement).disabled).toBe(false);
});

test("공간 꾸미기로 전환하면 비행을 취소하고 서기로 복귀한다", async () => {
  // Given
  const view = render(<DragonScene dragon={{ ...dragon, days: 30 }} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // When
  view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} editing />);
  // Then
  expect(image()).toBeNull();
  expect(screen.queryByRole("button", { name: "날기" })).toBeNull();
});

test("느린 다음 이미지가 준비될 때까지 현재 자세를 유지한다", async () => {
  // Given
  let ready: (() => void) | undefined;
  vi.stubGlobal("Image", class {
    src = "";
    decode() { return this.src.endsWith("004.webp") ? new Promise<void>(resolve => { ready = resolve; }) : Promise.resolve(); }
  });
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // When
  await tick();
  await act(async () => vi.advanceTimersByTime(5000));
  // Then
  expectFrame(1);
  // When
  await act(async () => ready?.());
  // Then
  expectFrame(4);
});

test("이륙 중 다른 드래곤을 선택하면 이전 비행과 예약 동작이 남지 않는다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  await tick();
  // When
  view.rerender(<DragonScene dragon={{ ...dragon, id: "another" }} decor={decor} catalog={[]} />);
  await act(async () => vi.advanceTimersByTime(5000));
  // Then
  expect(image()).toBeNull();
  expect(screen.getByRole("img", { name: "번개 성체 드래곤" })).toBeTruthy();
});

test("비행 중 움직임 줄이기를 해제해도 지상 이륙을 다시 시작하지 않는다", async () => {
  // Given
  const query = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("matchMedia", vi.fn(() => query));
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // When
  await act(async () => {
    query.matches = false;
    for (const [, update] of query.addEventListener.mock.calls) update();
  });
  await tick();
  // Then
  expectFrame(35);
  expect(screen.getByRole("img", { name: "공중에 머무는 번개 성체 드래곤" })).toBeTruthy();
});

test("반복 첫 이미지 디코딩이 느려도 마지막에서 처음으로 제때 이어진다", async () => {
  // Given
  vi.stubGlobal("Image", class {
    src = "";
    decode() { return this.src.endsWith("flight/033.webp") ? new Promise<void>(resolve => setTimeout(resolve, 150)) : Promise.resolve(); }
  });
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < takeoff.length; i++) await tick();
  // When
  for (let loop = 0; loop < 3; loop++) {
    for (const number of hover) {
      // Then: lookahead decoding includes the next cycle instead of holding the last pose.
      expectFrame(number);
      await tick();
    }
  }
  expectFrame(33);
});


test.each(["mouse", "touch"])("%s 드래그에서만 수평 비행하고 좌우 반전·놓기·역순 공중 복귀를 지원한다", async pointerType => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  const resident = view.container.querySelector<HTMLElement>(".dragon-resident")!;
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < takeoff.length; i++) await tick();
  const start = parseFloat(resident.style.left);
  // When: drag right, finish the hover cycle, and extend into forward flight.
  await act(async () => {
    fireEvent.pointerDown(scene, { pointerId: 1, pointerType, button: 0, clientX: 100, clientY: 100 });
  });
  await act(async () => {
    fireEvent.pointerMove(scene, { pointerId: 1, pointerType, clientX: 140, clientY: 100 });
  });
  for (let i = 0; i < hover.length; i++) await tick();
  // Then
  const transition = [1, 4, 7, 10, 13, 16, 19, 22, 25];
  for (const number of transition) { expectFrame(`move-${number}`); await tick(); }
  const loop = [27, 30, 33, 36, 39, 41, 43, 45, 47];
  for (let cycle = 0; cycle < 3; cycle++) for (const number of loop) { expectFrame(`move-${number}`); await tick(); }
  expect(parseFloat(resident.style.left)).toBeGreaterThan(start);
  expect(resident.style.transform).toBe("scaleX(1)");
  // When: reverse direction without lifting the pointer.
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, pointerType, clientX: 60, clientY: 100 }));
  const right = parseFloat(resident.style.left);
  await tick();
  // Then
  expect(resident.style.transform).toBe("scaleX(-1)");
  expect(parseFloat(resident.style.left)).toBeLessThan(right);
  // When: releasing finishes this wingbeat, then reverses the transition.
  await act(async () => fireEvent.pointerUp(scene, { pointerId: 1 }));
  const stopped = resident.style.left;
  for (let i = 1; i < loop.length; i++) { expectFrame(`move-${loop[i]}`); await tick(); }
  for (const number of [...transition].reverse()) { expectFrame(`move-${number}`); await tick(); }
  // Then
  expectFrame(33);
  expect(screen.getByRole("img", { name: "공중에 머무는 번개 성체 드래곤" })).toBeTruthy();
  expect(resident.style.left).toBe(stopped);
});


test.each(["pointerCancel", "lostPointerCapture"] as const)("%s 시 전환 중인 자세에서 역순으로 공중 대기로 복귀한다", async cancel => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < takeoff.length; i++) await tick();
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 1, button: 0, clientX: 100, clientY: 100 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 140, clientY: 100 }));
  for (let i = 0; i < hover.length + 3; i++) await tick();
  expectFrame("move-10");
  // When
  await act(async () => fireEvent[cancel](scene, { pointerId: 1 }));
  await tick();
  // Then: turn around at the current pose, without jumping to the fully extended pose.
  for (const number of [10, 7, 4, 1]) { expectFrame(`move-${number}`); await tick(); }
  expectFrame(33);
});

test("지상·오른쪽 클릭·미세한 드래그·세로 드래그는 수평 비행을 시작하지 않는다", async () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간");
  const capturePointer = vi.fn();
  scene.setPointerCapture = capturePointer;
  // When: drag on the ground and release before takeoff.
  fireEvent.pointerDown(scene, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(scene, { pointerId: 1, clientX: 140, clientY: 100 });
  fireEvent.pointerUp(scene, { pointerId: 1 });
  // Then
  expect(image()).toBeNull();
  expect(capturePointer).toHaveBeenCalledExactlyOnceWith(1);
  capturePointer.mockClear();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < takeoff.length; i++) await tick();
  // When
  fireEvent.pointerDown(scene, { pointerId: 1, pointerType: "mouse", button: 2, clientX: 100, clientY: 100 });
  expect(scene.setPointerCapture).not.toHaveBeenCalled();
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 1, button: 0, clientX: 100, clientY: 100 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 105, clientY: 180 }));
  // Then
  for (let cycle = 0; cycle < 2; cycle++) for (const number of hover) { expectFrame(number); await tick(); }
});


test("수평 비행 중 날기를 누르면 입력을 잠그고 몸을 세운 뒤 역순 착지한다", async () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  for (let i = 0; i < takeoff.length; i++) await tick();
  await act(async () => fireEvent.pointerDown(scene, { pointerId: 1, button: 0, clientX: 100, clientY: 100 }));
  await act(async () => fireEvent.pointerMove(scene, { pointerId: 1, clientX: 140, clientY: 100 }));
  for (let i = 0; i < hover.length + 9; i++) await tick();
  expectFrame("move-27");
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "날기" })));
  // Then
  expect(scene.className).not.toContain("is-controllable");
  for (const number of [27, 30, 33, 36, 39, 41, 43, 45, 47]) { expectFrame(`move-${number}`); await tick(); }
  for (const number of [25, 22, 19, 16, 13, 10, 7, 4, 1]) { expectFrame(`move-${number}`); await tick(); }
  for (const number of [...takeoff].reverse()) { expectFrame(number); await tick(); }
  expect(image()).toBeNull();
  expect(screen.getByRole("img", { name: "번개 성체 드래곤" })).toBeTruthy();
});

test("얼음 성체는 전용 이륙·공중 대기·역순 착지 원화를 재생한다", async () => {
  // Given
  render(<DragonScene dragon={{ ...dragon, element: "ice" }} decor={decor} catalog={[]} />);
  const fly = screen.getByRole("button", { name: "날기" });
  // When
  await act(async () => fireEvent.click(fly));
  // Then
  for (const frame of [0, 1, 2, 3, 4, 5, 4, 2, 1, 0]) {
    if (frame === 3) await act(async () => fireEvent.click(fly));
    expect(document.querySelector(".dragon-adult-ice-flight img")?.getAttribute("src")).toBe(`/assets/dragons/adult-ice/air-${frame}.webp`);
    await act(async () => vi.advanceTimersByTime(165));
  }
  expect(screen.getByRole("img", { name: "얼음 성체 드래곤" })).toBeTruthy();
});
