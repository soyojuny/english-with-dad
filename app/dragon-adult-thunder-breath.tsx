import type { CSSProperties } from "react";
import { adultThunderBreath, adultThunderBreathReturnMs } from "../lib/dragon-adult-breath";

export function DragonAdultThunderBreathSprite({ frame, paused }: { frame: number; paused: boolean }) {
  const returning = frame === adultThunderBreath.frames - 1;
  return <span className={`dragon-adult-thunder-breath${returning ? " is-returning" : ""}`} role="img" aria-label="브레스를 뿜는 번개 성체 드래곤" style={returning ? {
    "--dragon-breath-return-duration": `${adultThunderBreathReturnMs}ms`,
    animationPlayState: paused ? "paused" : "running",
  } as CSSProperties : undefined}>
    {(frame === 0 || returning) && <span className="dragon-thunder-breath-standing" aria-hidden="true">
      <span className="dragon-sprite dragon-adult-standing is-thunder" data-dragon-body="" style={{ animation: "none" }} />
    </span>}
    {frame !== 0 && <img data-dragon-body="breath" src={adultThunderBreath.artwork(frame)} width={1204} height={679} alt="" draggable={false} />}
  </span>;
}
