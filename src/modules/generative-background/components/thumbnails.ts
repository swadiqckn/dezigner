import { generateBackgroundSvg } from '../engines';
import { svgToDataUrl } from '../core/svgRenderer';
import { GeneratorConfig } from '../types/generator';

/** Renders a small preview with the canvas's aspect ratio. */
export function renderThumbnail(config: GeneratorConfig, maxSide = 220): string {
  const k = maxSide / Math.max(config.width, config.height);
  const width = Math.max(80, Math.round(config.width * k));
  const height = Math.max(80, Math.round(config.height * k));
  try {
    return svgToDataUrl(generateBackgroundSvg({ ...config, width, height }).svg);
  } catch {
    return '';
  }
}
