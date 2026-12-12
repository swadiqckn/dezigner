'use client';

import React from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { COMPOSITION_MODES } from '../core/composition';
import { useEditorStore } from '@/store/useEditorStore';
import { CompositionMode } from '../types/generator';

/** Tiny diagram of where the text goes (white) and where the design goes (purple). */
function ModeIcon({ mode }: { mode: CompositionMode }) {
  const text: Record<CompositionMode, React.ReactNode> = {
    balanced: null,
    'top-text': <rect x="2" y="2" width="20" height="10" rx="1" />,
    'bottom-text': <rect x="2" y="16" width="20" height="10" rx="1" />,
    'left-text': <rect x="2" y="2" width="9" height="24" rx="1" />,
    'right-text': <rect x="13" y="2" width="9" height="24" rx="1" />,
    'center-focus': <rect x="5" y="8" width="14" height="12" rx="1" />,
  };
  return (
    <svg viewBox="0 0 24 28" className="w-6 h-7">
      <rect x="0.5" y="0.5" width="23" height="27" rx="3" className="fill-purple-400/70 stroke-purple-600" />
      <g className="fill-white">{text[mode]}</g>
    </svg>
  );
}

export default function CompositionControls() {
  const docWidth = useEditorStore((s) => s.width);
  const docHeight = useEditorStore((s) => s.height);
  const { composition, width, height, useDocumentDimensions, setCompositionMode, setSafeArea, setUseDocumentDimensions, syncDimensions } =
    useGenerativeStore();

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">Where will your text go?</span>
        <div className="grid grid-cols-3 gap-1.5">
          {COMPOSITION_MODES.map((m) => {
            const active = composition.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.description}
                onClick={() => setCompositionMode(m.id)}
                className={`flex flex-col items-center gap-1 px-1 py-2 rounded-xl border text-[10px] font-semibold transition-all ${
                  active ? 'bg-purple-50 border-purple-400 text-purple-700 shadow-xs' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ModeIcon mode={m.id} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {composition.mode !== 'balanced' && (
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Text space</span>
            <span className="text-[11px] font-mono text-slate-500">{Math.round(composition.safeAreaSize * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={0.6}
            step={0.02}
            value={composition.safeAreaSize}
            onChange={(e) => setSafeArea(Number(e.target.value))}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>
      )}

      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Match Document Size</span>
          <button
            type="button"
            onClick={() => setUseDocumentDimensions(!useDocumentDimensions, docWidth, docHeight)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
              useDocumentDimensions ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {useDocumentDimensions ? `Locked (${docWidth}×${docHeight})` : 'Custom'}
          </button>
        </div>

        {!useDocumentDimensions && (
          <div className="grid grid-cols-2 gap-2">
            {(['width', 'height'] as const).map((dim) => (
              <div key={dim}>
                <label className="text-[10px] text-slate-500 block mb-0.5">{dim === 'width' ? 'Width' : 'Height'} (px)</label>
                <input
                  type="number"
                  min={200}
                  max={6000}
                  value={dim === 'width' ? width : height}
                  onChange={(e) =>
                    useGenerativeStore.setState({
                      [dim]: Math.max(200, Number(e.target.value) || (dim === 'width' ? docWidth : docHeight)),
                    })
                  }
                  className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
        )}
        {useDocumentDimensions && (width !== docWidth || height !== docHeight) && (
          <button type="button" onClick={() => syncDimensions(docWidth, docHeight)} className="text-[11px] font-semibold text-purple-600 hover:underline">
            Sync to {docWidth}×{docHeight}
          </button>
        )}
      </div>
    </div>
  );
}
