import type { CrayonColor } from "@/config/eras/types";
import type {
  Artifact,
  StorageAdapter,
  UnlockedCosmetics,
} from "./types";

const ARTIFACTS_KEY = "dumbzone:artifacts:v1";
const COSMETICS_KEY = "dumbzone:cosmetics:v1";
const PLAYER_NAME_KEY = "dumbzone:player:v1";
const MAX_ARTIFACTS = 20;

const EMPTY_ARTIFACTS: Artifact[] = [];
const DEFAULT_COSMETICS: UnlockedCosmetics = { bonusCrayonColors: [] };
const DEFAULT_PLAYER_NAME = "DumbPlayer";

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

  getServerArtifactsSnapshot = (): Artifact[] => EMPTY_ARTIFACTS;
  getServerCosmeticsSnapshot = (): UnlockedCosmetics => DEFAULT_COSMETICS;
  getServerPlayerNameSnapshot = (): string => DEFAULT_PLAYER_NAME;
}

export const localAdapter = new LocalStorageAdapter();
