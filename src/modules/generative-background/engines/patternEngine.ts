import { lerp, r1 } from '../core/math';
import { mix } from '../core/color';
import { EngineDef, op, StyleCtx, StyleOutput } from '../core/style';

/**
 * Seamless line-art patterns, drawn once as an SVG <pattern> tile so the
 * output stays tiny and crisp at any size.
 */
function tile(ctx: StyleCtx, tw: number, th: number, inner: string, extra = ''): StyleOutput {
  const pid = `${ctx.id}-p`;
  const stroke = ctx.tone(lerp(0.6, 1, ctx.depth));
  const sw = r1((1.2 + ctx.depth * 3) * ctx.u);
  const def = `<pattern id="${pid}" patternUnits="userSpaceOnUse" width="${r1(tw)}" height="${r1(th)}">${extra}<g fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">${inner}</g></pattern>`;
  return { defs: [def], body: `<rect width="${ctx.w}" height="${ctx.h}" fill="url(#${pid})"/>`, count: 1 };
}

function size(ctx: StyleCtx, min: number, max: number) {
  return lerp(min, max, ctx.scale) * ctx.u;
}

function nested(ctx: StyleCtx) {
  return Math.round(2 + ctx.detail * 4);
}

function hexPath(cx: number, cy: number, R: number, flat = true): string {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + (flat ? 0 : Math.PI / 6);
    d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * R)} ${r1(cy + Math.sin(a) * R)}`;
  }
  return `${d}Z`;
}

function hexagons(ctx: StyleCtx): StyleOutput {
  const R = size(ctx, 40, 130);
  const tw = 3 * R;
  const th = Math.sqrt(3) * R;
  const n = nested(ctx);
  let d = '';
  const centres = [[0, 0], [tw, 0], [0, th], [tw, th], [1.5 * R, th / 2]];
  for (const [cx, cy] of centres) {
    for (let k = 0; k < n; k++) d += hexPath(cx, cy, R * (1 - k / n) * 0.98);
  }
  return tile(ctx, tw, th, `<path d="${d}"/>`);
}

function chevrons(ctx: StyleCtx): StyleOutput {
  const a = size(ctx, 30, 110);
  const n = nested(ctx);
  const spacing = (a * 1.1) / n;
  const tw = 2 * a;
  const th = spacing * n;
  let d = '';
  for (let k = -1; k <= n + 1; k++) {
    const y = k * spacing;
    d += `M0 ${r1(y)}L${r1(a)} ${r1(y + a * 0.6)}L${r1(tw)} ${r1(y)}`;
  }
  return tile(ctx, tw, th, `<path d="${d}"/>`);
}

function diamonds(ctx: StyleCtx): StyleOutput {
  const a = size(ctx, 30, 100);
  const b = a * 1.4;
  const n = nested(ctx);
  let d = '';
  const centres = [[a, b], [0, 0], [2 * a, 0], [0, 2 * b], [2 * a, 2 * b]];
  for (const [cx, cy] of centres) {
    for (let k = 0; k < n; k++) {
      const f = 1 - k / n;
      d += `M${r1(cx)} ${r1(cy - b * f)}L${r1(cx + a * f)} ${r1(cy)}L${r1(cx)} ${r1(cy + b * f)}L${r1(cx - a * f)} ${r1(cy)}Z`;
    }
  }
  return tile(ctx, 2 * a, 2 * b, `<path d="${d}"/>`);
}

function cubes(ctx: StyleCtx): StyleOutput {
  const R = size(ctx, 30, 100);
  const tw = Math.sqrt(3) * R;
  const th = 3 * R;
  const topC = mix(ctx.bg, ctx.tone(0.5), 0.15 + ctx.depth * 0.15);
  const leftC = mix(ctx.bg, ctx.tone(0.8), 0.25 + ctx.depth * 0.25);
  const rightC = mix(ctx.bg, ctx.tone(1), 0.4 + ctx.depth * 0.35);
  const centres = [[0, 0], [tw, 0], [tw / 2, 1.5 * R], [0, 3 * R], [tw, 3 * R]];
  let fills = '';
  let lines = '';
  const n = Math.round(1 + ctx.detail * 3);
  for (const [cx, cy] of centres) {
    const v = (i: number) => {
      const a = -Math.PI / 2 + (Math.PI / 3) * i;
      return [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
    };
    const P = (p: number[]) => `${r1(p[0])} ${r1(p[1])}`;
    const C = `${r1(cx)} ${r1(cy)}`;
    fills += `<path d="M${C}L${P(v(5))}L${P(v(0))}L${P(v(1))}Z" fill="${topC}"/>`;
    fills += `<path d="M${C}L${P(v(1))}L${P(v(2))}L${P(v(3))}Z" fill="${rightC}"/>`;
    fills += `<path d="M${C}L${P(v(3))}L${P(v(4))}L${P(v(5))}Z" fill="${leftC}"/>`;
    lines += `M${C}L${P(v(1))}M${C}L${P(v(3))}M${C}L${P(v(5))}${hexPath(cx, cy, R, false).replace('Z', 'Z')}`;
    // Extra inset lines on each face for a line-art look.
    for (let k = 1; k < n; k++) {
      const f = k / n;
      const lerpP = (p: number[], q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      lines += `M${P(lerpP(v(1), v(2), f))}L${P(lerpP([cx, cy], v(3), f))}`;
      lines += `M${P(lerpP(v(5), v(4), f))}L${P(lerpP([cx, cy], v(3), f))}`;
    }
  }
  const out = tile(ctx, tw, th, `<path d="${lines}"/>`, fills);
  return out;
}

function scales(ctx: StyleCtx): StyleOutput {
  const r = size(ctx, 30, 100);
  const tw = 2 * r;
  const th = r;
  const n = nested(ctx);
  const fill = ctx.bg;
  const arcs = (cx: number, cy: number) => {
    let s = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}"/>`;
    for (let k = 0; k < n; k++) s += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * (1 - k / n) * 0.98)}"/>`;
    return s;
  };
  return tile(ctx, tw, th, `${arcs(0, 0)}${arcs(tw, 0)}${arcs(r, r)}${arcs(-r, r)}${arcs(3 * r, r)}`);
}

function grid(ctx: StyleCtx): StyleOutput {
  // Fine graph-paper grid with stronger major lines.
  const s = size(ctx, 18, 60);
  const major = Math.round(lerp(4, 8, ctx.detail));
  const T = s * major;
  let minor = '';
  for (let i = 1; i < major; i++) minor += `M${r1(i * s)} 0V${r1(T)}M0 ${r1(i * s)}H${r1(T)}`;
  const out = tile(ctx, T, T, `<path d="${minor}" opacity="0.45"/><path d="M0 0H${r1(T)}M0 0V${r1(T)}" stroke-width="${r1((2 + ctx.depth * 3) * ctx.u)}"/>`);
  return { ...out, body: `<g opacity="${op(0.8)}">${out.body}</g>` };
}

export const PATTERN_ENGINE: EngineDef = {
  id: 'pattern',
  name: 'Line Patterns',
  shortName: 'Patterns',
  description: 'Seamless hexagon, chevron, diamond, cube, scale and grid patterns',
  sliders: {
    detail: { label: 'Nested Lines', hint: 'How many lines inside each tile' },
    scale: { label: 'Tile Size', hint: 'How large each tile is' },
    depth: { label: 'Line Weight', hint: 'Stroke thickness and contrast' },
  },
  styles: [
    { id: 'hexagons', label: 'Nested Hexagons', description: 'Concentric hexagon tiles', kind: 'field', render: hexagons },
    { id: 'chevrons', label: 'Chevron Lines', description: 'Zig-zag stripes', kind: 'field', render: chevrons },
    { id: 'diamonds', label: 'Diamond Lattice', description: 'Nested diamonds', kind: 'field', render: diamonds },
    { id: 'cubes', label: 'Isometric Cubes', description: 'Shaded 3D cube tiling', kind: 'field', render: cubes },
    { id: 'scales', label: 'Fish Scales', description: 'Overlapping arches', kind: 'field', render: scales },
    { id: 'grid', label: 'Graph Grid', description: 'Blueprint style grid', kind: 'field', render: grid },
  ],
};
