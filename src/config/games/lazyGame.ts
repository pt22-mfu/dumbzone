import type { CrayonColor } from "@/config/eras/types";

export const ITEMS_PER_HAUL = 5;
export const MAX_LAZY_HEARTS = 3;

export type LazyRoomId = "couch" | "desk" | "bed";

export type LazyTargetKind =
  | "tv-remote"
  | "chip-bag"
  | "flip-phone"
  | "pocket-console"
  | "soda-can"
  | "cassette";

export type LazyHazardKind = "coffee" | "cat" | "cds";

export interface LazyRoomPreset {
  id: LazyRoomId;
  label: string;
  subtitle: string;
  hazardCount: number;
  hazards: LazyHazardKind[];
  minTargetSpacing: number;
  hazardOffsetRadius: number;
  tableFill: string;
  floorFill: string;
  couchFill: string;
}

export const LAZY_ROOM_PRESETS: Record<LazyRoomId, LazyRoomPreset> = {
  couch: {
    id: "couch",
    label: "COUCH",
    subtitle: "Chill warm-up · 2 hazards",
    hazardCount: 2,
    hazards: ["coffee", "cds"],
    minTargetSpacing: 112,
    hazardOffsetRadius: 92,
    tableFill: "#A47148",
    floorFill: "#E8DFC8",
    couchFill: "#3B5B8A",
  },
  desk: {
    id: "desk",
    label: "DESK",
    subtitle: "Balanced room · Cat + Coffee",
    hazardCount: 3,
    hazards: ["coffee", "cat", "cds"],
    minTargetSpacing: 98,
    hazardOffsetRadius: 78,
    tableFill: "#B9885B",
    floorFill: "#EDE4CF",
    couchFill: "#52A858",
  },
  bed: {
    id: "bed",
    label: "BED",
    subtitle: "Chaotic clutter · 4 hazards",
    hazardCount: 4,
    hazards: ["coffee", "cat", "cds", "coffee"],
    minTargetSpacing: 88,
    hazardOffsetRadius: 68,
    tableFill: "#9C6B43",
    floorFill: "#DFD5BC",
    couchFill: "#E04F4F",
  },
};

export interface LazyTargetDef {
  id: LazyTargetKind;
  label: string;
  /** Higher weight retracts slightly slower */
  weight: number;
  radius: number;
  primaryColor: string;
  accentColor: string;
}

export const LAZY_TARGET_ITEMS: LazyTargetDef[] = [
  {
    id: "tv-remote",
    label: "TV Remote",
    weight: 1.0,
    radius: 26,
    primaryColor: "#42464D",
    accentColor: "#E04F4F",
  },
  {
    id: "chip-bag",
    label: "Chip Bag",
    weight: 0.85,
    radius: 28,
    primaryColor: "#F26430",
    accentColor: "#F4C430",
  },
  {
    id: "flip-phone",
    label: "Flip Phone",
    weight: 0.9,
    radius: 24,
    primaryColor: "#4B9CD3",
    accentColor: "#C6CFA6",
  },
  {
    id: "pocket-console",
    label: "Pocket Console",
    weight: 1.15,
    radius: 27,
    primaryColor: "#F4C430",
    accentColor: "#3B5B8A",
  },
  {
    id: "soda-can",
    label: "Soda Can",
    weight: 1.25,
    radius: 25,
    primaryColor: "#E04F4F",
    accentColor: "#FFFDF5",
  },
  {
    id: "cassette",
    label: "Cassette Tape",
    weight: 0.95,
    radius: 26,
    primaryColor: "#FFFDF5",
    accentColor: "#F26430",
  },
];

export interface LazyHazardDef {
  id: LazyHazardKind;
  label: string;
  radius: number;
}

export const LAZY_HAZARDS: Record<LazyHazardKind, LazyHazardDef> = {
  coffee: { id: "coffee", label: "Hot Coffee Mug", radius: 26 },
  cat: { id: "cat", label: "Sleeping Cat", radius: 31 },
  cds: { id: "cds", label: "Stack of CDs", radius: 26 },
};

export const LAZY_GAME_BONUS_CRAYON: CrayonColor = {
  id: "sticky-lime",
  name: "Sticky Lime",
  hex: "#7AE582",
  isBonus: true,
};

export const LAZY_GAME_QUIPS = {
  grab: ["YOINK!", "ZERO STEPS.", "PEAK LAZY.", "MINE."],
  miss: [
    "Too short. Still not standing up.",
    "Close enough.",
    "Arm too tired.",
  ],
  hazard: {
    coffee: "Coffee everywhere!",
    cat: "You woke the cat!",
    cds: "CDs scattered!",
  },
} as const;

export interface PlacedTarget {
  uid: string;
  def: LazyTargetDef;
  x: number;
  y: number;
  grabbed: boolean;
}

export interface PlacedHazard {
  uid: string;
  def: LazyHazardDef;
  x: number;
  y: number;
  triggered: boolean;
  awakeTimer: number;
}

function createRng(seed: number) {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Generates a deterministic, non-overlapping table layout of 5 targets + hazards
 * inside the 800x560 logical coffee table bounds (x: 155..645, y: 85..315).
 */
export function generateLazyRoomLayout(
  roomId: LazyRoomId,
  seed: number
): { targets: PlacedTarget[]; hazards: PlacedHazard[] } {
  const preset = LAZY_ROOM_PRESETS[roomId];
  const rng = createRng(seed + roomId.charCodeAt(0) * 97);

  // Shuffle target pool deterministically and take 5
  const pool = [...LAZY_TARGET_ITEMS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosenTargets = pool.slice(0, ITEMS_PER_HAUL);

  const minX = 160;
  const maxX = 640;
  const minY = 92;
  const maxY = 295;

  const targets: PlacedTarget[] = [];
  for (let i = 0; i < chosenTargets.length; i++) {
    const def = chosenTargets[i];
    let placedX = minX + ((i + 0.5) / chosenTargets.length) * (maxX - minX);
    let placedY = minY + (i % 2 === 0 ? 52 : 148);

    for (let attempt = 0; attempt < 80; attempt++) {
      const cx = minX + rng() * (maxX - minX);
      const cy = minY + rng() * (maxY - minY);
      const ok = targets.every(
        (t) => Math.hypot(t.x - cx, t.y - cy) >= preset.minTargetSpacing
      );
      if (ok) {
        placedX = cx;
        placedY = cy;
        break;
      }
    }

    targets.push({
      uid: `target-${i}-${def.id}`,
      def,
      x: Math.round(placedX),
      y: Math.round(placedY),
      grabbed: false,
    });
  }

  const hazards: PlacedHazard[] = [];
  for (let i = 0; i < preset.hazards.length; i++) {
    const hKind = preset.hazards[i];
    const hDef = LAZY_HAZARDS[hKind];
    const anchorTarget = targets[i % targets.length];
    let hx = Math.max(
      minX,
      Math.min(maxX, anchorTarget.x + (i % 2 === 0 ? -74 : 74))
    );
    let hy = Math.max(minY, Math.min(maxY, anchorTarget.y + 42));

    for (let attempt = 0; attempt < 90; attempt++) {
      let cx: number;
      let cy: number;
      if (roomId === "bed" && attempt < 45) {
        // Place tighter around a target in BED mode without overlapping
        const angle = rng() * Math.PI * 2;
        const dist = preset.hazardOffsetRadius + rng() * 24;
        cx = anchorTarget.x + Math.cos(angle) * dist;
        cy = anchorTarget.y + Math.sin(angle) * dist;
      } else {
        cx = minX + rng() * (maxX - minX);
        cy = minY + rng() * (maxY - minY);
      }

      if (cx < minX || cx > maxX || cy < minY || cy > maxY) continue;

      const clearOfTargets = targets.every(
        (t) => Math.hypot(t.x - cx, t.y - cy) >= t.def.radius + hDef.radius + 14
      );
      const clearOfHazards = hazards.every(
        (h) => Math.hypot(h.x - cx, h.y - cy) >= h.def.radius + hDef.radius + 18
      );
      if (clearOfTargets && clearOfHazards) {
        hx = cx;
        hy = cy;
        break;
      }
    }

    hazards.push({
      uid: `hazard-${i}-${hKind}`,
      def: hDef,
      x: Math.round(hx),
      y: Math.round(hy),
      triggered: false,
      awakeTimer: 0,
    });
  }

  return { targets, hazards };
}
