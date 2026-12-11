import { clamp, lerp, r1, smoothstep } from '../core/math';
import { lighten } from '../core/color';
import { fbm, poissonScatter } from '../core/random';
import { blurFilter, EngineDef, linearGradient, op, radialGradient, StyleCtx, StyleOutput } from '../core/style';

const MAX_DOTS = 9000;

/* ---------------------------------------------------------------- halftone */

function halftone(ctx: StyleCtx): StyleOutput {
  const { w, h, u, reach, seed, id } = ctx;
  let spacing = lerp(30, 11, ctx.detail) * u;
  spacing = Math.max(spacing, Math.sqrt((w * h) / MAX_DOTS));
  const rowH = spacing * 0.866;
  const maxR = spacing * lerp(0.38, 0.62, ctx.scale);
  const full = reach >= 0.99;
  const top = h * (1 - reach);
  const gid = `${id}-g`;
  const defs = [linearGradient(gid, 0, top, w, h, [[0, ctx.tone(0.7)], [1, ctx.tone(1)]])];
  let d = '';
  let count = 0;
  for (let j = 0, y = top - spacing; y < h + spacing; j++, y += rowH) {
    for (let x = (j % 2) * spacing * 0.5 - spacing; x < w + spacing; x += spacing) {
      const ny = clamp((y - top) / (h - top || 1), 0, 1);
      const nx = x / w;
      let g = full ? clamp((ny * 0.75 + nx * 0.35) - 0.1, 0, 1) : ny;
      g = smoothstep(0.05, 1, g);
      g *= 0.85 + 0.3 * (fbm(x / (200 * u), y / (200 * u), seed, 2) - 0.5);
      const r = maxR * Math.pow(clamp(g, 0, 1), 1.1);
      if (r < 0.5 * u) continue;
      d += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
      count++;
    }
  }
  return { defs, body: `<path d="${d}" fill="url(#${gid})" opacity="${op(0.7 + ctx.depth * 0.3)}"/>`, count };
}

/* ---------------------------------------------------------------- dot grid */

function dotGrid(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, id } = ctx;
  let spacing = lerp(52, 22, ctx.detail) * u;
  spacing = Math.max(spacing, Math.sqrt((w * h) / MAX_DOTS));
  const r = (2.5 + ctx.scale * 6) * u;
  const cx = w * rng.range(0.2, 0.8);
  const cy = h * rng.range(0.2, 0.8);
  const R = Math.hypot(w, h) * 0.6;
  const glowId = `${id}-glow`;
  const glow = ctx.dark ? lighten(ctx.tone(1), 0.1) : ctx.tone(0.35);
  const defs = [radialGradient(glowId, cx, cy, R * 0.8, [[0, glow, 0.35 + ctx.depth * 0.3], [1, glow, 0]])];
  let d = '';
  let count = 0;
  for (let y = spacing / 2; y < h; y += spacing) {
    for (let x = spacing / 2; x < w; x += spacing) {
      const f = 1 - clamp(Math.hypot(x - cx, y - cy) / R, 0, 1);
      const rr = r * (0.45 + 0.75 * f);
      d += `M${r1(x - rr)} ${r1(y)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0`;
      count++;
    }
  }
  return {
    defs,
    body: `<rect width="${w}" height="${h}" fill="url(#${glowId})"/><path d="${d}" fill="${ctx.tone(1)}" opacity="${op(0.55 + ctx.depth * 0.45)}"/>`,
    count,
  };
}

/* ------------------------------------------------------------------- bokeh */

function bokeh(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, id } = ctx;
  const n = Math.round(18 + ctx.detail * 60);
  const base = (18 + ctx.scale * 70) * u;
  const defs = [blurFilter(`${id}-b1`, base * 0.12), blurFilter(`${id}-b2`, base * 0.45), blurFilter(`${id}-b3`, base * 0.9)];
  const bgId = `${id}-bg`;
  defs.push(radialGradient(bgId, w * rng.range(0.3, 0.7), h * rng.range(0.3, 0.7), Math.hypot(w, h) * 0.7, [[0, ctx.tone(0.3), 0.6], [1, ctx.bg, 0]]));
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="url(#${bgId})"/>`];
  const pts = poissonScatter(rng, w, h, base * 0.9, n, (x, y) => rng.next() < ctx.weight(x / w, y / h) + 0.05, base);
  pts.sort(() => rng.next() - 0.5);
  pts.forEach((p, i) => {
    const layer = i % 3;
    const r = base * rng.range(0.4, 1.3) * (layer === 2 ? 1.6 : 1);
    const color = ctx.tone(rng.range(0.5, 1));
    const o = layer === 0 ? rng.range(0.35, 0.7) : rng.range(0.2, 0.45);
    parts.push(`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r)}" fill="${color}" opacity="${op(o * (0.6 + ctx.depth * 0.5))}" filter="url(#${id}-b${layer + 1})"/>`);
    if (layer === 0 && rng.chance(0.4)) {
      parts.push(`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r)}" fill="none" stroke="${lighten(color, 0.4)}" stroke-width="${r1(1.5 * u)}" opacity="0.35"/>`);
    }
  });
  return { defs, body: parts.join(''), count: pts.length };
}

/* ---------------------------------------------------------------- dot wave */

function dotWave(ctx: StyleCtx): StyleOutput {
  const { w, h, u, reach, rng, id } = ctx;
  const cols = Math.round(50 + ctx.detail * 70);
  const rows = Math.round(18 + ctx.detail * 26);
  const top = h * (1 - reach * (reach >= 0.99 ? 0.8 : 1));
  const amp = h * reach * (0.05 + ctx.scale * 0.12);
  const k1 = rng.range(1.5, 3);
  const k2 = rng.range(2, 4);
  const p1 = rng.range(0, 6.28);
  const p2 = rng.range(0, 6.28);
  const gid = `${id}-g`;
  const defs = [linearGradient(gid, 0, 0, w, 0, [[0, ctx.tone(0.6)], [0.5, ctx.tone(1)], [1, ctx.tone(0.75)]])];
  let d = '';
  let count = 0;
  for (let j = 0; j < rows; j++) {
    const z = j / (rows - 1); // 0 far, 1 near
    const persp = 0.35 + 0.9 * z;
    const baseY = top + (h - top) * (0.15 + 0.85 * Math.pow(z, 1.4));
    const r = (0.6 + ctx.depth * 1.4 + 2.2 * z) * u;
    for (let i = 0; i < cols; i++) {
      const xN = i / (cols - 1) - 0.5;
      const sx = w / 2 + xN * w * 1.35 * persp;
      if (sx < -10 * u || sx > w + 10 * u) continue;
      const height = Math.sin(xN * Math.PI * k1 + p1 + z * 2.2) * 0.6 + Math.sin(xN * Math.PI * k2 - z * 3 + p2) * 0.4;
      const sy = baseY - height * amp * persp;
      d += `M${r1(sx - r)} ${r1(sy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
      count++;
    }
  }
  return { defs, body: `<path d="${d}" fill="url(#${gid})"/>`, count };
}

/* ----------------------------------------------------------------- streaks */

function streaks(ctx: StyleCtx): StyleOutput {
  // Speed streaks and a halftone patch rising from one corner.
  const { w, h, u, reach, rng, id } = ctx;
  const ang = -Math.PI / 6;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const corner = { x: w, y: h };
  const ext = Math.hypot(w, h * reach);
  const n = Math.round(14 + ctx.detail * 40);
  const parts: string[] = [];
  const defs: string[] = [];
  const gid = `${id}-s`;
  defs.push(linearGradient(gid, 0, 0, 1, 0, [[0, ctx.tone(1), 0], [0.6, ctx.tone(1), 0.9], [1, ctx.tone(0.8), 0.2]]).replace('gradientUnits="userSpaceOnUse"', 'gradientUnits="objectBoundingBox"'));
  for (let i = 0; i < n; i++) {
    const along = rng.range(0, ext * 0.9);
    const across = rng.range(0, ext * 0.45) * Math.pow(rng.next(), 0.6);
    const x = corner.x - along * cos * 0.4 - across * sin * -1;
    const y = corner.y - across * Math.abs(cos) * 0.6 - along * 0.05;
    const len = ext * rng.range(0.15, 0.5) * (0.6 + ctx.scale * 0.6);
    const th = rng.range(1, 6 + ctx.depth * 10) * u;
    parts.push(`<rect x="${r1(x - len)}" y="${r1(y)}" width="${r1(len)}" height="${r1(th)}" rx="${r1(th / 2)}" fill="url(#${gid})" transform="rotate(${r1((ang * 180) / Math.PI)} ${r1(x)} ${r1(y)})" opacity="${op(rng.range(0.4, 1))}"/>`);
  }
  // Halftone patch.
  const spacing = (10 + (1 - ctx.detail) * 8) * u;
  const patch = ext * 0.35;
  let dots = '';
  for (let y = h - patch; y < h + spacing; y += spacing) {
    for (let x = w - patch * 1.2; x < w + spacing; x += spacing) {
      const f = clamp(1 - Math.hypot(w - x, h - y) / patch, 0, 1);
      const r = spacing * 0.42 * f;
      if (r < 0.6 * u) continue;
      dots += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
    }
  }
  const washId = `${id}-w`;
  defs.push(radialGradient(washId, w, h, ext * 0.8, [[0, ctx.tone(0.5), 0.55], [1, ctx.tone(0.3), 0]]));
  return {
    defs,
    body: `<rect width="${w}" height="${h}" fill="url(#${washId})"/><path d="${dots}" fill="${ctx.tone(0.75)}" opacity="0.55"/>${parts.join('')}`,
    count: n + 1,
  };
}

export const PARTICLE_ENGINE: EngineDef = {
  id: 'particle',
  name: 'Dots & Particles',
  shortName: 'Dots',
  description: 'Halftone, dot grids, bokeh, 3D dot waves and speed streaks',
  sliders: {
    detail: { label: 'Density', hint: 'How many dots' },
    scale: { label: 'Dot Size', hint: 'Dot size and wave height' },
    depth: { label: 'Intensity', hint: 'Opacity and contrast' },
  },
  styles: [
    { id: 'halftone', label: 'Halftone', description: 'Dots growing toward an edge', kind: 'anchored', render: halftone },
    { id: 'dot-wave', label: '3D Dot Wave', description: 'Tech-style dotted landscape', kind: 'anchored', render: dotWave },
    { id: 'dot-grid', label: 'Dot Grid', description: 'Clean dot grid with a soft glow', kind: 'field', render: dotGrid },
    { id: 'bokeh', label: 'Bokeh Lights', description: 'Soft out-of-focus light circles', kind: 'field', render: bokeh },
    { id: 'streaks', label: 'Speed Streaks', description: 'Motion streaks and halftone in a corner', kind: 'anchored', render: streaks },
  ],
};
