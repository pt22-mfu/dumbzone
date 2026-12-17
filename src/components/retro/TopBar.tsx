"use client";

import React from "react";
import Link from "next/link";
import { audioManager } from "@/lib/audio/audioManager";
import { ChunkyButton } from "./ChunkyButton";

export interface TopBarProps {
  yearBadge: string;
  savedCount?: number;
  sheetsOpen?: boolean;
  onToggleSheets?: () => void;
  onOpenOptions?: () => void;
  backHref?: string;
  backLabel?: string;
  rightSlot?: React.ReactNode;
}

export function TopBar({
  yearBadge,
  savedCount = 0,
  sheetsOpen = false,
  onToggleSheets,
  onOpenOptions,
  backHref,
  backLabel = "◄ BACK",
  rightSlot,
}: TopBarProps) {
  return (
    <header className="dz-bevel-panel w-full border-b-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4">
        {/* Brand + Era Badge + Tagline */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            onClick={() => audioManager.playClick()}
            style={{
              borderRadius: "var(--dz-radius-btn)",
            }}
            className="dz-bevel-button flex h-10 w-10 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-accent-play)] text-[var(--dz-text-on-dark)] dz-text-shadow font-pixel text-base shrink-0 active:translate-x-[2px] active:translate-y-[2px]"
            aria-label="DumbZone Home"
          >
            DZ
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[20px] sm:text-2xl leading-none tracking-tight text-[var(--dz-text-main)]">
                DUMBZONE
              </span>
              <span className="font-mono-ui font-bold border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--dz-text-main)] dz-bevel-panel">
                {yearBadge}
              </span>
            </div>
            <p className="font-hand text-base sm:text-lg leading-tight text-[var(--dz-text-muted)]">
              Where we&apos;re all dumb together.
            </p>
          </div>
        </div>

        {/* Navigation, Options & Right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {backHref && (
            <Link
              href={backHref}
              onClick={() => audioManager.playClick()}
              style={{ borderRadius: "var(--dz-radius-btn)" }}
              className="dz-bevel-button font-mono-ui font-bold inline-flex items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2.5 py-1.5 text-[13px] min-h-[34px] leading-none text-[var(--dz-text-main)] hover:bg-[var(--dz-bg-paper-hover)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[var(--dz-shadow-inset-pressed)]"
            >
              {backLabel}
            </Link>
          )}

          {onOpenOptions && (
            <ChunkyButton size="sm" variant="lcd" onClick={onOpenOptions}>
              OPTIONS
            </ChunkyButton>
          )}

          {rightSlot}

          {onToggleSheets && (
            <ChunkyButton
              size="sm"
              variant={sheetsOpen ? "warn" : "primary"}
              active={sheetsOpen}
              onClick={onToggleSheets}
            >
              PINNED ({savedCount})
            </ChunkyButton>
          )}
        </div>
      </div>
    </header>
  );
}
