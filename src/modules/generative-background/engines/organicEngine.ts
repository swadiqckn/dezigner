import { clamp, lerp, Point2D, pointsToSmoothBezierPath, r1 } from '../core/math';
import { contrastRatio, darken, lighten } from '../core/color';
import { fbm, poissonScatter, SeededRandom } from '../core/random';
import { EngineDef, linearGradient, op, shadowFilter, StyleCtx, StyleOutput } from '../core/style';

/** Smooth closed blob built from a few low harmonics, so it never looks spiky. */
export function blobPath(rng: SeededRandom, cx: number, cy: number, R: number, wobble: number, stretch = 1): string {
  const p1 = rng.range(0, 6.28);
  const p2 = rng.range(0, 6.28);
  const p3 = rng.range(0, 6.28);
  const rot = rng.range(0, 6.28);
  const n = 10;
  const pts: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + wobble * (0.55 * Math.sin(2 * a + p1) + 0.3 * Math.sin(3 * a + p2) + 0.12 * Math.sin(5 * a + p3));
    const x = Math.cos(a) * R * k * stretch;
    const y = Math.sin(a) * R * k;
    pts.push({ x: cx + x * Math.cos(rot) - y * Math.sin(rot), y: cy + x * Math.sin(rot) + y * Math.cos(rot) });
  }
  return pointsToSmoothBezierPath(pts, 1, true);
}

/* ------------------------------------------------------------------- blobs */

function blobCorner(ctx: StyleCtx, rng: SeededRandom, reach: number, idp: string): StyleOutput {
  const { w, h, u } = ctx;
  const defs: string[] = [];
  const parts: string[] = [];
  const R = Math.min(w * 0.55, h * reach * 0.9) * (0.6 + ctx.scale * 0.55);
  const wob = 0.18 + ctx.depth * 0.12;
  const left = rng.chance(0.5);
  const cx = left ? w * rng.range(-0.05, 0.15) : w * rng.range(0.85, 1.05);
  const cy = h + R * rng.range(0.05, 0.3);
  const shadowId = `${idp}-sh`;
  defs.push(shadowFilter(shadowId, 0, -3 * u, (10 + ctx.depth * 18) * u, 0.06 + ctx.depth * 0.16));

  // Back layer, then the main blob slightly offset: the stacked "fluid shape" look.
  parts.push(`<path d="${blobPath(rng.fork(1), cx + R * 0.12, cy - R * 0.1, R * 1.18, wob)}" fill="${ctx.tone(0.35)}"/>`);
  const gid = `${idp}-g`;
  defs.push(linearGradient(gid, cx - R, cy - R, cx + R, cy + R, [[0, lighten(ctx.tone(1), 0.08)], [1, darken(ctx.tone(1), 0.12 * ctx.depth)]]));
  parts.push(`<path d="${blobPath(rng.fork(2), cx, cy, R, wob)}" fill="url(#${gid})" filter="url(#${shadowId})"/>`);

  // Opposite smaller blob.
  const R2 = R * rng.range(0.4, 0.6);
  const cx2 = left ? w * rng.range(0.85, 1.05) : w * rng.range(-0.05, 0.15);
  parts.push(`<path d="${blobPath(rng.fork(3), cx2, h + R2 * 0.2, R2, wob)}" fill="${ctx.tone(0.7)}" filter="url(#${shadowId})"/>`);

  // Accents: a dot grid, a ring and a few dots.
  const acc = Math.round(1 + ctx.detail * 4);
  for (let i = 0; i < acc; i++) {
    const ax = w * rng.range(0.1, 0.9);
    const ay = h - h * reach * rng.range(0.3, 0.85);
    const kind = i % 3;
    if (kind === 0) {
      const g = (12 + ctx.scale * 8) * u;
      const dots: string[] = [];
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) dots.push(`<circle cx="${r1(ax + a * g)}" cy="${r1(ay + b * g)}" r="${r1(2.6 * u)}"/>`);
      parts.push(`<g fill="${ctx.tone(0.9)}" opacity="0.8">${dots.join('')}</g>`);
    } else if (kind === 1) {
      parts.push(`<circle cx="${r1(ax)}" cy="${r1(ay)}" r="${r1((14 + ctx.scale * 20) * u)}" fill="none" stroke="${ctx.tone(0.85)}" stroke-width="${r1(3 * u)}" opacity="0.8"/>`);
    } else {
      parts.push(`<circle cx="${r1(ax)}" cy="${r1(ay)}" r="${r1((6 + ctx.scale * 10) * u)}" fill="${ctx.tone(1)}"/>`);
    }
  }
  return { defs, body: parts.join(''), count: 3 + acc };
}

function blobs(ctx: StyleCtx): StyleOutput {
  const full = ctx.reach >= 0.99;
  const a = blobCorner(ctx, ctx.rng.fork(1), full ? 0.55 : ctx.reach, `${ctx.id}-a`);
  if (!full) return a;
  const b = blobCorner({ ...ctx, detail: ctx.detail * 0.4 }, ctx.rng.fork(2), 0.4, `${ctx.id}-b`);
  return {
    defs: [...a.defs, ...b.defs],
    body: `${a.body}<g transform="matrix(-1 0 0 -1 ${ctx.w} ${ctx.h})">${b.body}</g>`,
    count: a.count + b.count,
  };
}

/* ------------------------------------------------------------------ liquid */

function liquid(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, id } = ctx;
  const base = Math.min(w, h) * (0.12 + ctx.scale * 0.18);
  const minDist = base * lerp(2.4, 1.5, ctx.detail);
  const pts = poissonScatter(rng, w, h, minDist, Math.round(3 + ctx.detail * 9), (x, y) => ctx.weight(x / w, y / h) > 0.5, base * 0.3);
  const defs: string[] = [shadowFilter(`${id}-sh`, (4 + ctx.depth * 8) * u, (10 + ctx.depth * 18) * u, (14 + ctx.depth * 22) * u, 0.12 + ctx.depth * 0.22)];
  // Soft backdrop glow so the canvas is not flat.
  const bgId = `${id}-bg`;
  defs.push(linearGradient(bgId, 0, 0, w, h, [[0, ctx.bg], [1, ctx.dark ? lighten(ctx.bg, 0.06) : darken(ctx.bg, 0.04)]]));
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="url(#${bgId})"/>`];
  pts.forEach((p, i) => {
    const R = base * rng.range(0.55, 1.15);
    const t1 = rng.range(0.4, 1);
    const t2 = clamp(t1 + rng.range(-0.6, -0.2), 0, 1);
    const gid = `${id}-g${i}`;
    defs.push(linearGradient(gid, p.x - R, p.y - R, p.x + R, p.y + R, [[0, ctx.tone(t2)], [1, ctx.tone(t1)]]));
    parts.push(`<path d="${blobPath(rng.fork(i + 5), p.x, p.y, R, 0.28, rng.range(0.85, 1.25))}" fill="url(#${gid})" filter="url(#${id}-sh)"/>`);
  });
  return { defs, body: parts.join(''), count: pts.length };
}

/* ------------------------------------------------------------- topographic */

type Seg = [string, string];

function contourLevel(
  field: Float32Array,
  cols: number,
  rows: number,
  cell: number,
  t: number,
  pointCache: Map<string, Point2D>
): Point2D[][] {
  const v = (i: number, j: number) => field[j * (cols + 1) + i];
  const edgePoint = (key: string): Point2D => {
    const cached = pointCache.get(key);
    if (cached) return cached;
    const [kind, si, sj] = key.split(':');
    const i = Number(si);
    const j = Number(sj);
    let p: Point2D;
    if (kind === 'h') {
      const a = v(i, j);
      const b = v(i + 1, j);
      const f = (t - a) / (b - a || 1e-6);
      p = { x: (i + f) * cell, y: j * cell };
    } else {
      const a = v(i, j);
      const b = v(i, j + 1);
      const f = (t - a) / (b - a || 1e-6);
      p = { x: i * cell, y: (j + f) * cell };
    }
    pointCache.set(key, p);
    return p;
  };

  const segs: Seg[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = v(i, j) > t ? 8 : 0;
      const b = v(i + 1, j) > t ? 4 : 0;
      const c = v(i + 1, j + 1) > t ? 2 : 0;
      const d = v(i, j + 1) > t ? 1 : 0;
      const idx = a | b | c | d;
      if (idx === 0 || idx === 15) continue;
      const T = `h:${i}:${j}`;
      const B = `h:${i}:${j + 1}`;
      const L = `v:${i}:${j}`;
      const R = `v:${i + 1}:${j}`;
      switch (idx) {
        case 1: case 14: segs.push([L, B]); break;
        case 2: case 13: segs.push([B, R]); break;
        case 3: case 12: segs.push([L, R]); break;
        case 4: case 11: segs.push([T, R]); break;
        case 6: case 9: segs.push([T, B]); break;
        case 7: case 8: segs.push([L, T]); break;
        case 5: segs.push([L, T], [B, R]); break;
        case 10: segs.push([T, R], [L, B]); break;
      }
    }
  }

  // Chain segments sharing an edge into long polylines.
  const byKey = new Map<string, number[]>();
  segs.forEach((s, idx) => {
    for (const k of s) {
      const list = byKey.get(k);
      if (list) list.push(idx);
      else byKey.set(k, [idx]);
    }
  });
  const used = new Uint8Array(segs.length);
  const lines: Point2D[][] = [];
  const walk = (startKey: string, fromSeg: number): string[] => {
    const keys: string[] = [];
    let key = startKey;
    let seg = fromSeg;
    for (;;) {
      const next = (byKey.get(key) || []).find((s) => s !== seg && !used[s]);
      if (next === undefined) break;
      used[next] = 1;
      const [k0, k1] = segs[next];
      key = k0 === key ? k1 : k0;
      keys.push(key);
      seg = next;
    }
    return keys;
  };
  for (let s = 0; s < segs.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const [k0, k1] = segs[s];
    const fwd = walk(k1, s);
    const back = walk(k0, s);
    const keys = [...back.reverse(), k0, k1, ...fwd];
    if (keys.length < 4) continue;
    lines.push(keys.map(edgePoint));
  }
  return lines;
}

function simplify(points: Point2D[], step: number): Point2D[] {
  if (points.length <= 3) return points;
  const out: Point2D[] = [points[0]];
  for (let i = step; i < points.length - 1; i += step) out.push(points[i]);
  out.push(points[points.length - 1]);
  return out;
}

function topographic(ctx: StyleCtx): StyleOutput {
  const { w, h, u, seed } = ctx;
  const cell = Math.max(w, h) / 110;
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const feature = Math.min(w, h) * lerp(0.4, 1.1, ctx.scale);
  const field = new Float32Array((cols + 1) * (rows + 1));
  const sx = seed % 997;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = (i * cell) / feature;
      const y = (j * cell) / feature;
      // Domain warp gives the flowing, island-like contours of real maps.
      const wx = fbm(x + 3.1, y + sx, seed, 2) * 1.2;
      const wy = fbm(x - 7.7, y - sx, seed + 31, 2) * 1.2;
      field[j * (cols + 1) + i] = fbm(x + wx, y + wy, seed + 77, 3);
    }
  }
  let min = Infinity;
  let max = -Infinity;
  for (const val of field) {
    if (val < min) min = val;
    if (val > max) max = val;
  }
  const levels = Math.round(8 + ctx.detail * 16);
  const cache = new Map<string, Point2D>();
  const parts: string[] = [];
  let count = 0;
  const sw = (1 + ctx.depth * 2.2) * u;
  for (let l = 1; l <= levels; l++) {
    const t = min + ((max - min) * l) / (levels + 1);
    cache.clear();
    const lines = contourLevel(field, cols, rows, cell, t, cache);
    const index = l % 5 === 0;
    const d = lines.map((pts) => pointsToSmoothBezierPath(simplify(pts, 2))).join('');
    if (!d) continue;
    const color = ctx.tone(0.45 + 0.55 * (l / levels));
    parts.push(`<path d="${d}" stroke="${color}" stroke-width="${r1(index ? sw * 1.9 : sw)}"/>`);
    count += lines.length;
  }
  return { defs: [], body: `<g fill="none" stroke-linejoin="round" opacity="0.9">${parts.join('')}</g>`, count };
}

/* ----------------------------------------------------------------- pattern */

function organicPattern(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng } = ctx;
  const size = Math.min(w, h) * (0.035 + ctx.scale * 0.07);
  const minDist = size * lerp(3.4, 2.1, ctx.detail);
  const pal = ctx.colors.filter((c) => contrastRatio(c, ctx.bg) > 1.2);
  const colors = pal.length >= 2 ? pal : ctx.ramp.slice(-3);
  const pts = poissonScatter(rng, w, h, minDist, 600, (x, y) => rng.next() < ctx.weight(x / w, y / h) + 0.03, size);
  const parts = pts.map((p, i) => {
    const color = colors[i % colors.length];
    const R = size * rng.range(0.6, 1.2);
    const roll = rng.next();
    if (roll < 0.15 + ctx.depth * 0.1) {
      return `<path d="${blobPath(rng, p.x, p.y, R * 0.9, 0.3, rng.range(0.8, 1.4))}" fill="none" stroke="${color}" stroke-width="${r1((3 + ctx.depth * 3) * u)}"/>`;
    }
    if (roll < 0.25) return `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(R * 0.25)}" fill="${color}"/>`;
    return `<path d="${blobPath(rng, p.x, p.y, R, 0.32, rng.range(0.8, 1.6))}" fill="${color}" opacity="${op(0.85 + ctx.depth * 0.15)}"/>`;
  });
  return { defs: [], body: parts.join(''), count: pts.length };
}

/* ---------------------------------------------------- marble and groovy */

/**
 * Warped noise cut into filled colour bands (isobands). Every band is a real
 * vector path, so edges stay crisp and smooth at any export size.
 */
function vectorBands(ctx: StyleCtx, bands: string[], warp: number, featureScale: number): StyleOutput {
  const { w, h, seed } = ctx;
  const cell = Math.max(w, h) / 100;
  // One extra ring of cells outside the canvas, held far below every level,
  // so each contour closes into a loop and can be filled.
  const cols = Math.ceil(w / cell) + 3;
  const rows = Math.ceil(h / cell) + 3;
  const feature = Math.min(w, h) * featureScale;
  const field = new Float32Array((cols + 1) * (rows + 1));
  const sample: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = ((i - 1) * cell) / feature;
      const y = ((j - 1) * cell) / feature;
      const wx = fbm(x + 5.2, y + 1.3, seed, 2) * warp;
      const wy = fbm(x - 3.7, y + 9.1, seed + 13, 2) * warp;
      const val = fbm(x + wx, y + wy, seed + 29, 2);
      field[j * (cols + 1) + i] = val;
      if ((i + j) % 3 === 0) sample.push(val);
    }
  }
  sample.sort((a, b) => a - b);
  const lo = sample[Math.floor(sample.length * 0.02)];
  const hi = sample[Math.floor(sample.length * 0.98)];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      if (i === 0 || j === 0 || i === cols || j === rows) field[j * (cols + 1) + i] = lo - 10;
    }
  }
  const cache = new Map<string, Point2D>();
  const parts: string[] = [`<rect x="0" y="0" width="${w}" height="${h}" fill="${bands[0]}"/>`];
  const n = bands.length;
  for (let k = 1; k < n; k++) {
    const t = lo + ((hi - lo) * k) / n;
    cache.clear();
    const loops = contourLevel(field, cols, rows, cell, t, cache);
    const d = loops
      .filter((pts) => pts.length > 4)
      .map((pts) => `${pointsToSmoothBezierPath(simplify(pts, 3), 1, true)}Z`)
      .join('');
    if (d) parts.push(`<path d="${d}" fill="${bands[k]}" fill-rule="evenodd"/>`);
  }
  const [base, ...layers] = parts;
  return { defs: [], body: `${base}<g transform="translate(${r1(-cell)} ${r1(-cell)})">${layers.join('')}</g>`, count: n };
}

function marble(ctx: StyleCtx): StyleOutput {
  const cols = ctx.rng.shuffle([...ctx.colors, ctx.bg]);
  const reps = Math.round(2 + ctx.detail * 3);
  const bands: string[] = [];
  for (let r = 0; r < reps; r++) bands.push(...cols);
  return vectorBands(ctx, bands, lerp(0.8, 2.2, ctx.depth), lerp(0.5, 1.4, ctx.scale));
}

function groovy(ctx: StyleCtx): StyleOutput {
  const ink = ctx.ramp[ctx.ramp.length - 1];
  const a = ctx.dark ? ctx.ramp[2] : ctx.bg;
  const b = ctx.ramp[Math.max(1, ctx.ramp.length - 2)];
  const reps = Math.round(3 + ctx.detail * 4);
  const bands: string[] = [];
  for (let r = 0; r < reps; r++) bands.push(a, a, ink, b, b, ink);
  return vectorBands(ctx, bands, lerp(1.2, 2.8, ctx.depth), lerp(0.6, 1.5, ctx.scale));
}

/* --------------------------------------------------------------- botanical */

function leafPath(L: number, W: number): string {
  return `M0 0Q${r1(L * 0.45)} ${r1(-W)} ${r1(L)} 0Q${r1(L * 0.55)} ${r1(W)} 0 0Z`;
}

function botanical(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng } = ctx;
  const M = Math.min(w, h);
  const parts: string[] = [];
  const greens = ctx.ramp.slice(1);
  const perSide = Math.round(1 + ctx.detail * 3);
  const branchLen = M * lerp(0.3, 0.5, ctx.scale);
  const sw = r1((1.6 + ctx.depth * 1.5) * u);
  let count = 0;
  const sides = [
    { x0: 0, y0: 0, x1: w, y1: 0, nx: 0, ny: 1 },
    { x0: w, y0: 0, x1: w, y1: h, nx: -1, ny: 0 },
    { x0: w, y0: h, x1: 0, y1: h, nx: 0, ny: -1 },
    { x0: 0, y0: h, x1: 0, y1: 0, nx: 1, ny: 0 },
  ];
  for (const s of sides) {
    for (let b = 0; b < perSide; b++) {
      const t = (b + rng.range(0.15, 0.85)) / perSide;
      const sx = lerp(s.x0, s.x1, t);
      const sy = lerp(s.y0, s.y1, t);
      // Grow inward and along the edge so leaves frame the page.
      const tx = (s.x1 - s.x0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
      const ty = (s.y1 - s.y0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
      const along = rng.chance(0.5) ? 1 : -1;
      const dirX = s.nx * 0.75 + tx * along * 0.65;
      const dirY = s.ny * 0.75 + ty * along * 0.65;
      const len = branchLen * rng.range(0.7, 1.15);
      const bend = rng.range(-0.3, 0.3);
      const ex = sx + dirX * len;
      const ey = sy + dirY * len;
      const cx = (sx + ex) / 2 + -dirY * len * bend;
      const cy = (sy + ey) / 2 + dirX * len * bend;
      const stemColor = ctx.tone(0.85);
      parts.push(`<path d="M${r1(sx)} ${r1(sy)}Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}" fill="none" stroke="${stemColor}" stroke-width="${sw}" stroke-linecap="round"/>`);
      const leaves = Math.round(5 + ctx.detail * 5);
      for (let k = 1; k <= leaves; k++) {
        const f = k / (leaves + 0.5);
        const px = (1 - f) * (1 - f) * sx + 2 * (1 - f) * f * cx + f * f * ex;
        const py = (1 - f) * (1 - f) * sy + 2 * (1 - f) * f * cy + f * f * ey;
        const dx = 2 * (1 - f) * (cx - sx) + 2 * f * (ex - cx);
        const dy = 2 * (1 - f) * (cy - sy) + 2 * f * (ey - cy);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI + (k % 2 ? 42 : -42);
        const L = M * lerp(0.08, 0.14, ctx.scale) * (1.15 - f * 0.5);
        const color = greens[(k + b) % greens.length];
        const outline = rng.chance(0.18);
        const leaf = leafPath(L, L * 0.38);
        parts.push(
          outline
            ? `<g transform="translate(${r1(px)} ${r1(py)}) rotate(${Math.round(ang)})"><path d="${leaf}" fill="none" stroke="${color}" stroke-width="${sw}"/><path d="M0 0L${r1(L * 0.85)} 0" stroke="${color}" stroke-width="${sw}"/></g>`
            : `<g transform="translate(${r1(px)} ${r1(py)}) rotate(${Math.round(ang)})"><path d="${leaf}" fill="${color}" opacity="${op(0.8 + ctx.depth * 0.2)}"/><path d="M0 0L${r1(L * 0.8)} 0" stroke="${ctx.bg}" stroke-width="${r1(u)}" opacity="0.5"/></g>`
        );
        count++;
      }
      // Tip leaf.
      const ang = (Math.atan2(ey - cy, ex - cx) * 180) / Math.PI;
      const L = M * lerp(0.08, 0.14, ctx.scale) * 0.7;
      parts.push(`<path transform="translate(${r1(ex)} ${r1(ey)}) rotate(${Math.round(ang)})" d="${leafPath(L, L * 0.3)}" fill="${greens[b % greens.length]}"/>`);
    }
  }
  return { defs: [], body: parts.join(''), count };
}

export const ORGANIC_ENGINE: EngineDef = {
  id: 'organic',
  name: 'Organic & Fluid',
  shortName: 'Organic',
  description: 'Fluid blobs, liquid shapes, topographic lines and organic patterns',
  sliders: {
    detail: { label: 'Amount', hint: 'How many shapes or contour lines' },
    scale: { label: 'Size', hint: 'How large the shapes or hills are' },
    depth: { label: 'Depth', hint: 'Shadows, shading and line weight' },
  },
  styles: [
    { id: 'blobs', label: 'Fluid Corners', description: 'Stacked fluid shapes with small accents', kind: 'anchored', render: blobs },
    { id: 'liquid', label: 'Liquid Shapes', description: 'Floating gradient blobs with soft shadows', kind: 'field', render: liquid },
    { id: 'topographic', label: 'Topographic', description: 'Contour map lines', kind: 'field', render: topographic },
    { id: 'pattern', label: 'Organic Pattern', description: 'Evenly scattered pebble shapes', kind: 'field', render: organicPattern },
    { id: 'marble', label: 'Liquid Marble', description: 'Colourful flowing paint bands', kind: 'field', render: marble },
    { id: 'groovy', label: 'Groovy Swirl', description: 'Psychedelic outlined swirl bands', kind: 'field', render: groovy },
    { id: 'botanical', label: 'Botanical Frame', description: 'Leafy branches framing the page', kind: 'field', veil: false, render: botanical },
  ],
};
