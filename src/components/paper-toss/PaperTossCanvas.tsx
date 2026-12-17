"use client";

import React, { useEffect, useRef } from "react";
import {
  DISTANCE_PRESETS,
  type PaperTossDistanceId,
  PAPER_TOSS_QUIPS,
} from "@/config/games/paperToss";
import { audioManager } from "@/lib/audio/audioManager";

export const PAPER_TOSS_WIDTH = 800;
export const PAPER_TOSS_HEIGHT = 560;

export interface PaperTossCanvasProps {
  distanceId: PaperTossDistanceId;
  wind: number;
  disabled?: boolean;
  onBasket: () => void;
  onMiss: () => void;
}

interface BallState {
  phase: "ready" | "flying" | "settled";
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  spinVel: number;
  inBin: boolean;
  bonked: boolean;
  floorBounces: number;
  flightTime: number;
  settleTimer: number;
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

interface FloatingQuip {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
}

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

const CONFETTI_COLORS = ["#F26430", "#4CAF50", "#F4C430", "#4B9CD3", "#2EC4B6"];
const BIN_HEIGHT = 112;
const BIN_RIM_RADIUS = 56;
const BALL_RADIUS = 25;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function projectPoint(wx: number, wy: number, wz: number) {
  const scale = 1 - wz * 0.48;
  const floorY = 492 - wz * 202;
  return {
    sx: 400 + wx * scale,
    sy: floorY - wy * scale,
    floorSy: floorY,
    scale,
  };
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function PaperTossCanvas({
  distanceId,
  wind,
  disabled = false,
  onBasket,
  onMiss,
}: PaperTossCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    distanceId,
    wind,
    disabled,
    onBasket,
    onMiss,
  });

  useEffect(() => {
    propsRef.current = { distanceId, wind, disabled, onBasket, onMiss };
  }, [distanceId, wind, disabled, onBasket, onMiss]);

  const ballRef = useRef<BallState>({
    phase: "ready",
    wx: 0,
    wy: 22,
    wz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    spinVel: 0,
    inBin: false,
    bonked: false,
    floorBounces: 0,
    flightTime: 0,
    settleTimer: 0,
  });

  const aimRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    samples: PointerSample[];
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    samples: [],
  });

  const confettiRef = useRef<ConfettiBit[]>([]);
  const quipRef = useRef<FloatingQuip | null>(null);
  const fanAngleRef = useRef(0);
  const streaksRef = useRef<WindStreak[]>(
    Array.from({ length: 7 }, (_, i) => ({
      x: 110 + i * 95,
      y: 120 + (i % 4) * 58,
      len: 28 + (i % 3) * 14,
    }))
  );

  // Reset ball cleanly when switching distance mode
  useEffect(() => {
    ballRef.current = {
      phase: "ready",
      wx: 0,
      wy: 22,
      wz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      spinVel: 0,
      inBin: false,
      bonked: false,
      floorBounces: 0,
      flightTime: 0,
      settleTimer: 0,
    };
    aimRef.current.active = false;
    aimRef.current.pointerId = null;
  }, [distanceId]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const resetBall = () => {
      ballRef.current = {
        phase: "ready",
        wx: 0,
        wy: 22,
        wz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        spinVel: 0,
        inBin: false,
        bonked: false,
        floorBounces: 0,
        flightTime: 0,
        settleTimer: 0,
      };
    };

    const spawnConfetti = (cx: number, cy: number) => {
      const bits: ConfettiBit[] = [];
      for (let i = 0; i < 18; i++) {
        const angle = -Math.PI * (0.1 + Math.random() * 0.8);
        const spd = 90 + Math.random() * 190;
        bits.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * spd + (Math.random() - 0.5) * 60,
          vy: Math.sin(angle) * spd - 40,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          size: 6 + (i % 3) * 2,
          life: 0.9,
        });
      }
      confettiRef.current = bits;
    };

    const stepPhysics = (dt: number) => {
      const { distanceId: dId, wind: currentWind, onBasket: cbBasket, onMiss: cbMiss } =
        propsRef.current;
      const preset = DISTANCE_PRESETS[dId];
      const b = ballRef.current;

      // Spin fan blades & drift wind streaks
      const absWind = Math.abs(currentWind);
      fanAngleRef.current += dt * (2.2 + absWind * 3.4);

      if (absWind > 0.15) {
        const dir = Math.sign(currentWind);
        for (const s of streaksRef.current) {
          s.x += dir * (70 + absWind * 58) * dt;
          if (dir > 0 && s.x > 760) s.x = 40;
          if (dir < 0 && s.x < 40) s.x = 760;
        }
      }

      // Update confetti
      if (confettiRef.current.length > 0) {
        confettiRef.current = confettiRef.current
          .map((c) => ({
            ...c,
            x: c.x + c.vx * dt,
            y: c.y + c.vy * dt,
            vy: c.vy + 460 * dt,
            life: c.life - dt,
          }))
          .filter((c) => c.life > 0);
      }

      if (quipRef.current) {
        quipRef.current = {
          ...quipRef.current,
          y: quipRef.current.y - 24 * dt,
          life: quipRef.current.life - dt,
        };
        if (quipRef.current.life <= 0) {
          quipRef.current = null;
        }
      }

      if (b.phase === "settled") {
        b.settleTimer -= dt;
        if (b.settleTimer <= 0) {
          resetBall();
        }
        return;
      }

      if (b.phase !== "flying") return;

      b.flightTime += dt;
      b.spin += b.spinVel * dt;

      if (b.inBin) {
        // Drop smoothly to bottom of bin
        b.vy -= preset.gravity * dt;
        b.wy += b.vy * dt;
        b.wx += b.vx * dt;
        b.vx *= 0.85;
        b.wx = clamp(b.wx, -BIN_RIM_RADIUS * 0.45, BIN_RIM_RADIUS * 0.45);
        if (b.wy <= 30) {
          b.wy = 30;
          b.phase = "settled";
          b.settleTimer = 0.65;
        }
        return;
      }

      // 2.5D flight physics
      const windAccel = currentWind * 58;
      b.vx += windAccel * dt;
      b.vy -= preset.gravity * dt;

      const prevWy = b.wy;
      b.wx += b.vx * dt;
      b.wy += b.vy * dt;
      b.wz += b.vz * dt;

      // Bin collision check around preset.binDepth
      const depthDiff = Math.abs(b.wz - preset.binDepth);
      if (depthDiff <= 0.065) {
        const distFromCenter = Math.abs(b.wx);
        const crossingRim =
          (prevWy >= BIN_HEIGHT - 12 && b.wy <= BIN_HEIGHT + 16) ||
          Math.abs(b.wy - BIN_HEIGHT) <= 18;

        if (crossingRim && b.vy <= 40) {
          if (distFromCenter <= BIN_RIM_RADIUS - BALL_RADIUS * 0.5) {
            // SWISH / SCORE!
            b.inBin = true;
            b.wz = preset.binDepth;
            b.vy = -220;
            b.vx *= 0.25;
            b.vz = 0;
            const binProj = projectPoint(0, BIN_HEIGHT + 16, preset.binDepth);
            spawnConfetti(binProj.sx, binProj.sy);
            quipRef.current = {
              text: pickRandom(PAPER_TOSS_QUIPS.swish),
              color: "#4CAF50",
              x: binProj.sx,
              y: binProj.sy - 26,
              life: 1.05,
            };
            audioManager.playSwish();
            cbBasket();
            return;
          } else if (
            !b.bonked &&
            distFromCenter <= BIN_RIM_RADIUS + BALL_RADIUS * 0.72
          ) {
            // RIM BONK
            b.bonked = true;
            audioManager.playBonk();
            b.vy = Math.abs(b.vy) * 0.44 + 130;
            const sign = b.wx >= 0 ? 1 : -1;
            if (distFromCenter < BIN_RIM_RADIUS + 4) {
              // Slight chance to tip inward
              b.vx = -sign * 42;
              b.vz *= 0.2;
            } else {
              b.vx = sign * (120 + Math.random() * 60);
              b.vz *= -0.35;
            }
          }
        } else if (
          !b.bonked &&
          b.wy < BIN_HEIGHT - 14 &&
          b.wy > 8 &&
          distFromCenter <= BIN_RIM_RADIUS + BALL_RADIUS * 0.55
        ) {
          // Hit front/side wall of bin
          b.bonked = true;
          audioManager.playBonk();
          b.vz = -Math.abs(b.vz) * 0.42;
          b.vx += (b.wx >= 0 ? 1 : -1) * 90;
        }
      }

      // Floor collision
      if (b.wy <= 16) {
        b.wy = 16;
        if (b.floorBounces === 0) {
          b.floorBounces = 1;
          b.vy = Math.abs(b.vy) * 0.34;
          b.vx *= 0.65;
          b.vz *= 0.5;
          audioManager.playMiss();
          const proj = projectPoint(b.wx, 34, clamp(b.wz, 0, 1));
          quipRef.current = {
            text: pickRandom(PAPER_TOSS_QUIPS.miss),
            color: "#E04F4F",
            x: clamp(proj.sx, 110, 690),
            y: clamp(proj.sy - 20, 80, 440),
            life: 0.95,
          };
          cbMiss();
          if (b.vy < 90) {
            b.phase = "settled";
            b.settleTimer = 0.65;
          }
        } else {
          b.phase = "settled";
          b.settleTimer = 0.6;
        }
      }

      // Out-of-bounds safety reset
      if (b.wz > 1.18 || b.wz < -0.25 || Math.abs(b.wx) > 540 || b.flightTime > 2.3) {
        if (b.floorBounces === 0) {
          audioManager.playMiss();
          quipRef.current = {
            text: pickRandom(PAPER_TOSS_QUIPS.miss),
            color: "#E04F4F",
            x: 400,
            y: 220,
            life: 0.95,
          };
          cbMiss();
        }
        b.phase = "settled";
        b.settleTimer = 0.45;
      }
    };

    const drawScene = (ctx: CanvasRenderingContext2D) => {
      const { distanceId: dId, wind: currentWind } = propsRef.current;
      const preset = DISTANCE_PRESETS[dId];
      const b = ballRef.current;

      ctx.clearRect(0, 0, PAPER_TOSS_WIDTH, PAPER_TOSS_HEIGHT);

      // 1. Flat Retro 2000 Room Wall & Desk Floor (zero gradients)
      ctx.fillStyle = "#FFFDF5";
      ctx.fillRect(0, 0, PAPER_TOSS_WIDTH, 290);

      // Subtle poster/window frame on far wall for room depth
      ctx.fillStyle = "#E8DFC8";
      ctx.fillRect(88, 42, 164, 118);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.strokeRect(88, 42, 164, 118);
      ctx.fillStyle = "#C6CFA6";
      ctx.fillRect(100, 54, 140, 82);
      ctx.strokeRect(100, 54, 140, 82);

      // Baseboard trim
      ctx.fillStyle = "#DFD5BC";
      ctx.fillRect(0, 274, PAPER_TOSS_WIDTH, 16);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 274);
      ctx.lineTo(PAPER_TOSS_WIDTH, 274);
      ctx.moveTo(0, 290);
      ctx.lineTo(PAPER_TOSS_WIDTH, 290);
      ctx.stroke();

      // Floor / Desk surface
      ctx.fillStyle = "#E8DFC8";
      ctx.fillRect(0, 290, PAPER_TOSS_WIDTH, PAPER_TOSS_HEIGHT - 290);

      // Perspective floor planks
      ctx.strokeStyle = "rgba(31, 31, 31, 0.16)";
      ctx.lineWidth = 2;
      for (const offset of [-320, -160, 0, 160, 320]) {
        const farP = projectPoint(offset, 0, 1);
        const nearP = projectPoint(offset, 0, 0);
        ctx.beginPath();
        ctx.moveTo(farP.sx, farP.sy);
        ctx.lineTo(nearP.sx, nearP.sy);
        ctx.stroke();
      }
      // Foreground launch desk strip
      ctx.fillStyle = "#DFD5BC";
      ctx.fillRect(0, 492, PAPER_TOSS_WIDTH, PAPER_TOSS_HEIGHT - 492);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 492);
      ctx.lineTo(PAPER_TOSS_WIDTH, 492);
      ctx.stroke();

      // 2. Animated Wind Streaks
      if (Math.abs(currentWind) > 0.15) {
        ctx.save();
        ctx.strokeStyle = "rgba(59, 91, 138, 0.45)";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        for (const s of streaksRef.current) {
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + s.len * Math.sign(currentWind), s.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Animated 2000s Desk Fan (left when wind >= 0, right when wind < 0)
      drawDeskFan(ctx, currentWind, fanAngleRef.current);

      // 4. Wastebasket Geometry
      const binTop = projectPoint(0, BIN_HEIGHT, preset.binDepth);
      const binBase = projectPoint(0, 0, preset.binDepth);
      const rimRx = BIN_RIM_RADIUS * binTop.scale;
      const rimRy = 14 * binTop.scale;
      const baseRx = (BIN_RIM_RADIUS * 0.74) * binBase.scale;

      // Ground shadow under bin
      ctx.fillStyle = "rgba(31, 31, 31, 0.2)";
      ctx.beginPath();
      ctx.ellipse(binBase.sx, binBase.sy + 4, baseRx * 1.12, rimRy * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back half of bin interior (drawn BEFORE ball)
      ctx.fillStyle = "#2A3E5C";
      ctx.beginPath();
      ctx.ellipse(binTop.sx, binTop.sy, rimRx, rimRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 3;
      ctx.stroke();

      const drawBinFront = () => {
        // Front trapezoid body
        ctx.fillStyle = "#3B5B8A";
        ctx.beginPath();
        ctx.moveTo(binTop.sx - rimRx, binTop.sy);
        ctx.lineTo(binBase.sx - baseRx, binBase.sy);
        ctx.lineTo(binBase.sx + baseRx, binBase.sy);
        ctx.lineTo(binTop.sx + rimRx, binTop.sy);
        ctx.ellipse(binTop.sx, binTop.sy, rimRx, rimRy, 0, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Rib lines
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 2;
        for (const frac of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.moveTo(binTop.sx + rimRx * frac, binTop.sy + rimRy * 0.8);
          ctx.lineTo(binBase.sx + baseRx * frac, binBase.sy - 2);
          ctx.stroke();
        }

        // Front lip arc
        ctx.strokeStyle = "#FFFDF5";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(binTop.sx, binTop.sy, rimRx - 2, rimRy - 1, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();

        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(binTop.sx, binTop.sy, rimRx, rimRy, 0, 0, Math.PI);
        ctx.stroke();
      };

      // Decide draw order so ball drops cleanly inside the bin!
      const ballBehindFront = b.inBin || b.wz > preset.binDepth + 0.015;
      if (!ballBehindFront) {
        drawBinFront();
      }

      // 5. Paper Ball Shadow + Paper Ball
      const ballProj = projectPoint(b.wx, b.wy, clamp(b.wz, 0, 1.1));
      if (!b.inBin) {
        const heightFactor = clamp(1 - b.wy / 320, 0.28, 1);
        const shadowRx = BALL_RADIUS * ballProj.scale * heightFactor;
        const shadowRy = shadowRx * 0.35;
        ctx.fillStyle = "rgba(31, 31, 31, 0.24)";
        ctx.beginPath();
        ctx.ellipse(
          ballProj.sx,
          ballProj.floorSy + 2,
          shadowRx,
          shadowRy,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      drawPaperBall(
        ctx,
        ballProj.sx,
        ballProj.sy,
        BALL_RADIUS * ballProj.scale,
        b.spin
      );

      if (ballBehindFront) {
        drawBinFront();
      }

      // 6. Short Retro Dotted Aim Arrow (NO full trajectory cheat line)
      if (aimRef.current.active && b.phase === "ready") {
        const { startX, startY, currX, currY } = aimRef.current;
        const dx = currX - startX;
        const dy = startY - currY; // upward is positive
        if (dy > 10) {
          const dist = Math.hypot(dx, dy);
          const arrowLen = clamp(dist * 0.55, 28, 92);
          const nx = dx / Math.max(1, dist);
          const ny = -dy / Math.max(1, dist);
          const tipX = ballProj.sx + nx * arrowLen;
          const tipY = ballProj.sy + ny * arrowLen;

          ctx.save();
          ctx.strokeStyle = "#F26430";
          ctx.lineWidth = 4;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.moveTo(ballProj.sx, ballProj.sy - 14);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = "#F26430";
          ctx.strokeStyle = "#1F1F1F";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7. Confetti Burst
      for (const c of confettiRef.current) {
        ctx.fillStyle = c.color;
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 1.5;
        ctx.fillRect(c.x, c.y, c.size, c.size);
        ctx.strokeRect(c.x, c.y, c.size, c.size);
      }

      // 8. Floating Quip Banner
      if (quipRef.current) {
        const q = quipRef.current;
        ctx.save();
        ctx.font = "bold 20px monospace";
        ctx.textAlign = "center";
        const padX = 12;
        const textW = ctx.measureText(q.text).width;
        const boxW = textW + padX * 2;
        const boxH = 32;
        ctx.fillStyle = "#1F1F1F";
        ctx.fillRect(q.x - boxW / 2 + 3, q.y - boxH / 2 + 3, boxW, boxH);
        ctx.fillStyle = q.color;
        ctx.fillRect(q.x - boxW / 2, q.y - boxH / 2, boxW, boxH);
        ctx.strokeStyle = "#1F1F1F";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(q.x - boxW / 2, q.y - boxH / 2, boxW, boxH);
        ctx.fillStyle = "#FFFDF5";
        ctx.fillText(q.text, q.x, q.y + 7);
        ctx.restore();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepPhysics(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        drawScene(ctx);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const getLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = PAPER_TOSS_WIDTH / Math.max(1, rect.width);
    const scaleY = PAPER_TOSS_HEIGHT / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (propsRef.current.disabled) return;
    if (ballRef.current.phase !== "ready") return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (aimRef.current.active) return;

    const pt = getLogicalCoords(e);
    const ballProj = projectPoint(0, 22, 0);
    const distToBall = Math.hypot(pt.x - ballProj.sx, pt.y - ballProj.sy);
    if (distToBall > 140 && pt.y < 340) return;

    e.preventDefault();
    try {
      canvasRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failure
    }

    const now = performance.now();
    aimRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      samples: [{ x: pt.x, y: pt.y, t: now }],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimRef.current.active || aimRef.current.pointerId !== e.pointerId) {
      return;
    }
    e.preventDefault();
    const pt = getLogicalCoords(e);
    const now = performance.now();
    aimRef.current.currX = pt.x;
    aimRef.current.currY = pt.y;
    aimRef.current.samples.push({ x: pt.x, y: pt.y, t: now });
    // Keep last 120ms of pointer samples for flick velocity
    aimRef.current.samples = aimRef.current.samples.filter(
      (s) => now - s.t <= 120
    );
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
      // Ignore release failure
    }

    const pt = getLogicalCoords(e);
    const samples = aimRef.current.samples;
    const { startX, startY } = aimRef.current;
    aimRef.current.active = false;
    aimRef.current.pointerId = null;

    if (ballRef.current.phase !== "ready" || propsRef.current.disabled) return;

    const swipeDx = pt.x - startX;
    const swipeDy = startY - pt.y; // positive = flicked upward
    if (swipeDy < 18) return;

    // Instantaneous release velocity from recent pointer window
    const oldest = samples[0] ?? { x: startX, y: startY, t: performance.now() - 60 };
    const newest = samples[samples.length - 1] ?? { x: pt.x, y: pt.y, t: performance.now() };
    const dtSec = Math.max(0.025, (newest.t - oldest.t) / 1000);
    const instUpSpeed = Math.max(0, (oldest.y - newest.y) / dtSec);
    const instXSpeed = (newest.x - oldest.x) / dtSec;

    const swipeDist = Math.hypot(swipeDx, swipeDy);
    const dragPower = clamp((swipeDist - 24) / 210, 0, 1);
    const flickPower = clamp((instUpSpeed - 180) / 1450, 0, 1);
    const power = clamp(Math.max(dragPower * 0.92, flickPower * 0.95), 0.14, 1);

    const blendedDx = swipeDx * 0.65 + instXSpeed * 0.08 * 0.35;
    const aimRatio = clamp(blendedDx / Math.max(95, swipeDy), -0.95, 0.95);

    ballRef.current = {
      phase: "flying",
      wx: 0,
      wy: 24,
      wz: 0,
      vx: aimRatio * (330 + power * 230),
      vy: 430 + power * 340,
      vz: 0.44 + power * 0.62,
      spin: 0,
      spinVel: (aimRatio >= 0 ? 1 : -1) * (8 + power * 8),
      inBin: false,
      bonked: false,
      floorBounces: 0,
      flightTime: 0,
      settleTimer: 0,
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
        width={PAPER_TOSS_WIDTH}
        height={PAPER_TOSS_HEIGHT}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="dz-canvas-touch block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Paper Toss playfield — flick paper upward into the bin"
      />
    </div>
  );
}

function drawDeskFan(
  ctx: CanvasRenderingContext2D,
  wind: number,
  angle: number
) {
  const onLeft = wind >= 0;
  const cx = onLeft ? 84 : 716;
  const cy = 248;

  ctx.save();
  // Stand base & neck
  ctx.fillStyle = "#5C584D";
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 3;
  ctx.fillRect(cx - 26, cy + 54, 52, 12);
  ctx.strokeRect(cx - 26, cy + 54, 52, 12);
  ctx.fillRect(cx - 7, cy + 32, 14, 24);
  ctx.strokeRect(cx - 7, cy + 32, 14, 24);

  // Fan outer cage
  ctx.fillStyle = "#DFD5BC";
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning blades
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle * (onLeft ? 1 : -1));
  ctx.fillStyle = "#4B9CD3";
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(0, -17, 9, 17, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Fan center cap & grille rings
  ctx.fillStyle = "#F4C430";
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(31, 31, 31, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPaperBall(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  spin: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spin);

  ctx.fillStyle = "#FFFDF5";
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = Math.max(2, r * 0.14);

  // Crumpled 8-sided silhouette
  const offsets = [0.95, 1.06, 0.9, 1.05, 0.92, 1.04, 0.88, 1.02];
  ctx.beginPath();
  for (let i = 0; i < offsets.length; i++) {
    const a = (i / offsets.length) * Math.PI * 2;
    const px = Math.cos(a) * r * offsets[i];
    const py = Math.sin(a) * r * offsets[i];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp crumple crease lines inside
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.2);
  ctx.lineTo(r * 0.15, r * 0.1);
  ctx.lineTo(r * 0.52, -r * 0.35);
  ctx.moveTo(-r * 0.2, r * 0.55);
  ctx.lineTo(r * 0.15, r * 0.1);
  ctx.stroke();

  ctx.restore();
}
