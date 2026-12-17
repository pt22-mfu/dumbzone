"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  buildSvgWallMask,
  LOGICAL_CANVAS_SIZE,
} from "@/games/coloring/floodFill";
import type { Artifact } from "@/lib/storage/types";
import { playStrokeReplay, type ReplayHandle } from "@/lib/stroke/replay";
import { ChunkyButton } from "./ChunkyButton";
import { RetroWindow } from "./RetroWindow";

export interface ReplayModalProps {
  artifact: Artifact | null;
  svgPath: string;
  sketchTitle: string;
  headingPrefix?: string;
  onClose: () => void;
}

export function ReplayModal({
  artifact,
  svgPath,
  sketchTitle,
  headingPrefix = "HUMAN HAND REPLAY",
  onClose,
}: ReplayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const replayRef = useRef<ReplayHandle | null>(null);
  const [progress, setProgress] = useState(0);
  const [isReplaying, setIsReplaying] = useState(true);

  useEffect(() => {
    if (!artifact || !canvasRef.current) return;

    let cancelled = false;
    const canvas = canvasRef.current;

    const run = async () => {
      let wallMask: Uint8Array | null = null;
      try {
        wallMask = await buildSvgWallMask(svgPath, LOGICAL_CANVAS_SIZE);
      } catch {
        wallMask = null;
      }

      if (cancelled) return;

      setIsReplaying(true);
      setProgress(0);

      replayRef.current?.stop();
      replayRef.current = playStrokeReplay({
        canvas,
        events: artifact.strokeEvents,
        wallMask,
        durationMs: 3000,
        onProgress: (ratio) => {
          if (!cancelled) setProgress(ratio);
        },
        onComplete: () => {
          if (!cancelled) setIsReplaying(false);
        },
      });
    };

    void run();

    return () => {
      cancelled = true;
      replayRef.current?.stop();
      replayRef.current = null;
    };
  }, [artifact, svgPath]);

  if (!artifact) return null;

  const handleRestart = () => {
    setIsReplaying(true);
    setProgress(0);
    replayRef.current?.restart();
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = artifact.imageDataUrl;
    link.download = `dumbzone-${artifact.sketchId}-${artifact.id.slice(0, 6)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const { durationSec, strokeCount, undoCount } = artifact.stats;
  const pct = Math.round(progress * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Replay for ${sketchTitle}`}
      className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg">
        <RetroWindow
          title={`${headingPrefix} — ${sketchTitle.toUpperCase()}`}
          headerRight={
            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={onClose}
              aria-label="Close replay modal"
            >
              ×
            </ChunkyButton>
          }
          statusBar={
            <>
              <span>HANDMADE STROKE LOG · 800x800</span>
              <span>100% HUMAN</span>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            {/* 800x800 Replay Frame */}
            <div
              style={{
                borderRadius: "var(--dz-radius-window)",
                boxShadow: "var(--dz-shadow-hard-sm)",
              }}
              className="relative w-full aspect-square overflow-hidden border-2 border-[var(--dz-border)] dz-paper-bg"
            >
              <canvas
                ref={canvasRef}
                width={LOGICAL_CANVAS_SIZE}
                height={LOGICAL_CANVAS_SIZE}
                className="absolute inset-0 h-full w-full block"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={svgPath}
                alt={sketchTitle}
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
                draggable={false}
              />
            </div>

            {/* 3-Second Progress Bar */}
            <div className="flex items-center gap-2">
              <div className="dz-bevel-panel h-4 flex-1 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-0.5">
                <div
                  className="h-full bg-[var(--dz-accent-ok)] transition-[width] duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono-ui font-bold text-[13px] w-12 text-right">
                {pct}%
              </span>
            </div>

            {/* Human Stats LCD Bar */}
            <div className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-3 py-2">
              <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
                {durationSec}s · {strokeCount}{" "}
                {strokeCount === 1 ? "stroke" : "strokes"} · {undoCount}{" "}
                {undoCount === 1 ? "undo" : "undos"}
              </span>
              <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                {isReplaying ? "REPLAYING..." : "100% HUMAN"}
              </span>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <ChunkyButton size="md" variant="warn" onClick={handleRestart}>
                  REPLAY 3S
                </ChunkyButton>
                <ChunkyButton size="md" variant="ok" onClick={handleDownload}>
                  SAVE PNG
                </ChunkyButton>
              </div>
              <ChunkyButton size="md" variant="default" onClick={onClose}>
                BACK TO DESK
              </ChunkyButton>
            </div>
          </div>
        </RetroWindow>
      </div>
    </div>
  );
}
