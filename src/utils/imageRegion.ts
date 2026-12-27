import { ImageLayer } from '@/types/editor';
import { getOffsetForAnchor } from '@/utils/transformUtils';

/** A selected area, in fractions (0 to 1) of the part of the picture the layer shows. */
export type ImageSelection =
  | { shape: 'rect' | 'ellipse'; x: number; y: number; width: number; height: number }
  | { shape: 'lasso'; points: Array<[number, number]> };

type Box = { x: number; y: number; width: number; height: number };

/** Loads a picture so that its pixels can be read back, going through the proxy if CORS blocks it. */
export function loadEditableImage(src: string): Promise<HTMLImageElement> {
  const load = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load the picture'));
      img.src = url;
    });
  return load(src).catch((error) => {
    if (!/^https?:\/\//i.test(src)) throw error;
    return load(`/api/image-proxy?url=${encodeURIComponent(src)}`);
  });
}

/** The part of the picture the layer shows: its own crop, or the automatic cover crop. */
export function visibleCrop(layer: ImageLayer, imgW: number, imgH: number): Box {
  if (layer.crop) return layer.crop;
  const full = { x: 0, y: 0, width: imgW, height: imgH };
  if (layer.fit === 'fill') return full;
  const boxRatio = (layer.width || imgW) / (layer.height || imgH);
  const imgRatio = imgW / imgH;
  if (Math.abs(imgRatio - boxRatio) <= 0.01) return full;
  if (imgRatio > boxRatio) {
    const width = imgH * boxRatio;
    return { x: (imgW - width) / 2, y: 0, width, height: imgH };
  }
  const height = imgW / boxRatio;
  return { x: 0, y: (imgH - height) / 2, width: imgW, height };
}

export function selectionBounds(selection: ImageSelection): Box {
  if (selection.shape !== 'lasso') return selection;
  const xs = selection.points.map((p) => p[0]);
  const ys = selection.points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Traces the selection on a canvas; `map` turns selection fractions into canvas pixels. */
function trace(
  ctx: CanvasRenderingContext2D,
  selection: ImageSelection,
  map: (x: number, y: number) => [number, number]
) {
  ctx.beginPath();
  if (selection.shape === 'lasso') {
    selection.points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...map(x, y)));
  } else {
    const [left, top] = map(selection.x, selection.y);
    const [right, bottom] = map(selection.x + selection.width, selection.y + selection.height);
    if (selection.shape === 'ellipse') {
      ctx.ellipse((left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2, 0, 0, Math.PI * 2);
    } else {
      ctx.rect(left, top, right - left, bottom - top);
    }
  }
  ctx.closePath();
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, ctx: canvas.getContext('2d')! };
}

/**
 * Takes the selected area out of an image layer. Returns the new layer, placed
 * exactly over the area it came from, and, for a cut, the changes to the original.
 */
export function extractRegion(layer: ImageLayer, img: HTMLImageElement, selection: ImageSelection, cut: boolean) {
  const imgW = img.naturalWidth;
  const imgH = img.naturalHeight;
  const crop = visibleCrop(layer, imgW, imgH);
  const bounds = selectionBounds(selection);
  const boxW = layer.width;
  const boxH = layer.height || layer.width;
  const scaleX = layer.scaleX ?? 1;
  const scaleY = layer.scaleY ?? 1;

  // An SVG is redrawn at the size it is shown, so the pieces stay sharp.
  const isSvg = /^data:image\/svg|\.svg($|\?)/i.test(layer.src);
  const density = isSvg ? Math.max(1, Math.min(4096 / Math.max(imgW, imgH), (boxW * Math.abs(scaleX)) / crop.width)) : 1;

  const piece = newCanvas(bounds.width * crop.width * density, bounds.height * crop.height * density);
  trace(piece.ctx, selection, (x, y) => [
    ((x - bounds.x) / bounds.width) * piece.canvas.width,
    ((y - bounds.y) / bounds.height) * piece.canvas.height,
  ]);
  piece.ctx.clip();
  piece.ctx.drawImage(
    img,
    crop.x + bounds.x * crop.width,
    crop.y + bounds.y * crop.height,
    bounds.width * crop.width,
    bounds.height * crop.height,
    0,
    0,
    piece.canvas.width,
    piece.canvas.height
  );

  // Where the middle of the selection is on the poster, allowing for anchor, scale and rotation.
  const offset = getOffsetForAnchor(layer.anchor, boxW, layer.height || 100);
  const dx = ((bounds.x + bounds.width / 2) * boxW - offset.x) * scaleX;
  const dy = ((bounds.y + bounds.height / 2) * boxH - offset.y) * scaleY;
  const angle = ((layer.rotation || 0) * Math.PI) / 180;
  // A copy is nudged aside so it can be seen; a cut stays put and leaves no visible seam.
  const nudge = cut ? 0 : 40;

  const added: Omit<ImageLayer, 'id'> = {
    type: 'image',
    name: `${layer.name} (${cut ? 'cut' : 'copy'})`,
    src: piece.canvas.toDataURL('image/png'),
    naturalWidth: piece.canvas.width,
    naturalHeight: piece.canvas.height,
    fit: 'fill',
    x: layer.x + dx * Math.cos(angle) - dy * Math.sin(angle) + nudge,
    y: layer.y + dx * Math.sin(angle) + dy * Math.cos(angle) + nudge,
    width: bounds.width * boxW,
    height: bounds.height * boxH,
    scaleX,
    scaleY,
    rotation: layer.rotation || 0,
    anchor: 'center',
    opacity: layer.opacity,
    blendMode: layer.blendMode,
    // The piece is cut from the unadjusted picture, so it needs the same corrections.
    adjustments: layer.adjustments && { ...layer.adjustments },
  };

  if (!cut) return { added };

  // Punch the hole in the whole picture, so the original can still be re-cropped.
  const full = newCanvas(imgW * density, imgH * density);
  full.ctx.drawImage(img, 0, 0, full.canvas.width, full.canvas.height);
  full.ctx.globalCompositeOperation = 'destination-out';
  trace(full.ctx, selection, (x, y) => [(crop.x + x * crop.width) * density, (crop.y + y * crop.height) * density]);
  full.ctx.fill();

  const changes: Partial<ImageLayer> = {
    src: full.canvas.toDataURL('image/png'),
    naturalWidth: full.canvas.width,
    naturalHeight: full.canvas.height,
    crop: layer.crop && {
      x: layer.crop.x * density,
      y: layer.crop.y * density,
      width: layer.crop.width * density,
      height: layer.crop.height * density,
    },
  };
  return { added, changes };
}
