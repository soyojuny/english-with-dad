"use client";
import { useEffect, useRef, useState } from "react";
import { type AdultThunderFlightFrame, adultThunderFlightArtwork, adultThunderFlightFrameMs, adultThunderTakeoff, adultThunderHover, adultThunderForward, adultThunderMoving } from "../lib/dragon-adult-thunder-flight";
import { iceFlight } from "../lib/dragon-adult-ice";
import type { FlightPhase } from "./use-dragon-flight";

type State = { phase: FlightPhase; frame: number; motion?: "hover" | "forward" | "moving" | "back" };
const ground: State = { phase: "ground", frame: 0 };
const thunderFlight = { takeoff: adultThunderTakeoff, hover: adultThunderHover, forward: adultThunderForward, moving: adultThunderMoving, frameMs: adultThunderFlightFrameMs };
export function useAdultThunderFlight(enabled: boolean, resetKey: string, paused: boolean, moving = false, ice = false) {
  const flight = ice ? iceFlight : thunderFlight;
  const sequence = (current: State) => current.phase !== "flying" ? flight.takeoff
    : current.motion === "forward" || current.motion === "back" ? flight.forward
    : current.motion === "moving" ? flight.moving : flight.hover;
  const artwork = (frame: AdultThunderFlightFrame) => ice && typeof frame === "number" ? iceFlight.artwork(frame) : adultThunderFlightArtwork(frame);
  const [state, setState] = useState<State>(ground);
  const [displayed, setDisplayed] = useState<State | null>(null);
  const [landingRequested, setLandingRequested] = useState(false);
  const [error, setError] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const images = useRef(new Map<AdultThunderFlightFrame, Promise<HTMLImageElement>>());
  const reset = () => { setState(ground); setDisplayed(null); setLandingRequested(false); };
  const load = (number: AdultThunderFlightFrame) => {
    let promise = images.current.get(number);
    if (!promise) {
      const image = new Image();
      image.src = artwork(number);
      promise = image.decode().then(() => image);
      images.current.set(number, promise);
      promise.catch(() => { if (images.current.get(number) === promise) images.current.delete(number); });
    }
    return promise;
  };
  useEffect(() => {
    reset(); setError(false); images.current.clear();
    return () => images.current.clear();
  }, [enabled, resetKey]);
  useEffect(() => {
    if (!enabled) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const hide = () => { if (document.hidden) reset(); };
    update(); query.addEventListener("change", update);
    document.addEventListener("visibilitychange", hide);
    return () => { query.removeEventListener("change", update); document.removeEventListener("visibilitychange", hide); };
  }, [enabled]);
  useEffect(() => {
    if (!enabled || paused || state.phase === "ground") return;
    if (reducedMotion && (state.phase === "landing" || landingRequested)) { reset(); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = (current: State): State => {
      const last = sequence(current).length - 1;
      if (current.phase === "landing") return current.frame === 0 ? ground : { ...current, frame: current.frame - 1 };
      if (current.phase === "taking-off") return current.frame === last ? { phase: "flying", motion: "hover", frame: 0 } : { ...current, frame: current.frame + 1 };
      if (current.motion === "forward") {
        if (!moving || landingRequested) return { ...current, motion: "back" };
        return current.frame === last ? { ...current, motion: "moving", frame: 0 } : { ...current, frame: current.frame + 1 };
      }
      if (current.motion === "back") {
        if (moving && !landingRequested) return { ...current, motion: "forward" };
        return current.frame === 0 ? landingRequested ? { phase: "landing", frame: flight.takeoff.length - 1 } : { ...current, motion: "hover", frame: 0 } : { ...current, frame: current.frame - 1 };
      }
      if (current.frame < last) return { ...current, frame: current.frame + 1 };
      if (current.motion === "moving") return !moving || landingRequested ? { ...current, motion: "back", frame: flight.forward.length - 1 } : { ...current, frame: 0 };
      if (landingRequested) return { phase: "landing", frame: flight.takeoff.length - 1 };
      return moving ? { ...current, motion: "forward", frame: 0 } : { ...current, motion: "hover", frame: 0 };
    };
    const number = reducedMotion ? flight.hover[0] : sequence(state)[state.frame];
    void load(number).then(() => {
      if (cancelled) return;
      setDisplayed(reducedMotion ? { phase: "flying", frame: 0 } : state);
      const keep = new Set([number]);
      let upcoming = state;
      for (let offset = 1; offset <= 4; offset++) {
        upcoming = next(upcoming);
        if (upcoming.phase !== "ground") keep.add(sequence(upcoming)[upcoming.frame]);
      }
      for (const index of images.current.keys()) if (!keep.has(index)) images.current.delete(index);
      for (const index of keep) void load(index).catch(() => {});
      if (reducedMotion) {
        if (state.phase !== "flying" || state.frame !== 0 || state.motion !== "hover") setState({ phase: "flying", motion: "hover", frame: 0 });
        return;
      }
      timer = setTimeout(() => {
        const upcoming = next(state);
        if (upcoming.phase === "ground") reset();
        else setState(upcoming);
      }, flight.frameMs);
    }).catch(() => { if (!cancelled) { reset(); setError(true); } });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [enabled, paused, state, reducedMotion, landingRequested, moving, ice]);
  const phase = enabled ? displayed?.phase ?? state.phase : "ground";
  return {
    phase, takeoffFrames: flight.takeoff.length, frame: displayed?.frame ?? 0, displayed, error, reducedMotion, landingRequested,
    motion: displayed?.motion ?? "hover",
    artwork: displayed ? artwork(sequence(displayed)[displayed.frame]) : null,
    toggle: () => {
      if (!enabled || paused || document.hidden) return;
      if (state.phase === "ground") { setError(false); setState({ phase: "taking-off", frame: 0 }); }
      else if (phase === "flying") setLandingRequested(true);
    },
  };
}
