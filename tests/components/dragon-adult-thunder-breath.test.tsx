import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DragonScene } from "../../app/dragon-scene";
import { defaultDragonDecor } from "../../lib/dragon-data";
import type { Dragon } from "../../lib/dragon-types";

const decor = defaultDragonDecor();
const dragon: Dragon = { id: "thunder", egg: 0, selectedDate: "", days: 18, element: "thunder", skills: ["breath"], upgradedSkills: ["breath"], decor, version: 0 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.resolve(); } });
});

test("번개 성체는 83자세를 한 번 재생하고 서기로 복귀한다", async () => {
  // Given
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  // Then
  for (let frame = 1; frame <= 83; frame++) {
    const sprite = screen.getByRole("img", { name: "브레스를 뿜는 번개 성체 드래곤" });
    if (frame === 1) expect(sprite.querySelector(".dragon-adult-standing.is-thunder")).not.toBeNull();
    else expect(sprite.querySelector("img")?.getAttribute("src")).toBe(`/assets/dragons/adult-thunder/breath/${String(frame).padStart(3, "0")}.webp`);
    expect((screen.getByRole("button", { name: "브레스 중" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => vi.advanceTimersByTime(1000 / 12));
  }
  expect(screen.getByRole("img", { name: "브레스를 뿜는 번개 성체 드래곤" }).querySelector(".dragon-adult-standing")).not.toBeNull();
  expect((screen.getByRole("button", { name: "브레스 중" }) as HTMLButtonElement).disabled).toBe(true);
  await act(async () => vi.advanceTimersByTime(240));
  expect(screen.queryByRole("img", { name: "브레스를 뿜는 번개 성체 드래곤" })).toBeNull();
  expect(screen.getByRole("img", { name: "번개 성체 드래곤" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(false);
});

test("번개 성체 일시정지는 현재 프레임을 유지하며 재개 후 계속한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  await act(async () => vi.advanceTimersByTime(1000 / 12));
  // When
  view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} paused />);
  await act(async () => vi.advanceTimersByTime(10000));
  // Then
  expect(view.container.querySelector(".dragon-adult-thunder-breath img")?.getAttribute("src")).toMatch(/002.webp$/);
  // When
  await act(async () => view.rerender(<DragonScene dragon={dragon} decor={decor} catalog={[]} />));
  await act(async () => vi.advanceTimersByTime(1000 / 12));
  // Then
  expect(view.container.querySelector(".dragon-adult-thunder-breath img")?.getAttribute("src")).toMatch(/003.webp$/);
});

test("움직임 줄이기는 60번 발사 자세만 300ms 표시한다", async () => {
  // Given
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  // Then
  expect(view.container.querySelector(".dragon-adult-thunder-breath img")?.getAttribute("src")).toMatch(/060.webp$/);
  await act(async () => vi.advanceTimersByTime(299));
  expect(view.container.querySelector(".dragon-adult-thunder-breath")).not.toBeNull();
  await act(async () => vi.advanceTimersByTime(1));
  expect(view.container.querySelector(".dragon-adult-thunder-breath")).toBeNull();
});

test.each([
  { days: 18, skills: ["breath"], upgradedSkills: [] },
  { days: 30, skills: [], upgradedSkills: ["breath"] },
  { days: 0, skills: ["breath"], upgradedSkills: ["breath"] },
  { days: 18, skills: ["breath"], upgradedSkills: ["breath"], element: "ice" },
] as const)("습득·업그레이드·속성이 맞지 않는 $days일 상태에서는 성체 브레스를 제공하지 않는다", entry => {
  // Given: invalid skill/element strings are excluded by the Dragon type.
  const candidate: Dragon = { ...dragon, ...entry, skills: [...entry.skills], upgradedSkills: [...entry.upgradedSkills] };
  // When
  const view = render(<DragonScene dragon={candidate} decor={decor} catalog={[]} />);
  // Then
  expect(screen.queryByRole("button", { name: "브레스" })).toBeNull();
  expect(view.container.querySelector('link[href*="adult-thunder/breath"]')).toBeNull();
});

test("이미지 읽기 실패는 서기로 복귀하고 재시도를 허용한다", async () => {
  // Given
  vi.stubGlobal("Image", class { src = ""; decode() { return Promise.reject(new Error("decode failed")); } });
  render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  // Then
  expect(screen.getByText("브레스 이미지를 불러오지 못했어요. 다시 눌러 주세요.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "브레스" }) as HTMLButtonElement).disabled).toBe(false);
  expect(screen.getByRole("img", { name: "번개 성체 드래곤" })).toBeTruthy();
});

test("브레스 첫 컷은 대기 원화의 첫 자세를 같은 주민 영역에서 사용한다", async () => {
  // Given
  const view = render(<DragonScene dragon={dragon} decor={decor} catalog={[]} />);
  const standing = screen.getByRole("img", { name: "번개 성체 드래곤" });
  const resident = standing.closest(".dragon-resident");
  const placement = resident?.getAttribute("style");
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  // Then
  const entry = view.container.querySelector(".dragon-adult-thunder-breath .dragon-adult-standing.is-thunder");
  expect(entry).not.toBeNull();
  expect((entry as HTMLElement).style.animation).toBe("none");
  expect(entry?.closest(".dragon-resident")).toBe(resident);
  expect(resident?.getAttribute("style")).toBe(placement);
  // When
  await act(async () => vi.advanceTimersByTime(1000 / 12));
  // Then
  expect(view.container.querySelector(".dragon-adult-thunder-breath img")?.getAttribute("src")).toMatch(/002.webp$/);
});
