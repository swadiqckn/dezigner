'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { CANVAS_PRESETS } from '@/constants/canvasPresets';
import { saveProjectToCache } from '@/utils/projectCache';
import { parseSvgToLayers, renderPdfToImages } from '@/utils/svgPdfImport';
import { NewLayerInput } from '@/types/editor';
import CreateNewModal from './modals/CreateNewModal';
import { useThemeMode } from '@/components/ThemeAndPwaProvider';
import {
  Undo2,
  Redo2,
  Download,
  Eye,
  Building2,
  Keyboard,
  Sparkles,
  ChevronDown,
  MoreVertical,
  ArrowRightLeft,
  Maximize2,
  Save,
  FolderOpen,
  Braces,
  Check,
  FilePlus2,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

export default function EditorHeader() {
  const {
    title,
    setTitle,
    presetName,
    width,
    height,
    setCanvasSize,
    undo,
    redo,
    undoStack,
    redoStack,
    setIsExportModalOpen,
    setIsPreviewModalOpen,
    setIsErpModalOpen,
    setIsShortcutsModalOpen,
    setIsBulkModalOpen,
    erpMeta,
    getWorkFile,
    loadWorkFile,
    createNewProject,
    addLayer,
    bulkActiveIndex,
    saveBulkOverride,
  } = useEditorStore();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [sizeDropdownOpen, setSizeDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customW, setCustomW] = useState(width);
  const [customH, setCustomH] = useState(height);
  const [justSaved, setJustSaved] = useState(false);
  const [isCreateNewOpen, setIsCreateNewOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    kind: 'svg' | 'pdf';
    title: string;
    width: number;
    height: number;
    layers: NewLayerInput[];
  } | null>(null);
  const { mode: themeMode, cycleMode: cycleThemeMode } = useThemeMode();
  const ThemeIcon = themeMode === 'dark' ? Moon : themeMode === 'light' ? Sun : Monitor;
  const themeLabel =
    themeMode === 'system' ? 'Theme: System (Auto)' : themeMode === 'dark' ? 'Theme: Dark' : 'Theme: Light';
  const workFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveToCache = async () => {
    if (bulkActiveIndex !== null) {
      saveBulkOverride(bulkActiveIndex);
    } else {
      const data = getWorkFile();
      await saveProjectToCache(data);
    }
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  // Ctrl/⌘+S anywhere in the editor saves through the same path as the button.
  const saveRef = useRef(handleSaveToCache);
  useEffect(() => {
    saveRef.current = handleSaveToCache;
  });
  useEffect(() => {
    const onSave = () => void saveRef.current();
    window.addEventListener('dezigner:save', onSave);
    return () => window.removeEventListener('dezigner:save', onSave);
  }, []);

  const handleOpenWorkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.svg')) {
      try {
        const text = await file.text();
        const parsed = parseSvgToLayers(text, file.name);
        setPendingImport({
          kind: 'svg',
          title: parsed.title,
          width: parsed.width,
          height: parsed.height,
          layers: parsed.layers,
        });
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Failed to parse SVG file.');
      }
      return;
    }

    if (lower.endsWith('.pdf')) {
      try {
        const parsed = await renderPdfToImages(file);
        const pdfLayers: NewLayerInput[] = parsed.pages.flatMap((page, idx) =>
          page.layers.map((layer) => ({
            ...layer,
            x: layer.x + idx * 24,
            y: layer.y + idx * 24,
          }))
        );
        setPendingImport({
          kind: 'pdf',
          title: parsed.title,
          width: parsed.width,
          height: parsed.height,
          layers: pdfLayers,
        });
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Failed to render PDF file.');
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed && Array.isArray(parsed.layers)) {
          loadWorkFile(parsed);
        } else {
          alert('Invalid work file format.');
        }
      } catch {
        alert('Could not read work file. Make sure it is a valid .dezign or .json file.');
      }
    };
    reader.readAsText(file);
  };

  const applyPendingImport = (mode: 'new' | 'current') => {
    if (!pendingImport) return;
    if (mode === 'new') {
      createNewProject({
        title: pendingImport.title,
        width: pendingImport.width,
        height: pendingImport.height,
        background: { type: 'solid', color: '#FFFFFF' },
      });
      pendingImport.layers.forEach((layer) => addLayer(layer));
    } else {
      const scale = Math.min(
        1,
        (width * 0.85) / Math.max(1, pendingImport.width),
        (height * 0.85) / Math.max(1, pendingImport.height)
      );
      const offsetX = Math.round((width - pendingImport.width * scale) / 2);
      const offsetY = Math.round((height - pendingImport.height * scale) / 2);
      pendingImport.layers.forEach((layer) => {
        addLayer({
          ...layer,
          x: Math.round(offsetX + layer.x * scale),
          y: Math.round(offsetY + layer.y * scale),
          width: Math.max(8, Math.round(layer.width * scale)),
          height: Math.max(8, Math.round((layer.height ?? 100) * scale)),
        } as NewLayerInput);
      });
    }
    setPendingImport(null);
  };

  useEffect(() => {
    setCustomW(width);
    setCustomH(height);
  }, [width, height, sizeDropdownOpen]);

  return (
    <header className="h-14 md:h-16 w-full bg-white border-b border-slate-200 px-3 md:px-4 flex items-center justify-between select-none shrink-0 z-30">
      {/* Left: Brand + Project Title + Undo/Redo */}
      <div className="flex items-center gap-2 md:gap-4">
        {/* Logo & App Name */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-gradient-to-tr from-purple-700 to-indigo-500 flex items-center justify-center text-white shadow-sm shrink-0">
            <Sparkles className="w-4 h-4 md:w-5 md:h-5" />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-xs md:text-sm tracking-tight text-slate-900">
                Dezigner
              </span>
              <span className="text-[8px] md:text-[9px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700 px-1 py-0.5 rounded">
                PRO
              </span>
            </div>
          </div>
        </div>

        {/* Project Title (Desktop editable, truncated on mobile) */}
        <div className="hidden lg:flex items-center">
          <div className="h-6 w-[1px] bg-slate-200 mx-2" />
          {isEditingTitle ? (
            <input
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setIsEditingTitle(false);
              }}
              className="text-xs font-semibold text-slate-800 bg-slate-100 border border-purple-500 rounded-lg px-2.5 py-1 outline-none w-56"
            />
          ) : (
            <button
              onClick={() => setIsEditingTitle(true)}
              className="text-xs font-semibold text-slate-700 hover:text-purple-700 hover:bg-slate-50 border border-transparent hover:border-slate-200 rounded-lg px-2 py-1 transition-all max-w-[180px] truncate"
              title="Click to rename project"
            >
              {title || 'Untitled Poster'}
            </button>
          )}

          {erpMeta?.tenantName && (
            <span className="ml-2 text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
              {erpMeta.tenantName}
            </span>
          )}
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 ml-1">
          <button
            onClick={undo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Middle: Canvas Dimensions Switcher */}
      <div className="relative">
        <button
          onClick={() => setSizeDropdownOpen(!sizeDropdownOpen)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition-colors"
        >
          <span className="truncate max-w-[100px] sm:max-w-none">{presetName}</span>
          <span className="hidden sm:inline text-[11px] text-slate-400 font-mono">
            ({width} × {height})
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        {sizeDropdownOpen && (
          <div className="absolute top-full mt-1.5 left-1/2 -translate-x-1/2 w-72 md:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
            {/* Custom Canvas Size Inputs */}
            <div className="p-2.5 bg-slate-50/90 rounded-xl border border-slate-200 mb-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700 flex items-center gap-1">
                  <Maximize2 className="w-3 h-3 text-purple-600" />
                  Custom Dimensions
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const temp = customW;
                    setCustomW(customH);
                    setCustomH(temp);
                  }}
                  className="p-1 text-slate-400 hover:text-purple-600 hover:bg-white rounded transition-colors"
                  title="Swap Width and Height (Flip Orientation)"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 mb-2.5">
                <div className="flex-1">
                  <span className="text-[9px] text-slate-500 font-medium block mb-0.5">Width (px)</span>
                  <input
                    type="number"
                    min={100}
                    max={10000}
                    value={customW}
                    onChange={(e) => setCustomW(Math.max(10, Number(e.target.value) || 0))}
                    className="w-full text-xs font-semibold text-slate-900 px-2 py-1.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-600"
                  />
                </div>
                <span className="text-slate-400 text-xs mt-3.5">×</span>
                <div className="flex-1">
                  <span className="text-[9px] text-slate-500 font-medium block mb-0.5">Height (px)</span>
                  <input
                    type="number"
                    min={100}
                    max={10000}
                    value={customH}
                    onChange={(e) => setCustomH(Math.max(10, Number(e.target.value) || 0))}
                    className="w-full text-xs font-semibold text-slate-900 px-2 py-1.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-600"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (customW > 0 && customH > 0) {
                    setCanvasSize(customW, customH, `Custom (${customW} × ${customH})`);
                    setSizeDropdownOpen(false);
                  }
                }}
                className="w-full py-1.5 bg-purple-600 hover:bg-purple-700 active:scale-[0.99] text-white text-xs font-bold rounded-lg shadow-xs transition-all flex items-center justify-center gap-1"
              >
                Apply Custom Size
              </button>
            </div>

            {/* Predefined Templates Section */}
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 flex items-center justify-between">
              <span>Standard Templates</span>
              <span className="text-[9px] text-slate-400">Presets</span>
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
              {CANVAS_PRESETS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => {
                    setCanvasSize(p.width, p.height, p.name);
                    setSizeDropdownOpen(false);
                  }}
                  className={`w-full text-left p-2 rounded-xl text-xs flex flex-col transition-colors ${
                    presetName === p.name ? 'bg-purple-50 text-purple-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{p.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {p.width}×{p.height}
                    </span>
                  </div>
                  {p.description && (
                    <span className="text-[9px] text-slate-400 mt-0.5">
                      {p.description}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 md:gap-2.5">
        <input
          ref={workFileInputRef}
          type="file"
          accept=".dezign,.json,.svg,.pdf"
          className="hidden"
          onChange={handleOpenWorkFile}
        />

        {/* Desktop Work File Controls */}
        <div className="hidden md:flex items-center gap-1 border-r border-slate-200 pr-2">
          <button
            onClick={() => setIsCreateNewOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors"
            title="Create New Poster"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-purple-600" />
            <span>New</span>
          </button>
          <button
            onClick={() => workFileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors"
            title="Open Work File (.dezign)"
          >
            <FolderOpen className="w-3.5 h-3.5 text-purple-600" />
            <span>Open</span>
          </button>
          <button
            onClick={handleSaveToCache}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              justSaved
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Save project in browser cache (restores on refresh)"
          >
            {justSaved ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Save className="w-3.5 h-3.5 text-purple-600" />
            )}
            <span>{justSaved ? 'Saved!' : 'Save'}</span>
          </button>
        </div>

        {/* Desktop Preview */}
        <button
          onClick={() => setIsPreviewModalOpen(true)}
          className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
        >
          <Eye className="w-4 h-4" />
          <span>Preview</span>
        </button>

        {/* Mobile More Menu Toggle */}
        <div className="relative md:hidden">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {mobileMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  workFileInputRef.current?.click();
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <FolderOpen className="w-4 h-4 text-purple-600" />
                <span>Open Work File</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleSaveToCache();
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Save className="w-4 h-4 text-purple-600" />
                <span>Save to Cache</span>
              </button>
              <div className="h-[1px] bg-slate-100 my-1" />
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsBulkModalOpen(true);
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-indigo-700 hover:bg-indigo-50 flex items-center gap-2"
              >
                <Braces className="w-4 h-4 text-indigo-600" />
                <span>Bulk Generate</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsPreviewModalOpen(true);
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Eye className="w-4 h-4 text-slate-500" />
                <span>Preview Mockup</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsErpModalOpen(true);
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-indigo-700 hover:bg-indigo-50 flex items-center gap-2"
              >
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>ERP Connect Hub</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  cycleThemeMode();
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <ThemeIcon className="w-4 h-4 text-purple-600" />
                <span>{themeLabel}</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsShortcutsModalOpen(true);
                }}
                className="w-full text-left p-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Keyboard className="w-4 h-4 text-slate-500" />
                <span>Shortcuts</span>
              </button>
            </div>
          )}
        </div>

        {/* High-Res Export Download Button */}
        <button
          onClick={() => setIsExportModalOpen(true)}
          className="flex items-center gap-1 md:gap-1.5 px-3 md:px-4 py-1.5 md:py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 transition-all active:scale-95 shrink-0"
        >
          <Download className="w-3.5 h-3.5 md:w-4 md:h-4" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>
      {/* Create New Project Modal */}
      <CreateNewModal isOpen={isCreateNewOpen} onClose={() => setIsCreateNewOpen(false)} />

      {/* SVG / PDF Import Choice Modal */}
      {pendingImport && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Open {pendingImport.kind.toUpperCase()} File
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                <span className="font-semibold text-slate-700">{pendingImport.title}</span> (
                {pendingImport.width} × {pendingImport.height}px, {pendingImport.layers.length}{' '}
                {pendingImport.layers.length === 1 ? 'layer' : 'layers'})
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => applyPendingImport('new')}
                className="w-full text-left px-4 py-3 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900 transition-colors"
              >
                <div className="text-xs font-bold">Open as New Document</div>
                <div className="text-[11px] text-purple-700">
                  Creates a fresh {pendingImport.width}×{pendingImport.height}px project with these layers.
                </div>
              </button>
              <button
                onClick={() => applyPendingImport('current')}
                className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 transition-colors"
              >
                <div className="text-xs font-bold">Import into Current Project</div>
                <div className="text-[11px] text-slate-500">
                  Adds the imported layers onto your active canvas.
                </div>
              </button>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setPendingImport(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
