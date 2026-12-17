"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { OptionsModal } from "@/components/retro/OptionsModal";
import { PinnedSheetsPanel } from "@/components/retro/PinnedSheetsPanel";
import { TopBar } from "@/components/retro/TopBar";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";

export default function GameSelectPage() {
  const router = useRouter();
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [boardLockToast, setBoardLockToast] = useState(false);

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

  const paperTossStats = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPaperTossStats,
    localAdapter.getServerPaperTossStatsSnapshot
  );

  const lazyGameStats = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getLazyGameStats,
    localAdapter.getServerLazyGameStatsSnapshot
  );

  useEffect(() => {
    audioManager.setBgmUrl(ERA_2000_CONFIG.bgmUrl);
  }, []);

  const handleYourBoardClick = () => {
    if (artifacts.length === 0) {
      audioManager.playLocked();
      setBoardLockToast(true);
      setBoardShake(false);
      window.requestAnimationFrame(() => setBoardShake(true));
      window.setTimeout(() => setBoardShake(false), 360);
      return;
    }
    router.push("/board");
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        yearBadge={ERA_2000_CONFIG.yearBadge}
        savedCount={artifacts.length}
        sheetsOpen={sheetsOpen}
        onToggleSheets={() => setSheetsOpen((prev) => !prev)}
        onOpenOptions={() => setOptionsOpen(true)}
        backHref="/"
        backLabel="◄ BACK"
        rightSlot={
          artifacts.length === 0 ? (
            <ChunkyButton
              size="sm"
              variant="default"
              silent
              onClick={handleYourBoardClick}
              className={[
                "bg-[var(--dz-bg-panel-inset)] text-[var(--dz-text-muted)]",
                boardShake ? "dz-shake" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              YOUR BOARD [LOCKED]
            </ChunkyButton>
          ) : (
            <ChunkyButton
              size="sm"
              variant="warn"
              onClick={handleYourBoardClick}
            >
              YOUR BOARD
            </ChunkyButton>
          )
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-3 py-5 sm:px-5 sm:py-8">
        {boardLockToast && artifacts.length === 0 && (
          <div
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-3 py-2"
          >
            <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
              Save a memory in any game to unlock YOUR BOARD!
            </span>
            <ChunkyButton
              size="sm"
              variant="default"
              onClick={() => setBoardLockToast(false)}
            >
              OK
            </ChunkyButton>
          </div>
        )}

        <PinnedSheetsPanel
          open={sheetsOpen}
          onClose={() => setSheetsOpen(false)}
        />

        {/* Centered Screen Banner */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <h1 className="font-pixel text-xl sm:text-2xl text-[var(--dz-text-main)] tracking-wide">
            SELECT A GAME — ERA 2000
          </h1>
          <p className="font-hand text-lg text-[var(--dz-text-muted)]">
            Pick a cartridge from the desk,{" "}
            <strong className="text-[var(--dz-text-main)]">{playerName}</strong>.
          </p>
        </div>

        {/* Floating 3-Box Game Select Grid (Order: 3-1-2) */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Slot 01: The Lazy Game (Active) */}
          <article
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className="dz-bevel-window flex flex-col justify-between gap-4 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-4 transition-transform duration-150 hover:-translate-y-1"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
                <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-accent-ok)] text-[var(--dz-text-on-dark)] dz-text-shadow px-2 py-0.5">
                  SLOT 01 · READY
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  {lazyGameStats.completedHauls > 0
                    ? `HAULS: ${lazyGameStats.completedHauls}`
                    : "3 ROOMS"}
                </span>
              </div>

              {/* Inline SVG Neon-Lime Sticky Hand Reaching Toward TV Remote */}
              <div className="dz-bevel-panel flex h-28 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)]">
                <svg
                  width="88"
                  height="76"
                  viewBox="0 0 88 64"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Elastic Lime Stem */}
                  <path
                    d="M8 50 Q26 42 42 30"
                    stroke="#1F1F1F"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M8 50 Q26 42 42 30"
                    stroke="#7AE582"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Sticky Palm & Fingers */}
                  <circle
                    cx="44"
                    cy="28"
                    r="8"
                    fill="#7AE582"
                    stroke="#1F1F1F"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M41 21 L39 13 M45 20 L46 11 M49 22 L53 15 M51 27 L58 24"
                    stroke="#1F1F1F"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* TV Remote */}
                  <rect
                    x="62"
                    y="12"
                    width="18"
                    height="36"
                    rx="3"
                    fill="#42464D"
                    stroke="#1F1F1F"
                    strokeWidth="2.8"
                  />
                  <circle cx="71" cy="19" r="2.5" fill="#E04F4F" />
                  <rect x="66" y="25" width="4" height="4" fill="#FFFDF5" />
                  <rect x="72" y="25" width="4" height="4" fill="#FFFDF5" />
                  <rect x="66" y="32" width="4" height="4" fill="#FFFDF5" />
                  <rect x="72" y="32" width="4" height="4" fill="#F4C430" />
                </svg>
              </div>

              <div>
                <h2 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  THE LAZY GAME
                </h2>
                <p className="font-hand mt-1 text-lg leading-snug text-[var(--dz-text-muted)]">
                  Why stand up when you have a sticky hand?
                </p>
              </div>
            </div>

            <ChunkyButton
              size="lg"
              variant="primary"
              onClick={() => router.push("/play/lazy-game")}
              className="w-full"
            >
              PLAY
            </ChunkyButton>
          </article>

          {/* Slot 02: Blank Coloring Book (Active) */}
          <article
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className="dz-bevel-window flex flex-col justify-between gap-4 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-4 transition-transform duration-150 hover:-translate-y-1"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
                <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-accent-ok)] text-[var(--dz-text-on-dark)] dz-text-shadow px-2 py-0.5">
                  SLOT 02 · READY
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  {ERA_2000_CONFIG.sketches.length} PAGES
                </span>
              </div>

              {/* Inline SVG Retro Paint Palette & Crayon */}
              <div className="dz-bevel-panel flex h-28 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)]">
                <svg
                  width="76"
                  height="76"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M32 10C18.7 10 8 19.6 8 31.5C8 40.5 14.2 46 21 46C24.4 46 26.5 47.8 26.5 50.2C26.5 52.8 29.2 54 32.5 54C46.5 54 56 44.5 56 32C56 19.8 45.2 10 32 10Z"
                    fill="#FFFDF5"
                    stroke="#1F1F1F"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                  <circle cx="21" cy="24" r="4" fill="#E04F4F" stroke="#1F1F1F" strokeWidth="2.5" />
                  <circle cx="32" cy="19" r="4" fill="#F4C430" stroke="#1F1F1F" strokeWidth="2.5" />
                  <circle cx="43" cy="25" r="4" fill="#4B9CD3" stroke="#1F1F1F" strokeWidth="2.5" />
                  <circle cx="42" cy="37" r="4" fill="#52A858" stroke="#1F1F1F" strokeWidth="2.5" />
                  <circle cx="22" cy="37" r="4.5" fill="#C6CFA6" stroke="#1F1F1F" strokeWidth="2.5" />
                </svg>
              </div>

              <div>
                <h2 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  COLORING BOOK
                </h2>
                <p className="font-hand mt-1 text-lg leading-snug text-[var(--dz-text-muted)]">
                  Color however you want.
                </p>
              </div>
            </div>

            <ChunkyButton
              size="lg"
              variant="primary"
              onClick={() => router.push("/play/coloring")}
              className="w-full"
            >
              PLAY
            </ChunkyButton>
          </article>

          {/* Slot 03: Paper Toss (Active) */}
          <article
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className="dz-bevel-window flex flex-col justify-between gap-4 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-4 transition-transform duration-150 hover:-translate-y-1"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
                <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-accent-ok)] text-[var(--dz-text-on-dark)] dz-text-shadow px-2 py-0.5">
                  SLOT 03 · READY
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  {paperTossStats.bestStreak > 0
                    ? `BEST: ${paperTossStats.bestStreak}`
                    : "3 MODES"}
                </span>
              </div>

              {/* Inline SVG Crumpled Paper Ball & Office Trash Bin */}
              <div className="dz-bevel-panel flex h-28 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)]">
                <svg
                  width="80"
                  height="80"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Crumpled Paper Ball */}
                  <polygon
                    points="14,16 20,10 28,13 31,21 24,27 16,25"
                    fill="#FFFDF5"
                    stroke="#1F1F1F"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 15 L23 20 L27 16 M20 24 L23 20"
                    stroke="#1F1F1F"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  {/* Motion Arc */}
                  <path
                    d="M27 25 Q35 20 40 28"
                    stroke="#1F1F1F"
                    strokeWidth="2.5"
                    strokeDasharray="3 3"
                    strokeLinecap="round"
                  />
                  {/* Office Trash Bin */}
                  <polygon
                    points="31,32 53,32 50,55 34,55"
                    fill="#DFD5BC"
                    stroke="#1F1F1F"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                  <ellipse
                    cx="42"
                    cy="32"
                    rx="11"
                    ry="3.5"
                    fill="#3B5B8A"
                    stroke="#1F1F1F"
                    strokeWidth="2.8"
                  />
                  <line x1="38" y1="36" x2="39" y2="52" stroke="#1F1F1F" strokeWidth="2.2" />
                  <line x1="42" y1="36" x2="42" y2="52" stroke="#1F1F1F" strokeWidth="2.2" />
                  <line x1="46" y1="36" x2="45" y2="52" stroke="#1F1F1F" strokeWidth="2.2" />
                </svg>
              </div>

              <div>
                <h2 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  PAPER TOSS
                </h2>
                <p className="font-hand mt-1 text-lg leading-snug text-[var(--dz-text-muted)]">
                  Flick paper. Blame the fan.
                </p>
              </div>
            </div>

            <ChunkyButton
              size="lg"
              variant="primary"
              onClick={() => router.push("/play/paper-toss")}
              className="w-full"
            >
              PLAY
            </ChunkyButton>
          </article>
        </div>
      </main>

      <OptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
      />
    </div>
  );
}
