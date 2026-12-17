"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { ReplayModal } from "@/components/retro/ReplayModal";
import { RetroWindow } from "@/components/retro/RetroWindow";
import type { EraConfig } from "@/config/eras/types";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import type { Artifact } from "@/lib/storage/types";
import {
  ColoringCanvas,
  type ColoringCanvasHandle,
} from "./ColoringCanvas";
import {
  type BrushSize,
  type ColoringTool,
  Toolbar,
} from "./Toolbar";

export interface ColoringGameProps {
  eraConfig: EraConfig;
}

function createArtifactId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `art-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ColoringGame({ eraConfig }: ColoringGameProps) {
  const canvasHandleRef = useRef<ColoringCanvasHandle | null>(null);

  const [selectedSketchId, setSelectedSketchId] = useState<string>(
    eraConfig.sketches[0]?.id ?? ""
  );
  const [tool, setTool] = useState<ColoringTool>("brush");
  const [brushSize, setBrushSize] = useState<BrushSize>(24);
  const [activeColor, setActiveColor] = useState<string>(
    eraConfig.defaultCrayonColors[0]?.hex ?? "#E04F4F"
  );
  const [canUndo, setCanUndo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [modalArtifact, setModalArtifact] = useState<Artifact | null>(null);

  const cosmetics = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getUnlockedCosmetics,
    localAdapter.getServerCosmeticsSnapshot
  );

  const allColors = useMemo(
    () => [...eraConfig.defaultCrayonColors, ...cosmetics.bonusCrayonColors],
    [eraConfig.defaultCrayonColors, cosmetics.bonusCrayonColors]
  );

  const activeSketch = useMemo(
    () =>
      eraConfig.sketches.find((s) => s.id === selectedSketchId) ??
      eraConfig.sketches[0],
    [eraConfig.sketches, selectedSketchId]
  );

  const handleSelectSketch = (sketchId: string) => {
    audioManager.playClick();
    if (sketchId === activeSketch.id) return;
    setSelectedSketchId(sketchId);
  };

  const handleSelectColor = (hex: string) => {
    audioManager.playClick();
    setActiveColor(hex);
    if (tool === "eraser") {
      setTool("brush");
    }
  };

  const handleConfirmClear = () => {
    setClearConfirmOpen(false);
    canvasHandleRef.current?.clear();
  };

  const handleSave = async () => {
    const handle = canvasHandleRef.current;
    if (!handle || isSaving) return;

    setIsSaving(true);
    try {
      const imageDataUrl = await handle.exportPng();
      const strokeEvents = handle.getStrokeEvents();
      const stats = handle.getStats();

      const artifact: Artifact = {
        id: createArtifactId(),
        eraId: eraConfig.id,
        gameType: "coloring",
        sketchId: activeSketch.id,
        imageDataUrl,
        strokeEvents,
        stats,
        createdAt: new Date().toISOString(),
      };

      localAdapter.saveArtifact(artifact);
      audioManager.playSave();
      setModalArtifact(artifact);
    } finally {
      setIsSaving(false);
    }
  };

  const modalSketch = modalArtifact
    ? eraConfig.sketches.find((s) => s.id === modalArtifact.sketchId) ??
      activeSketch
    : activeSketch;

  return (
    <div className="flex flex-col gap-3">
      {/* Sketch Switcher Strip */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)] shrink-0">
            PAGES:
          </span>
          {eraConfig.sketches.map((sketch) => {
            const selected = sketch.id === activeSketch.id;
            return (
              <button
                key={sketch.id}
                type="button"
                onClick={() => handleSelectSketch(sketch.id)}
                aria-pressed={selected}
                style={{
                  borderRadius: "var(--dz-radius-btn)",
                }}
                className={[
                  "flex items-center gap-2 border-2 border-[var(--dz-border)] px-2.5 py-1 cursor-pointer shrink-0 transition-transform duration-75",
                  selected
                    ? "dz-btn-pressed bg-[var(--dz-accent-warn)]"
                    : "dz-bevel-button bg-[var(--dz-bg-paper)] hover:bg-[var(--dz-bg-paper-hover)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[var(--dz-shadow-inset-pressed)]",
                ].join(" ")}
              >
                <span className="h-8 w-8 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-0.5 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sketch.svgPath}
                    alt={sketch.title}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
                  {selected ? `▸ ${sketch.title}` : sketch.title}
                </span>
              </button>
            );
          })}
        </div>

        <span className="font-hand text-base sm:text-lg text-[var(--dz-text-muted)] hidden sm:inline">
          {activeSketch.description}
        </span>
      </div>

      {/* Minimal Tools + 8 Fixed Crayon Colors */}
      <Toolbar
        tool={tool}
        onSelectTool={setTool}
        brushSize={brushSize}
        onSelectSize={setBrushSize}
        activeColor={activeColor}
        onSelectColor={handleSelectColor}
        colors={allColors}
        canUndo={canUndo}
        onUndo={() => canvasHandleRef.current?.undo()}
        onClear={() => setClearConfirmOpen(true)}
        onSave={() => void handleSave()}
        isSaving={isSaving}
      />

      {/* Handwritten Note Strip */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-dashed border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-1.5"
      >
        <p className="font-hand text-base sm:text-lg leading-snug text-[var(--dz-text-main)]">
          ✎ No right. No wrong. Just follow your instinct.
        </p>
        <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)] shrink-0 hidden sm:inline">
          {activeSketch.title.toUpperCase()}
        </span>
      </div>

      {/* 800x800 Coloring Canvas */}
      <ColoringCanvas
        ref={canvasHandleRef}
        svgPath={activeSketch.svgPath}
        sketchTitle={activeSketch.title}
        tool={tool}
        brushSize={brushSize}
        activeColor={activeColor}
        onUndoAvailabilityChange={setCanUndo}
      />

      {/* RetroWindow Clear Confirmation Dialog (never native window.confirm) */}
      {clearConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm clearing coloring page"
          className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClearConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm">
            <RetroWindow
              title="WIPE THIS PAGE?"
              headerRight={
                <ChunkyButton
                  size="sm"
                  variant="danger"
                  onClick={() => setClearConfirmOpen(false)}
                  aria-label="Cancel clear dialog"
                >
                  ×
                </ChunkyButton>
              }
            >
              <div className="flex flex-col gap-3">
                <p className="font-hand text-lg leading-snug text-[var(--dz-text-main)]">
                  Brush away all your crayon marks on{" "}
                  <strong>{activeSketch.title}</strong> and start from a blank
                  sheet?
                </p>
                <p className="font-hand text-sm text-[var(--dz-text-muted)]">
                  (Psst — you can still hit UNDO right after if you change your
                  mind!)
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <ChunkyButton
                    size="md"
                    variant="default"
                    onClick={() => setClearConfirmOpen(false)}
                  >
                    KEEP DRAWING
                  </ChunkyButton>
                  <ChunkyButton
                    size="md"
                    variant="danger"
                    onClick={handleConfirmClear}
                  >
                    WIPE IT CLEAN
                  </ChunkyButton>
                </div>
              </div>
            </RetroWindow>
          </div>
        </div>
      )}

      {/* 3-Second "Human Hand" Replay Modal */}
      {modalArtifact && (
        <ReplayModal
          artifact={modalArtifact}
          svgPath={modalSketch.svgPath}
          sketchTitle={modalSketch.title}
          headingPrefix="PINNED TO DESK!"
          onClose={() => setModalArtifact(null)}
        />
      )}
    </div>
  );
}
