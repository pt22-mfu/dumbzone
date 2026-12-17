export const MAX_BOARD_ITEMS = 10;

export const MIN_BOARD_SCALE = 0.65;
export const DEFAULT_BOARD_SCALE = 1.0;
export const MAX_BOARD_SCALE = 1.65;
export const BOARD_SCALE_STEP = 0.15;

export function clampBoardScale(scale: number): number {
  if (Number.isNaN(scale)) return DEFAULT_BOARD_SCALE;
  const clamped = Math.max(MIN_BOARD_SCALE, Math.min(MAX_BOARD_SCALE, scale));
  return Math.round(clamped * 100) / 100;
}

export const BOARD_TILT_STEPS = [-6, -3, 0, 3, 6] as const;

const STAGGERED_POSITIONS: ReadonlyArray<{
  x: number;
  y: number;
  rotation: number;
}> = [
  { x: 24, y: 28, rotation: -3 },
  { x: 50, y: 25, rotation: 2 },
  { x: 76, y: 29, rotation: -2 },
  { x: 34, y: 52, rotation: 3 },
  { x: 64, y: 50, rotation: -4 },
  { x: 22, y: 74, rotation: 2 },
  { x: 48, y: 75, rotation: -2 },
  { x: 75, y: 72, rotation: 4 },
  { x: 40, y: 37, rotation: -3 },
  { x: 60, y: 63, rotation: 3 },
];

export function getStaggeredBoardSlot(index: number): {
  boardX: number;
  boardY: number;
  boardRotation: number;
} {
  const safeIndex = Math.abs(index) % STAGGERED_POSITIONS.length;
  const slot = STAGGERED_POSITIONS[safeIndex];
  return {
    boardX: slot.x,
    boardY: slot.y,
    boardRotation: slot.rotation,
  };
}

export function getTidyBoardLayout(count: number): Array<{
  boardX: number;
  boardY: number;
  boardRotation: number;
}> {
  if (count <= 0) return [];
  const cols = count <= 2 ? count : count <= 6 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  const tilts = [-2, 1, -1, 2, -2, 2, -1, 1, -2, 2];

  const slots: Array<{
    boardX: number;
    boardY: number;
    boardRotation: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const itemsInRow =
      row === rows - 1 && count % cols !== 0 ? count % cols : cols;

    const x =
      itemsInRow === 1
        ? 50
        : 18 + (col / (itemsInRow - 1)) * 64;
    const y =
      rows === 1
        ? 50
        : 25 + (row / (rows - 1)) * 50;

    slots.push({
      boardX: Math.round(x),
      boardY: Math.round(y),
      boardRotation: tilts[i % tilts.length],
    });
  }

  return slots;
}
