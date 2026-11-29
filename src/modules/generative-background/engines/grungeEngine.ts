import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  GrungeParameters,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, round2 } from '../core/math';
import { distributePaletteColors } from '../core/color';
import { evaluateCompositionWeight } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateGrungeSvg(
  width: number,
  height: number,
  params: GrungeParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const colors = distributePaletteColors(colorConfig.colors, 5);
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];
  let elementCount = 0;

  const primary = colors[0];
  const secondary = colors[Math.min(colors.length - 1, 2)];
  const accent = colors[colors.length - 1];

  // Procedural SVG fractalNoise filter for organic distressed texture
  const noiseId = `grunge-noise-${seed}`;
  const freq = clamp(params.noiseScale, 0.005, 0.1);
  const octaves = clamp(Math.round(params.octaves), 1, 6);
  const slope = clamp(params.contrast, 1, 5);
  const intercept = round2(-(slope - 1) * 0.45);

  defs.push(`<filter id="${noiseId}" x="0%" y="0%" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}" result="noise" />
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.33 0.33 0.33 0 0" result="alphaNoise" />
    <feComponentTransfer in="alphaNoise" result="contrasted">
      <feFuncA type="linear" slope="${slope}" intercept="${intercept}" />
    </feComponentTransfer>
    <feFlood flood-color="${params.invert ? accent : primary}" result="flood" />
    <feComposite in="flood" in2="contrasted" operator="in" />
  </filter>`);

  groups.push({
    id: 'layer-1-noise',
    opacity: round2(clamp(params.opacity * colorConfig.opacity * 0.85, 0.1, 1)),
    content: `    <rect x="0" y="0" width="${width}" height="${height}" filter="url(#${noiseId})" />`,
  });
  elementCount++;

  // Procedural speckles & halftone grit
  const speckleCount = clamp(Math.round(params.speckleCount), 0, 300);
  if (speckleCount > 0) {
    const speckleEls: string[] = [];
    for (let i = 0; i < speckleCount; i++) {
      const x = rng.range(0, width);
      const y = rng.range(0, height);
      const compW = evaluateCompositionWeight(x / width, y / height, composition);
      if (rng.next() > compW * 1.2) continue;

      const r =
        params.styleMode === 'halftone-grit'
          ? rng.range(1.5, 6.5)
          : rng.range(0.8, 3.8);
      const col = rng.next() > 0.4 ? secondary : accent;
      const op = round2(clamp(params.opacity * rng.range(0.2, 0.85) * compW, 0.1, 0.95));
      speckleEls.push(
        `    <circle cx="${round2(x)}" cy="${round2(y)}" r="${round2(r)}" fill="${col}" opacity="${op}" />`
      );
      elementCount++;
    }
    if (speckleEls.length > 0) {
      groups.push({ id: 'layer-2-speckles', content: speckleEls.join('\n') });
    }
  }

  // Procedural distressed scratch lines
  const scratchCount = clamp(Math.round(params.scratchCount), 0, 140);
  if (scratchCount > 0 && params.styleMode !== 'paper-grain') {
    const scratchEls: string[] = [];
    for (let i = 0; i < scratchCount; i++) {
      const x1 = rng.range(-40, width + 40);
      const y1 = rng.range(-40, height + 40);
      const len = rng.range(40, Math.min(width, height) * 0.45);
      const angle = rng.range(-Math.PI, Math.PI);
      const x2 = x1 + Math.cos(angle) * len;
      const y2 = y1 + Math.sin(angle) * len;
      const cx = (x1 + x2) / 2 + rng.range(-25, 25);
      const cy = (y1 + y2) / 2 + rng.range(-25, 25);
      const sw = round2(rng.range(0.6, 2.6));
      const col = rng.next() > 0.5 ? accent : secondary;
      const op = round2(clamp(params.opacity * rng.range(0.15, 0.65), 0.08, 0.85));

      scratchEls.push(
        `    <path d="M ${round2(x1)} ${round2(y1)} Q ${round2(cx)} ${round2(cy)} ${round2(x2)} ${round2(y2)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}" />`
      );
      elementCount++;
    }
    groups.push({ id: 'layer-3-scratches', content: scratchEls.join('\n') });
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'grunge',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs,
    groups,
    elementCount,
  });
}
