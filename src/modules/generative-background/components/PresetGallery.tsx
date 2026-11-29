'use client';

import React, { useMemo } from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { DESIGN_RECIPES } from '../recipes/recipeRegistry';
import { ENGINE_META } from '../types/parameters';

export default function PresetGallery() {
  const engine = useGenerativeStore((s) => s.engine);
  const activeRecipeId = useGenerativeStore((s) => s.activeRecipeId);
  const applyRecipe = useGenerativeStore((s) => s.applyRecipe);

  const engineRecipes = useMemo(
    () => DESIGN_RECIPES.filter((r) => r.engine === engine),
    [engine]
  );

  const otherRecipes = useMemo(
    () => DESIGN_RECIPES.filter((r) => r.engine !== engine),
    [engine]
  );

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            {ENGINE_META[engine].shortName} Presets ({engineRecipes.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {engineRecipes.map((recipe) => {
            const isActive = activeRecipeId === recipe.id;
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => applyRecipe(recipe)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isActive
                    ? 'bg-purple-50 border-purple-400 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 truncate">
                    {recipe.name}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {recipe.description}
                  </div>
                </div>
                <div className="flex items-center -space-x-1 shrink-0">
                  {recipe.palette.slice(0, 4).map((hex, i) => (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
          All Engine Recipes ({otherRecipes.length})
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {otherRecipes.map((recipe) => (
            <button
              key={recipe.id}
              type="button"
              onClick={() => applyRecipe(recipe)}
              className="text-left p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-800 truncate">
                {recipe.name}
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[9px] font-medium text-purple-600 uppercase">
                  {ENGINE_META[recipe.engine].shortName}
                </span>
                <div className="flex -space-x-1">
                  {recipe.palette.slice(0, 3).map((hex, i) => (
                    <span
                      key={i}
                      className="w-2.5 h-2.5 rounded-full border border-white"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
