'use client';

import React from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { PALETTES } from '../core/color';

export default function ColorControls() {
  const { color, setColorConfig, selectPalette } = useGenerativeStore();

  const updateStopColor = (index: number, hex: string) => {
    const next = [...color.colors];
    next[index] = hex;
    setColorConfig({ colors: next, paletteId: 'custom' });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">Palettes</span>
        <div className="grid grid-cols-2 gap-1.5">
          {PALETTES.map((pal) => {
            const active = color.paletteId === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => selectPalette(pal.id)}
                className={`p-1.5 rounded-xl border text-left transition-all ${
                  active ? 'bg-purple-50 border-purple-400 shadow-xs' : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex h-7 rounded-lg overflow-hidden border border-slate-200" style={{ backgroundColor: pal.background }}>
                  <span className="w-1/3" />
                  {pal.colors.map((c, i) => (
                    <span key={i} className="flex-1" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <div className="text-[11px] font-semibold text-slate-800 truncate mt-1">{pal.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Background</span>
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-[11px] font-mono text-slate-500">{color.backgroundColor}</span>
            <input
              type="color"
              value={color.backgroundColor}
              onChange={(e) => setColorConfig({ backgroundColor: e.target.value.toUpperCase(), paletteId: 'custom' })}
              className="w-7 h-7 rounded-lg border border-slate-300 cursor-pointer bg-transparent"
            />
          </label>
        </div>
        <div>
          <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">Colours (click to change)</span>
          <div className="grid grid-cols-5 gap-2">
            {color.colors.map((hex, idx) => (
              <label key={idx} className="flex flex-col items-center gap-1 cursor-pointer" title={hex}>
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => updateStopColor(idx, e.target.value.toUpperCase())}
                  className="w-full h-8 rounded-lg border border-slate-300 cursor-pointer bg-transparent"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
