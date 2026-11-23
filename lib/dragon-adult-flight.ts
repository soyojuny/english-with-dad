import type { Dragon } from "./dragon-types";
import { adultDragonSkills } from "./dragon-data";

export const adultFireFlight = { takeoffFrames: 25, frameMs: 1000 / 12, hoverFrameMs: 160, moveFrameMs: 100 };
// Eight key poses, reversed at each wing extreme without repeating the endpoints.
export const adultFireMove = [25, 26, 27, 28, 29, 30, 31, 32, 31, 30, 29, 28, 27, 26];
export const adultFireHover = [33, 34, 35, 36, 37, 38, 39, 40, 41];
export function adultFireFlightArtwork(frame: number) {
  return `/assets/dragons/adult-fire/flight/${String(frame + 1).padStart(3, "0")}.webp`;
}
export function canUseAdultFireFlight(dragon: Pick<Dragon, "days" | "element" | "skills" | "upgradedSkills">) {
  return dragon.element === "fire" && adultDragonSkills(dragon).includes("fly");
}
