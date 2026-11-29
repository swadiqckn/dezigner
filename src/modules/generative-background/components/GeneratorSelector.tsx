'use client';

import React from 'react';
import { EngineId } from '../types/generator';
import { ENGINE_META } from '../types/parameters';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { Waves, Shapes, Orbit, Droplets, Sparkles, Network, SunMedium, Brush } from 'lucide-react';

const ENGINE_ICONS: Record<EngineId, React.ElementType> = {
  wave: Waves,
  geometric: Shapes,
  radial: Orbit,
  organic: Droplets,
  particle: Sparkles,
  mesh: Network,
  aurora: SunMedium,
  grunge: Brush,
};

const ENGINE_ORDER: EngineId[] = [
  'wave',
  'geometric',
  'radial',
  'organic',
  'particle',
  'mesh',
  'aurora',
  'grunge',
];

export default function GeneratorSelector() {
  const engine = useGenerativeStore((s) => s.engine);
  const setEngine = useGenerativeStore((s) => s.setEngine);

  return (
    <div className="grid grid-cols-4 gap-1.5">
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
            className={`flex flex-col items-center justify-center gap-1 px-1.5 py-2 rounded-xl border text-center transition-all ${
              active
                ? 'bg-purple-50 dark:bg-purple-900/40 border-purple-500 text-purple-700 dark:text-purple-200 shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-600 dark:text-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className={`w-4 h-4 ${active ? 'text-purple-600 dark:text-purple-300' : 'text-slate-500 dark:text-slate-400'}`} />
            <span className="text-[10px] font-semibold leading-tight truncate w-full">
              {meta.shortName}
            </span>
          </button>
        );
      })}
    </div>
  );
}
