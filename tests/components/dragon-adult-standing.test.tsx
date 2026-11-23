import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { DragonSprite } from "../../app/dragon-scene";

test.each([18, 30])("불 성체 %s일은 서기 시트를 표시하고 정지 상태를 전달한다", days => {
  // Given
  const dragon = { egg: 0, days, element: "fire" as const };
  const view = render(<DragonSprite dragon={dragon} />);
  // When
  const sprite = view.getByRole("img", { name: "성체" });
  // Then
  expect(sprite.classList.contains("dragon-adult-standing")).toBe(true);
  expect(sprite.style.animationPlayState).toBe("running");
  view.rerender(<DragonSprite dragon={dragon} paused />);
  expect(sprite.style.animationPlayState).toBe("paused");
});

test.each([
  { egg: 0, days: 17, element: "fire" as const },
  { egg: 0, days: 30, element: "ice" as const },
  { egg: 0, days: 0, element: null },
])("불 성체가 아닌 $days일 $element는 기존 표시를 유지한다", dragon => {
  // Given
  const view = render(<DragonSprite dragon={dragon} />);
  // When
  const sprite = view.getByRole("img");
  // Then
  expect(sprite.classList.contains("dragon-adult-standing")).toBe(false);
});
