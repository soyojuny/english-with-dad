"use client";

import { useEffect, useRef } from "react";
import { dragonSilhouette, drawDragonLightning, lightningPadding } from "../lib/dragon-lightning";

type Sprite = {
  image: HTMLImageElement;
  crop: [number, number, number, number];
  box: DOMRect;
  mirrored: boolean;
  breath: boolean;
};

const sheets = new Map<string, HTMLImageElement>();
const silhouettes = new Map<string, ReturnType<typeof dragonSilhouette>>();

function sheet(url: string) {
  const cached = sheets.get(url);
  if (cached) return cached;
  const image = new Image();
  image.src = url;
  sheets.set(url, image);
  return image;
}

function isFlipped(node: Element) {
  const transform = getComputedStyle(node).transform;
  return transform !== "none" && new DOMMatrixReadOnly(transform).a < 0;
}

function activeSprite(host: HTMLElement): Sprite | undefined {
  // Walk and breath layers render after idle. Skip hidden and fully faded sources.
  const sources = Array.from(host.querySelectorAll<HTMLElement | SVGSVGElement>("[data-dragon-body]")).reverse();
  for (const source of sources) {
    const style = getComputedStyle(source);
    if (style.visibility !== "visible" || Number(style.opacity) < .5) continue;
    let box = source.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    let mirrored = false;
    for (let node: Element | null = source; node && node !== host; node = node.parentElement) {
      mirrored = mirrored !== isFlipped(node);
    }
    const breath = source.getAttribute("data-dragon-body") === "breath";

    if (source instanceof HTMLImageElement) {
      if (!source.complete || !source.naturalWidth) continue;
      const { naturalWidth: w, naturalHeight: h } = source;
      if (style.objectFit === "contain") {
        const scale = Math.min(box.width / w, box.height / h);
        box = new DOMRect(box.x + (box.width - w * scale) / 2, box.y + (box.height - h * scale) / 2, w * scale, h * scale);
      }
      return { image: source, crop: [0, 0, w, h], box, mirrored, breath };
    }

    if (source instanceof SVGSVGElement) {
      const url = source.querySelector("image")?.href.baseVal;
      const matrix = source.getScreenCTM();
      if (!url || !matrix) continue;
      const image = sheet(url);
      if (!image.complete || !image.naturalWidth) continue;
      const { x, y, width, height } = source.viewBox.baseVal;
      const start = new DOMPoint(x, y).matrixTransform(matrix);
      const end = new DOMPoint(x + width, y + height).matrixTransform(matrix);
      box = new DOMRect(Math.min(start.x, end.x), start.y, Math.abs(end.x - start.x), end.y - start.y);
      return { image, crop: [x, y, width, height], box, mirrored, breath };
    }

    const url = style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
    if (!url) continue;
    const image = sheet(url);
    if (!image.complete || !image.naturalWidth) continue;
    const [columns, rows] = style.backgroundSize.split(" ").map(value => parseFloat(value) / 100);
    const [left, top] = style.backgroundPosition.split(" ").map(value => parseFloat(value) / 100);
    const w = image.naturalWidth / columns;
    const h = image.naturalHeight / rows;
    const x = Math.round(left * (columns - 1)) * w;
    const y = Math.round(top * (rows - 1)) * h;
    return { image, crop: [x, y, w, h], box, mirrored, breath };
  }
}

export function DragonLightningAura({ paused = false }: { paused?: boolean }) {
  const layer = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof CanvasRenderingContext2D === "undefined") return;
    const canvas = layer.current!;
    const host = canvas.parentElement!;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const sampler = document.createElement("canvas");
    let animation = 0;
    let previous = "";
    let origin = 0;

    function render(now: number) {
      animation = requestAnimationFrame(render);
      const sprite = activeSprite(host);
      if (!sprite) {
        canvas.hidden = true;
        return;
      }
      const { image, crop, box, mirrored, breath } = sprite;
      const bounds = host.getBoundingClientRect();
      const [, , w, h] = crop;
      if (!w || !h || !bounds.width || !bounds.height) return;

      const ratio = 112 / Math.max(w, h);
      const width = Math.round(w * ratio);
      const height = Math.round(h * ratio);
      const key = `${image.currentSrc || image.src}:${crop.join(",")}:${breath}`;
      let outline = silhouettes.get(key);
      if (!outline) {
        sampler.width = width;
        sampler.height = height;
        const ctx = sampler.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, ...crop, 0, 0, width, height);
        outline = dragonSilhouette(ctx.getImageData(0, 0, width, height), breath);
        if (!outline.length) {
          canvas.hidden = true;
          return;
        }
        silhouettes.set(key, outline);
      }

      const reduced = motion?.matches ?? false;
      const tick = reduced || paused ? 0 : Math.floor((now - (origin ||= now)) / 95);
      const paint = `${key}:${tick}:${reduced}`;
      if (paint !== previous) {
        const layerWidth = width + lightningPadding * 2;
        const layerHeight = height + lightningPadding * 2;
        if (canvas.width !== layerWidth) canvas.width = layerWidth;
        if (canvas.height !== layerHeight) canvas.height = layerHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, layerWidth, layerHeight);
        drawDragonLightning(ctx, outline, tick, reduced);
        previous = paint;
      }

      const x = isFlipped(host) ? bounds.right - box.right : box.left - bounds.left;
      const pixelX = box.width / width;
      const pixelY = box.height / height;
      canvas.style.left = `${100 * (x - lightningPadding * pixelX) / bounds.width}%`;
      canvas.style.top = `${100 * (box.top - bounds.top - lightningPadding * pixelY) / bounds.height}%`;
      canvas.style.width = `${100 * canvas.width * pixelX / bounds.width}%`;
      canvas.style.height = `${100 * canvas.height * pixelY / bounds.height}%`;
      canvas.style.transform = mirrored ? "scaleX(-1)" : "";
      canvas.hidden = false;
    }

    animation = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animation);
  }, [paused]);

  return <canvas ref={layer} className="dragon-lightning-aura" aria-hidden="true" hidden />;
}
