import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  WaveParameters,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, lerp, Point2D, pointsToSmoothBezierPath, round2 } from '../core/math';
import { distributePaletteColors } from '../core/color';
import { buildLayerPaint } from '../core/gradients';
import { getCompositionWaveBias } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateWaveSvg(
  width: number,
  height: number,
  params: WaveParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const layerCount = clamp(Math.round(params.layerCount), 2, 12);
  const colors = distributePaletteColors(colorConfig.colors, layerCount);
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];

  const waveBias = getCompositionWaveBias(composition);
  const amp = params.amplitude * waveBias.amplitudeScale;
  const freq = params.frequency;
  const harmonics = clamp(Math.round(params.waveCount), 1, 5);
  const smoothness = clamp(params.smoothness, 0.1, 1);
  const overlap = clamp(params.overlapIntensity, 0.1, 1);

  const isVertical = params.direction === 'vertical';
  const isDiagonal = params.direction === 'diagonal';

  for (let i = 0; i < layerCount; i++) {
    const t = layerCount === 1 ? 0.5 : i / (layerCount - 1);
    const layerRng = rng.fork(i + 1);
    const phaseShift = params.phase + i * 0.85 + layerRng.range(-0.25, 0.25);

    const primary = colors[i];
    const secondary = colors[Math.min(layerCount - 1, i + 1)];
    const tertiary = colors[Math.max(0, i - 1)];
    const paint = buildLayerPaint(`wave-${seed}`, primary, secondary, tertiary, colorConfig, i);
    defs.push(...paint.defs);

    const steps = 14;
    const pts: Point2D[] = [];

    if (isVertical) {
      const baseX =
        width * (0.2 + t * 0.72 + params.horizontalOffset + waveBias.xShift);
      const stepY = (height + 80) / steps;
      for (let s = 0; s <= steps; s++) {
        const y = -40 + s * stepY;
        let offset = 0;
        for (let h = 1; h <= harmonics; h++) {
          const hAmp = (amp / h) * (0.7 + 0.3 * overlap);
          offset +=
            Math.sin(y * freq * h + phaseShift * h) * hAmp +
            Math.cos(y * freq * 0.6 * h - phaseShift) * (hAmp * 0.35);
        }
        pts.push({ x: baseX + offset, y });
      }
      const curve = pointsToSmoothBezierPath(pts, smoothness, false);
      const d = `${curve} L ${width + 40} ${height + 40} L ${width + 40} -40 Z`;
      const layerOpacity = clamp(
        colorConfig.opacity * lerp(0.55, 0.95, t),
        0.15,
        1
      );
      groups.push({
        id: `layer-${i + 1}`,
        opacity: layerOpacity,
        content: `    <path d="${d}" fill="${paint.fill}" />`,
      });
    } else if (isDiagonal) {
      const diagLen = Math.hypot(width, height) * 1.3;
      const baseOffset = lerp(-0.15, 0.85, t) + params.verticalOffset + waveBias.yShift * 0.5;
      const stepD = diagLen / steps;
      const angle = -Math.PI / 5;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      for (let s = 0; s <= steps; s++) {
        const u = -diagLen * 0.15 + s * stepD;
        let vOffset = 0;
        for (let h = 1; h <= harmonics; h++) {
          const hAmp = (amp / h) * (0.7 + 0.3 * overlap);
          vOffset += Math.sin(u * freq * h + phaseShift * h) * hAmp;
        }
        const v = height * baseOffset + vOffset;
        pts.push({
          x: u * cosA - v * sinA + width * params.horizontalOffset,
          y: u * sinA + v * cosA + height * 0.25,
        });
      }
      const curve = pointsToSmoothBezierPath(pts, smoothness, false);
      const d = `${curve} L ${round2(width * 1.5)} ${round2(height * 1.5)} L ${round2(-width * 0.5)} ${round2(height * 1.5)} Z`;
      const layerOpacity = clamp(colorConfig.opacity * lerp(0.5, 0.95, t), 0.15, 1);
      groups.push({
        id: `layer-${i + 1}`,
        opacity: layerOpacity,
        content: `    <path d="${d}" fill="${paint.fill}" />`,
      });
    } else {
      // Horizontal waves
      const baseY =
        height * (0.22 + t * 0.68 + params.verticalOffset + waveBias.yShift);
      const stepX = (width + 80) / steps;
      for (let s = 0; s <= steps; s++) {
        const x = -40 + s * stepX + width * params.horizontalOffset;
        let offset = 0;
        for (let h = 1; h <= harmonics; h++) {
          const hAmp = (amp / h) * (0.65 + 0.35 * overlap);
          offset +=
            Math.sin(x * freq * h + phaseShift * h) * hAmp +
            Math.cos(x * freq * 0.55 * h + phaseShift * 0.7) * (hAmp * 0.3);
        }
        pts.push({ x, y: baseY + offset });
      }
      const curve = pointsToSmoothBezierPath(pts, smoothness, false);
      const d = `${curve} L ${width + 60} ${height + 40} L -60 ${height + 40} Z`;
      const layerOpacity = clamp(
        colorConfig.opacity * lerp(0.55, 0.95, t),
        0.15,
        1
      );
      groups.push({
        id: `layer-${i + 1}`,
        opacity: layerOpacity,
        content: `    <path d="${d}" fill="${paint.fill}" />`,
      });
    }
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'wave',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs,
    groups,
    elementCount: layerCount,
  });
}
