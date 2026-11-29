import { PaletteDefinition } from '../types/generator';
import { clamp, lerp } from './math';

export const PALETTES: PaletteDefinition[] = [
  {
    id: 'ocean',
    name: 'Ocean',
    background: '#06203A',
    colors: ['#0A4F7D', '#1675B9', '#3FA7D6', '#65C5D8', '#B8ECF5'],
  },
  {
    id: 'sunset',
    name: 'Sunset',
    background: '#2A102B',
    colors: ['#6A1B4D', '#C0392B', '#E67E22', '#F39C12', '#FDEBD0'],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    background: '#090D1F',
    colors: ['#141B41', '#273068', '#4E4F97', '#7A6FF0', '#C4B5FD'],
  },
  {
    id: 'pastel',
    name: 'Pastel',
    background: '#FFF7FA',
    colors: ['#FBCFE8', '#DDD6FE', '#BFDBFE', '#A7F3D0', '#FDE68A'],
  },
  {
    id: 'tropical',
    name: 'Tropical',
    background: '#062E2B',
    colors: ['#0D9488', '#10B981', '#F59E0B', '#FB7185', '#FEF08A'],
  },
  {
    id: 'corporate-blue',
    name: 'Corporate Blue',
    background: '#052347',
    colors: ['#063B73', '#1675B9', '#3898EC', '#65C5D8', '#E2F1FC'],
  },
  {
    id: 'warm-earth',
    name: 'Warm Earth',
    background: '#2B1B12',
    colors: ['#5C3A21', '#9C5B32', '#C97B4B', '#E2B07E', '#F5E6D3'],
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    background: '#0F172A',
    colors: ['#1E293B', '#334155', '#64748B', '#94A3B8', '#E2E8F0'],
  },
  {
    id: 'emerald',
    name: 'Emerald',
    background: '#03241B',
    colors: ['#065F46', '#059669', '#10B981', '#34D399', '#A7F3D0'],
  },
  {
    id: 'royal',
    name: 'Royal',
    background: '#1E0B36',
    colors: ['#4C1D95', '#6D28D9', '#9333EA', '#D97706', '#FCD34D'],
  },
  {
    id: 'vibrant',
    name: 'Vibrant',
    background: '#180B2E',
    colors: ['#EC4899', '#8B5CF6', '#3B82F6', '#06B6D4', '#F59E0B'],
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    background: '#F8FAFC',
    colors: ['#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#3B82F6'],
  },
];

export function getPaletteById(id: string): PaletteDefinition {
  return PALETTES.find((p) => p.id === id) || PALETTES[0];
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 100, g: 116, b: 139 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function interpolateColor(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex(lerp(a.r, b.r, k), lerp(a.g, b.g, k), lerp(a.b, b.b, k));
}

/**
 * Distributes colours smoothly across N layers/elements without jarring transitions.
 */
export function distributePaletteColors(
  palette: string[],
  count: number
): string[] {
  if (palette.length === 0) return Array(count).fill('#3B82F6');
  if (palette.length === 1 || count <= 1) return Array(count).fill(palette[0]);

  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const pos = (i / Math.max(1, count - 1)) * (palette.length - 1);
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const c1 = palette[idx];
    const c2 = palette[Math.min(palette.length - 1, idx + 1)];
    result.push(interpolateColor(c1, c2, frac));
  }
  return result;
}
