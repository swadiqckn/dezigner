import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  RadialParameters,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, degToRad, lerp, Point2D, pointsToSmoothBezierPath, round2 } from '../core/math';
import { polarToCartesian } from '../core/geometry';
import { distributePaletteColors } from '../core/color';
import { buildLayerPaint } from '../core/gradients';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateRadialSvg(
  width: number,
  height: number,
  params: RadialParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const ringCount = clamp(Math.round(params.circleCount), 3, 32);
  const rayCount = clamp(Math.round(params.radialElementCount), 4, 48);
  const colors = distributePaletteColors(colorConfig.colors, ringCount);
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];

  // Blend user centerX/Y with composition focal point when non-balanced
  const cxRatio =
    composition.mode === 'balanced' || composition.mode === 'full-coverage'
      ? params.centerX
      : lerp(params.centerX, composition.focalX, 0.55);
  const cyRatio =
    composition.mode === 'balanced' || composition.mode === 'full-coverage'
      ? params.centerY
      : lerp(params.centerY, composition.focalY, 0.55);

  const cx = width * cxRatio;
  const cy = height * cyRatio;
  const maxR = params.radius * (Math.min(width, height) / 800);
  const rotOffset = degToRad(params.rotation);
  let elementCount = 0;

  if (params.styleMode === 'sunburst') {
    const rayEls: string[] = [];
    const angleStep = (Math.PI * 2) / rayCount;
    for (let i = 0; i < rayCount; i++) {
      const a1 = rotOffset + i * angleStep;
      const a2 = a1 + angleStep * (0.45 + rng.range(-0.1, 0.1) * params.distortion);
      const rOuter = maxR * 1.65 * (0.85 + rng.next() * 0.3 * params.distortion);
      const p1 = polarToCartesian(cx, cy, rOuter, a1);
      const p2 = polarToCartesian(cx, cy, rOuter, a2);
      const color = colors[i % colors.length];
      const nextColor = colors[(i + 1) % colors.length];
      const paint = buildLayerPaint(`rad-${seed}`, color, nextColor, color, colorConfig, i);
      defs.push(...paint.defs);

      const op = round2(clamp(params.opacity * colorConfig.opacity * 0.75, 0.1, 1));
      rayEls.push(
        `    <path d="M ${round2(cx)} ${round2(cy)} L ${round2(p1.x)} ${round2(p1.y)} L ${round2(p2.x)} ${round2(p2.y)} Z" fill="${paint.fill}" opacity="${op}" />`
      );
      elementCount++;
    }
    groups.push({ id: 'layer-1', content: rayEls.join('\n') });
  } else {
    const ringEls: string[] = [];
    for (let i = 0; i < ringCount; i++) {
      const t = (i + 1) / ringCount;
      const r = maxR * Math.pow(t, params.radialSpacing) * 1.15;
      const color = colors[i];
      const nextColor = colors[Math.min(ringCount - 1, i + 1)];
      const paint = buildLayerPaint(`rad-${seed}`, color, nextColor, color, colorConfig, i);
      defs.push(...paint.defs);

      const op = round2(clamp(params.opacity * colorConfig.opacity * lerp(0.9, 0.35, t), 0.1, 1));

      if (params.styleMode === 'waves' || params.distortion > 0.05) {
        const segs = Math.max(12, rayCount);
        const pts: Point2D[] = [];
        for (let s = 0; s < segs; s++) {
          const angle = rotOffset + (s * Math.PI * 2) / segs;
          const wobble =
            Math.sin(angle * Math.max(3, Math.round(rayCount / 3)) + i * 0.7) *
            r *
            0.16 *
            params.distortion;
          pts.push(polarToCartesian(cx, cy, r + wobble, angle));
        }
        const d = pointsToSmoothBezierPath(pts, 0.7, true);
        ringEls.push(
          `    <path d="${d}" fill="none" stroke="${paint.fill}" stroke-width="${round2(params.strokeWidth)}" opacity="${op}" />`
        );
      } else {
        ringEls.push(
          `    <circle cx="${round2(cx)}" cy="${round2(cy)}" r="${round2(r)}" fill="none" stroke="${paint.fill}" stroke-width="${round2(params.strokeWidth)}" opacity="${op}" />`
        );
      }
      elementCount++;

      // Add orbital satellite dots in 'orbit' mode
      if (params.styleMode === 'orbit') {
        const satCount = Math.max(1, Math.round(rayCount / ringCount));
        for (let k = 0; k < satCount; k++) {
          const angle = rotOffset + rng.range(0, Math.PI * 2);
          const pos = polarToCartesian(cx, cy, r, angle);
          const dotR = Math.max(3, params.strokeWidth * rng.range(1.2, 2.4));
          ringEls.push(
            `    <circle cx="${round2(pos.x)}" cy="${round2(pos.y)}" r="${round2(dotR)}" fill="${paint.fill}" opacity="${round2(clamp(op + 0.15, 0.2, 1))}" />`
          );
          elementCount++;
        }
      }
    }
    groups.push({ id: 'layer-1', content: ringEls.join('\n') });
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'radial',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs,
    groups,
    elementCount,
  });
}
