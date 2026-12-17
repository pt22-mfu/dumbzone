import type { CrayonColor, EraId } from "@/config/eras/types";

export type BrushTool = "brush" | "eraser";

export type StrokeEvent =
  | {
      type: "stroke";
      tool: BrushTool;
      color: string;
      size: number;
      points: [number, number][];
    }
  | {
      type: "fill";
      color: string;
      x: number;
      y: number;
    }
  | {
      type: "clear";
    };

export interface ArtifactStats {
  strokeCount: number;
  undoCount: number;
  durationSec: number;
}

export type GameType = "coloring" | "pet" | "sticker" | "arcade";

export interface Artifact {
  id: string;
  eraId: EraId;
  gameType: GameType;
  sketchId: string;
  imageDataUrl: string;
  strokeEvents: StrokeEvent[];
  stats: ArtifactStats;
  createdAt: string;
}

export interface UnlockedCosmetics {
  bonusCrayonColors: CrayonColor[];
}

export interface StorageAdapter {
  getArtifacts(): Artifact[];
  getArtifactById(id: string): Artifact | undefined;
  saveArtifact(artifact: Artifact): Artifact[];
  deleteArtifact(id: string): Artifact[];
  getUnlockedCosmetics(): UnlockedCosmetics;
  unlockBonusCrayonColor(color: CrayonColor): UnlockedCosmetics;
  subscribe?(listener: () => void): () => void;
}
