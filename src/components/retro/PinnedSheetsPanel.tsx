"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { localAdapter } from "@/lib/storage/localAdapter";
import type { Artifact } from "@/lib/storage/types";
import { ChunkyButton } from "./ChunkyButton";
import { ReplayModal } from "./ReplayModal";
import { RetroWindow } from "./RetroWindow";

export interface PinnedSheetsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function PinnedSheetsPanel({ open, onClose }: PinnedSheetsPanelProps) {
  const router = useRouter();
  const [selectedReplay, setSelectedReplay] = useState<Artifact | null>(null);

  const artifacts = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getArtifacts,
    localAdapter.getServerArtifactsSnapshot
  );

  const handleDownloadArtifact = (artifact: Artifact) => {
    const src = artifact.pngDataUrl || artifact.imageDataUrl;
    const link = document.createElement("a");
    link.href = src;
    link.download = `dumbzone-${artifact.sketchId}-${artifact.id.slice(0, 6)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getSketchMeta = (sketchId: string) =>
    ERA_2000_CONFIG.sketches.find((s) => s.id === sketchId) ??
    ERA_2000_CONFIG.sketches[0];

  const replaySketch = selectedReplay
    ? getSketchMeta(selectedReplay.sketchId)
    : ERA_2000_CONFIG.sketches[0];

  if (!open && !selectedReplay) return null;

  return (
    <>
      {open && (
        <RetroWindow
          title={`PINNED_TO_DESK (${artifacts.length})`}
          headerRight={
            <div className="flex items-center gap-1.5">
              {artifacts.length >= 1 && (
                <ChunkyButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    onClose();
                    router.push("/board");
                  }}
                >
                  OPEN YOUR BOARD ↗
                </ChunkyButton>
              )}
              <ChunkyButton size="sm" variant="default" onClick={onClose}>
                HIDE
              </ChunkyButton>
            </div>
          }
        >
          {artifacts.length === 0 ? (
            <div className="dz-bevel-panel border-2 border-dashed border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-4 text-center">
              <p className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                Nothing pinned yet. Go mess up a page.
              </p>
              <p className="font-hand mt-1 text-base text-[var(--dz-text-muted)]">
                Color a page or sink Paper Toss shots to pin keepsakes on your
                desk.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {artifacts.map((artifact) => {
                const isPaperNote = artifact.type === "paper-note";
                const isLazyTicket = artifact.type === "lazy-ticket";
                const isColoring = !isPaperNote && !isLazyTicket;
                const meta = getSketchMeta(artifact.sketchId);
                const cardTitle = isPaperNote
                  ? artifact.title || "Unfolded Note"
                  : isLazyTicket
                    ? artifact.title || "Couch Potato Ticket"
                    : meta.title;
                const badgeText = isPaperNote
                  ? artifact.metaLabel || "PAPER TOSS"
                  : isLazyTicket
                    ? artifact.metaLabel || "0 STEPS"
                    : `${artifact.stats.durationSec}s · ${artifact.stats.strokeCount}`;
                const previewSrc = artifact.pngDataUrl || artifact.imageDataUrl;
                const hasReplay =
                  isColoring && Array.isArray(artifact.strokeEvents);

                return (
                  <article
                    key={artifact.id}
                    style={{
                      borderRadius: "var(--dz-radius-window)",
                      boxShadow: "var(--dz-shadow-hard-sm)",
                    }}
                    className="dz-bevel-panel flex flex-col gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
                  >
                    <div className="relative aspect-square w-full overflow-hidden border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewSrc}
                        alt={`Pinned ${cardTitle}`}
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-ui font-bold text-[13px] truncate">
                        {cardTitle}
                      </span>
                      <span className="font-mono-ui font-bold border border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5 text-[12px] leading-none shrink-0">
                        {badgeText}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      {hasReplay ? (
                        <ChunkyButton
                          size="sm"
                          variant="warn"
                          onClick={() => setSelectedReplay(artifact)}
                        >
                          REPLAY
                        </ChunkyButton>
                      ) : (
                        <span className="font-mono-ui font-bold text-[12px] text-[var(--dz-text-muted)]">
                          {isLazyTicket ? "TROPHY" : "KEEPSAKE"}
                        </span>
                      )}

                      <div className="flex items-center gap-1.5 ml-auto">
                        <ChunkyButton
                          size="sm"
                          variant="ok"
                          onClick={() => handleDownloadArtifact(artifact)}
                        >
                          PNG
                        </ChunkyButton>
                        <ChunkyButton
                          size="sm"
                          variant="danger"
                          onClick={() => localAdapter.deleteArtifact(artifact.id)}
                        >
                          TOSS
                        </ChunkyButton>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </RetroWindow>
      )}

      {selectedReplay && (
        <ReplayModal
          artifact={selectedReplay}
          svgPath={replaySketch.svgPath}
          sketchTitle={replaySketch.title}
          onClose={() => setSelectedReplay(null)}
        />
      )}
    </>
  );
}
