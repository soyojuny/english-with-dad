type Point = { x: number; y: number };

export const lightningPadding = 12;

export function dragonSilhouette({ data, width, height }: ImageData, breath: boolean): Point[] {
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i++) {
    const offset = i * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const a = data[offset + 3];
    // Breath frames bake blue-white electricity into the same image as the body.
    solid[i] = Number(a >= 104 && !(breath && g >= 145 && b >= 160 && b >= r));
  }

  const stride = width + 1;
  const edges = new Map<number, number[]>();
  function edge(from: number, to: number) {
    const next = edges.get(from);
    if (next) next.push(to);
    else edges.set(from, [to]);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      if (!solid[pixel]) continue;
      const corner = y * stride + x;
      if (y === 0 || !solid[pixel - width]) edge(corner, corner + 1);
      if (x === width - 1 || !solid[pixel + 1]) edge(corner + 1, corner + stride + 1);
      if (y === height - 1 || !solid[pixel + width]) edge(corner + stride + 1, corner + stride);
      if (x === 0 || !solid[pixel - 1]) edge(corner + stride, corner);
    }
  }

  // Keep the largest clockwise outline. Holes and detached sparks have their own loops.
  let outline: Point[] = [];
  let largestArea = 0;
  while (edges.size) {
    const start = edges.keys().next().value!;
    let vertex = start;
    let area = 0;
    const points: Point[] = [];
    do {
      const next = edges.get(vertex);
      if (!next?.length) break;
      const end = next.pop()!;
      if (!next.length) edges.delete(vertex);
      const x = vertex % stride;
      const y = Math.floor(vertex / stride);
      points.push({ x, y });
      area += x * Math.floor(end / stride) - y * (end % stride);
      vertex = end;
    } while (vertex !== start);
    if (vertex === start && area > largestArea) {
      largestArea = area;
      outline = points;
    }
  }
  return outline;
}

function addPixelLine(path: Path2D, start: Point, end: Point, size: number) {
  const steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y), 1);
  const half = Math.floor(size / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(start.x + (end.x - start.x) * i / steps);
    const y = Math.round(start.y + (end.y - start.y) * i / steps);
    path.rect(x - half, y - half, size, size);
  }
}

export function drawDragonLightning(ctx: CanvasRenderingContext2D, outline: Point[], tick: number, reduced: boolean) {
  const count = reduced ? 3 : 4;
  const step = Math.max(3, Math.round(outline.length / 62));
  const at = (index: number) => outline[((index % outline.length) + outline.length) % outline.length];
  for (let arc = 0; arc < count; arc++) {
    // Stagger the gaps so some arcs remain visible as others flicker out.
    if (!reduced && (tick + arc * 3) % 13 === 12) continue;
    const lead = Math.floor((arc / count + tick / 68) * outline.length);
    const points = Array.from({ length: 7 }, (_, i) => {
      const index = lead + i * step;
      const point = at(index);
      const before = at(index - step);
      const after = at(index + step);
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const length = Math.hypot(dx, dy) || 1;
      // Let the bolt cross the body edge as it wraps from the outside to the inside.
      const nearestEdge = Math.min(i, 6 - i);
      const side = arc % 2 === 0 ? -1 : 1;
      const zigzag = (i % 2 ? 1 : -1) * (1 + (tick + arc * 3 + i * 2) % 3);
      const lift = 1 + side * nearestEdge * 2 + zigzag;
      return {
        x: Math.round(point.x + dy / length * lift) + lightningPadding,
        y: Math.round(point.y - dx / length * lift) + lightningPadding,
      };
    });
    const fork = points[3];
    const forkDx = points[4].x - points[2].x;
    const forkDy = points[4].y - points[2].y;
    const branch = {
      x: fork.x + Math.round((forkDx - forkDy) * .35),
      y: fork.y + Math.round((forkDy + forkDx) * .35),
    };
    for (const [size, color] of [[5, "#4569ff38"], [3, "#7296ff9e"], [1, "#f4faff"]] as const) {
      const stroke = new Path2D();
      for (let i = 1; i < points.length; i++) addPixelLine(stroke, points[i - 1], points[i], size);
      if (size < 5) addPixelLine(stroke, fork, branch, size);
      ctx.fillStyle = color;
      ctx.fill(stroke);
    }
  }
}
