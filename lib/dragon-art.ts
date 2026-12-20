import type { Dragon } from "./dragon-types";

const root = "/assets/dragons";
export type DragonTailAttackAnimation = { artwork: string; columns: number; rows: number; frames: number; fps: number; reducedFrame: number; holdLastFrame: boolean };
export const dragonTailAttackAnimation: DragonTailAttackAnimation = { artwork: `${root}/baby/thunder-tail-attack.webp`, columns: 6, rows: 8, frames: 43, fps: 18, reducedFrame: 24, holdLastFrame: false };
export const fireTailAttackAnimation: DragonTailAttackAnimation = { artwork: `${root}/baby/fire-tail-attack.webp`, columns: 6, rows: 14, frames: 79, fps: 36, reducedFrame: 45, holdLastFrame: true };
export const fireBreathAnimation = {
  artwork: `${root}/baby/fire-breath.webp`, columns: 4, rows: 3,
  durations: [650, 130, 100, 100, 110, 150, 110, 90, 100, 150, 200], reducedFrame: 5,
};
export type DragonBreathAnimation = typeof fireBreathAnimation;
export const thunderBreathAnimation: DragonBreathAnimation = {
  artwork: `${root}/baby/thunder-breath.webp`, columns: 4, rows: 3,
  durations: [850, 180, 180, 300, 130, 140, 100, 130, 200, 150, 150, 180], reducedFrame: 6,
};
const iceTailAttackAnimation: DragonTailAttackAnimation = { artwork: `${root}/baby/ice-tail-attack.webp`, columns: 3, rows: 2, frames: 6, fps: 5, reducedFrame: 3, holdLastFrame: false };
const iceBreathAnimation: DragonBreathAnimation = {
  artwork: `${root}/baby/ice-breath.webp`, columns: 3, rows: 2,
  durations: [550, 300, 250, 650, 350, 200], reducedFrame: 3,
};
export const babyTailAttackAnimations = { fire: fireTailAttackAnimation, thunder: dragonTailAttackAnimation, ice: iceTailAttackAnimation };
export const babyBreathAnimations = { fire: fireBreathAnimation, thunder: thunderBreathAnimation, ice: iceBreathAnimation };

export function babySitFrameCount(element: Dragon["element"]) {
  return element === "ice" ? 4 : 5;
}
export const dragonFlightAnimations = {
  neutral: { prefix: "", columns: 6, fps: 12, frames: { takeoff: 30, move: 12, hover: 9 } },
  fire: { prefix: "fire-", columns: 4, fps: 8, frames: { takeoff: 8, move: 8, hover: 8 } },
  thunder: { prefix: "thunder-", columns: 4, fps: 9, frames: { takeoff: 6, move: 8, hover: 8 } },
  ice: { prefix: "ice-", columns: 3, fps: 9, frames: { takeoff: 6, move: 6, hover: 6 } },
};
export const dragonBackgroundArt: Record<string, string> = Object.fromEntries(
  ["lava-open-foreground", "lava-stone-platform", "lava-central-volcano", "lava-waterfall"]
    .map((name) => [name, `${root}/habitats/${name}.webp`]),
);
export const dragonPropArt: Record<string, string> = {
  "ancient-dragon-relic": `${root}/props/ancient-dragon-relic.webp`,
  "lava-crystal": `${root}/props/lava-crystal.webp`,
};
export function dragonArtwork(dragon: Pick<Dragon, "egg" | "days" | "element">) {
  if (dragon.days === 0) {
    const name = ["spotted", "striped", "diamond"][dragon.egg];
    return name ? `${root}/eggs/${name}.webp` : undefined;
  }
  if (dragon.days < 18) return `${root}/baby/${dragon.element ?? "neutral"}.webp`;
  return dragon.days >= 18 && dragon.element === "fire" ? `${root}/adult-fire.webp` : undefined;
}
