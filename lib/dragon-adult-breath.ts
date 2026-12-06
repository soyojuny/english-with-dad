import type { Dragon } from "./dragon-types";
import { adultDragonSkills } from "./dragon-data";

export const adultFireBreathFrames = 76;
export const adultFireBreathFrameMs = 1000 / 12;
export const adultFireBreathReducedFrame = 39;
export function adultFireBreathArtwork(frame: number) {
  return `/assets/dragons/adult-fire/breath/${String(frame + 1).padStart(3, "0")}.webp`;
}
export function canUseAdultFireBreath(dragon: Pick<Dragon, "days" | "element" | "skills" | "upgradedSkills">) {
  return dragon.element === "fire" && adultDragonSkills(dragon).includes("breath");
}

export const adultFireBreath = {
  frames: adultFireBreathFrames, frameMs: adultFireBreathFrameMs, reducedFrame: adultFireBreathReducedFrame,
  artwork: adultFireBreathArtwork,
};

const adultThunderBreathFrames = 83;
export const adultThunderBreathFrameMs = 1000 / 12;
export const adultThunderBreathReturnMs = 240;

export const adultThunderBreath = {
  frames: adultThunderBreathFrames, reducedFrame: 59,
  // Give the crossfade time to finish before swapping to the standing loop.
  frameMs: (frame: number) => adultThunderBreathFrameMs + (frame === adultThunderBreathFrames - 1 ? adultThunderBreathReturnMs : 0),
  artwork: (frame: number) => `/assets/dragons/adult-thunder/breath/${String(frame + 1).padStart(3, "0")}.webp`,
};
