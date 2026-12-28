import type { ImageAdjustments } from '@/types/editor';

export const REMOVE_RANGE = 15;

export const ADJUSTMENT_DEFAULTS: Required<Omit<ImageAdjustments, 'follow' | 'removeColors' | 'removeRange'>> = {
  hue: 0,
  saturation: 0,
  lightness: 0,
  contrast: 0,
  black: 0,
  white: 255,
  gamma: 1,
};

export const isAdjusted = (a?: ImageAdjustments) =>
  !!a &&
  (!!a.removeColors?.length ||
    Object.entries(ADJUSTMENT_DEFAULTS).some(([k, v]) => (a[k as keyof typeof ADJUSTMENT_DEFAULTS] ?? v) !== v));

/** The colour matrix that turns every hue by so many degrees about the grey axis. */
function hueTurn(degrees: number) {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
}

/** A colour as brightness and two colour differences, which are both zero for a grey. */
const shade = (r: number, g: number, b: number) => {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return [y, (b - y) * 1.41, (r - y) * 1.78];
};

const GREY = 25; // colour differences smaller than this look grey

/**
 * Makes see-through the pixels near any of the colours. A wider range reaches
 * darker and lighter shades: at full range a grey takes every grey from black to
 * white, and a colour takes its dark and pale shades, but never another colour.
 */
export function removeColors(data: Uint8ClampedArray, colors: string[], range: number) {
  const targets = colors.map((hex) => {
    const [r, g, b] = channels(hex);
    const [y, u, v] = shade(r, g, b);
    return { y, u, v, chroma: Math.hypot(u, v), hue: Math.atan2(v, u) };
  });
  const lightReach = 4 + range * 2.55;
  const greyReach = 8 + range * 0.5;
  const hueReach = ((4 + range * 0.2) * Math.PI) / 180;
  const fade = 12; // a soft edge, so outlines do not turn jagged

  for (let i = 0; i < data.length; i += 4) {
    const [y, u, v] = shade(data[i], data[i + 1], data[i + 2]);
    const chroma = Math.hypot(u, v);
    let past = Infinity; // how far outside the nearest colour's reach
    for (const t of targets) {
      let out = Math.abs(y - t.y) - lightReach;
      if (t.chroma < GREY) {
        out = Math.max(out, Math.hypot(u - t.u, v - t.v) - greyReach);
      } else {
        let turn = Math.abs(Math.atan2(v, u) - t.hue);
        if (turn > Math.PI) turn = 2 * Math.PI - turn;
        out = Math.max(out, (turn - hueReach) * chroma, Math.abs(chroma - t.chroma) - (8 + range * 3), GREY - chroma);
      }
      past = Math.min(past, out);
    }
    if (past < fade) data[i + 3] *= Math.max(0, past / fade);
  }
}

/** Changes RGBA pixels in place: removed colours, levels, contrast, hue and saturation, then lightness. */
export function adjustPixels(data: Uint8ClampedArray, adjustments: ImageAdjustments) {
  const { hue, saturation, lightness, contrast, black, white, gamma } = { ...ADJUSTMENT_DEFAULTS, ...adjustments };
  // Before the rest, so the colours chosen are those of the original picture
  if (adjustments.removeColors?.length) {
    removeColors(data, adjustments.removeColors, adjustments.removeRange ?? REMOVE_RANGE);
  }

  // Levels and contrast treat each channel alike, so they are looked up.
  const slope = contrast >= 0 ? 1 / Math.max(0.01, 1 - contrast / 100) : 1 + contrast / 100;
  const tone = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const level = Math.max(0, Math.min(1, (i - black) / Math.max(1, white - black))) ** (1 / gamma);
    tone[i] = (level * 255 - 127.5) * slope + 127.5;
  }

  // Hue turns the colour about the grey axis; saturation pulls it from or towards grey.
  const turn = hueTurn(hue);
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

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The hue, saturation and lightness that turn the colour `from` into (or nearest to) `to`. */
export function matchColor(from: string, to: string) {
  const [r0, g0, b0] = channels(from);
  const goal = channels(to);
  let best = { hue: 0, saturation: 0, lightness: 0 };
  let bestCost = Infinity;

  // The same sums as adjustPixels, for one colour: this runs while a picker is dragged.
  const search = (centre: typeof best, spread: typeof best, step: number) => {
    for (let hue = centre.hue - spread.hue; hue <= centre.hue + spread.hue; hue += step) {
      if (Math.abs(hue) > 180) continue;
      const t = hueTurn(hue);
      const turned = [0, 3, 6].map((i) => t[i] * r0 + t[i + 1] * g0 + t[i + 2] * b0);
      const grey = 0.213 * turned[0] + 0.715 * turned[1] + 0.072 * turned[2];
      for (let sat = centre.saturation - spread.saturation; sat <= centre.saturation + spread.saturation; sat += step) {
        if (Math.abs(sat) > 100) continue;
        const s = 1 + sat / 100;
        for (let light = centre.lightness - spread.lightness; light <= centre.lightness + spread.lightness; light += step) {
          if (Math.abs(light) > 100) continue;
          const mix = Math.abs(light) / 100;
          const target = light > 0 ? 255 : 0;
          // The small first term prefers the gentlest of equally close answers.
          let cost = (Math.abs(sat) + 2 * Math.abs(light)) / 100;
          for (let c = 0; c < 3; c++) {
            const value = grey + (turned[c] - grey) * s;
            cost += (Math.max(0, Math.min(255, value + (target - value) * mix)) - goal[c]) ** 2;
          }
          if (cost < bestCost) {
            bestCost = cost;
            best = { hue, saturation: sat, lightness: light };
          }
        }
      }
    }
  };

  search({ hue: 0, saturation: 0, lightness: 0 }, { hue: 180, saturation: 100, lightness: 80 }, 10);
  search(best, { hue: 9, saturation: 9, lightness: 9 }, 1);
  return best;
}

/** Applies a variable's new colour to a layer or version look whose picture follows it. */
export function followColor<T extends object>(target: T, id: string, color: string): T {
  const { adjustments } = target as { adjustments?: ImageAdjustments };
  if (adjustments?.follow?.id !== id) return target;
  return { ...target, adjustments: { ...adjustments, ...matchColor(adjustments.follow.base, color) } };
}

/** The picture's most prominent colour, leaving aside whites, greys and blacks where it can. */
export async function mainColor(src: string): Promise<string | null> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  try {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, 64, 64);
    const { data } = ctx.getImageData(0, 0, 64, 64);
    const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]); // r, g, b, weight
    const all = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, alpha] = data.subarray(i, i + 4);
      if (alpha < 128) continue;
      const max = Math.max(r, g, b);
      const chroma = max - Math.min(r, g, b);
      const add = (bin: number[], weight: number) => {
        bin[0] += r * weight;
        bin[1] += g * weight;
        bin[2] += b * weight;
        bin[3] += weight;
      };
      add(all, 1);
      if (chroma < 40) continue;
      const sixth = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
      add(bins[Math.floor(sixth * 4) % 24], chroma);
    }
    const top = bins.reduce((a, b) => (b[3] > a[3] ? b : a));
    const [r, g, b, weight] = top[3] > 0 ? top : all;
    if (!weight) return null;
    const hex = (n: number) => Math.round(n / weight).toString(16).padStart(2, '0');
    return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
  } catch {
    return null; // unreadable pixels
  }
}
