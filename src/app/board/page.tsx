"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { exportBoardToPng } from "@/components/board/boardExport";
import {
  LeftWallPosters,
  RightWallPosters,
} from "@/components/board/SideWallPosters";
import { VisionBoardCanvas } from "@/components/board/VisionBoardCanvas";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { OptionsModal } from "@/components/retro/OptionsModal";
import { TopBar } from "@/components/retro/TopBar";
import { MAX_BOARD_ITEMS } from "@/config/board";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";

export default function YourBoardPage() {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const artifacts = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getArtifacts,
    localAdapter.getServerArtifactsSnapshot
  );

  const playerName = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPlayerName,
    localAdapter.getServerPlayerNameSnapshot
  );

  useEffect(() => {
    audioManager.setBgmUrl(ERA_2000_CONFIG.bgmUrl);
  }, []);

  const pinnedArtifacts = artifacts
    .filter((item) => item.pinnedOnBoard === true)
    .slice(0, MAX_BOARD_ITEMS);

  const handleExportWholeBoard = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const dataUrl = await exportBoardToPng(pinnedArtifacts, playerName);
      if (!dataUrl) return;
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = "dumbzone-board-2000.png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      audioManager.playStamp();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="dz-wall-bg flex min-h-dvh flex-col">
      <TopBar
        yearBadge={ERA_2000_CONFIG.yearBadge}
        onOpenOptions={() => setOptionsOpen(true)}
        backHref="/play"
        backLabel="◄ GAMES"
        rightSlot={
          <ChunkyButton
            size="sm"
            variant="ok"
            silent
            disabled={isExporting}
            onClick={() => void handleExportWholeBoard()}
          >
            {isExporting ? "EXPORTING..." : "EXPORT PNG"}
          </ChunkyButton>
        }
      />

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 items-start justify-center gap-6 px-3 py-4 sm:px-5 sm:py-6">
        <LeftWallPosters />
        <VisionBoardCanvas artifacts={artifacts} />
        <RightWallPosters />
      </main>

      <OptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
      />
    </div>
  );
}
