import { adultFireBreath, adultThunderBreath, adultThunderBreathFrameMs } from "./dragon-adult-breath";
import { adultFireFlight, adultFireFlightArtwork, adultFireHover } from "./dragon-adult-flight";
import { adultFireTailAttack, adultThunderTailAttack } from "./dragon-adult-tail-attack";
import { adultThunderFlightArtwork, adultThunderFlightFrameMs, adultThunderHover, adultThunderTakeoff } from "./dragon-adult-thunder-flight";
import { cloneStepMs, type ClonePattern, type CloneStep } from "./dragon-clone";

import { iceFlight, iceBreath, iceTail } from "./dragon-adult-ice";
import type { DragonElement as Element } from "./dragon-types";
type MotionFrame = { artwork: string | null; endMs: number };

export const adultCloneTickMs = 20;

function motionFrames(frames: number, artwork: (frame: number) => string | null, frameMs: (frame: number) => number, reducedFrame: number) {
  let endMs = 0;
  const timeline = Array.from({ length: frames }, (_, frame): MotionFrame => {
    endMs += frameMs(frame);
    return { artwork: artwork(frame), endMs };
  });
  return { timeline, duration: endMs, reducedArtwork: artwork(reducedFrame) };
}

function flightFrames(takeoff: number[], hover: number[], artwork: (frame: number) => string, frameMs: number, hoverMs: number) {
  const indices = [...takeoff, ...hover, ...[...takeoff].reverse()];
  return motionFrames(indices.length, frame => artwork(indices[frame]),
    frame => frame >= takeoff.length && frame < takeoff.length + hover.length ? hoverMs : frameMs,
    takeoff.length + Math.floor(hover.length / 2));
}

const fireTakeoff = Array.from({ length: adultFireFlight.takeoffFrames }, (_, frame) => frame);
const motions = {
  ice: {
    fly: flightFrames(iceFlight.takeoff, iceFlight.hover, iceFlight.artwork, iceFlight.frameMs, iceFlight.frameMs),
    "tail-attack": motionFrames(iceTail.frames, iceTail.artwork, iceTail.frameMs, iceTail.reducedFrame),
    breath: motionFrames(iceBreath.frames, iceBreath.artwork, iceBreath.frameMs, iceBreath.reducedFrame),
  },
  fire: {
    fly: flightFrames(fireTakeoff, adultFireHover, adultFireFlightArtwork, adultFireFlight.frameMs, adultFireFlight.hoverFrameMs),
    "tail-attack": motionFrames(adultFireTailAttack.frames, adultFireTailAttack.artwork, adultFireTailAttack.frameMs, adultFireTailAttack.reducedFrame),
    breath: motionFrames(adultFireBreath.frames, adultFireBreath.artwork, () => adultFireBreath.frameMs, adultFireBreath.reducedFrame),
  },
  thunder: {
    fly: flightFrames(adultThunderTakeoff, adultThunderHover, adultThunderFlightArtwork, adultThunderFlightFrameMs, adultThunderFlightFrameMs),
    "tail-attack": motionFrames(adultThunderTailAttack.frames, adultThunderTailAttack.artwork, adultThunderTailAttack.frameMs, adultThunderTailAttack.reducedFrame),
    breath: motionFrames(adultThunderBreath.frames, frame => frame === 0 ? null : adultThunderBreath.artwork(frame),
      () => adultThunderBreathFrameMs, adultThunderBreath.reducedFrame),
  },
};

function motionFor(element: Element, action: CloneStep["action"]) {
  return action === "fly" || action === "tail-attack" || action === "breath" ? motions[element][action] : null;
}

export function adultCloneStepDurations(element: Element, round: ClonePattern[]) {
  return round[0].steps.map((_, index) => {
    // A changed action can be longer than the clue. Give all three actors the same time slot.
    const ms = Math.max(cloneStepMs, ...round.map(pattern => motionFor(element, pattern.steps[index].action)?.duration ?? 0));
    return Math.ceil(ms / adultCloneTickMs) * adultCloneTickMs;
  });
}

export function adultClonePose(element: Element, pattern: ClonePattern, elapsed: number, stepDurations: readonly number[], reducedMotion: boolean) {
  let local = elapsed;
  const index = stepDurations.findIndex(duration => {
    if (local < duration) return true;
    local -= duration;
    return false;
  });
  const step = pattern.steps[index === -1 ? pattern.steps.length - 1 : index];
  const turned = step.action === "turn" && (index === -1 || local >= cloneStepMs / 2);
  const facing = turned ? (step.facing === "left" ? "right" : "left") : step.facing;
  const action = index === -1 ? "stand" : step.action;
  const motion = motionFor(element, action);
  const artwork = motion && (reducedMotion
    ? (local < 1200 ? motion.reducedArtwork : null)
    : motion.timeline.find(frame => local < frame.endMs)?.artwork ?? null);
  return {
    action,
    artwork,
    facing,
    local,
    walking: action === "walk" && local < cloneStepMs && !reducedMotion,
    // A step still changes position when the walk cycle is disabled.
    stepped: action === "walk" && local >= cloneStepMs / 2 && reducedMotion,
  };
}
