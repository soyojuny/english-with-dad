"use client";

import { useEffect, useRef } from "react";
import { DragonLightningAura } from "./dragon-lightning-aura";
import { adultClonePose } from "../lib/dragon-adult-clone";
import type { ClonePattern } from "../lib/dragon-clone";

export function DragonAdultCloneSprite({ element, pattern, elapsed, stepDurations, reducedMotion, paused }: {
  element: "fire" | "thunder";
  pattern: ClonePattern;
  elapsed: number;
  stepDurations: readonly number[];
  reducedMotion: boolean;
  paused?: boolean;
}) {
  const pose = adultClonePose(element, pattern, elapsed, stepDurations, reducedMotion);
  const requested = useRef(new Set<string>());
  const lookahead = Math.floor(elapsed / 200) * 200;
  useEffect(() => {
    // Keep a short head start for large individual WebP frames on a cold cache.
    for (let offset = 0; offset <= 480; offset += 40) {
      const { artwork } = adultClonePose(element, pattern, lookahead + offset, stepDurations, reducedMotion);
      if (!artwork || requested.current.has(artwork)) continue;
      requested.current.add(artwork);
      const image = new Image();
      image.src = artwork;
    }
  }, [element, pattern, lookahead, stepDurations, reducedMotion]);

  const thunder = element === "thunder";
  const columns = pose.walking || !thunder ? 4 : 5;
  const rows = pose.walking ? 4 : thunder ? 6 : 7;
  const frames = pose.walking ? thunder ? 13 : 16 : columns * rows;
  const fps = !pose.walking && thunder ? 10 : 12;
  const frame = reducedMotion ? 0 : Math.floor(pose.local * fps / 1000) % frames;
  const backgroundPosition = `${frame % columns * 100 / (columns - 1)}% ${Math.floor(frame / columns) * 100 / (rows - 1)}%`;
  const spriteClass = pose.walking ? `dragon-adult-${element}-walk` : `dragon-adult-standing${thunder ? " is-thunder" : ""}`;
  const skillClass = pose.action === "tail-attack" && !thunder ? "dragon-fire-tail-frame" : undefined;
  const motion = pose.action === "fly" ? "flight" : pose.action;

  return <span className="clone-sprite clone-adult" style={{ transform: `scaleX(${pose.facing === "left" ? -1 : 1})` }} aria-hidden="true">
    <span className="clone-adult-art" style={pose.stepped ? { transform: "translateX(15%)" } : undefined}>
      {pose.artwork
        ? <span className={`dragon-adult-${element}-${motion}`}><img data-dragon-body={motion === "breath" ? "breath" : ""} className={skillClass} src={pose.artwork} alt="" draggable={false} /></span>
        : <span className={`dragon-sprite ${spriteClass}`} data-dragon-body="" style={{ animation: "none", backgroundPosition, ...(pose.walking && thunder ? { backgroundImage: "url('/assets/dragons/adult-thunder/walk.webp')" } : {}) }} />}
    </span>
    {thunder && <DragonLightningAura paused={paused} />}
  </span>;
}
