'use client';

import React, { useState, useEffect } from 'react';
import Konva from 'konva';
import { useEditorStore } from '@/store/useEditorStore';
import { CanvasLayer, TextLayer } from '@/types/editor';
import CanvasProperties from './CanvasProperties';
import TransformLayoutSection from './TransformLayoutSection';
import PaintAppearanceSection from './PaintAppearanceSection';
import TextProperties from './TextProperties';
import TemplateLayerSection from './TemplateLayerSection';
import BulkEditorPanel from './BulkEditorPanel';
import {
  SlidersHorizontal,
  Paintbrush,
  Type,
  Braces,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';

type DesktopRailTab = 'transform' | 'paint' | 'text' | 'template' | 'bulk';

interface PropertiesPanelProps {
  stage?: Konva.Stage | null;
}

export default function PropertiesPanel({ stage = null }: PropertiesPanelProps) {
  const {
    layers,
    selectedLayerIds,
    updateLayer,
    clearSelection,
    isBulkModalOpen,
    setIsBulkModalOpen,
  } = useEditorStore();
  const [activeRail, setActiveRail] = useState<DesktopRailTab>('transform');
  const [canvasTab, setCanvasTab] = useState<'canvas' | 'bulk'>('canvas');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedLayers = layers.filter((l) => selectedLayerIds.includes(l.id));
  const primaryLayer = selectedLayers[0];

  // Sync store bulk flag to right sidebar on desktop
  useEffect(() => {
    if (isBulkModalOpen) {
      setActiveRail('bulk');
      setCanvasTab('bulk');
      setIsDrawerOpen(true);
      setIsBulkModalOpen(false);
    }
  }, [isBulkModalOpen, setIsBulkModalOpen]);

  // Ensure activeRail is valid for the newly selected layer type
  useEffect(() => {
    if (!primaryLayer) return;
    if (activeRail === 'text' && primaryLayer.type !== 'text') {
      setActiveRail('transform');
    } else if (
      activeRail === 'template' &&
      primaryLayer.type !== 'text' &&
      primaryLayer.type !== 'image'
    ) {
      setActiveRail('transform');
    }
  }, [primaryLayer?.id, primaryLayer?.type, activeRail]);

  const drawerWidthClass = isExpanded ? 'w-[540px]' : 'w-80';

  if (selectedLayers.length === 0) {
    return (
      <div className="flex h-full border-l border-slate-200 bg-white select-none">
        {isDrawerOpen && (
          <div className={`${drawerWidthClass} h-full flex flex-col border-r border-slate-100 overflow-hidden transition-all duration-200`}>
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="text-xs font-extrabold text-slate-900">
                {canvasTab === 'bulk' ? 'Bulk Generator (CSV / Excel)' : 'Canvas Settings'}
              </div>
              <div className="flex items-center gap-1">
                {canvasTab === 'bulk' && (
                  <button
                    type="button"
                    onClick={() => setIsExpanded((e) => !e)}
                    title={isExpanded ? 'Minimize Panel' : 'Expand Panel'}
                    className="p-1 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-50 transition-colors"
                  >
                    {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  title="Collapse Panel"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {canvasTab === 'bulk' ? (
                <BulkEditorPanel stage={stage} />
              ) : (
                <CanvasProperties />
              )}
            </div>
          </div>
        )}

        {/* Right Icon Rail (Top section: Canvas + Bulk Editor) */}
        <div className="w-14 bg-white flex flex-col items-center py-3 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (canvasTab === 'canvas' && isDrawerOpen) {
                setIsDrawerOpen(false);
              } else {
                setCanvasTab('canvas');
                setIsDrawerOpen(true);
              }
            }}
            title="Canvas Settings"
            aria-label="Canvas Settings"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all relative ${
              canvasTab === 'canvas' && isDrawerOpen
                ? 'bg-purple-50 text-purple-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-5 h-5" />
            {canvasTab === 'canvas' && isDrawerOpen && (
              <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-purple-600 rounded-l-md" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (canvasTab === 'bulk' && isDrawerOpen) {
                setIsDrawerOpen(false);
              } else {
                setCanvasTab('bulk');
                setIsDrawerOpen(true);
              }
            }}
            title="Bulk Generator (CSV / Excel)"
            aria-label="Bulk Generator (CSV / Excel)"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all relative ${
              canvasTab === 'bulk' && isDrawerOpen
                ? 'bg-indigo-50 text-indigo-700 shadow-xs'
                : 'text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" />
            {canvasTab === 'bulk' && isDrawerOpen && (
              <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-indigo-600 rounded-l-md" />
            )}
          </button>
        </div>
      </div>
    );
  }

  const handleLayerChange = (updates: Partial<CanvasLayer>) => {
    if (!primaryLayer) return;
    updateLayer(primaryLayer.id, updates, true);
  };

  const railItems: { id: DesktopRailTab; label: string; icon: React.ElementType }[] = [
    { id: 'transform', label: 'Transform & Layout', icon: SlidersHorizontal },
    { id: 'paint', label: 'Fill, Border & Shadow', icon: Paintbrush },
    ...(primaryLayer.type === 'text'
      ? [{ id: 'text' as const, label: 'Text & Typography', icon: Type }]
      : []),
    ...(primaryLayer.type === 'text' || primaryLayer.type === 'image'
      ? [{ id: 'template' as const, label: 'Template Variable', icon: Braces }]
      : []),
    { id: 'bulk', label: 'Bulk Generator (CSV / Excel)', icon: FileSpreadsheet },
  ];

  const activeTitle =
    railItems.find((r) => r.id === activeRail)?.label || 'Properties';

  return (
    <div className="flex h-full border-l border-slate-200 bg-white select-none">
      {/* Properties Drawer Content */}
      {isDrawerOpen && (
        <div className={`${drawerWidthClass} h-full flex flex-col border-r border-slate-100 overflow-hidden transition-all duration-200`}>
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {activeRail === 'bulk'
                  ? 'Bulk Generator (CSV / Excel)'
                  : selectedLayers.length > 1
                  ? `${selectedLayers.length} Layers Selected`
                  : primaryLayer.name}
              </div>
              <div className="text-[10px] text-slate-400 font-medium">{activeTitle}</div>
            </div>
            <div className="flex items-center gap-1">
              {activeRail === 'bulk' && (
                <button
                  type="button"
                  onClick={() => setIsExpanded((e) => !e)}
                  title={isExpanded ? 'Minimize Panel' : 'Expand Panel'}
                  className="p-1 text-slate-400 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors"
                >
                  {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => clearSelection()}
                title="Deselect"
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {activeRail === 'transform' && (
              <TransformLayoutSection layer={primaryLayer} onChange={handleLayerChange} />
            )}
            {activeRail === 'paint' && (
              <PaintAppearanceSection layer={primaryLayer} onChange={handleLayerChange} />
            )}
            {activeRail === 'text' && primaryLayer.type === 'text' && (
              <TextProperties
                layer={primaryLayer as TextLayer}
                onChange={(u) => handleLayerChange(u)}
              />
            )}
            {activeRail === 'template' &&
              (primaryLayer.type === 'text' || primaryLayer.type === 'image') && (
                <TemplateLayerSection layer={primaryLayer} />
              )}
            {activeRail === 'bulk' && <BulkEditorPanel stage={stage} />}
          </div>
        </div>
      )}

      {/* Right Icon Rail (All items in top section, tooltip-only) */}
      <div className="w-14 bg-white flex flex-col items-center py-3 space-y-2 shrink-0">
        {railItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRail === item.id && isDrawerOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (activeRail === item.id && isDrawerOpen) {
                  setIsDrawerOpen(false);
                } else {
                  setActiveRail(item.id);
                  setIsDrawerOpen(true);
                }
              }}
              title={item.label}
              aria-label={item.label}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all relative ${
                isActive
                  ? 'bg-purple-50 text-purple-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-purple-600' : 'text-slate-500'}`} />
              {isActive && (
                <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-purple-600 rounded-l-md" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
