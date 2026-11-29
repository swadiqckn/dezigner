'use client';

import React from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { PALETTES } from '../core/color';
import { ColorFillMode } from '../types/generator';

const FILL_MODES: Array<{ id: ColorFillMode; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'linear-gradient', label: 'Linear' },
  { id: 'radial-gradient', label: 'Radial' },
  { id: 'multi-stop', label: 'Multi-Stop' },
];

export default function ColorControls() {
  const { color, setColorConfig, selectPalette } = useGenerativeStore();

  const updateStopColor = (index: number, hex: string) => {
    const next = [...color.colors];
    next[index] = hex;
    setColorConfig({ colors: next, paletteId: 'custom' });
  };

  return (
    <div className="space-y-4">
      {/* Fill Mode */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
          Colour & Gradient Mode
        </span>
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
          {FILL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setColorConfig({ fillMode: m.id })}
              className={`py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                color.fillMode === m.id
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gradient Direction & Opacity */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
        {color.fillMode !== 'solid' && color.fillMode !== 'radial-gradient' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Gradient Direction</span>
              <span className="text-[11px] font-mono text-slate-500">{color.gradientAngle}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={5}
              value={color.gradientAngle}
              onChange={(e) => setColorConfig({ gradientAngle: Number(e.target.value) })}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Layer Opacity</span>
            <span className="text-[11px] font-mono text-slate-500">
              {Math.round(color.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.02}
            value={color.opacity}
            onChange={(e) => setColorConfig({ opacity: Number(e.target.value) })}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Custom Base & Layer Colours */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Base Background</span>
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-[11px] font-mono text-slate-500">{color.backgroundColor}</span>
            <input
              type="color"
              value={color.backgroundColor}
              onChange={(e) => setColorConfig({ backgroundColor: e.target.value.toUpperCase() })}
              className="w-7 h-7 rounded-lg border border-slate-300 cursor-pointer bg-transparent"
            />
          </label>
        </div>

        <div>
          <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">
            Layer Colours (Click to customize)
          </span>
          <div className="grid grid-cols-5 gap-2">
            {color.colors.map((hex, idx) => (
              <label
                key={idx}
                className="flex flex-col items-center gap-1 cursor-pointer group"
                title={`Layer Colour ${idx + 1}: ${hex}`}
              >
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => updateStopColor(idx, e.target.value.toUpperCase())}
                  className="w-full h-8 rounded-lg border border-slate-300 cursor-pointer bg-transparent"
                />
                <span className="text-[9px] font-mono text-slate-500 group-hover:text-slate-800">
                  {hex}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Curated Palettes (12) */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
          Curated Palettes ({PALETTES.length})
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {PALETTES.map((pal) => {
            const active = color.paletteId === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => selectPalette(pal.id)}
                className={`p-2 rounded-xl border text-left transition-all ${
                  active
                    ? 'bg-purple-50 border-purple-400 shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-800 truncate mb-1">
                  {pal.name}
                </div>
                <div className="flex h-3 rounded-md overflow-hidden border border-slate-200">
                  <span className="w-4 shrink-0" style={{ backgroundColor: pal.background }} />
                  {pal.colors.map((c, i) => (
                    <span key={i} className="flex-1" style={{ backgroundColor: c }} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
