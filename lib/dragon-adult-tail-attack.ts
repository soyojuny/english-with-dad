import { adultDragonSkills } from "./dragon-data";
import type { Dragon } from "./dragon-types";

const fireTailAttackFrames = 62;
export const fireTailAttackPreview = {
  frames: fireTailAttackFrames,
  frameMs: (frame: number) => frame === fireTailAttackFrames - 1 ? 400 : 1000 / 16,
  reducedFrame: 41,
  artwork: (frame: number) => `/dev/dragon-showcase/fire-tail-attack/${String(frame + 1).padStart(3, "0")}.png`,
};

export const adultThunderTailAttack = {
  frames: 55,
  reducedFrame: 21,
  artwork: (frame: number) => `/assets/dragons/adult-thunder/tail-attack/${String(frame + 1).padStart(3, "0")}.webp`,
  frameMs(frame: number) {
    if (frame < 6) return 65;
    if (frame < 15) return 75;
    if (frame < 26) return 42;
    if (frame < 36) return 55;
    return 48;
  },
};

export function canUseAdultThunderTailAttack(dragon: Pick<Dragon, "days" | "element" | "skills" | "upgradedSkills">) {
  return dragon.element === "thunder" && adultDragonSkills(dragon).includes("tail-attack");
}
