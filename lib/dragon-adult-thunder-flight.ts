import type { Dragon } from "./dragon-types";
import { adultDragonSkills } from "./dragon-data";

export type AdultThunderFlightFrame = number | `move-${number}`;
export const adultThunderTakeoff = [1, 4, ...Array.from({ length: 22 }, (_, index) => index + 6), 28, 30, 32];
export const adultThunderHover = [33, 35, 37, 39, 41, 43, 44, 43, 41, 39, 37, 35];
export const adultThunderForward: AdultThunderFlightFrame[] = [1, 4, 7, 10, 13, 16, 19, 22, 25].map(frame => `move-${frame}` as const);
export const adultThunderMoving: AdultThunderFlightFrame[] = [27, 30, 33, 36, 39, 41, 43, 45, 47].map(frame => `move-${frame}` as const);
export const adultThunderFlightFrameMs = 1000 / 12;
export function adultThunderFlightArtwork(frame: AdultThunderFlightFrame) {
  const motion = typeof frame === "number" ? "flight" : "move";
  const number = typeof frame === "number" ? frame : frame.slice(5);
  return `/assets/dragons/adult-thunder/${motion}/${String(number).padStart(3, "0")}.webp`;
}
export function canUseAdultThunderFlight(dragon: Pick<Dragon, "days" | "element" | "skills" | "upgradedSkills">) {
  return (dragon.element === "thunder" || dragon.element === "ice") && adultDragonSkills(dragon).includes("fly");
}
