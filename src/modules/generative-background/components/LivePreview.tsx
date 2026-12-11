'use client';

import React, { useMemo, useState } from 'react';
import { GeneratedSvgResult, CompositionConfig } from '../types/generator';
import { svgToDataUrl } from '../core/svgRenderer';
import { Eye, EyeOff } from 'lucide-react';

interface LivePreviewProps {
  result: GeneratedSvgResult;
  composition: CompositionConfig;
}

export default function LivePreview({ result, composition }: LivePreviewProps) {
  const [showSafeGuide, setShowSafeGuide] = useState(false);

  const dataUrl = useMemo(() => svgToDataUrl(result.svg), [result.svg]);
  const aspectRatio = `${result.width} / ${result.height}`;

  const renderSafeGuideOverlay = () => {
    if (!showSafeGuide || composition.mode === 'balanced') {
      return null;
    }
    const pct = `${Math.round(composition.safeAreaSize * 100)}%`;
    let style: React.CSSProperties = {};
    switch (composition.mode) {
      case 'left-text':
        style = { left: 0, top: 0, bottom: 0, width: pct };
        break;
      case 'right-text':
        style = { right: 0, top: 0, bottom: 0, width: pct };
        break;
      case 'top-text':
        style = { left: 0, right: 0, top: 0, height: pct };
        break;
      case 'bottom-text':
        style = { left: 0, right: 0, bottom: 0, height: pct };
        break;
      case 'center-focus':
        style = {
          left: `${Math.round((0.5 - composition.safeAreaSize / 2) * 100)}%`,
          right: `${Math.round((0.5 - composition.safeAreaSize / 2) * 100)}%`,
          top: `${Math.round((0.5 - composition.safeAreaSize / 2) * 100)}%`,
          bottom: `${Math.round((0.5 - composition.safeAreaSize / 2) * 100)}%`,
          borderRadius: '16px',
        };
        break;
      default:
        return null;
    }

    return (
      <div
        className="absolute border-2 border-dashed border-white/70 bg-black/15 pointer-events-none flex items-center justify-center"
        style={style}
      >
        <span className="text-[10px] font-bold uppercase tracking-wider text-white bg-black/50 px-2 py-0.5 rounded-full">
          Text Safe Zone
        </span>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center justify-center flex-1 min-h-[280px] md:min-h-0 bg-slate-100 rounded-2xl border border-slate-200 p-4 relative overflow-hidden">
      {/* Top Info Pill */}
      <div className="w-full flex items-center justify-between mb-2 shrink-0">
        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
          <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 font-semibold text-slate-700">
            {result.width} × {result.height}
          </span>
          <span className="hidden sm:inline">{Math.max(1, Math.round(result.svg.length / 1024))} KB vector</span>
        </div>

        <button
          type="button"
          onClick={() => setShowSafeGuide((v) => !v)}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
            showSafeGuide
              ? 'bg-purple-50 text-purple-700 border-purple-300'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          {showSafeGuide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Text area</span>
        </button>
      </div>

      {/* Aspect-Preserving Preview Frame */}
      <div className="flex-1 w-full min-h-0 flex items-center justify-center">
        <div
          className="relative max-h-full max-w-full rounded-xl overflow-hidden shadow-xl border border-slate-300/70 bg-white"
          style={{ aspectRatio, height: '100%', maxHeight: '420px', width: 'auto' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={dataUrl}
            alt="Generative SVG Background Preview"
            className="w-full h-full object-contain block"
          />
          {renderSafeGuideOverlay()}
        </div>
      </div>
    </div>
  );
}
