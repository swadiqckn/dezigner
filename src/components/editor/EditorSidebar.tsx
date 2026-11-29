'use client';

import React, { useState } from 'react';
import { useEditorStore, SidebarTab } from '@/store/useEditorStore';
import ElementsPanel from './sidebar-panels/ElementsPanel';
import TextPanel from './sidebar-panels/TextPanel';
import UploadsPanel from './sidebar-panels/UploadsPanel';
import BackgroundPanel from './sidebar-panels/BackgroundPanel';
import LayersPanel from './sidebar-panels/LayersPanel';
import { useThemeMode } from '@/components/ThemeAndPwaProvider';
import {
  Shapes,
  Type,
  UploadCloud,
  Palette,
  Layers,
  ChevronLeft,
  Keyboard,
  Sun,
  Moon,
  Monitor,
  Building2,
  FilePlus2,
} from 'lucide-react';

interface TabItem {
  id: SidebarTab;
  label: string;
  icon: React.ElementType;
  badge?: string;
}

export const SIDEBAR_TABS: TabItem[] = [
  { id: 'text', label: 'Text', icon: Type },
  { id: 'elements', label: 'Elements', icon: Shapes },
  { id: 'uploads', label: 'Uploads', icon: UploadCloud },
  { id: 'background', label: 'Background', icon: Palette },
  { id: 'layers', label: 'Layers', icon: Layers },
];

export default function EditorSidebar() {
  const { activeTab, setActiveTab, setIsShortcutsModalOpen, setIsErpModalOpen, setIsCreateNewModalOpen } = useEditorStore();
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const { mode: themeMode, cycleMode: cycleThemeMode } = useThemeMode();
  const ThemeIcon = themeMode === 'dark' ? Moon : themeMode === 'light' ? Sun : Monitor;
  const themeLabel =
    themeMode === 'system' ? 'Theme: System (Auto)' : themeMode === 'dark' ? 'Theme: Dark' : 'Theme: Light';

  const handleTabClick = (tabId: SidebarTab) => {
    if (activeTab === tabId && isDrawerOpen) {
      setIsDrawerOpen(false);
    } else {
      setActiveTab(tabId);
      setIsDrawerOpen(true);
    }
  };

  return (
    <aside className="hidden md:flex h-full border-r border-slate-200 select-none z-10 shrink-0">
      {/* Mini Icon Strip (Desktop) */}
      <div className="w-14 bg-white border-r border-slate-200 flex flex-col items-center py-3 space-y-2 shrink-0">
        {SIDEBAR_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id && isDrawerOpen;

          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              title={tab.label}
              aria-label={tab.label}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all relative ${
                isActive
                  ? 'bg-purple-50 text-purple-700 font-bold shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-purple-600' : 'text-slate-500'}`} />

              {tab.badge && (
                <span className="absolute -top-0.5 -right-0.5 text-[7px] bg-purple-600 text-white font-extrabold px-1 rounded-full leading-tight">
                  {tab.badge}
                </span>
              )}

              {isActive && (
                <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-purple-600 rounded-r-md" />
              )}
            </button>
          );
        })}

        {/* New Project & Sample Design Files Button (after Layers) */}
        <button
          type="button"
          onClick={() => setIsCreateNewModalOpen(true)}
          title="New Project & Sample Design Files"
          aria-label="New Project & Sample Design Files"
          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-purple-700 hover:bg-purple-50 transition-colors"
        >
          <FilePlus2 className="w-5 h-5" />
        </button>

        {/* Bottom Utility Icons: Theme Mode & Keyboard Shortcuts */}
        <div className="mt-auto pt-2 border-t border-slate-200 flex flex-col items-center space-y-2 w-full">
          <button
            type="button"
            onClick={cycleThemeMode}
            title={`${themeLabel} — click to switch`}
            aria-label={themeLabel}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <ThemeIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIsShortcutsModalOpen(true)}
            title="Keyboard Shortcuts"
            aria-label="Keyboard Shortcuts"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <Keyboard className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIsErpModalOpen(true)}
            title="ERP Integration"
            aria-label="ERP Integration"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-indigo-600 hover:bg-indigo-50 transition-colors relative"
          >
            <Building2 className="w-5 h-5" />
            <span className="absolute -top-0.5 -right-0.5 text-[7px] bg-indigo-600 text-white font-extrabold px-1 rounded-full leading-tight">
              API
            </span>
          </button>
        </div>
      </div>

      {/* Expanded Sidebar Panel Drawer */}
      {isDrawerOpen && (
        <div className="w-80 h-full bg-white p-4 flex flex-col shrink-0 relative border-r border-slate-100">
          <button
            onClick={() => setIsDrawerOpen(false)}
            title="Collapse Sidebar Drawer"
            className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 z-10 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {activeTab === 'text' && <TextPanel />}
          {activeTab === 'elements' && <ElementsPanel />}
          {activeTab === 'uploads' && <UploadsPanel />}
          {activeTab === 'background' && <BackgroundPanel />}
          {activeTab === 'layers' && <LayersPanel />}
        </div>
      )}
    </aside>
  );
}
