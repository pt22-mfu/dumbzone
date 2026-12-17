import type {
  ArtifactStats,
  BrushTool,
  StrokeEvent,
} from "@/lib/storage/types";

/**
 * Downsamples pointer coordinates while preserving endpoints so JSON
 * payloads remain lightweight and replay stays faithful.
 */
export function downsamplePoints(
  points: [number, number][],
  minDist = 4
): [number, number][] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return [[Math.round(points[0][0]), Math.round(points[0][1])]];
  }

  const out: [number, number][] = [
    [Math.round(points[0][0]), Math.round(points[0][1])],
  ];
  const minDistSq = minDist * minDist;

  for (let i = 1; i < points.length - 1; i++) {
    const px = Math.round(points[i][0]);
    const py = Math.round(points[i][1]);
    const prev = out[out.length - 1];
    const dx = px - prev[0];
    const dy = py - prev[1];
    if (dx * dx + dy * dy >= minDistSq) {
      out.push([px, py]);
    }
  }

  const last = points[points.length - 1];
  const lx = Math.round(last[0]);
  const ly = Math.round(last[1]);
  const prev = out[out.length - 1];
  if (lx !== prev[0] || ly !== prev[1]) {
    out.push([lx, ly]);
  }

  return out;
}

export class StrokeRecorder {
  private events: StrokeEvent[] = [];
  private strokeCount = 0;
  private undoCount = 0;
  private startedAt: number | null = null;

  private ensureStarted(): void {
    if (this.startedAt === null) {
      this.startedAt = Date.now();
    }
  }

  recordStroke(
    tool: BrushTool,
    color: string,
    size: number,
    rawPoints: [number, number][]
  ): void {
    const points = downsamplePoints(rawPoints);
    if (points.length === 0) return;
    this.ensureStarted();
    this.events.push({
      type: "stroke",
      tool,
      color,
      size,
      points,
    });
    this.strokeCount += 1;
  }

  recordFill(color: string, x: number, y: number): void {
    this.ensureStarted();
    this.events.push({
      type: "fill",
      color,
      x: Math.round(x),
      y: Math.round(y),
    });
    this.strokeCount += 1;
  }

  recordClear(): void {
    this.ensureStarted();
    this.events.push({ type: "clear" });
  }

  popLastEventForUndo(): void {
    if (this.events.length > 0) {
      this.events.pop();
    }
    this.undoCount += 1;
  }

  getEvents(): StrokeEvent[] {
    return this.events.map((ev) =>
      ev.type === "stroke"
        ? { ...ev, points: ev.points.map(([x, y]) => [x, y] as [number, number]) }
        : { ...ev }
    );
  }

  getStats(): ArtifactStats {
    const durationSec =
      this.startedAt === null
        ? 0
        : Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
    return {
      strokeCount: this.strokeCount,
      undoCount: this.undoCount,
      durationSec,
    };
  }

  reset(): void {
    this.events = [];
    this.strokeCount = 0;
    this.undoCount = 0;
    this.startedAt = null;
  }
}
