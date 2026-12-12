import { CompositionMode, EngineId, SliderKey } from '../types/generator';
import { SeededRandom } from './random';
import { sampleRamp } from './color';
import { r1 } from './math';

/** Everything a style needs to draw. Sizes are in the style's own (virtual) canvas. */
export interface StyleCtx {
  w: number;
  h: number;
  /** One "unit" = 1/1000 of the shorter canvas side, so designs scale with the canvas. */
  u: number;
  rng: SeededRandom;
  seed: number;
  /** Unique prefix for ids in <defs>. */
  id: string;
  /** Slider values, 0..1. */
  detail: number;
  scale: number;
  depth: number;
  bg: string;
  dark: boolean;
  /** Palette ordered from closest-to-background to boldest. */
  ramp: string[];
  /** Palette in its authored order (for multicolour styles). */
  colors: string[];
  /** Colour along the ramp: 0 subtle, 1 bold. */
  tone: (t: number) => string;
  /** Anchored styles: share of the height they may fill (1 = whole canvas). */
  reach: number;
  mode: CompositionMode;
  /** Field styles: 0 in the text area, 1 elsewhere (normalised coords). */
  weight: (nx: number, ny: number) => number;
}

export interface StyleOutput {
  defs: string[];
  body: string;
  count: number;
}

export interface StyleDef {
  id: string;
  label: string;
  description: string;
  /** anchored: rises from an edge; field: covers the canvas. */
  kind: 'anchored' | 'field';
  /** Field styles: wash the text area with the background colour (default true). */
  veil?: boolean;
  /** Glow styles: swap a light background for a deep tone of the palette. */
  darkBackdrop?: boolean;
  /** Suggested grain amount (0-100) for this look. */
  grain?: number;
  render: (ctx: StyleCtx) => StyleOutput;
}

export interface EngineDef {
  id: EngineId;
  name: string;
  shortName: string;
  description: string;
  sliders: Record<Exclude<SliderKey, 'grain'>, { label: string; hint: string }>;
  styles: StyleDef[];
}

export function makeTone(ramp: string[]): (t: number) => string {
  return (t: number) => sampleRamp(ramp, t);
}

/** Soft drop shadow, used for papercut depth. */
export function shadowFilter(id: string, dx: number, dy: number, blur: number, opacity: number, color = '#000'): string {
  return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feDropShadow dx="${r1(dx)}" dy="${r1(dy)}" stdDeviation="${r1(blur)}" flood-color="${color}" flood-opacity="${Math.round(opacity * 100) / 100}"/></filter>`;
}

export function blurFilter(id: string, blur: number, pad = 60): string {
  return `<filter id="${id}" x="-${pad}%" y="-${pad}%" width="${100 + pad * 2}%" height="${100 + pad * 2}%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${r1(blur)}"/></filter>`;
}

/** Linear gradient in user space between two points. */
export function linearGradient(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stops: Array<[number, string, number?]>
): string {
  const s = stops
    .map(([o, c, a]) => `<stop offset="${Math.round(o * 1000) / 1000}" stop-color="${c}"${a !== undefined && a < 1 ? ` stop-opacity="${Math.round(a * 100) / 100}"` : ''}/>`)
    .join('');
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}">${s}</linearGradient>`;
}

export function radialGradient(
  id: string,
  cx: number,
  cy: number,
  r: number,
  stops: Array<[number, string, number?]>
): string {
  const s = stops
    .map(([o, c, a]) => `<stop offset="${Math.round(o * 1000) / 1000}" stop-color="${c}"${a !== undefined && a < 1 ? ` stop-opacity="${Math.round(a * 100) / 100}"` : ''}/>`)
    .join('');
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}">${s}</radialGradient>`;
}

export function op(n: number): string {
  return String(Math.round(Math.max(0, Math.min(1, n)) * 100) / 100);
}
