import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DragonScene } from "../../app/dragon-scene";
import { defaultDragonDecor } from "../../lib/dragon-data";
import type { Dragon } from "../../lib/dragon-types";
const decor = defaultDragonDecor();
const dragon: Dragon = { id: "fire", egg: 0, days: 18, element: "fire", skills: ["breath"], upgradedSkills: ["breath"], selectedDate: "", decor, version: 0 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Image", class { src = ""; decode = () => Promise.resolve(); });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});

test.each([18, 30])("%s일 불 성체는 업그레이드한 브레스를 표시하고 재생 중 요청을 잠근다", async days => {
  // Given
  const view = render(<DragonScene dragon={{ ...dragon, days }} decor={decor} catalog={[]} />);
  // When
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "브레스" })));
  // Then
  const sprite = screen.getByRole("img", { name: "브레스를 뿜는 불 성체 드래곤" });
  expect(sprite.querySelector("img")?.getAttribute("src")).toBe("/assets/dragons/adult-fire/breath/001.webp");
  expect(view.container.querySelector(".dragon-idle")).toBeNull();
  expect((screen.getByRole("button", { name: "브레스 중" }) as HTMLButtonElement).disabled).toBe(true);
});

test.each([
  { element: "fire", skills: ["breath"], upgradedSkills: [] },
  { element: "fire", skills: [], upgradedSkills: ["breath"] },
  { element: "ice", skills: ["breath"], upgradedSkills: ["breath"] },
] as const)("$element/$skills/$upgradedSkills 는 자격 없이 성체 브레스를 시작하지 않는다", entry => {
  // Given
  const candidate = { ...dragon, ...entry, skills: [...entry.skills], upgradedSkills: [...entry.upgradedSkills] };
  // When
  const view = render(<DragonScene dragon={candidate} decor={decor} catalog={[]} />);
  // Then
  expect(screen.queryByRole("button", { name: "브레스" })).toBeNull();
  expect(view.container.querySelector('.dragon-adult-fire-breath')).toBeNull();
  expect(view.container.querySelector('link[href*="adult-fire/breath"]')).toBeNull();
});

test("꾸미기는 업그레이드한 브레스도 제공하지 않는다", () => {
  // Given
  const candidate = { ...dragon };
  // When
  render(<DragonScene dragon={candidate} decor={decor} catalog={[]} editing />);
  // Then
  expect(screen.queryByRole("button", { name: "브레스" })).toBeNull();
});
