import Konva from 'konva';
import { useEditorStore } from '@/store/useEditorStore';
import { exportCanvas } from '@/utils/exportUtils';

export type ExportFormat = 'png' | 'jpg' | 'pdf';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function loadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.crossOrigin = 'Anonymous';
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = src;
  });
}

/**
 * Renders the loaded design once per row and hands each file to `onFile`,
 * without any download or dialog. Used by the Eduzee Admin app.
 */
export async function exportRows(
  stage: Konva.Stage,
  rows: Array<Record<string, string>>,
  format: ExportFormat,
  onFile: (blob: Blob, index: number) => Promise<void>
): Promise<void> {
  const store = useEditorStore.getState();
  store.setBulkRows(rows);
  // Result posters combine several rows into one, so count what was stored.
  const count = useEditorStore.getState().bulkRows.length;
  store.enterBulkPreview(0);

  // Print sizes are already large; doubling them runs a phone out of memory.
  const { width, height } = useEditorStore.getState();
  const scale = Math.max(width, height) >= 2000 ? 1 : 2;

  // Fonts of the design are still being fetched on the first row.
  await wait(1500);

  for (let index = 0; index < count; index++) {
    useEditorStore.getState().goToBulkIndex(index);
    const images = useEditorStore
      .getState()
      .layers.flatMap((l) => (l.type === 'image' && /^https?:/i.test(l.src) ? [l.src] : []));
    await Promise.all(images.map(loadImage));
    await wait(550);
    await exportCanvas(stage, {
      format,
      scale,
      deliver: (blob) => onFile(blob, index),
    });
  }
}
