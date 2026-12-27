'use client';

import React, { useState } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { useGenerativeStore, CreatedBackgroundItem } from '@/modules/generative-background/store/useGenerativeStore';
import ColorPickerSection from '../properties/ColorPickerSection';
import GradientOpacity, { checkerboard } from '../properties/GradientOpacity';
import { getAlphaPercent, stripAlpha, withAlpha } from '@/utils/colorUtils';
import { Palette, Sparkles, ArrowRightLeft, Compass, Wand2, Pencil, Trash2 } from 'lucide-react';

export default function BackgroundPanel() {
  const { background, setCanvasBackground, setIsGenerativeStudioOpen } = useEditorStore();
  const {
    createdBackgrounds,
    removeCreatedBackground,
    loadCreatedBackgroundForEdit,
  } = useGenerativeStore();

  const isCurrentlyGradient = background.type === 'gradient';
  const [mode, setMode] = useState<'solid' | 'gradient'>(isCurrentlyGradient ? 'gradient' : 'solid');

  const initialAngle = background.gradient?.angle ?? 135;
  const initialColor1 = background.gradient?.stops?.[0]?.color ?? '#7C3AED';
  const initialColor2 = background.gradient?.stops?.[1]?.color ?? '#3B82F6';

  const [angle, setAngle] = useState<number>(initialAngle);
  const [color1, setColor1] = useState<string>(initialColor1);
  const [color2, setColor2] = useState<string>(initialColor2);

  const applyGradient = (newAngle: number, c1: string, c2: string) => {
    setAngle(newAngle);
    setColor1(c1);
    setColor2(c2);
    setCanvasBackground({
      type: 'gradient',
      color: stripAlpha(c1),
      gradient: {
        type: 'linear',
        angle: newAngle,
        stops: [
          { offset: 0, color: c1 },
          { offset: 1, color: c2 },
        ],
      },
    });
  };

  const switchToSolid = () => {
    setMode('solid');
    setCanvasBackground({
      type: 'solid',
      color: background.color || '#FFFFFF',
    });
  };

  const switchToGradient = () => {
    setMode('gradient');
    applyGradient(angle, color1, color2);
  };

  const handleApplyCreated = (item: CreatedBackgroundItem) => {
    setCanvasBackground({
      type: 'image',
      color: item.backgroundColor,
      imageSrc: item.dataUrl,
    });
  };

  const handleEditCreated = (e: React.MouseEvent, item: CreatedBackgroundItem) => {
    e.stopPropagation();
    loadCreatedBackgroundForEdit(item);
    setIsGenerativeStudioOpen(true);
  };

  const handleDeleteCreated = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    removeCreatedBackground(id);
  };

  const quickAngles = [
    { label: '0° →', value: 90 },
    { label: '90° ↓', value: 180 },
    { label: '135° ↘', value: 135 },
    { label: '45° ↗', value: 45 },
  ];

  return (
    <div className="flex flex-col h-full space-y-2.5 overflow-y-auto pr-1">
      <div className="flex items-center justify-between pr-6">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Background
        </h3>
      </div>

      {/* Compact Generative Background Studio Entry Point */}
      <button
        type="button"
        onClick={() => setIsGenerativeStudioOpen(true)}
        className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-xs transition-all flex items-center justify-between gap-2 text-left group shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Wand2 className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-bold truncate">Generative Studio</span>
        </div>
        <span className="text-[10px] font-bold bg-white/20 group-hover:bg-white/30 px-2 py-0.5 rounded-md shrink-0">
          Create
        </span>
      </button>

      {/* Created Backgrounds Gallery */}
      {createdBackgrounds.length > 0 && (
        <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
              Created Backgrounds ({createdBackgrounds.length})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {createdBackgrounds.map((item) => {
              const isActive =
                background.type === 'image' && background.imageSrc === item.dataUrl;
              return (
                <div
                  key={item.id}
                  onClick={() => handleApplyCreated(item)}
                  title={`${item.name} — click to apply`}
                  className={`group relative h-14 rounded-lg overflow-hidden border-2 cursor-pointer transition-all bg-white ${
                    isActive
                      ? 'border-purple-600 ring-2 ring-purple-300'
                      : 'border-slate-200 hover:border-purple-400'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    className="w-full h-full object-cover block"
                  />
                  {/* Edit & Delete overlay actions */}
                  <div className="absolute inset-x-0 top-0 p-1 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-b from-black/55 to-transparent">
                    <button
                      type="button"
                      onClick={(e) => handleEditCreated(e, item)}
                      title="Edit in Generative Studio"
                      className="p-1 rounded bg-white/90 hover:bg-white text-slate-800 shadow-xs"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteCreated(e, item.id)}
                      title="Delete created background"
                      className="p-1 rounded bg-white/90 hover:bg-red-500 hover:text-white text-red-600 shadow-xs transition-colors"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Mode Switcher Tabs */}
      <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
        <button
          type="button"
          onClick={switchToSolid}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
            mode === 'solid'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Palette className="w-3 h-3" />
          <span>Solid</span>
        </button>
        <button
          type="button"
          onClick={switchToGradient}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
            mode === 'gradient'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>Gradient</span>
        </button>
      </div>

      {/* SOLID COLOR MODE */}
      {mode === 'solid' && (
        <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
          <ColorPickerSection
            label="Background Color"
            value={background.color || '#FFFFFF'}
            onChange={(color) => setCanvasBackground({ type: 'solid', color })}
          />
        </div>
      )}

      {/* GRADIENT CONTROLLER MODE */}
      {mode === 'gradient' && (
        <div className="space-y-2.5">
          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div
              className="w-full h-10 rounded-lg border border-slate-300/80 shadow-inner flex items-center justify-center"
              style={checkerboard(`linear-gradient(${angle}deg, ${color1} 0%, ${color2} 100%)`)}
            >
              <span className="bg-black/40 text-white text-[10px] font-mono px-2 py-0.5 rounded">
                {angle}° Gradient
              </span>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-purple-600" />
                <span>Angle</span>
              </label>
              <span className="text-[11px] font-bold text-slate-900 font-mono">{angle}°</span>
            </div>

            <input
              type="range"
              min={0}
              max={360}
              step={5}
              value={angle}
              onChange={(e) => applyGradient(Number(e.target.value), color1, color2)}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />

            <div className="grid grid-cols-4 gap-1">
              {quickAngles.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => applyGradient(qa.value, color1, color2)}
                  className={`py-1 rounded-md text-[10px] font-semibold border transition-all ${
                    angle === qa.value
                      ? 'bg-purple-100 text-purple-700 border-purple-300 font-bold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {qa.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Color Stops
              </span>
              <button
                type="button"
                onClick={() => applyGradient(angle, color2, color1)}
                className="flex items-center gap-1 text-[10px] font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded-md border border-purple-200 transition-colors"
              >
                <ArrowRightLeft className="w-3 h-3" />
                <span>Swap</span>
              </button>
            </div>

            <div className="p-2 bg-white rounded-lg border border-slate-200">
              <ColorPickerSection
                label="Stop 1"
                value={stripAlpha(color1)}
                onChange={(c) => applyGradient(angle, withAlpha(c, getAlphaPercent(color1)), color2)}
              />
              <GradientOpacity
                label="Opacity"
                color={color1}
                onChange={(next) => applyGradient(angle, next, color2)}
              />
            </div>

            <div className="p-2 bg-white rounded-lg border border-slate-200">
              <ColorPickerSection
                label="Stop 2"
                value={stripAlpha(color2)}
                onChange={(c) => applyGradient(angle, color1, withAlpha(c, getAlphaPercent(color2)))}
              />
              <GradientOpacity
                label="Opacity"
                color={color2}
                onChange={(next) => applyGradient(angle, color1, next)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
