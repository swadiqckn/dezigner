import { CanvasLayer, CanvasBackground } from '@/types/editor';

export const STANDARD_NEUTRALS = [
  { label: 'White', color: '#FFFFFF' },
  { label: 'Light Gray', color: '#E2E8F0' },
  { label: 'Medium Gray', color: '#94A3B8' },
  { label: 'Slate Gray', color: '#475569' },
  { label: 'Dark Slate', color: '#1E293B' },
  { label: 'Black', color: '#000000' },
];

/**
 * Dynamically extract all distinct colors currently used across the poster canvas
 */
export function getUsedColors(layers: CanvasLayer[], background?: CanvasBackground): string[] {
  const colorSet = new Set<string>();

  // Background
  if (background?.color && isValidHex(background.color)) {
    colorSet.add(background.color.toUpperCase());
  }
  if (background?.gradient?.stops) {
    background.gradient.stops.forEach((s) => {
      const c = stripAlpha(s.color);
      if (isValidHex(c)) colorSet.add(c.toUpperCase());
    });
  }

  // Layers
  layers.forEach((layer) => {
    // Text color & stroke
    if ('color' in layer && typeof (layer as any).color === 'string') {
      const c = (layer as any).color;
      if (isValidHex(c)) colorSet.add(c.toUpperCase());
    }
    // Shape/Icon/Badge fill & stroke
    if ('fill' in layer && typeof (layer as any).fill === 'string') {
      const f = (layer as any).fill;
      if (isValidHex(f)) colorSet.add(f.toUpperCase());
    }
    if ('stroke' in layer && typeof (layer as any).stroke === 'string') {
      const s = (layer as any).stroke;
      if (isValidHex(s)) colorSet.add(s.toUpperCase());
    }
  });

  return Array.from(colorSet);
}

/** "#RRGGBBAA" -> "#RRGGBB"; any other colour is returned unchanged. */
export function stripAlpha(color: string): string {
  return /^#[0-9A-Fa-f]{8}$/.test(color) ? color.slice(0, 7) : color;
}

/** Opacity of a hex colour as 0-100. */
export function getAlphaPercent(color: string): number {
  return /^#[0-9A-Fa-f]{8}$/.test(color) ? Math.round((parseInt(color.slice(7), 16) / 255) * 100) : 100;
}

/** Sets the opacity (0-100) of a hex colour. Fully opaque colours stay 6-digit. */
export function withAlpha(color: string, percent: number): string {
  let base = stripAlpha(color);
  if (/^#[0-9A-Fa-f]{3}$/.test(base)) base = `#${[...base.slice(1)].map((c) => c + c).join('')}`;
  if (!/^#[0-9A-Fa-f]{6}$/.test(base) || percent >= 100) return base;
  const alpha = Math.round((Math.max(0, percent) / 100) * 255);
  return `${base}${alpha.toString(16).padStart(2, '0')}`.toUpperCase();
}

/** Turns the hue of "#RRGGBB" or "#RRGGBBAA"; saturation, lightness and opacity stay. Greys do not change. */
export function turnHue(color: string, degrees: number): string {
  if (!/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(color)) return color;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  if (chroma === 0) return color;
  const sixth = max === r ? (g - b) / chroma : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  const hue = (((sixth * 60 + degrees) % 360) + 360) % 360;
  // With saturation and lightness fixed, the largest and smallest channel stay the same.
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6;
    return max - chroma * Math.max(0, Math.min(1, k, 4 - k));
  };
  const hex = [5, 3, 1].map((n) => Math.round(channel(n) * 255).toString(16).padStart(2, '0')).join('');
  return `#${hex}${color.slice(7)}`.toUpperCase();
}

function isValidHex(color?: string): boolean {
  if (!color || typeof color !== 'string') return false;
  return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color.trim());
}
