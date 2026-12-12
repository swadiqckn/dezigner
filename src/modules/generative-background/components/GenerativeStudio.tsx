'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { selectGeneratorConfig, useGenerativeStore } from '../store/useGenerativeStore';
import { generateBackgroundSvg } from '../engines';
import {
  applyGeneratedBackgroundToEditor,
  downloadGeneratedSvg,
} from '../integration/editorBridge';
import GeneratorSelector from './GeneratorSelector';
import ControlPanel from './ControlPanel';
import PresetGallery from './PresetGallery';
import ColorControls from './ColorControls';
import CompositionControls from './CompositionControls';
import LivePreview from './LivePreview';
import VariationGallery from './VariationGallery';
import {
  X,
  Sparkles,
  Shuffle,
  Layers,
  Check,
  Download,
  SlidersHorizontal,
  Bookmark,
  Palette,
  LayoutTemplate,
} from 'lucide-react';

type StudioTab = 'controls' | 'presets' | 'colors' | 'composition';

export default function GenerativeStudio() {
  const isOpen = useEditorStore((s) => s.isGenerativeStudioOpen);
  const setIsOpen = useEditorStore((s) => s.setIsGenerativeStudioOpen);
  const docWidth = useEditorStore((s) => s.width);
  const docHeight = useEditorStore((s) => s.height);
  const docTitle = useEditorStore((s) => s.title);
  const selectedLayerIds = useEditorStore((s) => s.selectedLayerIds);
  const layers = useEditorStore((s) => s.layers);

  const canFillSelected = useMemo(() => {
    if (selectedLayerIds.length === 0) return false;
    return selectedLayerIds.some((id) => {
      const l = layers.find((item) => item.id === id);
      return l && l.type !== 'image' && l.type !== 'group';
    });
  }, [selectedLayerIds, layers]);

  const genState = useGenerativeStore();
  const [activeTab, setActiveTab] = useState<StudioTab>('controls');

  // Sync studio dimensions with current Dezigner document whenever opened or resized
  useEffect(() => {
    if (isOpen) {
      genState.syncDimensions(docWidth, docHeight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, docWidth, docHeight]);

  // Escape closes; R randomizes (outside text fields).
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        return;
      }
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        useGenerativeStore.getState().randomize();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setIsOpen]);

  const result = useMemo(
    () => generateBackgroundSvg(selectGeneratorConfig(genState)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [genState.engine, genState.seed, genState.width, genState.height, genState.color, genState.composition, genState.parameters]
  );

  if (!isOpen) return null;

  const handleApply = (mode: 'replace' | 'layer' | 'fill') => {
    applyGeneratedBackgroundToEditor(
      result.svg,
      result.width,
      result.height,
      result.background,
      genState.engine,
      genState.seed,
      mode
    );
    setIsOpen(false);
  };

  const handleExportSvg = () => {
    const safeTitle = (docTitle || 'poster').toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    downloadGeneratedSvg(result.svg, `${safeTitle}-${genState.engine}-${genState.seed}`);
  };

  const TABS: Array<{ id: StudioTab; label: string; icon: React.ElementType }> = [
    { id: 'controls', label: 'Style', icon: SlidersHorizontal },
    { id: 'presets', label: 'Presets', icon: Bookmark },
    { id: 'colors', label: 'Colours', icon: Palette },
    { id: 'composition', label: 'Layout', icon: LayoutTemplate },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-2 md:p-5">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[92vh] max-h-[820px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-4 md:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-bold text-slate-900 leading-tight">
                Generative Background Studio
              </h2>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Pick a style, a palette and where your text goes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportSvg}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors"
              title="Download raw SVG file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export SVG</span>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              title="Close Studio (Cancel)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Workspace Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Controls Column */}
          <div className="w-full md:w-[400px] border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0 max-h-[42vh] md:max-h-none bg-white">
            {/* Engine Selector */}
            <div className="p-3 border-b border-slate-100 shrink-0">
              <GeneratorSelector />
            </div>

            {/* Sub-tabs */}
            <div className="px-3 pt-2.5 pb-2 border-b border-slate-100 grid grid-cols-4 gap-1 shrink-0">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                      active
                        ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-200'
                        : 'text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Panel Content */}
            <div className="flex-1 overflow-y-auto p-3.5">
              {activeTab === 'controls' && <ControlPanel />}
              {activeTab === 'presets' && <PresetGallery />}
              {activeTab === 'colors' && <ColorControls />}
              {activeTab === 'composition' && <CompositionControls />}
            </div>
          </div>

          {/* Right Preview & Variations Column */}
          <div className="flex-1 min-h-0 flex flex-col p-3 md:p-4 gap-3 bg-slate-50/70 overflow-y-auto">
            <LivePreview result={result} composition={genState.composition} />
            <VariationGallery />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 md:px-6 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={genState.randomize}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5 text-purple-600" />
              <span>Randomize</span>
              <kbd className="hidden md:inline text-[10px] font-mono px-1 rounded bg-white border border-slate-200 text-slate-500">R</kbd>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
          </div>

          <div className="flex items-center gap-2">
            {canFillSelected && (
              <button
                type="button"
                onClick={() => handleApply('fill')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
                title="Apply generated background as fill for the selected element or text"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Fill Selected</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleApply('layer')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-50 dark:bg-purple-900/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-200 border border-purple-200 dark:border-purple-700 transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Add as Layer</span>
            </button>
            <button
              type="button"
              onClick={() => handleApply('replace')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-sm transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Replace Background</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
