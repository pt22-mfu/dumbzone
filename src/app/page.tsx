"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import { OptionsModal } from "@/components/retro/OptionsModal";
import { RetroWindow } from "@/components/retro/RetroWindow";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";

export default function IntroPage() {
  const router = useRouter();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [poweredOff, setPoweredOff] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [boardLockMsg, setBoardLockMsg] = useState(false);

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

  const handleYourBoardClick = () => {
    if (artifacts.length === 0) {
      audioManager.playLocked();
      setBoardLockMsg(true);
      setBoardShake(false);
      window.requestAnimationFrame(() => setBoardShake(true));
      window.setTimeout(() => setBoardShake(false), 360);
      return;
    }
    router.push("/board");
  };

  useEffect(() => {
    audioManager.setBgmUrl(ERA_2000_CONFIG.bgmUrl);
  }, []);

  const handleConfirmPowerOff = () => {
    setExitConfirmOpen(false);
    audioManager.playPowerOff();
    audioManager.setPoweredOff(true);
    setPoweredOff(true);
  };

  const handlePowerOn = () => {
    audioManager.playPowerOn();
    audioManager.setPoweredOff(false);
    setPoweredOff(false);
  };

  if (poweredOff) {
    return (
      <main className="dz-crt-off flex min-h-dvh flex-1 flex-col items-center justify-center p-4 text-center">
        <div
          style={{ borderRadius: "var(--dz-radius-window)" }}
          className="flex max-w-md flex-col items-center gap-5 border-2 border-[var(--dz-bg-lcd)] bg-[#1B1E19] p-6 shadow-[4px_4px_0px_#000000]"
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-3 w-3 border border-[var(--dz-bg-lcd)] bg-[var(--dz-accent-danger)]"
            />
            <span className="font-mono-ui font-bold text-[13px] tracking-widest text-[var(--dz-bg-lcd)]">
              CRT STANDBY
            </span>
          </div>

          <p className="font-hand text-2xl sm:text-3xl leading-snug text-[var(--dz-bg-paper)]">
            Thanks for being dumb today. See you next time.
          </p>

          <ChunkyButton size="lg" variant="ok" silent onClick={handlePowerOn}>
            [ POWER ON ]
          </ChunkyButton>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-1 items-center justify-center px-3 py-6 sm:px-5">
      <div className="w-full max-w-xl">
        <RetroWindow
          title="DUMBZONE.EXE"
          hideDefaultMinimize
          headerRight={
            <div className="flex items-center gap-1" aria-label="Window controls">
              <span
                aria-hidden="true"
                className="dz-bevel-panel inline-flex h-6 w-6 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-desk)] font-mono-ui font-bold text-[13px] leading-none text-[var(--dz-text-main)]"
              >
                -
              </span>
              <span
                aria-hidden="true"
                className="dz-bevel-panel inline-flex h-6 w-6 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-desk)] font-mono-ui font-bold text-[13px] leading-none text-[var(--dz-text-main)]"
              >
                □
              </span>
              <ChunkyButton
                size="sm"
                variant="danger"
                onClick={() => setExitConfirmOpen(true)}
                aria-label="Exit DumbZone"
                className="h-6 min-h-0 w-6 p-0"
              >
                ×
              </ChunkyButton>
            </div>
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
                PLAYER: {playerName}
              </span>
            </>
          }
        >
          <div className="flex flex-col items-center gap-5 py-3 sm:py-5 text-center">
            {/* Retro Icon Accents Trio */}
            <div
              aria-hidden="true"
              className="flex items-center justify-center gap-4"
            >
              {/* Paint Palette */}
              <div className="dz-bevel-panel flex h-12 w-12 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)]">
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <path
                    d="M16 5C9.4 5 4 9.8 4 15.8C4 20.3 7.1 23 10.5 23C12.2 23 13.3 23.9 13.3 25.1C13.3 26.4 14.6 27 16.3 27C23.3 27 28 22.3 28 16C28 9.9 22.6 5 16 5Z"
                    fill="#FFFDF5"
                    stroke="#1F1F1F"
                    strokeWidth="2.5"
                  />
                  <circle cx="11" cy="12" r="2" fill="#E04F4F" />
                  <circle cx="16" cy="10" r="2" fill="#F4C430" />
                  <circle cx="21" cy="13" r="2" fill="#4B9CD3" />
                </svg>
              </div>

              {/* Game Cartridge */}
              <div className="dz-bevel-panel flex h-12 w-12 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)]">
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <rect
                    x="6"
                    y="5"
                    width="20"
                    height="22"
                    rx="2"
                    fill="#FFFDF5"
                    stroke="#1F1F1F"
                    strokeWidth="2.5"
                  />
                  <rect
                    x="9"
                    y="9"
                    width="14"
                    height="9"
                    fill="#3B5B8A"
                    stroke="#1F1F1F"
                    strokeWidth="2"
                  />
                  <line x1="10" y1="22" x2="22" y2="22" stroke="#1F1F1F" strokeWidth="2.5" />
                </svg>
              </div>

              {/* Music Note */}
              <div className="dz-bevel-panel flex h-12 w-12 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)]">
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <path
                    d="M12 22V9L23 7V20"
                    stroke="#1F1F1F"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="9.5" cy="22.5" r="3" fill="#F26430" stroke="#1F1F1F" strokeWidth="2" />
                  <circle cx="20.5" cy="20.5" r="3" fill="#F26430" stroke="#1F1F1F" strokeWidth="2" />
                </svg>
              </div>
            </div>

            {/* Main Display Title + Era Badge */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <h1 className="font-pixel text-3xl sm:text-5xl leading-none tracking-tight text-[var(--dz-text-main)]">
                  DUMBZONE
                </h1>
                <span className="font-mono-ui font-bold border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-2 py-1 text-sm leading-none text-[var(--dz-text-main)] dz-bevel-panel">
                  {ERA_2000_CONFIG.yearBadge}
                </span>
              </div>

              <p className="font-hand text-xl sm:text-2xl text-[var(--dz-text-muted)]">
                Where we&apos;re all dumb together.
              </p>
            </div>

            {/* 4 Centered Stacked Chunky Menu Buttons */}
            <nav
              aria-label="Main menu"
              className="flex w-full max-w-xs flex-col gap-3 pt-1"
            >
              <ChunkyButton
                size="lg"
                variant="primary"
                onClick={() => router.push("/play")}
                className="w-full tracking-wider"
              >
                PLAY
              </ChunkyButton>

              <div className="flex flex-col gap-1.5">
                {artifacts.length === 0 ? (
                  <ChunkyButton
                    size="lg"
                    variant="default"
                    silent
                    onClick={handleYourBoardClick}
                    className={[
                      "w-full tracking-wider bg-[var(--dz-bg-panel-inset)] text-[var(--dz-text-muted)]",
                      boardShake ? "dz-shake" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 7V5C5 3.3 6.3 2 8 2C9.7 2 11 3.3 11 5V7"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <rect
                        x="3"
                        y="7"
                        width="10"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    </svg>
                    YOUR BOARD [LOCKED]
                  </ChunkyButton>
                ) : (
                  <ChunkyButton
                    size="lg"
                    variant="warn"
                    onClick={handleYourBoardClick}
                    className="w-full tracking-wider"
                  >
                    YOUR BOARD ({artifacts.length})
                  </ChunkyButton>
                )}

                {boardLockMsg && artifacts.length === 0 && (
                  <p className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-2.5 py-1 text-[var(--dz-text-main)]">
                    Save a memory in any game to unlock!
                  </p>
                )}
              </div>

              <ChunkyButton
                size="lg"
                variant="lcd"
                onClick={() => setOptionsOpen(true)}
                className="w-full tracking-wider"
              >
                OPTIONS
              </ChunkyButton>

              <ChunkyButton
                size="lg"
                variant="danger"
                onClick={() => setExitConfirmOpen(true)}
                className="w-full tracking-wider"
              >
                EXIT
              </ChunkyButton>
            </nav>
          </div>
        </RetroWindow>
      </div>

      {/* Options Modal */}
      <OptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
      />

      {/* RetroWindow Exit Confirmation Dialog */}
      {exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm exit DumbZone"
          className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExitConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm">
            <RetroWindow
              title="SHUTDOWN.EXE"
              hideDefaultMinimize
              headerRight={
                <ChunkyButton
                  size="sm"
                  variant="danger"
                  onClick={() => setExitConfirmOpen(false)}
                  aria-label="Cancel shutdown"
                >
                  ×
                </ChunkyButton>
              }
            >
              <div className="flex flex-col gap-3.5">
                <p className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                  Shut down DumbZone?
                </p>
                <p className="font-hand text-lg leading-snug text-[var(--dz-text-muted)]">
                  All your pinned sheets stay safely tucked in your desk
                  drawer.
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <ChunkyButton
                    size="md"
                    variant="default"
                    onClick={() => setExitConfirmOpen(false)}
                  >
                    STAY
                  </ChunkyButton>
                  <ChunkyButton
                    size="md"
                    variant="danger"
                    silent
                    onClick={handleConfirmPowerOff}
                  >
                    POWER OFF
                  </ChunkyButton>
                </div>
              </div>
            </RetroWindow>
          </div>
        </div>
      )}
    </main>
  );
}
