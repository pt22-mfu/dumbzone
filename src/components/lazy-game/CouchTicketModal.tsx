"use client";

import React, { useState, useSyncExternalStore } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { RetroWindow } from "@/components/retro/RetroWindow";
import type { LazyRoomId, LazyTargetDef } from "@/config/games/lazyGame";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import type { Artifact } from "@/lib/storage/types";

export interface CouchTicketModalProps {
  open: boolean;
  grabbedItems: LazyTargetDef[];
  roomId: LazyRoomId;
  accidents: number;
  alreadyPinned: boolean;
  onKeepInPocket: () => void;
  onPlayAgain: () => void;
  onPinned: (artifact: Artifact) => void;
}

function createArtifactId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ticket-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function renderTicketPng(params: {
  grabbedItems: LazyTargetDef[];
  roomLabel: string;
  accidents: number;
  motto: string;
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

  // 1. Desk background + ticket card
  ctx.fillStyle = "#E8DFC8";
  ctx.fillRect(0, 0, size, size);

  // Hard shadow
  ctx.fillStyle = "#1F1F1F";
  ctx.fillRect(62, 62, 688, 688);

  // Flat ticket stock
  ctx.fillStyle = "#F7E8B5";
  ctx.fillRect(52, 52, 688, 688);
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 5;
  ctx.strokeRect(52, 52, 688, 688);

  // Perforated side notches
  for (const ny of [190, 560]) {
    ctx.fillStyle = "#E8DFC8";
    ctx.beginPath();
    ctx.arc(52, ny, 22, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(740, ny, 22, Math.PI / 2, -Math.PI / 2);
    ctx.fill();
    ctx.stroke();
  }

  // Top header ribbon
  ctx.fillStyle = "#7AE582";
  ctx.fillRect(76, 76, 640, 86);
  ctx.strokeRect(76, 76, 640, 86);

  ctx.fillStyle = "#1F1F1F";
  ctx.textAlign = "center";
  ctx.font = "bold 34px monospace";
  ctx.fillText("COUCH POTATO TROPHY", 396, 130);

  // Dashed tear line
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 190);
  ctx.lineTo(708, 190);
  ctx.stroke();
  ctx.restore();

  // 5-item checklist box
  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(88, 220, 616, 236);
  ctx.lineWidth = 3;
  ctx.strokeRect(88, 220, 616, 236);

  ctx.textAlign = "left";
  ctx.font = "bold 22px monospace";
  ctx.fillStyle = "#1F1F1F";
  params.grabbedItems.slice(0, 5).forEach((item, idx) => {
    ctx.fillText(`[✓] ${item.label.toUpperCase()}`, 118, 264 + idx * 42);
  });

  // Stats line
  ctx.font = "bold 19px monospace";
  ctx.fillStyle = "#5C584D";
  ctx.fillText(
    `STEPS TAKEN: 0 · MODE: ${params.roomLabel} · ACCIDENTS: ${params.accidents}`,
    88,
    494
  );

  // Lazy motto box
  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(88, 514, 616, 84);
  ctx.strokeRect(88, 514, 616, 84);
  ctx.fillStyle = "#1F1F1F";
  ctx.font = `32px ${handFont}`;
  const mottoText = params.motto.trim() || "Not getting up until 2001...";
  ctx.fillText(`"${mottoText.slice(0, 48)}"`, 108, 566);

  // Bottom dashed tear line
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 624);
  ctx.lineTo(708, 624);
  ctx.stroke();
  ctx.restore();

  // Tilted retro rubber stamp
  ctx.save();
  ctx.translate(490, 678);
  ctx.rotate(-0.05);
  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(-190, -38, 380, 76);
  ctx.strokeStyle = "#E04F4F";
  ctx.lineWidth = 4;
  ctx.strokeRect(-190, -38, 380, 76);
  ctx.fillStyle = "#E04F4F";
  ctx.textAlign = "center";
  ctx.font = "bold 18px monospace";
  ctx.fillText("CERTIFIED LAZY · 0 STEPS", 0, -6);
  ctx.font = "bold 15px monospace";
  ctx.fillText(`${params.playerName} · ${params.dateLabel}`, 0, 22);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

export function CouchTicketModal({
  open,
  grabbedItems,
  roomId,
  accidents,
  alreadyPinned,
  onKeepInPocket,
  onPlayAgain,
  onPinned,
}: CouchTicketModalProps) {
  const [motto, setMotto] = useState("");
  const [isPinning, setIsPinning] = useState(false);

  const playerName = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPlayerName,
    localAdapter.getServerPlayerNameSnapshot
  );

  if (!open) return null;

  const roomLabel = roomId.toUpperCase();
  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handlePinTicket = () => {
    if (isPinning || alreadyPinned) return;
    setIsPinning(true);
    try {
      const pngDataUrl = renderTicketPng({
        grabbedItems,
        roomLabel,
        accidents,
        motto,
        playerName,
        dateLabel,
      });

      const artifact: Artifact = {
        id: createArtifactId(),
        eraId: "2000",
        gameType: "lazy-game",
        type: "lazy-ticket",
        title: "Couch Potato Ticket",
        sketchId: "lazy-ticket",
        imageDataUrl: pngDataUrl,
        pngDataUrl,
        noteText: motto.trim(),
        metaLabel: "0 STEPS · THE LAZY GAME",
        strokeEvents: [],
        stats: {
          strokeCount: grabbedItems.length,
          undoCount: accidents,
          durationSec: 0,
        },
        createdAt: new Date().toISOString(),
      };

      localAdapter.saveArtifact(artifact);
      localAdapter.updateLazyGameStats((prev) => ({
        ...prev,
        ticketsPinned: prev.ticketsPinned + 1,
      }));
      audioManager.playTicketPrint();
      setMotto("");
      onPinned(artifact);
    } finally {
      setIsPinning(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Couch Potato Trophy Ticket"
      className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onKeepInPocket();
      }}
    >
      <div className="max-h-[85vh] flex flex-col w-full max-w-lg">
        <RetroWindow
          title="COUCH_TICKET.TXT"
          hideDefaultMinimize
          className="flex flex-col max-h-[85vh] w-full"
          bodyClassName="flex flex-col flex-1 min-h-0 p-3 sm:p-4 gap-3"
          headerRight={
            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={onKeepInPocket}
              aria-label="Close trophy ticket modal"
            >
              ×
            </ChunkyButton>
          }
          statusBar={
            <>
              <span>ZERO STEPS ACHIEVED</span>
              <span>{roomLabel} MODE</span>
            </>
          }
        >
          <div className="overflow-y-auto pr-1 flex-1 space-y-3 min-h-0">
            {/* Perforated Retro Ticket Card */}
            <div
              style={{
                borderRadius: "var(--dz-radius-window)",
                boxShadow: "var(--dz-shadow-hard-sm)",
              }}
              className="relative border-2 border-[var(--dz-border)] bg-[#F7E8B5] p-3"
            >
              {/* Header */}
              <div className="border-2 border-[var(--dz-border)] bg-[#7AE582] px-3 py-1.5 text-center">
                <h3 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  COUCH POTATO TROPHY
                </h3>
              </div>

              {/* Perforation Line */}
              <div className="my-2.5 border-t-2 border-dashed border-[var(--dz-border)]" />

              {/* Grabbed Items Checklist */}
              <div className="border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2.5 space-y-1">
                {grabbedItems.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]"
                  >
                    [✓] {item.label.toUpperCase()}
                  </div>
                ))}
              </div>

              {/* Stats Row */}
              <p className="font-mono-ui font-bold mt-2 text-[13px] text-[var(--dz-text-main)]">
                STEPS TAKEN: 0 · MODE: {roomLabel} · ACCIDENTS: {accidents}
              </p>

              {/* Editable Lazy Motto */}
              <div className="mt-2">
                <label
                  htmlFor="dz-lazy-motto"
                  className="font-mono-ui font-bold text-[12px] text-[var(--dz-text-muted)]"
                >
                  LAZY MOTTO:
                </label>
                <input
                  id="dz-lazy-motto"
                  type="text"
                  maxLength={80}
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  placeholder="Not getting up until 2001..."
                  style={{ borderRadius: "var(--dz-radius-btn)" }}
                  className="font-hand mt-1 w-full border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-1.5 text-lg text-[var(--dz-text-main)]"
                />
              </div>

              {/* Tilted Stamp Preview */}
              <div className="mt-3 flex justify-end">
                <div className="font-mono-ui font-bold -rotate-2 border-2 border-[var(--dz-accent-danger)] bg-[var(--dz-bg-paper)] px-2.5 py-1 text-center text-[12px] leading-tight text-[var(--dz-accent-danger)]">
                  <div>CERTIFIED LAZY · 0 STEPS</div>
                  <div className="text-[11px]">
                    {playerName} · {dateLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--dz-border)] pt-2">
            <div className="flex items-center gap-1.5">
              <ChunkyButton size="sm" variant="default" onClick={onKeepInPocket}>
                KEEP IN POCKET
              </ChunkyButton>
              <ChunkyButton size="sm" variant="warn" onClick={onPlayAgain}>
                PLAY AGAIN
              </ChunkyButton>
            </div>
            <ChunkyButton
              size="md"
              variant="ok"
              disabled={isPinning || alreadyPinned}
              onClick={handlePinTicket}
            >
              {alreadyPinned
                ? "PINNED!"
                : isPinning
                  ? "PINNING..."
                  : "PIN TO BOARD"}
            </ChunkyButton>
          </div>
        </RetroWindow>
      </div>
    </div>
  );
}
