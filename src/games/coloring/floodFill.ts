export const LOGICAL_CANVAS_SIZE = 800;

const wallMaskCache = new Map<string, Uint8Array>();

export function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);

  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return [31, 31, 31, 255];
  }
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Rasterizes the active SVG onto an offscreen 800x800 canvas and returns
 * a 1-byte-per-pixel wall mask (1 = outline wall, 0 = fillable region).
 */
export async function buildSvgWallMask(
  svgPath: string,
  size = LOGICAL_CANVAS_SIZE
): Promise<Uint8Array> {
  const cacheKey = `${svgPath}:${size}`;
  const cached = wallMaskCache.get(cacheKey);
  if (cached) return cached;

  const img = await loadImage(svgPath);
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return new Uint8Array(size * size);
  }

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  const mask = new Uint8Array(size * size);

  // Threshold >= 140 lets fill tuck slightly under the 6px outline without halos.
  for (let i = 0; i < size * size; i++) {
    if (data[i * 4 + 3] >= 140) {
      mask[i] = 1;
    }
  }

  wallMaskCache.set(cacheKey, mask);
  return mask;
}

/**
 * Iterative scanline flood fill constrained by both SVG wall mask boundaries
 * and existing painted color boundaries on the 800x800 drawing canvas.
 */
export function scanlineFloodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  wallMask?: Uint8Array | null,
  tolerance = 48
): boolean {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);

  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const startIdx = sy * width + sx;
  if (wallMask && wallMask[startIdx] === 1) return false;

  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;

  const [fillR, fillG, fillB, fillA] = hexToRgba(fillHex);
  const pOffset = startIdx * 4;
  const targetR = pixels[pOffset];
  const targetG = pixels[pOffset + 1];
  const targetB = pixels[pOffset + 2];
  const targetA = pixels[pOffset + 3];

  // Already filled with the same color
  if (
    targetA >= 245 &&
    Math.abs(targetR - fillR) <= 6 &&
    Math.abs(targetG - fillG) <= 6 &&
    Math.abs(targetB - fillB) <= 6
  ) {
    return false;
  }

  const visited = new Uint8Array(width * height);
  const targetIsEmpty = targetA <= 24;

  const matchesTarget = (idx: number): boolean => {
    if (visited[idx] === 1) return false;
    if (wallMask && wallMask[idx] === 1) return false;

    const off = idx * 4;
    const a = pixels[off + 3];

    if (targetIsEmpty) {
      return a <= tolerance;
    }

    if (a <= 24) return false;

    const dr = Math.abs(pixels[off] - targetR);
    const dg = Math.abs(pixels[off + 1] - targetG);
    const db = Math.abs(pixels[off + 2] - targetB);
    const da = Math.abs(a - targetA);
    return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance;
  };

  // Stack stores packed pixel indices (y * width + x)
  const stack: number[] = [startIdx];

  while (stack.length > 0) {
    const seed = stack.pop()!;
    if (!matchesTarget(seed)) continue;

    const y = Math.floor(seed / width);
    let x = seed - y * width;

    // Walk left to start of scanline span
    while (x > 0 && matchesTarget(y * width + (x - 1))) {
      x--;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (x < width) {
      const idx = y * width + x;
      if (!matchesTarget(idx)) break;

      visited[idx] = 1;
      const off = idx * 4;
      pixels[off] = fillR;
      pixels[off + 1] = fillG;
      pixels[off + 2] = fillB;
      pixels[off + 3] = fillA;

      if (y > 0) {
        const upIdx = (y - 1) * width + x;
        const upMatch = matchesTarget(upIdx);
        if (!spanAbove && upMatch) {
          stack.push(upIdx);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downIdx = (y + 1) * width + x;
        const downMatch = matchesTarget(downIdx);
        if (!spanBelow && downMatch) {
          stack.push(downIdx);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }

      x++;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return true;
}
