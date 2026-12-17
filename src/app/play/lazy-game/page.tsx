"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { LazyGame } from "@/components/lazy-game/LazyGame";
import { OptionsModal } from "@/components/retro/OptionsModal";
import { PinnedSheetsPanel } from "@/components/retro/PinnedSheetsPanel";
import { RetroWindow } from "@/components/retro/RetroWindow";
import { TopBar } from "@/components/retro/TopBar";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";

export default function LazyGamePage() {
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const artifacts = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getArtifacts,
    localAdapter.getServerArtifactsSnapshot
  );

  const lazyGameStats = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getLazyGameStats,
    localAdapter.getServerLazyGameStatsSnapshot
  );

  useEffect(() => {
    audioManager.setBgmUrl(ERA_2000_CONFIG.bgmUrl);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        yearBadge={ERA_2000_CONFIG.yearBadge}
        savedCount={artifacts.length}
        sheetsOpen={sheetsOpen}
        onToggleSheets={() => setSheetsOpen((prev) => !prev)}
        onOpenOptions={() => setOptionsOpen(true)}
        backHref="/play"
        backLabel="◄ GAMES"
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-2.5 py-3 sm:px-4 sm:py-5">
        <PinnedSheetsPanel
          open={sheetsOpen}
          onClose={() => setSheetsOpen(false)}
        />

        <RetroWindow
          title="LAZY_GAME.EXE"
          headerRight={
            <span className="font-mono-ui font-bold border border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--dz-text-main)] dz-bevel-panel">
              STICKY HAND
            </span>
          }
          statusBar={
            <>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 border border-[var(--dz-border)] bg-[var(--dz-accent-ok)]"
                />
                ERA: 2000 · 0% AI · 100% HUMAN
              </span>
              <span className="text-[var(--dz-text-muted)]">
                HAULS: {lazyGameStats.completedHauls}
              </span>
            </>
          }
        >
          <LazyGame />
        </RetroWindow>
      </main>

      <OptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
      />
    </div>
  );
}
