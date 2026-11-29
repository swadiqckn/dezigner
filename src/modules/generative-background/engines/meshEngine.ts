import {
  ColorConfig,
  CompositionConfig,
  GeneratedSvgResult,
  MeshParameters,
} from '../types/generator';
import { SeededRandom } from '../core/random';
import { clamp, lerp, Point2D, round2 } from '../core/math';
import { delaunayTriangulate, distance2D } from '../core/geometry';
import { distributePaletteColors } from '../core/color';
import { evaluateCompositionWeight } from '../core/composition';
import { assembleSvgDocument, SvgLayerGroup } from '../core/svgRenderer';

export function generateMeshSvg(
  width: number,
  height: number,
  params: MeshParameters,
  colorConfig: ColorConfig,
  composition: CompositionConfig,
  seed: number
): GeneratedSvgResult {
  const rng = new SeededRandom(seed);
  const count = clamp(Math.round(params.pointCount), 8, 90);
  const colors = distributePaletteColors(colorConfig.colors, 10);

  // Build jittered grid + boundary anchor points for full-canvas triangulation
  const aspect = width / Math.max(1, height);
  const cols = Math.max(3, Math.round(Math.sqrt(count * aspect)));
  const rows = Math.max(3, Math.round(count / cols));
  const cellW = width / (cols - 1);
  const cellH = height / (rows - 1);

  const points: Point2D[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      const baseX = c * cellW;
      const baseY = r * cellH;
      const jitter = isEdge ? 0 : params.randomness;
      const x = clamp(
        baseX + rng.range(-0.45, 0.45) * cellW * jitter,
        0,
        width
      );
      const y = clamp(
        baseY + rng.range(-0.45, 0.45) * cellH * jitter,
        0,
        height
      );
      points.push({ x, y });
    }
  }

  const triangles = delaunayTriangulate(points);
  const polyEls: string[] = [];
  const lineEls: string[] = [];
  const nodeEls: string[] = [];
  const drawnEdges = new Set<string>();
  const maxDist = params.connectionDistance * (Math.max(width, height) / 900);

  for (let i = 0; i < triangles.length; i++) {
    const tri = triangles[i];
    const pa = points[tri.a];
    const pb = points[tri.b];
    const pc = points[tri.c];

    const cx = (pa.x + pb.x + pc.x) / 3;
    const cy = (pa.y + pb.y + pc.y) / 3;
    const nx = clamp(cx / width, 0, 1);
    const ny = clamp(cy / height, 0, 1);
    const compWeight = evaluateCompositionWeight(nx, ny, composition);

    if (params.polygonFill) {
      const colorIdx = Math.min(
        colors.length - 1,
        Math.floor(clamp((nx * 0.6 + ny * 0.4) * params.meshComplexity + rng.range(-0.1, 0.1), 0, 0.999) * colors.length)
      );
      const op = round2(
        clamp(params.transparency * colorConfig.opacity * lerp(0.35, 0.9, compWeight), 0.1, 0.95)
      );
      polyEls.push(
        `    <polygon points="${round2(pa.x)},${round2(pa.y)} ${round2(pb.x)},${round2(pb.y)} ${round2(pc.x)},${round2(pc.y)}" fill="${colors[colorIdx]}" opacity="${op}" />`
      );
    }

    const edges: Array<[number, number]> = [
      [tri.a, tri.b],
      [tri.b, tri.c],
      [tri.c, tri.a],
    ];
    for (const [u, v] of edges) {
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      const key = `${lo}:${hi}`;
      if (drawnEdges.has(key)) continue;
      drawnEdges.add(key);

      const pu = points[u];
      const pv = points[v];
      if (!params.polygonFill && distance2D(pu, pv) > maxDist) continue;
      if (rng.next() > params.meshComplexity + 0.25) continue;

      const edgeColor = colors[(u + v) % colors.length];
      const lineOp = round2(
        clamp(params.transparency * colorConfig.opacity * (0.4 + 0.6 * compWeight), 0.1, 1)
      );
      lineEls.push(
        `    <line x1="${round2(pu.x)}" y1="${round2(pu.y)}" x2="${round2(pv.x)}" y2="${round2(pv.y)}" stroke="${edgeColor}" stroke-width="${round2(params.lineThickness)}" opacity="${lineOp}" />`
      );
    }
  }

  if (params.nodeSize > 0.2) {
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const compWeight = evaluateCompositionWeight(
        clamp(p.x / width, 0, 1),
        clamp(p.y / height, 0, 1),
        composition
      );
      if (compWeight < 0.15 && rng.next() > 0.3) continue;
      const nodeColor = colors[colors.length - 1 - (i % Math.min(3, colors.length))];
      nodeEls.push(
        `    <circle cx="${round2(p.x)}" cy="${round2(p.y)}" r="${round2(params.nodeSize)}" fill="${nodeColor}" opacity="${round2(clamp(params.transparency * colorConfig.opacity, 0.2, 1))}" />`
      );
    }
  }

  const groups: SvgLayerGroup[] = [];
  if (polyEls.length > 0) {
    groups.push({ id: 'layer-1-polygons', content: polyEls.join('\n') });
  }
  if (lineEls.length > 0) {
    groups.push({ id: 'layer-2-edges', content: lineEls.join('\n') });
  }
  if (nodeEls.length > 0) {
    groups.push({ id: 'layer-3-nodes', content: nodeEls.join('\n') });
  }

  return assembleSvgDocument({
    width,
    height,
    engine: 'mesh',
    seed,
    backgroundColor: colorConfig.backgroundColor,
    defs: [],
    groups,
    elementCount: polyEls.length + lineEls.length + nodeEls.length,
  });
}
