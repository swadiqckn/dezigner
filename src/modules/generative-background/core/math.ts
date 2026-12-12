export interface Point2D {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Smooth Catmull-Rom curve through points, written as SVG cubic Béziers.
 * Omit the leading "M" with `continueFrom` to append to an existing path.
 */
export function pointsToSmoothBezierPath(
  points: Point2D[],
  tension = 1,
  closed = false,
  continueFrom = false
): string {
  if (points.length < 2) return '';
  const t = clamp(tension, 0, 1) / 6;
  let d = continueFrom ? '' : `M${r1(points[0].x)} ${r1(points[0].y)}`;
  const n = points.length;
  const count = closed ? n : n - 1;

  const at = (i: number): Point2D => {
    if (closed) return points[(i + n) % n];
    return points[clamp(i, 0, n - 1)];
  };

  for (let i = 0; i < count; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + (p2.x - p0.x) * t;
    const c1y = p1.y + (p2.y - p0.y) * t;
    const c2x = p2.x - (p3.x - p1.x) * t;
    const c2y = p2.y - (p3.y - p1.y) * t;
    d += `C${r1(c1x)} ${r1(c1y)} ${r1(c2x)} ${r1(c2y)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  if (closed) d += 'Z';
  return d;
}

export function polylinePath(points: Point2D[], closed = false): string {
  if (points.length === 0) return '';
  let d = `M${r1(points[0].x)} ${r1(points[0].y)}`;
  for (let i = 1; i < points.length; i++) d += `L${r1(points[i].x)} ${r1(points[i].y)}`;
  return closed ? `${d}Z` : d;
}
