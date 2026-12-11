import { GeneratedSvgResult, EngineId } from '../types/generator';
import { clamp } from './math';

export interface SvgBuildInput {
  width: number;
  height: number;
  engine: EngineId;
  seed: number;
  background: string;
  defs: string[];
  layers: string[];
  /** 0..1 film grain over the whole design. */
  grain: number;
  dark: boolean;
  elementCount: number;
}

/**
 * Assembles a self-contained SVG document. Grain is drawn last as a fine noise
 * texture so every style can get the popular "grainy" print look.
 */
export function assembleSvgDocument(input: SvgBuildInput): GeneratedSvgResult {
  const { engine, seed, background, defs, layers, grain, dark, elementCount } = input;
  const w = Math.max(100, Math.round(input.width));
  const h = Math.max(100, Math.round(input.height));
  const clipId = `clip-${engine}-${seed}`;
  const allDefs = [`<clipPath id="${clipId}"><rect width="${w}" height="${h}"/></clipPath>`, ...defs];

  let grainMarkup = '';
  if (grain > 0.01) {
    // Keep grain a similar visual size on screen whether the canvas is 400px or 4000px.
    const freq = clamp(0.9 * (1400 / Math.max(w, h)), 0.35, 0.95);
    allDefs.push(
      `<filter id="grain-${seed}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq.toFixed(3)}" numOctaves="2" seed="${seed % 1000}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 ${dark ? 1 : 0}  0 0 0 0 ${dark ? 1 : 0}  0 0 0 0 ${dark ? 1 : 0}  1.6 0 0 0 -0.55"/><feComposite operator="in" in2="SourceGraphic"/></filter>`
    );
    const opacity = clamp(grain * (dark ? 0.38 : 0.55), 0, 0.6);
    grainMarkup = `\n  <rect id="grain" width="${w}" height="${h}" fill="#fff" filter="url(#grain-${seed})" opacity="${opacity.toFixed(2)}"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>${allDefs.join('')}</defs>
  <rect id="background" width="${w}" height="${h}" fill="${background}"/>
  <g id="design" clip-path="url(#${clipId})">
${layers.join('\n')}
  </g>${grainMarkup}
</svg>`;

  return { svg, width: w, height: h, engine, seed, layerCount: layers.length, elementCount, background };
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
