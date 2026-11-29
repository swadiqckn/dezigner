import { useEditorStore } from '@/store/useEditorStore';
import { svgToDataUrl } from '../core/svgRenderer';
import { EngineId } from '../types/generator';
import { ENGINE_META } from '../types/parameters';
import { useGenerativeStore } from '../store/useGenerativeStore';

export type ApplyMode = 'replace' | 'layer' | 'fill';

/**
 * Applies a generated SVG to the existing Dezigner document as either:
 * - 'replace': updates the native CanvasBackground (single undoable snapshot)
 * - 'layer': inserts a new scalable vector ImageLayer matching document dimensions (single undoable snapshot)
 * - 'fill': saves the created background and applies it as fillPatternSrc to the currently selected layer(s)
 */
export function applyGeneratedBackgroundToEditor(
  svg: string,
  width: number,
  height: number,
  backgroundColor: string,
  engine: EngineId,
  seed: number,
  mode: ApplyMode
): void {
  const store = useEditorStore.getState();
  const dataUrl = svgToDataUrl(svg);
  const engineName = ENGINE_META[engine]?.shortName || engine;
  const label = `${engineName} (#${seed})`;

  // Always record in Created Backgrounds library so it is available as a fill for elements & fonts
  const genState = useGenerativeStore.getState();
  genState.saveCreatedBackground({
    name: label,
    engine,
    seed,
    dataUrl,
    backgroundColor,
    configSnapshot: {
      controlMode: genState.controlMode,
      beginner: { ...genState.beginner },
      color: { ...genState.color },
      composition: { ...genState.composition },
      engineParams: { ...genState.parameters[engine] },
    },
  });

  if (mode === 'fill') {
    const selectedIds = store.selectedLayerIds;
    if (selectedIds.length > 0) {
      store.updateMultipleLayers(
        selectedIds.map((id) => ({
          id,
          updates: { fillPatternSrc: dataUrl },
        }))
      );
    }
    return;
  }

  if (mode === 'replace') {
    store.setCanvasBackground({
      type: 'image',
      color: backgroundColor,
      imageSrc: dataUrl,
      svgMarkup: svg,
    });
    return;
  }

  store.addLayer({
    type: 'image',
    name: `${engineName} BG (#${seed})`,
    x: 0,
    y: 0,
    width,
    height,
    src: dataUrl,
    fit: 'fill',
    opacity: 1,
  });
}

/**
 * Downloads the raw SVG file directly.
 */
export function downloadGeneratedSvg(svg: string, filename = 'generative-background'): void {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
