'use client';

import React, { useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ImageAdjustments, ImageLayer } from '@/types/editor';
import { useEditorStore } from '@/store/useEditorStore';
import { ADJUSTMENT_DEFAULTS, isAdjusted } from '@/utils/imageAdjust';

const SLIDERS: Array<{ key: keyof ImageAdjustments; label: string; min: number; max: number; step?: number }> = [
  { key: 'hue', label: 'Hue', min: -180, max: 180 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'lightness', label: 'Lightness', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'black', label: 'Levels: black point', min: 0, max: 254 },
  { key: 'gamma', label: 'Levels: midtones', min: 0.2, max: 3, step: 0.05 },
  { key: 'white', label: 'Levels: white point', min: 1, max: 255 },
];

export default function ImageAdjustmentsSection({ layer }: { layer: ImageLayer }) {
  const updateLayer = useEditorStore((s) => s.updateLayer);
  // One undo step for each drag of a slider.
  const recorded = useRef(false);
  const values = { ...ADJUSTMENT_DEFAULTS, ...layer.adjustments };

  const change = (next: ImageAdjustments | undefined) => {
    updateLayer(layer.id, { adjustments: next } as Partial<ImageLayer>, !recorded.current);
    recorded.current = true;
  };
  const endDrag = () => (recorded.current = false);

  return (
    <div className="space-y-2.5 pt-3 border-t border-slate-100">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Adjustments</span>
        {isAdjusted(layer.adjustments) && (
          <button
            type="button"
            onClick={() => {
              endDrag();
              change(undefined);
              endDrag();
            }}
            className="flex items-center gap-1 text-[10px] font-bold text-purple-600"
          >
            <RotateCcw className="w-3 h-3" />
            Reset all
          </button>
        )}
      </div>
      {SLIDERS.map(({ key, label, min, max, step }) => (
        <label key={key} className="block space-y-0.5">
          <span className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
            <span>{label}</span>
            <span>{values[key]}</span>
          </span>
          <input
            type="range"
            min={min}
            max={max}
            step={step || 1}
            value={values[key]}
            onChange={(e) => change({ ...layer.adjustments, [key]: Number(e.target.value) })}
            onPointerUp={endDrag}
            onKeyUp={endDrag}
            onBlur={endDrag}
            // Back to normal with a double click
            onDoubleClick={() => {
              endDrag();
              change({ ...layer.adjustments, [key]: ADJUSTMENT_DEFAULTS[key] });
              endDrag();
            }}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </label>
      ))}
    </div>
  );
}
