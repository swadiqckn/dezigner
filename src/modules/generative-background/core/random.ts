/**
 * Deterministic seeded PRNG (Mulberry32) for reproducible procedural generation.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Roughly normal value in [-1, 1]. */
  gaussian(): number {
    return (this.next() + this.next() + this.next()) / 1.5 - 1;
  }

  shuffle<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  fork(offset: number): SeededRandom {
    return new SeededRandom((this.state ^ Math.imul(offset + 1, 0x9e3779b1)) >>> 0);
  }
}

/** Smooth 2D value noise in [0, 1]. */
export function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const hash = (ix: number, iy: number): number => {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);

  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal value noise in [0, 1]. */
export function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise2D(x * freq, y * freq, seed + o * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/**
 * Even, non-overlapping scatter (dart-throwing Poisson disk).
 * `accept` can thin points out, e.g. to keep a text area calm.
 */
export function poissonScatter(
  rng: SeededRandom,
  width: number,
  height: number,
  minDist: number,
  maxPoints: number,
  accept?: (x: number, y: number) => boolean,
  margin = 0
): Array<{ x: number; y: number }> {
  const cell = minDist / Math.SQRT2;
  const cols = Math.ceil((width + margin * 2) / cell) + 1;
  const rows = Math.ceil((height + margin * 2) / cell) + 1;
  const grid: Array<number> = new Array(cols * rows).fill(-1);
  const pts: Array<{ x: number; y: number }> = [];
  const attempts = maxPoints * 30;

  for (let a = 0; a < attempts && pts.length < maxPoints; a++) {
    const x = rng.range(-margin, width + margin);
    const y = rng.range(-margin, height + margin);
    const gx = Math.floor((x + margin) / cell);
    const gy = Math.floor((y + margin) / cell);
    let ok = true;
    for (let dy = -2; dy <= 2 && ok; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const idx = grid[ny * cols + nx];
        if (idx >= 0) {
          const p = pts[idx];
          if ((p.x - x) ** 2 + (p.y - y) ** 2 < minDist * minDist) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok) continue;
    if (accept && !accept(x, y)) continue;
    grid[gy * cols + gx] = pts.length;
    pts.push({ x, y });
  }
  return pts;
}
