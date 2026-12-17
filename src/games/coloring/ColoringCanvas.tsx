"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { audioManager } from "@/lib/audio/audioManager";
import type { ArtifactStats, StrokeEvent } from "@/lib/storage/types";
import { StrokeRecorder } from "@/lib/stroke/recorder";
import {
  drawCrayonDot,
  drawCrayonSegment,
  drawEraserDot,
  drawEraserSegment,
} from "@/lib/stroke/replay";
import {
  buildSvgWallMask,
  loadImage,
  LOGICAL_CANVAS_SIZE,
  scanlineFloodFill,
} from "./floodFill";
import type { BrushSize, ColoringTool } from "./Toolbar";

const MAX_UNDO_STEPS = 20;

export interface ColoringCanvasHandle {
  undo: () => void;
  clear: () => void;
  exportPng: () => Promise<string>;
  getStrokeEvents: () => StrokeEvent[];
  getStats: () => ArtifactStats;
}

export interface ColoringCanvasProps {
  svgPath: string;
  sketchTitle: string;
  tool: ColoringTool;
  brushSize: BrushSize;
  activeColor: string;
  onUndoAvailabilityChange: (canUndo: boolean) => void;
}

export const ColoringCanvas = forwardRef<
  ColoringCanvasHandle,
  ColoringCanvasProps
>(function ColoringCanvas(
  {
    svgPath,
    sketchTitle,
    tool,
    brushSize,
    activeColor,
    onUndoAvailabilityChange,
  },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wallMaskRef = useRef<Uint8Array | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const recorderRef = useRef<StrokeRecorder>(new StrokeRecorder());

  const activePointerIdRef = useRef<number | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<[number, number] | null>(null);
  const activeStrokePointsRef = useRef<[number, number][]>([]);
  const preStrokeSnapshotRef = useRef<ImageData | null>(null);

  const syncUndoState = useCallback(() => {
    onUndoAvailabilityChange(undoStackRef.current.length > 0);
  }, [onUndoAvailabilityChange]);

  const pushUndoSnapshot = useCallback((snapshot: ImageData) => {
    undoStackRef.current.push(snapshot);
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      undoStackRef.current.shift();
    }
    syncUndoState();
  }, [syncUndoState]);

  // Reset drawing & preload SVG wall mask when switching sketches
  useEffect(() => {
    let cancelled = false;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    undoStackRef.current = [];
    recorderRef.current.reset();
    activePointerIdRef.current = null;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    activeStrokePointsRef.current = [];
    preStrokeSnapshotRef.current = null;
    syncUndoState();

    wallMaskRef.current = null;
    void buildSvgWallMask(svgPath, LOGICAL_CANVAS_SIZE)
      .then((mask) => {
        if (!cancelled) {
          wallMaskRef.current = mask;
        }
      })
      .catch(() => {
        if (!cancelled) {
          wallMaskRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [svgPath, syncUndoState]);

  const getLogicalCoords = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_CANVAS_SIZE / Math.max(1, rect.width);
    const scaleY = LOGICAL_CANVAS_SIZE / Math.max(1, rect.height);
    const x = Math.max(
      0,
      Math.min(LOGICAL_CANVAS_SIZE - 1, (e.clientX - rect.left) * scaleX)
    );
    const y = Math.max(
      0,
      Math.min(LOGICAL_CANVAS_SIZE - 1, (e.clientY - rect.top) * scaleY)
    );
    return [x, y];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (activePointerIdRef.current !== null) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;

    e.preventDefault();
    const [x, y] = getLogicalCoords(e);

    if (tool === "fill") {
      const snapshot = ctx.getImageData(
        0,
        0,
        LOGICAL_CANVAS_SIZE,
        LOGICAL_CANVAS_SIZE
      );
      const changed = scanlineFloodFill(
        ctx,
        x,
        y,
        activeColor,
        wallMaskRef.current
      );
      if (changed) {
        pushUndoSnapshot(snapshot);
        recorderRef.current.recordFill(activeColor, x, y);
        audioManager.playPop();
      }
      return;
    }

    // Brush or Eraser stroke start
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }

    activePointerIdRef.current = e.pointerId;
    isDrawingRef.current = true;
    lastPointRef.current = [x, y];
    activeStrokePointsRef.current = [[x, y]];
    preStrokeSnapshotRef.current = ctx.getImageData(
      0,
      0,
      LOGICAL_CANVAS_SIZE,
      LOGICAL_CANVAS_SIZE
    );

    if (tool === "eraser") {
      drawEraserDot(ctx, x, y, brushSize);
    } else {
      drawCrayonDot(ctx, x, y, activeColor, brushSize);
      audioManager.playPop();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) {
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx || !lastPointRef.current) return;

    e.preventDefault();
    const [x, y] = getLogicalCoords(e);
    const [px, py] = lastPointRef.current;

    if (tool === "eraser") {
      drawEraserSegment(ctx, px, py, x, y, brushSize);
    } else {
      drawCrayonSegment(ctx, px, py, x, y, activeColor, brushSize);
    }

    lastPointRef.current = [x, y];
    activeStrokePointsRef.current.push([x, y]);
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) {
      return;
    }

    const canvas = canvasRef.current;
    if (canvas) {
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }

    if (preStrokeSnapshotRef.current) {
      pushUndoSnapshot(preStrokeSnapshotRef.current);
      preStrokeSnapshotRef.current = null;
    }

    if (activeStrokePointsRef.current.length > 0) {
      recorderRef.current.recordStroke(
        tool === "eraser" ? "eraser" : "brush",
        activeColor,
        brushSize,
        activeStrokePointsRef.current
      );
    }

    activePointerIdRef.current = null;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    activeStrokePointsRef.current = [];
  };

  useImperativeHandle(
    ref,
    () => ({
      undo: () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d", { willReadFrequently: true });
        if (!canvas || !ctx) return;
        const prev = undoStackRef.current.pop();
        if (!prev) return;
        ctx.putImageData(prev, 0, 0);
        recorderRef.current.popLastEventForUndo();
        audioManager.playUndo();
        syncUndoState();
      },
      clear: () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d", { willReadFrequently: true });
        if (!canvas || !ctx) return;
        const snapshot = ctx.getImageData(
          0,
          0,
          LOGICAL_CANVAS_SIZE,
          LOGICAL_CANVAS_SIZE
        );
        pushUndoSnapshot(snapshot);
        ctx.clearRect(0, 0, LOGICAL_CANVAS_SIZE, LOGICAL_CANVAS_SIZE);
        recorderRef.current.recordClear();
        audioManager.playClear();
      },
      exportPng: async () => {
        const composite = document.createElement("canvas");
        composite.width = LOGICAL_CANVAS_SIZE;
        composite.height = LOGICAL_CANVAS_SIZE;
        const ctx = composite.getContext("2d");
        if (!ctx) return "";

        // 1. Warm paper base (#FFFDF5)
        ctx.fillStyle = "#FFFDF5";
        ctx.fillRect(0, 0, LOGICAL_CANVAS_SIZE, LOGICAL_CANVAS_SIZE);

        // 2. User crayon & fill paint canvas
        if (canvasRef.current) {
          ctx.drawImage(canvasRef.current, 0, 0);
        }

        // 3. Crisp top SVG line art
        try {
          const svgImg = await loadImage(svgPath);
          ctx.drawImage(
            svgImg,
            0,
            0,
            LOGICAL_CANVAS_SIZE,
            LOGICAL_CANVAS_SIZE
          );
        } catch {
          // If SVG load fails unexpectedly, export paint layer safely
        }

        return composite.toDataURL("image/png");
      },
      getStrokeEvents: () => recorderRef.current.getEvents(),
      getStats: () => recorderRef.current.getStats(),
    }),
    [pushUndoSnapshot, svgPath, syncUndoState]
  );

  return (
    <div
      style={{
        borderRadius: "var(--dz-radius-window)",
        boxShadow: "var(--dz-shadow-hard-sm)",
      }}
      className="dz-canvas-touch dz-paper-bg relative mx-auto w-full max-w-[620px] aspect-square overflow-hidden border-2 border-[var(--dz-border)]"
    >
      {/* Layer 2: Interactive 800x800 Drawing Canvas */}
      <canvas
        ref={canvasRef}
        width={LOGICAL_CANVAS_SIZE}
        height={LOGICAL_CANVAS_SIZE}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onContextMenu={(e) => e.preventDefault()}
        className="dz-canvas-touch relative z-10 block h-full w-full cursor-crosshair"
        aria-label={`${sketchTitle} coloring canvas`}
      />

      {/* Layer 3: Crisp SVG Line Art Overlay (pointer-events: none) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={svgPath}
        alt={sketchTitle}
        draggable={false}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
      />
    </div>
  );
});
