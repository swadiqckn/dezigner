import { lerp, r1 } from '../core/math';
import { darken, lighten, mix } from '../core/color';
import { SeededRandom } from '../core/random';
import { EngineDef, linearGradient, op, radialGradient, shadowFilter, StyleCtx, StyleOutput } from '../core/style';

/* ---------------------------------------------------------------- sunburst */

function sunburst(ctx: StyleCtx): StyleOutput {
  const { w, h, u, reach, id, rng } = ctx;
  const full = reach >= 0.99;
  const cx = full ? w * rng.range(0.4, 0.6) : w * 0.5;
  const cy = full ? h * rng.range(0.4, 0.6) : h * 1.02;
  const n = Math.round((10 + ctx.detail * 26)) * 2;
  const R = Math.hypot(w, h) * 1.3;
  const rayColor = mix(ctx.bg, ctx.tone(0.75), 0.12 + ctx.depth * 0.45);
  const twist = (ctx.scale - 0.5) * 0.6; // slight swirl
  let d = '';
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const mid = R * 0.5;
    const ctrl = (a: number) => [cx + Math.cos(a + twist) * mid, cy + Math.sin(a + twist) * mid];
    const [m0x, m0y] = ctrl(a0);
    const [m1x, m1y] = ctrl(a1);
    d += `M${r1(cx)} ${r1(cy)}Q${r1(m0x)} ${r1(m0y)} ${r1(cx + Math.cos(a0 + twist * 2) * R)} ${r1(cy + Math.sin(a0 + twist * 2) * R)}L${r1(cx + Math.cos(a1 + twist * 2) * R)} ${r1(cy + Math.sin(a1 + twist * 2) * R)}Q${r1(m1x)} ${r1(m1y)} ${r1(cx)} ${r1(cy)}Z`;
  }
  const reachR = full ? Math.hypot(w, h) * 0.75 : h * reach * 1.25;
  const maskId = `${id}-m`;
  const fadeId = `${id}-f`;
  const glowId = `${id}-g`;
  const glowColor = ctx.dark ? lighten(ctx.tone(1), 0.15) : lighten(ctx.tone(0.3), 0.6);
  const defs = [
    radialGradient(fadeId, cx, cy, reachR, [[0, '#fff'], [0.55, '#fff', 0.85], [1, '#fff', 0]]),
    `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#${fadeId})"/></mask>`,
    radialGradient(glowId, cx, cy, reachR * 0.7, [[0, glowColor, 0.85], [1, glowColor, 0]]),
  ];
  let body = `<path d="${d}" fill="${rayColor}" mask="url(#${maskId})"/><rect width="${w}" height="${h}" fill="url(#${glowId})"/>`;
  if (ctx.detail > 0.35) {
    // A soft sun disc gives retro sunbursts a focal point.
    const sr = Math.min(w, h) * (0.06 + ctx.scale * 0.08);
    body += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(sr)}" fill="${ctx.tone(1)}" opacity="${op(0.6 + ctx.depth * 0.4)}"/>`;
    body += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(sr * 1.35)}" fill="none" stroke="${ctx.tone(0.8)}" stroke-width="${r1(3 * u)}" opacity="0.5"/>`;
  }
  return { defs, body, count: n / 2 + 2 };
}

/* ------------------------------------------------------------------- rings */

function ringSet(ctx: StyleCtx, cx: number, cy: number, maxR: number, n: number, idp: string): StyleOutput {
  const { u } = ctx;
  const gid = `${idp}-g`;
  const defs = [radialGradient(gid, cx, cy, maxR, [[0, ctx.tone(1)], [0.6, ctx.tone(0.75)], [1, ctx.tone(0.35)]])];
  const parts: string[] = [];
  const growth = lerp(1, 1.6, ctx.scale);
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n;
    const r = maxR * Math.pow(f, growth);
    parts.push(`<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" opacity="${op(1 - f * 0.75)}"/>`);
  }
  return {
    defs,
    body: `<g fill="none" stroke="url(#${gid})" stroke-width="${r1((1.2 + ctx.depth * 3.2) * u)}">${parts.join('')}</g>`,
    count: n,
  };
}

function rings(ctx: StyleCtx): StyleOutput {
  const { w, h, reach, rng } = ctx;
  const n = Math.round(14 + ctx.detail * 36);
  const full = reach >= 0.99;
  if (!full) {
    const a = ringSet(ctx, w * rng.range(0.25, 0.75), h * 1.05, h * reach * 1.35, n, `${ctx.id}-a`);
    return a;
  }
  const right = rng.chance(0.5);
  const a = ringSet(ctx, right ? w * 1.02 : -w * 0.02, h * 1.02, Math.hypot(w, h) * 0.78, n, `${ctx.id}-a`);
  const b = ringSet(ctx, right ? -w * 0.05 : w * 1.05, -h * 0.05, Math.min(w, h) * 0.55, Math.round(n * 0.5), `${ctx.id}-b`);
  return { defs: [...a.defs, ...b.defs], body: b.body + a.body, count: a.count + b.count };
}

/* ------------------------------------------------------------------ ripple */

function ripple(ctx: StyleCtx): StyleOutput {
  const { w, h, u, reach, rng, id } = ctx;
  const full = reach >= 0.99;
  const n = Math.round(5 + ctx.detail * 8);
  const cx = full ? w * (rng.chance(0.5) ? 0.08 : 0.92) : w * rng.range(0.3, 0.7);
  const cy = h * (full ? 0.96 : 1.05);
  const maxR = full ? Math.hypot(w, h) * 0.95 : h * reach * 1.3;
  const shadowId = `${id}-sh`;
  const defs = [shadowFilter(shadowId, 0, -(2 + ctx.depth * 6) * u, (8 + ctx.depth * 20) * u, 0.1 + ctx.depth * 0.25)];
  const parts: string[] = [];
  const drift = (ctx.scale - 0.2) * 0.12;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const r = maxR * lerp(1, 0.12, Math.pow(f, 0.9));
    const ox = cx + r * drift * Math.sin(i * 1.3);
    const oy = cy + r * drift * 0.5;
    const color = ctx.tone(0.1 + f * 0.9);
    const gid = `${id}-g${i}`;
    defs.push(radialGradient(gid, ox, oy, r, [[0.6, color], [1, darken(color, 0.05 + ctx.depth * 0.08)]]));
    parts.push(`<circle cx="${r1(ox)}" cy="${r1(oy)}" r="${r1(r)}" fill="url(#${gid})"${i > 0 ? ` filter="url(#${shadowId})"` : ''}/>`);
  }
  return { defs, body: parts.join(''), count: n };
}

/* ------------------------------------------------------------------ orbits */

function orbitCluster(ctx: StyleCtx, rng: SeededRandom, reach: number, idp: string): StyleOutput {
  const { w, h, u } = ctx;
  const R = Math.min(w, h * reach * 1.4) * (0.35 + ctx.scale * 0.35);
  const ax = w * rng.range(0.15, 0.45);
  const ay = h + R * 0.25;
  const defs: string[] = [];
  const parts: string[] = [];
  const g1 = `${idp}-g1`;
  defs.push(linearGradient(g1, ax - R, ay - R, ax + R, ay + R, [[0, ctx.tone(1)], [1, darken(ctx.tone(1), 0.15 * ctx.depth)]]));
  // Big bold circle, a softer overlapping one, and thin orbit rings.
  const bx = ax + R * rng.range(0.7, 1.1);
  const by = ay - R * rng.range(0.25, 0.55);
  const r2 = R * rng.range(0.45, 0.65);
  parts.push(`<circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(r2)}" fill="${ctx.tone(0.5)}" opacity="${op(0.75)}"/>`);
  parts.push(`<circle cx="${r1(ax)}" cy="${r1(ay)}" r="${r1(R)}" fill="url(#${g1})"/>`);
  const orbits = Math.round(2 + ctx.detail * 4);
  for (let i = 0; i < orbits; i++) {
    const rr = R * (1.18 + i * (0.16 + ctx.scale * 0.08));
    parts.push(
      `<circle cx="${r1(ax)}" cy="${r1(ay)}" r="${r1(rr)}" fill="none" stroke="${ctx.tone(0.7)}" stroke-width="${r1((1.5 + ctx.depth * 2) * u)}" ${i % 2 ? `stroke-dasharray="${r1(2 * u)} ${r1(10 * u)}" stroke-linecap="round"` : ''} opacity="${op(0.8 - i * 0.1)}"/>`
    );
    const ang = rng.range(-Math.PI * 0.95, -Math.PI * 0.05);
    parts.push(`<circle cx="${r1(ax + Math.cos(ang) * rr)}" cy="${r1(ay + Math.sin(ang) * rr)}" r="${r1((5 + ctx.scale * 8) * u)}" fill="${ctx.tone(i % 2 ? 1 : 0.6)}"/>`);
  }
  // Small half circle accent.
  const hx = bx + r2 * 1.2;
  const hy = by - r2 * 0.4;
  const hr = R * 0.18;
  parts.push(`<path d="M${r1(hx - hr)} ${r1(hy)}A${r1(hr)} ${r1(hr)} 0 0 1 ${r1(hx + hr)} ${r1(hy)}Z" fill="${ctx.tone(0.85)}"/>`);
  return { defs, body: parts.join(''), count: 3 + orbits * 2 };
}

function orbits(ctx: StyleCtx): StyleOutput {
  const full = ctx.reach >= 0.99;
  const a = orbitCluster(ctx, ctx.rng.fork(1), full ? 0.6 : ctx.reach, `${ctx.id}-a`);
  if (!full) return a;
  const b = orbitCluster({ ...ctx, scale: ctx.scale * 0.55, detail: ctx.detail * 0.5 }, ctx.rng.fork(2), 0.35, `${ctx.id}-b`);
  return {
    defs: [...a.defs, ...b.defs],
    body: `${a.body}<g transform="matrix(-1 0 0 -1 ${ctx.w} ${ctx.h})">${b.body}</g>`,
    count: a.count + b.count,
  };
}

export const RADIAL_ENGINE: EngineDef = {
  id: 'radial',
  name: 'Radial & Circles',
  shortName: 'Radial',
  description: 'Sunbursts, concentric rings, layered ripples and orbits',
  sliders: {
    detail: { label: 'Count', hint: 'Rays, rings or circles' },
    scale: { label: 'Spread', hint: 'Size, swirl and spacing' },
    depth: { label: 'Contrast', hint: 'Shadows, stroke weight and contrast' },
  },
  styles: [
    { id: 'sunburst', label: 'Sunburst', description: 'Retro rays with a soft glow', kind: 'anchored', render: sunburst },
    { id: 'rings', label: 'Line Rings', description: 'Fine concentric rings from a corner', kind: 'anchored', render: rings },
    { id: 'ripple', label: 'Layered Ripple', description: 'Stacked papercut circles', kind: 'anchored', render: ripple },
    { id: 'orbits', label: 'Modern Orbits', description: 'Bold circles with orbit lines', kind: 'anchored', render: orbits },
  ],
};
