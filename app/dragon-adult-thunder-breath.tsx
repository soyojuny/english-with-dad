import { adultThunderBreath } from "../lib/dragon-adult-breath";

export function DragonAdultThunderBreathSprite({ frame }: { frame: number }) {
  return <span className="dragon-adult-thunder-breath" role="img" aria-label="브레스를 뿜는 번개 성체 드래곤">
    {frame === 0
      ? <span className="dragon-sprite dragon-adult-standing is-thunder" aria-hidden="true" style={{ animation: "none" }} />
      : <img src={adultThunderBreath.artwork(frame)} width={1204} height={679} alt="" draggable={false} />}
  </span>;
}
