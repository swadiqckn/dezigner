'use client';

import React from 'react';
import { getAlphaPercent, withAlpha } from '@/utils/colorUtils';

/** Checkerboard that shows through the see-through parts of a gradient. */
export const checkerboard = (image: string): React.CSSProperties => ({
  backgroundImage: `${image}, repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%)`,
  backgroundSize: '100% 100%, 10px 10px',
});

interface GradientOpacityProps {
  label: string;
  color: string;
  onChange: (color: string) => void;
}

/** Opacity slider for one gradient colour stop. */
export default function GradientOpacity({ label, color, onChange }: GradientOpacityProps) {
  const percent = getAlphaPercent(color);
  return (
    <label className="block space-y-0.5">
      <span className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
        <span>{label}</span>
        <span>{percent}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        onChange={(e) => onChange(withAlpha(color, Number(e.target.value)))}
        className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
      />
    </label>
  );
}
