import { CompositionConfig, CompositionMode } from '../types/generator';
import { clamp, smoothstep } from './math';

export const COMPOSITION_MODES: Array<{ id: CompositionMode; label: string; description: string }> = [
  { id: 'balanced', label: 'Full Design', description: 'The pattern uses the whole canvas' },
  { id: 'top-text', label: 'Text on Top', description: 'Keeps the top calm for a headline' },
  { id: 'bottom-text', label: 'Text at Bottom', description: 'Keeps the bottom calm for text' },
  { id: 'left-text', label: 'Text on Left', description: 'Keeps the left side calm for text' },
  { id: 'right-text', label: 'Text on Right', description: 'Keeps the right side calm for text' },
  { id: 'center-focus', label: 'Text in Centre', description: 'Frames a calm centre area' },
];

const VALID_MODES = new Set<CompositionMode>(COMPOSITION_MODES.map((m) => m.id));

export function sanitizeComposition(c: Partial<CompositionConfig> | undefined): CompositionConfig {
  const mode = c?.mode && VALID_MODES.has(c.mode) ? c.mode : 'balanced';
  return { mode, safeAreaSize: clamp(Number(c?.safeAreaSize) || 0.4, 0.2, 0.6) };
}

/**
 * An "anchored" style always draws its content rising from the bottom edge of a
 * virtual canvas. A frame maps that virtual canvas onto the real one so the same
 * style can hug the bottom, top, left or right edge.
 */
export interface AnchorFrame {
  vw: number;
  vh: number;
  transform: string;
}

export function anchorFrames(w: number, h: number, mode: CompositionMode): AnchorFrame[] {
  const identity: AnchorFrame = { vw: w, vh: h, transform: '' };
  const flipV: AnchorFrame = { vw: w, vh: h, transform: `matrix(1 0 0 -1 0 ${h})` };
  switch (mode) {
    case 'bottom-text':
      return [flipV];
    case 'left-text':
      // virtual bottom -> real right edge
      return [{ vw: h, vh: w, transform: 'matrix(0 1 1 0 0 0)' }];
    case 'right-text':
      // virtual bottom -> real left edge
      return [{ vw: h, vh: w, transform: `matrix(0 1 -1 0 ${w} 0)` }];
    case 'center-focus':
      return [identity, flipV];
    default:
      return [identity];
  }
}

/** How much of the virtual height an anchored style may fill. */
export function anchorReach(composition: CompositionConfig): number {
  const safe = composition.safeAreaSize;
  switch (composition.mode) {
    case 'balanced':
      return 1;
    case 'center-focus':
      return clamp((1 - safe) / 2, 0.18, 0.42);
    default:
      return clamp(1 - safe, 0.35, 0.8);
  }
}

/**
 * For styles that cover the whole canvas: 0 inside the text area, 1 where the
 * pattern may be at full strength.
 */
export function fieldWeight(nx: number, ny: number, composition: CompositionConfig): number {
  const safe = composition.safeAreaSize;
  const feather = 0.14;
  switch (composition.mode) {
    case 'top-text':
      return smoothstep(safe - feather * 0.5, safe + feather, ny);
    case 'bottom-text':
      return smoothstep(safe - feather * 0.5, safe + feather, 1 - ny);
    case 'left-text':
      return smoothstep(safe - feather * 0.5, safe + feather, nx);
    case 'right-text':
      return smoothstep(safe - feather * 0.5, safe + feather, 1 - nx);
    case 'center-focus': {
      const d = Math.hypot((nx - 0.5) / 0.5, (ny - 0.5) / 0.5);
      return smoothstep(safe * 0.9, safe * 0.9 + 0.35, d);
    }
    default:
      return 1;
  }
}

/** A soft wash of the background colour over the text area, for full-canvas styles. */
export function buildVeil(
  id: string,
  w: number,
  h: number,
  bg: string,
  composition: CompositionConfig,
  strength = 0.88
): { defs: string[]; body: string } {
  const { mode, safeAreaSize: safe } = composition;
  if (mode === 'balanced') return { defs: [], body: '' };
  const o = strength;
  if (mode === 'center-focus') {
    const def = `<radialGradient id="${id}" cx="50%" cy="50%" r="${Math.round((safe * 0.5 + 0.22) * 100)}%"><stop offset="0" stop-color="${bg}" stop-opacity="${o}"/><stop offset="0.55" stop-color="${bg}" stop-opacity="${o * 0.75}"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>`;
    return { defs: [def], body: `<rect width="${w}" height="${h}" fill="url(#${id})"/>` };
  }
  const dirs: Record<string, [number, number, number, number]> = {
    'top-text': [0, 0, 0, 1],
    'bottom-text': [0, 1, 0, 0],
    'left-text': [0, 0, 1, 0],
    'right-text': [1, 0, 0, 0],
  };
  const [x1, y1, x2, y2] = dirs[mode];
  const stopA = clamp(safe * 0.75, 0.05, 0.6);
  const stopB = clamp(safe + 0.18, 0.2, 0.85);
  const def = `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${bg}" stop-opacity="${o}"/><stop offset="${stopA}" stop-color="${bg}" stop-opacity="${o * 0.9}"/><stop offset="${stopB}" stop-color="${bg}" stop-opacity="0"/></linearGradient>`;
  return { defs: [def], body: `<rect width="${w}" height="${h}" fill="url(#${id})"/>` };
}
