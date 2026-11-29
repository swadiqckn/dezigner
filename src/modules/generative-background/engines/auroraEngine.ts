import {
  AuroraParameters,
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, degToRad, round2 } from '../core/math';
import { distributePaletteColors } from '../core/color';
import { sampleCompositionPoint } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateAuroraSvg(
  width: number,
  height: number,
  params: AuroraParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const blobCount = clamp(Math.round(params.blobCount), 3, 10);
  const colors = distributePaletteColors(colorConfig.colors, Math.max(4, blobCount));
  const defs: string[] = [];
  const groups: SvgLayerGroup[] = [];
  let elementCount = 0;

  const blurId = `aurora-blur-${seed}`;
  const blurStd = round2(clamp(params.blurAmount, 20, 180) * (Math.min(width, height) / 1000));
  defs.push(
    `<filter id="${blurId}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${Math.max(12, blurStd)}" /></filter>`
  );

  // Base gradient wash
  const rad = degToRad(params.angle);
  const x1 = round2(50 - Math.cos(rad) * 50);
  const y1 = round2(50 - Math.sin(rad) * 50);
  const x2 = round2(50 + Math.cos(rad) * 50);
  const y2 = round2(50 + Math.sin(rad) * 50);
  const bgGradId = `aurora-bg-${seed}`;
  defs.push(`<linearGradient id="${bgGradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
    <stop offset="0%" stop-color="${colorConfig.backgroundColor}" />
    <stop offset="100%" stop-color="${colors[0]}" />
  </linearGradient>`);

  const orbEls: string[] = [];
  for (let i = 0; i < blobCount; i++) {
    const pt = sampleCompositionPoint(rng, width, height, composition, width * 0.1);
    const rx = width * rng.range(0.26, 0.55);
    const ry = height * rng.range(0.24, 0.52);
    const rot = rng.range(0, 180);
    const col = colors[i % colors.length];
    const op = round2(clamp(params.intensity * colorConfig.opacity * rng.range(0.55, 0.9), 0.2, 0.95));

    if (params.styleMode === 'aurora-wave') {
      const yBand = height * (0.2 + (i / Math.max(1, blobCount - 1)) * 0.6);
      const cpY1 = yBand + rng.range(-height * 0.25, height * 0.25);
      const cpY2 = yBand + rng.range(-height * 0.25, height * 0.25);
      orbEls.push(
        `    <path d="M -100 ${round2(yBand)} C ${round2(width * 0.33)} ${round2(cpY1)}, ${round2(width * 0.66)} ${round2(cpY2)}, ${width + 100} ${round2(yBand)}" fill="none" stroke="${col}" stroke-width="${round2(Math.min(width, height) * rng.range(0.18, 0.34))}" stroke-linecap="round" opacity="${op}" />`
      );
    } else {
      orbEls.push(
        `    <ellipse cx="${round2(pt.x)}" cy="${round2(pt.y)}" rx="${round2(rx)}" ry="${round2(ry)}" transform="rotate(${round2(rot)} ${round2(pt.x)} ${round2(pt.y)})" fill="${col}" opacity="${op}" />`
      );
    }
    elementCount++;
  }

  groups.push({
    id: 'layer-1-aurora',
    content: `  <g filter="url(#${blurId})">\n${orbEls.join('\n')}\n  </g>`,
  });

  // Fluted / Ribbed Glass vertical/angled ribs
  if (params.styleMode === 'fluted-glass') {
    const ribs = clamp(Math.round(params.fluteCount), 8, 56);
    const ribW = width / ribs;
    const ribGradId = `flute-rib-${seed}`;
    defs.push(`<linearGradient id="${ribGradId}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22" />
      <stop offset="35%" stop-color="#FFFFFF" stop-opacity="0.02" />
      <stop offset="75%" stop-color="#000000" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.18" />
    </linearGradient>`);

    const ribEls: string[] = [];
    for (let r = 0; r < ribs; r++) {
      ribEls.push(
        `    <rect x="${round2(r * ribW)}" y="0" width="${round2(ribW + 0.5)}" height="${height}" fill="url(#${ribGradId})" />`
      );
      elementCount++;
    }
    groups.push({ id: 'layer-2-flutes', content: ribEls.join('\n') });
  }

  // Starry Twilight sparkles
  if (params.styleMode === 'starry-twilight' || params.starCount > 0) {
    const count =
      params.styleMode === 'starry-twilight'
        ? Math.max(40, Math.round(params.starCount))
        : Math.round(params.starCount);
    const starEls: string[] = [];
    for (let s = 0; s < count; s++) {
      const sx = rng.range(0, width);
      const sy = rng.range(0, height);
      const sr = rng.range(0.8, 2.8);
      const sop = round2(rng.range(0.25, 0.95));
      starEls.push(
        `    <circle cx="${round2(sx)}" cy="${round2(sy)}" r="${round2(sr)}" fill="#FFFFFF" opacity="${sop}" />`
      );
      elementCount++;
    }
    if (starEls.length > 0) {
      groups.push({ id: 'layer-3-stars', content: starEls.join('\n') });
    }
  }

  // Optional subtle film grain overlay
  if (params.grainIntensity > 0.01) {
    const grainId = `aurora-grain-${seed}`;
    defs.push(`<filter id="${grainId}">
      <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" seed="${seed}" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>`);
    groups.push({
      id: 'layer-4-grain',
      opacity: round2(clamp(params.grainIntensity, 0, 0.45)),
      content: `    <rect x="0" y="0" width="${width}" height="${height}" filter="url(#${grainId})" />`,
    });
    elementCount++;
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'aurora',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    backgroundFill: `url(#${bgGradId})`,
    defs,
    groups,
    elementCount,
  });
}
