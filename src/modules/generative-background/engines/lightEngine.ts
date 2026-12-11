import { lerp, Point2D, pointsToSmoothBezierPath, r1 } from '../core/math';
import { contrastRatio, darken, lighten, mix } from '../core/color';
import { SeededRandom } from '../core/random';
import { blurFilter, EngineDef, linearGradient, op, radialGradient, StyleCtx, StyleOutput } from '../core/style';

function brightColors(ctx: StyleCtx): string[] {
  const list = ctx.colors.filter((c) => contrastRatio(c, ctx.bg) > 1.6);
  return list.length >= 2 ? list : ctx.ramp.slice(-3);
}

function wavePoints(rng: SeededRandom, w: number, yAt: (nx: number) => number, amp: number): Point2D[] {
  const k = rng.range(0.7, 1.3);
  const p = rng.range(0, 6.28);
  const k2 = rng.range(1.8, 2.6);
  const p2 = rng.range(0, 6.28);
  const pts: Point2D[] = [];
  for (let s = 0; s <= 24; s++) {
    const nx = lerp(-0.08, 1.08, s / 24);
    pts.push({ x: nx * w, y: yAt(nx) + amp * (Math.sin(nx * Math.PI * 2 * k + p) * 0.75 + Math.sin(nx * Math.PI * 2 * k2 + p2) * 0.25) });
  }
  return pts;
}

/* ------------------------------------------------------------------ streak */

function streakBand(ctx: StyleCtx, rng: SeededRandom, idp: string, yAt: (nx: number) => number, strength: number): StyleOutput {
  const { w, h, u } = ctx;
  const cols = brightColors(ctx);
  const c1 = cols[rng.int(0, cols.length - 1)];
  const c2 = cols[(cols.indexOf(c1) + 1) % cols.length];
  const amp = h * lerp(0.04, 0.16, ctx.scale);
  const d = pointsToSmoothBezierPath(wavePoints(rng, w, yAt, amp));
  const g = `${idp}-g`;
  const core = `${idp}-c`;
  const startFade = rng.range(0, 0.25);
  const peak = rng.range(0.35, 0.65);
  const defs = [
    linearGradient(g, 0, 0, w, 0, [[startFade, c1, 0], [peak - 0.15, c1, 0.9], [peak, lighten(c2, 0.4)], [peak + 0.2, c2, 0.9], [1, c2, 0]]),
    linearGradient(core, 0, 0, w, 0, [[startFade + 0.05, '#fff', 0], [peak, '#fff', 1], [Math.min(1, peak + 0.3), '#fff', 0]]),
    blurFilter(`${idp}-b1`, h * 0.05, 120),
    blurFilter(`${idp}-b2`, h * 0.012, 120),
    blurFilter(`${idp}-b3`, 1.2 * u, 120),
  ];
  const sw = h * lerp(0.025, 0.06, ctx.depth);
  const body = `<g style="mix-blend-mode:screen" opacity="${op(strength)}">
<path d="${d}" fill="none" stroke="url(#${g})" stroke-width="${r1(sw * 3)}" filter="url(#${idp}-b1)" opacity="0.8"/>
<path d="${d}" fill="none" stroke="url(#${g})" stroke-width="${r1(sw * 0.7)}" filter="url(#${idp}-b2)"/>
<path d="${d}" fill="none" stroke="url(#${core})" stroke-width="${r1(Math.max(1.5 * u, sw * 0.12))}" filter="url(#${idp}-b3)"/>
</g>`;
  return { defs, body, count: 3 };
}

function streak(ctx: StyleCtx): StyleOutput {
  const { h, reach } = ctx;
  const full = reach >= 0.99;
  const baseY = full ? h * 0.55 : h - h * reach * 0.55;
  const tilt = (ctx.rng.next() - 0.5) * h * 0.25;
  const a = streakBand(ctx, ctx.rng.fork(1), `${ctx.id}-a`, (nx) => baseY + tilt * (nx - 0.5), 1);
  const extra = Math.round(ctx.detail * 2);
  let body = a.body;
  const defs = [...a.defs];
  for (let i = 0; i < extra; i++) {
    const off = (i + 1) * h * 0.06 * (i % 2 ? -1 : 1);
    const b = streakBand(ctx, ctx.rng.fork(10 + i), `${ctx.id}-x${i}`, (nx) => baseY + off + tilt * (nx - 0.5), 0.45);
    defs.push(...b.defs);
    body = b.body + body;
  }
  return { defs, body, count: a.count + extra * 3 };
}

/* -------------------------------------------------------------------- silk */

function silk(ctx: StyleCtx): StyleOutput {
  const { w, h, rng, id } = ctx;
  const n = Math.round(3 + ctx.detail * 4);
  const defs = [blurFilter(`${id}-soft`, Math.min(w, h) * 0.004, 20)];
  const parts: string[] = [];
  const cols = brightColors(ctx);
  for (let i = 0; i < n; i++) {
    const r = rng.fork(i + 1);
    const centre = h * lerp(0.15, 0.95, (i + 0.5) / n);
    const thick = h * lerp(0.12, 0.3, ctx.scale);
    const top = wavePoints(r, w, (nx) => centre - thick / 2 + (nx - 0.5) * h * 0.3, thick * 0.9);
    const bot = wavePoints(r.fork(3), w, (nx) => centre + thick / 2 + (nx - 0.5) * h * 0.3, thick * 0.9);
    const d = `${pointsToSmoothBezierPath(top)}L${r1(bot[bot.length - 1].x)} ${r1(bot[bot.length - 1].y)}${pointsToSmoothBezierPath([...bot].reverse(), 1, false, true)}Z`;
    const c = mix(cols[i % cols.length], ctx.tone(1), 0.4);
    const gid = `${id}-g${i}`;
    defs.push(
      linearGradient(gid, 0, centre - thick, 0, centre + thick, [
        [0, darken(c, 0.55)],
        [0.4, lighten(c, 0.25 + ctx.depth * 0.35)],
        [0.55, c],
        [1, darken(c, 0.7)],
      ])
    );
    parts.push(`<path d="${d}" fill="url(#${gid})" opacity="${op(0.75 + ctx.depth * 0.25)}" filter="url(#${id}-soft)"/>`);
  }
  const vig = `${id}-v`;
  defs.push(radialGradient(vig, w / 2, h / 2, Math.hypot(w, h) * 0.6, [[0.4, ctx.bg, 0], [1, ctx.bg, 0.85]]));
  return { defs, body: `${parts.join('')}<rect width="${w}" height="${h}" fill="url(#${vig})"/>`, count: n };
}

/* --------------------------------------------------------------------- orb */

function orb(ctx: StyleCtx): StyleOutput {
  const { w, h, reach, rng, id } = ctx;
  const full = reach >= 0.99;
  const M = Math.min(w, h);
  const R = M * lerp(0.18, 0.34, ctx.scale) * (full ? 1 : Math.max(0.6, reach));
  const cx = w * (full ? rng.range(0.42, 0.58) : 0.5);
  const cy = full ? h * rng.range(0.42, 0.55) : h - h * reach * 0.55;
  const cols = brightColors(ctx);
  const c1 = cols[0];
  const c2 = cols[cols.length - 1];
  const body = `${id}-body`;
  const glow = `${id}-glow`;
  const halo = `${id}-halo`;
  const rim = `${id}-rim`;
  const defs = [
    radialGradient(body, cx - R * 0.35, cy - R * 0.4, R * 1.6, [
      [0, lighten(c1, 0.45)],
      [0.4, c1],
      [0.8, mix(c1, c2, 0.6)],
      [1, darken(c2, 0.45)],
    ]),
    radialGradient(glow, cx + R * 0.1, cy + R * 0.55, R * 0.9, [[0, lighten(c2, 0.5), 0.85], [1, c2, 0]]),
    radialGradient(halo, cx, cy, R * 2.6, [[0.35, c1, 0.45 * (0.4 + ctx.depth)], [1, c1, 0]]),
    linearGradient(rim, cx - R, cy - R, cx + R, cy + R, [[0, '#fff', 0.7], [0.45, '#fff', 0.05], [1, lighten(c2, 0.4), 0.8]]),
    blurFilter(`${id}-b`, R * 0.06, 60),
    blurFilter(`${id}-b2`, R * 0.015, 60),
  ];
  const sw = R * 0.02;
  const spec = `<ellipse cx="${r1(cx - R * 0.38)}" cy="${r1(cy - R * 0.45)}" rx="${r1(R * 0.26)}" ry="${r1(R * 0.14)}" transform="rotate(-35 ${r1(cx - R * 0.38)} ${r1(cy - R * 0.45)})" fill="#fff" opacity="${op(0.45 + ctx.detail * 0.4)}" filter="url(#${id}-b)"/>`;
  const out = `<rect width="${w}" height="${h}" fill="url(#${halo})"/>
<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R)}" fill="url(#${body})"/>
<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R)}" fill="url(#${glow})"/>
<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R - sw)}" fill="none" stroke="url(#${rim})" stroke-width="${r1(sw)}" filter="url(#${id}-b2)"/>
${spec}`;
  return { defs, body: out, count: 4 };
}

export const LIGHT_ENGINE: EngineDef = {
  id: 'light',
  name: 'Light & Glow',
  shortName: 'Light',
  description: 'Glowing light streaks, satin silk folds and a glass orb',
  sliders: {
    detail: { label: 'Extra Lights', hint: 'Extra streaks, folds and highlights' },
    scale: { label: 'Size', hint: 'Wave height and object size' },
    depth: { label: 'Brightness', hint: 'Glow width and highlight strength' },
  },
  styles: [
    { id: 'streak', label: 'Light Streak', description: 'Glowing ribbon of light on dark', kind: 'anchored', darkBackdrop: true, grain: 6, render: streak },
    { id: 'silk', label: 'Satin Silk', description: 'Smooth satin folds', kind: 'field', veil: false, grain: 4, render: silk },
    { id: 'orb', label: 'Glass Orb', description: 'Glass sphere with rim light', kind: 'anchored', darkBackdrop: true, grain: 8, render: orb },
  ],
};
