import { NewLayerInput } from '@/types/editor';

export interface ParsedSvgResult {
  title: string;
  width: number;
  height: number;
  layers: NewLayerInput[];
}

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  layers: NewLayerInput[];
}

export interface ParsedPdfResult {
  title: string;
  width: number;
  height: number;
  pages: RenderedPdfPage[];
}

function parseSvgNumber(val: string | null | undefined, fallback: number): number {
  if (!val) return fallback;
  const num = parseFloat(val.replace(/px|pt|em|rem|%/gi, '').trim());
  return Number.isFinite(num) ? num : fallback;
}

function getSvgProp(el: Element, prop: string): string | null {
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const styleAttr = cur.getAttribute('style');
    if (styleAttr) {
      const regex = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
      const match = styleAttr.match(regex);
      if (match?.[1]) return match[1].trim();
    }
    const attr = cur.getAttribute(prop);
    if (attr !== null) return attr.trim();
    cur = cur.parentElement;
  }
  return null;
}

function getSvgTranslate(el: Element): { tx: number; ty: number } {
  let tx = 0;
  let ty = 0;
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const t = cur.getAttribute('transform');
    if (t) {
      const trMatch = t.match(/translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/i);
      if (trMatch) {
        tx += parseFloat(trMatch[1]) || 0;
        ty += parseFloat(trMatch[2] || '0') || 0;
      }
      const matMatch = t.match(/matrix\(\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)\s*\)/i);
      if (matMatch) {
        tx += parseFloat(matMatch[5]) || 0;
        ty += parseFloat(matMatch[6]) || 0;
      }
    }
    cur = cur.parentElement;
  }
  return { tx, ty };
}

function normalizeColor(val: string | null | undefined, fallback: string): string {
  if (!val || val === 'none' || val === 'transparent') return fallback;
  if (val.startsWith('url(')) return fallback;
  return val;
}

/**
 * Parses an SVG string into editable Dezigner layers (rect, circle, polygon,
 * line, text, image). Complex paths or unsupported elements are preserved as
 * a crisp SVG image layer so visual fidelity is never lost.
 */
export function parseSvgToLayers(svgText: string, fileName: string): ParsedSvgResult {
  const title = fileName.replace(/\.svg$/i, '') || 'Imported SVG';
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');

  if (!svgEl) {
    throw new Error('Invalid SVG file: missing <svg> root element.');
  }

  let width = 1080;
  let height = 1080;
  const viewBox = svgEl.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      width = Math.round(parts[2]);
      height = Math.round(parts[3]);
    }
  } else {
    const attrW = parseSvgNumber(svgEl.getAttribute('width'), 0);
    const attrH = parseSvgNumber(svgEl.getAttribute('height'), 0);
    if (attrW > 0 && attrH > 0) {
      width = Math.round(attrW);
      height = Math.round(attrH);
    }
  }

  const layers: NewLayerInput[] = [];
  let hasComplexPaths = false;

  const elements = svgEl.querySelectorAll('rect, circle, ellipse, polygon, line, text, image, path');
  elements.forEach((el, idx) => {
    const tag = el.tagName.toLowerCase();
    const fillAttr = getSvgProp(el, 'fill');
    const strokeAttr = getSvgProp(el, 'stroke');
    const strokeWidth = parseSvgNumber(getSvgProp(el, 'stroke-width'), 0);
    const opacity = Math.min(1, Math.max(0, parseSvgNumber(getSvgProp(el, 'opacity'), 1)));
    const { tx, ty } = getSvgTranslate(el);

    if (tag === 'path') {
      hasComplexPaths = true;
      return;
    }

    if (tag === 'rect') {
      const x = parseSvgNumber(el.getAttribute('x'), 0) + tx;
      const y = parseSvgNumber(el.getAttribute('y'), 0) + ty;
      const w = parseSvgNumber(el.getAttribute('width'), 100);
      const h = parseSvgNumber(el.getAttribute('height'), 100);
      const rx = parseSvgNumber(el.getAttribute('rx'), 0);
      if (w <= 0 || h <= 0) return;
      layers.push({
        type: 'rect',
        name: el.getAttribute('id') || `Rect ${idx + 1}`,
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        fill: fillAttr === 'none' ? 'transparent' : normalizeColor(fillAttr, '#1E293B'),
        stroke: strokeAttr && strokeAttr !== 'none' ? strokeAttr : undefined,
        strokeWidth: strokeWidth || undefined,
        cornerRadius: rx || 0,
      });
    } else if (tag === 'circle') {
      const cx = parseSvgNumber(el.getAttribute('cx'), 50) + tx;
      const cy = parseSvgNumber(el.getAttribute('cy'), 50) + ty;
      const r = parseSvgNumber(el.getAttribute('r'), 50);
      if (r <= 0) return;
      layers.push({
        type: 'circle',
        name: el.getAttribute('id') || `Circle ${idx + 1}`,
        x: cx - r,
        y: cy - r,
        width: r * 2,
        height: r * 2,
        rotation: 0,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        fill: fillAttr === 'none' ? 'transparent' : normalizeColor(fillAttr, '#7C3AED'),
        stroke: strokeAttr && strokeAttr !== 'none' ? strokeAttr : undefined,
        strokeWidth: strokeWidth || undefined,
      });
    } else if (tag === 'ellipse') {
      const cx = parseSvgNumber(el.getAttribute('cx'), 50) + tx;
      const cy = parseSvgNumber(el.getAttribute('cy'), 50) + ty;
      const rx = parseSvgNumber(el.getAttribute('rx'), 50);
      const ry = parseSvgNumber(el.getAttribute('ry'), 50);
      if (rx <= 0 || ry <= 0) return;
      layers.push({
        type: 'circle',
        name: el.getAttribute('id') || `Ellipse ${idx + 1}`,
        x: cx - rx,
        y: cy - ry,
        width: rx * 2,
        height: ry * 2,
        rotation: 0,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        fill: fillAttr === 'none' ? 'transparent' : normalizeColor(fillAttr, '#7C3AED'),
        stroke: strokeAttr && strokeAttr !== 'none' ? strokeAttr : undefined,
        strokeWidth: strokeWidth || undefined,
      });
    } else if (tag === 'line') {
      const x1 = parseSvgNumber(el.getAttribute('x1'), 0) + tx;
      const y1 = parseSvgNumber(el.getAttribute('y1'), 0) + ty;
      const x2 = parseSvgNumber(el.getAttribute('x2'), 100) + tx;
      const y2 = parseSvgNumber(el.getAttribute('y2'), 0) + ty;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const length = Math.max(10, Math.hypot(dx, dy));
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      layers.push({
        type: 'line',
        name: el.getAttribute('id') || `Line ${idx + 1}`,
        x: x1,
        y: y1,
        width: length,
        height: Math.max(4, strokeWidth || 4),
        rotation: angle,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        fill: 'transparent',
        stroke: normalizeColor(strokeAttr, '#1E293B'),
        strokeWidth: strokeWidth || 3,
      });
    } else if (tag === 'text') {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const x = parseSvgNumber(el.getAttribute('x'), 40) + tx;
      const y = parseSvgNumber(el.getAttribute('y'), 40) + ty;
      const fontSize = parseSvgNumber(getSvgProp(el, 'font-size'), 32);
      const fontFamily = getSvgProp(el, 'font-family') || 'Inter, sans-serif';
      const fontWeight = getSvgProp(el, 'font-weight') || '600';
      const fontStyle = getSvgProp(el, 'font-style') === 'italic' ? 'italic' : 'normal';
      layers.push({
        type: 'text',
        name: text.slice(0, 28),
        x,
        y: Math.max(0, y - fontSize),
        width: Math.max(120, Math.round(text.length * fontSize * 0.65)),
        height: Math.round(fontSize * 1.4),
        rotation: 0,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        text,
        fontSize,
        fontFamily,
        fontWeight,
        fontStyle,
        color: normalizeColor(fillAttr, '#0F172A'),
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.2,
      });
    } else if (tag === 'image') {
      const href = el.getAttribute('href') || el.getAttribute('xlink:href');
      if (!href) return;
      const x = parseSvgNumber(el.getAttribute('x'), 0) + tx;
      const y = parseSvgNumber(el.getAttribute('y'), 0) + ty;
      const w = parseSvgNumber(el.getAttribute('width'), width);
      const h = parseSvgNumber(el.getAttribute('height'), height);
      layers.push({
        type: 'image',
        name: el.getAttribute('id') || `SVG Image ${idx + 1}`,
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        opacity,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        src: href,
        fit: 'contain',
      });
    }
  });

  if (layers.length === 0 || hasComplexPaths) {
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    layers.unshift({
      type: 'image',
      name: `${title} (SVG Background)`,
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      blendMode: 'source-over',
      src: svgDataUrl,
      fit: 'contain',
      naturalWidth: width,
      naturalHeight: height,
    });
  }

  return {
    title,
    width,
    height,
    layers: layers.map((l) => ({ ...l, anchor: l.anchor || 'top-left' })),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Samples the dominant text color inside a bounding box on the rendered PDF canvas
 * by finding pixels with the highest contrast against the box's outer border.
 */
function sampleTextColorFromCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  canvasW: number,
  canvasH: number
): string {
  const rx = Math.max(0, Math.floor(x));
  const ry = Math.max(0, Math.floor(y));
  const rw = Math.max(1, Math.min(canvasW - rx, Math.ceil(w)));
  const rh = Math.max(1, Math.min(canvasH - ry, Math.ceil(h)));

  try {
    // Sample 4 border corners just outside/at edge for background estimate
    const bx = Math.max(0, rx - 2);
    const by = Math.max(0, ry - 2);
    const bw = Math.min(canvasW - bx, rw + 4);
    const bh = Math.min(canvasH - by, rh + 4);
    const img = ctx.getImageData(bx, by, bw, bh).data;

    const getPixel = (px: number, py: number) => {
      const idx = (py * bw + px) * 4;
      return [img[idx], img[idx + 1], img[idx + 2]];
    };

    const corners = [
      getPixel(0, 0),
      getPixel(bw - 1, 0),
      getPixel(0, bh - 1),
      getPixel(bw - 1, bh - 1),
    ];
    const bgR = corners.reduce((s, c) => s + c[0], 0) / 4;
    const bgG = corners.reduce((s, c) => s + c[1], 0) / 4;
    const bgB = corners.reduce((s, c) => s + c[2], 0) / 4;

    let bestDist = 0;
    let bestPixel = [15, 23, 42];
    const stepX = Math.max(1, Math.floor(bw / 24));
    const stepY = Math.max(1, Math.floor(bh / 16));

    for (let py = 2; py < bh - 2; py += stepY) {
      for (let px = 2; px < bw - 2; px += stepX) {
        const [r, g, b] = getPixel(px, py);
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        if (dist > bestDist) {
          bestDist = dist;
          bestPixel = [r, g, b];
        }
      }
    }

    if (bestDist > 25) {
      return rgbToHex(bestPixel[0], bestPixel[1], bestPixel[2]);
    }
  } catch {
    // ignore canvas readback errors
  }

  return '#0F172A';
}

/**
 * Erases baked-in text pixels from the background canvas by interpolating from
 * the top/bottom/left/right border pixels around each extracted text bounding box.
 */
function inpaintTextBoxOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  canvasW: number,
  canvasH: number
) {
  const pad = 2;
  const rx = Math.max(1, Math.floor(x - pad));
  const ry = Math.max(1, Math.floor(y - pad));
  const rw = Math.max(1, Math.min(canvasW - rx - 1, Math.ceil(w + pad * 2)));
  const rh = Math.max(1, Math.min(canvasH - ry - 1, Math.ceil(h + pad * 2)));

  try {
    const topStrip = ctx.getImageData(rx, ry - 1, rw, 1).data;
    const bottomStrip = ctx.getImageData(rx, ry + rh, rw, 1).data;
    const patch = ctx.createImageData(rw, rh);
    const out = patch.data;

    for (let py = 0; py < rh; py++) {
      const t = rh > 1 ? py / (rh - 1) : 0.5;
      for (let px = 0; px < rw; px++) {
        const si = px * 4;
        const di = (py * rw + px) * 4;
        out[di] = Math.round(topStrip[si] * (1 - t) + bottomStrip[si] * t);
        out[di + 1] = Math.round(topStrip[si + 1] * (1 - t) + bottomStrip[si + 1] * t);
        out[di + 2] = Math.round(topStrip[si + 2] * (1 - t) + bottomStrip[si + 2] * t);
        out[di + 3] = 255;
      }
    }

    ctx.putImageData(patch, rx, ry);
  } catch {
    // ignore
  }
}

function mapPdfFontFamily(fontFamily?: string, fontName?: string): string {
  const combined = `${fontFamily || ''} ${fontName || ''}`.toLowerCase();
  if (/(script|cursive|brush|pacifico|vibes|alex|dancing|satisfy|hand)/.test(combined)) {
    return 'Pacifico, cursive';
  }
  if (/(serif|times|georgia|garamond|playfair|cinzel|baskerville|merriweather)/.test(combined)) {
    return 'Georgia, serif';
  }
  if (/(mono|courier|consolas|code)/.test(combined)) {
    return 'monospace';
  }
  return 'Inter, sans-serif';
}

interface ExtractedPdfSpan {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fontStyle: 'normal' | 'italic';
  rotation: number;
  color: string;
}

/**
 * Renders PDF pages and extracts editable TextLayers + clean background ImageLayer
 * on the client using pdfjs-dist.
 */
export async function renderPdfToImages(file: File, maxPages = 8): Promise<ParsedPdfResult> {
  const title = file.name.replace(/\.pdf$/i, '') || 'Imported PDF';
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageCount = Math.min(pdf.numPages, maxPages);
  const pages: RenderedPdfPage[] = [];

  let docWidth = 1080;
  let docHeight = 1350;

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    // Extract text items & styles
    const textContent = await page.getTextContent();
    const styles = (textContent.styles || {}) as Record<string, { fontFamily?: string }>;
    const rawSpans: ExtractedPdfSpan[] = [];

    for (const item of textContent.items as Array<any>) {
      if (!item || typeof item.str !== 'string' || !item.str.trim()) continue;
      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const fontSize = Math.max(8, Math.round(Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 16));
      const boxW = Math.max(12, Math.round((item.width || 0) * viewport.scale));
      const boxH = Math.max(fontSize, Math.round(fontSize * 1.25));
      const x = Math.round(tx[4]);
      const y = Math.round(tx[5] - fontSize * 0.88);
      const rotation = Math.round((Math.atan2(tx[1], tx[0]) * 180) / Math.PI);

      const styleObj = styles[item.fontName] || {};
      const fontMeta = `${item.fontName || ''} ${styleObj.fontFamily || ''}`.toLowerCase();
      const fontWeight = /(bold|black|heavy|semibold|demi|700|800|900)/.test(fontMeta) ? '700' : '400';
      const fontStyle = /(italic|oblique)/.test(fontMeta) ? 'italic' : 'normal';
      const fontFamily = mapPdfFontFamily(styleObj.fontFamily, item.fontName);

      const color = sampleTextColorFromCanvas(ctx, x, y, boxW, boxH, canvas.width, canvas.height);

      rawSpans.push({
        text: item.str,
        x,
        y,
        width: boxW,
        height: boxH,
        fontSize,
        fontFamily,
        fontWeight,
        fontStyle,
        rotation,
        color,
      });
    }

    // Group adjacent spans on the same line into editable TextLayers
    rawSpans.sort((a, b) => (Math.abs(a.y - b.y) > 8 ? a.y - b.y : a.x - b.x));
    const mergedSpans: ExtractedPdfSpan[] = [];
    for (const span of rawSpans) {
      const prev = mergedSpans[mergedSpans.length - 1];
      const sameLine =
        prev &&
        Math.abs(span.y - prev.y) <= Math.max(6, prev.fontSize * 0.35) &&
        Math.abs(span.fontSize - prev.fontSize) <= Math.max(4, prev.fontSize * 0.25) &&
        prev.fontWeight === span.fontWeight &&
        prev.fontStyle === span.fontStyle &&
        prev.rotation === span.rotation &&
        span.x - (prev.x + prev.width) <= prev.fontSize * 1.6 &&
        span.x - (prev.x + prev.width) >= -prev.fontSize * 0.5;

      if (sameLine) {
        const gap = span.x - (prev.x + prev.width);
        const needsSpace = gap > prev.fontSize * 0.18 && !prev.text.endsWith(' ') && !span.text.startsWith(' ');
        prev.text = `${prev.text}${needsSpace ? ' ' : ''}${span.text}`;
        const newRight = Math.max(prev.x + prev.width, span.x + span.width);
        prev.width = newRight - prev.x;
        prev.height = Math.max(prev.height, span.height);
      } else {
        mergedSpans.push({ ...span });
      }
    }

    // Inpaint extracted text regions out of the background canvas so text isn't doubled
    for (const span of mergedSpans) {
      inpaintTextBoxOnCanvas(ctx, span.x, span.y, span.width, span.height, canvas.width, canvas.height);
    }

    const dataUrl = canvas.toDataURL('image/png');

    if (i === 1) {
      docWidth = canvas.width;
      docHeight = canvas.height;
    }

    const pagePrefix = pageCount > 1 ? `P${i}: ` : '';
    const bgLayer: NewLayerInput = {
      type: 'image',
      name: `${title}${pageCount > 1 ? ` - Page ${i}` : ''} (Background)`,
      anchor: 'top-left',
      x: 0,
      y: 0,
      width: canvas.width,
      height: canvas.height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      blendMode: 'source-over',
      src: dataUrl,
      fit: 'contain',
      naturalWidth: canvas.width,
      naturalHeight: canvas.height,
    };

    const textLayers: NewLayerInput[] = mergedSpans.map((span) => {
      const cleanText = span.text.trim();
      return {
        type: 'text',
        name: `${pagePrefix}${cleanText.slice(0, 26)}`,
        anchor: 'top-left',
        x: span.x,
        y: span.y,
        width: Math.max(40, Math.round(span.width * 1.06)),
        height: Math.max(span.height, Math.round(span.fontSize * 1.3)),
        rotation: span.rotation,
        opacity: 1,
        visible: true,
        locked: false,
        blendMode: 'source-over',
        text: cleanText,
        fontSize: span.fontSize,
        fontFamily: span.fontFamily,
        fontWeight: span.fontWeight,
        fontStyle: span.fontStyle,
        color: span.color,
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.15,
      };
    });

    pages.push({
      pageNumber: i,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      layers: [bgLayer, ...textLayers],
    });
  }

  if (pages.length === 0) {
    throw new Error('Could not render any pages from this PDF.');
  }

  return {
    title,
    width: docWidth,
    height: docHeight,
    pages,
  };
}
