import { clamp, lerp, pointsToSmoothBezierPath, r1 } from '../core/math';
import { contrastRatio, lighten, mix } from '../core/color';
import { poissonScatter } from '../core/random';
import { blurFilter, EngineDef, linearGradient, op, radialGradient, StyleCtx, StyleOutput } from '../core/style';

function blobColors(ctx: StyleCtx): string[] {
  const list = ctx.colors.filter((c) => contrastRatio(c, ctx.bg) > 1.15);
  return list.length >= 2 ? list : ctx.ramp;
}

/* -------------------------------------------------------------------- mesh */

function meshGradientBody(ctx: StyleCtx, idp: string, intensity = 1): StyleOutput {
  const { w, h, rng } = ctx;
  const M = Math.max(w, h);
  const n = Math.round(3 + ctx.detail * 4);
  const colors = rng.shuffle(blobColors(ctx));
  const blur = M * lerp(0.07, 0.16, ctx.scale);
  const defs = [blurFilter(`${idp}-b`, blur, 80)];
  const pts = poissonScatter(rng, w, h, M * 0.28, n, (x, y) => rng.next() < ctx.weight(x / w, y / h) + 0.25, M * 0.1);
  const base = mix(ctx.bg, colors[0], 0.35 * intensity);
  const parts = [`<rect x="${r1(-w * 0.2)}" y="${r1(-h * 0.2)}" width="${r1(w * 1.4)}" height="${r1(h * 1.4)}" fill="${base}"/>`];
  pts.forEach((p, i) => {
    const r = M * rng.range(0.22, 0.42);
    parts.push(`<ellipse cx="${r1(p.x)}" cy="${r1(p.y)}" rx="${r1(r * rng.range(0.9, 1.5))}" ry="${r1(r)}" fill="${colors[(i + 1) % colors.length]}" opacity="${op(lerp(0.65, 1, ctx.depth) * intensity)}"/>`);
  });
  return { defs, body: `<g filter="url(#${idp}-b)">${parts.join('')}</g>`, count: pts.length };
}

function meshGradient(ctx: StyleCtx): StyleOutput {
  return meshGradientBody(ctx, ctx.id);
}

/* ------------------------------------------------------------------ aurora */

function aurora(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, id } = ctx;
  const n = Math.round(2 + ctx.detail * 3);
  const colors = blobColors(ctx);
  const defs = [blurFilter(`${id}-b`, h * lerp(0.035, 0.07, ctx.scale), 80), blurFilter(`${id}-c`, h * 0.012, 80)];
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const baseY = h * lerp(0.25, 0.7, (i + 0.5) / n) + rng.range(-0.05, 0.05) * h;
    const amp = h * rng.range(0.06, 0.16);
    const k = rng.range(0.8, 1.6);
    const p = rng.range(0, 6.28);
    const pts = [];
    for (let s = 0; s <= 20; s++) {
      const x = lerp(-0.1 * w, 1.1 * w, s / 20);
      pts.push({ x, y: baseY + Math.sin((x / w) * Math.PI * 2 * k + p) * amp });
    }
    const d = pointsToSmoothBezierPath(pts);
    const color = colors[(i + 1) % colors.length];
    const sw = h * lerp(0.1, 0.22, ctx.scale);
    const gid = `${id}-g${i}`;
    defs.push(linearGradient(gid, 0, 0, w, 0, [[0, color, 0], [0.3, color, 1], [0.7, lighten(color, 0.15), 1], [1, color, 0.2]]));
    parts.push(`<path d="${d}" fill="none" stroke="url(#${gid})" stroke-width="${r1(sw)}" stroke-linecap="round" opacity="${op(0.55 + ctx.depth * 0.35)}" filter="url(#${id}-b)"/>`);
    parts.push(`<path d="${d}" fill="none" stroke="url(#${gid})" stroke-width="${r1(sw * 0.12)}" opacity="${op(0.3 + ctx.depth * 0.3)}" filter="url(#${id}-c)" transform="translate(0 ${r1(-sw * 0.25)})"/>`);
  }
  // Stars.
  let stars = '';
  const starCount = Math.round(ctx.dark ? 40 + ctx.detail * 90 : 0);
  for (let s = 0; s < starCount; s++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h * 0.75);
    stars += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rng.range(0.6, 2) * u)}" opacity="${op(rng.range(0.25, 0.9))}"/>`;
  }
  return { defs, body: `<g fill="#fff">${stars}</g><g style="mix-blend-mode:screen">${parts.join('')}</g>`, count: n + starCount };
}

/* ------------------------------------------------------------------ fluted */

function fluted(ctx: StyleCtx): StyleOutput {
  const { w, u, id } = ctx;
  const base = meshGradientBody(ctx, `${id}-m`);
  const rib = lerp(90, 22, ctx.detail) * u;
  const pid = `${id}-p`;
  const gid = `${id}-rg`;
  const s = 0.18 + ctx.depth * 0.3;
  const defs = [
    ...base.defs,
    `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="${op(s * 0.9)}"/><stop offset="0.35" stop-color="#fff" stop-opacity="${op(s * 0.9)}"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${op(s * 0.6)}"/></linearGradient>`,
    `<pattern id="${pid}" patternUnits="userSpaceOnUse" width="${r1(rib)}" height="10"><rect width="${r1(rib)}" height="10" fill="url(#${gid})"/></pattern>`,
  ];
  return { defs, body: `${base.body}<rect width="${w}" height="${ctx.h}" fill="url(#${pid})"/>`, count: base.count + 1 };
}

/* -------------------------------------------------------------------- glow */

function glow(ctx: StyleCtx): StyleOutput {
  const { w, h, rng, id } = ctx;
  const M = Math.min(w, h);
  const colors = blobColors(ctx);
  const pts = poissonScatter(rng, w, h, M * 0.4, 2 + Math.round(ctx.detail), (x, y) => ctx.weight(x / w, y / h) > 0.6, 0);
  if (pts.length === 0) pts.push({ x: w * 0.7, y: h * 0.7 });
  const defs: string[] = [];
  const parts: string[] = [];
  pts.forEach((p, i) => {
    const R = M * lerp(0.35, 0.75, ctx.scale) * (i === 0 ? 1 : 0.6);
    const c1 = colors[(i * 2 + 1) % colors.length];
    const c2 = colors[(i * 2 + 2) % colors.length];
    const gid = `${id}-g${i}`;
    defs.push(radialGradient(gid, p.x, p.y, R, [[0, lighten(c1, 0.25)], [0.45, c1, 0.95], [0.75, c2, 0.5 * ctx.depth + 0.2], [1, c2, 0]]));
    parts.push(`<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(R)}" fill="url(#${gid})"/>`);
  });
  return { defs, body: parts.join(''), count: pts.length };
}

/* ------------------------------------------------------------------- prism */

function prism(ctx: StyleCtx): StyleOutput {
  // Pastel gradient crossed by soft diagonal light beams.
  const { w, h, rng, id } = ctx;
  const colors = blobColors(ctx);
  const soft = (c: string) => lighten(c, 0.35 - ctx.depth * 0.25);
  const gid = `${id}-bg`;
  const defs = [
    linearGradient(gid, 0, 0, w, h, colors.slice(0, 4).map((c, i, a) => [i / (a.length - 1), soft(c)] as [number, string])),
  ];
  const beam = `${id}-beam`;
  defs.push(
    `<linearGradient id="${beam}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="${op(0.45 + ctx.depth * 0.3)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  );
  const glowId = `${id}-gl`;
  defs.push(radialGradient(glowId, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.45, [[0, '#fff', 0.85], [0.6, '#fff', 0.35], [1, '#fff', 0]]));
  const ang = rng.chance(0.5) ? -35 : 35;
  const n = Math.round(4 + ctx.detail * 10);
  const L = Math.hypot(w, h) * 1.6;
  const parts = [`<rect width="${w}" height="${h}" fill="url(#${gid})"/>`];
  const beams: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = rng.next();
    const nearEdge = t < 0.5 ? t * 0.6 : 0.7 + (t - 0.5) * 0.6;
    const cx = w * nearEdge;
    const cy = h * (ang < 0 ? nearEdge : 1 - nearEdge);
    const bw = Math.min(w, h) * rng.range(0.015, 0.12) * (0.6 + ctx.scale);
    beams.push(`<rect x="${r1(cx - bw / 2)}" y="${r1(cy - L / 2)}" width="${r1(bw)}" height="${r1(L)}" fill="url(#${beam})" transform="rotate(${ang} ${r1(cx)} ${r1(cy)})" opacity="${op(rng.range(0.5, 1))}"/>`);
  }
  parts.push(...beams);
  parts.push(`<rect width="${w}" height="${h}" fill="url(#${glowId})"/>`);
  return { defs, body: parts.join(''), count: n + 2 };
}

/* ------------------------------------------------------------------ dreamy */

function dreamy(ctx: StyleCtx): StyleOutput {
  // Pastel gradient with halftone corners and floating bubbles.
  const { w, h, u, rng, id } = ctx;
  const mesh = meshGradientBody({ ...ctx, depth: ctx.depth * 0.6 }, `${id}-m`, 0.8);
  const defs = [...mesh.defs];
  const wash = `${id}-w`;
  defs.push(radialGradient(wash, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.5, [[0, '#fff', 0.7], [1, '#fff', 0]]));
  const parts = [mesh.body, `<rect width="${w}" height="${h}" fill="url(#${wash})"/>`];
  const spacing = (12 + (1 - ctx.detail) * 10) * u;
  const patch = Math.min(w, h) * (0.3 + ctx.scale * 0.2);
  const corner = (cx: number, cy: number) => {
    let d = '';
    for (let y = cy - patch; y <= cy + patch; y += spacing) {
      for (let x = cx - patch; x <= cx + patch; x += spacing) {
        const f = clamp(1 - Math.hypot(x - cx, y - cy) / patch, 0, 1);
        const r = spacing * 0.38 * f;
        if (r < 0.6 * u) continue;
        d += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
      }
    }
    return d;
  };
  parts.push(`<path d="${corner(0, 0)}${corner(w, h)}" fill="#fff" opacity="0.55"/>`);
  const bubbles = Math.round(4 + ctx.detail * 10);
  for (let i = 0; i < bubbles; i++) {
    const x = rng.chance(0.5) ? rng.range(0, w * 0.25) : rng.range(w * 0.75, w);
    const y = rng.range(0, h);
    if (ctx.weight(x / w, y / h) < 0.5) continue;
    const r = rng.range(6, 30) * u * (0.6 + ctx.scale);
    parts.push(`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#fff" opacity="${op(rng.range(0.25, 0.6))}"/>`);
  }
  return { defs, body: parts.join(''), count: mesh.count + bubbles + 2 };
}

export const AURORA_ENGINE: EngineDef = {
  id: 'aurora',
  name: 'Gradients',
  shortName: 'Gradient',
  description: 'Mesh gradients, aurora, fluted glass, glow orbs, prism beams and dreamy pastels',
  sliders: {
    detail: { label: 'Colour Spots', hint: 'How many colour areas, ribs or beams' },
    scale: { label: 'Softness', hint: 'Blur and size of the colour areas' },
    depth: { label: 'Vividness', hint: 'Colour strength and contrast' },
  },
  styles: [
    { id: 'mesh', label: 'Mesh Gradient', description: 'Soft blended colour spots', kind: 'field', veil: false, grain: 22, render: meshGradient },
    { id: 'prism', label: 'Prism Beams', description: 'Pastel gradient with diagonal light beams', kind: 'field', veil: false, grain: 0, render: prism },
    { id: 'dreamy', label: 'Dreamy Pastel', description: 'Pastel blend, halftone corners and bubbles', kind: 'field', veil: false, grain: 0, render: dreamy },
    { id: 'aurora', label: 'Aurora', description: 'Glowing aurora curtains and stars', kind: 'field', veil: false, grain: 14, render: aurora },
    { id: 'fluted', label: 'Fluted Glass', description: 'Colour seen through ribbed glass', kind: 'field', veil: false, grain: 10, render: fluted },
    { id: 'glow', label: 'Grainy Glow', description: 'Grainy gradient orbs', kind: 'field', veil: false, grain: 45, render: glow },
  ],
};

