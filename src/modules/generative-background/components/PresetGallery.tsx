'use client';

import React, { useMemo } from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { DESIGN_RECIPES } from '../recipes/recipeRegistry';
import { ENGINES } from '../engines';
import { getPaletteById } from '../core/color';
import { makeDefaultParameters, sanitizeParams } from '../types/parameters';
import { renderThumbnail } from './thumbnails';
import { DesignRecipe } from '../recipes/recipeTypes';

function recipeThumb(recipe: DesignRecipe, width: number, height: number): string {
  const pal = getPaletteById(recipe.paletteId);
  const parameters = makeDefaultParameters();
  parameters[recipe.engine] = sanitizeParams(recipe.engine, { ...parameters[recipe.engine], ...recipe.params, style: recipe.style });
  return renderThumbnail(
    {
      engine: recipe.engine,
      seed: recipe.seed,
      width,
      height,
      color: { paletteId: pal.id, colors: pal.colors, backgroundColor: pal.background },
      composition: { mode: recipe.compositionMode, safeAreaSize: 0.4 },
      parameters,
    },
    180
  );
}

export default function PresetGallery() {
  const engine = useGenerativeStore((s) => s.engine);
  const width = useGenerativeStore((s) => s.width);
  const height = useGenerativeStore((s) => s.height);
  const activeRecipeId = useGenerativeStore((s) => s.activeRecipeId);
  const applyRecipe = useGenerativeStore((s) => s.applyRecipe);

  const ordered = useMemo(
    () => [...DESIGN_RECIPES.filter((r) => r.engine === engine), ...DESIGN_RECIPES.filter((r) => r.engine !== engine)],
    [engine]
  );
  const thumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of DESIGN_RECIPES) map[r.id] = recipeThumb(r, width, height);
    return map;
  }, [width, height]);

  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
        Ready-made looks ({DESIGN_RECIPES.length})
      </div>
      <div className="grid grid-cols-3 gap-2">
        {ordered.map((recipe) => {
          const active = activeRecipeId === recipe.id;
          return (
            <button
              key={recipe.id}
              type="button"
              onClick={() => applyRecipe(recipe)}
              title={`${recipe.name} · ${ENGINES[recipe.engine].shortName}`}
              className={`text-left rounded-xl overflow-hidden border-2 transition-all ${
                active ? 'border-purple-600 ring-2 ring-purple-300' : 'border-slate-200 hover:border-purple-400'
              }`}
            >
              <div className="aspect-[4/5] bg-slate-100 overflow-hidden">
                {thumbs[recipe.id] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbs[recipe.id]} alt={recipe.name} loading="lazy" className="w-full h-full object-cover block" />
                )}
              </div>
              <div className="px-1.5 py-1">
                <div className="text-[10px] font-semibold text-slate-800 truncate">{recipe.name}</div>
                <div className="text-[9px] font-medium text-purple-600 uppercase">{ENGINES[recipe.engine].shortName}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
