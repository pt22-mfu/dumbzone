"use client";

import React, { useState, useSyncExternalStore } from "react";
import { audioManager, type BgmTrackId } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import { ChunkyButton } from "./ChunkyButton";
import { RetroWindow } from "./RetroWindow";

export interface OptionsModalProps {
  open: boolean;
  onClose: () => void;
}

const BGM_TRACKS: { id: BgmTrackId; label: string }[] = [
  { id: "cozy-2000", label: "Track 01: Cozy 2000" },
  { id: "off", label: "Off" },
];

const SEGMENT_STEPS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

export function OptionsModal({ open, onClose }: OptionsModalProps) {
  const audioState = useSyncExternalStore(
    audioManager.subscribe,
    audioManager.getState,
    audioManager.getServerSnapshot
  );

  const storedPlayerName = useSyncExternalStore(
    localAdapter.subscribe,
    localAdapter.getPlayerName,
    localAdapter.getServerPlayerNameSnapshot
  );

  const [draftName, setDraftName] = useState<string | null>(null);
  const [lockedEraMsg, setLockedEraMsg] = useState(false);

  if (!open) return null;

  const currentNameValue = draftName ?? storedPlayerName;
  const bgmBlocks = audioState.bgmEnabled
    ? Math.round(audioState.bgmVolume * 10)
    : 0;
  const sfxBlocks = audioState.sfxEnabled
    ? Math.round(audioState.sfxVolume * 10)
    : 0;

  const handleSaveAndClose = () => {
    if (draftName !== null) {
      localAdapter.setPlayerName(draftName);
      setDraftName(null);
    }
    onClose();
  };

  const handleAdjustSfx = (vol: number) => {
    audioManager.setSfxVolume(vol);
    audioManager.playClick();
  };

  const handleLockedEraClick = () => {
    audioManager.playLocked();
    setLockedEraMsg(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DumbZone Options"
      className="dz-dither-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSaveAndClose();
      }}
    >
      <div className="max-h-[85vh] flex flex-col w-full max-w-md">
        <RetroWindow
          title="OPTIONS.CFG"
          hideDefaultMinimize
          className="flex flex-col max-h-[85vh] w-full"
          bodyClassName="flex flex-col flex-1 min-h-0 p-3 sm:p-4 gap-3"
          headerRight={
            <ChunkyButton
              size="sm"
              variant="danger"
              onClick={handleSaveAndClose}
              aria-label="Close options"
            >
              ×
            </ChunkyButton>
          }
          statusBar={
            <>
              <span>AUDIO &amp; DESK SETTINGS</span>
              <span>LOCAL SAVE</span>
            </>
          }
        >
          <div className="overflow-y-auto pr-1 flex-1 space-y-3 min-h-0">
            {/* BGM Volume Segmented Blocks */}
            <div
              style={{ borderRadius: "var(--dz-radius-window)" }}
              className="dz-bevel-panel flex flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                  BGM VOLUME
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5">
                    {audioState.bgmEnabled
                      ? `${Math.round(audioState.bgmVolume * 100)}%`
                      : "MUTE"}
                  </span>
                  <ChunkyButton
                    size="sm"
                    variant={audioState.bgmEnabled ? "lcd" : "danger"}
                    active={!audioState.bgmEnabled}
                    onClick={() => audioManager.toggleBgm()}
                  >
                    {audioState.bgmEnabled ? "MUTE" : "MUTED"}
                  </ChunkyButton>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <ChunkyButton
                  size="sm"
                  variant="default"
                  aria-label="Decrease BGM volume"
                  onClick={() =>
                    audioManager.setBgmVolume(
                      Math.max(0, audioState.bgmVolume - 0.1)
                    )
                  }
                >
                  -
                </ChunkyButton>

                <div
                  className="grid flex-1 grid-cols-10 gap-1 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-1"
                  role="group"
                  aria-label="BGM volume level"
                >
                  {SEGMENT_STEPS.map((step, idx) => {
                    const filled = idx < bgmBlocks;
                    return (
                      <button
                        key={step}
                        type="button"
                        aria-label={`Set BGM volume to ${Math.round(step * 100)}%`}
                        onClick={() => {
                          audioManager.playClick();
                          audioManager.setBgmVolume(step);
                        }}
                        className={[
                          "h-6 border border-[var(--dz-border)] cursor-pointer transition-transform duration-75 active:translate-y-[1px]",
                          filled
                            ? "bg-[var(--dz-accent-play)]"
                            : "bg-[var(--dz-bg-desk)] hover:bg-[var(--dz-bg-paper-hover)]",
                        ].join(" ")}
                      />
                    );
                  })}
                </div>

                <ChunkyButton
                  size="sm"
                  variant="default"
                  aria-label="Increase BGM volume"
                  onClick={() =>
                    audioManager.setBgmVolume(
                      Math.min(1, audioState.bgmVolume + 0.1)
                    )
                  }
                >
                  +
                </ChunkyButton>
              </div>
            </div>

            {/* SFX Volume Segmented Blocks */}
            <div
              style={{ borderRadius: "var(--dz-radius-window)" }}
              className="dz-bevel-panel flex flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                  SFX VOLUME
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-ui font-bold text-[13px] border border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5">
                    {audioState.sfxEnabled
                      ? `${Math.round(audioState.sfxVolume * 100)}%`
                      : "MUTE"}
                  </span>
                  <ChunkyButton
                    size="sm"
                    variant={audioState.sfxEnabled ? "lcd" : "danger"}
                    active={!audioState.sfxEnabled}
                    silent
                    onClick={() => audioManager.toggleSfx()}
                  >
                    {audioState.sfxEnabled ? "MUTE" : "MUTED"}
                  </ChunkyButton>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <ChunkyButton
                  size="sm"
                  variant="default"
                  silent
                  aria-label="Decrease SFX volume"
                  onClick={() =>
                    handleAdjustSfx(Math.max(0, audioState.sfxVolume - 0.1))
                  }
                >
                  -
                </ChunkyButton>

                <div
                  className="grid flex-1 grid-cols-10 gap-1 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-1"
                  role="group"
                  aria-label="SFX volume level"
                >
                  {SEGMENT_STEPS.map((step, idx) => {
                    const filled = idx < sfxBlocks;
                    return (
                      <button
                        key={step}
                        type="button"
                        aria-label={`Set SFX volume to ${Math.round(step * 100)}%`}
                        onClick={() => handleAdjustSfx(step)}
                        className={[
                          "h-6 border border-[var(--dz-border)] cursor-pointer transition-transform duration-75 active:translate-y-[1px]",
                          filled
                            ? "bg-[var(--dz-accent-ok)]"
                            : "bg-[var(--dz-bg-desk)] hover:bg-[var(--dz-bg-paper-hover)]",
                        ].join(" ")}
                      />
                    );
                  })}
                </div>

                <ChunkyButton
                  size="sm"
                  variant="default"
                  silent
                  aria-label="Increase SFX volume"
                  onClick={() =>
                    handleAdjustSfx(Math.min(1, audioState.sfxVolume + 0.1))
                  }
                >
                  +
                </ChunkyButton>
              </div>
            </div>

            {/* BGM Track Selector */}
            <div
              style={{ borderRadius: "var(--dz-radius-window)" }}
              className="dz-bevel-panel flex flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2"
            >
              <span className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                BGM TRACK
              </span>
              <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="BGM track">
                {BGM_TRACKS.map((track) => {
                  const selected = audioState.bgmTrack === track.id;
                  return (
                    <ChunkyButton
                      key={track.id}
                      size="sm"
                      variant={selected ? "warn" : "default"}
                      active={selected}
                      onClick={() => audioManager.setBgmTrack(track.id)}
                      className="justify-start"
                      role="radio"
                      aria-checked={selected}
                    >
                      <span aria-hidden="true">
                        {selected ? "[●]" : "[ ]"}
                      </span>
                      <span>{track.label}</span>
                    </ChunkyButton>
                  );
                })}
              </div>
            </div>

            {/* Era Display */}
            <div
              style={{ borderRadius: "var(--dz-radius-window)" }}
              className="dz-bevel-panel flex flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
                  ERA DISPLAY
                </span>
                {lockedEraMsg && (
                  <span className="font-hand text-sm text-[var(--dz-accent-danger)]">
                    Part 4 cartridge not ready yet!
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ChunkyButton size="sm" variant="lcd" active>
                  2000 · ACTIVE
                </ChunkyButton>
                <ChunkyButton
                  size="sm"
                  variant="default"
                  silent
                  onClick={handleLockedEraClick}
                  className="opacity-70"
                >
                  2010 · LOCKED
                </ChunkyButton>
              </div>
            </div>

            {/* Optional Player Name (No Login/Password) */}
            <div
              style={{ borderRadius: "var(--dz-radius-window)" }}
              className="dz-bevel-panel flex flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
            >
              <label
                htmlFor="dz-player-name"
                className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]"
              >
                PLAYER HANDLE (LOCAL ONLY)
              </label>
              <input
                id="dz-player-name"
                type="text"
                maxLength={20}
                value={currentNameValue}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => {
                  if (draftName !== null) {
                    localAdapter.setPlayerName(draftName);
                    setDraftName(null);
                  }
                }}
                placeholder="DumbPlayer"
                style={{ borderRadius: "var(--dz-radius-btn)" }}
                className="font-mono-ui font-bold text-sm border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-1.5 text-[var(--dz-text-main)] shadow-[inset_2px_2px_0px_rgba(31,31,31,0.18)]"
              />
              <span className="font-hand text-base text-[var(--dz-text-muted)]">
                No login, no password — just your desk name tag.
              </span>
            </div>
          </div>

          {/* Bottom OK Button (always visible outside scroll body) */}
          <div className="shrink-0 flex justify-end border-t-2 border-[var(--dz-border)] pt-2">
            <ChunkyButton
              size="md"
              variant="ok"
              onClick={handleSaveAndClose}
              className="min-w-[110px]"
            >
              OK
            </ChunkyButton>
          </div>
        </RetroWindow>
      </div>
    </div>
  );
}
