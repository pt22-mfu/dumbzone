import type { CrayonColor, EraId } from "@/config/eras/types";
import {
  BOARD_SCALE_STEP,
  DEFAULT_BOARD_SCALE,
  MAX_BOARD_ITEMS,
  MAX_BOARD_SCALE,
  MIN_BOARD_SCALE,
} from "@/config/board";

export {
  BOARD_SCALE_STEP,
  DEFAULT_BOARD_SCALE,
  MAX_BOARD_ITEMS,
  MAX_BOARD_SCALE,
  MIN_BOARD_SCALE,
};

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

export type GameType =
  | "coloring"
  | "paper-toss"
  | "lazy-game"
  | "pet"
  | "sticker"
  | "arcade";
export type ArtifactType = "coloring" | "paper-note" | "lazy-ticket";

export interface Artifact {
  id: string;
  eraId: EraId;
  gameType: GameType;
  type?: ArtifactType;
  title?: string;
  sketchId: string;
  imageDataUrl: string;
  pngDataUrl?: string;
  noteText?: string;
  metaLabel?: string;
  boardX?: number;
  boardY?: number;
  boardRotation?: number;
  boardScale?: number;
  boardZ?: number;
  pinnedOnBoard?: boolean;
  strokeEvents: StrokeEvent[];
  stats: ArtifactStats;
  createdAt: string;
}

export type BoardArtifactPatch = Partial<
  Pick<
    Artifact,
    | "boardX"
    | "boardY"
    | "boardRotation"
    | "boardScale"
    | "boardZ"
    | "pinnedOnBoard"
  >
>;

export interface PaperTossStats {
  bestStreak: number;
  totalBaskets: number;
  papersEarned: number;
  papersPinned: number;
}

export interface LazyGameStats {
  completedHauls: number;
  totalItemsGrabbed: number;
  cleanSweeps: number;
  ticketsPinned: number;
}

export interface UnlockedCosmetics {
  bonusCrayonColors: CrayonColor[];
}

export interface StorageAdapter {
  getArtifacts(): Artifact[];
  getArtifactById(id: string): Artifact | undefined;
  saveArtifact(artifact: Artifact): Artifact[];
  updateArtifact(id: string, patch: BoardArtifactPatch): Artifact[];
  batchUpdateArtifacts(
    updates: Array<{ id: string; patch: BoardArtifactPatch }>
  ): Artifact[];
  deleteArtifact(id: string): Artifact[];
  getUnlockedCosmetics(): UnlockedCosmetics;
  unlockBonusCrayonColor(color: CrayonColor): UnlockedCosmetics;
  getPaperTossStats(): PaperTossStats;
  updatePaperTossStats(
    updater: (prev: PaperTossStats) => PaperTossStats
  ): PaperTossStats;
  getLazyGameStats(): LazyGameStats;
  updateLazyGameStats(
    updater: (prev: LazyGameStats) => LazyGameStats
  ): LazyGameStats;
  subscribe?(listener: () => void): () => void;
}
