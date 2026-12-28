'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CanvasLayer, TextLayer, ShapeLayer, ImageLayer, IconLayer, PathLayer, BadgeLayer } from '@/types/editor';
import { useEditorStore } from '@/store/useEditorStore';
import { useGenerativeStore } from '@/modules/generative-background/store/useGenerativeStore';
import ColorPickerSection from './ColorPickerSection';
import ImageAdjustmentsSection from './ImageAdjustmentsSection';
import ImageSelectModal from '../modals/ImageSelectModal';
import GradientOpacity, { checkerboard } from './GradientOpacity';
import { getAlphaPercent, stripAlpha, withAlpha } from '@/utils/colorUtils';
import {
  ChevronDown,
  Contrast,
  Crop,
  Droplet,
  PaintBucket,
  Palette,
  RotateCcw,
  Square,
  SquareStack,
  Wand2,
  X,
} from 'lucide-react';

interface PaintAppearanceSectionProps {
  layer: CanvasLayer;
  onChange: (updates: Partial<CanvasLayer>) => void;
}

const BLEND_MODES: { label: string; value: GlobalCompositeOperation }[] = [
  { label: 'Normal', value: 'source-over' },
  { label: 'Multiply', value: 'multiply' },
  { label: 'Screen', value: 'screen' },
  { label: 'Overlay', value: 'overlay' },
  { label: 'Darken', value: 'darken' },
  { label: 'Lighten', value: 'lighten' },
  { label: 'Color Dodge', value: 'color-dodge' },
  { label: 'Color Burn', value: 'color-burn' },
  { label: 'Hard Light', value: 'hard-light' },
  { label: 'Soft Light', value: 'soft-light' },
  { label: 'Difference', value: 'difference' },
  { label: 'Exclusion', value: 'exclusion' },
  { label: 'Hue', value: 'hue' },
  { label: 'Saturation', value: 'saturation' },
  { label: 'Color', value: 'color' },
  { label: 'Luminosity', value: 'luminosity' },
];

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-8 h-4.5 rounded-full transition-colors p-0.5 flex items-center ${
        checked ? 'bg-purple-600 justify-end' : 'bg-slate-300 justify-start'
      }`}
    >
      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
    </button>
  );
}

function BlendModeSelect({
  value,
  onChange,
}: {
  value: GlobalCompositeOperation;
  onChange: (next: GlobalCompositeOperation) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const initialValueRef = useRef<GlobalCompositeOperation>(value);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const currentIndex = Math.max(
    0,
    BLEND_MODES.findIndex((m) => m.value === value)
  );
  const currentLabel = BLEND_MODES[currentIndex]?.label || 'Normal';

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-blend="${value}"]`) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, value]);

  const handleOpenToggle = () => {
    if (!isOpen) {
      initialValueRef.current = value;
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        initialValueRef.current = value;
      }
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx = (currentIndex + delta + BLEND_MODES.length) % BLEND_MODES.length;
      onChange(BLEND_MODES[nextIdx].value);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isOpen) {
        setIsOpen(false);
      } else {
        initialValueRef.current = value;
        setIsOpen(true);
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      onChange(initialValueRef.current);
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-[140px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleOpenToggle}
        onKeyDown={handleKeyDown}
        className="w-full px-2.5 py-1 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-purple-500 flex items-center justify-between gap-1.5"
      >
        <span className="truncate">{currentLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute right-0 top-full mt-1 w-44 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1"
        >
          {BLEND_MODES.map((m) => {
            const isSelected = m.value === value;
            return (
              <button
                key={m.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-blend={m.value}
                onMouseEnter={() => onChange(m.value)}
                onClick={() => {
                  onChange(m.value);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-700 hover:bg-purple-50 hover:text-purple-700'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PaintAppearanceSection({ layer, onChange }: PaintAppearanceSectionProps) {
  const { background, setIsGenerativeStudioOpen, layers } = useEditorStore();
  const [chosenTab, setChosenTab] = React.useState('');
  const [selectingAreaOf, setSelectingAreaOf] = React.useState<string | null>(null);
  // Pieces cannot be taken from a picture that is grouped or protected.
  const canSelectArea =
    layer.type === 'image' &&
    !layer.locked &&
    layer.editable !== false &&
    !layers.some((l) => l.type === 'group' && l.layerIds?.includes(layer.id));
  const createdBackgrounds = useGenerativeStore((s) => s.createdBackgrounds);

  const [fillTab, setFillTab] = React.useState<'solid' | 'gradient' | 'texture'>(() => {
    if (layer.fillPatternSrc) return 'texture';
    if (layer.fillGradient) return 'gradient';
    return 'solid';
  });

  React.useEffect(() => {
    if (layer.fillPatternSrc) setFillTab('texture');
    else if (layer.fillGradient) setFillTab('gradient');
    else setFillTab('solid');
  }, [layer.id, layer.fillPatternSrc, layer.fillGradient]);

  const hasFill =
    layer.type === 'text' ||
    layer.type === 'rect' ||
    layer.type === 'circle' ||
    layer.type === 'star' ||
    layer.type === 'polygon' ||
    layer.type === 'path' ||
    layer.type === 'badge' ||
    layer.type === 'icon';

  const fillValue =
    layer.type === 'text'
      ? (layer as TextLayer).color
      : layer.type === 'icon'
      ? (layer as IconLayer).fill || (layer as IconLayer).stroke || '#39216C'
      : (layer as ShapeLayer | PathLayer | BadgeLayer).fill || '#39216C';

  const handleFillChange = (color: string) => {
    if (layer.type === 'text') {
      onChange({ color, fillPatternSrc: undefined, fillGradient: undefined } as Partial<TextLayer>);
    } else if (layer.type === 'icon') {
      onChange({ fill: color, stroke: color, fillPatternSrc: undefined, fillGradient: undefined } as Partial<IconLayer>);
    } else {
      onChange({ fill: color, fillPatternSrc: undefined, fillGradient: undefined } as Partial<ShapeLayer>);
    }
  };

  const activeGradient = layer.fillGradient || {
    type: 'linear' as const,
    angle: 135,
    stops: [
      { offset: 0, color: '#7C3AED' },
      { offset: 1, color: '#EC4899' },
    ],
  };

  const setStopColor = (idx: number, color: string) => {
    const nextStops = [...activeGradient.stops];
    nextStops[idx] = { offset: idx, color };
    onChange({ fillPatternSrc: undefined, fillGradient: { ...activeGradient, stops: nextStops } });
  };

  const isProcedural = Boolean(layer.fillPatternProcedural);
  const patternScale = layer.fillPatternScale ?? 0.5;

  const availableBackgroundFills = React.useMemo(() => {
    const items: Array<{ id: string; name: string; dataUrl: string }> = [];
    const seen = new Set<string>();
    if (background.type === 'image' && background.imageSrc) {
      seen.add(background.imageSrc);
      items.push({ id: 'canvas-bg', name: 'Canvas BG', dataUrl: background.imageSrc });
    }
    for (const bg of createdBackgrounds) {
      if (!seen.has(bg.dataUrl)) {
        seen.add(bg.dataUrl);
        items.push({ id: bg.id, name: bg.name, dataUrl: bg.dataUrl });
      }
    }
    return items;
  }, [background, createdBackgrounds]);

  const hasBorder = layer.type !== 'group' && layer.type !== 'icon';
  const strokeColor = (layer as ShapeLayer | PathLayer | TextLayer | ImageLayer).stroke || '#0F172A';
  const strokeWidth = (layer as ShapeLayer | PathLayer | TextLayer | ImageLayer).strokeWidth || 0;
  const isBorderEnabled = strokeWidth > 0;

  const hasShadow =
    layer.type === 'text' ||
    layer.type === 'image' ||
    layer.type === 'rect' ||
    layer.type === 'circle' ||
    layer.type === 'star' ||
    layer.type === 'polygon' ||
    layer.type === 'path';

  const shadowColor = (layer as any).shadowColor || '#000000';
  const shadowBlur = (layer as any).shadowBlur || 0;
  const shadowOffsetX = (layer as any).shadowOffsetX || 0;
  const shadowOffsetY = (layer as any).shadowOffsetY || 0;
  const shadowOpacity = (layer as any).shadowOpacity ?? 0.35;
  const isShadowEnabled =
    Boolean(shadowColor && shadowColor !== 'transparent') &&
    (shadowBlur > 0 || shadowOffsetX !== 0 || shadowOffsetY !== 0);

  const opacity = Math.round((layer.opacity ?? 1) * 100);
  const blendMode = layer.blendMode || 'source-over';
  const backdropBlur = Math.round(layer.backdropBlur || 0);
  const supportsBackdropBlur = layer.type === 'rect' || layer.type === 'circle';

  // One group of controls shows at a time, picked from the icons on top.
  const adjustable = layer.type === 'image' && layer.editable !== false;
  const tabs = [
    { id: 'fill', label: 'Fill', icon: PaintBucket, show: hasFill },
    { id: 'adjust', label: 'Adjust', icon: Contrast, show: adjustable },
    { id: 'colors', label: 'Colors', icon: Palette, show: adjustable },
    { id: 'blend', label: 'Opacity', icon: Droplet, show: true },
    { id: 'border', label: 'Border', icon: Square, show: hasBorder },
    { id: 'shadow', label: 'Shadow', icon: SquareStack, show: hasShadow },
  ].filter((t) => t.show);
  // The choice stays while moving between layers that have it.
  const tab = tabs.some((t) => t.id === chosenTab) ? chosenTab : tabs[0].id;

  return (
    <div className="space-y-4">
      <div role="tablist" className="sticky -top-4 z-10 -mt-4 -mx-4 px-4 py-2 flex gap-1 bg-white border-b border-slate-100">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setChosenTab(id)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${
              tab === id ? 'bg-purple-50 text-purple-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'blend' && (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Opacity
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-800">{opacity}%</span>
              <button
                type="button"
                onClick={() => onChange({ opacity: 1 })}
                title="Reset opacity to 100%"
                className="p-1 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={opacity}
            onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
            className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider shrink-0">
            Blend Mode
          </span>
          <div className="flex items-center gap-1 flex-1 justify-end">
            <BlendModeSelect
              value={blendMode}
              onChange={(next) => onChange({ blendMode: next })}
            />
            <button
              type="button"
              onClick={() => onChange({ blendMode: 'source-over' })}
              title="Reset blend mode to Normal"
              className="p-1 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {supportsBackdropBlur && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                BG Blur
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">{backdropBlur}px</span>
                <button
                  type="button"
                  onClick={() => onChange({ backdropBlur: 0 })}
                  title="Reset background blur"
                  className="p-1 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              value={backdropBlur}
              onChange={(e) => onChange({ backdropBlur: Number(e.target.value) })}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>
        )}
      </div>
      )}

      {(tab === 'adjust' || tab === 'colors') && <ImageAdjustmentsSection layer={layer as ImageLayer} view={tab} />}
      {tab === 'adjust' && canSelectArea && (
        <button
          type="button"
          onClick={() => setSelectingAreaOf(layer.id)}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200"
        >
          <Crop className="w-3.5 h-3.5" />
          Select area (copy or cut)
        </button>
      )}
      {canSelectArea && selectingAreaOf === layer.id && (
        <ImageSelectModal layer={layer as ImageLayer} onClose={() => setSelectingAreaOf(null)} />
      )}

      {/* 2. Fill Method Tabs: Solid | Gradient | Texture */}
      {tab === 'fill' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            {(['solid', 'gradient', 'texture'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFillTab(tab);
                  if (tab === 'solid') {
                    onChange({ fillPatternSrc: undefined, fillGradient: undefined });
                  } else if (tab === 'gradient' && !layer.fillGradient) {
                    onChange({ fillPatternSrc: undefined, fillGradient: activeGradient });
                  }
                }}
                className={`py-1 rounded-lg text-[11px] font-bold capitalize transition-all ${
                  fillTab === tab
                    ? 'bg-white text-purple-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* TAB 1: SOLID */}
          {fillTab === 'solid' && (
            <ColorPickerSection
              label={layer.type === 'text' ? 'Text Fill Color' : layer.type === 'icon' ? 'Icon Color' : 'Fill Color'}
              value={fillValue}
              onChange={handleFillChange}
              allowTransparent={layer.type !== 'text' && layer.type !== 'icon'}
              defaultValue={layer.type === 'text' ? '#0F172A' : '#39216C'}
            />
          )}

          {/* TAB 2: GRADIENT */}
          {fillTab === 'gradient' && (
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  Gradient Fill
                </span>
                <div className="flex items-center gap-1">
                  {(['linear', 'radial'] as const).map((gType) => (
                    <button
                      key={gType}
                      type="button"
                      onClick={() =>
                        onChange({
                          fillPatternSrc: undefined,
                          fillGradient: { ...activeGradient, type: gType },
                        })
                      }
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold capitalize border ${
                        activeGradient.type === gType
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {gType}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start & End Colors */}
              <div className="grid grid-cols-2 gap-2">
                {[0, 1].map((idx) => {
                  const stop = activeGradient.stops[idx] || { offset: idx, color: '#7C3AED' };
                  return (
                    <div key={idx} className="bg-white border border-slate-200 rounded-lg p-1.5 flex items-center gap-1.5">
                      <input
                        type="color"
                        value={stripAlpha(stop.color)}
                        onChange={(e) =>
                          setStopColor(idx, withAlpha(e.target.value.toUpperCase(), getAlphaPercent(stop.color)))
                        }
                        className="w-6 h-6 rounded border border-slate-200 cursor-pointer p-0 bg-transparent shrink-0"
                      />
                      <span className="text-[10px] font-mono font-bold text-slate-700 truncate">
                        {stripAlpha(stop.color)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Opacity per colour */}
              <div className="grid grid-cols-2 gap-2">
                {[0, 1].map((idx) => (
                  <GradientOpacity
                    key={idx}
                    label={idx === 0 ? 'Start opacity' : 'End opacity'}
                    color={(activeGradient.stops[idx] || { color: '#7C3AED' }).color}
                    onChange={(color) => setStopColor(idx, color)}
                  />
                ))}
              </div>
              <div
                className="h-5 w-full rounded-lg border border-slate-300"
                style={checkerboard(
                  `linear-gradient(to right, ${activeGradient.stops.map((s) => s.color).join(', ')})`
                )}
              />

              {/* Angle Slider for Linear */}
              {activeGradient.type === 'linear' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                    <span>Angle</span>
                    <span>{activeGradient.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={activeGradient.angle}
                    onChange={(e) =>
                      onChange({
                        fillPatternSrc: undefined,
                        fillGradient: { ...activeGradient, angle: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                  />
                </div>
              )}

              {/* Quick Gradient Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  ['#7C3AED', '#EC4899'],
                  ['#2563EB', '#06B6D4'],
                  ['#F59E0B', '#EF4444'],
                  ['#10B981', '#0F766E'],
                  ['#1E293B', '#475569'],
                ].map(([c1, c2], idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      onChange({
                        fillPatternSrc: undefined,
                        fillGradient: {
                          ...activeGradient,
                          stops: [
                            { offset: 0, color: c1 },
                            { offset: 1, color: c2 },
                          ],
                        },
                      })
                    }
                    className="w-7 h-7 rounded-lg border border-slate-300 hover:scale-105 transition-transform"
                    style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                    title={`${c1} → ${c2}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: TEXTURE / PROCEDURAL */}
          {fillTab === 'texture' && (
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  Texture Fill
                </span>
                <div className="flex items-center gap-1">
                  {layer.fillPatternSrc && (
                    <button
                      type="button"
                      onClick={() => onChange({ fillPatternSrc: undefined })}
                      className="flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-red-600 px-1.5 py-0.5 rounded bg-white border border-slate-200"
                      title="Clear texture fill"
                    >
                      <X className="w-2.5 h-2.5" />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsGenerativeStudioOpen(true)}
                    className="flex items-center gap-1 text-[10px] font-bold text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded-md border border-purple-200 transition-colors"
                  >
                    <Wand2 className="w-2.5 h-2.5" />
                    <span>Generate</span>
                  </button>
                </div>
              </div>

              {availableBackgroundFills.length > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {availableBackgroundFills.map((item) => {
                    const isActive = layer.fillPatternSrc === item.dataUrl;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onChange({ fillPatternSrc: item.dataUrl, fillGradient: undefined })
                        }
                        title={`Use ${item.name} as texture`}
                        className={`relative h-10 rounded-lg overflow-hidden border-2 transition-all bg-white ${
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
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-slate-400">
                  Create a background in Generative Studio to use it as a texture fill here.
                </p>
              )}

              {/* Procedural Toggle + Scaling */}
              <div className="pt-2 border-t border-slate-200/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Seamless Tile
                  </span>
                  <ToggleSwitch
                    checked={isProcedural}
                    onChange={(next) =>
                      onChange({
                        fillPatternProcedural: next,
                        fillPatternScale: next ? patternScale : 1,
                      })
                    }
                    label="Toggle seamless tiling"
                  />
                </div>

                {isProcedural && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-slate-600">
                        Texture Scale
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-bold text-slate-800">
                          {Math.round(patternScale * 100)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onChange({ fillPatternScale: 0.5 })}
                          title="Reset scale"
                          className="p-0.5 text-slate-400 hover:text-purple-600 rounded"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={300}
                      step={5}
                      value={Math.round(patternScale * 100)}
                      onChange={(e) =>
                        onChange({ fillPatternScale: Number(e.target.value) / 100 })
                      }
                      className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Border & Stroke (Master Toggle) */}
      {tab === 'border' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Border & Stroke
            </span>
            <div className="flex items-center gap-1.5">
              {isBorderEnabled && (
                <button
                  type="button"
                  onClick={() => onChange({ strokeWidth: 2, stroke: '#0F172A' } as Partial<CanvasLayer>)}
                  title="Reset border"
                  className="p-1 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              <ToggleSwitch
                label="Toggle Border"
                checked={isBorderEnabled}
                onChange={(enabled) => {
                  if (enabled) {
                    onChange({
                      strokeWidth: strokeWidth > 0 ? strokeWidth : 3,
                      stroke: strokeColor || '#0F172A',
                    } as Partial<CanvasLayer>);
                  } else {
                    onChange({ strokeWidth: 0 } as Partial<CanvasLayer>);
                  }
                }}
              />
            </div>
          </div>

          {isBorderEnabled && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-slate-500 w-12">Width</span>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={strokeWidth}
                  onChange={(e) => onChange({ strokeWidth: Number(e.target.value) } as Partial<CanvasLayer>)}
                  className="flex-1 accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-800 w-10 text-right">{strokeWidth}px</span>
              </div>

              <ColorPickerSection
                label="Border Color"
                value={strokeColor}
                onChange={(color) => onChange({ stroke: color } as Partial<CanvasLayer>)}
                defaultValue="#0F172A"
              />
            </div>
          )}
        </div>
      )}

      {/* 4. Drop Shadow (Master Toggle) */}
      {tab === 'shadow' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Drop Shadow
            </span>
            <div className="flex items-center gap-1.5">
              {isShadowEnabled && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      shadowBlur: 12,
                      shadowOffsetX: 4,
                      shadowOffsetY: 6,
                      shadowColor: '#000000',
                      shadowOpacity: 0.35,
                    } as Partial<CanvasLayer>)
                  }
                  title="Reset shadow"
                  className="p-1 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              <ToggleSwitch
                label="Toggle Drop Shadow"
                checked={isShadowEnabled}
                onChange={(enabled) => {
                  if (enabled) {
                    onChange({
                      shadowColor: shadowColor && shadowColor !== 'transparent' ? shadowColor : '#000000',
                      shadowBlur: shadowBlur > 0 ? shadowBlur : 12,
                      shadowOffsetX: shadowOffsetX || 4,
                      shadowOffsetY: shadowOffsetY || 6,
                      shadowOpacity: shadowOpacity || 0.35,
                    } as Partial<CanvasLayer>);
                  } else {
                    onChange({
                      shadowBlur: 0,
                      shadowOffsetX: 0,
                      shadowOffsetY: 0,
                      shadowColor: 'transparent',
                    } as Partial<CanvasLayer>);
                  }
                }}
              />
            </div>
          </div>

          {isShadowEnabled && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Blur</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={shadowBlur}
                    onChange={(e) =>
                      onChange({ shadowBlur: Math.max(0, Number(e.target.value) || 0) } as Partial<CanvasLayer>)
                    }
                    className="w-full text-xs font-bold text-slate-800 bg-transparent outline-none"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Opacity (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={Math.round(shadowOpacity * 100)}
                    onChange={(e) =>
                      onChange({
                        shadowOpacity: Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100,
                      } as Partial<CanvasLayer>)
                    }
                    className="w-full text-xs font-bold text-slate-800 bg-transparent outline-none"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Offset X</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={shadowOffsetX}
                    onChange={(e) =>
                      onChange({ shadowOffsetX: Number(e.target.value) || 0 } as Partial<CanvasLayer>)
                    }
                    className="w-full text-xs font-bold text-slate-800 bg-transparent outline-none"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Offset Y</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={shadowOffsetY}
                    onChange={(e) =>
                      onChange({ shadowOffsetY: Number(e.target.value) || 0 } as Partial<CanvasLayer>)
                    }
                    className="w-full text-xs font-bold text-slate-800 bg-transparent outline-none"
                  />
                </div>
              </div>

              <ColorPickerSection
                label="Shadow Color"
                value={shadowColor === 'transparent' ? '#000000' : shadowColor}
                onChange={(color) => onChange({ shadowColor: color } as Partial<CanvasLayer>)}
                defaultValue="#000000"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
