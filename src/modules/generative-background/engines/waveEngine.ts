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

function buildWavePoints(
  width: number,
  height: number,
  t: number,
  params: WaveParameters,
  amp: number,
  phaseShift: number,
  harmonics: number,
  waveBias: { xShift: number; yShift: number }
): Point2D[] {
  const steps = 16;
  const pts: Point2D[] = [];
  const freq = params.frequency;
  const overlap = clamp(params.overlapIntensity, 0.1, 1);

  if (params.direction === 'vertical') {
    const baseX = width * (0.2 + t * 0.65 + params.horizontalOffset + waveBias.xShift);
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
    return pts;
  }

  if (params.direction === 'diagonal') {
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
    return pts;
  }

  const baseY = height * (0.22 + t * 0.66 + params.verticalOffset + waveBias.yShift);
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
  return pts;
}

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
  const style = params.waveStyle || 'filled';
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];

  const waveBias = getCompositionWaveBias(composition);
  const amp = params.amplitude * waveBias.amplitudeScale;
  const harmonics = clamp(Math.round(params.waveCount), 1, 5);
  const smoothness = clamp(params.smoothness, 0.1, 1);
  let elementCount = 0;

  if (style === 'wireframe') {
    const lineCount = Math.max(12, layerCount * 4);
    const colors = distributePaletteColors(colorConfig.colors, lineCount);
    const lines: string[] = [];
    const ptsA = buildWavePoints(width, height, 0.15, params, amp, params.phase, harmonics, waveBias);
    const ptsB = buildWavePoints(
      width,
      height,
      0.85,
      params,
      amp * 1.15,
      params.phase + 1.8,
      harmonics,
      waveBias
    );

    for (let i = 0; i < lineCount; i++) {
      const k = i / Math.max(1, lineCount - 1);
      const interpPts = ptsA.map((pa, idx) => ({
        x: lerp(pa.x, ptsB[idx].x, k),
        y: lerp(pa.y, ptsB[idx].y, k),
      }));
      const d = pointsToSmoothBezierPath(interpPts, smoothness, false);
      const op = round2(clamp(colorConfig.opacity * (0.35 + 0.55 * Math.sin(k * Math.PI)), 0.15, 0.95));
      lines.push(
        `    <path d="${d}" fill="none" stroke="${colors[i]}" stroke-width="${round2(1.2 + params.overlapIntensity * 1.6)}" opacity="${op}" />`
      );
      elementCount++;
    }
    groups.push({ id: 'layer-1-wireframe', content: lines.join('\n') });
  } else if (style === 'glow') {
    const glowId = `wave-glow-${seed}`;
    defs.push(
      `<filter id="${glowId}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="24" result="blur" /></filter>`
    );
    const colors = distributePaletteColors(colorConfig.colors, layerCount);
    const els: string[] = [];

    for (let i = 0; i < layerCount; i++) {
      const t = layerCount === 1 ? 0.5 : i / (layerCount - 1);
      const layerRng = rng.fork(i + 1);
      const phaseShift = params.phase + i * 0.55 + layerRng.range(-0.15, 0.15);
      const pts = buildWavePoints(width, height, t, params, amp, phaseShift, harmonics, waveBias);
      const d = pointsToSmoothBezierPath(pts, smoothness, false);
      const strokeW = Math.max(8, 22 * params.overlapIntensity);

      els.push(
        `    <path d="${d}" fill="none" stroke="${colors[i]}" stroke-width="${round2(strokeW * 2.4)}" stroke-linecap="round" opacity="0.55" filter="url(#${glowId})" />`
      );
      els.push(
        `    <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="${round2(Math.max(2, strokeW * 0.28))}" stroke-linecap="round" opacity="${round2(clamp(colorConfig.opacity * 0.85, 0.25, 0.95))}" />`
      );
      elementCount += 2;
    }
    groups.push({ id: 'layer-1-glow', content: els.join('\n') });
  } else if (style === 'ribbons') {
    const colors = distributePaletteColors(colorConfig.colors, layerCount);
    for (let i = 0; i < layerCount; i++) {
      const t = layerCount === 1 ? 0.5 : i / (layerCount - 1);
      const layerRng = rng.fork(i + 1);
      const phaseShift = params.phase + i * 0.7 + layerRng.range(-0.2, 0.2);
      const primary = colors[i];
      const secondary = colors[Math.min(layerCount - 1, i + 1)];
      const tertiary = colors[Math.max(0, i - 1)];
      const paint = buildLayerPaint(`wave-${seed}`, primary, secondary, tertiary, colorConfig, i);
      defs.push(...paint.defs);

      const topPts = buildWavePoints(width, height, t - 0.08, params, amp, phaseShift, harmonics, waveBias);
      const botPts = buildWavePoints(
        width,
        height,
        t + 0.08 + params.overlapIntensity * 0.12,
        params,
        amp * 0.9,
        phaseShift + 0.65,
        harmonics,
        waveBias
      ).reverse();

      const topCurve = pointsToSmoothBezierPath(topPts, smoothness, false);
      const botCurve = pointsToSmoothBezierPath(botPts, smoothness, false).replace(/^M [^C]+/, '');
      const d = `${topCurve} L ${round2(botPts[0].x)} ${round2(botPts[0].y)}${botCurve} Z`;

      groups.push({
        id: `layer-${i + 1}`,
        opacity: clamp(colorConfig.opacity * lerp(0.35, 0.72, (i + 1) / layerCount), 0.18, 0.85),
        content: `    <path d="${d}" fill="${paint.fill}" />`,
      });
      elementCount++;
    }
  } else {
    // 'filled'
    const colors = distributePaletteColors(colorConfig.colors, layerCount);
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

      const pts = buildWavePoints(width, height, t, params, amp, phaseShift, harmonics, waveBias);
      const curve = pointsToSmoothBezierPath(pts, smoothness, false);
      let d = curve;

      if (isVertical) {
        d = `${curve} L ${width + 40} ${height + 40} L ${width + 40} -40 Z`;
      } else if (isDiagonal) {
        d = `${curve} L ${round2(width * 1.5)} ${round2(height * 1.5)} L ${round2(-width * 0.5)} ${round2(height * 1.5)} Z`;
      } else {
        d = `${curve} L ${width + 60} ${height + 40} L -60 ${height + 40} Z`;
      }

      groups.push({
        id: `layer-${i + 1}`,
        opacity: clamp(colorConfig.opacity * lerp(0.55, 0.95, t), 0.15, 1),
        content: `    <path d="${d}" fill="${paint.fill}" />`,
      });
      elementCount++;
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
    elementCount,
  });
}
