import { SeededRandom } from '../core/random';
import { clamp, lerp, Point2D, pointsToSmoothBezierPath, r1 } from '../core/math';
import { darken, lighten, mix } from '../core/color';
import { EngineDef, linearGradient, op, shadowFilter, StyleCtx, StyleOutput } from '../core/style';

/** A smooth periodic curve made of a few harmonics, returning offsets in [-amp, amp]. */
function makeWave(rng: SeededRandom, width: number, cycles: number, amp: number) {
  const k = (Math.PI * 2 * cycles) / width;
  const comps = [
    { k, p: rng.range(0, Math.PI * 2), a: 1 },
    { k: k * rng.range(1.7, 2.3), p: rng.range(0, Math.PI * 2), a: rng.range(0.25, 0.45) },
    { k: k * rng.range(3.1, 3.9), p: rng.range(0, Math.PI * 2), a: rng.range(0.05, 0.14) },
  ];
  const norm = comps.reduce((s, c) => s + c.a, 0);
  return (x: number) => (amp * comps.reduce((s, c) => s + c.a * Math.sin(c.k * x + c.p), 0)) / norm;
}

function sampleX(w: number, steps: number, overscan = 0.04): number[] {
  const xs: number[] = [];
  for (let i = 0; i <= steps; i++) xs.push(lerp(-w * overscan, w * (1 + overscan), i / steps));
  return xs;
}

/* ---------------------------------------------------------------- papercut */

function papercut(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng, reach, id } = ctx;
  const n = Math.round(4 + ctx.detail * 6);
  const top = h * (1 - reach);
  const span = h * reach;
  const spacing = (span * 0.86) / n;
  const amp = spacing * (0.35 + ctx.scale * 0.9);
  const defs: string[] = [];
  const parts: string[] = [];
  const shadowId = `${id}-sh`;
  defs.push(shadowFilter(shadowId, 0, -(3 + ctx.depth * 9) * u, (6 + ctx.depth * 18) * u, 0.1 + ctx.depth * 0.28));
  const xs = sampleX(w, 40);
  const shared = makeWave(rng.fork(99), w, rng.range(0.6, 1.1), amp * 0.55);

  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 1 : i / (n - 1);
    const base = top + span * (0.06 + (0.86 * (i + 0.5)) / n);
    const own = makeWave(rng.fork(i + 1), w, rng.range(0.8, 1.9), amp);
    const pts: Point2D[] = xs.map((x) => ({ x, y: base + own(x) + shared(x) }));
    const color = ctx.tone(0.08 + t * 0.92);
    const gid = `${id}-g${i}`;
    defs.push(
      linearGradient(gid, 0, base - amp, 0, h, [
        [0, lighten(color, 0.04 * ctx.depth)],
        [1, darken(color, 0.06 + 0.1 * ctx.depth)],
      ])
    );
    const d = `${pointsToSmoothBezierPath(pts)}L${r1(w * 1.05)} ${r1(h + 20 * u)}L${r1(-w * 0.05)} ${r1(h + 20 * u)}Z`;
    parts.push(`<path d="${d}" fill="url(#${gid})"${i > 0 ? ` filter="url(#${shadowId})"` : ''}/>`);
  }
  return { defs, body: parts.join(''), count: n };
}

/* ------------------------------------------------------------------ swoosh */

function swooshBlock(ctx: StyleCtx, reach: number, rng: SeededRandom, idp: string): StyleOutput {
  const { w, h, u } = ctx;
  const defs: string[] = [];
  const parts: string[] = [];
  const steps = 36;
  const xs = sampleX(w, steps, 0.06);
  const lift = h * reach;
  const cycles = rng.range(0.45, 0.75);
  const phase = rng.range(-0.4, 0.4);
  const fanRight = rng.chance(0.5);
  // Centre line: one sweeping hump, as on corporate flyers.
  const centre = (x: number) => {
    const nx = x / w;
    const s = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (cycles * nx) + phase * Math.PI - Math.PI / 2);
    return h - lift * (0.28 + 0.42 * s);
  };
  const fan = (x: number) => {
    const nx = clamp(x / w, 0, 1);
    const f = fanRight ? nx : 1 - nx;
    return 0.25 + 0.75 * f * f;
  };
  const gap = lift * (0.08 + ctx.scale * 0.12);
  const curve = (offset: number) => xs.map((x) => ({ x, y: centre(x) - offset * gap * fan(x) }));
  const bandPath = (upper: Point2D[], lower: Point2D[]) =>
    `${pointsToSmoothBezierPath(upper)}L${r1(lower[lower.length - 1].x)} ${r1(lower[lower.length - 1].y)}${pointsToSmoothBezierPath([...lower].reverse(), 1, false, true)}Z`;

  const bold = ctx.tone(1);
  const mid = ctx.tone(0.7);
  const soft = ctx.tone(0.4);
  const shadowId = `${idp}-sh`;
  defs.push(shadowFilter(shadowId, 0, -4 * u, (8 + 16 * ctx.depth) * u, 0.12 + 0.22 * ctx.depth));

  // Back band (softest), widest fan.
  const c0 = curve(0);
  const c1 = curve(1);
  const c2 = curve(2.1);
  const gSoft = `${idp}-gs`;
  defs.push(linearGradient(gSoft, 0, 0, w, 0, [[0, soft, 0.55], [1, mix(soft, mid, 0.5), 0.85]]));
  parts.push(`<path d="${bandPath(c2, c1)}" fill="url(#${gSoft})"/>`);

  const gMid = `${idp}-gm`;
  defs.push(linearGradient(gMid, 0, 0, w, 0, fanRight ? [[0, mid], [1, lighten(mid, 0.12)]] : [[0, lighten(mid, 0.12)], [1, mid]]));
  parts.push(`<path d="${bandPath(c1, c0)}" fill="url(#${gMid})" filter="url(#${shadowId})"/>`);

  // Main body down to the edge.
  const gBold = `${idp}-gb`;
  defs.push(
    linearGradient(gBold, 0, h - lift, w * 0.4, h, [
      [0, lighten(bold, 0.1 * ctx.depth)],
      [1, darken(bold, 0.12 * ctx.depth)],
    ])
  );
  parts.push(
    `<path d="${pointsToSmoothBezierPath(c0)}L${r1(w * 1.1)} ${r1(h + 30 * u)}L${r1(-w * 0.1)} ${r1(h + 30 * u)}Z" fill="url(#${gBold})" filter="url(#${shadowId})"/>`
  );
  // Highlight edge and thin accent lines above the bands.
  parts.push(
    `<path d="${pointsToSmoothBezierPath(curve(0.12))}" fill="none" stroke="${ctx.dark ? lighten(bold, 0.5) : '#FFFFFF'}" stroke-width="${r1(3 * u)}" opacity="0.7"/>`
  );
  const lines = Math.round(1 + ctx.detail * 5);
  for (let i = 0; i < lines; i++) {
    const off = 2.4 + i * (0.35 + ctx.scale * 0.2);
    parts.push(
      `<path d="${pointsToSmoothBezierPath(curve(off))}" fill="none" stroke="${i === 0 ? bold : mid}" stroke-width="${r1((i === 0 ? 3.2 : 1.6) * u)}" opacity="${op(0.85 - i * 0.12)}"/>`
    );
  }
  return { defs, body: parts.join(''), count: 4 + lines };
}

function swoosh(ctx: StyleCtx): StyleOutput {
  const main = swooshBlock(ctx, ctx.reach >= 0.99 ? 0.62 : ctx.reach, ctx.rng.fork(1), `${ctx.id}-a`);
  if (ctx.reach < 0.99) return main;
  // Full design: echo a smaller swoosh in the opposite corner.
  const echo = swooshBlock({ ...ctx, detail: ctx.detail * 0.4 }, 0.26, ctx.rng.fork(2), `${ctx.id}-b`);
  return {
    defs: [...main.defs, ...echo.defs],
    body: `${main.body}<g transform="matrix(-1 0 0 -1 ${ctx.w} ${ctx.h})">${echo.body}</g>`,
    count: main.count + echo.count,
  };
}

/* ------------------------------------------------------------------ ribbon */

function ribbonBand(ctx: StyleCtx, rng: SeededRandom, idp: string, lineCount: number, thickness: number, centreY: (nx: number) => number) {
  const { w, u } = ctx;
  const xs = sampleX(w, 30, 0.08);
  const ampA = thickness * rng.range(0.6, 1.1);
  const waveA = makeWave(rng.fork(1), w, rng.range(0.7, 1.2), ampA);
  const waveB = makeWave(rng.fork(2), w, rng.range(0.7, 1.2), ampA * rng.range(0.8, 1.3));
  const gid = `${idp}-g`;
  const ramp = [ctx.tone(0.55), ctx.tone(1), ctx.tone(0.75)];
  const defs = [linearGradient(gid, 0, 0, w, 0, [[0, ramp[0]], [0.5, ramp[1]], [1, ramp[2]]])];
  const parts: string[] = [];
  const sw = (0.6 + ctx.depth * 1.4) * u;
  for (let i = 0; i < lineCount; i++) {
    const t = i / Math.max(1, lineCount - 1);
    const pts = xs.map((x) => {
      const nx = x / w;
      const a = centreY(nx) - thickness * 0.5 + waveA(x);
      const b = centreY(nx) + thickness * 0.5 + waveB(x);
      return { x, y: lerp(a, b, t) };
    });
    const fade = 0.35 + 0.65 * Math.sin(Math.PI * t);
    parts.push(`<path d="${pointsToSmoothBezierPath(pts)}" opacity="${op(fade)}"/>`);
  }
  return {
    defs,
    body: `<g fill="none" stroke="url(#${gid})" stroke-width="${r1(sw)}">${parts.join('')}</g>`,
    count: lineCount,
  };
}

function ribbon(ctx: StyleCtx): StyleOutput {
  const { h, reach } = ctx;
  const lines = Math.round(40 + ctx.detail * 90);
  const thickness = h * (0.1 + ctx.scale * 0.2) * Math.max(0.55, reach);
  const full = reach >= 0.99;
  const centre = full
    ? (nx: number) => h * (0.72 - 0.42 * nx)
    : (nx: number) => h - h * reach * (0.5 + 0.08 * (nx - 0.5));
  const a = ribbonBand(ctx, ctx.rng.fork(1), `${ctx.id}-a`, lines, thickness, centre);
  if (ctx.detail < 0.45) return a;
  const centre2 = full
    ? (nx: number) => h * (0.82 - 0.4 * nx)
    : (nx: number) => h - h * reach * (0.32 + 0.1 * (0.5 - nx));
  const b = ribbonBand(ctx, ctx.rng.fork(2), `${ctx.id}-b`, Math.round(lines * 0.45), thickness * 0.6, centre2);
  return { defs: [...a.defs, ...b.defs], body: `<g opacity="0.55">${b.body}</g>${a.body}`, count: a.count + b.count };
}

/* ------------------------------------------------------------------- lines */

function flowLines(ctx: StyleCtx): StyleOutput {
  const { w, h, u, rng } = ctx;
  const n = Math.round(16 + ctx.detail * 44);
  const xs = sampleX(w, 34, 0.05);
  const a1 = h * (0.05 + ctx.scale * 0.13);
  const a2 = a1 * rng.range(0.35, 0.6);
  // Phase drifts with the line's base height; keeping a*q < 1 means lines never cross.
  const q1 = 0.48 / a1;
  const q2 = 0.38 / a2;
  const k1 = (Math.PI * 2 * rng.range(0.6, 1.1)) / w;
  const k2 = (Math.PI * 2 * rng.range(1.4, 2.2)) / w;
  const p1 = rng.range(0, 6.28);
  const p2 = rng.range(0, 6.28);
  const gid = `${ctx.id}-g`;
  const defs = [linearGradient(gid, 0, 0, w, h, [[0, ctx.tone(0.45)], [0.5, ctx.tone(1)], [1, ctx.tone(0.65)]])];
  const parts: string[] = [];
  const sw = (1 + ctx.depth * 3.5) * u;
  for (let i = 0; i < n; i++) {
    const base = lerp(-0.12 * h, 1.12 * h, i / (n - 1));
    const pts = xs.map((x) => ({
      x,
      y: base + a1 * Math.sin(k1 * x + p1 + base * q1) + a2 * Math.sin(k2 * x + p2 - base * q2),
    }));
    parts.push(`<path d="${pointsToSmoothBezierPath(pts)}"/>`);
  }
  return {
    defs,
    body: `<g fill="none" stroke="url(#${gid})" stroke-width="${r1(sw)}" stroke-linecap="round" opacity="0.9">${parts.join('')}</g>`,
    count: n,
  };
}

/* ------------------------------------------------------------------- bands */

function flowBands(ctx: StyleCtx): StyleOutput {
  // Colourful filled bands that flow across the page, with a few dots.
  const { w, h, u, rng } = ctx;
  const n = Math.round(5 + ctx.detail * 9);
  const xs = sampleX(w, 30, 0.05);
  const a1 = h * (0.06 + ctx.scale * 0.14);
  const a2 = a1 * rng.range(0.3, 0.55);
  const q1 = 0.5 / a1;
  const q2 = 0.35 / a2;
  const k1 = (Math.PI * 2 * rng.range(0.5, 0.9)) / w;
  const k2 = (Math.PI * 2 * rng.range(1.2, 1.9)) / w;
  const p1 = rng.range(0, 6.28);
  const p2 = rng.range(0, 6.28);
  const tilt = rng.range(-0.25, 0.25) * h;
  const curve = (base: number) =>
    xs.map((x) => ({ x, y: base + tilt * (x / w - 0.5) + a1 * Math.sin(k1 * x + p1 + base * q1) + a2 * Math.sin(k2 * x + p2 - base * q2) }));
  const cols = ctx.colors.length >= 3 ? ctx.colors : ctx.ramp;
  const parts: string[] = [];
  const bases = Array.from({ length: n + 1 }, (_, i) => lerp(-0.25 * h, 1.25 * h, i / n));
  const curves = bases.map(curve);
  for (let i = 0; i < n; i++) {
    const upper = curves[i];
    const lower = curves[i + 1];
    const d = `${pointsToSmoothBezierPath(upper)}L${r1(lower[lower.length - 1].x)} ${r1(lower[lower.length - 1].y)}${pointsToSmoothBezierPath([...lower].reverse(), 1, false, true)}Z`;
    const color = i % 2 === 0 && ctx.depth < 0.5 ? ctx.bg : cols[i % cols.length];
    parts.push(`<path d="${d}" fill="${color}"/>`);
    if (rng.chance(0.35 + ctx.detail * 0.3)) {
      const pi = rng.int(4, xs.length - 5);
      const y = (upper[pi].y + lower[pi].y) / 2;
      const r = Math.min(Math.abs(lower[pi].y - upper[pi].y) * 0.2, 18 * u);
      if (r > 2 * u) parts.push(`<circle cx="${r1(upper[pi].x)}" cy="${r1(y)}" r="${r1(r)}" fill="${ctx.dark ? '#FFFFFF' : ctx.bg}"/>`);
    }
  }
  return { defs: [], body: parts.join(''), count: n };
}

/* ------------------------------------------------------------------- frame */

function curvedFrame(ctx: StyleCtx): StyleOutput {
  // Corporate frame: a swoosh along the bottom and a mirrored one at the top.
  const bottom = swooshBlock(ctx, lerp(0.2, 0.32, ctx.scale), ctx.rng.fork(1), `${ctx.id}-a`);
  const top = swooshBlock({ ...ctx, detail: ctx.detail * 0.6 }, lerp(0.14, 0.24, ctx.scale), ctx.rng.fork(2), `${ctx.id}-b`);
  return {
    defs: [...bottom.defs, ...top.defs],
    body: `${bottom.body}<g transform="matrix(-1 0 0 -1 ${ctx.w} ${ctx.h})">${top.body}</g>`,
    count: bottom.count + top.count,
  };
}

export const WAVE_ENGINE: EngineDef = {
  id: 'wave',
  name: 'Abstract Waves',
  shortName: 'Waves',
  description: 'Papercut layers, corporate swooshes, silk ribbons and flowing lines',
  sliders: {
    detail: { label: 'Layers', hint: 'How many waves or lines' },
    scale: { label: 'Wave Height', hint: 'How tall and wide the waves are' },
    depth: { label: 'Depth', hint: 'Shadows, shading and line weight' },
  },
  styles: [
    { id: 'papercut', label: 'Papercut Layers', description: 'Stacked paper waves with soft shadows', kind: 'anchored', render: papercut },
    { id: 'swoosh', label: 'Corporate Swoosh', description: 'Sweeping bands with accent lines', kind: 'anchored', render: swoosh },
    { id: 'ribbon', label: 'Silk Ribbon', description: 'Hundreds of fine lines twisting into a ribbon', kind: 'anchored', render: ribbon },
    { id: 'lines', label: 'Flowing Lines', description: 'Even wavy lines across the canvas', kind: 'field', render: flowLines },
    { id: 'bands', label: 'Colour Flow', description: 'Bold flowing colour bands with dots', kind: 'field', render: flowBands },
    { id: 'frame', label: 'Curved Frame', description: 'Swooshes at the top and bottom', kind: 'field', veil: false, render: curvedFrame },
  ],
};
