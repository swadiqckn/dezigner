'use client';

import React, { useEffect, useState } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { X, Keyboard, Search } from 'lucide-react';

export default function KeyboardShortcutsModal() {
  const { isShortcutsModalOpen, setIsShortcutsModalOpen } = useEditorStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isShortcutsModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsShortcutsModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isShortcutsModalOpen, setIsShortcutsModalOpen]);

  if (!isShortcutsModalOpen) return null;

  const shortcuts = [
    { key: 'Ctrl + Z / ⌘Z', desc: 'Undo last canvas action' },
    { key: 'Ctrl + Y / ⌘⇧Z', desc: 'Redo previously undone action' },
    { key: 'Ctrl + C / ⌘C', desc: 'Copy selected canvas layer(s)' },
    { key: 'Ctrl + X / ⌘X', desc: 'Cut selected canvas layer(s)' },
    { key: 'Ctrl + V / ⌘V', desc: 'Paste copied layer(s) with offset' },
    { key: 'Ctrl + Shift + V', desc: 'Paste style only onto selected layer(s)' },
    { key: 'Ctrl + D / J', desc: 'Duplicate selected layer(s)' },
    { key: 'Ctrl + S / ⌘S', desc: 'Save project in this browser' },
    { key: 'Ctrl + E / ⌘E', desc: 'Open export' },
    { key: 'Shift + H', desc: 'Hide / show selected layer(s)' },
    { key: 'Ctrl + G / ⌘G', desc: 'Group selected layers' },
    { key: 'Ctrl + Shift + G', desc: 'Ungroup selected group' },
    { key: 'Ctrl + Alt + M / ⌘⌥M', desc: 'Clip image to vector shape / release clip' },
    { key: 'Ctrl + ] / ⌘]', desc: 'Bring layer forward' },
    { key: 'Ctrl + [ / ⌘[', desc: 'Send layer backward' },
    { key: 'Ctrl + Shift + ] / ⌘}', desc: 'Bring layer to front' },
    { key: 'Ctrl + Shift + [ / ⌘{', desc: 'Send layer to back' },
    { key: 'Ctrl + L / ⌘L', desc: 'Lock / unlock selected layer(s)' },
    { key: 'Ctrl + ; / ⌘;', desc: 'Toggle smart alignment guides' },
    { key: "Ctrl + ' / ⌘'", desc: 'Toggle canvas grid' },
    { key: 'Ctrl + R / ⌘R', desc: 'Toggle canvas rulers' },
    { key: 'Ctrl + + / - / 1', desc: 'Zoom in / zoom out / 100%' },
    { key: 'Ctrl + 0 / ⌘0', desc: 'Fit poster to screen' },
    { key: 'R / O / L', desc: 'Draw a rectangle / circle / line' },
    { key: '?', desc: 'Show this list' },
    { key: 'Ctrl + A / Esc', desc: 'Select all / Deselect all' },
    { key: 'Delete / Backspace', desc: 'Delete selected layer (if not protected)' },
    { key: 'Arrow / Shift + Arrow', desc: 'Nudge selected layer 1px / 10px' },
    { key: 'Space + Drag / Middle Mouse', desc: 'Pan canvas workspace smoothly' },
    { key: 'Ctrl + Mouse Wheel', desc: 'Zoom in and out dynamically' },
    { key: 'Double Click on Text', desc: 'Edit text content directly inline' },
    { key: 'Shift + Click', desc: 'Multi-select multiple layers' },
  ];

  const q = query.trim().toLowerCase();
  const visible = q ? shortcuts.filter((sc) => `${sc.key} ${sc.desc}`.toLowerCase().includes(q)) : shortcuts;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsShortcutsModalOpen(false)}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Keyboard Shortcuts</h3>
              <p className="text-[11px] text-slate-500">Fast workflow shortcuts</p>
            </div>
          </div>
          <button
            onClick={() => setIsShortcutsModalOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-purple-400">
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shortcuts"
              className="flex-1 bg-transparent text-xs outline-none text-slate-800"
            />
          </label>
        </div>

        <div className="p-5 space-y-2 max-h-[60vh] overflow-y-auto">
          {visible.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No shortcut matches “{query}”.</p>}
          {visible.map((sc) => (
            <div
              key={sc.key}
              className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
            >
              <span className="text-slate-600">{sc.desc}</span>
              <kbd className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-mono font-bold text-slate-800 shadow-xs">
                {sc.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
