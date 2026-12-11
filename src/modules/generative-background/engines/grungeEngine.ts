import { lerp, r1 } from '../core/math';
import { darken, hexToRgb, lighten } from '../core/color';
import { EngineDef, linearGradient, op, radialGradient, StyleCtx, StyleOutput } from '../core/style';

/** Turbulence base frequency so the texture looks the same at any canvas size. */
function freq(ctx: StyleCtx, featurePx: number): string {
  return (1 / (featurePx * ctx.u)).toFixed(5);
}

/* ------------------------------------------------------------------- paper */

function paper(ctx: StyleCtx): StyleOutput {
  const { w, h, id, seed } = ctx;
  const fid = `${id}-f`;
  const fib = `${id}-fib`;
  const vig = `${id}-v`;
  const tint = ctx.dark ? lighten(ctx.bg, 0.25) : darken(ctx.bg, 0.25);
  const defs = [
    `<filter id="${fid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq(ctx, lerp(28, 8, ctx.detail))}" numOctaves="5" seed="${seed % 997}" result="n"/><feDiffuseLighting in="n" surfaceScale="${r1(1 + ctx.depth * 3)}" lighting-color="#fff" result="l"><feDistantLight azimuth="45" elevation="${Math.round(lerp(65, 45, ctx.depth))}"/></feDiffuseLighting><feColorMatrix type="saturate" values="0"/></filter>`,
    `<filter id="${fib}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq(ctx, 400)} ${freq(ctx, 6)}" numOctaves="2" seed="${(seed + 9) % 997}"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.25"/></filter>`,
    radialGradient(vig, w / 2, h / 2, Math.hypot(w, h) * 0.6, [[0.55, tint, 0], [1, tint, 0.18 + ctx.scale * 0.35]]),
  ];
  return {
    defs,
    body: `<rect width="${w}" height="${h}" filter="url(#${fid})" style="mix-blend-mode:multiply" opacity="${op(0.25 + ctx.depth * 0.3)}"/><rect width="${w}" height="${h}" filter="url(#${fib})" opacity="${op(0.06 + ctx.detail * 0.08)}"/><rect width="${w}" height="${h}" fill="url(#${vig})"/>`,
    count: 3,
  };
}

/* ---------------------------------------------------------- grain gradient */

function grainGradient(ctx: StyleCtx): StyleOutput {
  const { w, h, rng, id } = ctx;
  const ang = rng.range(0, Math.PI * 2);
  const cx = w / 2;
  const cy = h / 2;
  const L = Math.hypot(w, h) / 2;
  const gid = `${id}-g`;
  const n = Math.round(2 + ctx.detail * 2);
  const stops: Array<[number, string]> = [];
  for (let i = 0; i <= n; i++) stops.push([i / n, ctx.tone(lerp(0.15, 1, i / n))]);
  const rid = `${id}-r`;
  const ox = w * rng.range(0.2, 0.8);
  const oy = h * rng.range(0.2, 0.8);
  return {
    defs: [
      linearGradient(gid, cx - Math.cos(ang) * L, cy - Math.sin(ang) * L, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L, stops),
      radialGradient(rid, ox, oy, Math.min(w, h) * lerp(0.3, 0.7, ctx.scale), [[0, lighten(ctx.tone(1), 0.25), 0.4 + ctx.depth * 0.5], [1, ctx.tone(1), 0]]),
    ],
    body: `<rect width="${w}" height="${h}" fill="url(#${gid})"/><rect width="${w}" height="${h}" fill="url(#${rid})"/>`,
    count: 2,
  };
}

/* ------------------------------------------------------------------ grunge */

function grunge(ctx: StyleCtx): StyleOutput {
  const { w, h, id, seed, u, rng } = ctx;
  const ink = ctx.tone(1);
  const { r, g, b } = hexToRgb(ink);
  const fid = `${id}-f`;
  const cover = lerp(0.62, 0.42, ctx.detail);
  const sharp = lerp(6, 14, ctx.depth);
  const mid = `${id}-m`;
  const mg = `${id}-mg`;
  const defs = [
    `<filter id="${fid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq(ctx, lerp(220, 60, ctx.scale))}" numOctaves="5" seed="${seed % 997}"/><feColorMatrix type="matrix" values="0 0 0 0 ${(r / 255).toFixed(3)}  0 0 0 0 ${(g / 255).toFixed(3)}  0 0 0 0 ${(b / 255).toFixed(3)}  ${sharp} 0 0 0 ${(-cover * sharp).toFixed(2)}"/></filter>`,
    radialGradient(mg, w / 2, h / 2, Math.hypot(w, h) * 0.55, [[0.35, '#000'], [0.75, '#fff', 0.7], [1, '#fff']]),
    `<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#${mg})"/></mask>`,
  ];
  // A few dry scratches.
  let scratches = '';
  const n = Math.round(4 + ctx.detail * 14);
  for (let i = 0; i < n; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const len = rng.range(60, 260) * u;
    const a = rng.range(-0.5, 0.5) + (rng.chance(0.5) ? 0 : Math.PI / 2);
    scratches += `<path d="M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}" opacity="${op(rng.range(0.2, 0.6))}"/>`;
  }
  const body = `<g mask="url(#${mid})"><rect width="${w}" height="${h}" filter="url(#${fid})"/><g stroke="${ink}" stroke-width="${r1(1.2 * u)}" stroke-linecap="round">${scratches}</g></g>`;
  return { defs, body, count: n + 1 };
}

/* -------------------------------------------------------------------- riso */

function risograph(ctx: StyleCtx): StyleOutput {
  // Overprinted shapes with a rough ink texture, like a riso print.
  const { w, h, u, rng, id, seed } = ctx;
  const fid = `${id}-rough`;
  const defs = [
    `<filter id="${fid}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${freq(ctx, 3)}" numOctaves="1" seed="${seed % 997}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.1" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/><feDisplacementMap in2="n" scale="${r1(6 * u)}"/></filter>`,
  ];
  const parts: string[] = [];
  const n = Math.round(3 + ctx.detail * 5);
  const M = Math.min(w, h);
  for (let i = 0; i < n; i++) {
    const color = ctx.tone(rng.range(0.4, 1));
    const x = rng.range(0.05, 0.95) * w;
    const y = rng.range(0.05, 0.95) * h;
    if (ctx.weight(x / w, y / h) < 0.4) continue;
    const s = M * rng.range(0.12, 0.3) * (0.6 + ctx.scale * 0.8);
    const kind = rng.int(0, 2);
    const shape =
      kind === 0
        ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s / 2)}"/>`
        : kind === 1
          ? `<rect x="${r1(x - s / 2)}" y="${r1(y - s / 2)}" width="${r1(s)}" height="${r1(s * rng.range(0.4, 1))}" transform="rotate(${Math.round(rng.range(-30, 30))} ${r1(x)} ${r1(y)})"/>`
          : `<path d="M${r1(x)} ${r1(y - s / 2)}L${r1(x + s / 2)} ${r1(y + s / 2)}L${r1(x - s / 2)} ${r1(y + s / 2)}Z"/>`;
    parts.push(`<g fill="${color}" opacity="${op(0.75 + ctx.depth * 0.2)}" style="mix-blend-mode:multiply">${shape}</g>`);
  }
  return { defs, body: `<g filter="url(#${fid})">${parts.join('')}</g>`, count: parts.length };
}

export const GRUNGE_ENGINE: EngineDef = {
  id: 'grunge',
  name: 'Texture',
  shortName: 'Texture',
  description: 'Paper, grainy gradients, distressed grunge and riso print',
  sliders: {
    detail: { label: 'Detail', hint: 'Texture fineness and amount' },
    scale: { label: 'Scale', hint: 'Size of stains, glow and vignette' },
    depth: { label: 'Strength', hint: 'How strong the texture is' },
  },
  styles: [
    { id: 'grain-gradient', label: 'Noise Gradient', description: 'Smooth gradient with heavy grain', kind: 'field', veil: false, grain: 60, render: grainGradient },
    { id: 'paper', label: 'Paper', description: 'Natural paper fibre texture', kind: 'field', veil: false, grain: 8, render: paper },
    { id: 'grunge', label: 'Distressed', description: 'Grunge stains around the edges', kind: 'field', veil: false, grain: 12, render: grunge },
    { id: 'riso', label: 'Riso Print', description: 'Overprinted rough ink shapes', kind: 'field', grain: 30, render: risograph },
  ],
};

