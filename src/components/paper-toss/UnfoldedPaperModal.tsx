"use client";

import React, { useState, useSyncExternalStore } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { RetroWindow } from "@/components/retro/RetroWindow";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import type { Artifact } from "@/lib/storage/types";

export interface UnfoldedPaperModalProps {
  open: boolean;
  milestoneShots: number;
  onKeepInPocket: () => void;
  onPinned: (artifact: Artifact) => void;
}

function createArtifactId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === "") {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle single very long word cleanly
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function renderUnfoldedPaperPng(params: {
  noteText: string;
  metaLabel: string;
  playerName: string;
  dateLabel: string;
}): string {
  const size = 800;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const computed = window.getComputedStyle(document.body);
  const handFont = computed.fontFamily || "cursive";

  // 1. Warm desk outer border + unfolded paper background
  ctx.fillStyle = "#E8DFC8";
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(40, 40, size - 80, size - 80);

  // Subtle crease shadows (unfolded crumpled look)
  ctx.strokeStyle = "rgba(92, 88, 77, 0.24)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 260);
  ctx.lineTo(760, 240);
  ctx.moveTo(40, 520);
  ctx.lineTo(760, 544);
  ctx.moveTo(270, 40);
  ctx.lineTo(250, 760);
  ctx.moveTo(540, 40);
  ctx.lineTo(560, 760);
  ctx.stroke();

  // Horizontal ruled lines
  ctx.strokeStyle = "rgba(75, 156, 211, 0.38)";
  ctx.lineWidth = 2;
  for (let y = 148; y <= 652; y += 42) {
    ctx.beginPath();
    ctx.moveTo(44, y);
    ctx.lineTo(756, y);
    ctx.stroke();
  }

  // Red vertical margin line
  ctx.strokeStyle = "rgba(224, 79, 79, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 44);
  ctx.lineTo(118, 756);
  ctx.stroke();

  // 3 Notebook binder holes
  for (const hy of [160, 400, 640]) {
    ctx.fillStyle = "#E8DFC8";
    ctx.beginPath();
    ctx.arc(76, hy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1F1F1F";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Outer charcoal ink frame
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 5;
  ctx.strokeRect(40, 40, size - 80, size - 80);

  // Header label
  ctx.fillStyle = "#5C584D";
  ctx.font = "bold 20px monospace";
  ctx.fillText("UNFOLDED NOTE", 142, 112);

  // User handwritten note text
  const textToDraw =
    params.noteText.trim() || "Nothing written — just vibes.";
  ctx.fillStyle = "#1F1F1F";
  ctx.font = `36px ${handFont}`;
  const lines = wrapTextLines(ctx, textToDraw, 580).slice(0, 10);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 142, 184 + idx * 42);
  });

  // Tilted retro rubber stamp in bottom right
  ctx.save();
  ctx.translate(534, 650);
  ctx.rotate(-0.07);
  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(-190, -48, 380, 96);
  ctx.strokeStyle = "#E04F4F";
  ctx.lineWidth = 4;
  ctx.strokeRect(-190, -48, 380, 96);
  ctx.strokeStyle = "#E04F4F";
  ctx.lineWidth = 2;
  ctx.strokeRect(-182, -40, 364, 80);

  ctx.fillStyle = "#E04F4F";
  ctx.textAlign = "center";
  ctx.font = "bold 18px monospace";
  ctx.fillText(params.metaLabel, 0, -10);
  ctx.fillText("ERA 2000", 0, 14);
  ctx.font = "bold 14px monospace";
  ctx.fillText(`${params.playerName} · ${params.dateLabel}`, 0, 34);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

export function UnfoldedPaperModal({
  open,
  milestoneShots,
  onKeepInPocket,
  onPinned,
}: UnfoldedPaperModalProps) {
  const [noteText, setNoteText] = useState("");
  const [isPinning, setIsPinning] = useState(false);

  const playerName = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPlayerName,
    localAdapter.getServerPlayerNameSnapshot
  );

  if (!open) return null;

  const metaLabel = `${milestoneShots} SHOTS · PAPER TOSS`;
  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handlePinToBoard = () => {
    if (isPinning) return;
    setIsPinning(true);
    try {
      const pngDataUrl = renderUnfoldedPaperPng({
        noteText,
        metaLabel,
        playerName,
        dateLabel,
      });

      const artifact: Artifact = {
        id: createArtifactId(),
        eraId: "2000",
        gameType: "paper-toss",
        type: "paper-note",
        title: "Unfolded Note",
        sketchId: "paper-note",
        imageDataUrl: pngDataUrl,
        pngDataUrl,
        noteText: noteText.trim(),
        metaLabel,
        strokeEvents: [],
        stats: {
          strokeCount: milestoneShots,
          undoCount: 0,
          durationSec: 0,
        },
        createdAt: new Date().toISOString(),
      };

      localAdapter.saveArtifact(artifact);
      localAdapter.updatePaperTossStats((prev) => ({
        ...prev,
        papersPinned: prev.papersPinned + 1,
      }));
      audioManager.playSave();
      setNoteText("");
      onPinned(artifact);
    } finally {
      setIsPinning(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unfolded Paper Keepsake"
      className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onKeepInPocket();
      }}
    >
      <div className="max-h-[85vh] flex flex-col w-full max-w-lg">
        <RetroWindow
          title="UNFOLDED_PAPER.TXT"
          hideDefaultMinimize
          className="flex flex-col max-h-[85vh] w-full"
          bodyClassName="flex flex-col flex-1 min-h-0 p-3 sm:p-4 gap-3"
          headerRight={
            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={onKeepInPocket}
              aria-label="Keep paper in pocket for later"
            >
              ×
            </ChunkyButton>
          }
          statusBar={
            <>
              <span>KEEPSAKE UNLOCKED</span>
              <span>{metaLabel}</span>
            </>
          }
        >
          <div className="overflow-y-auto pr-1 flex-1 space-y-3 min-h-0">
            <p className="font-hand text-lg sm:text-xl leading-snug text-[var(--dz-text-main)]">
              You sank <strong>{milestoneShots} shots</strong>! Unfold this
              paper and write whatever&apos;s on your mind.
            </p>

            {/* Unfolded Lined Notebook Sheet */}
            <div
              style={{
                borderRadius: "var(--dz-radius-window)",
                boxShadow: "var(--dz-shadow-hard-sm)",
                backgroundImage:
                  "repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(75, 156, 211, 0.35) 31px, rgba(75, 156, 211, 0.35) 32px)",
              }}
              className="relative overflow-hidden border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-3 pl-10"
            >
              {/* Red Margin Line */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-7 w-[2px] bg-[var(--dz-accent-danger)] opacity-55"
              />

              {/* Subtle Geometric SVG Fold Crease Lines */}
              <svg
                aria-hidden="true"
                viewBox="0 0 400 240"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
              >
                <line x1="0" y1="78" x2="400" y2="68" stroke="#5C584D" strokeWidth="1.5" />
                <line x1="0" y1="164" x2="400" y2="176" stroke="#5C584D" strokeWidth="1.5" />
                <line x1="138" y1="0" x2="128" y2="240" stroke="#5C584D" strokeWidth="1.5" />
                <line x1="274" y1="0" x2="284" y2="240" stroke="#5C584D" strokeWidth="1.5" />
              </svg>

              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                maxLength={240}
                rows={5}
                placeholder="Write a dumb thought, a reminder, or today's vibe..."
                className="font-hand relative z-10 w-full resize-none bg-transparent text-xl leading-[32px] text-[var(--dz-text-main)] placeholder:text-[var(--dz-text-muted)] focus:outline-none"
              />

              <div className="relative z-10 mt-2 flex flex-wrap items-end justify-between gap-2">
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  {noteText.length}/240
                </span>

                {/* Tilted Retro Rubber Stamp Preview */}
                <div className="font-mono-ui font-bold -rotate-2 border-2 border-[var(--dz-accent-danger)] bg-[var(--dz-bg-paper)] px-2.5 py-1 text-center text-[12px] leading-tight text-[var(--dz-accent-danger)]">
                  <div>{metaLabel} · ERA 2000</div>
                  <div className="text-[11px]">
                    {playerName} · {dateLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--dz-border)] pt-2">
            <ChunkyButton size="md" variant="default" onClick={onKeepInPocket}>
              KEEP IN POCKET
            </ChunkyButton>
            <ChunkyButton
              size="md"
              variant="ok"
              disabled={isPinning}
              onClick={handlePinToBoard}
            >
              {isPinning ? "PINNING..." : "PIN TO BOARD"}
            </ChunkyButton>
          </div>
        </RetroWindow>
      </div>
    </div>
  );
}
