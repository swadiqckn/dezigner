import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  ParticleParameters,
} from '../types/generator';
import { SeededRandom, valueNoise2D } from '../core/random';
import { clamp, degToRad, lerp, round2 } from '../core/math';
import { distributePaletteColors } from '../core/color';
import { evaluateCompositionWeight } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateParticleSvg(
  width: number,
  height: number,
  params: ParticleParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const targetCount = clamp(Math.round(params.particleCount), 20, 450);
  const colors = distributePaletteColors(colorConfig.colors, 8);
  const elements: string[] = [];

  const dirRad = degToRad(params.patternDirection);
  const cosD = Math.cos(dirRad);
  const sinD = Math.sin(dirRad);

  if (params.distribution === 'polka') {
    const aspect = width / Math.max(1, height);
    const cols = Math.max(4, Math.round(Math.sqrt(targetCount * 0.5 * aspect)));
    const rows = Math.max(4, Math.round((targetCount * 0.5) / cols));
    const cellW = width / cols;
    const cellH = height / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const stagger = r % 2 === 1 ? cellW * 0.5 : 0;
        const x = (c + 0.5) * cellW + stagger;
        const y = (r + 0.5) * cellH;
        const compWeight = evaluateCompositionWeight(
          clamp(x / width, 0, 1),
          clamp(y / height, 0, 1),
          composition
        );
        if (compWeight < 0.14) continue;
        const radius = Math.max(
          4,
          params.dotSize * 1.15 * params.density * (1 + rng.range(-0.2, 0.2) * params.sizeVariation)
        );
        const color = rng.pick(colors);
        const op = round2(clamp(params.opacity * colorConfig.opacity * (0.55 + 0.45 * compWeight), 0.15, 1));
        elements.push(
          `    <circle cx="${round2(x)}" cy="${round2(y)}" r="${round2(radius)}" fill="${color}" opacity="${op}" />`
        );
      }
    }
  } else if (params.distribution === 'halftone' || params.distribution === 'wave') {
    const aspect = width / Math.max(1, height);
    const cols = Math.max(5, Math.round(Math.sqrt(targetCount * aspect)));
    const rows = Math.max(5, Math.round(targetCount / cols));
    const cellW = width / cols;
    const cellH = height / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const baseX = (c + 0.5) * cellW;
        const baseY = (r + 0.5) * cellH;
        const nx = baseX / width;
        const ny = baseY / height;

        const compWeight = evaluateCompositionWeight(nx, ny, composition);
        if (compWeight < 0.12) continue;

        const proj = nx * cosD + ny * sinD;
        const waveVal =
          params.distribution === 'wave'
            ? (Math.sin(proj * Math.PI * 4 + ny * 3) + 1) * 0.5
            : 1 - Math.abs(proj - 0.5) * 1.4;

        const waveFactor = lerp(1, clamp(waveVal, 0.1, 1), params.waveInfluence);
        const fade = lerp(1, compWeight * waveFactor, params.fadeIntensity);
        const radius = Math.max(
          1,
          params.dotSize *
            0.5 *
            params.density *
            fade *
            (1 + rng.range(-0.35, 0.35) * params.sizeVariation)
        );

        const colorIdx = Math.min(
          colors.length - 1,
          Math.floor(clamp(proj, 0, 0.999) * colors.length)
        );
        const op = round2(clamp(params.opacity * colorConfig.opacity * fade, 0.08, 1));
        const offsetY =
          params.distribution === 'wave'
            ? Math.sin(nx * Math.PI * 4 + r * 0.3) * cellH * 0.45 * params.waveInfluence
            : 0;

        elements.push(
          `    <circle cx="${round2(baseX)}" cy="${round2(baseY + offsetY)}" r="${round2(radius)}" fill="${colors[colorIdx]}" opacity="${op}" />`
        );
      }
    }
  } else if (params.distribution === 'radial') {
    const cx = width * composition.focalX;
    const cy = height * composition.focalY;
    const maxR = Math.hypot(width, height) * 0.65;
    for (let i = 0; i < targetCount; i++) {
      const t = i / targetCount;
      const angle = i * 2.399963 + dirRad; // Golden angle spiral
      const r = Math.sqrt(t) * maxR * (0.6 + 0.4 * params.density);
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;

      const compWeight = evaluateCompositionWeight(
        clamp(x / width, 0, 1),
        clamp(y / height, 0, 1),
        composition
      );
      const fade = lerp(1, compWeight * (1 - t * 0.7), params.fadeIntensity);
      const radius = Math.max(
        1.2,
        params.dotSize * 0.5 * fade * (1 + rng.range(-0.3, 0.4) * params.sizeVariation)
      );
      const color = colors[Math.floor(t * (colors.length - 1))];
      const op = round2(clamp(params.opacity * colorConfig.opacity * fade, 0.1, 1));
      elements.push(
        `    <circle cx="${round2(x)}" cy="${round2(y)}" r="${round2(radius)}" fill="${color}" opacity="${op}" />`
      );
    }
  } else {
    // 'flow' or 'random'
    for (let i = 0; i < targetCount; i++) {
      const x = rng.range(0, width);
      const y = rng.range(0, height);
      const nx = x / width;
      const ny = y / height;
      const compWeight = evaluateCompositionWeight(nx, ny, composition);
      if (rng.next() > compWeight * 1.15) continue;

      const n =
        params.distribution === 'flow'
          ? valueNoise2D(nx * 4.5, ny * 4.5, seed)
          : rng.next();
      const fade = lerp(1, compWeight * (0.4 + 0.6 * n), params.fadeIntensity);
      const radius = Math.max(
        1.2,
        params.dotSize *
          0.55 *
          params.density *
          (0.5 + n * 0.8) *
          (1 + rng.range(-0.3, 0.4) * params.sizeVariation)
      );
      const color = colors[Math.floor(n * (colors.length - 1))];
      const op = round2(clamp(params.opacity * colorConfig.opacity * fade, 0.1, 1));
      elements.push(
        `    <circle cx="${round2(x)}" cy="${round2(y)}" r="${round2(radius)}" fill="${color}" opacity="${op}" />`
      );
    }
  }

  const groups: SvgLayerGroup[] = [
    {
      id: 'layer-1',
      content: elements.join('\n'),
    },
  ];

  return assembleSvgDocument({
    width,
    height,
    engine: 'particle',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs: [],
    groups,
    elementCount: elements.length,
  });
}
