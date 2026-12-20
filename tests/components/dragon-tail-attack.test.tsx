import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DragonScene } from "../../app/dragon-scene";
import { defaultDragonDecor } from "../../lib/dragon-data";
import type { Dragon } from "../../lib/dragon-types";

const decor = defaultDragonDecor();
const dragon: Dragon = { id: "thunder", egg: 0, selectedDate: "2026-11-10", days: 6, element: "thunder", skills: ["fly", "tail-attack"], decor, version: 0 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});

test("공격은 43번째 자세까지 표시하고 서기로 돌아가며 공격 중 이동·날기·연타를 막는다", () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  // When
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  // Then
  const sprite = view.container.querySelector<HTMLElement>(".dragon-tail-attack-frame")!;
  expect(sprite.style.backgroundImage).toContain("thunder-tail-attack.webp");
  expect(sprite.style.backgroundSize).toBe("600% 800%");
  expect(screen.getByRole("button", { name: "날기" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button", { name: "꼬리 공격 중" }).hasAttribute("disabled")).toBe(true);
  fireEvent.pointerDown(scene, { pointerId: 1, clientX: 20, clientY: 20 });
  fireEvent.pointerMove(scene, { pointerId: 1, clientX: 80, clientY: 20 });
  expect(screen.queryByLabelText("걷는 아기 드래곤")).toBeNull();
  expect(view.container.querySelector(".dragon-stick")).toBeNull();
  for (let i = 0; i < 42; i++) act(() => vi.advanceTimersToNextTimer());
  expect(sprite.style.backgroundPosition).toBe("0% 100%");
  act(() => vi.advanceTimersToNextTimer());
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
  expect(screen.getByRole("button", { name: "날기" }).hasAttribute("disabled")).toBe(false);
  expect(view.container.querySelector(".dragon-idle")).toBeTruthy();
  act(() => vi.advanceTimersByTime(4999));
  expect(screen.queryByLabelText("쉬는 아기 드래곤")).toBeNull();
});

test("앉은 상태에서 요청하면 역순으로 일어선 다음 공격하고 비행 중에는 공격을 막는다", () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  act(() => vi.advanceTimersByTime(5000));
  for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(300));
  // When
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  // Then
  expect(screen.getByLabelText("쉬는 아기 드래곤").className).toContain("is-rising");
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
  expect(screen.getByRole("button", { name: "날기" }).hasAttribute("disabled")).toBe(true);
  for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(300));
  expect(screen.getByLabelText("꼬리 공격하는 아기 드래곤")).toBeTruthy();
  act(() => vi.advanceTimersByTime(2500));
  fireEvent.click(screen.getByRole("button", { name: "날기" }));
  expect(screen.getByRole("button", { name: "꼬리 공격" }).hasAttribute("disabled")).toBe(true);
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
});

test.each([
  { days: 0, element: "thunder" as const, skills: dragon.skills, editing: false },
  { days: 18, element: "thunder" as const, skills: dragon.skills, editing: false },
  { days: 18, element: "ice" as const, skills: dragon.skills, editing: false },
  { days: 6, element: "thunder" as const, skills: ["fly"] as Dragon["skills"], editing: false },
  { days: 6, element: "thunder" as const, skills: dragon.skills, editing: true },
])("허용되지 않는 상태 $days/$element/$editing 에서는 꼬리 공격 버튼과 시트를 제공하지 않는다", ({ days, element, skills, editing }) => {
  // Given
  const entry = { ...dragon, days, element, skills };
  // When
  const view = render(<DragonScene dragon={entry} decor={decor} catalog={[]} editing={editing} />);
  // Then
  expect(screen.queryByRole("button", { name: "꼬리 공격" })).toBeNull();
  expect(view.container.querySelector('link[href$="thunder-tail-attack.webp"]')).toBeNull();
});

test("불 공격은 반대 방향의 마지막 자세로 대기하고 이동하면 일반 동작으로 돌아온다", () => {
  // Given
  const fire = { ...dragon, id: "fire", element: "fire" as const };
  const view = render(<DragonScene dragon={fire} decor={decor} catalog={[]} />);
  const scene = screen.getByLabelText("드래곤의 공간"); scene.setPointerCapture = vi.fn();
  // When
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  act(() => vi.advanceTimersByTime(3000));
  // Then
  const resting = screen.getByLabelText("공격 후 서 있는 아기 드래곤");
  expect(resting.querySelector<HTMLElement>(".dragon-tail-attack-frame")!.style.backgroundImage).toContain("fire-tail-attack.webp");
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
  expect(screen.getByRole("button", { name: "꼬리 공격" }).hasAttribute("disabled")).toBe(false);
  const last = resting.innerHTML;
  act(() => vi.advanceTimersByTime(6000));
  expect(screen.getByLabelText("공격 후 서 있는 아기 드래곤").innerHTML).toBe(last);
  expect(screen.queryByLabelText("쉬는 아기 드래곤")).toBeNull();
  fireEvent.pointerDown(scene, { pointerId: 1, clientX: 20, clientY: 20 });
  fireEvent.pointerMove(scene, { pointerId: 1, clientX: 80, clientY: 20 });
  expect(screen.queryByLabelText("공격 후 서 있는 아기 드래곤")).toBeNull();
  expect(screen.getByLabelText("걷는 아기 드래곤")).toBeTruthy();
});

test("불 공격 후 날기와 선택 변경은 마지막 자세를 해제한다", () => {
  // Given
  const fire = { ...dragon, id: "fire", element: "fire" as const };
  const view = render(<DragonScene dragon={fire} decor={decor} catalog={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  act(() => vi.advanceTimersByTime(3000));
  // When
  fireEvent.click(screen.getByRole("button", { name: "날기" }));
  // Then
  expect(screen.queryByLabelText("공격 후 서 있는 아기 드래곤")).toBeNull();
  expect(screen.getByLabelText("날아오르는 아기 드래곤")).toBeTruthy();
  view.rerender(<DragonScene dragon={{ ...fire, id: "other" }} decor={decor} catalog={[]} />);
  expect(screen.queryByLabelText("공격 후 서 있는 아기 드래곤")).toBeNull();
});

test("다른 드래곤 선택과 꾸미기 전환은 진행 중인 공격을 취소한다", () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  // When
  view.rerender(<DragonScene dragon={{ ...dragon, id: "second" }} decor={decor} catalog={[]} />);
  // Then
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  view.rerender(<DragonScene dragon={{ ...dragon, id: "second" }} decor={decor} catalog={[]} editing />);
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
});

test("일어서는 중 화면이 숨겨지면 대기 중인 공격도 취소한다", () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  act(() => vi.advanceTimersByTime(5000));
  act(() => vi.advanceTimersByTime(300));
  fireEvent.click(screen.getByRole("button", { name: "꼬리 공격" }));
  // When
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  act(() => vi.advanceTimersByTime(300));
  hidden.mockReturnValue(false);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  // Then
  expect(screen.queryByLabelText("꼬리 공격하는 아기 드래곤")).toBeNull();
  expect(screen.getByRole("button", { name: "꼬리 공격" }).hasAttribute("disabled")).toBe(false);
});

test.each([
  ["tail-attack", "꼬리 공격", "꼬리 공격하는", [6, 7, 8, 7, 6], [400, 130, 380, 180, 240]],
  ["breath", "브레스", "브레스를 뿜는", [0, 1, 2, 3, 2, 4, 5], [460, 200, 170, 580, 180, 260, 220]],
] as const)("얼음 성체는 %s 전용 원화를 재생한 뒤 서기로 돌아간다", async (skill, name, action, order, durations) => {
  // Given
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.resolve(); } });
  const adult: Dragon = { ...dragon, days: 18, element: "ice", skills: [skill], upgradedSkills: [skill] };
  render(<DragonScene dragon={adult} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name })));
  // Then
  for (const [index, frame] of order.entries()) {
    const pose = screen.getByRole("img", { name: `${action} 얼음 성체 드래곤` });
    expect(pose.querySelector("img")?.getAttribute("src")).toBe(`/assets/dragons/adult-ice/attack-${frame}.webp`);
    await act(async () => vi.advanceTimersByTime(durations[index]));
  }
  expect(screen.getByRole("img", { name: "얼음 성체 드래곤" })).toBeTruthy();
});
