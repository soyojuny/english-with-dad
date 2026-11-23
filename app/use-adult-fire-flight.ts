"use client";
import { useEffect, useRef, useState } from "react";
import type { FlightPhase } from "./use-dragon-flight";
import { adultFireFlight, adultFireFlightArtwork, adultFireHover, adultFireMove } from "../lib/dragon-adult-flight";

export function useAdultFireFlight(enabled: boolean, resetKey: string, paused: boolean, moving = false) {
  const [state, setState] = useState<{ phase: FlightPhase; frame: number }>({ phase: "ground", frame: 0 });
  const [displayed, setDisplayed] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const images = useRef(new Map<number, Promise<HTMLImageElement>>());
  const landingRequested = useRef(false);
  const load = (frame: number) => {
    let promise = images.current.get(frame);
    if (!promise) {
      const image = new Image();
      image.src = adultFireFlightArtwork(frame);
      promise = image.decode().then(() => image);
      images.current.set(frame, promise);
      promise.catch(() => { if (images.current.get(frame) === promise) images.current.delete(frame); });
    }
    return promise;
  };
  useEffect(() => {
    setState({ phase: "ground", frame: 0 }); setDisplayed(null); setError(false);
    landingRequested.current = false; images.current.clear();
    return () => images.current.clear();
  }, [enabled, resetKey]);
  useEffect(() => {
    if (!enabled) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const cancel = () => { if (document.hidden) { setState({ phase: "ground", frame: 0 }); setDisplayed(null); landingRequested.current = false; } };
    update(); query.addEventListener("change", update); document.addEventListener("visibilitychange", cancel);
    return () => { query.removeEventListener("change", update); document.removeEventListener("visibilitychange", cancel); };
  }, [enabled]);
  useEffect(() => {
    setState(current => current.phase === "flying" ? { ...current, frame: 0 } : current);
  }, [moving]);
  useEffect(() => {
    if (!enabled || state.phase === "ground" || paused) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sequence = moving ? adultFireMove : adultFireHover;
    const frame = reducedMotion ? adultFireFlight.takeoffFrames - 1 : state.phase === "flying" ? sequence[state.frame % sequence.length] : state.frame;
    void load(frame).then(() => {
      if (cancelled) return;
      setDisplayed(frame);
      // Retain only the current pose and four upcoming decoded images.
      const upcoming = Array.from({ length: 5 }, (_, offset) => {
        if (state.phase === "landing") return Math.max(0, frame - offset);
        if (state.phase === "flying") return sequence[(state.frame + offset) % sequence.length];
        const next = frame + offset;
        return next < adultFireFlight.takeoffFrames ? next : adultFireHover[(next - adultFireFlight.takeoffFrames) % adultFireHover.length];
      });
      for (const index of images.current.keys()) if (!upcoming.includes(index)) images.current.delete(index);
      for (const index of upcoming) void load(index).catch(() => {});
      if (reducedMotion && state.phase === "flying") return;
      timer = setTimeout(() => {
        if (reducedMotion) {
          setState({ phase: state.phase === "landing" ? "ground" : "flying", frame: 0 });
          if (state.phase === "landing") setDisplayed(null);
        } else if (state.phase === "landing") {
          if (frame === 0) { setState({ phase: "ground", frame: 0 }); setDisplayed(null); }
          else setState({ phase: "landing", frame: frame - 1 });
        } else if (state.phase === "taking-off") {
          setState({ phase: frame === adultFireFlight.takeoffFrames - 1 ? "flying" : "taking-off", frame: frame === adultFireFlight.takeoffFrames - 1 ? 0 : frame + 1 });
        } else if (state.frame === sequence.length - 1) {
          setState(landingRequested.current ? { phase: "landing", frame: adultFireFlight.takeoffFrames - 1 } : { phase: "flying", frame: 0 });
        } else setState({ phase: "flying", frame: state.frame + 1 });
      }, reducedMotion ? 0 : state.phase === "flying" ? (moving ? adultFireFlight.moveFrameMs : adultFireFlight.hoverFrameMs) : adultFireFlight.frameMs);
    }).catch(() => {
      if (!cancelled) { setError(true); setDisplayed(null); setState({ phase: "ground", frame: 0 }); landingRequested.current = false; }
    });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [enabled, state, paused, reducedMotion, moving]);
  return {
    phase: enabled ? state.phase : "ground", displayed, error,
    toggle: () => {
      if (!enabled || paused || document.hidden) return;
      if (state.phase === "ground") { landingRequested.current = false; setError(false); setState({ phase: "taking-off", frame: 0 }); }
      else if (state.phase === "flying") {
        if (reducedMotion) { setState({ phase: "ground", frame: 0 }); setDisplayed(null); }
        else landingRequested.current = true;
      }
    },
  };
}
