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

type LockedCartridgeId = "water-ring" | "doodle-30s";

export default function GameSelectPage() {
  const router = useRouter();
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [shakingId, setShakingId] = useState<LockedCartridgeId | null>(null);
  const [lockedNoticeId, setLockedNoticeId] =
    useState<LockedCartridgeId | null>(null);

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

  const handleLockedClick = (id: LockedCartridgeId) => {
    audioManager.playLocked();
    setLockedNoticeId(id);
    setShakingId(null);
    window.requestAnimationFrame(() => {
      setShakingId(id);
    });
    window.setTimeout(() => {
      setShakingId((curr) => (curr === id ? null : curr));
    }, 360);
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
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-3 py-5 sm:px-5 sm:py-8">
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

        {/* Floating 3-Box Game Select Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Box 1: Blank Coloring Book (Active) */}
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
                  BLANK COLORING BOOK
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

          {/* Box 2: Water Ring Toss (Locked Placeholder) */}
          <article
            onClick={() => handleLockedClick("water-ring")}
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className={[
              "dz-bevel-window flex flex-col justify-between gap-4 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-4 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5",
              shakingId === "water-ring" ? "dz-shake" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
                <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-accent-warn)] text-[var(--dz-text-main)] px-2 py-0.5">
                  COMING IN PART 2
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  SLOT 02
                </span>
              </div>

              {/* Inline SVG Retro Padlock */}
              <div className="dz-bevel-panel flex h-28 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-desk)]">
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M21 28V20C21 13.9 25.9 9 32 9C38.1 9 43 13.9 43 20V28"
                    stroke="#1F1F1F"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="14"
                    y="27"
                    width="36"
                    height="27"
                    rx="4"
                    fill="#E8DFC8"
                    stroke="#1F1F1F"
                    strokeWidth="3.5"
                  />
                  <circle cx="32" cy="38" r="4" fill="#1F1F1F" />
                  <rect x="30" y="40" width="4" height="7" fill="#1F1F1F" />
                </svg>
              </div>

              <div>
                <h2 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  WATER RING TOSS
                </h2>
                <p className="font-hand mt-1 text-lg leading-snug text-[var(--dz-text-muted)]">
                  Pocket water-jet ring toss.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {lockedNoticeId === "water-ring" && (
                <div className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-2.5 py-1 text-center text-[var(--dz-text-main)]">
                  Cartridge not inserted yet!
                </div>
              )}
              <ChunkyButton
                size="lg"
                variant="default"
                silent
                onClick={(e) => {
                  e.stopPropagation();
                  handleLockedClick("water-ring");
                }}
                className="w-full opacity-80"
              >
                LOCKED
              </ChunkyButton>
            </div>
          </article>

          {/* Box 3: 30-Sec Doodle (Locked Placeholder) */}
          <article
            onClick={() => handleLockedClick("doodle-30s")}
            style={{ borderRadius: "var(--dz-radius-window)" }}
            className={[
              "dz-bevel-window flex flex-col justify-between gap-4 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-4 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5",
              shakingId === "doodle-30s" ? "dz-shake" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
                <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-accent-warn)] text-[var(--dz-text-main)] px-2 py-0.5">
                  COMING IN PART 3
                </span>
                <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-muted)]">
                  SLOT 03
                </span>
              </div>

              {/* Inline SVG Retro Padlock */}
              <div className="dz-bevel-panel flex h-28 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-desk)]">
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M21 28V20C21 13.9 25.9 9 32 9C38.1 9 43 13.9 43 20V28"
                    stroke="#1F1F1F"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="14"
                    y="27"
                    width="36"
                    height="27"
                    rx="4"
                    fill="#E8DFC8"
                    stroke="#1F1F1F"
                    strokeWidth="3.5"
                  />
                  <circle cx="32" cy="38" r="4" fill="#1F1F1F" />
                  <rect x="30" y="40" width="4" height="7" fill="#1F1F1F" />
                </svg>
              </div>

              <div>
                <h2 className="font-mono-ui font-bold text-base text-[var(--dz-text-main)]">
                  30-SEC DOODLE
                </h2>
                <p className="font-hand mt-1 text-lg leading-snug text-[var(--dz-text-muted)]">
                  Draw from memory in 30s.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {lockedNoticeId === "doodle-30s" && (
                <div className="font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-2.5 py-1 text-center text-[var(--dz-text-main)]">
                  Cartridge not inserted yet!
                </div>
              )}
              <ChunkyButton
                size="lg"
                variant="default"
                silent
                onClick={(e) => {
                  e.stopPropagation();
                  handleLockedClick("doodle-30s");
                }}
                className="w-full opacity-80"
              >
                LOCKED
              </ChunkyButton>
            </div>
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
