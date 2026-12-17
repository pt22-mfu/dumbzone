import { hexToRgba, scanlineFloodFill } from "@/games/coloring/floodFill";
import type { StrokeEvent } from "@/lib/storage/types";

const STAMP_VARIANTS = 4;
const stampCache = new Map<string, HTMLCanvasElement[]>();

function hash2D(x: number, y: number, seed = 0): number {
  let n = Math.imul(Math.floor(x) ^ seed, 374761393) + Math.imul(Math.floor(y), 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function getCrayonStamps(color: string, size: number): HTMLCanvasElement[] {
  const key = `${color}:${size}`;
  const existing = stampCache.get(key);
  if (existing) return existing;

  const [r, g, b] = hexToRgba(color);
  const dim = Math.max(8, Math.ceil(size + 6));
  const radius = size / 2;
  const center = dim / 2;
  const variants: HTMLCanvasElement[] = [];

  for (let v = 0; v < STAMP_VARIANTS; v++) {
    const canvas = document.createElement("canvas");
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      variants.push(canvas);
      continue;
    }

    const imgData = ctx.createImageData(dim, dim);
    const data = imgData.data;

    for (let py = 0; py < dim; py++) {
      for (let px = 0; px < dim; px++) {
        const dx = px + 0.5 - center;
        const dy = py + 0.5 - center;
        const dist = Math.hypot(dx, dy);

        // Slight organic edge roughness + paper tooth speckles
        const edgeNoise = (hash2D(px, py, v * 97 + 11) - 0.5) * Math.max(1.4, size * 0.14);
        if (dist > radius + edgeNoise) continue;

        const grain = hash2D(px * 2, py * 2, v * 193 + 31);
        const normDist = dist / Math.max(1, radius);

        // Paper tooth skips a tiny fraction of pixels near the edge for wax texture
        if (normDist > 0.62 && grain < 0.28) continue;
        if (grain < 0.08) continue;

        const alphaFactor = normDist > 0.78 ? 0.72 : 0.94;
        const off = (py * dim + px) * 4;
        data[off] = r;
        data[off + 1] = g;
        data[off + 2] = b;
        data[off + 3] = Math.round(255 * alphaFactor);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    variants.push(canvas);
  }

  stampCache.set(key, variants);
  return variants;
}

export function drawCrayonDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size: number
): void {
  const stamps = getCrayonStamps(color, size);
  const idx = Math.floor(hash2D(x, y, 7) * stamps.length) % stamps.length;
  const stamp = stamps[idx];
  const jx = (hash2D(x, y, 19) - 0.5) * Math.min(2.2, size * 0.08);
  const jy = (hash2D(x, y, 43) - 0.5) * Math.min(2.2, size * 0.08);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(
    stamp,
    x + jx - stamp.width / 2,
    y + jy - stamp.height / 2
  );
  ctx.restore();
}

export function drawCrayonSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  size: number
): void {
  const stamps = getCrayonStamps(color, size);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(2, size * 0.16);
  const steps = Math.max(1, Math.ceil(dist / step));

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const variantIdx = Math.floor(hash2D(x, y, i + 13) * stamps.length) % stamps.length;
    const stamp = stamps[variantIdx];
    const jitterAmp = Math.min(2.4, size * 0.08);
    const jx = (hash2D(x, y, i * 3 + 5) - 0.5) * jitterAmp;
    const jy = (hash2D(x, y, i * 5 + 17) - 0.5) * jitterAmp;

    ctx.drawImage(
      stamp,
      x + jx - stamp.width / 2,
      y + jy - stamp.height / 2
    );
  }

  ctx.restore();
}

export function drawEraserDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawEraserSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

interface ReplayStep {
  run: (ctx: CanvasRenderingContext2D) => void;
  weight: number;
}

function buildReplaySteps(
  events: StrokeEvent[],
  wallMask?: Uint8Array | null
): ReplayStep[] {
  const steps: ReplayStep[] = [];

  for (const event of events) {
    if (event.type === "clear") {
      steps.push({
        weight: 4,
        run: (ctx) => {
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        },
      });
    } else if (event.type === "fill") {
      steps.push({
        weight: 6,
        run: (ctx) => {
          scanlineFloodFill(ctx, event.x, event.y, event.color, wallMask);
        },
      });
    } else if (event.type === "stroke") {
      const pts = event.points;
      if (pts.length === 0) continue;

      if (pts.length === 1) {
        const [x, y] = pts[0];
        steps.push({
          weight: 1,
          run: (ctx) => {
            if (event.tool === "eraser") {
              drawEraserDot(ctx, x, y, event.size);
            } else {
              drawCrayonDot(ctx, x, y, event.color, event.size);
            }
          },
        });
      } else {
        for (let i = 1; i < pts.length; i++) {
          const [x0, y0] = pts[i - 1];
          const [x1, y1] = pts[i];
          steps.push({
            weight: 1,
            run: (ctx) => {
              if (event.tool === "eraser") {
                drawEraserSegment(ctx, x0, y0, x1, y1, event.size);
              } else {
                drawCrayonSegment(ctx, x0, y0, x1, y1, event.color, event.size);
              }
            },
          });
        }
      }
    }
  }

  return steps;
}

export interface ReplayOptions {
  canvas: HTMLCanvasElement;
  events: StrokeEvent[];
  wallMask?: Uint8Array | null;
  durationMs?: number;
  onProgress?: (ratio: number) => void;
  onComplete?: () => void;
}

export interface ReplayHandle {
  stop: () => void;
  restart: () => void;
}

/**
 * Plays back recorded StrokeEvents smoothly over ~3 seconds on the target
 * 800x800 canvas via requestAnimationFrame.
 */
export function playStrokeReplay({
  canvas,
  events,
  wallMask,
  durationMs = 3000,
  onProgress,
  onComplete,
}: ReplayOptions): ReplayHandle {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const steps = buildReplaySteps(events, wallMask);

  // Prefix cumulative weights for deterministic timeline mapping
  const cumulativeWeights: number[] = [];
  let totalWeight = 0;
  for (const s of steps) {
    totalWeight += s.weight;
    cumulativeWeights.push(totalWeight);
  }

  let rafId: number | null = null;
  let stopped = false;
  let startTime = 0;
  let cursor = 0;

  const tick = (now: number) => {
    if (stopped || !ctx) return;

    if (startTime === 0) {
      startTime = now;
    }

    const elapsed = now - startTime;
    const ratio = totalWeight === 0 ? 1 : Math.min(1, elapsed / durationMs);
    const targetWeight = ratio * totalWeight;

    while (cursor < steps.length && cumulativeWeights[cursor] <= targetWeight) {
      steps[cursor].run(ctx);
      cursor++;
    }

    onProgress?.(ratio);

    if (ratio >= 1 || cursor >= steps.length) {
      while (cursor < steps.length) {
        steps[cursor].run(ctx);
        cursor++;
      }
      onProgress?.(1);
      onComplete?.();
      rafId = null;
      return;
    }

    rafId = window.requestAnimationFrame(tick);
  };

  const start = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    stopped = false;
    startTime = 0;
    cursor = 0;
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onProgress?.(0);

    if (steps.length === 0) {
      onProgress?.(1);
      onComplete?.();
      return;
    }

    rafId = window.requestAnimationFrame(tick);
  };

  start();

  return {
    stop: () => {
      stopped = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    restart: () => {
      start();
    },
  };
}
