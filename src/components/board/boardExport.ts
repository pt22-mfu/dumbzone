import { clampBoardScale, DEFAULT_BOARD_SCALE } from "@/config/board";
import { ERA_2000_CONFIG } from "@/config/eras/2000";
import { loadImage } from "@/games/coloring/floodFill";
import type { Artifact } from "@/lib/storage/types";

function getCardTitle(artifact: Artifact): string {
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

export async function exportBoardToPng(
  pinnedArtifacts: Artifact[],
  playerName: string
): Promise<string> {
  const width = 1400;
  const height = 920;
  const framePad = 28;
  const corkX = framePad;
  const corkY = framePad;
  const corkW = width - framePad * 2;
  const corkH = height - framePad * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // 1. Chunky Retro Wood Frame
  ctx.fillStyle = "#A47148";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, width - 6, height - 6);

  // 2. Corkboard Fill + Deterministic Flat Texture
  ctx.fillStyle = "#D9C5A0";
  ctx.fillRect(corkX, corkY, corkW, corkH);

  ctx.fillStyle = "rgba(110, 74, 42, 0.2)";
  for (let y = corkY + 10; y < corkY + corkH - 6; y += 18) {
    for (let x = corkX + 10; x < corkX + corkW - 6; x += 22) {
      const offset = ((x + y) % 7) - 3;
      ctx.fillRect(x + offset, y, 2, 2);
    }
  }

  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 4;
  ctx.strokeRect(corkX, corkY, corkW, corkH);

  // 3. Draw Pinned Cards in ascending boardZ order
  const ordered = [...pinnedArtifacts].sort(
    (a, b) => (a.boardZ ?? 1) - (b.boardZ ?? 1)
  );

  for (const artifact of ordered) {
    const src = artifact.pngDataUrl || artifact.imageDataUrl;
    let img: HTMLImageElement | null = null;
    try {
      img = await loadImage(src);
    } catch {
      img = null;
    }

    const bx = artifact.boardX ?? 50;
    const by = artifact.boardY ?? 50;
    const rot = ((artifact.boardRotation ?? 0) * Math.PI) / 180;
    const scale = clampBoardScale(artifact.boardScale ?? DEFAULT_BOARD_SCALE);
    const cx = corkX + (bx / 100) * corkW;
    const cy = corkY + (by / 100) * corkH;

    const isNote = artifact.type === "paper-note";
    const isTicket = artifact.type === "lazy-ticket";
    const cardW = 196;
    const cardH = isNote ? 208 : isTicket ? 214 : 226;
    const imgSize = 172;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Hard offset shadow
    ctx.fillStyle = "#1F1F1F";
    ctx.fillRect(-cardW / 2 + 5, -cardH / 2 + 5, cardW, cardH);

    // Card frame
    ctx.fillStyle = isTicket ? "#F7E8B5" : "#FFFDF5";
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
    ctx.strokeStyle = "#1F1F1F";
    ctx.lineWidth = 3;
    ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);

    // Image inset
    const imgX = -imgSize / 2;
    const imgY = -cardH / 2 + 14;
    if (img) {
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);
    }
    ctx.strokeStyle = "#1F1F1F";
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, imgSize, imgSize);

    // Caption below Polaroid / Ticket
    if (!isNote) {
      ctx.fillStyle = "#1F1F1F";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        (isTicket ? "0 STEPS TROPHY" : getCardTitle(artifact)).toUpperCase(),
        0,
        cardH / 2 - 12
      );
    }

    // Push-pin (coloring), Masking Tape (paper-note), or Sticky-Lime Sticker Tab (lazy-ticket)
    if (isNote) {
      ctx.save();
      ctx.translate(0, -cardH / 2);
      ctx.rotate(-0.05);
      ctx.fillStyle = "#F4C430";
      ctx.fillRect(-34, -9, 68, 18);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 2;
      ctx.strokeRect(-34, -9, 68, 18);
      ctx.restore();
    } else if (isTicket) {
      ctx.save();
      ctx.translate(0, -cardH / 2);
      ctx.rotate(0.04);
      ctx.fillStyle = "#7AE582";
      ctx.fillRect(-36, -9, 72, 18);
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 2;
      ctx.strokeRect(-36, -9, 72, 18);
      ctx.restore();
    } else {
      ctx.fillStyle = "#E04F4F";
      ctx.beginPath();
      ctx.arc(0, -cardH / 2 + 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1F1F1F";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#FFFDF5";
      ctx.beginPath();
      ctx.arc(-3, -cardH / 2 - 1, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // 4. Bottom-right Retro Stamp
  const stampText = `DUMBZONE · ERA 2000 · ${playerName}`;
  ctx.save();
  ctx.font = "bold 16px monospace";
  const textW = ctx.measureText(stampText).width;
  const stampW = textW + 28;
  const stampH = 34;
  const stampX = corkX + corkW - stampW - 18;
  const stampY = corkY + corkH - stampH - 16;

  ctx.fillStyle = "#1F1F1F";
  ctx.fillRect(stampX + 3, stampY + 3, stampW, stampH);
  ctx.fillStyle = "#C6CFA6";
  ctx.fillRect(stampX, stampY, stampW, stampH);
  ctx.strokeStyle = "#1F1F1F";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(stampX, stampY, stampW, stampH);
  ctx.fillStyle = "#1F1F1F";
  ctx.textAlign = "center";
  ctx.fillText(stampText, stampX + stampW / 2, stampY + 22);
  ctx.restore();

  return canvas.toDataURL("image/png");
}
