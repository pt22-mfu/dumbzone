"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChunkyButton } from "@/components/retro/ChunkyButton";
import {
  generateLazyRoomLayout,
  LAZY_GAME_QUIPS,
  LAZY_ROOM_PRESETS,
  type LazyHazardKind,
  type LazyRoomId,
  type LazyTargetDef,
  type PlacedHazard,
  type PlacedTarget,
} from "@/config/games/lazyGame";
import { audioManager } from "@/lib/audio/audioManager";

export const LAZY_CANVAS_WIDTH = 800;
export const LAZY_CANVAS_HEIGHT = 560;

const ANCHOR_X = 400;
const ANCHOR_Y = 488;

export interface LazyGameCanvasProps {
  roomId: LazyRoomId;
  runSeed: number;
  hearts: number;
  grabbedCount: number;
  disabled?: boolean;
  onTargetGrabbed: (item: LazyTargetDef) => void;
  onHazardHit: (hazard: LazyHazardKind) => void;
  onRetryRun: () => void;
}

interface HandState {
  phase: "idle" | "extending" | "hitstop" | "retracting";
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  maxDist: number;
  hitStopTimer: number;
  attachedTarget: PlacedTarget | null;
}

interface FloatingBanner {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
}

interface SlapBurst {
  x: number;
  y: number;
  life: number;
}

interface ConfettiBit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

const CONFETTI_COLORS = ["#7AE582", "#F26430", "#F4C430", "#4B9CD3", "#FFFDF5"];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function LazyGameCanvas({
  roomId,
  runSeed,
  hearts,
  grabbedCount,
  disabled = false,
  onTargetGrabbed,
  onHazardHit,
  onRetryRun,
}: LazyGameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    roomId,
    hearts,
    grabbedCount,
    disabled,
    onTargetGrabbed,
    onHazardHit,
  });

  useEffect(() => {
    propsRef.current = {
      roomId,
      hearts,
      grabbedCount,
      disabled,
      onTargetGrabbed,
      onHazardHit,
    };
  }, [roomId, hearts, grabbedCount, disabled, onTargetGrabbed, onHazardHit]);

  const layoutRef = useRef<{ targets: PlacedTarget[]; hazards: PlacedHazard[] }>(
    generateLazyRoomLayout(roomId, runSeed)
  );

  const handRef = useRef<HandState>({
    phase: "idle",
    x: ANCHOR_X,
    y: ANCHOR_Y,
    dirX: 0,
    dirY: -1,
    maxDist: 300,
    hitStopTimer: 0,
    attachedTarget: null,
  });

  const aimRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    pullDx: number;
    pullDy: number;
    lastStretchAudioAt: number;
  }>({
    active: false,
    pointerId: null,
    startX: ANCHOR_X,
    startY: ANCHOR_Y,
    pullDx: 0,
    pullDy: 0,
    lastStretchAudioAt: 0,
  });

  const bannersRef = useRef<FloatingBanner[]>([]);
  const slapRef = useRef<SlapBurst | null>(null);
  const confettiRef = useRef<ConfettiBit[]>([]);
  const prevGrabbedRef = useRef(0);
  const hasLaunchedRef = useRef(false);
  const misTapTimerRef = useRef<number | null>(null);

  const [showFirstShotHints, setShowFirstShotHints] = useState(true);
  const [misTapHint, setMisTapHint] = useState(false);

  const triggerMisTapHint = useCallback(() => {
    setMisTapHint(true);
    if (misTapTimerRef.current !== null) {
      window.clearTimeout(misTapTimerRef.current);
    }
    misTapTimerRef.current = window.setTimeout(() => {
      setMisTapHint(false);
      misTapTimerRef.current = null;
    }, 1600);
  }, []);

  useEffect(() => {
    return () => {
      if (misTapTimerRef.current !== null) {
        window.clearTimeout(misTapTimerRef.current);
      }
    };
  }, []);

  // Reset room table layout whenever roomId or runSeed changes
  useEffect(() => {
    layoutRef.current = generateLazyRoomLayout(roomId, runSeed);
    handRef.current = {
      phase: "idle",
      x: ANCHOR_X,
      y: ANCHOR_Y,
      dirX: 0,
      dirY: -1,
      maxDist: 300,
      hitStopTimer: 0,
      attachedTarget: null,
    };
    aimRef.current.active = false;
    aimRef.current.pointerId = null;
    aimRef.current.pullDx = 0;
    aimRef.current.pullDy = 0;
    bannersRef.current = [];
    slapRef.current = null;
    confettiRef.current = [];
    prevGrabbedRef.current = 0;
  }, [roomId, runSeed]);

  // Trigger confetti burst when reaching 5/5 items
  useEffect(() => {
    if (grabbedCount >= 5 && prevGrabbedRef.current < 5) {
      const bits: ConfettiBit[] = [];
      for (let i = 0; i < 24; i++) {
        const angle = -Math.PI * (0.05 + Math.random() * 0.9);
        const spd = 120 + Math.random() * 210;
        bits.push({
          x: ANCHOR_X + (Math.random() - 0.5) * 140,
          y: 260,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 40,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          size: 7 + (i % 3) * 2,
          life: 1.3,
        });
      }
      confettiRef.current = bits;
    }
    prevGrabbedRef.current = grabbedCount;
  }, [grabbedCount]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBanner = (text: string, color: string, x: number, y: number) => {
      bannersRef.current.push({
        text,
        color,
        x: clamp(x, 150, 650),
        y: clamp(y, 55, 420),
        life: 1.05,
      });
    };

    const stepPhysics = (dt: number) => {
      const { onTargetGrabbed: cbGrab, onHazardHit: cbHazard } = propsRef.current;
      const layout = layoutRef.current;
      const hand = handRef.current;

      // Update hazards (e.g. angry cat cooldown)
      for (const h of layout.hazards) {
        if (h.awakeTimer > 0) {
          h.awakeTimer = Math.max(0, h.awakeTimer - dt);
        }
      }

      // Update floating banners & bursts
      if (bannersRef.current.length > 0) {
        bannersRef.current = bannersRef.current
          .map((b) => ({ ...b, y: b.y - 22 * dt, life: b.life - dt }))
          .filter((b) => b.life > 0);
      }
      if (slapRef.current) {
        slapRef.current.life -= dt;
        if (slapRef.current.life <= 0) slapRef.current = null;
      }
      if (confettiRef.current.length > 0) {
        confettiRef.current = confettiRef.current
          .map((c) => ({
            ...c,
            x: c.x + c.vx * dt,
            y: c.y + c.vy * dt,
            vy: c.vy + 420 * dt,
            life: c.life - dt,
          }))
          .filter((c) => c.life > 0);
      }

      if (hand.phase === "hitstop") {
        hand.hitStopTimer -= dt;
        if (hand.hitStopTimer <= 0) {
          hand.phase = "retracting";
        }
        return;
      }

      if (hand.phase === "extending") {
        const extendSpeed = 980;
        hand.x += hand.dirX * extendSpeed * dt;
        hand.y += hand.dirY * extendSpeed * dt;

        // 1. Check Target Hit
        for (const t of layout.targets) {
          if (t.grabbed) continue;
          const dist = Math.hypot(hand.x - t.x, hand.y - t.y);
          if (dist <= t.def.radius + 18) {
            hand.attachedTarget = t;
            hand.phase = "hitstop";
            hand.hitStopTimer = 0.085;
            slapRef.current = { x: t.x, y: t.y, life: 0.28 };
            audioManager.playSlap();
            return;
          }
        }

        // 2. Check Hazard Hit
        for (const h of layout.hazards) {
          if (h.def.id !== "cat" && h.triggered) continue;
          if (h.def.id === "cat" && h.awakeTimer > 0.2) continue;

          const dist = Math.hypot(hand.x - h.x, hand.y - h.y);
          if (dist <= h.def.radius + 16) {
            if (h.def.id === "cat") {
              h.awakeTimer = 1.6;
              audioManager.playCatHiss();
            } else {
              h.triggered = true;
              audioManager.playSpill();
            }
            slapRef.current = { x: h.x, y: h.y, life: 0.28 };
            spawnBanner(
              LAZY_GAME_QUIPS.hazard[h.def.id],
              "#E04F4F",
              h.x,
              h.y - 28
            );
            hand.phase = "retracting";
            cbHazard(h.def.id);
            return;
          }
        }

        // 3. Check Max Reach or Arena Walls
        const reachedDist = Math.hypot(hand.x - ANCHOR_X, hand.y - ANCHOR_Y);
        if (
          reachedDist >= hand.maxDist ||
          hand.x < 34 ||
          hand.x > LAZY_CANVAS_WIDTH - 34 ||
          hand.y < 34
        ) {
          spawnBanner(
            pickRandom(LAZY_GAME_QUIPS.miss),
            "#5C584D",
            hand.x,
            hand.y - 22
          );
          hand.phase = "retracting";
        }
        return;
      }

      if (hand.phase === "retracting") {
        const dx = ANCHOR_X - hand.x;
        const dy = ANCHOR_Y - hand.y;
        const dist = Math.hypot(dx, dy);
        const weight = hand.attachedTarget?.def.weight ?? 0.9;
        const retractSpeed = 780 / weight;

        if (dist <= retractSpeed * dt + 8) {
          hand.x = ANCHOR_X;
          hand.y = ANCHOR_Y;
          hand.phase = "idle";

          if (hand.attachedTarget) {
            const grabbed = hand.attachedTarget;
            grabbed.grabbed = true;
            hand.attachedTarget = null;
            audioManager.playReelIn();
            spawnBanner(
              pickRandom(LAZY_GAME_QUIPS.grab),
              "#4CAF50",
              ANCHOR_X,
              ANCHOR_Y - 58
            );
            cbGrab(grabbed.def);
          }
        } else {
          hand.x += (dx / dist) * retractSpeed * dt;
          hand.y += (dy / dist) * retractSpeed * dt;
          if (hand.attachedTarget) {
            hand.attachedTarget.x = hand.x;
            hand.attachedTarget.y = hand.y;
          }
        }
      }
    };

    const drawScene = (ctx: CanvasRenderingContext2D) => {
      const { roomId: currentRoom } = propsRef.current;
      const preset = LAZY_ROOM_PRESETS[currentRoom];
      const layout = layoutRef.current;
      const hand = handRef.current;
      const aim = aimRef.current;

      ctx.clearRect(0, 0, LAZY_CANVAS_WIDTH, LAZY_CANVAS_HEIGHT);

      // 1. Living Room Floor + Subtle Plank Lines
      ctx.fillStyle = preset.floorFill;
      ctx.fillRect(0, 0, LAZY_CANVAS_WIDTH, LAZY_CANVAS_HEIGHT);

      ctx.strokeStyle = "rgba(31, 31, 31, 0.1)";
      ctx.lineWidth = 2;
      for (let y = 44; y < LAZY_CANVAS_HEIGHT; y += 56) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LAZY_CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // 2. Chunky Retro Coffee Table (x=108..692, y=44..342)
      ctx.fillStyle = "#1F1F1F";
      ctx.fillRect(116, 52, 584, 298);
      ctx.fillStyle = preset.tableFill;
      ctx.fillRect(108, 44, 584, 298);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.strokeRect(108, 44, 584, 298);

      // Inner table bezel trim
      ctx.strokeStyle = "rgba(255, 253, 245, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(120, 56, 560, 274);

      // 3. Hazards on Table (drawn before ungrabbed targets if triggered spill)
      for (const h of layout.hazards) {
        drawHazard(ctx, h);
      }

      // 4. Target Items on Table (skip attached item so it renders on the palm)
      for (const t of layout.targets) {
        if (t.grabbed) continue;
        if (hand.attachedTarget?.uid === t.uid) continue;
        drawTargetItem(ctx, t.def, t.x, t.y);
      }

      // 5. Cozy Foreground Couch Edge
      ctx.fillStyle = "#1F1F1F";
      ctx.fillRect(56, 456, 696, 108);
      ctx.fillStyle = preset.couchFill;
      ctx.fillRect(52, 462, 696, 104);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.strokeRect(52, 462, 696, 104);
      // Cushion seam lines
      ctx.beginPath();
      ctx.moveTo(280, 462);
      ctx.lineTo(280, 560);
      ctx.moveTo(520, 462);
      ctx.lineTo(520, 560);
      ctx.stroke();

      // 6. Dotted Direction/Power Aim Guide (short, no cheat line)
      let palmX = hand.x;
      let palmY = hand.y;

      if (aim.active && hand.phase === "idle") {
        palmX = ANCHOR_X + aim.pullDx * 0.28;
        palmY = ANCHOR_Y + aim.pullDy * 0.28;

        if (aim.pullDy >= 14) {
          const aimX = -aim.pullDx;
          const aimY = -Math.max(22, aim.pullDy);
          const len = Math.hypot(aimX, aimY);
          const nx = aimX / Math.max(1, len);
          const ny = aimY / Math.max(1, len);
          const power = clamp(
            (Math.hypot(aim.pullDx, aim.pullDy) - 14) / 96,
            0.18,
            1
          );
          const guideLen = 44 + power * 64;
          const tipX = ANCHOR_X + nx * guideLen;
          const tipY = ANCHOR_Y + ny * guideLen;

          ctx.save();
          ctx.strokeStyle = "#7AE582";
          ctx.lineWidth = 5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(ANCHOR_X, ANCHOR_Y - 12);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = "#7AE582";
          ctx.strokeStyle = "#1F1F1F";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7. Elastic Rubber Sticky-Hand Stem
      const stemDist = Math.hypot(palmX - ANCHOR_X, palmY - ANCHOR_Y);
      if (stemDist > 4) {
        ctx.save();
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ANCHOR_X, ANCHOR_Y);
        ctx.lineTo(palmX, palmY);
        ctx.stroke();

        ctx.strokeStyle = "#7AE582";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ANCHOR_X, ANCHOR_Y);
        ctx.lineTo(palmX, palmY);
        ctx.stroke();
        ctx.restore();
      }

      // Player's resting hand on couch
      ctx.fillStyle = "#F5D0A9";
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ANCHOR_X, ANCHOR_Y + 12, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Attached Target Item carried on sticky palm
      if (hand.attachedTarget) {
        drawTargetItem(
          ctx,
          hand.attachedTarget.def,
          palmX,
          palmY - 6
        );
      }

      // Sticky Hand Neon-Lime Palm
      drawStickyPalm(ctx, palmX, palmY);

      // 8. SLAP! Comic Burst
      if (slapRef.current) {
        const s = slapRef.current;
        ctx.save();
        ctx.fillStyle = "#F4C430";
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const r = i % 2 === 0 ? 34 : 18;
          const a = (i / 12) * Math.PI * 2;
          const px = s.x + Math.cos(a) * r;
          const py = s.y + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#1F1F1F";
        ctx.font = "bold 14px monospace";
        ctx.textAlign = "center";
        ctx.fillText("SLAP!", s.x, s.y + 5);
        ctx.restore();
      }

      // 9. Pixel Confetti
      for (const c of confettiRef.current) {
        ctx.fillStyle = c.color;
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 1.5;
        ctx.fillRect(c.x, c.y, c.size, c.size);
        ctx.strokeRect(c.x, c.y, c.size, c.size);
      }

      // 10. Floating Quip Banners
      for (const b of bannersRef.current) {
        ctx.save();
        ctx.font = "bold 17px monospace";
        ctx.textAlign = "center";
        const w = ctx.measureText(b.text).width + 22;
        const h = 30;
        ctx.fillStyle = "#1F1F1F";
        ctx.fillRect(b.x - w / 2 + 3, b.y - h / 2 + 3, w, h);
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - w / 2, b.y - h / 2, w, h);
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x - w / 2, b.y - h / 2, w, h);
        ctx.fillStyle = "#FFFDF5";
        ctx.fillText(b.text, b.x, b.y + 6);
        ctx.restore();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepPhysics(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) drawScene(ctx);

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const getLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * LAZY_CANVAS_WIDTH,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * LAZY_CANVAS_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      propsRef.current.disabled ||
      propsRef.current.hearts <= 0 ||
      propsRef.current.grabbedCount >= 5
    ) {
      return;
    }
    if (handRef.current.phase !== "idle") return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (aimRef.current.active) return;

    const pt = getLogicalCoords(e);
    const distToAnchor = Math.hypot(pt.x - ANCHOR_X, pt.y - ANCHOR_Y);
    if (distToAnchor > 150 && pt.y < 380) {
      triggerMisTapHint();
      return;
    }

    e.preventDefault();
    try {
      canvasRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }

    aimRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      pullDx: 0,
      pullDy: 0,
      lastStretchAudioAt: 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimRef.current.active || aimRef.current.pointerId !== e.pointerId) {
      return;
    }
    e.preventDefault();
    const pt = getLogicalCoords(e);
    const dx = clamp(pt.x - aimRef.current.startX, -155, 155);
    const dy = clamp(pt.y - aimRef.current.startY, 0, 120);
    aimRef.current.pullDx = dx;
    aimRef.current.pullDy = dy;

    if (dy > 8) {
      setShowFirstShotHints(false);
      if (misTapHint) {
        setMisTapHint(false);
      }
    }

    const now = performance.now();
    if (dy > 20 && now - aimRef.current.lastStretchAudioAt > 150) {
      aimRef.current.lastStretchAudioAt = now;
      audioManager.playStretch();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimRef.current.active || aimRef.current.pointerId !== e.pointerId) {
      return;
    }

    try {
      if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
        canvasRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const { pullDx, pullDy } = aimRef.current;
    aimRef.current.active = false;
    aimRef.current.pointerId = null;
    aimRef.current.pullDx = 0;
    aimRef.current.pullDy = 0;

    if (
      propsRef.current.disabled ||
      propsRef.current.hearts <= 0 ||
      handRef.current.phase !== "idle"
    ) {
      return;
    }

    if (pullDy < 16) {
      triggerMisTapHint();
      return;
    }

    hasLaunchedRef.current = true;
    setShowFirstShotHints(false);
    setMisTapHint(false);

    const aimX = -pullDx;
    const aimY = -Math.max(22, pullDy);
    const len = Math.hypot(aimX, aimY);
    const nx = aimX / Math.max(1, len);
    const ny = aimY / Math.max(1, len);
    const power = clamp((Math.hypot(pullDx, pullDy) - 16) / 96, 0.16, 1);

    handRef.current = {
      phase: "extending",
      x: ANCHOR_X,
      y: ANCHOR_Y,
      dirX: nx,
      dirY: ny,
      maxDist: 235 + power * 235,
      hitStopTimer: 0,
      attachedTarget: null,
    };

    audioManager.playThrow();
  };

  return (
    <div
      style={{
        borderRadius: "var(--dz-radius-window)",
        boxShadow: "var(--dz-shadow-hard-sm)",
      }}
      className="dz-canvas-touch relative mx-auto w-full aspect-[10/7] overflow-hidden border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)]"
    >
      <canvas
        ref={canvasRef}
        width={LAZY_CANVAS_WIDTH}
        height={LAZY_CANVAS_HEIGHT}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="dz-canvas-touch block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="The Lazy Game playfield — pull back the sticky hand and release"
      />

      {/* First-Shot Lightweight Floating Pop-Up Hints (no static box/modal) */}
      {showFirstShotHints && hearts > 0 && grabbedCount === 0 && (
        <>
          <div className="pointer-events-none absolute top-[6%] left-1/2 z-10 -translate-x-1/2">
            <span
              style={{
                borderRadius: "var(--dz-radius-btn)",
                boxShadow: "2px 2px 0px #1F1F1F",
              }}
              className="font-mono-ui font-bold inline-block whitespace-nowrap border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2.5 py-1 text-[11px] sm:text-[13px] leading-none text-[var(--dz-text-main)]"
            >
              GRAB 5 · DON&apos;T SPILL
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-[22%] left-1/2 z-10 -translate-x-1/2">
            <span
              style={{
                borderRadius: "var(--dz-radius-btn)",
                boxShadow: "2px 2px 0px #1F1F1F",
              }}
              className="dz-bob font-mono-ui font-bold inline-block whitespace-nowrap border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] px-2.5 py-1 text-[12px] sm:text-[13px] leading-none text-[var(--dz-text-main)]"
            >
              PULL BACK ↓ &amp; LET GO
            </span>
          </div>
        </>
      )}

      {/* Mis-Tap / Direct-Click Fallback Floating Bubble */}
      {misTapHint && hearts > 0 && grabbedCount < 5 && (
        <div className="pointer-events-none absolute bottom-[23%] left-1/2 z-10 -translate-x-1/2">
          <span
            style={{
              borderRadius: "var(--dz-radius-btn)",
              boxShadow: "2px 2px 0px #1F1F1F",
            }}
            className="font-hand inline-block whitespace-nowrap border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)] px-3 py-1 text-base sm:text-lg leading-none text-[var(--dz-text-main)]"
          >
            Drag backward from the hand! ↓
          </span>
        </div>
      )}

      {/* Run Over (0 Hearts) Overlay */}
      {hearts <= 0 && (
        <div className="dz-dither-backdrop absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            style={{
              borderRadius: "var(--dz-radius-window)",
              boxShadow: "var(--dz-shadow-hard)",
            }}
            className="dz-bevel-panel flex max-w-sm flex-col items-center gap-3 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-5 text-center"
          >
            <p className="font-hand text-2xl leading-snug text-[var(--dz-text-main)]">
              Ugh, fine... I have to stand up.
            </p>
            <ChunkyButton size="md" variant="primary" onClick={onRetryRun}>
              TRY AGAIN
            </ChunkyButton>
          </div>
        </div>
      )}

      {/* Haul Complete Inline Banner */}
      {grabbedCount >= 5 && hearts > 0 && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2">
          <span
            style={{ boxShadow: "var(--dz-shadow-hard-sm)" }}
            className="font-mono-ui font-bold text-sm border-2 border-[var(--dz-border)] bg-[var(--dz-accent-ok)] px-3 py-1 text-[var(--dz-text-on-dark)] dz-text-shadow"
          >
            ZERO STEPS TAKEN!
          </span>
        </div>
      )}
    </div>
  );
}

function drawStickyPalm(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#7AE582";
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 2.8;

  // Fingers
  for (const [fx, fy] of [
    [-9, -15],
    [-3, -18],
    [4, -17],
    [11, -12],
    [-14, -4],
  ]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Main sticky palm
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gloss dot
  ctx.fillStyle = "#FFFDF5";
  ctx.beginPath();
  ctx.arc(-4, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTargetItem(
  ctx: CanvasRenderingContext2D,
  def: LazyTargetDef,
  x: number,
  y: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle collectible ring + hard shadow
  ctx.fillStyle = "rgba(255, 253, 245, 0.36)";
  ctx.beginPath();
  ctx.arc(0, 0, def.radius + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1F1F1F";
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 2.5;

  if (def.id === "tv-remote") {
    ctx.fillRect(-10, -20, 24, 44);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-12, -22, 24, 44);
    ctx.strokeRect(-12, -22, 24, 44);
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(0, -14, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFDF5";
    ctx.fillRect(-7, -5, 5, 5);
    ctx.fillRect(2, -5, 5, 5);
    ctx.fillRect(-7, 4, 5, 5);
    ctx.fillRect(2, 4, 5, 5);
    ctx.fillRect(-7, 13, 14, 4);
  } else if (def.id === "chip-bag") {
    ctx.fillRect(-15, -19, 34, 42);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-17, -21, 34, 42);
    ctx.strokeRect(-17, -21, 34, 42);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(-17, -8, 34, 16);
    ctx.strokeRect(-17, -8, 34, 16);
  } else if (def.id === "flip-phone") {
    ctx.fillRect(-10, -18, 24, 40);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-12, -20, 24, 40);
    ctx.strokeRect(-12, -20, 24, 40);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(-8, -16, 16, 14);
    ctx.strokeRect(-8, -16, 16, 14);
    ctx.fillStyle = "#FFFDF5";
    ctx.fillRect(-8, 3, 16, 12);
    ctx.strokeRect(-8, 3, 16, 12);
  } else if (def.id === "pocket-console") {
    ctx.fillRect(-14, -18, 32, 40);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-16, -20, 32, 40);
    ctx.strokeRect(-16, -20, 32, 40);
    ctx.fillStyle = "#C6CFA6";
    ctx.fillRect(-11, -15, 22, 16);
    ctx.strokeRect(-11, -15, 22, 16);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(-10, 6, 8, 8);
    ctx.beginPath();
    ctx.arc(8, 10, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === "soda-can") {
    ctx.fillRect(-11, -17, 26, 38);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-13, -19, 26, 38);
    ctx.strokeRect(-13, -19, 26, 38);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(-13, -19, 26, 7);
    ctx.strokeRect(-13, -19, 26, 7);
    ctx.fillRect(-8, -3, 16, 10);
  } else {
    // Cassette tape
    ctx.fillRect(-18, -12, 40, 28);
    ctx.fillStyle = def.primaryColor;
    ctx.fillRect(-20, -14, 40, 28);
    ctx.strokeRect(-20, -14, 40, 28);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(-15, -9, 30, 12);
    ctx.strokeRect(-15, -9, 30, 12);
    ctx.fillStyle = "#1F1F1F";
    ctx.beginPath();
    ctx.arc(-6, -3, 3, 0, Math.PI * 2);
    ctx.arc(6, -3, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHazard(ctx: CanvasRenderingContext2D, hazard: PlacedHazard) {
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 2.5;

  if (hazard.def.id === "coffee") {
    if (hazard.triggered) {
      // Spilled puddle + tipped mug
      ctx.fillStyle = "#6F4528";
      ctx.beginPath();
      ctx.ellipse(8, 6, 26, 16, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.rotate(1.2);
      ctx.fillStyle = "#FFFDF5";
      ctx.fillRect(-11, -13, 22, 24);
      ctx.strokeRect(-11, -13, 22, 24);
      ctx.restore();
    } else {
      // Steaming hot coffee mug
      ctx.fillStyle = "#1F1F1F";
      ctx.beginPath();
      ctx.arc(3, 3, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFFDF5";
      ctx.beginPath();
      ctx.arc(16, 0, 7, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6F4528";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Steam squiggles
      ctx.strokeStyle = "#FFFDF5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -20);
      ctx.lineTo(-3, -29);
      ctx.moveTo(5, -20);
      ctx.lineTo(7, -29);
      ctx.stroke();
    }
  } else if (hazard.def.id === "cat") {
    const isAwake = hazard.awakeTimer > 0;
    // Curled cat body
    ctx.fillStyle = "#1F1F1F";
    ctx.beginPath();
    ctx.ellipse(3, 5, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isAwake ? "#F26430" : "#F4C430";
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-2, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(10, -24);
    ctx.lineTo(14, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1F1F1F";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    if (isAwake) {
      ctx.fillText(">_<", 0, 4);
      ctx.fillStyle = "#E04F4F";
      ctx.fillText("HISS!", 0, -28);
    } else {
      ctx.fillText("-_-", 0, 4);
      ctx.fillText("Zzz", 22, -16);
    }
  } else {
    // Stack of CDs
    if (hazard.triggered) {
      for (const [dx, dy] of [
        [-16, -6],
        [14, -10],
        [2, 12],
      ]) {
        ctx.fillStyle = "#4B9CD3";
        ctx.beginPath();
        ctx.arc(dx, dy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFFDF5";
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      for (const dy of [6, 0, -6]) {
        ctx.fillStyle = dy === -6 ? "#4B9CD3" : "#C6CFA6";
        ctx.beginPath();
        ctx.arc(0, dy, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#FFFDF5";
      ctx.beginPath();
      ctx.arc(0, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
