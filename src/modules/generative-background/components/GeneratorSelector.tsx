'use client';

import React from 'react';
import { EngineId } from '../types/generator';
import { ENGINE_META } from '../types/parameters';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { Waves, Shapes, Orbit, Droplets, Sparkles, Network } from 'lucide-react';

const ENGINE_ICONS: Record<EngineId, React.ElementType> = {
  wave: Waves,
  geometric: Shapes,
  radial: Orbit,
  organic: Droplets,
  particle: Sparkles,
  mesh: Network,
};

const ENGINE_ORDER: EngineId[] = [
  'wave',
  'geometric',
  'radial',
  'organic',
  'particle',
  'mesh',
];

export default function GeneratorSelector() {
  const engine = useGenerativeStore((s) => s.engine);
  const setEngine = useGenerativeStore((s) => s.setEngine);

  return (
    <div className="grid grid-cols-3 gap-1.5">
      {ENGINE_ORDER.map((id) => {
        const meta = ENGINE_META[id];
        const Icon = ENGINE_ICONS[id];
        const active = engine === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setEngine(id)}
            title={meta.description}
            className={`flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-xl border text-center transition-all ${
              active
                ? 'bg-purple-50 border-purple-400 text-purple-700 shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className={`w-4 h-4 ${active ? 'text-purple-600' : 'text-slate-500'}`} />
            <span className="text-[11px] font-semibold leading-tight truncate w-full">
              {meta.shortName}
            </span>
          </button>
        );
      })}
    </div>
  );
}
