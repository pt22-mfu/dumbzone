import { clampBoardScale } from "@/config/board";
import type { CrayonColor } from "@/config/eras/types";
import type {
  Artifact,
  BoardArtifactPatch,
  LazyGameStats,
  PaperTossStats,
  StorageAdapter,
  UnlockedCosmetics,
} from "./types";

const ARTIFACTS_KEY = "dumbzone:artifacts:v1";
const COSMETICS_KEY = "dumbzone:cosmetics:v1";
const PLAYER_NAME_KEY = "dumbzone:player:v1";
const PAPER_TOSS_STATS_KEY = "dumbzone:paper-toss-stats:v1";
const LAZY_GAME_STATS_KEY = "dumbzone:lazy-game-stats:v1";
const MAX_ARTIFACTS = 20;

const EMPTY_ARTIFACTS: Artifact[] = [];
const DEFAULT_COSMETICS: UnlockedCosmetics = { bonusCrayonColors: [] };
const DEFAULT_PLAYER_NAME = "DumbPlayer";
const DEFAULT_PAPER_TOSS_STATS: PaperTossStats = {
  bestStreak: 0,
  totalBaskets: 0,
  papersEarned: 0,
  papersPinned: 0,
};
const DEFAULT_LAZY_GAME_STATS: LazyGameStats = {
  completedHauls: 0,
  totalItemsGrabbed: 0,
  cleanSweeps: 0,
  ticketsPinned: 0,
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  private listeners = new Set<() => void>();
  private cachedArtifacts: Artifact[] | null = null;
  private cachedCosmetics: UnlockedCosmetics | null = null;
  private cachedPlayerName: string | null = null;
  private cachedPaperTossStats: PaperTossStats | null = null;
  private cachedLazyGameStats: LazyGameStats | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  getArtifacts = (): Artifact[] => {
    if (!isBrowser()) return EMPTY_ARTIFACTS;
    if (this.cachedArtifacts !== null) return this.cachedArtifacts;
    const parsed = safeParse<Artifact[]>(
      window.localStorage.getItem(ARTIFACTS_KEY),
      EMPTY_ARTIFACTS
    );
    this.cachedArtifacts = Array.isArray(parsed) ? parsed : EMPTY_ARTIFACTS;
    return this.cachedArtifacts;
  };

  getArtifactById = (id: string): Artifact | undefined => {
    return this.getArtifacts().find((item) => item.id === id);
  };

  saveArtifact = (artifact: Artifact): Artifact[] => {
    if (!isBrowser()) return EMPTY_ARTIFACTS;
    const existing = this.getArtifacts().filter((a) => a.id !== artifact.id);
    const next = [artifact, ...existing].slice(0, MAX_ARTIFACTS);

    // Retry popping oldest items if localStorage hits quota
    const candidate = [...next];
    while (candidate.length > 0) {
      try {
        window.localStorage.setItem(ARTIFACTS_KEY, JSON.stringify(candidate));
        this.cachedArtifacts = candidate;
        this.emit();
        return candidate;
      } catch {
        candidate.pop();
      }
    }

    return this.getArtifacts();
  };

  updateArtifact = (id: string, patch: BoardArtifactPatch): Artifact[] => {
    return this.batchUpdateArtifacts([{ id, patch }]);
  };

  batchUpdateArtifacts = (
    updates: Array<{ id: string; patch: BoardArtifactPatch }>
  ): Artifact[] => {
    if (!isBrowser() || updates.length === 0) return this.getArtifacts();
    const patchMap = new Map<string, BoardArtifactPatch>();
    for (const u of updates) {
      const sanitizedPatch: BoardArtifactPatch = { ...u.patch };
      if (typeof sanitizedPatch.boardScale === "number") {
        sanitizedPatch.boardScale = clampBoardScale(sanitizedPatch.boardScale);
      }
      patchMap.set(u.id, { ...patchMap.get(u.id), ...sanitizedPatch });
    }

    let changed = false;
    const next = this.getArtifacts().map((item) => {
      const patch = patchMap.get(item.id);
      if (!patch) return item;
      changed = true;
      return { ...item, ...patch };
    });

    if (!changed) return this.getArtifacts();

    try {
      window.localStorage.setItem(ARTIFACTS_KEY, JSON.stringify(next));
      this.cachedArtifacts = next;
      this.emit();
    } catch {
      // Ignore quota write failures on metadata patch
    }
    return next;
  };

  deleteArtifact = (id: string): Artifact[] => {
    if (!isBrowser()) return EMPTY_ARTIFACTS;
    const next = this.getArtifacts().filter((a) => a.id !== id);
    try {
      window.localStorage.setItem(ARTIFACTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors on delete
    }
    this.cachedArtifacts = next;
    this.emit();
    return next;
  };

  getUnlockedCosmetics = (): UnlockedCosmetics => {
    if (!isBrowser()) return DEFAULT_COSMETICS;
    if (this.cachedCosmetics !== null) return this.cachedCosmetics;
    const parsed = safeParse<UnlockedCosmetics>(
      window.localStorage.getItem(COSMETICS_KEY),
      DEFAULT_COSMETICS
    );
    this.cachedCosmetics = {
      bonusCrayonColors: Array.isArray(parsed?.bonusCrayonColors)
        ? parsed.bonusCrayonColors
        : [],
    };
    return this.cachedCosmetics;
  };

  unlockBonusCrayonColor = (color: CrayonColor): UnlockedCosmetics => {
    if (!isBrowser()) return DEFAULT_COSMETICS;
    const current = this.getUnlockedCosmetics();
    const exists = current.bonusCrayonColors.some(
      (c) => c.id === color.id || c.hex.toLowerCase() === color.hex.toLowerCase()
    );
    if (exists) return current;

    const next: UnlockedCosmetics = {
      bonusCrayonColors: [
        ...current.bonusCrayonColors,
        { ...color, isBonus: true },
      ],
    };
    try {
      window.localStorage.setItem(COSMETICS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota failure
    }
    this.cachedCosmetics = next;
    this.emit();
    return next;
  };

  getPlayerName = (): string => {
    if (!isBrowser()) return DEFAULT_PLAYER_NAME;
    if (this.cachedPlayerName !== null) return this.cachedPlayerName;
    const raw = window.localStorage.getItem(PLAYER_NAME_KEY);
    const cleaned = raw ? raw.trim().slice(0, 20) : "";
    this.cachedPlayerName = cleaned || DEFAULT_PLAYER_NAME;
    return this.cachedPlayerName;
  };

  setPlayerName = (name: string): string => {
    const cleaned = name.trim().slice(0, 20) || DEFAULT_PLAYER_NAME;
    if (!isBrowser()) return cleaned;
    try {
      window.localStorage.setItem(PLAYER_NAME_KEY, cleaned);
    } catch {
      // Ignore storage failure
    }
    this.cachedPlayerName = cleaned;
    this.emit();
    return cleaned;
  };

  getPaperTossStats = (): PaperTossStats => {
    if (!isBrowser()) return DEFAULT_PAPER_TOSS_STATS;
    if (this.cachedPaperTossStats !== null) return this.cachedPaperTossStats;
    const parsed = safeParse<Partial<PaperTossStats>>(
      window.localStorage.getItem(PAPER_TOSS_STATS_KEY),
      DEFAULT_PAPER_TOSS_STATS
    );
    this.cachedPaperTossStats = {
      bestStreak:
        typeof parsed?.bestStreak === "number" && parsed.bestStreak >= 0
          ? parsed.bestStreak
          : 0,
      totalBaskets:
        typeof parsed?.totalBaskets === "number" && parsed.totalBaskets >= 0
          ? parsed.totalBaskets
          : 0,
      papersEarned:
        typeof parsed?.papersEarned === "number" && parsed.papersEarned >= 0
          ? parsed.papersEarned
          : 0,
      papersPinned:
        typeof parsed?.papersPinned === "number" && parsed.papersPinned >= 0
          ? parsed.papersPinned
          : 0,
    };
    return this.cachedPaperTossStats;
  };

  updatePaperTossStats = (
    updater: (prev: PaperTossStats) => PaperTossStats
  ): PaperTossStats => {
    if (!isBrowser()) return DEFAULT_PAPER_TOSS_STATS;
    const prev = this.getPaperTossStats();
    const next = updater(prev);
    try {
      window.localStorage.setItem(PAPER_TOSS_STATS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write error
    }
    this.cachedPaperTossStats = next;
    this.emit();
    return next;
  };

  getLazyGameStats = (): LazyGameStats => {
    if (!isBrowser()) return DEFAULT_LAZY_GAME_STATS;
    if (this.cachedLazyGameStats !== null) return this.cachedLazyGameStats;
    const parsed = safeParse<Partial<LazyGameStats>>(
      window.localStorage.getItem(LAZY_GAME_STATS_KEY),
      DEFAULT_LAZY_GAME_STATS
    );
    this.cachedLazyGameStats = {
      completedHauls:
        typeof parsed?.completedHauls === "number" && parsed.completedHauls >= 0
          ? parsed.completedHauls
          : 0,
      totalItemsGrabbed:
        typeof parsed?.totalItemsGrabbed === "number" &&
        parsed.totalItemsGrabbed >= 0
          ? parsed.totalItemsGrabbed
          : 0,
      cleanSweeps:
        typeof parsed?.cleanSweeps === "number" && parsed.cleanSweeps >= 0
          ? parsed.cleanSweeps
          : 0,
      ticketsPinned:
        typeof parsed?.ticketsPinned === "number" && parsed.ticketsPinned >= 0
          ? parsed.ticketsPinned
          : 0,
    };
    return this.cachedLazyGameStats;
  };

  updateLazyGameStats = (
    updater: (prev: LazyGameStats) => LazyGameStats
  ): LazyGameStats => {
    if (!isBrowser()) return DEFAULT_LAZY_GAME_STATS;
    const prev = this.getLazyGameStats();
    const next = updater(prev);
    try {
      window.localStorage.setItem(LAZY_GAME_STATS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write error
    }
    this.cachedLazyGameStats = next;
    this.emit();
    return next;
  };

  getServerArtifactsSnapshot = (): Artifact[] => EMPTY_ARTIFACTS;
  getServerCosmeticsSnapshot = (): UnlockedCosmetics => DEFAULT_COSMETICS;
  getServerPlayerNameSnapshot = (): string => DEFAULT_PLAYER_NAME;
  getServerPaperTossStatsSnapshot = (): PaperTossStats => DEFAULT_PAPER_TOSS_STATS;
  getServerLazyGameStatsSnapshot = (): LazyGameStats => DEFAULT_LAZY_GAME_STATS;
}

export const localAdapter = new LocalStorageAdapter();
