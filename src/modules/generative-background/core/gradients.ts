import { ColorConfig } from '../types/generator';
import { degToRad, round2 } from './math';
import { interpolateColor } from './color';

export interface LayerPaintResult {
  fill: string;
  defs: string[];
}

/**
 * Generates an SVG <linearGradient> or <radialGradient> definition for a layer or background.
 */
export function buildLayerPaint(
  id: string,
  primaryColor: string,
  secondaryColor: string,
  tertiaryColor: string,
  colorConfig: ColorConfig,
  layerIndex = 0
): LayerPaintResult {
  const { fillMode, gradientAngle } = colorConfig;

  if (fillMode === 'solid') {
    return { fill: primaryColor, defs: [] };
  }

  const gradId = `grad-${id}-${layerIndex}`;

  if (fillMode === 'radial-gradient') {
    const def = `<radialGradient id="${gradId}" cx="50%" cy="50%" r="65%" fx="35%" fy="35%">
      <stop offset="0%" stop-color="${primaryColor}" />
      <stop offset="100%" stop-color="${secondaryColor}" />
    </radialGradient>`;
    return { fill: `url(#${gradId})`, defs: [def] };
  }

  const rad = degToRad(gradientAngle + layerIndex * 12);
  const x1 = round2(50 - Math.cos(rad) * 50);
  const y1 = round2(50 - Math.sin(rad) * 50);
  const x2 = round2(50 + Math.cos(rad) * 50);
  const y2 = round2(50 + Math.sin(rad) * 50);

  if (fillMode === 'multi-stop') {
    const mid = interpolateColor(primaryColor, secondaryColor, 0.5);
    const def = `<linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
      <stop offset="0%" stop-color="${primaryColor}" />
      <stop offset="50%" stop-color="${mid}" />
      <stop offset="100%" stop-color="${tertiaryColor}" />
    </linearGradient>`;
    return { fill: `url(#${gradId})`, defs: [def] };
  }

  // linear-gradient
  const def = `<linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
    <stop offset="0%" stop-color="${primaryColor}" />
    <stop offset="100%" stop-color="${secondaryColor}" />
  </linearGradient>`;
  return { fill: `url(#${gradId})`, defs: [def] };
}
