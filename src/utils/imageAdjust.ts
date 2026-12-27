import type { ImageAdjustments } from '@/types/editor';

export const ADJUSTMENT_DEFAULTS: Required<ImageAdjustments> = {
  hue: 0,
  saturation: 0,
  lightness: 0,
  contrast: 0,
  black: 0,
  white: 255,
  gamma: 1,
};

export const isAdjusted = (a?: ImageAdjustments) =>
  !!a && Object.entries(ADJUSTMENT_DEFAULTS).some(([k, v]) => (a[k as keyof ImageAdjustments] ?? v) !== v);

/** Changes RGBA pixels in place: levels, contrast, hue and saturation, then lightness. */
export function adjustPixels(data: Uint8ClampedArray, adjustments: ImageAdjustments) {
  const { hue, saturation, lightness, contrast, black, white, gamma } = { ...ADJUSTMENT_DEFAULTS, ...adjustments };

  // Levels and contrast treat each channel alike, so they are looked up.
  const slope = contrast >= 0 ? 1 / Math.max(0.01, 1 - contrast / 100) : 1 + contrast / 100;
  const tone = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const level = Math.max(0, Math.min(1, (i - black) / Math.max(1, white - black))) ** (1 / gamma);
    tone[i] = (level * 255 - 127.5) * slope + 127.5;
  }

  // Hue turns the colour about the grey axis; saturation pulls it from or towards grey.
  const rad = (hue * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const turn = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  const s = 1 + saturation / 100;
  const mix = Math.abs(lightness) / 100;
  const target = lightness > 0 ? 255 : 0;

  for (let i = 0; i < data.length; i += 4) {
    const r0 = tone[data[i]];
    const g0 = tone[data[i + 1]];
    const b0 = tone[data[i + 2]];
    let r = turn[0] * r0 + turn[1] * g0 + turn[2] * b0;
    let g = turn[3] * r0 + turn[4] * g0 + turn[5] * b0;
    let b = turn[6] * r0 + turn[7] * g0 + turn[8] * b0;
    const grey = 0.213 * r + 0.715 * g + 0.072 * b;
    r = grey + (r - grey) * s;
    g = grey + (g - grey) * s;
    b = grey + (b - grey) * s;
    data[i] = r + (target - r) * mix;
    data[i + 1] = g + (target - g) * mix;
    data[i + 2] = b + (target - b) * mix;
  }
}

/**
 * The picture with the adjustments applied, or the picture itself if there are
 * none. The file is never changed. The result has the same size as the picture,
 * so crops and masks apply to it unchanged.
 */
export function adjustImage(img: HTMLImageElement, adjustments?: ImageAdjustments): HTMLImageElement {
  if (!isAdjusted(adjustments) || !img.naturalWidth) return img;
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0, width, height);
  try {
    const pixels = ctx.getImageData(0, 0, width, height);
    adjustPixels(pixels.data, adjustments!);
    ctx.putImageData(pixels, 0, 0);
  } catch {
    return img; // a picture whose pixels may not be read is shown as it is
  }
  // Drawing code asks a picture for its natural size.
  return Object.assign(canvas, { naturalWidth: width, naturalHeight: height }) as unknown as HTMLImageElement;
}
