import { clamp, lerp, Point2D, r1 } from '../core/math';
import { darken, lighten, mix } from '../core/color';
import { fbm, poissonScatter } from '../core/random';
import { delaunayTriangulate } from '../core/geometry';
import { blurFilter, EngineDef, linearGradient, op, radialGradient, StyleCtx, StyleOutput } from '../core/style';

/* ---------------------------------------------------------------- low poly */

function lowPoly(ctx: StyleCtx): StyleOutput {
  const { w, h, rng, seed } = ctx;
  const cell = Math.min(w, h) * lerp(0.2, 0.065, ctx.detail);
  const pts: Point2D[] = [];
  const jitter = 0.42;
  for (let y = -cell; y <= h + cell; y += cell) {
    for (let x = -cell; x <= w + cell; x += cell) {
      const edge = x <= 0 || y <= 0 || x >= w || y >= h;
      pts.push({
        x: x + (edge ? 0 : rng.range(-jitter, jitter) * cell),
        y: y + (edge ? 0 : rng.range(-jitter, jitter) * cell),
      });
    }
  }
  const tris = delaunayTriangulate(pts);
  const ang = rng.range(0, Math.PI * 2);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const proj = (x: number, y: number) => ((x - w / 2) * dx + (y - h / 2) * dy) / (Math.abs(w * dx) + Math.abs(h * dy)) + 0.5;
  const parts: string[] = [];
  for (const t of tris) {
    const a = pts[t.a];
    const b = pts[t.b];
    const c = pts[t.c];
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const n = fbm(cx / (w * 0.5), cy / (h * 0.5), seed, 2) - 0.5;
    const tt = clamp(proj(cx, cy) + n * lerp(0.2, 0.6, ctx.scale), 0, 1);
    let color = ctx.tone(0.1 + tt * 0.9);
    const light = rng.range(-1, 1) * (0.03 + ctx.depth * 0.09);
    color = light > 0 ? lighten(color, light) : darken(color, -light);
    const wgt = ctx.weight(clamp(cx / w, 0, 1), clamp(cy / h, 0, 1));
    if (wgt < 1) color = mix(ctx.bg, color, 0.12 + 0.88 * wgt);
    const P = `${r1(a.x)},${r1(a.y)} ${r1(b.x)},${r1(b.y)} ${r1(c.x)},${r1(c.y)}`;
    parts.push(`<polygon points="${P}" fill="${color}" stroke="${color}" stroke-width="0.6"/>`);
  }
  return { defs: [], body: parts.join(''), count: tris.length };
}

/* ------------------------------------------------------------------ plexus */

function plexus(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, id } = ctx;
  const minDist = lerp(110, 40, ctx.detail) * u;
  const diag = rng.chance(0.5);
  const pts = poissonScatter(
    rng,
    w,
    h,
    minDist,
    420,
    (x, y) => {
      const nx = x / w;
      const ny = y / h;
      const bias = diag ? (nx + ny) / 2 : (1 - nx + ny) / 2;
      return rng.next() < ctx.weight(nx, ny) * (0.15 + 1.1 * bias);
    },
    minDist
  );
  const maxD = minDist * 2.1;
  const lineColor = ctx.tone(0.85);
  let lines = '';
  const faint: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d > maxD) continue;
      const o = (1 - d / maxD) * (0.35 + ctx.depth * 0.5);
      faint.push(`<path d="M${r1(pts[i].x)} ${r1(pts[i].y)}L${r1(pts[j].x)} ${r1(pts[j].y)}" opacity="${op(o)}"/>`);
    }
  }
  lines = faint.join('');
  const glowId = `${id}-gl`;
  const defs = [blurFilter(glowId, 6 * u, 200)];
  const bgId = `${id}-bg`;
  defs.push(radialGradient(bgId, w * (diag ? 0.8 : 0.2), h * 0.8, Math.hypot(w, h) * 0.7, [[0, ctx.tone(0.35), 0.7], [1, ctx.bg, 0]]));
  let nodes = '';
  let glows = '';
  const nodeR = (1.4 + ctx.scale * 3) * u;
  pts.forEach((p) => {
    const big = rng.chance(0.12);
    const r = nodeR * (big ? 2.2 : rng.range(0.6, 1.2));
    nodes += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r)}"/>`;
    if (big) glows += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r * 3)}"/>`;
  });
  return {
    defs,
    body: `<rect width="${w}" height="${h}" fill="url(#${bgId})"/><g stroke="${lineColor}" stroke-width="${r1((0.6 + ctx.depth * 0.9) * u)}">${lines}</g><g fill="${lighten(ctx.tone(1), 0.3)}" opacity="0.6" filter="url(#${glowId})">${glows}</g><g fill="${lighten(ctx.tone(1), 0.15)}">${nodes}</g>`,
    count: pts.length + faint.length,
  };
}

/* ----------------------------------------------------------------- terrain */

function terrain(ctx: StyleCtx): StyleOutput {
  const { w, h, u, reach, seed, id } = ctx;
  const cols = Math.round(26 + ctx.detail * 40);
  const rows = Math.round(14 + ctx.detail * 22);
  const top = h * (1 - reach * (reach >= 0.99 ? 0.75 : 1));
  const amp = h * reach * (0.06 + ctx.scale * 0.16);
  const grid: Point2D[][] = [];
  for (let j = 0; j < rows; j++) {
    const z = j / (rows - 1);
    const persp = 0.3 + 0.95 * z;
    const baseY = top + (h - top) * (0.08 + 0.92 * Math.pow(z, 1.5));
    const row: Point2D[] = [];
    for (let i = 0; i < cols; i++) {
      const xN = i / (cols - 1) - 0.5;
      const hgt = fbm((xN + 2) * 2.2, z * 3.2, seed, 3);
      row.push({ x: w / 2 + xN * w * 1.6 * persp, y: baseY - (hgt - 0.35) * amp * persp * 1.6 });
    }
    grid.push(row);
  }
  const gid = `${id}-g`;
  const defs = [linearGradient(gid, 0, top, 0, h, [[0, ctx.tone(0.5), 0.15], [0.5, ctx.tone(0.85), 0.7], [1, ctx.tone(1), 1]])];
  let d = '';
  for (const row of grid) d += row.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');
  for (let i = 0; i < cols; i++) d += grid.map((row, j) => `${j ? 'L' : 'M'}${r1(row[i].x)} ${r1(row[i].y)}`).join('');
  const glowId = `${id}-h`;
  defs.push(radialGradient(glowId, w / 2, top, w * 0.7, [[0, ctx.tone(1), 0.45], [1, ctx.tone(1), 0]]));
  return {
    defs,
    body: `<rect width="${w}" height="${h}" fill="url(#${glowId})"/><path d="${d}" fill="none" stroke="url(#${gid})" stroke-width="${r1((0.8 + ctx.depth * 1.8) * u)}" stroke-linejoin="round"/>`,
    count: rows + cols,
  };
}

export const MESH_ENGINE: EngineDef = {
  id: 'mesh',
  name: 'Mesh & Network',
  shortName: 'Mesh',
  description: 'Low-poly triangles, plexus networks and wireframe terrain',
  sliders: {
    detail: { label: 'Density', hint: 'How many triangles, nodes or grid lines' },
    scale: { label: 'Variation', hint: 'Colour variation and terrain height' },
    depth: { label: 'Contrast', hint: 'Facet shading and line strength' },
  },
  styles: [
    { id: 'low-poly', label: 'Low Poly', description: 'Faceted triangle gradient', kind: 'field', veil: false, render: lowPoly },
    { id: 'plexus', label: 'Plexus Network', description: 'Connected glowing nodes', kind: 'field', render: plexus },
    { id: 'terrain', label: 'Wireframe Terrain', description: 'Perspective grid landscape', kind: 'anchored', render: terrain },
  ],
};
