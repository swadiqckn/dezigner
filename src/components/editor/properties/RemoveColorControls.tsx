'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ImageAdjustments, ImageLayer } from '@/types/editor';
import { REMOVE_RANGE } from '@/utils/imageAdjust';

interface Props {
  layer: ImageLayer;
  onChange: (patch: ImageAdjustments) => void;
  /** Closes the undo step of the change just made. */
  onEnd: () => void;
}

/** Picks colours off the original picture and makes them see-through. */
export default function RemoveColorControls({ layer, onChange, onEnd }: Props) {
  const [picking, setPicking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colors = layer.adjustments?.removeColors || [];
  const range = layer.adjustments?.removeRange ?? REMOVE_RANGE;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!picking || !canvas) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext('2d', { willReadFrequently: true })?.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = layer.src;
    return () => {
      img.onload = null;
    };
  }, [picking, layer.src]);

  const set = (next: string[]) => {
    onEnd();
    onChange({ removeColors: next });
    onEnd();
  };
  const add = (color: string) => {
    const hex = color.toUpperCase();
    if (!colors.includes(hex)) set([...colors, hex]);
  };

  const pick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const box = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * canvas.width);
    const y = Math.floor(((e.clientY - box.top) / box.height) * canvas.height);
    try {
      const [r, g, b, alpha] = canvas.getContext('2d')!.getImageData(x, y, 1, 1).data;
      if (alpha === 0) return;
      add('#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join(''));
    } catch {
      // a picture whose pixels may not be read
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-1">Remove color</span>
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => set(colors.filter((c) => c !== color))}
            title={`Keep ${color} again`}
            className="flex items-center gap-1 pl-1 pr-1.5 py-0.5 rounded-full border border-slate-200 bg-white text-[10px] font-semibold text-slate-700"
          >
            <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: color }} />
            {color}
            <X className="w-2.5 h-2.5" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-pressed={picking}
          className={`px-1.5 py-0.5 rounded-full border border-dashed border-purple-300 text-[10px] font-bold text-purple-600 ${picking ? 'bg-purple-50' : ''}`}
        >
          {picking ? 'Done picking' : '+ Pick from picture'}
        </button>
      </div>
      {picking && (
        <>
          <canvas
            ref={canvasRef}
            onClick={pick}
            className="block max-w-full mx-auto max-h-60 rounded-lg border border-slate-200 cursor-crosshair"
          />
          <p className="text-[10px] text-slate-500">Click each color to remove. Click its chip to bring it back.</p>
        </>
      )}
      {colors.length > 0 && (
        <label className="block space-y-0.5">
          <span className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
            <span>Range of similar shades</span>
            <span>{range}</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={range}
            onChange={(e) => onChange({ removeRange: Number(e.target.value) })}
            onPointerUp={onEnd}
            onKeyUp={onEnd}
            onBlur={onEnd}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </label>
      )}
    </div>
  );
}
