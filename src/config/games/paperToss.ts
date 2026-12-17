import type { CrayonColor } from "@/config/eras/types";

/**
 * Number of successful baskets required to earn 1 Unfolded Paper keepsake.
 * Set to 20 for snappy early rewards (can be tuned to 30 after playtesting).
 */
export const SHOTS_PER_PAPER = 20;

export type PaperTossDistanceId = "desk" | "room" | "hall";

export interface PaperTossDistancePreset {
  id: PaperTossDistanceId;
  label: string;
  subtitle: string;
  /** Logical 2.5D depth (0 = player desk edge, 1 = far wall) */
  binDepth: number;
  /** Perspective visual scale of the bin at binDepth */
  binScale: number;
  /** Min/max wind speed magnitude (positive = blowing right, negative = left) */
  maxWind: number;
  /** Gravity tuned per distance so arc feels natural */
  gravity: number;
}

export const DISTANCE_PRESETS: Record<
  PaperTossDistanceId,
  PaperTossDistancePreset
> = {
  desk: {
    id: "desk",
    label: "DESK",
    subtitle: "Close bin · Chill warm-up",
    binDepth: 0.46,
    binScale: 1.0,
    maxWind: 1.8,
    gravity: 1220,
  },
  room: {
    id: "room",
    label: "ROOM",
    subtitle: "Medium bin · Classic fan",
    binDepth: 0.66,
    binScale: 0.78,
    maxWind: 3.2,
    gravity: 1180,
  },
  hall: {
    id: "hall",
    label: "HALL",
    subtitle: "Far bin · Gusty challenge",
    binDepth: 0.84,
    binScale: 0.62,
    maxWind: 4.8,
    gravity: 1150,
  },
};

export const PAPER_TOSS_BONUS_CRAYONS: CrayonColor[] = [
  { id: "mint-fizz", name: "Mint Fizz", hex: "#2EC4B6", isBonus: true },
  { id: "retro-gold", name: "Retro Gold", hex: "#FFD12E", isBonus: true },
];

export const PAPER_TOSS_QUIPS = {
  swish: ["SWISH!", "PURE INSTINCT!", "NOTHING BUT BIN!", "NICE SHOT!"],
  miss: [
    "Blame the fan.",
    "Gravity won.",
    "Close enough.",
    "Desk wind is rigged.",
  ],
} as const;
