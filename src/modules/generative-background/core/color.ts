import { PaletteDefinition } from '../types/generator';
import { clamp, lerp } from './math';

/**
 * Curated palettes. Each `colors` list is a tonal ramp that works on its background,
 * picked to match the most common stock vector background colourways.
 */
export const PALETTES: PaletteDefinition[] = [
  { id: 'corporate-blue', name: 'Corporate Blue', background: '#F4F8FD', colors: ['#D6E6F7', '#8CB8E8', '#3D86D6', '#1559B0', '#0B2F6B'] },
  { id: 'ocean', name: 'Deep Ocean', background: '#061A33', colors: ['#0C2F57', '#14508A', '#1F7BC0', '#4FB0E6', '#B5E3FA'] },
  { id: 'sunset', name: 'Sunset', background: '#FFF1E6', colors: ['#FFD0B0', '#FF9E7A', '#F2606B', '#C03B78', '#5C2A7E'] },
  { id: 'midnight', name: 'Midnight Violet', background: '#0D0822', colors: ['#24134F', '#43219A', '#7440E0', '#B077FF', '#F59BE0'] },
  { id: 'mint', name: 'Fresh Mint', background: '#F0FAF6', colors: ['#CCEEE0', '#8AD9BE', '#3BBB97', '#14856C', '#0A4B45'] },
  { id: 'pastel', name: 'Soft Pastel', background: '#FFF8F3', colors: ['#FFE2D1', '#FFC7C2', '#F4B0D0', '#C6B4F2', '#9DBCF7'] },
  { id: 'forest', name: 'Forest', background: '#0C241D', colors: ['#143A2F', '#1E5644', '#2E7A5B', '#5BA57A', '#C2E5B5'] },
  { id: 'luxury-gold', name: 'Luxury Gold', background: '#0E0D0C', colors: ['#1F1C17', '#3D3222', '#89682F', '#C9A04E', '#F4DA94'] },
  { id: 'neon', name: 'Neon Night', background: '#0A0B26', colors: ['#2C1A6E', '#6A2BE0', '#E03FB0', '#FF7859', '#FFD166'] },
  { id: 'coral-teal', name: 'Coral & Teal', background: '#FDF5EC', colors: ['#F9DCC6', '#F4A07F', '#E86450', '#2A9D8F', '#22495A'] },
  { id: 'rose', name: 'Rose', background: '#FFF2F4', colors: ['#FFD8E0', '#FCA6BB', '#F06C91', '#C1406C', '#741E45'] },
  { id: 'sky', name: 'Sky', background: '#EEF6FF', colors: ['#D2E7FF', '#A4CEFF', '#68ACF6', '#3780DF', '#1B4BA3'] },
  { id: 'aurora', name: 'Aurora', background: '#040A18', colors: ['#0A3652', '#0A7E8B', '#3BD9CF', '#7A2EBF', '#F2268A'] },
  { id: 'retro', name: 'Retro Pop', background: '#FFF3DE', colors: ['#FFC93C', '#FF6B6B', '#3BC9A7', '#4361EE', '#2B2D42'] },
  { id: 'bauhaus', name: 'Bauhaus', background: '#F3EBDD', colors: ['#E9B949', '#D9553B', '#2F5D9E', '#1E7B6B', '#1C1C1C'] },
  { id: 'mono-dark', name: 'Graphite', background: '#111317', colors: ['#1E2128', '#2D323B', '#4A515D', '#7E8693', '#D8DCE2'] },
  { id: 'mono-light', name: 'Paper White', background: '#FAFAF8', colors: ['#EEEEEA', '#DADAD5', '#B6B6B0', '#7C7C78', '#383836'] },
  { id: 'earth', name: 'Warm Earth', background: '#F6EEE3', colors: ['#E8D3BA', '#D3A97F', '#B9774B', '#8A4B2E', '#4A2A1C'] },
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
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function mix(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex(lerp(a.r, b.r, k), lerp(a.g, b.g, k), lerp(a.b, b.b, k));
}

/** Kept for older callers. */
export const interpolateColor = mix;

export function lighten(hex: string, t: number): string {
  return mix(hex, '#FFFFFF', t);
}

export function darken(hex: string, t: number): string {
  return mix(hex, '#000000', t);
}

/** Relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function isDark(hex: string): boolean {
  return luminance(hex) < 0.22;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Samples `count` evenly spaced colours along a ramp. */
export function distributePaletteColors(palette: string[], count: number): string[] {
  if (palette.length === 0) return Array(count).fill('#3B82F6');
  if (palette.length === 1 || count <= 1) return Array(count).fill(palette[palette.length - 1]);
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(sampleRamp(palette, i / Math.max(1, count - 1)));
  }
  return result;
}

export function sampleRamp(ramp: string[], t: number): string {
  if (ramp.length === 0) return '#3B82F6';
  if (ramp.length === 1) return ramp[0];
  const pos = clamp(t, 0, 1) * (ramp.length - 1);
  const idx = Math.floor(pos);
  return mix(ramp[idx], ramp[Math.min(ramp.length - 1, idx + 1)], pos - idx);
}

/**
 * Orders palette colours from the one closest to the background to the one that
 * stands out most, so engines can layer subtle shapes behind bold ones on any palette.
 */
export function rampFromBackground(colors: string[], background: string): string[] {
  return [...colors].sort((a, b) => contrastRatio(a, background) - contrastRatio(b, background));
}
