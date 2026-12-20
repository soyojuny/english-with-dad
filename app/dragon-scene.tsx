"use client";
import { useEffect, useRef, useState } from "react";
import type { Dragon, DragonDecor, DragonItem, DragonSlot } from "../lib/dragon-types";
import { dragonElements, availableDragonItems, clampDragonPosition, dragonSlotLabels, dragonSprite, dragonStage, supportsDragonFlight, supportsDragonTailAttack, supportsDragonClone, supportsDragonBreath, adultDragonSkills } from "../lib/dragon-data";
import { dragonArtwork, dragonBackgroundArt, dragonFlightAnimations, dragonPropArt, babyTailAttackAnimations, babyBreathAnimations, babySitFrameCount } from "../lib/dragon-art";
import { useAdultFireFlight } from "./use-adult-fire-flight";
import { adultFireFlight, adultFireFlightArtwork, canUseAdultFireFlight } from "../lib/dragon-adult-flight";
import { useAdultThunderFlight } from "./use-adult-thunder-flight";
import { iceBreath, iceGround, iceTail } from "../lib/dragon-adult-ice";
import { canUseAdultThunderFlight } from "../lib/dragon-adult-thunder-flight";
import { useDragonFlight } from "./use-dragon-flight";
import { useDragonTailAttack } from "./use-dragon-tail-attack";
import { DragonTailAttackSprite } from "./dragon-tail-attack";
import { useDragonBreath } from "./use-dragon-breath";
import { DragonBreathSprite } from "./dragon-breath";
import { DragonLightningAura } from "./dragon-lightning-aura";
import { DragonAdultThunderBreathSprite } from "./dragon-adult-thunder-breath";
import { useAdultDragonSequence } from "./use-adult-dragon-sequence";
import { adultThunderTailAttack, canUseAdultThunderTailAttack, adultFireTailAttack, canUseAdultFireTailAttack } from "../lib/dragon-adult-tail-attack";
import { adultFireBreath, canUseAdultFireBreath, adultThunderBreath } from "../lib/dragon-adult-breath";
import { DragonCloneGame } from "./dragon-clone-game";
import { feedingArtwork, ownedDragonFoods, supportsDragonFeeding } from "../lib/dragon-food";
import { useDragonFeeding } from "./use-dragon-feeding";
import { DragonFeedingSprite } from "./dragon-feeding";

const adultFireWalkArtwork = "/assets/dragons/adult-fire/walk.webp";
const adultFireMinX = 26;
const adultFireMaxX = 48;

const adultThunderWalkArtwork = "/assets/dragons/adult-thunder/walk.webp";
const adultThunderMinX = 18.5;
const adultThunderMaxX = 49.5;

export function DragonSprite({ dragon, paused = false }: { dragon: Pick<Dragon, "egg" | "days" | "element">; paused?: boolean }) {
  if (dragon.days >= 18 && (dragon.element === "thunder" || dragon.element === "ice")) return <span className={`dragon-sprite ${dragon.element === "ice" ? "dragon-adult-ice-ground" : "dragon-adult-standing is-thunder"}`} data-dragon-body="" role="img" aria-label={`${dragonElements[dragon.element]} 성체 드래곤`} style={{ animationPlayState: paused ? "paused" : "running" }} />;
  if (dragon.days >= 18 && dragon.element === "fire") return <span className="dragon-sprite dragon-adult-standing" role="img" aria-label="성체" style={{ animationPlayState: paused ? "paused" : "running" }} />;
  const artwork = dragonArtwork(dragon);
  const animatedBaby = dragon.days > 0 && dragon.days < 18;
  const motionPrefix = dragon.element ? `${dragon.element}-` : "";
  if (artwork) return <span className={`dragon-sprite dragon-artwork ${dragon.days >= 18 ? "is-adult-fire" : ""}`} role="img" aria-label={dragonStage(dragon.days)}>
    <img data-dragon-body="" src={artwork} alt="" draggable={false} />
    {animatedBaby && <><img className="dragon-motion-layer dragon-breath" data-dragon-body="" src={`/assets/dragons/baby/${motionPrefix}breathe.webp`} alt="" draggable={false} /><img className="dragon-motion-layer dragon-blink" src={`/assets/dragons/baby/${motionPrefix}blink.webp`} alt="" draggable={false} /></>}
  </span>;
  return <span className="dragon-sprite" role="img" aria-label={dragonStage(dragon.days)} style={dragonSprite(dragon)} />;
}
function AdultFireTailAttackSprite({ dragon, frame }: { dragon: Dragon; frame: number }) {
  const lastFrame = adultFireTailAttack.frames - 1;
  const returning = frame === lastFrame;
  // Register the final forefoot and torso to the first standing pose while the tail settles.
  const alignment = Math.max(0, (frame - 49) / (lastFrame - 49));
  return <span className={`dragon-adult-fire-tail-attack${returning ? " is-returning" : ""}`} role="img" aria-label="꼬리 공격하는 불 성체 드래곤">
    {returning && <DragonSprite dragon={dragon} paused />}
    <img className="dragon-fire-tail-frame" src={adultFireTailAttack.artwork(frame)} width={1204} height={679} alt="" draggable={false} style={{ transform: `translate(${4.7 * alignment}%, ${-1.65 * alignment}%)` }} />
  </span>;
}

export function DragonScene({ dragon, decor, catalog, editing = false, selected, onSelect, onMove, paused = false, ownedFoods = [] }: {
  dragon: Dragon; decor: DragonDecor; catalog: DragonItem[]; selected?: DragonSlot; paused?: boolean;
  editing?: boolean;
  ownedFoods?: string[];
  onSelect?: (slot: DragonSlot) => void; onMove?: (slot: DragonSlot, x: number, y: number) => void;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const cloneButton = useRef<HTMLButtonElement>(null);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [position, setPosition] = useState({ x: 31, y: 65 });
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [pose, setPose] = useState<"standing" | "sitting" | "seated" | "rising">("standing");
  const [sitFrame, setSitFrame] = useState(0);
  const [facing, setFacing] = useState(1);
  const [readyAdultWalkArtwork, setReadyAdultWalkArtwork] = useState<string | null>(null);
  const [queuedAction, setQueuedAction] = useState<"tail-attack" | "breath" | "feed" | null>(null);
  const [selectedFood, setSelectedFood] = useState("");
  const foods = ownedDragonFoods(ownedFoods);
  const food = foods.find(entry => entry.id === selectedFood) ?? foods[0];
  const [attackFacing, setAttackFacing] = useState(1);
  const pointer = useRef<number | null>(null);
  const direction = useRef({ dx: 0, dy: 0 });
  const enabled = dragon.days > 0 && dragon.days < 18 && !editing && !cloneOpen;
  const adultThunder = dragon.days >= 18 && (dragon.element === "thunder" || dragon.element === "ice");
  const ice = dragon.days >= 18 && dragon.element === "ice";
  const adultName = ice ? "얼음 성체 드래곤" : "번개 성체 드래곤";
  const adultFire = dragon.days >= 18 && dragon.element === "fire";
  const adultWalkArtwork = ice ? iceGround : adultThunder ? adultThunderWalkArtwork : adultFire ? adultFireWalkArtwork : null;
  const upgradedSkills = adultDragonSkills(dragon);
  const adultClone = adultFire || adultThunder;
  const cloneSkills = adultClone ? upgradedSkills : dragon.skills;
  const canClone = !editing && (adultClone || supportsDragonClone(dragon)) && !!cloneSkills?.includes("clone");
  const motionPrefix = dragon.element ? `${dragon.element}-` : "";
  const walkArtwork = `/assets/dragons/baby/${motionPrefix}walk-bde.webp`;
  const sitFrameCount = babySitFrameCount(dragon.element);
  const sitArtwork = `/assets/dragons/baby/${motionPrefix}sit-sequence.webp`;
  const moving = !!stick && (adultFire || adultThunder ? Math.abs(stick.dx) : Math.hypot(stick.dx, stick.dy)) > 6;
  const thunderAdultFlightEnabled = !editing && !cloneOpen && canUseAdultThunderFlight(dragon);
  const canFly = (enabled && supportsDragonFlight(dragon) && !!dragon.skills?.includes("fly")) || thunderAdultFlightEnabled;
  const flightAnimation = dragonFlightAnimations[dragon.element ?? "neutral"];
  const babyFlight = useDragonFlight(canFly && !thunderAdultFlightEnabled, moving, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, flightAnimation);
  const thunderAdultFlight = useAdultThunderFlight(thunderAdultFlightEnabled, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, paused, moving, ice);
  const flight = thunderAdultFlightEnabled ? thunderAdultFlight : babyFlight;
  const airborne = canFly && flight.phase !== "ground";
  const canBabyAttack = enabled && supportsDragonTailAttack(dragon) && !!dragon.skills?.includes("tail-attack");
  const attackAnimation = babyTailAttackAnimations[dragon.element ?? "thunder"];
  const attack = useDragonTailAttack(canBabyAttack && !airborne, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, attackAnimation);
  const adultFlightEnabled = !editing && !cloneOpen && canUseAdultFireFlight(dragon);
  const adultFlight = useAdultFireFlight(adultFlightEnabled, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, paused, moving);
  const adultAirborne = adultFlightEnabled && adultFlight.phase !== "ground";
  const fireAdultAttackEnabled = canUseAdultFireTailAttack(dragon);
  const canAdultAttack = !editing && !cloneOpen && (fireAdultAttackEnabled || canUseAdultThunderTailAttack(dragon));
  const adultAttackAnimation = ice ? iceTail : fireAdultAttackEnabled ? adultFireTailAttack : adultThunderTailAttack;
  const attackAirborne = airborne || (fireAdultAttackEnabled && adultAirborne);
  const canAttack = canBabyAttack || canAdultAttack;
  const adultAttack = useAdultDragonSequence(canAdultAttack && !attackAirborne, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, paused, adultAttackAnimation);
  const tailAttackActive = attack.active || adultAttack.active;
  const canUseThunderBreath = adultThunder && upgradedSkills.includes("breath");
  const adultBreathEnabled = !editing && !cloneOpen && (canUseAdultFireBreath(dragon) || canUseThunderBreath);
  const adultBreathAnimation = ice ? iceBreath : adultThunder ? adultThunderBreath : adultFireBreath;
  const adultBreathArtwork = adultBreathAnimation.artwork;
  const canBreathe = (enabled && supportsDragonBreath(dragon) && !!dragon.skills?.includes("breath")) || adultBreathEnabled;
  const breathAnimation = babyBreathAnimations[dragon.element ?? "fire"];
  const breathEffect = dragon.element === "ice" ? "냉기를" : dragon.element === "thunder" ? "번개를" : "불꽃을";
  const babyBreath = useDragonBreath(!adultBreathEnabled && canBreathe && !airborne && !paused, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, breathAnimation);
  const adultBreath = useAdultDragonSequence(adultBreathEnabled && !adultAirborne && !airborne, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}`, paused, adultBreathAnimation);
  const breath = adultBreathEnabled ? adultBreath : babyBreath;
  const adultFeeding = dragon.days >= 18;
  const feedingElement = dragon.element ?? "fire";
  const inFlight = airborne || adultAirborne;
  const canFeed = !editing && !cloneOpen && supportsDragonFeeding(dragon) && !!food;
  const feeding = useDragonFeeding(canFeed && !inFlight && !paused && !tailAttackActive && !breath.active, `${dragon.id}:${dragon.days}:${dragon.element}:${editing}:${food?.id}`, feedingElement);
  const attacking = tailAttackActive || breath.active || feeding.active || queuedAction !== null;
  const adultFireGround = adultFire && !editing && !cloneOpen && !adultAirborne;
  const adultFireWalkingEnabled = adultFireGround && !paused && !attacking;
  const adultThunderWalkingEnabled = adultThunder && !editing && !cloneOpen && !airborne && !paused && !attacking;
  const controllable = enabled || adultFireWalkingEnabled || adultThunderWalkingEnabled || (thunderAdultFlightEnabled && flight.phase === "flying" && !paused && !thunderAdultFlight.landingRequested) || (adultAirborne && adultFlight.phase === "flying" && !paused);
  useEffect(() => {
    if ((adultFire || adultThunder) && !controllable) { setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 }; }
  }, [adultFire, adultThunder, controllable]);
  useEffect(() => {
    if (!adultWalkArtwork || editing) return;
    const image = new Image();
    image.onload = () => setReadyAdultWalkArtwork(adultWalkArtwork);
    image.onerror = () => setReadyAdultWalkArtwork(null);
    image.src = adultWalkArtwork;
    return () => { image.onload = image.onerror = null; };
  }, [adultWalkArtwork, editing]);
  const transitioning = airborne && flight.phase !== "flying";
  const adultLift = adultAirborne ? adultFlight.phase === "flying" ? 1 : (adultFlight.displayed ?? 0) / (adultFireFlight.takeoffFrames - 1) : 0;
  const adultFlightPerspective = Math.min(1, adultLift * 4);
  const canSit = enabled && !airborne && !attacking && !attack.resting;
  const flightMotion = flight.phase === "flying" ? moving ? "move" : "hover" : "takeoff";
  const flightCount = flightAnimation.frames[flightMotion];
  const flightFrame = flight.frame % flightCount;
  const flightColumns = flightAnimation.columns;
  const flightRows = Math.ceil(flightCount / flightColumns);
  const flightArtwork = (motion: string) => `/assets/dragons/baby/${flightAnimation.prefix}flight-${dragon.element && motion === "hover" ? "move" : motion}.webp`;
  const thunderFlight = canFly && !thunderAdultFlightEnabled && dragon.element === "thunder";
  const liftProgress = Math.max(0, (flight.frame - 1) / (flightAnimation.frames.takeoff - 2));
  const transitionAltitude = thunderFlight ? flight.frame === 1 ? -1 : 28 * liftProgress * liftProgress * (3 - 2 * liftProgress) : flight.frame / (flightAnimation.frames.takeoff - 1) * 16;
  const altitude = flight.phase === "taking-off" || flight.phase === "landing" ? transitionAltitude : flight.phase === "flying" ? thunderFlight ? 28 : 16 : 0;
  useEffect(() => { setPosition({ x: 31, y: 65 }); setPose("standing"); setSitFrame(0); setStick(null); setQueuedAction(null); setAttackFacing(1); setFacing(1); setCloneOpen(false); pointer.current = null; }, [dragon.id, dragon.days, dragon.element, editing]);
  useEffect(() => { if (!canClone) setCloneOpen(false); }, [canClone]);
  useEffect(() => {
    if (!queuedAction) return;
    if (paused || airborne || document.hidden || (queuedAction === "feed" ? !canFeed : queuedAction === "breath" ? !canBreathe : !canAttack)) { setQueuedAction(null); return; }
    if (pose !== "standing") return;
    setQueuedAction(null);
    if (queuedAction === "feed") feeding.start(food);
    else if (queuedAction === "breath") breath.start();
    else { setAttackFacing(facing); attack.start(); }
  }, [queuedAction, pose, canAttack, canBreathe, canFeed, airborne, paused]);
  useEffect(() => { if (attack.resting) setFacing(-attackFacing); }, [attack.resting, attackFacing]);
  useEffect(() => {
    if (!queuedAction) return;
    const cancel = () => { if (document.hidden) setQueuedAction(null); };
    document.addEventListener("visibilitychange", cancel);
    return () => document.removeEventListener("visibilitychange", cancel);
  }, [queuedAction]);
  useEffect(() => {
    if (!canSit || stick || pose !== "standing") return;
    const timer = window.setTimeout(() => setPose("sitting"), 5000);
    return () => window.clearTimeout(timer);
  }, [canSit, stick, pose]);
  useEffect(() => {
    if (pose !== "sitting" && pose !== "rising") return;
    if (pose === "sitting" && sitFrame === sitFrameCount - 1) { setPose("seated"); return; }
    if (pose === "rising" && sitFrame === 0) { setPose("standing"); return; }
    const timer = window.setTimeout(() => setSitFrame((frame) => frame + (pose === "sitting" ? 1 : -1)), 300);
    return () => window.clearTimeout(timer);
  }, [pose, sitFrame, sitFrameCount]);
  useEffect(() => {
    if (!controllable || paused || !moving || pose !== "standing" || transitioning || attacking) return;
    let frame = 0;
    let previous: number | null = null;
    const move = (time: number) => {
      if (previous !== null) {
        const { dx, dy } = direction.current;
        const length = adultFireGround || adultThunderWalkingEnabled ? Math.abs(dx) : Math.hypot(dx, dy);
        const speed = Math.min(length / 45, 1);
        const distance = Math.min(time - previous, 50) / 1000 * 20 * speed;
        if (length > 6) setPosition((p) => {
          if (adultFireGround || adultAirborne) {
            const x = Math.max(adultFireMinX, Math.min(adultFireMaxX, p.x + dx / length * distance));
            return x === p.x ? p : { x, y: p.y };
          }
          if (adultThunder) {
            const x = Math.max(adultThunderMinX, Math.min(adultThunderMaxX, p.x + dx / length * distance));
            return x === p.x ? p : { x, y: p.y };
          }
          return { x: Math.max(airborne ? 25 : 19, Math.min(airborne ? 74 : 81, p.x + dx / length * distance)), y: airborne ? p.y : Math.max(38, Math.min(80, p.y + dy / length * distance)) };
        });
      }
      previous = time;
      frame = window.requestAnimationFrame(move);
    };
    frame = window.requestAnimationFrame(move);
    return () => window.cancelAnimationFrame(frame);
  }, [controllable, paused, moving, pose, transitioning, airborne, adultAirborne, adultFireGround, adultThunder, adultThunderWalkingEnabled, attacking]);
  const drag = useRef<{ slot: DragonSlot; pointer: number; x: number; y: number; startX: number; startY: number } | null>(null);
  const items = availableDragonItems(catalog);
  const item = (slot: DragonSlot) => items.find((entry) => entry.id === decor[slot].itemId);
  const background = item("background")?.art ?? "lava-open-foreground";
  const backgroundArt = dragonBackgroundArt[background];
  const walking = enabled && moving && pose === "standing" && !airborne && !attacking;
  const adultFireWalking = adultFireWalkingEnabled && readyAdultWalkArtwork === adultFireWalkArtwork && moving &&
    (facing < 0 ? position.x > adultFireMinX : position.x < adultFireMaxX);
  const adultThunderWalking = adultThunderWalkingEnabled && readyAdultWalkArtwork === adultWalkArtwork && moving &&
    (facing < 0 ? position.x > adultThunderMinX : position.x < adultThunderMaxX);
  return <><div ref={scene} className={`dragon-scene dragon-bg-${background} ${controllable ? "is-controllable" : ""}`} aria-label="드래곤의 공간"
    onPointerDown={(event) => {
      if (!controllable || paused || transitioning || attacking || pointer.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      feeding.clear();
      attack.clearRest();
      pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId);
      direction.current = { dx: 0, dy: 0 };
      setStick({ x: event.clientX - bounds.left, y: event.clientY - bounds.top, dx: 0, dy: 0 });
      if (pose === "seated" || pose === "sitting") setPose("rising");
    }}
    onPointerMove={(event) => {
      if (event.pointerId !== pointer.current) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (stick && Math.abs(event.clientX - bounds.left - stick.x) > 6) setFacing(event.clientX - bounds.left < stick.x ? -1 : 1);
      if (stick) {
        direction.current = { dx: event.clientX - bounds.left - stick.x, dy: event.clientY - bounds.top - stick.y };
        setStick({ ...stick, ...direction.current });
      }
    }}
    onPointerUp={(event) => { if (event.pointerId === pointer.current) { pointer.current = null; setStick(null); } }}
    onPointerCancel={(event) => { if (event.pointerId === pointer.current) { pointer.current = null; setStick(null); } }}
    onLostPointerCapture={(event) => { if (event.pointerId === pointer.current) { pointer.current = null; setStick(null); } }}>
    {enabled && <link rel="preload" as="image" href={walkArtwork} />}
    {canSit && <link rel="preload" as="image" href={sitArtwork} />}
    {canAttack && <link rel="preload" as="image" href={canAdultAttack ? adultAttackAnimation.artwork(0) : attackAnimation.artwork} />}
    {canBreathe && <link rel="preload" as="image" href={adultBreathEnabled ? adultBreathArtwork(0) : breathAnimation.artwork} />}
    {canFeed && <><link rel="preload" as="image" href={feedingArtwork(feedingElement, adultFeeding)} /><link rel="preload" as="image" href="/assets/dragons/food/basic.webp" /><link rel="preload" as="image" href="/assets/dragons/food/magic.webp" /></>}
    {canFly && !thunderAdultFlightEnabled && (dragon.element ? ["takeoff", "move"] : ["takeoff", "move", "hover"]).map((motion) => <link key={motion} rel="preload" as="image" href={flightArtwork(motion)} />)}
    <img className="dragon-background-art" src={backgroundArt} alt="" draggable={false} />
    {thunderFlight && airborne && <span className="dragon-flight-shadow" aria-hidden="true" style={{ left: `${position.x}%`, top: `${Math.min(94, position.y + 19.5)}%`, transform: `translate(-50%, -50%) scale(${1 - Math.max(0, altitude) / 28 * .55})`, opacity: 1 - Math.max(0, altitude) / 28 * .65 }} />}
    {!cloneOpen && <div className={`dragon-resident ${dragon.days === 0 ? "is-egg" : dragon.days < 18 ? "is-baby" : adultFire ? "is-adult-fire" : ice ? "is-adult-ice" : adultThunder ? "is-adult-thunder" : ""} ${enabled ? "is-controlled" : ""} ${walking ? "is-walking" : ""} ${adultFireWalking ? "is-adult-fire-walking" : ""} ${adultThunderWalking ? "is-adult-thunder-walking" : ""} ${thunderFlight && airborne ? "has-thunder-flight" : ""}`} style={adultThunder ? { left: `${position.x - 14}%`, transform: `scaleX(${facing})` } : enabled ? { left: `${position.x}%`, top: `${Math.max(34, position.y - altitude)}%`, transform: `translate(-50%, -50%) scaleX(${facing})` } : adultFire ? { left: `${5 + position.x - 31}%`, transform: `scaleX(${facing})` } : undefined}>
      {dragon.days === 0 && <span className="dragon-ground-shadow" aria-hidden="true" />}
      {adultAirborne && adultFlight.displayed !== null ? <span className="dragon-adult-fire-flight" role="img" aria-label={adultFlight.phase === "taking-off" ? "날아오르는 불 성체 드래곤" : adultFlight.phase === "landing" ? "착륙하는 불 성체 드래곤" : moving ? "비행하는 불 성체 드래곤" : "공중에 머무는 불 성체 드래곤"}><img src={adultFireFlightArtwork(adultFlight.displayed)} width={1204} height={679} alt="" draggable={false} style={{ transform: `translate(${3 * (1 - adultFlightPerspective)}%, ${10 - adultFlightPerspective * 2.5}%) scale(${1.22 - adultFlightPerspective * .17})`, transformOrigin: "center bottom" }} /></span> : feeding.active && feeding.food ? <DragonFeedingSprite element={feedingElement} adult={adultFeeding} food={feeding.food} step={feeding.step} progress={feeding.progress} frame={feeding.frame} active /> : adultBreathEnabled && adultBreath.active && adultBreath.displayed !== null ? ice ? <span className="dragon-adult-ice-breath" role="img" aria-label="브레스를 뿜는 얼음 성체 드래곤"><img src={iceBreath.artwork(adultBreath.displayed)} alt="" draggable={false} /></span> : adultThunder ? <DragonAdultThunderBreathSprite frame={adultBreath.displayed} paused={paused} /> : <span className="dragon-adult-fire-breath" role="img" aria-label="브레스를 뿜는 불 성체 드래곤"><img src={adultBreathArtwork(adultBreath.displayed)} width={1204} height={679} alt="" draggable={false} /></span> : !adultBreathEnabled && babyBreath.active ? <DragonBreathSprite frame={babyBreath.frame} animation={breathAnimation} /> : adultAttack.active && adultAttack.displayed !== null
        ? fireAdultAttackEnabled
          ? <AdultFireTailAttackSprite dragon={dragon} frame={adultAttack.displayed} />
          : <span className={ice ? "dragon-adult-ice-tail-attack" : "dragon-adult-thunder-tail-attack"} role="img" aria-label={`꼬리 공격하는 ${adultName}`}><img data-dragon-body="" src={adultAttackAnimation.artwork(adultAttack.displayed)} width={1204} height={679} alt="" draggable={false} /></span>
        : attack.active || attack.resting ? <DragonTailAttackSprite animation={attackAnimation} frame={attack.frame} resting={attack.resting} mirrored={attackFacing !== facing} /> : thunderAdultFlightEnabled && airborne && thunderAdultFlight.displayed ? <span className={ice ? "dragon-adult-ice-flight" : "dragon-adult-thunder-flight"} role="img" aria-label={flight.phase === "taking-off" ? `날아오르는 ${adultName}` : flight.phase === "landing" ? `착륙하는 ${adultName}` : thunderAdultFlight.motion === "hover" ? `공중에 머무는 ${adultName}` : `비행하는 ${adultName}`} style={{ transform: `translateY(-${(flight.phase === "flying" ? 1 : Math.min(1, flight.frame / (thunderAdultFlight.takeoffFrames - 1))) * 8}%)` }}><img data-dragon-body="" src={thunderAdultFlight.artwork ?? undefined} width={1204} height={679} alt="" draggable={false} /></span> : airborne && !thunderAdultFlightEnabled ? <span className={`dragon-flight${dragon.element ? ` is-${dragon.element}` : ""}`} role="img" aria-label={flight.phase === "taking-off" ? "날아오르는 아기 드래곤" : flight.phase === "landing" ? "착륙하는 아기 드래곤" : moving ? "비행하는 아기 드래곤" : "공중에 머무는 아기 드래곤"}><span className="dragon-flight-frame" data-dragon-body="" style={{ backgroundImage: `url('${flightArtwork(flightMotion)}')`, backgroundSize: `${flightColumns * 100}% ${flightRows * 100}%`, backgroundPosition: `${flightFrame % flightColumns * 100 / (flightColumns - 1)}% ${flightRows === 1 ? 0 : Math.floor(flightFrame / flightColumns) * 100 / (flightRows - 1)}%` }} /></span> : enabled && pose !== "standing" ? <span className={`dragon-sit is-${pose}`} data-dragon-body="" style={{ backgroundImage: `url('${sitArtwork}')`, backgroundSize: `${sitFrameCount * 100}% 100%`, backgroundPositionX: `${sitFrame * 100 / (sitFrameCount - 1)}%` }} role="img" aria-label="쉬는 아기 드래곤" /> : <div className="dragon-idle"><DragonSprite dragon={dragon} paused={paused} /></div>}
      {feeding.food && !feeding.active && <DragonFeedingSprite element={feedingElement} adult={adultFeeding} food={feeding.food} step={feeding.step} progress={feeding.progress} frame={feeding.frame} active={false} />}
      {adultFireWalking && <span className="dragon-sprite dragon-adult-fire-walk" role="img" aria-label="걷는 불 성체 드래곤" />}
      {adultThunderWalking && <span className={ice ? "dragon-adult-ice-ground dragon-adult-ice-walk" : "dragon-adult-thunder-walk"} data-dragon-body="" role="img" aria-label={`걷는 ${adultName}`} style={{ backgroundImage: `url('${adultWalkArtwork}')` }} />}
      {walking && <span className="dragon-walk" role="img" aria-label="걷는 아기 드래곤"><span className="dragon-walk-frame" data-dragon-body="" style={{ backgroundImage: `url('${walkArtwork}')` }} /></span>}
      {dragon.days > 0 && dragon.element === "thunder" && <DragonLightningAura paused={paused} />}
    </div>}
    {stick && <span className="dragon-stick" aria-hidden="true" style={{ left: stick.x, top: stick.y }}><span style={{ transform: `translate(${Math.max(-35, Math.min(35, stick.dx))}px, ${Math.max(-35, Math.min(35, stick.dy))}px)` }} /></span>}
    {(["left", "right"] as const).map((slot) => {
      const entry = item(slot);
      if (!entry) return null;
      return <button key={slot} type="button" className={`dragon-prop dragon-prop-${slot} ${selected === slot ? "is-selected" : ""}`}
        aria-label={`${dragonSlotLabels[slot]}: ${entry.name}${onMove ? ", 방향키로 이동" : ""}`} disabled={!onMove}
        style={{ left: `${decor[slot].x}%`, top: `${decor[slot].y}%`, touchAction: onMove ? "none" : "auto" }}
        onClick={() => onSelect?.(slot)}
        onPointerDown={(event) => {
          if (!onMove) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { slot, pointer: event.pointerId, x: decor[slot].x, y: decor[slot].y, startX: event.clientX, startY: event.clientY };
          onSelect?.(slot);
        }}
        onPointerMove={(event) => {
          const start = drag.current; const bounds = scene.current?.getBoundingClientRect();
          if (!start || start.pointer !== event.pointerId || !bounds) return;
          const pos = clampDragonPosition(start.x + (event.clientX - start.startX) / bounds.width * 100, start.y + (event.clientY - start.startY) / bounds.height * 100);
          onMove?.(slot, pos.x, pos.y);
        }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={(event) => {
          const delta: Record<string, [number, number]> = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] };
          if (!delta[event.key]) return;
          event.preventDefault();
          const [dx, dy] = delta[event.key]; const pos = clampDragonPosition(decor[slot].x + dx, decor[slot].y + dy);
          onMove?.(slot, pos.x, pos.y);
        }}>
        <img className="dragon-prop-art" src={dragonPropArt[entry.art]} alt="" draggable={false} />
      </button>;
    })}
  </div>{adultThunder && !editing && !cloneOpen && <p className="dragon-scene-caption">지상에서는 좌우로 드래그해 걸어요.</p>}{canFeed && <div className="dragon-flight-controls dragon-feeding-controls">
    <label>먹이 고르기<select aria-label="먹이 고르기" value={food.id} disabled={attacking || inFlight || paused} onChange={event => { feeding.clear(); setSelectedFood(event.target.value); }}>{foods.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
    <button type="button" disabled={attacking || inFlight || paused} onClick={() => {
      if (attacking || inFlight || paused) return;
      setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 }; attack.clearRest();
      if (pose !== "standing") { setPose("rising"); setQueuedAction("feed"); }
      else feeding.start(food);
    }}>{feeding.active || queuedAction === "feed" ? "먹는 중" : "먹이 주기"}</button>
    <span aria-live="polite">{queuedAction === "feed" ? "일어서서 먹이를 준비해요." : feeding.active ? `${food.name} 먹이를 조금씩 세 번 씹어 먹어요.` : inFlight ? "착륙한 뒤 먹이를 줄 수 있어요." : "받은 먹이는 횟수 제한 없이 계속 줄 수 있어요."}</span>
  </div>}{cloneOpen && canClone && scene.current && <DragonCloneGame skills={cloneSkills} adult={adultClone} element={dragon.element ?? "fire"} scene={scene.current} origin={adultClone ? { x: position.x + (adultThunder ? 16 : 8), y: 50 } : position} paused={paused} onClose={() => {
    setCloneOpen(false);
    window.requestAnimationFrame(() => cloneButton.current?.focus({ preventScroll: true }));
  }} />}{canClone && !cloneOpen && <div className="dragon-flight-controls"><button ref={cloneButton} type="button" disabled={attacking || inFlight || paused} onClick={() => {
    if (attacking || inFlight || paused) return;
    setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 };
    setPose("standing"); setSitFrame(0); attack.clearRest(); setCloneOpen(true);
  }}>분신 놀이</button><span>{inFlight ? "착륙한 뒤 분신 놀이를 할 수 있어요." : "행동을 관찰해 세 마리 중 진짜를 찾아봐요."}</span></div>}{canAttack && <div className="dragon-flight-controls"><button type="button" disabled={attacking || attackAirborne || (canAdultAttack && paused)} onClick={() => {
    if (attacking || attackAirborne || (canAdultAttack && paused)) return;
    setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 };
    if (canAdultAttack) adultAttack.start();
    else if (pose !== "standing") { setPose("rising"); setQueuedAction("tail-attack"); }
    else { setAttackFacing(facing); attack.start(); }
  }}>{tailAttackActive || queuedAction === "tail-attack" ? "꼬리 공격 중" : "꼬리 공격"}</button><span aria-live="polite">{queuedAction === "tail-attack" ? "일어서서 꼬리 공격을 준비해요." : adultAttack.error ? "꼬리 공격 이미지를 불러오지 못했어요. 다시 눌러 주세요." : tailAttackActive ? "꼬리를 크게 휘둘러요!" : attackAirborne ? "착륙한 뒤 꼬리 공격을 할 수 있어요." : fireAdultAttackEnabled ? "불꽃을 두른 꼬리를 한 번 휘둘러요." : canAdultAttack ? `꼬리에 ${breathEffect} 모아 한 번 휘둘러요.` : dragon.element === "fire" ? "꼬리를 휘두른 뒤 반대쪽을 바라보며 서 있어요." : "꼬리 공격을 누르면 한 바퀴 돌며 꼬리를 휘둘러요."}</span></div>}{canBreathe && <div className="dragon-flight-controls"><button type="button" disabled={attacking || airborne || adultAirborne || paused} onClick={() => {
    if (attacking || airborne || adultAirborne || paused) return;
    setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 }; attack.clearRest();
    if (pose !== "standing") { setPose("rising"); setQueuedAction("breath"); }
    else breath.start();
  }}>{breath.active || queuedAction === "breath" ? "브레스 중" : "브레스"}</button><span aria-live="polite">{queuedAction === "breath" ? "일어서서 브레스를 준비해요." : adultBreathEnabled && adultBreath.error ? "브레스 이미지를 불러오지 못했어요. 다시 눌러 주세요." : breath.active ? `후— ${breathEffect} 내뿜어요!` : airborne || adultAirborne ? "착륙한 뒤 브레스를 뿜을 수 있어요." : `브레스를 누르면 ${breathEffect} 한 번 내뿜어요.`}</span></div>}{adultFlightEnabled && <div className="dragon-flight-controls"><button type="button" aria-pressed={adultAirborne} disabled={paused || attacking || (adultAirborne && adultFlight.phase !== "flying")} onClick={() => { setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 }; adultFlight.toggle(); }}>{adultFlight.phase === "taking-off" ? "날아오르는 중" : adultFlight.phase === "landing" ? "착륙하는 중" : adultAirborne ? "내려앉기" : "날기"}</button><span aria-live="polite">{adultFlight.error ? "날기 이미지를 불러오지 못했어요. 다시 눌러 주세요." : adultFlight.phase === "ground" ? "날기를 누르면 하늘로 올라가요." : adultFlight.phase === "flying" ? "좌우로 드래그하면 날아요. 놓으면 공중에 머물고, 내려앉기를 누르면 착륙해요." : adultFlight.phase === "landing" ? "땅으로 내려앉고 있어요." : "날아오르고 있어요."}</span></div>}{canFly && <div className="dragon-flight-controls"><button type="button" aria-pressed={airborne} disabled={transitioning || attacking || paused || (thunderAdultFlightEnabled && thunderAdultFlight.landingRequested)} onClick={() => { if (attacking) return; attack.clearRest(); if (flight.phase === "ground" && !thunderAdultFlightEnabled) setPosition((p) => ({ ...p, x: Math.max(25, Math.min(74, p.x)) })); setPose("standing"); setSitFrame(0); setStick(null); pointer.current = null; direction.current = { dx: 0, dy: 0 }; flight.toggle(); }}>{flight.phase === "taking-off" ? "날아오르는 중" : flight.phase === "landing" ? "착륙하는 중" : "날기"}</button><span aria-live="polite">{thunderAdultFlightEnabled && thunderAdultFlight.error ? "날기 이미지를 불러오지 못했어요. 다시 눌러 주세요." : thunderAdultFlightEnabled && thunderAdultFlight.landingRequested ? "날갯짓을 마치고 땅으로 내려와요." : flight.phase === "flying" ? thunderAdultFlightEnabled ? "좌우로 드래그하면 날아요. 손을 떼면 공중에 머물러요. 날기를 다시 누르면 착륙해요." : "좌우로 드래그하면 날아요. 날기를 다시 누르면 착륙해요." : flight.phase === "ground" ? "날기를 누르면 하늘로 올라가요." : flight.phase === "taking-off" ? "날아오르고 있어요." : "땅으로 내려오고 있어요."}</span></div>}</>;
}
