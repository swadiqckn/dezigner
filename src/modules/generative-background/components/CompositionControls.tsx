'use client';

import React from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { COMPOSITION_MODES } from '../core/composition';
import { useEditorStore } from '@/store/useEditorStore';

export default function CompositionControls() {
  const docWidth = useEditorStore((s) => s.width);
  const docHeight = useEditorStore((s) => s.height);
  const {
    composition,
    width,
    height,
    useDocumentDimensions,
    setCompositionMode,
    setCompositionConfig,
    setUseDocumentDimensions,
    syncDimensions,
  } = useGenerativeStore();

  return (
    <div className="space-y-4">
      {/* Composition Mode Grid */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
          Poster Text & Composition Mode
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {COMPOSITION_MODES.map((m) => {
            const active = composition.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.description}
                onClick={() => setCompositionMode(m.id)}
                className={`px-2 py-2 rounded-xl border text-[11px] font-semibold transition-all text-center ${
                  active
                    ? 'bg-purple-50 border-purple-400 text-purple-700 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Composition Sliders */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Safe Area Size</span>
            <span className="text-[11px] font-mono text-slate-500">
              {Math.round(composition.safeAreaSize * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.65}
            step={0.02}
            value={composition.safeAreaSize}
            onChange={(e) => setCompositionConfig({ safeAreaSize: Number(e.target.value) })}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">Focal X</span>
              <span className="text-[10px] font-mono text-slate-500">
                {Math.round(composition.focalX * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={composition.focalX}
              onChange={(e) => setCompositionConfig({ focalX: Number(e.target.value) })}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">Focal Y</span>
              <span className="text-[10px] font-mono text-slate-500">
                {Math.round(composition.focalY * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={composition.focalY}
              onChange={(e) => setCompositionConfig({ focalY: Number(e.target.value) })}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Visual Density</span>
            <span className="text-[11px] font-mono text-slate-500">
              {Math.round(composition.visualDensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={composition.visualDensity}
            onChange={(e) => setCompositionConfig({ visualDensity: Number(e.target.value) })}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Composition Balance</span>
            <span className="text-[11px] font-mono text-slate-500">
              {Math.round(composition.balance * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={composition.balance}
            onChange={(e) => setCompositionConfig({ balance: Number(e.target.value) })}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Dimensions */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Match Document Size</span>
          <button
            type="button"
            onClick={() => setUseDocumentDimensions(!useDocumentDimensions, docWidth, docHeight)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
              useDocumentDimensions
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {useDocumentDimensions ? `Locked (${docWidth}×${docHeight})` : 'Custom'}
          </button>
        </div>

        {!useDocumentDimensions && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-500 block mb-0.5">Width (px)</label>
              <input
                type="number"
                min={200}
                max={4096}
                value={width}
                onChange={(e) =>
                  useGenerativeStore.setState({
                    width: Math.max(200, Number(e.target.value) || docWidth),
                  })
                }
                className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block mb-0.5">Height (px)</label>
              <input
                type="number"
                min={200}
                max={4096}
                value={height}
                onChange={(e) =>
                  useGenerativeStore.setState({
                    height: Math.max(200, Number(e.target.value) || docHeight),
                  })
                }
                className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        )}
        {useDocumentDimensions && (width !== docWidth || height !== docHeight) && (
          <button
            type="button"
            onClick={() => syncDimensions(docWidth, docHeight)}
            className="text-[11px] font-semibold text-purple-600 hover:underline"
          >
            Sync to {docWidth}×{docHeight}
          </button>
        )}
      </div>
    </div>
  );
}
