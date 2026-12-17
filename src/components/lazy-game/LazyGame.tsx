"use client";

import React, { useCallback, useState, useSyncExternalStore } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import {
  ITEMS_PER_HAUL,
  LAZY_GAME_BONUS_CRAYON,
  LAZY_ROOM_PRESETS,
  type LazyHazardKind,
  type LazyRoomId,
  type LazyTargetDef,
  MAX_LAZY_HEARTS,
} from "@/config/games/lazyGame";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import { CouchTicketModal } from "./CouchTicketModal";
import { LazyGameCanvas } from "./LazyGameCanvas";

export function LazyGame() {
  const [roomId, setRoomId] = useState<LazyRoomId>("desk");
  const [runSeed, setRunSeed] = useState<number>(1);
  const [hearts, setHearts] = useState<number>(MAX_LAZY_HEARTS);
  const [grabbedItems, setGrabbedItems] = useState<LazyTargetDef[]>([]);
  const [accidents, setAccidents] = useState<number>(0);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketPinnedForRun, setTicketPinnedForRun] = useState(false);
  const [bonusToast, setBonusToast] = useState(false);
  const [pinnedToast, setPinnedToast] = useState(false);

  const stats = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getLazyGameStats,
    localAdapter.getServerLazyGameStatsSnapshot
  );

  const cosmetics = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getUnlockedCosmetics,
    localAdapter.getServerCosmeticsSnapshot
  );

  const haulComplete = grabbedItems.length >= ITEMS_PER_HAUL;

  const startNewRun = useCallback((nextRoom?: LazyRoomId) => {
    if (nextRoom) {
      setRoomId(nextRoom);
    }
    setRunSeed((s) => s + 1);
    setHearts(MAX_LAZY_HEARTS);
    setGrabbedItems([]);
    setAccidents(0);
    setTicketPinnedForRun(false);
    setPinnedToast(false);
  }, []);

  const handleTargetGrabbed = useCallback(
    (item: LazyTargetDef) => {
      const nextList = [...grabbedItems, item];
      setGrabbedItems(nextList);

      const isHaulComplete = nextList.length >= ITEMS_PER_HAUL;
      const nextStats = localAdapter.updateLazyGameStats((prev) => ({
        ...prev,
        totalItemsGrabbed: prev.totalItemsGrabbed + 1,
        completedHauls: isHaulComplete
          ? prev.completedHauls + 1
          : prev.completedHauls,
        cleanSweeps:
          isHaulComplete && accidents === 0
            ? prev.cleanSweeps + 1
            : prev.cleanSweeps,
      }));

      if (isHaulComplete) {
        // Unlock Sticky Lime bonus crayon on first completed haul
        if (nextStats.completedHauls >= 1) {
          const alreadyUnlocked = cosmetics.bonusCrayonColors.some(
            (c) => c.id === LAZY_GAME_BONUS_CRAYON.id
          );
          if (!alreadyUnlocked) {
            localAdapter.unlockBonusCrayonColor(LAZY_GAME_BONUS_CRAYON);
            setBonusToast(true);
          }
        }
        audioManager.playTicketPrint();
        setTicketModalOpen(true);
      }
    },
    [accidents, cosmetics.bonusCrayonColors, grabbedItems]
  );

  const handleHazardHit = useCallback((_hazard: LazyHazardKind) => {
    void _hazard;
    setAccidents((prev) => prev + 1);
    setHearts((prev) => Math.max(0, prev - 1));
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Room Tabs + Grabbed / Steps / Hauls / Hearts */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
      >
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label="Room mode"
        >
          {(["couch", "desk", "bed"] as LazyRoomId[]).map((id) => {
            const preset = LAZY_ROOM_PRESETS[id];
            const selected = roomId === id;
            return (
              <ChunkyButton
                key={id}
                size="sm"
                variant={selected ? "warn" : "default"}
                active={selected}
                onClick={() => startNewRun(id)}
                title={preset.subtitle}
              >
                {preset.label}
              </ChunkyButton>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-2 py-1 leading-none">
            GRABBED: {grabbedItems.length}/{ITEMS_PER_HAUL}
          </span>
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2 py-1 leading-none">
            STEPS: 0
          </span>
          <span className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2 py-1 leading-none">
            HAULS: {stats.completedHauls}
          </span>
        </div>
      </div>

      {/* Row 2: 3 Retro Lazy Hearts + New Run / Claim Ticket */}
      <div
        style={{ borderRadius: "var(--dz-radius-window)" }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2"
      >
        <div className="flex items-center gap-2" aria-label={`Lazy Hearts remaining: ${hearts}`}>
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
            LAZY HEARTS:
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: MAX_LAZY_HEARTS }).map((_, idx) => {
              const alive = idx < hearts;
              return (
                <svg
                  key={idx}
                  width="22"
                  height="20"
                  viewBox="0 0 22 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M11 18 C4 13 1.5 9.5 1.5 6 C1.5 3.2 3.8 1.5 6.4 1.5 C8.4 1.5 10 2.6 11 4.4 C12 2.6 13.6 1.5 15.6 1.5 C18.2 1.5 20.5 3.2 20.5 6 C20.5 9.5 18 13 11 18 Z"
                    fill={alive ? "#E04F4F" : "#DFD5BC"}
                    stroke="#1F1F1F"
                    strokeWidth="2"
                  />
                </svg>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {haulComplete && !ticketPinnedForRun && (
            <ChunkyButton
              size="sm"
              variant="ok"
              onClick={() => {
                audioManager.playTicketPrint();
                setTicketModalOpen(true);
              }}
            >
              CLAIM TICKET
            </ChunkyButton>
          )}
          <ChunkyButton
            size="sm"
            variant="default"
            onClick={() => startNewRun()}
          >
            NEW RUN
          </ChunkyButton>
        </div>
      </div>

      {/* Bonus Crayon / Pinned Toasts */}
      {bonusToast && (
        <div
          style={{ borderRadius: "var(--dz-radius-window)" }}
          className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-3 py-2"
        >
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
            ★ BONUS UNLOCKED: Sticky Lime crayon added to Coloring Book!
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
            PINNED TO BOARD! Check PINNED or YOUR BOARD anytime.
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
          ✎ 0 steps taken. Peak efficiency.
        </p>
        <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)] shrink-0 hidden sm:inline">
          PULL BACK &amp; RELEASE
        </span>
      </div>

      {/* Slingshot Canvas */}
      <LazyGameCanvas
        roomId={roomId}
        runSeed={runSeed}
        hearts={hearts}
        grabbedCount={grabbedItems.length}
        disabled={ticketModalOpen}
        onTargetGrabbed={handleTargetGrabbed}
        onHazardHit={handleHazardHit}
        onRetryRun={() => startNewRun()}
      />

      {/* Couch Potato Trophy Ticket Modal */}
      <CouchTicketModal
        open={ticketModalOpen}
        grabbedItems={grabbedItems}
        roomId={roomId}
        accidents={accidents}
        alreadyPinned={ticketPinnedForRun}
        onKeepInPocket={() => setTicketModalOpen(false)}
        onPlayAgain={() => {
          setTicketModalOpen(false);
          startNewRun();
        }}
        onPinned={() => {
          setTicketPinnedForRun(true);
          setTicketModalOpen(false);
          setPinnedToast(true);
        }}
      />
    </div>
  );
}
