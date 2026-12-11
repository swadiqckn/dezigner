import { clamp, lerp, r1 } from '../core/math';
import { contrastRatio, darken, lighten } from '../core/color';
import { poissonScatter, SeededRandom } from '../core/random';
import { EngineDef, linearGradient, op, shadowFilter, StyleCtx, StyleOutput } from '../core/style';

/** Colours that read clearly on the background. */
function visibleColors(ctx: StyleCtx, min = 1.35): string[] {
  const list = ctx.colors.filter((c) => contrastRatio(c, ctx.bg) >= min);
  return list.length >= 2 ? list : ctx.ramp.slice(-3);
}

/* --------------------------------------------------------------- corporate */

function roundedDiamond(cx: number, cy: number, s: number, r: number): string {
  // Square of side s rotated 45deg, with rounded corners.
  const half = s / Math.SQRT2;
  const c = Math.min(r, half * 0.4) / Math.SQRT2;
  const pts = [
    [cx, cy - half],
    [cx + half, cy],
    [cx, cy + half],
    [cx - half, cy],
  ];
  let d = '';
  for (let i = 0; i < 4; i++) {
    const p = pts[i];
    const prev = pts[(i + 3) % 4];
    const next = pts[(i + 1) % 4];
    const lenP = Math.hypot(prev[0] - p[0], prev[1] - p[1]);
    const lenN = Math.hypot(next[0] - p[0], next[1] - p[1]);
    const a = [p[0] + ((prev[0] - p[0]) / lenP) * c * Math.SQRT2, p[1] + ((prev[1] - p[1]) / lenP) * c * Math.SQRT2];
    const b = [p[0] + ((next[0] - p[0]) / lenN) * c * Math.SQRT2, p[1] + ((next[1] - p[1]) / lenN) * c * Math.SQRT2];
    d += `${i === 0 ? 'M' : 'L'}${r1(a[0])} ${r1(a[1])}Q${r1(p[0])} ${r1(p[1])} ${r1(b[0])} ${r1(b[1])}`;
  }
  return `${d}Z`;
}

function diamondCascade(ctx: StyleCtx, rng: SeededRandom, reach: number, idp: string, fromRight: boolean): StyleOutput {
  const { w, h, u } = ctx;
  const defs: string[] = [];
  const parts: string[] = [];
  const base = Math.min(w, h) * (0.22 + ctx.scale * 0.3);
  const n = Math.round(5 + ctx.detail * 9);
  const reachLen = Math.hypot(w, h) * reach * 0.62;
  const corner = { x: fromRight ? w : 0, y: h };
  const dir = { x: fromRight ? -Math.SQRT1_2 : Math.SQRT1_2, y: -Math.SQRT1_2 };
  const perp = { x: -dir.y, y: dir.x };
  const shadowId = `${idp}-sh`;
  defs.push(shadowFilter(shadowId, 0, 6 * u, (10 + 20 * ctx.depth) * u, 0.08 + 0.2 * ctx.depth));

  type Item = { x: number; y: number; s: number; kind: 'solid' | 'glass' | 'outline'; t: number };
  const items: Item[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1);
    const along = reachLen * Math.pow(f, 0.85) * rng.range(0.85, 1.1);
    const side = rng.range(-1, 1) * base * (0.4 + f * 0.9);
    const s = base * lerp(1.15, 0.28, f) * rng.range(0.8, 1.15);
    const roll = rng.next();
    const kind: Item['kind'] = i < 2 ? 'solid' : roll < 0.4 ? 'glass' : roll < 0.75 ? 'solid' : 'outline';
    items.push({ x: corner.x + dir.x * along + perp.x * side, y: corner.y + dir.y * along + perp.y * side, s, kind, t: f });
  }
  // Draw small/far ones first so the big corner shapes sit on top.
  items.sort((a, b) => a.s - b.s);
  items.forEach((it, i) => {
    const color = ctx.tone(lerp(1, 0.35, it.t));
    const rad = it.s * 0.08;
    const d = roundedDiamond(it.x, it.y, it.s, rad);
    if (it.kind === 'outline') {
      parts.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${r1((2 + ctx.depth * 3) * u)}" opacity="0.8"/>`);
    } else if (it.kind === 'glass') {
      parts.push(`<path d="${d}" fill="${color}" opacity="${op(0.35 + ctx.depth * 0.25)}"/>`);
    } else {
      const gid = `${idp}-g${i}`;
      const half = it.s / Math.SQRT2;
      defs.push(linearGradient(gid, it.x - half, it.y - half, it.x + half, it.y + half, [[0, lighten(color, 0.14)], [1, darken(color, 0.1 * ctx.depth)]]));
      parts.push(`<path d="${d}" fill="url(#${gid})" filter="url(#${shadowId})"/>`);
    }
  });
  // Two long accent bars at the same 45deg angle.
  const bars = Math.round(1 + ctx.detail * 2);
  for (let b = 0; b < bars; b++) {
    const along = reachLen * rng.range(0.25, 0.9);
    const side = rng.range(-1, 1) * base;
    const cx = corner.x + dir.x * along + perp.x * side;
    const cy = corner.y + dir.y * along + perp.y * side;
    const len = base * rng.range(0.8, 1.6);
    const th = (5 + ctx.scale * 8) * u;
    const ang = fromRight ? 45 : -45;
    parts.push(
      `<rect x="${r1(cx - len / 2)}" y="${r1(cy - th / 2)}" width="${r1(len)}" height="${r1(th)}" rx="${r1(th / 2)}" fill="${ctx.tone(1)}" opacity="0.85" transform="rotate(${ang} ${r1(cx)} ${r1(cy)})"/>`
    );
  }
  return { defs, body: parts.join(''), count: n + bars };
}

function corporate(ctx: StyleCtx): StyleOutput {
  const fromRight = ctx.rng.chance(0.65);
  const full = ctx.reach >= 0.99;
  const main = diamondCascade(ctx, ctx.rng.fork(1), full ? 0.75 : ctx.reach, `${ctx.id}-a`, fromRight);
  if (!full) return main;
  const echo = diamondCascade({ ...ctx, scale: ctx.scale * 0.6, detail: ctx.detail * 0.5 }, ctx.rng.fork(2), 0.35, `${ctx.id}-b`, fromRight);
  return {
    defs: [...main.defs, ...echo.defs],
    body: `${main.body}<g transform="matrix(-1 0 0 -1 ${ctx.w} ${ctx.h})">${echo.body}</g>`,
    count: main.count + echo.count,
  };
}

/* ----------------------------------------------------------------- bauhaus */

function bauhaus(ctx: StyleCtx): StyleOutput {
  const { w, h, rng } = ctx;
  const cols = Math.round(lerp(9, 3, ctx.scale));
  const cell = Math.min(w, h) / cols;
  const nx = Math.ceil(w / cell);
  const ny = Math.ceil(h / cell);
  const ox = (w - nx * cell) / 2;
  const oy = (h - ny * cell) / 2;
  const pal = visibleColors(ctx, 1.15);
  const all = [ctx.bg, ...pal];
  const parts: string[] = [];
  let count = 0;

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = ox + i * cell;
      const y = oy + j * cell;
      const wgt = ctx.weight((x + cell / 2) / w, (y + cell / 2) / h);
      if (wgt < 0.5) continue;
      if (rng.chance(0.12 * (1 - ctx.depth))) continue;
      const cellBg = rng.chance(0.35) ? ctx.bg : rng.pick(all);
      const others = all.filter((c) => c !== cellBg);
      const fg = rng.pick(others);
      const fg2 = rng.pick(others.filter((c) => c !== fg).length ? others.filter((c) => c !== fg) : others);
      const c = cell;
      const X = r1(x);
      const Y = r1(y);
      const C = r1(c);
      if (cellBg !== ctx.bg) parts.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="${cellBg}"/>`);
      const rot = rng.int(0, 3) * 90;
      const cx = r1(x + c / 2);
      const cy = r1(y + c / 2);
      const g = (inner: string) => `<g transform="rotate(${rot} ${cx} ${cy})">${inner}</g>`;
      const motif = rng.int(0, 7);
      switch (motif) {
        case 0: // quarter circle
          parts.push(g(`<path d="M${X} ${Y}h${C}A${C} ${C} 0 0 1 ${X} ${r1(y + c)}Z" fill="${fg}"/>`));
          break;
        case 1: // half circle
          parts.push(g(`<path d="M${X} ${r1(y + c)}A${r1(c / 2)} ${r1(c / 2)} 0 0 1 ${r1(x + c)} ${r1(y + c)}Z" fill="${fg}"/>`));
          break;
        case 2: // circle with inner dot
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${r1(c * 0.38)}" fill="${fg}"/>`);
          if (rng.chance(0.4 + ctx.detail * 0.5)) parts.push(`<circle cx="${cx}" cy="${cy}" r="${r1(c * 0.16)}" fill="${fg2}"/>`);
          break;
        case 3: // triangle
          parts.push(g(`<path d="M${X} ${Y}L${r1(x + c)} ${r1(y + c)}L${X} ${r1(y + c)}Z" fill="${fg}"/>`));
          break;
        case 4: // two quarter circles (leaf)
          parts.push(g(`<path d="M${X} ${r1(y + c)}A${C} ${C} 0 0 1 ${r1(x + c)} ${Y}A${C} ${C} 0 0 1 ${X} ${r1(y + c)}Z" fill="${fg}"/>`));
          break;
        case 5: // stripes
          for (let s = 0; s < 3; s++) {
            parts.push(g(`<rect x="${r1(x + c * (0.12 + s * 0.29))}" y="${r1(y + c * 0.12)}" width="${r1(c * 0.16)}" height="${r1(c * 0.76)}" fill="${fg}"/>`));
          }
          break;
        case 6: // half and half
          parts.push(g(`<rect x="${X}" y="${Y}" width="${r1(c / 2)}" height="${C}" fill="${fg}"/>`));
          if (rng.chance(ctx.detail)) parts.push(`<circle cx="${cx}" cy="${cy}" r="${r1(c * 0.22)}" fill="${fg2}"/>`);
          break;
        default: // ring
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${r1(c * 0.3)}" fill="none" stroke="${fg}" stroke-width="${r1(c * 0.14)}"/>`);
      }
      count++;
    }
  }
  return { defs: [], body: parts.join(''), count };
}

/* ----------------------------------------------------------------- memphis */

function memphis(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng } = ctx;
  const size = (30 + ctx.scale * 50) * u;
  const minDist = size * lerp(3.4, 1.9, ctx.detail);
  const pts = poissonScatter(rng, w, h, minDist, 400, (x, y) => rng.next() < ctx.weight(x / w, y / h) * 0.95 + 0.02, size);
  const pal = visibleColors(ctx);
  const sw = r1((5 + ctx.depth * 6) * u);
  const parts: string[] = [];
  const kinds = ['squiggle', 'ring', 'dot', 'triangle', 'plus', 'zigzag', 'half', 'dots', 'bar', 'triangle-o'];

  for (const p of pts) {
    const color = rng.pick(pal);
    const s = size * rng.range(0.7, 1.3);
    const rot = Math.round(rng.range(0, 360));
    const X = r1(p.x);
    const Y = r1(p.y);
    const tr = `transform="translate(${X} ${Y}) rotate(${rot})"`;
    const kind = rng.pick(kinds);
    switch (kind) {
      case 'squiggle': {
        let d = `M${r1(-s * 1.2)} 0`;
        const seg = (s * 2.4) / 6;
        for (let k = 0; k < 6; k++) d += `q${r1(seg / 2)} ${r1(k % 2 ? s * 0.45 : -s * 0.45)} ${r1(seg)} 0`;
        parts.push(`<path ${tr} d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`);
        break;
      }
      case 'ring':
        parts.push(`<circle cx="${X}" cy="${Y}" r="${r1(s * 0.5)}" fill="none" stroke="${color}" stroke-width="${sw}"/>`);
        break;
      case 'dot':
        parts.push(`<circle cx="${X}" cy="${Y}" r="${r1(s * 0.3)}" fill="${color}"/>`);
        break;
      case 'triangle':
        parts.push(`<path ${tr} d="M0 ${r1(-s * 0.55)}L${r1(s * 0.5)} ${r1(s * 0.35)}L${r1(-s * 0.5)} ${r1(s * 0.35)}Z" fill="${color}"/>`);
        break;
      case 'triangle-o':
        parts.push(`<path ${tr} d="M0 ${r1(-s * 0.55)}L${r1(s * 0.5)} ${r1(s * 0.35)}L${r1(-s * 0.5)} ${r1(s * 0.35)}Z" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="round"/>`);
        break;
      case 'plus':
        parts.push(`<path ${tr} d="M${r1(-s * 0.4)} 0H${r1(s * 0.4)}M0 ${r1(-s * 0.4)}V${r1(s * 0.4)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`);
        break;
      case 'zigzag': {
        let d = `M${r1(-s)} 0`;
        for (let k = 1; k <= 5; k++) d += `L${r1(-s + (k * 2 * s) / 5)} ${r1(k % 2 ? -s * 0.3 : 0)}`;
        parts.push(`<path ${tr} d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`);
        break;
      }
      case 'half':
        parts.push(`<path ${tr} d="M${r1(-s * 0.5)} 0A${r1(s * 0.5)} ${r1(s * 0.5)} 0 0 1 ${r1(s * 0.5)} 0Z" fill="${color}"/>`);
        break;
      case 'dots': {
        const g = s * 0.32;
        const dots: string[] = [];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dots.push(`<circle cx="${r1(a * g)}" cy="${r1(b * g)}" r="${r1(s * 0.07)}"/>`);
        parts.push(`<g ${tr} fill="${color}">${dots.join('')}</g>`);
        break;
      }
      default:
        parts.push(`<path ${tr} d="M${r1(-s * 0.55)} 0H${r1(s * 0.55)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`);
    }
  }
  return { defs: [], body: parts.join(''), count: pts.length };
}

/* -------------------------------------------------------------- triangles */

function triangleGrid(ctx: StyleCtx): StyleOutput {
  // Modern "geometric tiles": a triangle lattice where a few tiles are coloured.
  const { w, h, rng } = ctx;
  const side = Math.min(w, h) * lerp(0.07, 0.2, ctx.scale);
  const th = (side * Math.sqrt(3)) / 2;
  const cols = Math.ceil(w / (side / 2)) + 2;
  const rows = Math.ceil(h / th) + 1;
  const parts: string[] = [];
  let count = 0;
  const fillRate = lerp(0.18, 0.7, ctx.detail);
  const ang = rng.range(0, 1) < 0.5 ? 1 : -1;
  for (let j = 0; j < rows; j++) {
    for (let i = -1; i < cols; i++) {
      const up = (i + j) % 2 === 0;
      const x = (i * side) / 2;
      const y = j * th;
      const cx = x + side / 2;
      const cy = y + th / 2;
      const nx = clamp(cx / w, 0, 1);
      const ny = clamp(cy / h, 0, 1);
      // Diagonal density gradient: tiles get denser toward one corner.
      const diag = ang > 0 ? (nx + ny) / 2 : (1 - nx + ny) / 2;
      const p = fillRate * (0.25 + 1.2 * diag) * ctx.weight(nx, ny);
      if (!rng.chance(p)) continue;
      const pts = up
        ? `${r1(x)},${r1(y + th)} ${r1(x + side / 2)},${r1(y)} ${r1(x + side)},${r1(y + th)}`
        : `${r1(x)},${r1(y)} ${r1(x + side)},${r1(y)} ${r1(x + side / 2)},${r1(y + th)}`;
      const t = clamp(diag + rng.range(-0.25, 0.25), 0, 1);
      parts.push(`<polygon points="${pts}" fill="${ctx.tone(0.15 + t * 0.85)}" opacity="${op(lerp(0.55, 1, ctx.depth) * rng.range(0.75, 1))}"/>`);
      count++;
    }
  }
  return { defs: [], body: parts.join(''), count };
}

/* ---------------------------------------------------------- modern shapes */

function modernIcon(kind: number, s: number, c1: string, c2: string, sw: number): string {
  const h = s / 2;
  switch (kind) {
    case 0: // rainbow arch
      return [1, 0.68, 0.36]
        .map((f, i) => `<path d="M${r1(-h * f)} ${r1(h)}V0A${r1(h * f)} ${r1(h * f)} 0 0 1 ${r1(h * f)} 0V${r1(h)}" fill="${i % 2 ? c2 : c1}"/>`)
        .join('');
    case 1: { // four-petal flower
      const p = h * 0.5;
      return `<g fill="${c1}"><circle cx="0" cy="${r1(-p)}" r="${r1(p)}"/><circle cx="0" cy="${r1(p)}" r="${r1(p)}"/><circle cx="${r1(-p)}" cy="0" r="${r1(p)}"/><circle cx="${r1(p)}" cy="0" r="${r1(p)}"/></g><circle r="${r1(p * 0.6)}" fill="${c2}"/>`;
    }
    case 2: // sparkle star
      return `<path d="M0 ${r1(-h)}Q${r1(h * 0.12)} ${r1(-h * 0.12)} ${r1(h)} 0Q${r1(h * 0.12)} ${r1(h * 0.12)} 0 ${r1(h)}Q${r1(-h * 0.12)} ${r1(h * 0.12)} ${r1(-h)} 0Q${r1(-h * 0.12)} ${r1(-h * 0.12)} 0 ${r1(-h)}Z" fill="${c1}"/>`;
    case 3: { // burst
      let d = '';
      const n = 14;
      for (let i = 0; i < n * 2; i++) {
        const a = (Math.PI * i) / n;
        const r = i % 2 ? h * 0.7 : h;
        d += `${i ? 'L' : 'M'}${r1(Math.cos(a) * r)} ${r1(Math.sin(a) * r)}`;
      }
      return `<path d="${d}Z" fill="${c1}"/>`;
    }
    case 4: // stacked half circles
      return `<path d="M${r1(-h)} 0A${r1(h)} ${r1(h)} 0 0 1 ${r1(h)} 0Z" fill="${c1}"/><path d="M${r1(-h)} ${r1(h)}A${r1(h)} ${r1(h)} 0 0 1 ${r1(h)} ${r1(h)}Z" fill="${c2}"/>`;
    case 5: // concentric rings
      return [0.92, 0.62, 0.32].map((f) => `<circle r="${r1(h * f)}" fill="none" stroke="${c1}" stroke-width="${r1(sw)}"/>`).join('');
    case 6: // pill
      return `<rect x="${r1(-h * 0.45)}" y="${r1(-h)}" width="${r1(h * 0.9)}" height="${r1(s)}" rx="${r1(h * 0.45)}" fill="${c1}"/>`;
    case 7: { // wavy lines
      let d = '';
      for (let k = -1; k <= 1; k++) {
        d += `M${r1(-h)} ${r1(k * h * 0.5)}`;
        for (let i = 0; i < 4; i++) d += `q${r1(h / 4)} ${r1(i % 2 ? h * 0.25 : -h * 0.25)} ${r1(h / 2)} 0`;
      }
      return `<path d="${d}" fill="none" stroke="${c1}" stroke-width="${r1(sw)}" stroke-linecap="round"/>`;
    }
    case 8: // stairs
      return `<path d="M${r1(-h)} ${r1(h)}V${r1(h / 3)}H${r1(-h / 3)}V${r1(-h / 3)}H${r1(h / 3)}V${r1(-h)}H${r1(h)}V${r1(h)}Z" fill="${c1}"/>`;
    case 9: // quarter circle and dot
      return `<path d="M${r1(-h)} ${r1(h)}V${r1(-h)}A${r1(s)} ${r1(s)} 0 0 1 ${r1(h)} ${r1(h)}Z" fill="${c1}"/><circle cx="${r1(-h * 0.3)}" cy="${r1(h * 0.3)}" r="${r1(h * 0.28)}" fill="${c2}"/>`;
    case 10: { // dot grid
      let dots = '';
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dots += `<circle cx="${r1(a * h * 0.65)}" cy="${r1(b * h * 0.65)}" r="${r1(h * 0.2)}"/>`;
      return `<g fill="${c1}">${dots}</g>`;
    }
    default: // scalloped circle
      return `<circle r="${r1(h * 0.78)}" fill="${c1}"/>${Array.from({ length: 10 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 10;
        return `<circle cx="${r1(Math.cos(a) * h * 0.78)}" cy="${r1(Math.sin(a) * h * 0.78)}" r="${r1(h * 0.22)}" fill="${c1}"/>`;
      }).join('')}<circle r="${r1(h * 0.3)}" fill="${c2}"/>`;
  }
}

function modernShapes(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng } = ctx;
  const cols = Math.round(lerp(8, 3, ctx.scale));
  const cell = Math.min(w, h) / cols;
  const nx = Math.ceil(w / cell);
  const ny = Math.ceil(h / cell);
  const ox = (w - nx * cell) / 2;
  const oy = (h - ny * cell) / 2;
  const pal = visibleColors(ctx);
  const s = cell * 0.7;
  const parts: string[] = [];
  let count = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const cx = ox + (i + 0.5) * cell;
      const cy = oy + (j + 0.5) * cell;
      if (ctx.weight(cx / w, cy / h) < 0.5) continue;
      if (!rng.chance(lerp(0.55, 1, ctx.detail))) continue;
      const c1 = rng.pick(pal);
      const c2 = rng.pick(pal.filter((c) => c !== c1));
      const rot = rng.int(0, 3) * 90;
      parts.push(`<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${rot})">${modernIcon(rng.int(0, 11), s, c1, c2, (3 + ctx.depth * 5) * u)}</g>`);
      count++;
    }
  }
  return { defs: [], body: parts.join(''), count };
}

/* -------------------------------------------------------- chevron corners */

function chevronCorners(ctx: StyleCtx): StyleOutput {
  const { w, h, u } = ctx;
  const M = Math.min(w, h);
  const c = M * lerp(0.12, 0.24, ctx.scale);
  const th = c * lerp(0.18, 0.32, ctx.depth);
  const n = Math.round(1 + ctx.detail * 2);
  const parts: string[] = [];
  // Large faint facets for the light "geometric business" look.
  const facet = ctx.dark ? lighten(ctx.bg, 0.05) : darken(ctx.bg, 0.04);
  parts.push(`<path d="M0 0H${r1(w * 0.55)}L0 ${r1(h * 0.5)}Z" fill="${facet}"/>`);
  parts.push(`<path d="M${w} ${h}H${r1(w * 0.45)}L${w} ${r1(h * 0.5)}Z" fill="${facet}"/>`);
  const chevron = (x: number, y: number, dir: 1 | -1, k: number) => {
    const color = k === 0 ? ctx.tone(1) : ctx.tone(0.7);
    const off = k * th * 1.7 * dir;
    const pts = `M${r1(x + off - c * 0.6 * dir)} ${r1(y - c)}L${r1(x + off + c * 0.4 * dir)} ${r1(y)}L${r1(x + off - c * 0.6 * dir)} ${r1(y + c)}`;
    return `<path d="${pts}" fill="none" stroke="${color}" stroke-width="${r1(th)}" stroke-linejoin="miter" ${k === n - 1 && n > 1 ? `opacity="0.85"` : ''}/>`;
  };
  for (let k = 0; k < n; k++) {
    parts.push(chevron(0, h * 0.28, 1, k));
    parts.push(chevron(w, h * 0.72, -1, k));
  }
  // Halftone patches in the other two corners.
  const spacing = (12 + (1 - ctx.detail) * 8) * u;
  const patch = M * 0.38;
  let d = '';
  const corner = (cx: number, cy: number) => {
    for (let y = cy - patch; y <= cy + patch; y += spacing) {
      for (let x = cx - patch; x <= cx + patch; x += spacing) {
        const f = clamp(1 - Math.hypot(x - cx, y - cy) / patch, 0, 1);
        const r = spacing * 0.38 * f;
        if (r < 0.6 * u) continue;
        d += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
      }
    }
  };
  corner(w, 0);
  corner(0, h);
  parts.push(`<path d="${d}" fill="${ctx.tone(0.6)}" opacity="0.45"/>`);
  return { defs: [], body: parts.join(''), count: n * 2 + 3 };
}

export const GEOMETRIC_ENGINE: EngineDef = {
  id: 'geometric',
  name: 'Geometric',
  shortName: 'Geometric',
  description: 'Corporate diamonds, Bauhaus tiles, Memphis confetti and triangle tiles',
  sliders: {
    detail: { label: 'Amount', hint: 'How many shapes' },
    scale: { label: 'Shape Size', hint: 'How large the shapes are' },
    depth: { label: 'Boldness', hint: 'Shadows, stroke weight and contrast' },
  },
  styles: [
    { id: 'corporate', label: 'Corporate Diamonds', description: 'Overlapping rounded diamonds from a corner', kind: 'anchored', render: corporate },
    { id: 'bauhaus', label: 'Bauhaus Tiles', description: 'Grid of circles, arcs and triangles', kind: 'field', veil: false, render: bauhaus },
    { id: 'memphis', label: 'Memphis Confetti', description: 'Playful squiggles, dots and shapes', kind: 'field', render: memphis },
    { id: 'triangles', label: 'Triangle Tiles', description: 'Triangle lattice fading across the canvas', kind: 'field', render: triangleGrid },
    { id: 'shapes', label: 'Modern Shapes', description: 'Collage of arches, flowers, stars and bursts', kind: 'field', veil: false, render: modernShapes },
    { id: 'chevron', label: 'Chevron Corners', description: 'Bold chevrons with halftone corners', kind: 'field', veil: false, render: chevronCorners },
  ],
};
