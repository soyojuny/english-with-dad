import { adultFeedingFrames, iceEatingSteps, dragonFoodFrames, feedingArtwork, feedingSprites, type FoodDefinition } from "../lib/dragon-food";

import type { DragonElement } from "../lib/dragon-types";

export function DragonFeedingSprite({ element, food, step, progress, frame, active, adult }: {
  element: DragonElement; food: FoodDefinition; step: number; progress: number; frame: number; active: boolean; adult: boolean;
}) {
  // End on the upright, closed-mouth pose before returning to the standing animation.
  const ice = adult && element === "ice";
  const cell = ice ? iceEatingSteps[step] : adult ? (step === 13 ? 3 : adultFeedingFrames[frame]) : frame;
  const cellWidth = ice ? 480 : adult ? 512 : 960;
  const cellHeight = ice ? 400 : adult ? 512 : 800;
  const visibleCellHeight = adult ? cellWidth * 800 / 960 : cellHeight;
  const stage = adult ? "성체" : "아기";
  return <span className={`dragon-feeding${active ? " is-eating" : " is-finished"}`}>
    <svg className="dragon-feeding-art" viewBox="0 0 960 800" role="img" aria-label={active ? `${food.name} 먹는 ${stage} 드래곤` : "먹고 남은 그릇과 음식"}>
      {active && <svg data-dragon-body="" viewBox={`${cell % 3 * cellWidth} ${Math.floor(cell / 3) * cellHeight} ${cellWidth} ${visibleCellHeight}`}
        x={ice ? 0 : adult ? (element === "fire" ? 15 : 24) : 0} width="960" height="800">
        <image href={feedingArtwork(element, adult)} width={cellWidth * 3} height={adult && !ice ? cellHeight * 2 : cellHeight * 3} />
      </svg>}
      {feedingSprites(food, step, progress, element, adult).map(sprite => {
        const f = dragonFoodFrames[sprite.key], [rx, ry] = f.rect, [x, y, w, h] = f.contentRect, padding = 32;
        const sw = w + padding * 2, sh = h + padding * 2;
        return <svg key={sprite.role} data-role={sprite.role} data-state={sprite.key}
          viewBox={`${rx + x - padding} ${ry + y - padding} ${sw} ${sh}`}
          x={Math.round(sprite.x - sw * sprite.scale / 2)} y={Math.round(sprite.bottom - (h + padding) * sprite.scale)} width={sw * sprite.scale} height={sh * sprite.scale}>
          <image href={`/assets/dragons/food/${f.group}.webp`} width="4608" height="3072" />
        </svg>;
      })}
    </svg>
  </span>;
}
