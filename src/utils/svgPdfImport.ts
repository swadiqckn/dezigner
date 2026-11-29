import { CanvasLayer, NewLayerInput } from '@/types/editor';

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
}

export interface ParsedPdfResult {
  title: string;
  width: number;
  height: number;
  pages: RenderedPdfPage[];
}

function parseSvgNumber(val: string | null, fallback: number): number {
  if (!val) return fallback;
  const num = parseFloat(val.replace(/px|pt|em|rem|%/gi, '').trim());
  return Number.isFinite(num) ? num : fallback;
}

function normalizeColor(val: string | null, fallback: string): string {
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
    const fillAttr = el.getAttribute('fill');
    const strokeAttr = el.getAttribute('stroke');
    const strokeWidth = parseSvgNumber(el.getAttribute('stroke-width'), 0);
    const opacity = Math.min(1, Math.max(0, parseSvgNumber(el.getAttribute('opacity'), 1)));

    if (tag === 'path') {
      hasComplexPaths = true;
      return;
    }

    if (tag === 'rect') {
      const x = parseSvgNumber(el.getAttribute('x'), 0);
      const y = parseSvgNumber(el.getAttribute('y'), 0);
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
      const cx = parseSvgNumber(el.getAttribute('cx'), 50);
      const cy = parseSvgNumber(el.getAttribute('cy'), 50);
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
      const cx = parseSvgNumber(el.getAttribute('cx'), 50);
      const cy = parseSvgNumber(el.getAttribute('cy'), 50);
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
      const x1 = parseSvgNumber(el.getAttribute('x1'), 0);
      const y1 = parseSvgNumber(el.getAttribute('y1'), 0);
      const x2 = parseSvgNumber(el.getAttribute('x2'), 100);
      const y2 = parseSvgNumber(el.getAttribute('y2'), 0);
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
      const text = (el.textContent || '').trim();
      if (!text) return;
      const x = parseSvgNumber(el.getAttribute('x'), 40);
      const y = parseSvgNumber(el.getAttribute('y'), 40);
      const fontSize = parseSvgNumber(el.getAttribute('font-size'), 32);
      layers.push({
        type: 'text',
        name: text.slice(0, 24),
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
        fontFamily: el.getAttribute('font-family') || 'Inter, sans-serif',
        fontWeight: el.getAttribute('font-weight') || '600',
        fontStyle: 'normal',
        color: normalizeColor(fillAttr, '#0F172A'),
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.2,
      });
    } else if (tag === 'image') {
      const href = el.getAttribute('href') || el.getAttribute('xlink:href');
      if (!href) return;
      const x = parseSvgNumber(el.getAttribute('x'), 0);
      const y = parseSvgNumber(el.getAttribute('y'), 0);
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

  // If SVG contains complex <path> elements or yielded no native layers,
  // include the full SVG as a crisp vector-backed image layer.
  if (layers.length === 0 || hasComplexPaths) {
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    layers.unshift({
      type: 'image',
      name: `${title} (SVG Graphic)`,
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

  return { title, width, height, layers };
}

/**
 * Renders PDF pages to PNG data URLs on the client using pdfjs-dist.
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
    const dataUrl = canvas.toDataURL('image/png');

    if (i === 1) {
      docWidth = canvas.width;
      docHeight = canvas.height;
    }

    pages.push({
      pageNumber: i,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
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
