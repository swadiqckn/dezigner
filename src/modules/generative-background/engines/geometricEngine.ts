import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  GeometricParameters,
  GeometricShapeType,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, degToRad, round2 } from '../core/math';
import { pointsToPolygonString, regularPolygonPoints } from '../core/geometry';
import { distributePaletteColors } from '../core/color';
import { buildLayerPaint } from '../core/gradients';
import { evaluateCompositionWeight, sampleCompositionPoint } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

const MIXED_SHAPES: Exclude<GeometricShapeType, 'mixed'>[] = [
  'circle',
  'triangle',
  'square',
  'rectangle',
  'hexagon',
  'diamond',
  'polygon',
];

function renderGeometricShape(
  shape: Exclude<GeometricShapeType, 'mixed'>,
  cx: number,
  cy: number,
  size: number,
  rotationDeg: number,
  fill: string,
  opacity: number
): string {
  const half = size / 2;
  const r = round2(half);
  const rotRad = degToRad(rotationDeg);
  const transform = rotationDeg !== 0 ? ` transform="rotate(${round2(rotationDeg)} ${round2(cx)} ${round2(cy)})"` : '';
  const op = round2(opacity);

  switch (shape) {
    case 'circle':
      return `    <circle cx="${round2(cx)}" cy="${round2(cy)}" r="${r}" fill="${fill}" opacity="${op}" />`;
    case 'square':
      return `    <rect x="${round2(cx - half)}" y="${round2(cy - half)}" width="${round2(size)}" height="${round2(size)}" rx="${round2(size * 0.08)}" fill="${fill}" opacity="${op}"${transform} />`;
    case 'rectangle':
      return `    <rect x="${round2(cx - half * 1.3)}" y="${round2(cy - half * 0.7)}" width="${round2(size * 1.3)}" height="${round2(size * 0.7)}" rx="${round2(size * 0.06)}" fill="${fill}" opacity="${op}"${transform} />`;
    case 'triangle': {
      const pts = regularPolygonPoints(cx, cy, half, 3, rotRad - Math.PI / 2);
      return `    <polygon points="${pointsToPolygonString(pts)}" fill="${fill}" opacity="${op}" />`;
    }
    case 'diamond': {
      const pts = regularPolygonPoints(cx, cy, half, 4, rotRad);
      return `    <polygon points="${pointsToPolygonString(pts)}" fill="${fill}" opacity="${op}" />`;
    }
    case 'hexagon': {
      const pts = regularPolygonPoints(cx, cy, half, 6, rotRad);
      return `    <polygon points="${pointsToPolygonString(pts)}" fill="${fill}" opacity="${op}" />`;
    }
    case 'polygon':
    default: {
      const pts = regularPolygonPoints(cx, cy, half, 5, rotRad - Math.PI / 2);
      return `    <polygon points="${pointsToPolygonString(pts)}" fill="${fill}" opacity="${op}" />`;
    }
  }
}

export function generateGeometricSvg(
  width: number,
  height: number,
  params: GeometricParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const count = clamp(Math.round(params.shapeCount), 4, 150);
  const palette = distributePaletteColors(colorConfig.colors, Math.max(5, Math.min(12, count)));
  const defs: string[] = [];
  const elements: string[] = [];

  const paintSlots = palette.map((c, idx) => {
    const next = palette[(idx + 1) % palette.length];
    const prev = palette[(idx + palette.length - 1) % palette.length];
    const paint = buildLayerPaint(`geo-${seed}`, c, next, prev, colorConfig, idx);
    defs.push(...paint.defs);
    return paint.fill;
  });

  if (params.layoutMode === 'bauhaus') {
    const cols = clamp(Math.round(params.gridDensity), 2, 12);
    const rows = Math.max(2, Math.round(cols * (height / width)));
    const tileW = width / cols;
    const tileH = height / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * tileW;
        const y = r * tileH;
        const nx = (c + 0.5) / cols;
        const ny = (r + 0.5) / rows;
        const compWeight = evaluateCompositionWeight(nx, ny, composition);
        if (compWeight < 0.16 && rng.next() > compWeight * 1.4) continue;

        const op = round2(clamp(params.transparency * colorConfig.opacity * (0.65 + 0.35 * compWeight), 0.15, 1));
        const bgFill = paintSlots[(r * cols + c) % paintSlots.length];
        const fgFill = paintSlots[(r * cols + c + 2) % paintSlots.length];
        const kind = rng.int(0, 5);
        const rx = round2(x);
        const ry = round2(y);
        const rw = round2(tileW);
        const rh = round2(tileH);

        if (kind === 0) {
          // Quarter-circle arc tile
          const corner = rng.int(0, 3);
          const cx = corner === 1 || corner === 2 ? rx + rw : rx;
          const cy = corner === 2 || corner === 3 ? ry + rh : ry;
          const rad = round2(Math.min(tileW, tileH));
          const sx = corner === 1 || corner === 2 ? cx - rad : cx + rad;
          const sy = cy;
          const ex = cx;
          const ey = corner === 2 || corner === 3 ? cy - rad : cy + rad;
          const sweep = corner === 0 || corner === 2 ? 1 : 0;
          elements.push(
            `    <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${bgFill}" opacity="${round2(op * 0.45)}" />`,
            `    <path d="M ${round2(cx)} ${round2(cy)} L ${round2(sx)} ${round2(sy)} A ${rad} ${rad} 0 0 ${sweep} ${round2(ex)} ${round2(ey)} Z" fill="${fgFill}" opacity="${op}" />`
          );
        } else if (kind === 1) {
          // Diagonal split triangle
          const flip = rng.next() > 0.5;
          const pts = flip
            ? `${rx},${ry} ${rx + rw},${ry} ${rx},${ry + rh}`
            : `${rx + rw},${ry} ${rx + rw},${ry + rh} ${rx},${ry + rh}`;
          elements.push(
            `    <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${bgFill}" opacity="${round2(op * 0.35)}" />`,
            `    <polygon points="${pts}" fill="${fgFill}" opacity="${op}" />`
          );
        } else if (kind === 2) {
          // Centered circle inside square
          const rad = round2(Math.min(tileW, tileH) * 0.38);
          elements.push(
            `    <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${bgFill}" opacity="${round2(op * 0.4)}" />`,
            `    <circle cx="${round2(x + tileW / 2)}" cy="${round2(y + tileH / 2)}" r="${rad}" fill="${fgFill}" opacity="${op}" />`
          );
        } else if (kind === 3) {
          // Concentric double circle
          const r1 = round2(Math.min(tileW, tileH) * 0.44);
          const r2 = round2(r1 * 0.48);
          elements.push(
            `    <circle cx="${round2(x + tileW / 2)}" cy="${round2(y + tileH / 2)}" r="${r1}" fill="${bgFill}" opacity="${op}" />`,
            `    <circle cx="${round2(x + tileW / 2)}" cy="${round2(y + tileH / 2)}" r="${r2}" fill="${fgFill}" opacity="${op}" />`
          );
        } else if (kind === 4) {
          // Striped bars
          const bars = 4;
          const barH = tileH / (bars * 2);
          for (let b = 0; b < bars; b++) {
            elements.push(
              `    <rect x="${rx}" y="${round2(y + b * barH * 2)}" width="${rw}" height="${round2(barH)}" fill="${fgFill}" opacity="${op}" />`
            );
          }
        } else {
          // Semicircle
          const rad = round2(Math.min(tileW, tileH) * 0.5);
          elements.push(
            `    <path d="M ${rx} ${round2(y + tileH)} A ${rad} ${rad} 0 0 1 ${round2(x + tileW)} ${round2(y + tileH)} Z" fill="${fgFill}" opacity="${op}" />`
          );
        }
      }
    }
  } else if (params.layoutMode === 'grid') {
    const cols = clamp(Math.round(params.gridDensity), 2, 14);
    const rows = Math.max(2, Math.round(cols * (height / width)));
    const cellW = (width / cols) * params.spacing;
    const cellH = (height / rows) * params.spacing;
    const startX = (width - cellW * (cols - 1)) / 2;
    const startY = (height - cellH * (rows - 1)) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (elements.length >= count) break;
        const jitterX = rng.gaussian() * cellW * 0.45 * params.positionVariation;
        const jitterY = rng.gaussian() * cellH * 0.45 * params.positionVariation;
        const cx = startX + c * cellW + jitterX;
        const cy = startY + r * cellH + jitterY;

        const nx = clamp(cx / width, 0, 1);
        const ny = clamp(cy / height, 0, 1);
        const compWeight = evaluateCompositionWeight(nx, ny, composition);
        if (compWeight < 0.18 && rng.next() > compWeight * 1.5) continue;

        const scaleFactor =
          (1 + rng.range(-0.45, 0.55) * params.randomScaling) *
          (0.45 + 0.55 * compWeight);
        const size = Math.max(12, params.size * scaleFactor);
        const rot = params.rotation + rng.range(-180, 180) * params.randomRotation;
        const shape =
          params.shapeType === 'mixed' ? rng.pick(MIXED_SHAPES) : params.shapeType;
        const fill = paintSlots[(r * cols + c) % paintSlots.length];
        const op = clamp(
          params.transparency * colorConfig.opacity * (0.4 + 0.6 * compWeight),
          0.08,
          1
        );

        elements.push(renderGeometricShape(shape, cx, cy, size, rot, fill, op));
      }
    }
  } else {
    const clusterCenter = {
      x: width * composition.focalX,
      y: height * composition.focalY,
    };

    for (let i = 0; i < count; i++) {
      const pt =
        params.layoutMode === 'clustered'
          ? {
              x: clusterCenter.x + rng.gaussian() * width * 0.32 * (0.4 + params.positionVariation),
              y: clusterCenter.y + rng.gaussian() * height * 0.32 * (0.4 + params.positionVariation),
            }
          : sampleCompositionPoint(rng, width, height, composition, params.size * 0.3);

      const nx = clamp(pt.x / width, 0, 1);
      const ny = clamp(pt.y / height, 0, 1);
      const compWeight = evaluateCompositionWeight(nx, ny, composition);

      const scaleFactor =
        (1 + rng.range(-0.5, 0.75) * params.randomScaling) *
        (0.4 + 0.6 * compWeight);
      const size = Math.max(14, params.size * scaleFactor);
      const rot = params.rotation + rng.range(-180, 180) * params.randomRotation;
      const shape =
        params.shapeType === 'mixed' ? rng.pick(MIXED_SHAPES) : params.shapeType;
      const fill = paintSlots[i % paintSlots.length];
      const op = clamp(
        params.transparency * colorConfig.opacity * (0.35 + 0.65 * compWeight),
        0.08,
        1
      );

      elements.push(renderGeometricShape(shape, pt.x, pt.y, size, rot, fill, op));
    }
  }

  const groups: SvgLayerGroup[] = [
    {
      id: 'layer-1',
      content: elements.join('\n'),
    },
  ];

  return assembleSvgDocument({
    width,
    height,
    engine: 'geometric',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs,
    groups,
    elementCount: elements.length,
  });
}
