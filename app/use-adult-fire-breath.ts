"use client";
import { useEffect, useRef, useState } from "react";
import { adultFireBreathArtwork, adultFireBreathFrames, adultFireBreathFrameMs, adultFireBreathReducedFrame } from "../lib/dragon-adult-breath";

export function useAdultFireBreath(enabled: boolean, resetKey: string, paused: boolean, animation = { artwork: adultFireBreathArtwork, frames: adultFireBreathFrames, frameMs: adultFireBreathFrameMs, reducedFrame: adultFireBreathReducedFrame }) {
  const [frame, setFrame] = useState<number | null>(null);
  const [displayed, setDisplayed] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const images = useRef(new Map<number, Promise<HTMLImageElement>>());
  const active = enabled && frame !== null;
  const load = (index: number) => {
    let promise = images.current.get(index);
    if (!promise) {
      const image = new Image();
      image.src = animation.artwork(index);
      promise = image.decode().then(() => image);
      images.current.set(index, promise);
      promise.catch(() => { if (images.current.get(index) === promise) images.current.delete(index); });
    }
    return promise;
  };
  useEffect(() => {
    setFrame(null); setDisplayed(null); setError(false); images.current.clear();
    if (enabled) void load(0).catch(() => {});
    return () => images.current.clear();
  }, [enabled, resetKey, animation.artwork]);
  useEffect(() => {
    if (!enabled) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const cancel = () => { if (document.hidden) { setFrame(null); setDisplayed(null); } };
    update(); query.addEventListener("change", update);
    document.addEventListener("visibilitychange", cancel);
    return () => { query.removeEventListener("change", update); document.removeEventListener("visibilitychange", cancel); };
  }, [enabled]);
  useEffect(() => {
    if (!active || frame === null || paused) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = reducedMotion ? animation.reducedFrame : frame;
    void load(next).then(() => {
      if (cancelled) return;
      setDisplayed(next);
      const keep = new Set(Array.from({ length: reducedMotion ? 1 : 5 }, (_, offset) => next + offset).filter(index => index < animation.frames));
      for (const index of images.current.keys()) if (!keep.has(index)) images.current.delete(index);
      for (const index of keep) void load(index).catch(() => {});
      // Slow image loads hold the previous decoded pose instead of flashing or skipping frames.
      timer = setTimeout(() => {
        if (reducedMotion || frame === animation.frames - 1) { setFrame(null); setDisplayed(null); }
        else setFrame(frame + 1);
      }, reducedMotion ? 300 : animation.frameMs);
    }).catch(() => {
      if (!cancelled) { setFrame(null); setDisplayed(null); setError(true); }
    });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [active, frame, paused, reducedMotion, animation.artwork]);
  return {
    active, displayed, error,
    start: () => {
      if (enabled && !active && !paused && !document.hidden) { setError(false); setDisplayed(null); setFrame(0); }
    },
  };
}
