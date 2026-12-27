'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Circle, Copy, Lasso, Scissors, Square, X } from 'lucide-react';
import { ImageLayer } from '@/types/editor';
import { useEditorStore } from '@/store/useEditorStore';
import { adjustImage } from '@/utils/imageAdjust';
import {
  ImageSelection,
  extractRegion,
  loadEditableImage,
  selectionBounds,
  visibleCrop,
} from '@/utils/imageRegion';

const SHAPES = [
  { id: 'rect', label: 'Rectangle', Icon: Square },
  { id: 'ellipse', label: 'Ellipse', Icon: Circle },
  { id: 'lasso', label: 'Freehand', Icon: Lasso },
] as const;

const clamp = (n: number) => Math.max(0, Math.min(1, n));

interface ImageSelectModalProps {
  layer: ImageLayer;
  onClose: () => void;
}

/** Lets an area of a picture be selected, then copied or cut into its own layer. */
export default function ImageSelectModal({ layer, onClose }: ImageSelectModalProps) {
  const extractFromImage = useEditorStore((s) => s.extractFromImage);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState('');
  const [shape, setShape] = useState<ImageSelection['shape']>('rect');
  const [selection, setSelection] = useState<ImageSelection | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const startRef = useRef<[number, number] | null>(null);

  // The shape of the layer as it appears on the poster.
  const ratio =
    (layer.width * Math.abs(layer.scaleX ?? 1)) / ((layer.height || layer.width) * Math.abs(layer.scaleY ?? 1));

  useEffect(() => {
    let cancelled = false;
    loadEditableImage(layer.src).then(
      (loaded) => !cancelled && setImg(loaded),
      (e: Error) => !cancelled && setError(e.message)
    );
    return () => {
      cancelled = true;
    };
  }, [layer.src]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!img || !canvas) return;
    const crop = visibleCrop(layer, img.naturalWidth, img.naturalHeight);
    canvas.width = Math.round(ratio >= 1 ? 1400 : 1400 * ratio);
    canvas.height = Math.round(ratio >= 1 ? 1400 / ratio : 1400);
    // Shown as on the poster; the pieces themselves carry the adjustments along.
    const shown = adjustImage(img, layer.adjustments);
    canvas.getContext('2d')?.drawImage(shown, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  }, [img, layer, ratio]);

  const bounds = selection && selectionBounds(selection);
  const ready = Boolean(img && bounds && bounds.width > 0.01 && bounds.height > 0.01);

  const apply = (cut: boolean) => {
    if (!img || !selection || !ready) return;
    try {
      const { added, changes } = extractRegion(layer, img, selection, cut);
      extractFromImage(layer.id, added, changes);
      onClose();
    } catch {
      setError('This picture does not allow its pixels to be copied. Upload the file and try again.');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'escape') onClose();
      else if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'x')) {
        e.preventDefault();
        apply(key === 'x');
      }
    };
    // Heard first and kept here, so Delete or Ctrl+V cannot edit the poster behind the dialog.
    const handleKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      onKey(e);
    };
    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('paste', handlePaste, true);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('paste', handlePaste, true);
    };
  });

  const pointAt = (e: React.PointerEvent<SVGSVGElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [clamp((e.clientX - rect.left) / rect.width), clamp((e.clientY - rect.top) / rect.height)];
  };

  const handleDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = pointAt(e);
    startRef.current = point;
    setSelection(shape === 'lasso' ? { shape, points: [point] } : null);
  };

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const start = startRef.current;
    if (!start) return;
    const [x, y] = pointAt(e);
    if (shape === 'lasso') {
      setSelection((s) => (s?.shape === 'lasso' ? { shape, points: [...s.points, [x, y]] } : s));
    } else {
      setSelection({
        shape,
        x: Math.min(x, start[0]),
        y: Math.min(y, start[1]),
        width: Math.abs(x - start[0]),
        height: Math.abs(y - start[1]),
      });
    }
  };

  // The selection as an SVG path on a 100 x 100 grid.
  let path = '';
  if (selection?.shape === 'lasso') {
    path = `M ${selection.points.map(([x, y]) => `${x * 100} ${y * 100}`).join(' L ')} Z`;
  } else if (selection) {
    const [x, y, w, h] = [selection.x, selection.y, selection.width, selection.height].map((n) => n * 100);
    path =
      selection.shape === 'rect'
        ? `M ${x} ${y} h ${w} v ${h} h ${-w} Z`
        : `M ${x} ${y + h / 2} a ${w / 2} ${h / 2} 0 1 0 ${w} 0 a ${w / 2} ${h / 2} 0 1 0 ${-w} 0 Z`;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select an area of the picture"
      className="fixed inset-0 z-[100] bg-slate-900/70 flex items-center justify-center p-3"
    >
      <div className="bg-white rounded-2xl shadow-2xl p-4 space-y-3 max-w-[92vw]">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Select area</h2>
            <p className="text-[11px] text-slate-500">Drag over the picture, then copy or cut it into a new layer.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1">
          {SHAPES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={shape === id}
              onClick={() => {
                setShape(id);
                setSelection(null);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                shape === id ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div
          className="relative mx-auto"
          style={{
            width: `min(80vw, 860px, ${60 * ratio}vh)`,
            aspectRatio: String(ratio),
            backgroundImage: 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%)',
            backgroundSize: '14px 14px',
          }}
        >
          <canvas ref={previewRef} className="absolute inset-0 w-full h-full" />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={() => (startRef.current = null)}
            onPointerCancel={() => (startRef.current = null)}
          >
            {path && (
              <>
                <path d={`M 0 0 H 100 V 100 H 0 Z ${path}`} fillRule="evenodd" fill="rgba(15,23,42,0.5)" />
                <path d={path} fill="none" stroke="#fff" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                <path
                  d={path}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
          </svg>
        </div>

        {error && <p className="text-[11px] font-semibold text-rose-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={!ready}
            onClick={() => apply(false)}
            title="Ctrl+C"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy to new layer
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => apply(true)}
            title="Ctrl+X"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-40"
          >
            <Scissors className="w-3.5 h-3.5" />
            Cut to new layer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
