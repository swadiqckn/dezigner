import { Point2D, round2 } from './math';

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleRad: number
): Point2D {
  return {
    x: cx + Math.cos(angleRad) * radius,
    y: cy + Math.sin(angleRad) * radius,
  };
}

export function distance2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function regularPolygonPoints(
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotationRad = 0
): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotationRad + (i * 2 * Math.PI) / sides;
    pts.push(polarToCartesian(cx, cy, radius, angle));
  }
  return pts;
}

export function pointsToPolygonString(points: Point2D[]): string {
  return points.map((p) => `${round2(p.x)},${round2(p.y)}`).join(' ');
}

export interface Triangle {
  a: number;
  b: number;
  c: number;
}

/**
 * Bowyer-Watson Delaunay triangulation on 2D points.
 * Returns triangle index triples referencing the input `points` array.
 */
export function delaunayTriangulate(points: Point2D[]): Triangle[] {
  if (points.length < 3) return [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const deltaMax = Math.max(dx, dy);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const st1: Point2D = { x: midX - 20 * deltaMax, y: midY - deltaMax };
  const st2: Point2D = { x: midX, y: midY + 20 * deltaMax };
  const st3: Point2D = { x: midX + 20 * deltaMax, y: midY - deltaMax };

  const allPts = [...points, st1, st2, st3];
  const s1 = points.length;
  const s2 = points.length + 1;
  const s3 = points.length + 2;

  let triangles: Triangle[] = [{ a: s1, b: s2, c: s3 }];

  const inCircumcircle = (p: Point2D, t: Triangle): boolean => {
    const pa = allPts[t.a];
    const pb = allPts[t.b];
    const pc = allPts[t.c];

    const ax = pa.x - p.x;
    const ay = pa.y - p.y;
    const bx = pb.x - p.x;
    const by = pb.y - p.y;
    const cx = pc.x - p.x;
    const cy = pc.y - p.y;

    const det =
      (ax * ax + ay * ay) * (bx * cy - cx * by) -
      (bx * bx + by * by) * (ax * cy - cx * ay) +
      (cx * cx + cy * cy) * (ax * by - bx * ay);

    const orient =
      (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);

    return orient > 0 ? det > 0 : det < 0;
  };

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const bad: Triangle[] = [];
    const good: Triangle[] = [];

    for (const tri of triangles) {
      if (inCircumcircle(p, tri)) {
        bad.push(tri);
      } else {
        good.push(tri);
      }
    }

    const edgeCount = new Map<string, { u: number; v: number; count: number }>();
    const addEdge = (u: number, v: number) => {
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      const key = `${lo}:${hi}`;
      const existing = edgeCount.get(key);
      if (existing) {
        existing.count++;
      } else {
        edgeCount.set(key, { u, v, count: 1 });
      }
    };

    for (const tri of bad) {
      addEdge(tri.a, tri.b);
      addEdge(tri.b, tri.c);
      addEdge(tri.c, tri.a);
    }

    triangles = good;
    for (const edge of edgeCount.values()) {
      if (edge.count === 1) {
        triangles.push({ a: edge.u, b: edge.v, c: i });
      }
    }
  }

  return triangles.filter(
    (t) => t.a < s1 && t.b < s1 && t.c < s1
  );
}
