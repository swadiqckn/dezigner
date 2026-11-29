import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  OrganicParameters,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, degToRad, lerp, Point2D, pointsToSmoothBezierPath, round2 } from '../core/math';
import { polarToCartesian } from '../core/geometry';
import { distributePaletteColors } from '../core/color';
import { buildLayerPaint } from '../core/gradients';
import { evaluateCompositionWeight, sampleCompositionPoint } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateOrganicSvg(
  width: number,
  height: number,
  params: OrganicParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const blobCount = clamp(Math.round(params.blobCount), 2, 18);
  const pointCount = clamp(Math.round(params.complexity), 4, 16);
  const colors = distributePaletteColors(colorConfig.colors, blobCount);
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];

  for (let i = 0; i < blobCount; i++) {
    const center = sampleCompositionPoint(rng, width, height, composition, params.size * 0.25);
    const nx = clamp(center.x / width, 0, 1);
    const ny = clamp(center.y / height, 0, 1);
    const compWeight = evaluateCompositionWeight(nx, ny, composition);

    const overlapFactor = lerp(0.65, 1.35, params.overlapping);
    const baseRadius =
      params.size *
      overlapFactor *
      rng.range(0.65, 1.3) *
      (0.55 + 0.45 * compWeight);

    const rotOffset = degToRad(params.rotation + rng.range(-45, 45));
    const pts: Point2D[] = [];

    for (let p = 0; p < pointCount; p++) {
      const angle = rotOffset + (p * Math.PI * 2) / pointCount;
      const radialVar = 1 + rng.range(-1, 1) * params.distortion * 0.65;
      pts.push(polarToCartesian(center.x, center.y, baseRadius * radialVar, angle));
    }

    const d = pointsToSmoothBezierPath(pts, params.smoothness, true);
    const cIdx =
      params.colorVariation > 0.4
        ? i
        : Math.floor((i / blobCount) * Math.max(1, colors.length - 1));
    const primary = colors[cIdx % colors.length];
    const secondary = colors[(cIdx + 1) % colors.length];
    const tertiary = colors[(cIdx + 2) % colors.length];
    const paint = buildLayerPaint(`org-${seed}`, primary, secondary, tertiary, colorConfig, i);
    defs.push(...paint.defs);

    const opacity = round2(
      clamp(colorConfig.opacity * lerp(0.45, 0.88, compWeight), 0.15, 0.95)
    );
    groups.push({
      id: `layer-${i + 1}`,
      opacity,
      content: `    <path d="${d}" fill="${paint.fill}" />`,
    });
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'organic',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs,
    groups,
    elementCount: blobCount,
  });
}
