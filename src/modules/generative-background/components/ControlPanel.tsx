'use client';

import React from 'react';
import { useGenerativeStore } from '../store/useGenerativeStore';
import { ENGINE_CONTROL_SPECS } from '../types/parameters';
import { BeginnerParams } from '../types/generator';
import { Lock, Unlock, Sliders, Wand2, Hash } from 'lucide-react';

const BEGINNER_SLIDERS: Array<{
  key: keyof BeginnerParams;
  label: string;
  hint: string;
}> = [
  { key: 'style', label: 'Style', hint: 'Shifts layout & direction style' },
  { key: 'complexity', label: 'Complexity', hint: 'Adds detail & structural variation' },
  { key: 'density', label: 'Density', hint: 'Controls layer & element count' },
  { key: 'depth', label: 'Depth', hint: 'Adjusts layering & contrast' },
  { key: 'smoothness', label: 'Smoothness', hint: 'Softens curves & transitions' },
  { key: 'variation', label: 'Variation', hint: 'Controls organic irregularity' },
];

export default function ControlPanel() {
  const {
    engine,
    seed,
    controlMode,
    beginner,
    parameters,
    locks,
    setControlMode,
    setBeginnerParam,
    setEngineParam,
    setSeed,
    toggleLock,
    toggleParamLock,
  } = useGenerativeStore();

  const specs = ENGINE_CONTROL_SPECS[engine];
  const engineParams = parameters[engine] as unknown as Record<string, number | string | boolean>;

  return (
    <div className="space-y-4">
      {/* Beginner / Advanced Mode Switch */}
      <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
        <button
          type="button"
          onClick={() => setControlMode('beginner')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            controlMode === 'beginner'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Beginner</span>
        </button>
        <button
          type="button"
          onClick={() => setControlMode('advanced')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            controlMode === 'advanced'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Advanced</span>
        </button>
      </div>

      {/* Seed & Global Locks */}
      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
            <Hash className="w-3.5 h-3.5 text-purple-600" />
            <span>Seed</span>
          </label>
          <input
            type="number"
            value={seed}
            min={1}
            onChange={(e) => setSeed(Number(e.target.value))}
            className="w-28 px-2 py-1 text-xs font-mono font-semibold bg-white border border-slate-200 rounded-lg text-right outline-none focus:border-purple-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'colors', label: 'Lock Colours' },
              { key: 'background', label: 'Lock BG' },
              { key: 'composition', label: 'Lock Layout' },
              { key: 'shapeCount', label: 'Lock Count' },
            ] as const
          ).map((item) => {
            const locked = locks[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLock(item.key)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                  locked
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-60" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BEGINNER CONTROLS */}
      {controlMode === 'beginner' && (
        <div className="space-y-3">
          {BEGINNER_SLIDERS.map((slider) => {
            const val = beginner[slider.key];
            const isLocked = Boolean(locks.lockedKeys[slider.key]);
            return (
              <div key={slider.key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700" title={slider.hint}>
                    {slider.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-slate-500">{val}%</span>
                    <button
                      type="button"
                      onClick={() => toggleParamLock(slider.key)}
                      title={isLocked ? 'Unlock parameter' : 'Lock parameter during Randomize'}
                      className={`p-1 rounded ${
                        isLocked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={val}
                  onChange={(e) => setBeginnerParam(slider.key, Number(e.target.value))}
                  className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* ADVANCED CONTROLS */}
      {controlMode === 'advanced' && (
        <div className="space-y-3">
          {specs.map((spec) => {
            const val = engineParams[spec.key];
            const isLocked = Boolean(locks.lockedKeys[spec.key]);

            if (spec.type === 'select' && spec.options) {
              return (
                <div key={spec.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">{spec.label}</label>
                    <button
                      type="button"
                      onClick={() => toggleParamLock(spec.key)}
                      className={`p-1 rounded ${
                        isLocked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                  <select
                    value={String(val)}
                    onChange={(e) => setEngineParam(spec.key, e.target.value)}
                    className="w-full text-xs font-semibold p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500"
                  >
                    {spec.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }

            if (spec.type === 'boolean') {
              return (
                <div key={spec.key} className="flex items-center justify-between py-1">
                  <span className="text-xs font-semibold text-slate-700">{spec.label}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEngineParam(spec.key, !val)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                        val
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {val ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleParamLock(spec.key)}
                      className={`p-1 rounded ${
                        isLocked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              );
            }

            const numVal = typeof val === 'number' ? val : Number(val) || 0;
            return (
              <div key={spec.key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">{spec.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-slate-500">{numVal}</span>
                    <button
                      type="button"
                      onClick={() => toggleParamLock(spec.key)}
                      className={`p-1 rounded ${
                        isLocked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  value={numVal}
                  onChange={(e) => setEngineParam(spec.key, Number(e.target.value))}
                  className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
