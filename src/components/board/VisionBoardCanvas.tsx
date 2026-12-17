"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import {
  BOARD_TILT_STEPS,
  clampBoardScale,
  DEFAULT_BOARD_SCALE,
  getStaggeredBoardSlot,
  getTidyBoardLayout,
  MAX_BOARD_ITEMS,
} from "@/config/board";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { audioManager } from "@/lib/audio/audioManager";
import { localAdapter } from "@/lib/storage/localAdapter";
import type { Artifact, BoardArtifactPatch } from "@/lib/storage/types";
import { BoardInspectModal } from "./BoardInspectModal";

type TrayFilter = "all" | "coloring" | "paper-note" | "lazy-ticket";

interface DragSession {
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  offsetPctX: number;
  offsetPctY: number;
  movedPx: number;
  zIndex: number;
}

interface ResizeSession {
  id: string;
  pointerId: number;
  centerX: number;
  centerY: number;
  startDist: number;
  startScale: number;
  zIndex: number;
}

export interface VisionBoardCanvasProps {
  artifacts: Artifact[];
}

function clampPct(value: number): number {
  return Math.max(8, Math.min(92, Math.round(value * 10) / 10));
}

function getArtifactDisplayTitle(artifact: Artifact): string {
  if (artifact.type === "paper-note") {
    return artifact.title || "Unfolded Note";
  }
  if (artifact.type === "lazy-ticket") {
    return artifact.title || "Couch Potato Ticket";
  }
  const sketch = ERA_2000_CONFIG.sketches.find(
    (s) => s.id === artifact.sketchId
  );
  return sketch?.title || "Coloring Page";
}

export function VisionBoardCanvas({ artifacts }: VisionBoardCanvasProps) {
  const router = useRouter();
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const resizeSessionRef = useRef<ResizeSession | null>(null);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [liveDragPos, setLiveDragPos] = useState<{
    id: string;
    x: number;
    y: number;
    z: number;
  } | null>(null);
  const [resizingId, setResizingId] = useState<string | null>(null);
  const [liveResize, setLiveResize] = useState<{
    id: string;
    scale: number;
    z: number;
  } | null>(null);
  const [stampedId, setStampedId] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [trayFilter, setTrayFilter] = useState<TrayFilter>("all");
  const [boardFullToast, setBoardFullToast] = useState(false);
  const [counterShake, setCounterShake] = useState(false);

  // Auto-pin uninitialized artifacts on mount/update up to MAX_BOARD_ITEMS (10)
  useEffect(() => {
    const uninitialized = artifacts.filter(
      (item) => item.pinnedOnBoard === undefined
    );
    if (uninitialized.length === 0) return;

    let currentPinnedCount = artifacts.filter(
      (item) => item.pinnedOnBoard === true
    ).length;
    let maxZ = artifacts.reduce(
      (acc, item) => Math.max(acc, item.boardZ ?? 0),
      0
    );

    const updates: Array<{ id: string; patch: BoardArtifactPatch }> = [];
    for (const item of uninitialized) {
      if (currentPinnedCount < MAX_BOARD_ITEMS) {
        const slot = getStaggeredBoardSlot(currentPinnedCount);
        maxZ += 1;
        updates.push({
          id: item.id,
          patch: {
            pinnedOnBoard: true,
            boardX: item.boardX ?? slot.boardX,
            boardY: item.boardY ?? slot.boardY,
            boardRotation: item.boardRotation ?? slot.boardRotation,
            boardZ: item.boardZ ?? maxZ,
          },
        });
        currentPinnedCount += 1;
      } else {
        updates.push({
          id: item.id,
          patch: { pinnedOnBoard: false },
        });
      }
    }

    if (updates.length > 0) {
      localAdapter.batchUpdateArtifacts(updates);
    }
  }, [artifacts]);

  const pinnedArtifacts = useMemo(
    () =>
      artifacts
        .filter((item) => item.pinnedOnBoard === true)
        .slice(0, MAX_BOARD_ITEMS)
        .sort((a, b) => (a.boardZ ?? 1) - (b.boardZ ?? 1)),
    [artifacts]
  );

  const maxBoardZ = useMemo(
    () =>
      artifacts.reduce((acc, item) => Math.max(acc, item.boardZ ?? 0), 0),
    [artifacts]
  );

  const filteredTrayArtifacts = useMemo(() => {
    if (trayFilter === "all") return artifacts;
    if (trayFilter === "paper-note") {
      return artifacts.filter((a) => a.type === "paper-note");
    }
    if (trayFilter === "lazy-ticket") {
      return artifacts.filter((a) => a.type === "lazy-ticket");
    }
    return artifacts.filter(
      (a) => a.type !== "paper-note" && a.type !== "lazy-ticket"
    );
  }, [artifacts, trayFilter]);

  const inspectedArtifact = useMemo(
    () => artifacts.find((a) => a.id === inspectId) ?? null,
    [artifacts, inspectId]
  );

  const triggerStampPop = (id: string) => {
    setStampedId(null);
    window.requestAnimationFrame(() => setStampedId(id));
    window.setTimeout(() => {
      setStampedId((curr) => (curr === id ? null : curr));
    }, 240);
  };

  const triggerFullBoardWarning = () => {
    audioManager.playLocked();
    setBoardFullToast(true);
    setCounterShake(false);
    window.requestAnimationFrame(() => setCounterShake(true));
    window.setTimeout(() => setCounterShake(false), 360);
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    artifact: Artifact
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (
      dragSessionRef.current !== null ||
      resizeSessionRef.current !== null ||
      !boardRef.current
    ) {
      return;
    }

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }

    const rect = boardRef.current.getBoundingClientRect();
    const pointerPctX =
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const pointerPctY =
      ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;

    const cardX = artifact.boardX ?? 50;
    const cardY = artifact.boardY ?? 50;
    const nextZ = maxBoardZ + 1;

    dragSessionRef.current = {
      id: artifact.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetPctX: cardX - pointerPctX,
      offsetPctY: cardY - pointerPctY,
      movedPx: 0,
      zIndex: nextZ,
    };

    setDraggingId(artifact.id);
    setLiveDragPos({
      id: artifact.id,
      x: cardX,
      y: cardY,
      z: nextZ,
    });
    audioManager.playPaperPick();
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId || !boardRef.current) {
      return;
    }

    e.preventDefault();
    const dist = Math.hypot(
      e.clientX - session.startClientX,
      e.clientY - session.startClientY
    );
    if (dist > session.movedPx) {
      session.movedPx = dist;
    }

    const rect = boardRef.current.getBoundingClientRect();
    const pointerPctX =
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const pointerPctY =
      ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;

    const nextX = clampPct(pointerPctX + session.offsetPctX);
    const nextY = clampPct(pointerPctY + session.offsetPctY);

    setLiveDragPos({
      id: session.id,
      x: nextX,
      y: nextY,
      z: session.zIndex,
    });
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const finalPos =
      liveDragPos && liveDragPos.id === session.id
        ? liveDragPos
        : { id: session.id, x: 50, y: 50, z: session.zIndex };

    dragSessionRef.current = null;
    setDraggingId(null);
    setLiveDragPos(null);

    if (session.movedPx < 6) {
      // Simple tap: raise z-order and inspect without stamp SFX
      localAdapter.updateArtifact(session.id, { boardZ: session.zIndex });
      setInspectId(session.id);
      return;
    }

    // Real drag drop: stamp SFX + pop + persist coordinates
    audioManager.playStamp();
    triggerStampPop(session.id);
    localAdapter.updateArtifact(session.id, {
      boardX: finalPos.x,
      boardY: finalPos.y,
      boardZ: session.zIndex,
    });
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    artifact: Artifact
  ) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (
      resizeSessionRef.current !== null ||
      dragSessionRef.current !== null ||
      !boardRef.current
    ) {
      return;
    }

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }

    const rect = boardRef.current.getBoundingClientRect();
    const cx = rect.left + ((artifact.boardX ?? 50) / 100) * rect.width;
    const cy = rect.top + ((artifact.boardY ?? 50) / 100) * rect.height;
    const startDist = Math.max(20, Math.hypot(e.clientX - cx, e.clientY - cy));
    const startScale = clampBoardScale(
      artifact.boardScale ?? DEFAULT_BOARD_SCALE
    );
    const nextZ = maxBoardZ + 1;

    resizeSessionRef.current = {
      id: artifact.id,
      pointerId: e.pointerId,
      centerX: cx,
      centerY: cy,
      startDist,
      startScale,
      zIndex: nextZ,
    };

    setResizingId(artifact.id);
    setLiveResize({ id: artifact.id, scale: startScale, z: nextZ });
    audioManager.playPaperPick();
  };

  const handleResizePointerMove = (
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    const session = resizeSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    e.stopPropagation();
    e.preventDefault();
    const currentDist = Math.hypot(
      e.clientX - session.centerX,
      e.clientY - session.centerY
    );
    const nextScale = clampBoardScale(
      session.startScale * (currentDist / session.startDist)
    );
    setLiveResize({ id: session.id, scale: nextScale, z: session.zIndex });
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = resizeSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const finalScale =
      liveResize && liveResize.id === session.id
        ? liveResize.scale
        : session.startScale;

    resizeSessionRef.current = null;
    setResizingId(null);
    setLiveResize(null);

    audioManager.playStamp();
    triggerStampPop(session.id);
    localAdapter.updateArtifact(session.id, {
      boardScale: finalScale,
      boardZ: session.zIndex,
    });
  };

  const handlePinArtifact = (artifact: Artifact) => {
    if (artifact.pinnedOnBoard === true) return;
    if (pinnedArtifacts.length >= MAX_BOARD_ITEMS) {
      triggerFullBoardWarning();
      return;
    }

    const slot = getStaggeredBoardSlot(pinnedArtifacts.length);
    const nextZ = maxBoardZ + 1;
    localAdapter.updateArtifact(artifact.id, {
      pinnedOnBoard: true,
      boardX: artifact.boardX ?? slot.boardX,
      boardY: artifact.boardY ?? slot.boardY,
      boardRotation: artifact.boardRotation ?? slot.boardRotation,
      boardZ: nextZ,
    });
    setBoardFullToast(false);
    audioManager.playStamp();
    triggerStampPop(artifact.id);
  };

  const handleUnpinArtifact = (artifact: Artifact) => {
    localAdapter.updateArtifact(artifact.id, { pinnedOnBoard: false });
    setBoardFullToast(false);
  };

  const handleTiltArtifact = (artifact: Artifact) => {
    const current = artifact.boardRotation ?? 0;
    const idx = BOARD_TILT_STEPS.indexOf(
      current as (typeof BOARD_TILT_STEPS)[number]
    );
    const nextRotation =
      BOARD_TILT_STEPS[(idx + 1) % BOARD_TILT_STEPS.length];
    localAdapter.updateArtifact(artifact.id, { boardRotation: nextRotation });
  };

  const handleResizeArtifact = (artifact: Artifact, nextScale: number) => {
    const clamped = clampBoardScale(nextScale);
    localAdapter.updateArtifact(artifact.id, { boardScale: clamped });
    audioManager.playStamp();
    triggerStampPop(artifact.id);
  };

  const handleTidyUp = () => {
    if (pinnedArtifacts.length === 0) return;
    const layout = getTidyBoardLayout(pinnedArtifacts.length);
    const updates = pinnedArtifacts.map((item, idx) => ({
      id: item.id,
      patch: {
        boardX: layout[idx].boardX,
        boardY: layout[idx].boardY,
        boardRotation: layout[idx].boardRotation,
        boardZ: idx + 1,
      },
    }));
    localAdapter.batchUpdateArtifacts(updates);
    audioManager.playStamp();
  };

  return (
    <div className="flex flex-1 flex-col gap-4 min-w-0">
      {/* Board Window Header Strip */}
      <div
        style={{
          borderRadius: "var(--dz-radius-window)",
          boxShadow: "var(--dz-shadow-hard)",
        }}
        className="dz-bevel-panel flex flex-wrap items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-3 py-2"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-pixel text-xl leading-none text-[var(--dz-text-main)]">
            YOUR_BOARD.EXE
          </h1>
          <span
            className={[
              "font-mono-ui font-bold text-[13px] border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-2 py-0.5 leading-none",
              counterShake ? "dz-shake bg-[var(--dz-accent-danger)] text-[var(--dz-text-on-dark)]" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            ON BOARD: {pinnedArtifacts.length} / {MAX_BOARD_ITEMS}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-hand text-base sm:text-lg text-[var(--dz-text-muted)] hidden md:inline">
            ✎ Drag, overlap &amp; stamp your memories anywhere.
          </span>
          <ChunkyButton
            size="sm"
            variant="warn"
            silent
            disabled={pinnedArtifacts.length === 0}
            onClick={handleTidyUp}
          >
            TIDY UP
          </ChunkyButton>
        </div>
      </div>

      {/* Inline Full-Board Warning Toast */}
      {boardFullToast && (
        <div
          style={{ borderRadius: "var(--dz-radius-window)" }}
          className="dz-bevel-panel flex items-center justify-between gap-2 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-3 py-2"
        >
          <span className="font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
            Board full (10/10) — unpin one to make space.
          </span>
          <ChunkyButton
            size="sm"
            variant="default"
            onClick={() => setBoardFullToast(false)}
          >
            OK
          </ChunkyButton>
        </div>
      )}

      {/* Chunky Wood-Framed Corkboard */}
      <div
        style={{
          borderRadius: "var(--dz-radius-window)",
          boxShadow: "var(--dz-shadow-hard)",
        }}
        className="border-2 border-[var(--dz-border)] bg-[#A47148] p-2.5 sm:p-4"
      >
        <div
          ref={boardRef}
          className="dz-cork-bg dz-canvas-touch relative w-full min-h-[420px] sm:min-h-[520px] aspect-[4/3] sm:aspect-[16/10] overflow-hidden border-2 border-[var(--dz-border)] shadow-[inset_3px_3px_0px_rgba(31,31,31,0.22)]"
        >
          {artifacts.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center p-4">
              <div
                style={{
                  borderRadius: "var(--dz-radius-window)",
                  boxShadow: "var(--dz-shadow-hard)",
                }}
                className="dz-bevel-panel flex max-w-md flex-col items-center gap-3 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-5 text-center"
              >
                <p className="font-hand text-xl sm:text-2xl leading-snug text-[var(--dz-text-main)]">
                  Your wall is empty — play a game and pin your first memory!
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ChunkyButton
                    size="md"
                    variant="primary"
                    onClick={() => router.push("/play/coloring")}
                  >
                    COLORING BOOK
                  </ChunkyButton>
                  <ChunkyButton
                    size="md"
                    variant="warn"
                    onClick={() => router.push("/play/paper-toss")}
                  >
                    PAPER TOSS
                  </ChunkyButton>
                  <ChunkyButton
                    size="md"
                    variant="ok"
                    onClick={() => router.push("/play/lazy-game")}
                  >
                    THE LAZY GAME
                  </ChunkyButton>
                </div>
              </div>
            </div>
          ) : pinnedArtifacts.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center p-4">
              <div
                style={{
                  borderRadius: "var(--dz-radius-window)",
                  boxShadow: "var(--dz-shadow-hard-sm)",
                }}
                className="border-2 border-dashed border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-4 py-3 text-center"
              >
                <p className="font-hand text-xl text-[var(--dz-text-main)]">
                  Nothing pinned up yet — hit PIN in MY MEMORIES below!
                </p>
              </div>
            </div>
          ) : (
            pinnedArtifacts.map((artifact) => {
              const isDragging = draggingId === artifact.id;
              const isResizing = resizingId === artifact.id;
              const isStamped = stampedId === artifact.id;
              const posX =
                isDragging && liveDragPos?.id === artifact.id
                  ? liveDragPos.x
                  : artifact.boardX ?? 50;
              const posY =
                isDragging && liveDragPos?.id === artifact.id
                  ? liveDragPos.y
                  : artifact.boardY ?? 50;
              const zIdx =
                isDragging && liveDragPos?.id === artifact.id
                  ? liveDragPos.z
                  : isResizing && liveResize?.id === artifact.id
                    ? liveResize.z
                    : artifact.boardZ ?? 1;
              const activeScale =
                isResizing && liveResize?.id === artifact.id
                  ? liveResize.scale
                  : clampBoardScale(
                      artifact.boardScale ?? DEFAULT_BOARD_SCALE
                    );
              const effectiveScale = activeScale * (isDragging ? 1.03 : 1);
              const rotation = artifact.boardRotation ?? 0;

              const isPaperNote = artifact.type === "paper-note";
              const isLazyTicket = artifact.type === "lazy-ticket";
              const title = getArtifactDisplayTitle(artifact);
              const src = artifact.pngDataUrl || artifact.imageDataUrl;

              return (
                <div
                  key={artifact.id}
                  onPointerDown={(e) => handleCardPointerDown(e, artifact)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={handleCardPointerUp}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{
                    left: `${posX}%`,
                    top: `${posY}%`,
                    zIndex: zIdx,
                    transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${effectiveScale})`,
                  }}
                  className={[
                    "group dz-canvas-touch absolute w-[112px] sm:w-[144px] md:w-[162px] cursor-grab active:cursor-grabbing select-none",
                    isDragging || isResizing
                      ? "transition-none"
                      : "transition-[left,top,transform] duration-75",
                  ].join(" ")}
                  aria-label={`${title} memory card — drag to move or tap to inspect`}
                >
                  <div
                    style={{
                      borderRadius: "var(--dz-radius-window)",
                      boxShadow:
                        isDragging || isResizing
                          ? "6px 6px 0px #1F1F1F"
                          : "3px 3px 0px #1F1F1F",
                    }}
                    className={[
                      "relative border-2 border-[var(--dz-border)] p-1.5 sm:p-2",
                      isLazyTicket ? "bg-[#F7E8B5]" : "bg-[var(--dz-bg-paper)]",
                      isStamped ? "dz-stamp-pop" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {/* Live Resize Percentage Pill */}
                    {isResizing && (
                      <span className="font-mono-ui font-bold pointer-events-none absolute -top-3 right-1 z-30 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-1.5 py-0.5 text-[12px] leading-none text-[var(--dz-text-main)] shadow-[2px_2px_0px_#1F1F1F]">
                        {Math.round(activeScale * 100)}%
                      </span>
                    )}

                    {/* Push-Pin (Coloring), Masking Tape (Paper Note), or Sticky-Lime Tab (Lazy Ticket) */}
                    {isPaperNote ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-2.5 left-1/2 h-4 w-14 -translate-x-1/2 -rotate-3 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)]"
                      />
                    ) : isLazyTicket ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-2.5 left-1/2 h-4 w-14 -translate-x-1/2 rotate-2 border-2 border-[var(--dz-border)] bg-[#7AE582]"
                      />
                    ) : (
                      <svg
                        aria-hidden="true"
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2"
                      >
                        <circle
                          cx="12"
                          cy="11"
                          r="7.5"
                          fill="#E04F4F"
                          stroke="#1F1F1F"
                          strokeWidth="2.5"
                        />
                        <circle cx="9.5" cy="8.5" r="2" fill="#FFFDF5" />
                      </svg>
                    )}

                    <div className="aspect-square w-full overflow-hidden border border-[var(--dz-border)] bg-[var(--dz-bg-paper)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={title}
                        draggable={false}
                        className="h-full w-full object-contain pointer-events-none select-none"
                      />
                    </div>

                    {!isPaperNote && (
                      <p className="font-mono-ui font-bold mt-1 truncate text-center text-[11px] sm:text-[12px] text-[var(--dz-text-main)]">
                        {isLazyTicket ? "0 STEPS TROPHY" : title}
                      </p>
                    )}

                    {/* Touch-Friendly Bottom-Right Corner Resize Handle (28x28) */}
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizePointerDown(e, artifact)}
                      onPointerMove={handleResizePointerMove}
                      onPointerUp={handleResizePointerUp}
                      onPointerCancel={handleResizePointerUp}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Resize ${title}`}
                      title="Drag corner to resize"
                      style={{
                        borderRadius: "var(--dz-radius-btn)",
                        boxShadow: "2px 2px 0px #1F1F1F",
                      }}
                      className={[
                        "dz-canvas-touch absolute -bottom-3 -right-3 z-20 flex h-7 w-7 items-center justify-center border-2 border-[var(--dz-border)] bg-[#FFD12E] text-[var(--dz-text-main)] cursor-nwse-resize transition-opacity duration-100",
                        isResizing
                          ? "opacity-100"
                          : "opacity-95 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100",
                      ].join(" ")}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M4 4L12 12M12 12H7M12 12V7M4 4H9M4 4V9"
                          stroke="#1F1F1F"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom MY MEMORIES Tray */}
      <section
        style={{
          borderRadius: "var(--dz-radius-window)",
          boxShadow: "var(--dz-shadow-hard)",
        }}
        className="dz-bevel-panel border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-3"
        aria-label="My Memories Tray"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] pb-2">
          <div className="flex items-center gap-2">
            <h2 className="font-mono-ui font-bold text-sm text-[var(--dz-text-main)]">
              MY MEMORIES ({artifacts.length})
            </h2>
            <span className="font-hand text-base text-[var(--dz-text-muted)] hidden sm:inline">
              Tap cards on the board to inspect, tilt, or replay.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter memories">
            {(
              [
                { id: "all", label: "ALL" },
                { id: "coloring", label: "COLORING" },
                { id: "paper-note", label: "NOTES" },
                { id: "lazy-ticket", label: "TICKETS" },
              ] as const
            ).map((tab) => (
              <ChunkyButton
                key={tab.id}
                size="sm"
                variant={trayFilter === tab.id ? "warn" : "default"}
                active={trayFilter === tab.id}
                onClick={() => setTrayFilter(tab.id)}
              >
                {tab.label}
              </ChunkyButton>
            ))}
          </div>
        </div>

        {filteredTrayArtifacts.length === 0 ? (
          <p className="font-hand py-4 text-center text-lg text-[var(--dz-text-muted)]">
            Nothing in this pile yet.
          </p>
        ) : (
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {filteredTrayArtifacts.map((artifact) => {
              const pinned = artifact.pinnedOnBoard === true;
              const title = getArtifactDisplayTitle(artifact);
              const src = artifact.pngDataUrl || artifact.imageDataUrl;

              return (
                <article
                  key={artifact.id}
                  style={{
                    borderRadius: "var(--dz-radius-window)",
                    boxShadow: "var(--dz-shadow-hard-sm)",
                  }}
                  className="dz-bevel-panel flex w-36 shrink-0 flex-col gap-1.5 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] p-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      setInspectId(artifact.id);
                    }}
                    className="relative aspect-square w-full overflow-hidden border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] cursor-pointer hover:brightness-95"
                    aria-label={`Inspect ${title}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={title}
                      className="h-full w-full object-contain"
                    />
                  </button>

                  <span className="font-mono-ui font-bold truncate text-[12px] text-[var(--dz-text-main)]">
                    {title}
                  </span>

                  {pinned ? (
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-ui font-bold text-[11px] border border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-1.5 py-0.5 leading-none">
                        ON BOARD
                      </span>
                      <ChunkyButton
                        size="sm"
                        variant="default"
                        onClick={() => handleUnpinArtifact(artifact)}
                        className="px-2 py-1 text-[11px] min-h-[28px]"
                      >
                        UNPIN
                      </ChunkyButton>
                    </div>
                  ) : (
                    <ChunkyButton
                      size="sm"
                      variant="ok"
                      silent
                      onClick={() => handlePinArtifact(artifact)}
                      className="w-full min-h-[28px] py-1 text-[12px]"
                    >
                      PIN
                    </ChunkyButton>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Memory Inspect Modal */}
      <BoardInspectModal
        artifact={inspectedArtifact}
        onClose={() => setInspectId(null)}
        onTilt={handleTiltArtifact}
        onResize={handleResizeArtifact}
        onTogglePin={(item) =>
          item.pinnedOnBoard === true
            ? handleUnpinArtifact(item)
            : handlePinArtifact(item)
        }
        onDelete={(id) => localAdapter.deleteArtifact(id)}
      />
    </div>
  );
}
