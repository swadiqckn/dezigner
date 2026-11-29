import { GeneratedSvgResult, EngineId } from '../types/generator';

export interface SvgLayerGroup {
  id: string;
  content: string;
  opacity?: number;
}

export interface SvgBuildInput {
  width: number;
  height: number;
  engine: EngineId;
  seed: number;
  backgroundColor: string;
  backgroundFill?: string;
  defs: string[];
  groups: SvgLayerGroup[];
  elementCount: number;
}

/**
 * Assembles a clean, self-contained, standards-compliant SVG document.
 */
export function assembleSvgDocument(input: SvgBuildInput): GeneratedSvgResult {
  const {
    width,
    height,
    engine,
    seed,
    backgroundColor,
    backgroundFill,
    defs,
    groups,
    elementCount,
  } = input;

  const w = Math.max(100, Math.round(width));
  const h = Math.max(100, Math.round(height));
  const clipId = `canvas-clip-${engine}-${seed}`;

  const allDefs = [
    `<clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" /></clipPath>`,
    ...defs,
  ];

  const groupsMarkup = groups
    .map((g) => {
      const opacityAttr =
        g.opacity !== undefined && g.opacity < 0.999
          ? ` opacity="${Math.round(g.opacity * 1000) / 1000}"`
          : '';
      return `  <g id="${g.id}"${opacityAttr}>\n${g.content}\n  </g>`;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    ${allDefs.join('\n    ')}
  </defs>
  <g id="background">
    <rect x="0" y="0" width="${w}" height="${h}" fill="${backgroundFill || backgroundColor}" />
  </g>
  <g id="composition" clip-path="url(#${clipId})">
${groupsMarkup}
  </g>
</svg>`;

  return {
    svg,
    width: w,
    height: h,
    engine,
    seed,
    layerCount: groups.length,
    elementCount,
  };
}

/**
 * Encodes an SVG string as a UTF-8 Data URL for Konva Image & HTML <img> rendering.
 */
export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
