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

/**
 * Converts a polyline of points into a smooth SVG cubic Bézier path string.
 */
export function pointsToSmoothBezierPath(
  points: Point2D[],
  tension = 0.5,
  closed = false
): string {
  if (points.length < 2) return '';
  if (points.length === 2) {
    return `M ${round2(points[0].x)} ${round2(points[0].y)} L ${round2(points[1].x)} ${round2(points[1].y)}${closed ? ' Z' : ''}`;
  }

  const t = clamp(tension, 0, 1) * 0.5;
  let d = `M ${round2(points[0].x)} ${round2(points[0].y)}`;
  const count = closed ? points.length : points.length - 1;

  for (let i = 0; i < count; i++) {
    const p0 = points[(i - 1 + points.length) % points.length];
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const p3 = points[(i + 2) % points.length];

    const cp1x = p1.x + (p2.x - (i === 0 && !closed ? p1.x : p0.x)) * t;
    const cp1y = p1.y + (p2.y - (i === 0 && !closed ? p1.y : p0.y)) * t;
    const cp2x = p2.x - ((i === points.length - 2 && !closed ? p2.x : p3.x) - p1.x) * t;
    const cp2y = p2.y - ((i === points.length - 2 && !closed ? p2.y : p3.y) - p1.y) * t;

    d += ` C ${round2(cp1x)} ${round2(cp1y)}, ${round2(cp2x)} ${round2(cp2y)}, ${round2(p2.x)} ${round2(p2.y)}`;
  }

  if (closed) d += ' Z';
  return d;
}
