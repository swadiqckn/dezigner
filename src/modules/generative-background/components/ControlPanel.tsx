'use client';

import React, { useMemo } from 'react';
import { selectGeneratorConfig, useGenerativeStore } from '../store/useGenerativeStore';
import { ENGINES, getStyle } from '../engines';
import { SliderKey } from '../types/generator';
import { renderThumbnail } from './thumbnails';
import { Dices, Lock, Unlock } from 'lucide-react';

export default function ControlPanel() {
  const state = useGenerativeStore();
  const { engine, seed, parameters, locks, setStyle, setParam, setSeed, toggleLock } = state;
  const def = ENGINES[engine];
  const params = parameters[engine];
  const activeStyle = getStyle(engine, params.style);

  // One live thumbnail per style, in the current colours and layout.
  const thumbs = useMemo(() => {
    const config = selectGeneratorConfig(state);
    return def.styles.map((style) => ({
      style,
      url: renderThumbnail(
        {
          ...config,
          parameters: { ...config.parameters, [engine]: { ...params, style: style.id, grain: style.grain ?? 0 } },
        },
        200
      ),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, seed, state.color, state.composition, state.width, state.height, params.detail, params.scale, params.depth]);

  const sliders: Array<{ key: SliderKey; label: string; hint: string }> = [
    { key: 'detail', ...def.sliders.detail },
    { key: 'scale', ...def.sliders.scale },
    { key: 'depth', ...def.sliders.depth },
    { key: 'grain', label: 'Grain', hint: 'Film grain texture over the whole design' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Style</span>
          <span className="text-[10px] text-slate-500 truncate ml-2">{activeStyle.description}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {thumbs.map(({ style, url }) => {
            const active = style.id === activeStyle.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => setStyle(style.id)}
                title={style.description}
                className={`group text-left rounded-xl overflow-hidden border-2 transition-all ${
                  active ? 'border-purple-600 ring-2 ring-purple-300' : 'border-slate-200 hover:border-purple-400'
                }`}
              >
                <div className="aspect-[4/5] bg-slate-100 overflow-hidden">
                  {url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={style.label} className="w-full h-full object-cover block" />
                  )}
                </div>
                <div className={`px-1.5 py-1 text-[10px] font-semibold truncate ${active ? 'text-purple-700 dark:text-purple-200' : 'text-slate-700'}`}>
                  {style.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        {sliders.map((s) => (
          <div key={s.key} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700" title={s.hint}>
                {s.label}
              </span>
              <span className="text-[11px] font-mono text-slate-500">{params[s.key]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={params[s.key]}
              onChange={(e) => setParam(s.key, Number(e.target.value))}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              title={s.hint}
            />
          </div>
        ))}
      </div>

      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-600">Seed</span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              value={seed}
              min={1}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-24 px-2 py-1 text-xs font-mono font-semibold bg-white border border-slate-200 rounded-lg text-right outline-none focus:border-purple-500"
            />
            <button
              type="button"
              onClick={() => setSeed(Math.floor(1000 + Math.random() * 98000))}
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-purple-600 hover:bg-purple-50"
              title="New random layout with the same settings"
            >
              <Dices className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'colors', label: 'Keep colours' },
              { key: 'style', label: 'Keep style' },
            ] as const
          ).map((item) => {
            const locked = locks[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLock(item.key)}
                title="Randomize will not change this"
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                  locked ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-60" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
