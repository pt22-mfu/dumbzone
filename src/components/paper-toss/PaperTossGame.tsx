"use client";

import React, { useCallback, useState, useSyncExternalStore } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import {
  DISTANCE_PRESETS,
  PAPER_TOSS_BONUS_CRAYONS,
  type PaperTossDistanceId,
  SHOTS_PER_PAPER,
} from "@/config/games/paperToss";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import { PaperTossCanvas } from "./PaperTossCanvas";
import { UnfoldedPaperModal } from "./UnfoldedPaperModal";

function rollWind(maxWind: number): number {
  const raw = (Math.random() * 2 - 1) * maxWind;
  return Math.round(raw * 10) / 10;
}

function formatWind(wind: number): string {
  if (Math.abs(wind) < 0.15) return "CALM 0.0";
  const arrow = wind > 0 ? "→" : "←";
  return `${arrow} ${Math.abs(wind).toFixed(1)}`;
}

export function PaperTossGame() {
  const [distanceId, setDistanceId] = useState<PaperTossDistanceId>("room");
  const [streak, setStreak] = useState(0);
  const [wind, setWind] = useState<number>(1.4);
  const [paperModalOpen, setPaperModalOpen] = useState(false);
  const [bonusToast, setBonusToast] = useState(false);
  const [pinnedToast, setPinnedToast] = useState(false);

  const stats = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPaperTossStats,
    localAdapter.getServerPaperTossStatsSnapshot
  );

  const cosmetics = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getUnlockedCosmetics,
    localAdapter.getServerCosmeticsSnapshot
  );

  const unpinnedPapers = Math.max(0, stats.papersEarned - stats.papersPinned);
  const shotsIntoCurrentPaper = stats.totalBaskets % SHOTS_PER_PAPER;
  const progressPct = Math.round(
    (shotsIntoCurrentPaper / SHOTS_PER_PAPER) * 100
  );
  const activeMilestone = (stats.papersPinned + 1) * SHOTS_PER_PAPER;

  const handleSelectDistance = (nextId: PaperTossDistanceId) => {
    if (nextId === distanceId) return;
    setDistanceId(nextId);
    setStreak(0);
    setWind(rollWind(DISTANCE_PRESETS[nextId].maxWind));
  };

  const handleBasket = useCallback(() => {
    const nextStreak = streak + 1;
    setStreak(nextStreak);

    let earnedNewPaper = false;
    const nextStats = localAdapter.updatePaperTossStats((prev) => {
      const nextTotal = prev.totalBaskets + 1;
      const totalMilestones = Math.floor(nextTotal / SHOTS_PER_PAPER);
      const nextEarned = Math.max(prev.papersEarned, totalMilestones);
      if (nextEarned > prev.papersEarned) {
        earnedNewPaper = true;
      }
      return {
        ...prev,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        totalBaskets: nextTotal,
        papersEarned: nextEarned,
      };
    });

    // Unlock bonus crayons at streak >= 3 or totalBaskets >= 5
    if (nextStreak >= 3 || nextStats.totalBaskets >= 5) {
      const alreadyHasAll = PAPER_TOSS_BONUS_CRAYONS.every((bonus) =>
        cosmetics.bonusCrayonColors.some((c) => c.id === bonus.id)
      );
      if (!alreadyHasAll) {
        for (const bonus of PAPER_TOSS_BONUS_CRAYONS) {
          localAdapter.unlockBonusCrayonColor(bonus);
        }
        setBonusToast(true);
      }
    }

    // Shift wind after each basket
    setWind(rollWind(DISTANCE_PRESETS[distanceId].maxWind));

    if (earnedNewPaper) {
      audioManager.playUnfold();
      setPaperModalOpen(true);
    }
  }, [cosmetics.bonusCrayonColors, distanceId, streak]);

  const handleMiss = useCallback(() => {
    setStreak(0);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Distance Presets + Streak / Best / Wind Badges */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
      >
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label="Throw distance mode"
        >
          {(["desk", "room", "hall"] as PaperTossDistanceId[]).map((id) => {
            const preset = DISTANCE_PRESETS[id];
            const selected = distanceId === id;
            return (
              <ChunkyButton
                key={id}
                size="sm"
                variant={selected ? "warn" : "default"}
                active={selected}
                onClick={() => handleSelectDistance(id)}
                title={preset.subtitle}
              >
                {preset.label}
              </ChunkyButton>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-2 py-1 leading-none">
            STREAK: {streak}
          </span>
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2 py-1 leading-none">
            BEST: {stats.bestStreak}
          </span>
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2 py-1 leading-none">
            WIND: {formatWind(wind)}
          </span>
        </div>
      </div>

      {/* Row 2: Unfolded Paper Progress + Unfold Button */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2"
      >
        <div className="flex flex-1 items-center gap-2 min-w-[200px]">
          <span className="font-mono-ui font-bold text-[13px] shrink-0 text-[var(--dz-text-main)]">
            PAPER: {shotsIntoCurrentPaper}/{SHOTS_PER_PAPER}
          </span>
          <div className="dz-bevel-panel h-4 flex-1 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-0.5">
            <div
              className="h-full bg-[var(--dz-accent-play)] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {unpinnedPapers > 0 ? (
          <ChunkyButton
            size="sm"
            variant="ok"
            onClick={() => {
              audioManager.playUnfold();
              setPaperModalOpen(true);
            }}
          >
            UNFOLD PAPER ({unpinnedPapers})
          </ChunkyButton>
        ) : (
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
            TOTAL BASKETS: {stats.totalBaskets}
          </span>
        )}
      </div>

      {/* Inline Bonus Crayon Unlock / Pinned Toasts */}
      {bonusToast && (
        <div
          style={{ borderRadius: "var(--dz-radius-window)" }}
          className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-3 py-2"
        >
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
            ★ BONUS UNLOCKED: Mint Fizz &amp; Retro Gold crayons added to
            Coloring Book!
          </span>
          <ChunkyButton
            size="sm"
            variant="default"
            onClick={() => setBonusToast(false)}
          >
            NICE
          </ChunkyButton>
        </div>
      )}

      {pinnedToast && (
        <div
          style={{ borderRadius: "var(--dz-radius-window)" }}
          className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-3 py-2"
        >
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
            PINNED TO DESK! Check PINNED above anytime.
          </span>
          <ChunkyButton
            size="sm"
            variant="default"
            onClick={() => setPinnedToast(false)}
          >
            OK
          </ChunkyButton>
        </div>
      )}

      {/* Handwritten Note Strip */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-dashed border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-1.5"
      >
        <p className="font-hand text-base sm:text-lg leading-snug text-[var(--dz-text-main)]">
          ✎ Aim with your gut. Blame the fan.
        </p>
        <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)] shrink-0 hidden sm:inline">
          FLICK UPWARD
        </span>
      </div>

      {/* 2.5D Interactive Canvas */}
      <PaperTossCanvas
        distanceId={distanceId}
        wind={wind}
        disabled={paperModalOpen}
        onBasket={handleBasket}
        onMiss={handleMiss}
      />

      {/* Unfolded Paper Keepsake Modal */}
      <UnfoldedPaperModal
        open={paperModalOpen}
        milestoneShots={activeMilestone}
        onKeepInPocket={() => setPaperModalOpen(false)}
        onPinned={() => {
          setPaperModalOpen(false);
          setPinnedToast(true);
        }}
      />
    </div>
  );
}
