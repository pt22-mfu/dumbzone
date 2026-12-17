"use client";

import React from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import type { CrayonColor } from "@/config/eras/types";

export type ColoringTool = "brush" | "fill" | "eraser";
export type BrushSize = 10 | 24 | 44;

const DOT_SIZES: { size: BrushSize; label: string; dotPx: number }[] = [
  { size: 10, label: "S", dotPx: 8 },
  { size: 24, label: "M", dotPx: 14 },
  { size: 44, label: "L", dotPx: 22 },
];

export interface ToolbarProps {
  tool: ColoringTool;
  onSelectTool: (tool: ColoringTool) => void;
  brushSize: BrushSize;
  onSelectSize: (size: BrushSize) => void;
  activeColor: string;
  onSelectColor: (hex: string) => void;
  colors: CrayonColor[];
  canUndo: boolean;
  onUndo: () => void;
  onClear: () => void;
  onSave: () => void;
  isSaving?: boolean;
}

export function Toolbar({
  tool,
  onSelectTool,
  brushSize,
  onSelectSize,
  activeColor,
  onSelectColor,
  colors,
  canUndo,
  onUndo,
  onClear,
  onSave,
  isSaving = false,
}: ToolbarProps) {
  const activeCrayon = colors.find(
    (c) => c.hex.toLowerCase() === activeColor.toLowerCase()
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Tools + 3 Fixed Dot Sizes + Undo/Clear/Pin */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
      >
        {/* Main Tools */}
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label="Drawing tools"
        >
          <ChunkyButton
            size="sm"
            variant={tool === "brush" ? "primary" : "default"}
            active={tool === "brush"}
            onClick={() => onSelectTool("brush")}
            title="Crayon Brush"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M11 2L14 5L6 13H3V10L11 2Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            CRAYON
          </ChunkyButton>

          <ChunkyButton
            size="sm"
            variant={tool === "fill" ? "primary" : "default"}
            active={tool === "fill"}
            onClick={() => onSelectTool("fill")}
            title="1-Tap Fill Bucket"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3 8L8 3L13 8L8 13L3 8Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="13" cy="12" r="2" fill="currentColor" />
            </svg>
            FILL
          </ChunkyButton>

          <ChunkyButton
            size="sm"
            variant={tool === "eraser" ? "warn" : "default"}
            active={tool === "eraser"}
            onClick={() => onSelectTool("eraser")}
            title="Eraser"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect
                x="2"
                y="5"
                width="12"
                height="8"
                rx="1"
                stroke="currentColor"
                strokeWidth="2"
              />
              <line x1="7" y1="5" x2="7" y2="13" stroke="currentColor" strokeWidth="2" />
            </svg>
            ERASE
          </ChunkyButton>
        </div>

        {/* 3 Fixed Dot Sizes: S (10px), M (24px), L (44px) */}
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label="Brush sizes"
        >
          {DOT_SIZES.map((item) => {
            const selected = brushSize === item.size;
            return (
              <ChunkyButton
                key={item.label}
                size="icon"
                variant={selected ? "lcd" : "default"}
                active={selected}
                onClick={() => onSelectSize(item.size)}
                aria-label={`Size ${item.label} (${item.size}px)`}
                title={`Size ${item.label} (${item.size}px)`}
                className="w-9 h-9"
              >
                <span
                  aria-hidden="true"
                  className="inline-block rounded-full border border-[var(--dz-border)]"
                  style={{
                    width: `${item.dotPx}px`,
                    height: `${item.dotPx}px`,
                    backgroundColor:
                      tool === "eraser" ? "var(--dz-bg-paper)" : activeColor,
                  }}
                />
              </ChunkyButton>
            );
          })}
        </div>

        {/* History + Pin It */}
        <div className="flex items-center gap-1.5 ml-auto">
          <ChunkyButton
            size="sm"
            variant="default"
            disabled={!canUndo}
            silent
            onClick={onUndo}
            title="Undo (up to 20 steps)"
          >
            UNDO
          </ChunkyButton>

          <ChunkyButton
            size="sm"
            variant="danger"
            onClick={onClear}
            title="Wipe page clean"
          >
            CLEAR
          </ChunkyButton>

          <ChunkyButton
            size="sm"
            variant="ok"
            disabled={isSaving}
            onClick={onSave}
            title="Pin to desk & watch 3s replay"
          >
            {isSaving ? "PINNING..." : "PIN IT!"}
          </ChunkyButton>
        </div>
      </div>

      {/* Row 2: 8 Fixed Crayon Colors + Any Unlocked Bonus Colors */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2"
        role="group"
        aria-label="Crayon colors"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)] mr-1">
            CRAYONS:
          </span>
          {colors.map((crayon) => {
            const isSelected =
              tool !== "eraser" &&
              activeColor.toLowerCase() === crayon.hex.toLowerCase();

            return (
              <button
                key={crayon.id}
                type="button"
                onClick={() => onSelectColor(crayon.hex)}
                title={`${crayon.name}${crayon.isBonus ? " (Bonus)" : ""}`}
                aria-label={`Crayon ${crayon.name}`}
                aria-pressed={isSelected}
                style={{
                  backgroundColor: crayon.hex,
                  borderRadius: "var(--dz-radius-btn)",
                }}
                className={[
                  "relative h-9 w-9 sm:h-10 sm:w-10 border-2 border-[var(--dz-border)] cursor-pointer transition-transform duration-75",
                  isSelected
                    ? "dz-btn-pressed outline-2 outline-solid outline-[var(--dz-border)] outline-offset-2"
                    : "dz-bevel-button active:translate-x-[2px] active:translate-y-[2px] active:shadow-[var(--dz-shadow-inset-pressed)]",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    style={{ borderRadius: "2px" }}
                    className="pointer-events-none absolute inset-[3px] border-2 border-[var(--dz-bg-paper)]"
                  />
                )}
                {crayon.isBonus && (
                  <span
                    aria-hidden="true"
                    className="font-mono-ui font-bold absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center border border-[var(--dz-border)] bg-[var(--dz-accent-warn)] text-[11px] text-[var(--dz-text-main)]"
                  >
                    ★
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <span className="font-hand text-base sm:text-lg text-[var(--dz-text-muted)] pr-1">
          {tool === "eraser"
            ? "Rubber Eraser"
            : activeCrayon?.name ?? "Wax Crayon"}
        </span>
      </div>
    </div>
  );
}
