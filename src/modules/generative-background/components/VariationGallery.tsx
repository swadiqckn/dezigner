'use client';

import React, { useMemo } from 'react';
import { selectGeneratorConfig, useGenerativeStore } from '../store/useGenerativeStore';
import { renderThumbnail } from './thumbnails';
import { RefreshCw } from 'lucide-react';

export default function VariationGallery() {
  const state = useGenerativeStore();
  const {
    variationSeeds,
    seed: activeSeed,
    selectVariationSeed,
    regenerateVariations,
  } = state;

  const variations = useMemo(() => {
    const config = selectGeneratorConfig(state);
    return variationSeeds.map((vSeed) => ({ seed: vSeed, dataUrl: renderThumbnail({ ...config, seed: vSeed }, 360) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variationSeeds, state.engine, state.width, state.height, state.color, state.composition, state.parameters]);

  return (
    <div className="space-y-2 shrink-0">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
          Variations (same style & colours)
        </span>
        <button
          type="button"
          onClick={regenerateVariations}
          className="flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-2 py-1 rounded-lg border border-purple-200 transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          <span>New variations</span>
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2 items-center">
        {variations.map((v) => {
          const isSelected = v.seed === activeSeed;
          return (
            <button
              key={v.seed}
              type="button"
              onClick={() => selectVariationSeed(v.seed)}
              style={{ aspectRatio: `${state.width} / ${state.height}`, maxHeight: '140px' }}
              className={`group relative rounded-xl overflow-hidden border-2 transition-all bg-slate-100 w-full mx-auto ${
                isSelected
                  ? 'border-purple-600 ring-2 ring-purple-300'
                  : 'border-slate-200 hover:border-purple-400'
              }`}
              title={`Select variation #${v.seed}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={v.dataUrl}
                alt={`Variation ${v.seed}`}
                className="w-full h-full object-cover block"
              />
              <span className="absolute bottom-1 right-1 text-[9px] font-mono bg-black/55 text-white px-1.5 py-0.5 rounded opacity-80 group-hover:opacity-100">
                #{v.seed}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
