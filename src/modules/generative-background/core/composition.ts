import { CompositionConfig, CompositionMode } from '../types/generator';
import { clamp, lerp, Point2D, smoothstep } from './math';
import { SeededRandom } from './random';

export const COMPOSITION_MODES: Array<{
  id: CompositionMode;
  label: string;
  description: string;
}> = [
  { id: 'balanced', label: 'Balanced', description: 'Evenly distributed across the poster' },
  { id: 'left-text', label: 'Left Text Space', description: 'Keeps left region calm for typography' },
  { id: 'right-text', label: 'Right Text Space', description: 'Keeps right region calm for typography' },
  { id: 'top-text', label: 'Top Text Space', description: 'Leaves upper area open for headlines' },
  { id: 'bottom-text', label: 'Bottom Text Space', description: 'Leaves lower area open for footers' },
  { id: 'center-focus', label: 'Centre Focus', description: 'Frames a clear central focal zone' },
  { id: 'diagonal', label: 'Diagonal', description: 'Dynamic corner-to-corner visual flow' },
  { id: 'full-coverage', label: 'Full Coverage', description: 'Rich edge-to-edge pattern coverage' },
  { id: 'minimal', label: 'Minimal', description: 'Sparse, airy, high-whitespace layout' },
];

export function getDefaultFocalForMode(mode: CompositionMode): { focalX: number; focalY: number } {
  switch (mode) {
    case 'left-text':
      return { focalX: 0.78, focalY: 0.5 };
    case 'right-text':
      return { focalX: 0.22, focalY: 0.5 };
    case 'top-text':
      return { focalX: 0.5, focalY: 0.78 };
    case 'bottom-text':
      return { focalX: 0.5, focalY: 0.22 };
    case 'center-focus':
      return { focalX: 0.5, focalY: 0.5 };
    case 'diagonal':
      return { focalX: 0.75, focalY: 0.75 };
    default:
      return { focalX: 0.5, focalY: 0.5 };
  }
}

/**
 * Evaluates how strongly elements should appear at normalized coordinates (nx, ny) in [0, 1].
 * Returns a weight in [0.05, 1.0] that directly modulates size, density, opacity, and placement.
 */
export function evaluateCompositionWeight(
  nx: number,
  ny: number,
  composition: CompositionConfig
): number {
  const { mode, safeAreaSize, focalX, focalY, visualDensity, balance } = composition;
  const safe = clamp(safeAreaSize, 0.08, 0.65);

  let modeWeight = 1;

  switch (mode) {
    case 'left-text': {
      modeWeight = smoothstep(safe * 0.35, safe + 0.25, nx);
      break;
    }
    case 'right-text': {
      modeWeight = smoothstep(safe * 0.35, safe + 0.25, 1 - nx);
      break;
    }
    case 'top-text': {
      modeWeight = smoothstep(safe * 0.35, safe + 0.25, ny);
      break;
    }
    case 'bottom-text': {
      modeWeight = smoothstep(safe * 0.35, safe + 0.25, 1 - ny);
      break;
    }
    case 'center-focus': {
      const dist = Math.hypot(nx - focalX, ny - focalY);
      modeWeight = smoothstep(safe * 0.3, safe + 0.3, dist);
      break;
    }
    case 'diagonal': {
      const diag = (nx + ny) * 0.5;
      modeWeight = smoothstep(safe * 0.25, safe + 0.35, diag);
      break;
    }
    case 'minimal': {
      const dist = Math.hypot(nx - focalX, ny - focalY);
      modeWeight = 0.25 + 0.75 * (1 - smoothstep(0.1, 0.75, dist));
      break;
    }
    case 'full-coverage': {
      modeWeight = 1.0;
      break;
    }
    case 'balanced':
    default: {
      const dist = Math.hypot(nx - focalX, ny - focalY);
      modeWeight = lerp(1.0, 0.65 + 0.35 * (1 - clamp(dist, 0, 1)), 0.4);
      break;
    }
  }

  // Blend between strict mode weight and uniform balance
  const balancedWeight = lerp(modeWeight, 0.85, (1 - balance) * 0.45);
  return clamp(balancedWeight * clamp(visualDensity, 0.15, 1), 0.04, 1);
}

/**
 * Samples a 2D point on the canvas biased by the active composition mode (rejection sampling).
 */
export function sampleCompositionPoint(
  rng: SeededRandom,
  width: number,
  height: number,
  composition: CompositionConfig,
  padding = 0
): Point2D {
  let bestPt: Point2D = {
    x: rng.range(-padding, width + padding),
    y: rng.range(-padding, height + padding),
  };
  let bestScore = -1;

  const attempts = composition.mode === 'full-coverage' ? 1 : 5;
  for (let i = 0; i < attempts; i++) {
    const x = rng.range(-padding, width + padding);
    const y = rng.range(-padding, height + padding);
    const nx = clamp(x / Math.max(1, width), 0, 1);
    const ny = clamp(y / Math.max(1, height), 0, 1);
    const w = evaluateCompositionWeight(nx, ny, composition);
    if (rng.next() <= w) {
      return { x, y };
    }
    if (w > bestScore) {
      bestScore = w;
      bestPt = { x, y };
    }
  }
  return bestPt;
}

/**
 * Returns a horizontal/vertical anchor bias for wave/organic layers based on composition.
 */
export function getCompositionWaveBias(composition: CompositionConfig): {
  xShift: number;
  yShift: number;
  amplitudeScale: number;
} {
  const safe = composition.safeAreaSize;
  switch (composition.mode) {
    case 'left-text':
      return { xShift: safe * 0.45, yShift: 0, amplitudeScale: 0.9 };
    case 'right-text':
      return { xShift: -safe * 0.45, yShift: 0, amplitudeScale: 0.9 };
    case 'top-text':
      return { xShift: 0, yShift: safe * 0.48, amplitudeScale: 0.85 };
    case 'bottom-text':
      return { xShift: 0, yShift: -safe * 0.48, amplitudeScale: 0.85 };
    case 'minimal':
      return { xShift: 0, yShift: 0.15, amplitudeScale: 0.65 };
    default:
      return { xShift: 0, yShift: 0, amplitudeScale: 1 };
  }
}
