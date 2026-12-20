import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { DragonSprite } from "../../app/dragon-scene";

test.each([18, 30, 100])("번개 %i일 성체는 전용 서기를 재생하고 일시정지한다", (days) => {
  // Given
  const dragon = { egg: 0, days, element: "thunder" as const };
  const view = render(<DragonSprite dragon={dragon} />);
  // When
  const sprite = view.getByRole("img", { name: "번개 성체 드래곤" });
  // Then
  expect(sprite.classList.contains("is-thunder")).toBe(true);
  expect(sprite.style.animationPlayState).toBe("running");
  // When
  view.rerender(<DragonSprite dragon={dragon} paused />);
  // Then
  expect(sprite.style.animationPlayState).toBe("paused");
});

test("성체 직전의 번개는 아기 원화를 유지하고 얼음 성체는 전용 원화를 표시한다", () => {
  // Given: invalid element values are prevented by Dragon's TypeScript contract.
  const view = render(<DragonSprite dragon={{ egg: 0, days: 17, element: "thunder" }} />);
  // When
  const artwork = view.container.querySelector("img");
  // Then
  expect(artwork?.getAttribute("src")).toBe("/assets/dragons/baby/thunder.webp");
  // When
  view.rerender(<DragonSprite dragon={{ egg: 0, days: 18, element: "ice" }} />);
  // Then
  expect(view.getByRole("img", { name: "얼음 성체 드래곤" }).classList.contains("dragon-adult-ice-ground")).toBe(true);
});
