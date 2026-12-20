/**
 * PDF export with real text and shapes: what can be written as vectors is
 * (text as letter outlines, so any font looks right), and everything else is
 * placed as a picture at its own spot, keeping the order of the layers.
 */
import jsPDF from 'jspdf';
import Konva from 'konva';
import { parse, Font } from 'opentype.js';
import { useEditorStore } from '@/store/useEditorStore';

type Point = [number, number];
type Op = { op: 'm' | 'l' | 'c' | 'h'; c?: number[] };

// Scripts whose letters join or reorder need shaping, which is not done here.
const NEEDS_SHAPING = /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0E7F\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/** Print designs are drawn at 300 dots per inch, screen designs at 96. */
function dotsPerInch(presetName: string, width: number, height: number) {
  return /\bA\d\b|CR80|ID Card|Business/i.test(presetName) || Math.max(width, height) >= 2000 ? 300 : 96;
}

// ---- fonts ----------------------------------------------------------------

const fonts = new Map<string, Promise<Font | null>>();

function fetchFont(url: string): Promise<Font | null> {
  let font = fonts.get(url);
  if (!font) {
    font = fetch(url)
      .then(async (res) => (res.ok ? parse(await res.arrayBuffer()) : null))
      .catch(() => null);
    fonts.set(url, font);
    // A failed load is tried again on the next export.
    font.then((loaded) => loaded || fonts.delete(url));
  }
  return font;
}

interface Face {
  fonts: Font[];
  /** The font has no heavy cut, so the outline is thickened as browsers do. */
  embolden: boolean;
}

async function loadFace(family: string, weight: number, italic: boolean): Promise<Face | null> {
  const custom = useEditorStore.getState().customFonts.find((f) => f.family === family);
  if (custom?.dataUrl) {
    const font = await fetchFont(custom.dataUrl);
    return font ? { fonts: [font], embolden: false } : null;
  }

  const id = family.toLowerCase().replace(/\s+/g, '-');
  const style = italic ? 'italic' : 'normal';
  for (const w of weightOrder(family, weight, style)) {
    const url = (subset: string) => `https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/${subset}-${w}-${style}.ttf`;
    const latin = await fetchFont(url('latin'));
    if (!latin) continue;
    const extended = await fetchFont(url('latin-ext'));
    return { fonts: extended ? [latin, extended] : [latin], embolden: weight >= 600 && w < 600 };
  }
  return null;
}

/**
 * The weights to look for, best first, picked from what the page has for this
 * family the way the browser picks one (CSS font matching).
 */
function weightOrder(family: string, wanted: number, style: string): number[] {
  const loaded = new Set<number>();
  document.fonts.forEach((face) => {
    if (face.family.replace(/['"]/g, '') !== family || face.style !== style) return;
    const [low, high = low] = face.weight.replace('normal', '400').replace('bold', '700').split(' ').map(Number);
    // A variable font covers a range and is drawn at the wanted weight itself.
    loaded.add(Math.min(high, Math.max(low, wanted)));
  });
  const all = loaded.size ? [...loaded] : [400, 700];
  const up = all.filter((w) => w >= wanted).sort((x, y) => x - y);
  const down = all.filter((w) => w < wanted).sort((x, y) => y - x);
  if (wanted > 500) return [...up, ...down];
  if (wanted < 400) return [...down, ...up];
  return [...up.filter((w) => w <= 500), ...down, ...up.filter((w) => w > 500)];
}

// ---- drawing --------------------------------------------------------------

function parseColor(value: unknown): { r: number; g: number; b: number; a: number } | null {
  if (typeof value !== 'string' || !value || value === 'transparent' || value === 'none') return null;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = value;
  const out = String(ctx.fillStyle);
  if (out.startsWith('#')) {
    const n = parseInt(out.slice(1), 16);
    return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const [r, g, b, a = 1] = (out.match(/[\d.]+/g) || []).map(Number);
  return a === 0 ? null : { r, g, b, a };
}

/** Writes paths given in a node's own coordinates onto the page. */
class Page {
  constructor(private pdf: jsPDF, private unit: number) {}

  private toPage(node: Konva.Node) {
    const t = node.getAbsoluteTransform();
    return (x: number, y: number): Point => {
      const p = t.point({ x, y });
      return [p.x * this.unit, p.y * this.unit];
    };
  }

  private trace(node: Konva.Node, ops: Op[]) {
    const map = this.toPage(node);
    this.pdf.path(
      ops.map(({ op, c }) => {
        if (!c) return { op, c: [] };
        const out: number[] = [];
        for (let i = 0; i < c.length; i += 2) out.push(...map(c[i], c[i + 1]));
        return { op, c: out };
      }),
    );
  }

  paint(node: Konva.Shape, ops: Op[], options: { fill?: unknown; stroke?: unknown; strokeWidth?: number; dash?: number[] }) {
    const { pdf, unit } = this;
    const fill = parseColor(options.fill);
    const stroke = options.strokeWidth ? parseColor(options.stroke) : null;
    const opacity = node.getAbsoluteOpacity();
    const [a, b, c, d] = node.getAbsoluteTransform().getMatrix();
    const scale = Math.sqrt(Math.abs(a * d - b * c)) * unit;

    const alpha = (value: number) => {
      const GState = (pdf as any).GState;
      pdf.setGState(new GState({ opacity: value, 'stroke-opacity': value }));
    };
    const drawFill = () => {
      if (!fill) return;
      alpha(opacity * fill.a);
      pdf.setFillColor(fill.r, fill.g, fill.b);
      this.trace(node, ops);
      pdf.fill();
    };
    const drawStroke = () => {
      if (!stroke) return;
      alpha(opacity * stroke.a);
      pdf.setDrawColor(stroke.r, stroke.g, stroke.b);
      pdf.setLineWidth(options.strokeWidth! * scale);
      pdf.setLineCap(node.getAttr('lineCap') || 'butt');
      pdf.setLineJoin(node.getAttr('lineJoin') || 'miter');
      pdf.setLineDashPattern((options.dash || []).map((v) => v * scale), 0);
      this.trace(node, ops);
      pdf.stroke();
    };

    if (node.getAttr('fillAfterStrokeEnabled')) {
      drawStroke();
      drawFill();
    } else {
      drawFill();
      drawStroke();
    }
    alpha(1);
  }

  picture(node: Konva.Node, stage: Konva.Stage, pixelRatio: number) {
    const box = node.getClientRect();
    const x = Math.max(0, Math.floor(box.x));
    const y = Math.max(0, Math.floor(box.y));
    const width = Math.min(stage.width(), Math.ceil(box.x + box.width)) - x;
    const height = Math.min(stage.height(), Math.ceil(box.y + box.height)) - y;
    if (width <= 0 || height <= 0) return;
    const canvas = node.toCanvas({ x, y, width, height, pixelRatio });
    this.pdf.addImage(canvas, 'PNG', x * this.unit, y * this.unit, width * this.unit, height * this.unit, undefined, 'FAST');
  }
}

const KAPPA = 0.5522848;

function roundedRect(width: number, height: number, radius: number | number[]): Op[] {
  const max = Math.min(Math.abs(width), Math.abs(height)) / 2;
  const [tl, tr, br, bl] = (Array.isArray(radius) ? radius : [radius, radius, radius, radius]).map((r) => Math.min(r || 0, max));
  const k = 1 - KAPPA;
  return [
    { op: 'm', c: [tl, 0] },
    { op: 'l', c: [width - tr, 0] },
    { op: 'c', c: [width - tr * k, 0, width, tr * k, width, tr] },
    { op: 'l', c: [width, height - br] },
    { op: 'c', c: [width, height - br * k, width - br * k, height, width - br, height] },
    { op: 'l', c: [bl, height] },
    { op: 'c', c: [bl * k, height, 0, height - bl * k, 0, height - bl] },
    { op: 'l', c: [0, tl] },
    { op: 'c', c: [0, tl * k, tl * k, 0, tl, 0] },
    { op: 'h' },
  ];
}

function circle(r: number): Op[] {
  const k = r * KAPPA;
  return [
    { op: 'm', c: [r, 0] },
    { op: 'c', c: [r, k, k, r, 0, r] },
    { op: 'c', c: [-k, r, -r, k, -r, 0] },
    { op: 'c', c: [-r, -k, -k, -r, 0, -r] },
    { op: 'c', c: [k, -r, r, -k, r, 0] },
    { op: 'h' },
  ];
}

/** Konva's parsed path data, or null where it holds arcs. */
function pathOps(data: Array<{ command: string; points: number[] }>): Op[] | null {
  const ops: Op[] = [];
  let at: Point = [0, 0];
  for (const { command, points } of data) {
    if (command === 'M' || command === 'L') {
      ops.push({ op: command === 'M' ? 'm' : 'l', c: points.slice(0, 2) });
    } else if (command === 'C') {
      ops.push({ op: 'c', c: points.slice(0, 6) });
    } else if (command === 'Q') {
      ops.push({ op: 'c', c: quadratic(at, [points[0], points[1]], [points[2], points[3]]) });
    } else if (command === 'z') {
      ops.push({ op: 'h' });
      continue;
    } else {
      return null;
    }
    at = [points[points.length - 2], points[points.length - 1]];
  }
  return ops;
}

function quadratic([x0, y0]: Point, [cx, cy]: Point, [x, y]: Point): number[] {
  return [x0 + (2 / 3) * (cx - x0), y0 + (2 / 3) * (cy - y0), x + (2 / 3) * (cx - x), y + (2 / 3) * (cy - y), x, y];
}

/** The letters of a text node as outlines, laid out as Konva draws them. Null if not possible. */
async function textOps(node: any): Promise<{ ops: Op[]; embolden: boolean } | null> {
  const lines: Array<{ text: string; width: number }> = node.textArr || [];
  const align: string = node.align();
  if (!node.text() || align === 'justify' || /underline|line-through/.test(node.textDecoration()) || node.charRenderFunc?.()) return null;
  if (NEEDS_SHAPING.test(node.text())) return null;

  const style = String(node.fontStyle());
  const weight = Number(style.match(/\d00/)?.[0] ?? (/bold/.test(style) ? 700 : 400));
  const family = String(node.fontFamily()).split(',')[0].replace(/['"]/g, '').trim();
  const face = await loadFace(family, weight, /italic/.test(style));
  if (!face) return null;

  const size: number = node.fontSize();
  const spacing: number = node.letterSpacing();
  const lineHeight = node.lineHeight() * size;
  const padding: number = node.padding();
  const metrics = node.measureSize('M');
  let baseline =
    node._getTextTop() +
    (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2 +
    lineHeight / 2;

  const ops: Op[] = [];
  for (const line of lines) {
    let x = padding;
    if (align === 'right') x += node.getWidth() - line.width - padding * 2;
    if (align === 'center') x += (node.getWidth() - line.width - padding * 2) / 2;

    const start = x;
    let previous = null as { font: Font; glyph: any } | null;
    for (const char of Array.from(line.text)) {
      const font = face.fonts.find((f) => f.charToGlyphIndex(char) > 0);
      if (!font) return null;
      const glyph = font.charToGlyph(char);
      const scale = size / font.unitsPerEm;
      // Spaced letters are drawn one by one on the canvas, without kerning.
      if (!spacing && previous?.font === font) x += font.getKerningValue(previous.glyph, glyph) * scale;

      let at: Point = [0, 0];
      for (const c of glyph.getPath(x, baseline, size).commands as any[]) {
        if (c.type === 'Z') ops.push({ op: 'h' });
        else if (c.type === 'M') ops.push({ op: 'm', c: [c.x, c.y] });
        else if (c.type === 'L') ops.push({ op: 'l', c: [c.x, c.y] });
        else if (c.type === 'C') ops.push({ op: 'c', c: [c.x1, c.y1, c.x2, c.y2, c.x, c.y] });
        else ops.push({ op: 'c', c: quadratic(at, [c.x1, c.y1], [c.x, c.y]) });
        if (c.type !== 'Z') at = [c.x, c.y];
      }
      x += (glyph.advanceWidth || 0) * scale + spacing;
      previous = { font, glyph };
    }
    // A different cut of the font from the one on screen keeps the text a picture.
    if (Math.abs(x - start - line.width) > Math.max(2, line.width * 0.02)) return null;
    baseline += lineHeight;
  }
  return { ops, embolden: face.embolden };
}

/** Writes one shape as vectors; false if it has to be a picture. */
async function drawVector(page: Page, node: any): Promise<boolean> {
  if (node.hasShadow() || node.fillPatternImage() || node.fillLinearGradientColorStops() || node.fillRadialGradientColorStops()) {
    return false;
  }
  const options = { fill: node.fill(), stroke: node.stroke(), strokeWidth: node.strokeWidth(), dash: node.dash() };

  switch (node.getClassName()) {
    case 'Rect':
      page.paint(node, roundedRect(node.width(), node.height(), node.cornerRadius()), options);
      return true;
    case 'Circle':
      page.paint(node, circle(node.radius()), options);
      return true;
    case 'Line': {
      const points: number[] = node.points();
      if (node.tension() || node.bezier() || points.length < 4) return false;
      const ops: Op[] = [{ op: 'm', c: [points[0], points[1]] }];
      for (let i = 2; i < points.length; i += 2) ops.push({ op: 'l', c: [points[i], points[i + 1]] });
      if (node.closed()) ops.push({ op: 'h' });
      page.paint(node, ops, { ...options, fill: node.closed() ? options.fill : null });
      return true;
    }
    case 'Path': {
      const ops = pathOps(node.dataArray);
      if (!ops) return false;
      page.paint(node, ops, options);
      return true;
    }
    case 'Text': {
      if (options.strokeWidth && parseColor(options.stroke)) return false;
      const text = await textOps(node);
      if (!text) return false;
      page.paint(node, text.ops, {
        fill: options.fill,
        stroke: text.embolden ? options.fill : null,
        strokeWidth: text.embolden ? node.fontSize() / 40 : 0,
      });
      return true;
    }
    default:
      return false;
  }
}

const blends = (node: any) => (node.globalCompositeOperation?.() || 'source-over') !== 'source-over';

export async function buildVectorPdf(stage: Konva.Stage): Promise<jsPDF> {
  const { presetName, layers } = useEditorStore.getState();
  const width = stage.width();
  const height = stage.height();
  const dpi = dotsPerInch(presetName, width, height);
  const unit = 72 / dpi;
  const pdf = new jsPDF({
    orientation: width >= height ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [width * unit, height * unit],
    compress: true,
  });
  const page = new Page(pdf, unit);
  const pixelRatio = dpi >= 300 ? 1.5 : 3;

  // Blending and frosted glass mix layers together, which only a whole picture keeps.
  const mixes =
    layers.some((l) => (l.backdropBlur || 0) > 0) ||
    stage.find((n: Konva.Node) => n.isVisible() && blends(n)).length > 0;
  if (mixes) {
    pdf.addImage(stage.toCanvas({ pixelRatio }), 'PNG', 0, 0, width * unit, height * unit, undefined, 'FAST');
    return pdf;
  }

  const walk = async (node: any): Promise<void> => {
    if (!node.visible() || node.getClassName() === 'Transformer') return;
    if (node.getClassName() === 'Layer' || node.getClassName() === 'Group') {
      // A clipped group cannot be taken apart.
      if (node.clipFunc?.() || node.clipWidth?.()) return page.picture(node, stage, pixelRatio);
      for (const child of [...node.getChildren()]) await walk(child);
      return;
    }
    if (!(await drawVector(page, node))) page.picture(node, stage, pixelRatio);
  };

  for (const layer of stage.getLayers()) await walk(layer);
  return pdf;
}
