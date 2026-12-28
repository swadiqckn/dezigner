'use client';

import React, { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ImageAdjustments, ImageLayer } from '@/types/editor';
import { useEditorStore } from '@/store/useEditorStore';
import { ADJUSTMENT_DEFAULTS, isAdjusted, mainColor, matchColor } from '@/utils/imageAdjust';
import RemoveColorControls from './RemoveColorControls';

const SLIDERS: Array<{ key: keyof typeof ADJUSTMENT_DEFAULTS; label: string; min: number; max: number; step?: number }> = [
  { key: 'hue', label: 'Hue', min: -180, max: 180 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'lightness', label: 'Lightness', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'black', label: 'Levels: black point', min: 0, max: 254 },
  { key: 'gamma', label: 'Levels: midtones', min: 0.2, max: 3, step: 0.05 },
  { key: 'white', label: 'Levels: white point', min: 1, max: 255 },
];

export default function ImageAdjustmentsSection({ layer, view }: { layer: ImageLayer; view: 'adjust' | 'colors' }) {
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const variables = useEditorStore((s) => s.colorVariables);
  const [message, setMessage] = useState('');
  // One undo step for each drag of a slider.
  const recorded = useRef(false);
  const values = { ...ADJUSTMENT_DEFAULTS, ...layer.adjustments };

  const change = (next: ImageAdjustments | undefined) => {
    updateLayer(layer.id, { adjustments: next } as Partial<ImageLayer>, !recorded.current);
    recorded.current = true;
  };
  const endDrag = () => (recorded.current = false);
  /** A colour set by hand no longer follows the variable. */
  const manual = (key: keyof typeof ADJUSTMENT_DEFAULTS, value: number): ImageAdjustments => ({
    ...layer.adjustments,
    [key]: value,
    ...(key === 'hue' || key === 'saturation' || key === 'lightness' ? { follow: undefined } : {}),
  });

  /** Recolours the picture to a variable, or to a new one made from its own main colour. */
  const follow = async (id: string | null) => {
    const base = layer.adjustments?.follow?.base || (await mainColor(layer.src));
    if (!base) {
      setMessage('The colors of this picture cannot be read.');
      return;
    }
    setMessage('');
    if (id === null) {
      useEditorStore.getState().addColorVariable(base);
    }
    const all = useEditorStore.getState().colorVariables;
    const variable = id === null ? all[all.length - 1] : all.find((v) => v.id === id);
    if (!variable) return;
    updateLayer(
      layer.id,
      {
        adjustments: {
          ...layer.adjustments,
          ...matchColor(base, variable.value),
          follow: { id: variable.id, base },
        },
      } as Partial<ImageLayer>,
      id !== null // making the variable has already recorded an undo step
    );
  };
  const unfollow = () =>
    updateLayer(layer.id, { adjustments: { ...layer.adjustments, follow: undefined } } as Partial<ImageLayer>, true);
  const following = variables.find((v) => v.id === layer.adjustments?.follow?.id);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
          {view === 'adjust' ? 'Adjustments' : 'Picture colors'}
        </span>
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
      {view === 'colors' && (
      <>
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-1">Follow color</span>
        {variables.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => (following?.id === v.id ? unfollow() : follow(v.id))}
            aria-pressed={following?.id === v.id}
            title={`${v.name} ${v.value}`}
            className={`flex items-center gap-1 pl-1 pr-1.5 py-0.5 rounded-full border text-[10px] font-semibold text-slate-700 ${
              following?.id === v.id ? 'border-purple-500 bg-purple-50' : 'border-slate-200 bg-white'
            }`}
          >
            <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: v.value }} />
            <span className="max-w-[72px] truncate">{v.name}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => follow(null)}
          title="Make a variable from this picture's main color and follow it"
          className="px-1.5 py-0.5 rounded-full border border-dashed border-purple-300 text-[10px] font-bold text-purple-600"
        >
          + From picture
        </button>
      </div>
      {following && (
        <p className="text-[10px] text-slate-500">
          Changing &ldquo;{following.name}&rdquo; recolors this picture. Moving hue, saturation or lightness stops that.
        </p>
      )}
      {message && <p className="text-[10px] font-semibold text-rose-600">{message}</p>}
      <RemoveColorControls
        layer={layer}
        onChange={(patch) => change({ ...layer.adjustments, ...patch })}
        onEnd={endDrag}
      />
      </>
      )}
      {view === 'adjust' && SLIDERS.map(({ key, label, min, max, step }) => (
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
            onChange={(e) => change(manual(key, Number(e.target.value)))}
            onPointerUp={endDrag}
            onKeyUp={endDrag}
            onBlur={endDrag}
            // Back to normal with a double click
            onDoubleClick={() => {
              endDrag();
              change(manual(key, ADJUSTMENT_DEFAULTS[key]));
              endDrag();
            }}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </label>
      ))}
    </div>
  );
}
