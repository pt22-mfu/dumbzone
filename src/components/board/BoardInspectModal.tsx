"use client";

import React, { useState } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { ReplayModal } from "@/components/retro/ReplayModal";
import { RetroWindow } from "@/components/retro/RetroWindow";
import {
  BOARD_SCALE_STEP,
  BOARD_TILT_STEPS,
  clampBoardScale,
  DEFAULT_BOARD_SCALE,
  MAX_BOARD_SCALE,
  MIN_BOARD_SCALE,
} from "@/config/board";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import type { Artifact } from "@/lib/storage/types";

export interface BoardInspectModalProps {
  artifact: Artifact | null;
  onClose: () => void;
  onTilt: (artifact: Artifact) => void;
  onResize: (artifact: Artifact, nextScale: number) => void;
  onTogglePin: (artifact: Artifact) => void;
  onDelete: (id: string) => void;
}

export function BoardInspectModal({
  artifact,
  onClose,
  onTilt,
  onResize,
  onTogglePin,
  onDelete,
}: BoardInspectModalProps) {
  const [replayOpen, setReplayOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  if (!artifact) return null;

  const isPaperNote = artifact.type === "paper-note";
  const isLazyTicket = artifact.type === "lazy-ticket";
  const isColoring = !isPaperNote && !isLazyTicket;
  const sketchMeta =
    ERA_2000_CONFIG.sketches.find((s) => s.id === artifact.sketchId) ??
    ERA_2000_CONFIG.sketches[0];
  const title = isPaperNote
    ? artifact.title || "Unfolded Note"
    : isLazyTicket
      ? artifact.title || "Couch Potato Ticket"
      : sketchMeta.title;
  const metaBadge = isPaperNote
    ? artifact.metaLabel || "PAPER TOSS"
    : isLazyTicket
      ? artifact.metaLabel || "0 STEPS · THE LAZY GAME"
      : `${artifact.stats.durationSec}s · ${artifact.stats.strokeCount} strokes`;
  const previewSrc = artifact.pngDataUrl || artifact.imageDataUrl;
  const canReplay = isColoring && Array.isArray(artifact.strokeEvents);
  const isPinned = artifact.pinnedOnBoard === true;
  const currentTilt = artifact.boardRotation ?? 0;
  const currentScale = clampBoardScale(
    artifact.boardScale ?? DEFAULT_BOARD_SCALE
  );
  const scalePct = Math.round(currentScale * 100);

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = previewSrc;
    link.download = `dumbzone-${artifact.sketchId}-${artifact.id.slice(0, 6)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (replayOpen && canReplay) {
    return (
      <ReplayModal
        artifact={artifact}
        svgPath={sketchMeta.svgPath}
        sketchTitle={sketchMeta.title}
        onClose={() => setReplayOpen(false)}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${title}`}
      className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[85vh] flex flex-col w-full max-w-lg">
        <RetroWindow
          title={`MEMORY_INSPECT — ${title.toUpperCase()}`}
          hideDefaultMinimize
          className="flex flex-col max-h-[85vh] w-full"
          bodyClassName="flex flex-col flex-1 min-h-0 p-3 sm:p-4 gap-3"
          headerRight={
            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={onClose}
              aria-label="Close memory inspector"
            >
              ×
            </ChunkyButton>
          }
          statusBar={
            <>
              <span>{metaBadge}</span>
              <span>
                SIZE: {scalePct}% · TILT:{" "}
                {currentTilt > 0 ? `+${currentTilt}` : currentTilt}°
              </span>
            </>
          }
        >
          <div className="overflow-y-auto pr-1 flex-1 space-y-3 min-h-0">
            <div
              style={{
                borderRadius: "var(--dz-radius-window)",
                boxShadow: "var(--dz-shadow-hard-sm)",
              }}
              className="relative mx-auto aspect-square w-full max-w-[360px] overflow-hidden border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc}
                alt={title}
                className="h-full w-full object-contain"
              />
            </div>

            {(isPaperNote || isLazyTicket) && artifact.noteText && (
              <div className="dz-bevel-panel border-2 border-dashed border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-2">
                <p className="font-hand text-lg leading-snug text-[var(--dz-text-main)]">
                  &ldquo;{artifact.noteText}&rdquo;
                </p>
              </div>
            )}
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--dz-border)] pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {canReplay && (
                <ChunkyButton
                  size="sm"
                  variant="warn"
                  onClick={() => setReplayOpen(true)}
                >
                  REPLAY
                </ChunkyButton>
              )}

              <ChunkyButton
                size="sm"
                variant="lcd"
                onClick={() => onTilt(artifact)}
                title={`Cycle tilt (${BOARD_TILT_STEPS.join("°, ")}°)`}
              >
                TILT ↻
              </ChunkyButton>

              <div
                className="inline-flex items-center gap-1"
                role="group"
                aria-label="Resize memory card"
              >
                <ChunkyButton
                  size="sm"
                  variant="default"
                  disabled={currentScale <= MIN_BOARD_SCALE}
                  onClick={() =>
                    onResize(artifact, currentScale - BOARD_SCALE_STEP)
                  }
                  title="Zoom out (-15%)"
                >
                  SIZE -
                </ChunkyButton>

                <ChunkyButton
                  size="sm"
                  variant="lcd"
                  onClick={() => onResize(artifact, DEFAULT_BOARD_SCALE)}
                  title="Reset size to 100%"
                >
                  {scalePct}%
                </ChunkyButton>

                <ChunkyButton
                  size="sm"
                  variant="default"
                  disabled={currentScale >= MAX_BOARD_SCALE}
                  onClick={() =>
                    onResize(artifact, currentScale + BOARD_SCALE_STEP)
                  }
                  title="Zoom in (+15%)"
                >
                  SIZE +
                </ChunkyButton>
              </div>

              <ChunkyButton
                size="sm"
                variant={isPinned ? "default" : "primary"}
                onClick={() => onTogglePin(artifact)}
              >
                {isPinned ? "UNPIN" : "PIN TO BOARD"}
              </ChunkyButton>

              <ChunkyButton
                size="sm"
                variant="ok"
                onClick={handleDownload}
              >
                DOWNLOAD PNG
              </ChunkyButton>
            </div>

            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={() => setDeleteConfirmOpen(true)}
            >
              DELETE
            </ChunkyButton>
          </div>
        </RetroWindow>
      </div>

      {/* RetroWindow Delete Confirmation */}
      {deleteConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete memory"
          className="dz-dither-backdrop fixed inset-0 z-[60] flex items-center justify-center p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm">
            <RetroWindow
              title="TOSS_MEMORY.EXE"
              hideDefaultMinimize
              headerRight={
                <ChunkyButton
                  size="sm"
                  variant="danger"
                  onClick={() => setDeleteConfirmOpen(false)}
                  aria-label="Cancel delete"
                >
                  ×
                </ChunkyButton>
              }
            >
              <div className="flex flex-col gap-3">
                <p className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                  Toss &ldquo;{title}&rdquo; forever?
                </p>
                <p className="font-hand text-lg text-[var(--dz-text-muted)]">
                  This removes it from both your corkboard and saved drawer.
                </p>
                <div className="flex justify-end gap-2">
                  <ChunkyButton
                    size="sm"
                    variant="default"
                    onClick={() => setDeleteConfirmOpen(false)}
                  >
                    KEEP IT
                  </ChunkyButton>
                  <ChunkyButton
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      audioManager.playClear();
                      setDeleteConfirmOpen(false);
                      onDelete(artifact.id);
                      onClose();
                    }}
                  >
                    DELETE
                  </ChunkyButton>
                </div>
              </div>
            </RetroWindow>
          </div>
        </div>
      )}
    </div>
  );
}
