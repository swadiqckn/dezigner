'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Stage, Layer, Group, Rect, Transformer, Line, Circle, Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import { useEditorStore } from '@/store/useEditorStore';
import { CanvasLayerItem } from './CanvasLayerItem';
import { CanvasLayer, TextLayer, GroupLayer } from '@/types/editor';
import { getVisualBounds } from '@/utils/transformUtils';
import { SHAPE_PRESETS } from '@/constants/elements';
import { shapeAtPoint, shapeFromDrag } from '@/utils/drawShape';

interface KonvaStageProps {
  onStageReady?: (stage: Konva.Stage | null) => void;
  /** The hand tool is held: a shape tool must not draw */
  panning?: boolean;
}

const nothing = () => {};

const DRAW_KEYS: Record<string, string> = { r: 'rect-flat', o: 'circle-flat', l: 'divider-line' };

interface AlignmentLine {
  orientation: 'vertical' | 'horizontal';
  position: number;
}

function BackgroundImageNode({
  src,
  fallbackColor,
  width,
  height,
}: {
  src: string;
  fallbackColor: string;
  width: number;
  height: number;
}) {
  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      if (!cancelled) setImageObj(img);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!imageObj) {
    return (
      <Rect
        name="canvas-background-node"
        x={0}
        y={0}
        width={width}
        height={height}
        fill={fallbackColor || '#FFFFFF'}
      />
    );
  }

  return (
    <KonvaImage
      name="canvas-background-node"
      x={0}
      y={0}
      width={width}
      height={height}
      image={imageObj}
    />
  );
}

export default function KonvaStage({ onStageReady, panning }: KonvaStageProps) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const layerRef = useRef<Konva.Layer | null>(null);
  const trRef = useRef<Konva.Transformer | null>(null);
  const groupDragOriginRef = useRef<{
    groupId: string;
    groupX: number;
    groupY: number;
    children: Record<string, { x: number; y: number }>;
  } | null>(null);

  const {
    width,
    height,
    background,
    layers,
    selectedLayerIds,
    zoom,
    pan,
    showGrid,
    gridSize,
    showGuides,
    setSelectedLayerIds,
    toggleSelection,
    clearSelection,
    updateLayer,
    commitSnapshot,
    deleteSelectedLayers,
    copySelected,
    paste,
    pasteStyle,
    undo,
    redo,
    selectAll,
    drawTool,
    drawColor,
    setDrawTool,
    addLayer,
  } = useEditorStore();

  // Drawing with a shape tool: where the drag began, and the shape so far
  const frameRef = useRef<HTMLDivElement | null>(null);
  const drawFrom = useRef<{ x: number; y: number; clientX: number; clientY: number } | null>(null);
  const [draft, setDraft] = useState<CanvasLayer | null>(null);
  const tool = SHAPE_PRESETS.find((s) => s.id === drawTool);

  const posterPoint = (e: React.PointerEvent) => {
    const box = frameRef.current!.getBoundingClientRect();
    const scale = box.width / width; // the page itself may be zoomed too
    return { x: (e.clientX - box.left) / scale, y: (e.clientY - box.top) / scale };
  };
  const stopDrawing = () => {
    drawFrom.current = null;
    setDraft(null);
  };
  const isClick = (e: React.PointerEvent) =>
    !drawFrom.current || Math.hypot(e.clientX - drawFrom.current.clientX, e.clientY - drawFrom.current.clientY) < 4;

  const startDrawing = (e: React.PointerEvent) => {
    // A second finger means pinching
    if (!e.isPrimary) return stopDrawing();
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawFrom.current = { ...posterPoint(e), clientX: e.clientX, clientY: e.clientY };
  };
  const keepDrawing = (e: React.PointerEvent) => {
    if (!tool || !drawFrom.current || !e.isPrimary || (isClick(e) && !draft)) return;
    const shape = shapeFromDrag(tool, drawColor, drawFrom.current, posterPoint(e), e.shiftKey);
    setDraft({ ...shape, id: 'drawing', visible: true, locked: true, opacity: 1, anchor: 'center' } as CanvasLayer);
  };
  const finishDrawing = (e: React.PointerEvent) => {
    if (!tool || !drawFrom.current || !e.isPrimary) return;
    const shape = isClick(e)
      ? shapeAtPoint(tool, drawColor, drawFrom.current)
      : shapeFromDrag(tool, drawColor, drawFrom.current, posterPoint(e), e.shiftKey);
    stopDrawing();
    setDrawTool(null);
    addLayer(shape as Parameters<typeof addLayer>[0]);
  };

  const [guidelines, setGuidelines] = useState<AlignmentLine[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextPos, setEditingTextPos] = useState<{ x: number; y: number; width: number; height: number; fontSize: number; text: string } | null>(null);

  // Notify parent of stage instance for exports
  useEffect(() => {
    if (onStageReady) {
      onStageReady(stageRef.current);
    }
  }, [onStageReady]);

  // Sync selection to Konva Transformer
  useEffect(() => {
    if (!trRef.current || !layerRef.current) return;

    if (selectedLayerIds.length === 0) {
      trRef.current.nodes([]);
      trRef.current.getLayer()?.batchDraw();
      return;
    }

    const selectedNodes: Konva.Node[] = [];
    selectedLayerIds.forEach((id) => {
      const node = layerRef.current?.findOne(`.${id}`);
      if (node) {
        selectedNodes.push(node);
      }
    });

    const targetLayer = layers.find((l) => selectedLayerIds.includes(l.id));
    if (targetLayer?.locked) {
      // If locked, disable resize & rotate handles
      trRef.current.resizeEnabled(false);
      trRef.current.rotateEnabled(false);
    } else {
      trRef.current.resizeEnabled(true);
      trRef.current.rotateEnabled(true);
    }

    trRef.current.nodes(selectedNodes);
    trRef.current.forceUpdate();
    trRef.current.getLayer()?.batchDraw();
  }, [selectedLayerIds, layers]);

  // Smart Alignment Guides computation
  const getLineGuideStops = useCallback(
    (skipId?: string) => {
      const vertical: number[] = [0, width / 2, width];
      const horizontal: number[] = [0, height / 2, height];

      layers.forEach((l) => {
        if (l.id === skipId || l.visible === false) return;
        const lh = l.height || 50;
        vertical.push(l.x, l.x + l.width / 2, l.x + l.width);
        horizontal.push(l.y, l.y + lh / 2, l.y + lh);
      });

      return { vertical, horizontal };
    },
    [layers, width, height]
  );

  const handleDragMove = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const target = e.target;

      if (!showGuides) return;
      const guideStops = getLineGuideStops(target.id());
      const targetBox = target.getClientRect({ relativeTo: layerRef.current || undefined });

      const SNAP_TOLERANCE = 8;
      const activeLines: AlignmentLine[] = [];

      // Check vertical snap points: left, center, right
      const snapPointsX = [
        { objVal: targetBox.x, guideOffset: 0 },
        { objVal: targetBox.x + targetBox.width / 2, guideOffset: -targetBox.width / 2 },
        { objVal: targetBox.x + targetBox.width, guideOffset: -targetBox.width },
      ];

      for (const pt of snapPointsX) {
        for (const stop of guideStops.vertical) {
          if (Math.abs(pt.objVal - stop) < SNAP_TOLERANCE) {
            const snapDx = stop + pt.guideOffset - targetBox.x;
            target.x(target.x() + snapDx);
            activeLines.push({ orientation: 'vertical', position: stop });
            break;
          }
        }
      }

      // Check horizontal snap points: top, middle, bottom
      const snapPointsY = [
        { objVal: targetBox.y, guideOffset: 0 },
        { objVal: targetBox.y + targetBox.height / 2, guideOffset: -targetBox.height / 2 },
        { objVal: targetBox.y + targetBox.height, guideOffset: -targetBox.height },
      ];

      for (const pt of snapPointsY) {
        for (const stop of guideStops.horizontal) {
          if (Math.abs(pt.objVal - stop) < SNAP_TOLERANCE) {
            const snapDy = stop + pt.guideOffset - targetBox.y;
            target.y(target.y() + snapDy);
            activeLines.push({ orientation: 'horizontal', position: stop });
            break;
          }
        }
      }

      setGuidelines(activeLines);
    },
    [showGuides, getLineGuideStops]
  );

  const handleDragEnd = useCallback(() => {
    groupDragOriginRef.current = null;
    setGuidelines([]);
    commitSnapshot();
  }, [commitSnapshot]);

  // Handle stage click (deselect or multi-select)
  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    // If clicked on empty background, clear selection
    if (e.target === stageRef.current || e.target.hasName('canvas-background-node')) {
      clearSelection();
      setEditingTextId(null);
    }
  };

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept shortcuts when editing text in input or textarea
      const active = document.activeElement as HTMLElement | null;
      if (
        active?.tagName === 'INPUT' ||
        active?.tagName === 'TEXTAREA' ||
        active?.tagName === 'SELECT' ||
        active?.isContentEditable ||
        editingTextId !== null
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
      const store = useEditorStore.getState();

      // While a dialog is open, its own keys win: arrows, Delete or Ctrl+A
      // must not edit the poster hidden behind it.
      if (
        store.isGenerativeStudioOpen ||
        store.isExportModalOpen ||
        store.isPreviewModalOpen ||
        store.isErpModalOpen ||
        store.isShortcutsModalOpen ||
        store.isCreateNewModalOpen ||
        store.isBulkModalOpen
      ) {
        return;
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        window.dispatchEvent(new Event('dezigner:save'));
        return;
      }
      if (cmdOrCtrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedLayerIds.length > 0) store.duplicateSelected();
        return;
      }
      if (cmdOrCtrl && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        store.setIsExportModalOpen(true);
        return;
      }
      if (cmdOrCtrl && e.key === '0') {
        e.preventDefault();
        store.resetZoomPan();
        return;
      }
      if (!cmdOrCtrl && e.key === '?') {
        e.preventDefault();
        store.setIsShortcutsModalOpen(true);
        return;
      }
      if (!cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        selectedLayerIds.forEach((id) => store.toggleVisibility(id));
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !cmdOrCtrl) {
        e.preventDefault();
        deleteSelectedLayers();
      } else if (e.key === 'Escape') {
        if (store.drawTool) {
          stopDrawing();
          store.setDrawTool(null);
        } else clearSelection();
      } else if (!cmdOrCtrl && !e.altKey && !e.shiftKey && DRAW_KEYS[e.key.toLowerCase()]) {
        store.setDrawTool(DRAW_KEYS[e.key.toLowerCase()]);
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelected();
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        copySelected();
        deleteSelectedLayers();
      } else if (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteStyle();
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'v') {
        // left to the browser: its paste event carries the clipboard (see CanvasWorkspace)
      } else if (cmdOrCtrl && e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const selected = layers.filter((l) => selectedLayerIds.includes(l.id));
        const hasImgAndMask =
          selected.length === 2 &&
          selected.some((l) => l.type === 'image') &&
          selected.filter((l) =>
            ['rect', 'circle', 'star', 'polygon', 'path', 'text', 'image'].includes(l.type)
          ).length === 2;
        if (hasImgAndMask) {
          store.clipImageToShape();
        } else if (
          selected.length === 1 &&
          selected[0].type === 'image' &&
          ((selected[0] as any).clippedToId || (selected[0] as any).clipShape)
        ) {
          store.releaseImageClip(selected[0].id);
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        store.duplicateSelected();
      } else if (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        selectedLayerIds.forEach((id) => {
          const l = layers.find((layer) => layer.id === id);
          if (l && l.type === 'group') store.ungroupLayer(id);
        });
      } else if (cmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (selectedLayerIds.length >= 2) store.groupSelectedLayers();
      } else if (cmdOrCtrl && e.code === 'BracketRight') {
        e.preventDefault();
        selectedLayerIds.forEach((id) =>
          store.reorderLayer(id, e.shiftKey ? 'front' : 'forward')
        );
      } else if (cmdOrCtrl && e.code === 'BracketLeft') {
        e.preventDefault();
        selectedLayerIds.forEach((id) =>
          store.reorderLayer(id, e.shiftKey ? 'back' : 'backward')
        );
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        selectedLayerIds.forEach((id) => store.toggleLock(id));
      } else if (cmdOrCtrl && e.code === 'Semicolon') {
        e.preventDefault();
        store.setShowGuides(!store.showGuides);
      } else if (cmdOrCtrl && e.code === 'Quote') {
        e.preventDefault();
        store.setShowGrid(!store.showGrid);
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        store.setShowRulers(!store.showRulers);
      } else if (cmdOrCtrl && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        store.setZoom(Math.min(3, Number((store.zoom + 0.01).toFixed(2))));
      } else if (cmdOrCtrl && e.key === '-') {
        e.preventDefault();
        store.setZoom(Math.max(0.05, Number((store.zoom - 0.01).toFixed(2))));
      } else if (cmdOrCtrl && e.key === '1') {
        e.preventDefault();
        store.setZoom(1);
      } else if (cmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if ((cmdOrCtrl && e.key.toLowerCase() === 'y') || (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        redo();
      } else if (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        clearSelection();
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAll();
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const delta = e.shiftKey ? 10 : 1;
        let dx = 0;
        let dy = 0;
        if (e.key === 'ArrowUp') dy = -delta;
        if (e.key === 'ArrowDown') dy = delta;
        if (e.key === 'ArrowLeft') dx = -delta;
        if (e.key === 'ArrowRight') dx = delta;
        const unlockedIds = selectedLayerIds.filter((id) => {
          const l = layers.find((layer) => layer.id === id);
          return l && !l.locked;
        });
        if (unlockedIds.length > 0) {
          useEditorStore.getState().moveLayersDelta(unlockedIds, dx, dy, false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    editingTextId,
    deleteSelectedLayers,
    copySelected,
    paste,
    pasteStyle,
    undo,
    redo,
    selectAll,
    selectedLayerIds,
    layers,
    updateLayer,
  ]);

  // Double click on text layer to edit inline
  const handleTextDoubleClick = (layer: TextLayer) => {
    if (layer.locked || layer.editable === false) return;
    setEditingTextId(layer.id);
    setEditingTextPos({
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height || layer.fontSize * 1.3,
      fontSize: layer.fontSize,
      text: layer.text,
    });
  };

  // Render Grid Lines if enabled
  const renderGridLines = () => {
    if (!showGrid) return null;
    const lines = [];
    for (let x = gridSize; x < width; x += gridSize) {
      lines.push(
        <Line
          key={`grid-v-${x}`}
          points={[x, 0, x, height]}
          stroke="#E2E8F0"
          strokeWidth={1}
          dash={[4, 4]}
          listening={false}
        />
      );
    }
    for (let y = gridSize; y < height; y += gridSize) {
      lines.push(
        <Line
          key={`grid-h-${y}`}
          points={[0, y, width, y]}
          stroke="#E2E8F0"
          strokeWidth={1}
          dash={[4, 4]}
          listening={false}
        />
      );
    }
    return lines;
  };

  return (
    <div
      ref={frameRef}
      className="relative select-none shadow-2xl rounded-sm transition-all duration-75 shrink-0"
      style={{
        width: `${Math.round(width * zoom)}px`,
        height: `${Math.round(height * zoom)}px`,
        transform: `translate(${pan.x}px, ${pan.y}px)`,
      }}
    >
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <Stage
          ref={stageRef}
          width={width}
          height={height}
          onClick={handleStageClick}
          onTap={handleStageClick}
        >
          <Layer ref={layerRef}>
          {/* Background Canvas Node */}
          {background.type === 'image' && background.imageSrc ? (
            <BackgroundImageNode
              src={background.imageSrc}
              fallbackColor={background.color || '#FFFFFF'}
              width={width}
              height={height}
            />
          ) : background.type === 'gradient' && background.gradient ? (
            <Rect
              name="canvas-background-node"
              x={0}
              y={0}
              width={width}
              height={height}
              fillLinearGradientStartPoint={{ x: 0, y: 0 }}
              fillLinearGradientEndPoint={{
                x: width * Math.cos(((background.gradient.angle || 135) * Math.PI) / 180),
                y: height * Math.sin(((background.gradient.angle || 135) * Math.PI) / 180),
              }}
              fillLinearGradientColorStops={background.gradient.stops.flatMap((s) => [s.offset, s.color])}
            />
          ) : (
            <Rect
              name="canvas-background-node"
              x={0}
              y={0}
              width={width}
              height={height}
              fill={background.color || '#FFFFFF'}
            />
          )}

          {/* Grid lines */}
          {renderGridLines()}

          {/* Canvas Layers (grouped children render inside their parent KonvaGroup like a Smart Object) */}
          {(() => {
            const groupedChildIds = new Set<string>();
            layers.forEach((l) => {
              if (l.type === 'group' && Array.isArray((l as GroupLayer).layerIds)) {
                (l as GroupLayer).layerIds.forEach((cid) => groupedChildIds.add(cid));
              }
            });

            return layers.map((layer) => {
              if (groupedChildIds.has(layer.id)) return null;
              const isSelected = selectedLayerIds.includes(layer.id);
              const childLayers =
                layer.type === 'group'
                  ? layers.filter((c) => ((layer as GroupLayer).layerIds || []).includes(c.id))
                  : undefined;

              return (
                <CanvasLayerItem
                  key={layer.id}
                  layer={layer}
                  isSelected={isSelected}
                  allLayers={layers}
                  childLayers={childLayers}
                  selectedLayerIds={selectedLayerIds}
                  onChildSelect={(cid, e) => {
                    toggleSelection(cid, e.evt.shiftKey);
                  }}
                  onChildChange={(cid, u) => updateLayer(cid, u, true)}
                  onSelect={(e) => {
                    e.cancelBubble = true;
                    if (layer.selectable === false) return;
                    const isMulti = e.evt.shiftKey;
                    toggleSelection(layer.id, isMulti);
                  }}
                  onChange={(updates) => {
                    updateLayer(layer.id, updates, true);
                  }}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                  onDoubleClick={() => {
                    if (layer.type === 'text') {
                      handleTextDoubleClick(layer as TextLayer);
                    }
                  }}
                />
              );
            });
          })()}

          {/* The shape being drawn */}
          {draft && (
            <Group listening={false}>
              <CanvasLayerItem layer={draft} isSelected={false} onSelect={nothing} onChange={nothing} />
            </Group>
          )}

          {/* Dynamic Smart Alignment Guidelines */}
          {guidelines.map((guide, idx) => (
            <Line
              key={`guide-${idx}`}
              points={
                guide.orientation === 'vertical'
                  ? [guide.position, 0, guide.position, height]
                  : [0, guide.position, width, guide.position]
              }
              stroke="#A855F7"
              strokeWidth={Math.max(1.5, 1.5 / Math.max(0.1, zoom))}
              dash={[6 / Math.max(0.1, zoom), 3 / Math.max(0.1, zoom)]}
              listening={false}
            />
          ))}

          {/* Modern Designer Bounding Box / Transformer */}
          <Transformer
            ref={trRef}
            onTransform={() => {
              if (!showGuides || !trRef.current) return;
              const node = trRef.current.nodes()[0];
              if (!node) return;
              const box = node.getClientRect({ relativeTo: layerRef.current || undefined });
              const stops = getLineGuideStops(selectedLayerIds[0]);
              const tol = 6;
              const lines: AlignmentLine[] = [];
              stops.vertical.forEach((s) => {
                if (Math.abs(box.x - s) < tol || Math.abs(box.x + box.width - s) < tol) {
                  lines.push({ orientation: 'vertical', position: s });
                }
              });
              stops.horizontal.forEach((s) => {
                if (Math.abs(box.y - s) < tol || Math.abs(box.y + box.height - s) < tol) {
                  lines.push({ orientation: 'horizontal', position: s });
                }
              });
              setGuidelines(lines);
            }}
            onTransformEnd={() => setGuidelines([])}
            boundBoxFunc={(oldBox, newBox) => {
              // A line is thinner than this to begin with
              const tooSmall = (box: typeof newBox) =>
                (Math.abs(box.width) < 10 && Math.abs(oldBox.width) >= 10) ||
                (Math.abs(box.height) < 10 && Math.abs(oldBox.height) >= 10);
              if (tooSmall(newBox)) {
                return oldBox;
              }
              if (!showGuides || Math.abs(newBox.rotation) > 0.01) return newBox;

              const stops = getLineGuideStops(selectedLayerIds[0]);
              const tol = 8 * zoom;
              const snapped = { ...newBox };

              // Snap left or right edge
              for (const s of stops.vertical) {
                const sz = s * zoom;
                if (Math.abs(newBox.x - sz) < tol && Math.abs(newBox.x - oldBox.x) > 0.5) {
                  const diff = newBox.x - sz;
                  snapped.x = sz;
                  snapped.width = newBox.width + diff;
                  break;
                }
                if (Math.abs(newBox.x + newBox.width - sz) < tol) {
                  snapped.width = sz - snapped.x;
                  break;
                }
              }

              // Snap top or bottom edge
              for (const s of stops.horizontal) {
                const sz = s * zoom;
                if (Math.abs(newBox.y - sz) < tol && Math.abs(newBox.y - oldBox.y) > 0.5) {
                  const diff = newBox.y - sz;
                  snapped.y = sz;
                  snapped.height = newBox.height + diff;
                  break;
                }
                if (Math.abs(newBox.y + newBox.height - sz) < tol) {
                  snapped.height = sz - snapped.y;
                  break;
                }
              }

              if (tooSmall(snapped)) {
                return oldBox;
              }
              return snapped;
            }}
            borderStroke="#7C3AED"
            borderStrokeWidth={Math.max(2, 2.5 / Math.max(0.1, zoom))}
            anchorStroke="#7C3AED"
            anchorStrokeWidth={Math.max(2, 2 / Math.max(0.1, zoom))}
            anchorFill="#FFFFFF"
            anchorSize={Math.max(10, Math.round(12 / Math.max(0.1, zoom)))}
            anchorCornerRadius={Math.max(2, Math.round(3 / Math.max(0.1, zoom)))}
            anchorStyleFunc={(anchor) => {
              const primaryLayer = layers.find((l) => l.id === selectedLayerIds[0]);
              const activeAnchor = primaryLayer?.anchor || 'center';
              const anchorName = anchor.name() || '';
              const isCurrentAnchor =
                activeAnchor !== 'center' && anchorName.includes(activeAnchor);

              if (isCurrentAnchor) {
                anchor.fill('#2563EB');
                anchor.stroke('#1D4ED8');
              } else {
                anchor.fill('#FFFFFF');
                anchor.stroke('#7C3AED');
              }
            }}
            rotateAnchorOffset={Math.max(20, Math.round(28 / Math.max(0.1, zoom)))}
            keepRatio={true}
          />

          {/* Blue center anchor indicator when current anchor is 'center' */}
          {selectedLayerIds.length === 1 && (() => {
            const primaryLayer = layers.find((l) => l.id === selectedLayerIds[0]);
            if (!primaryLayer || (primaryLayer.anchor || 'center') !== 'center') return null;
            const vb = getVisualBounds(primaryLayer);
            const r = Math.max(4, 5 / Math.max(0.1, zoom));
            return (
              <Circle
                x={vb.left + vb.width / 2}
                y={vb.top + vb.height / 2}
                radius={r}
                fill="#2563EB"
                stroke="#FFFFFF"
                strokeWidth={Math.max(1.5, 1.5 / Math.max(0.1, zoom))}
                listening={false}
              />
            );
          })()}
        </Layer>
      </Stage>
    </div>

      {/* Takes the pointer while a shape tool is on; reaches past the poster so a drag can start outside it */}
      {tool && !panning && (
        <div
          data-draw-surface
          className="absolute -inset-[3000px] cursor-crosshair touch-none"
          onPointerDown={startDrawing}
          onPointerMove={keepDrawing}
          onPointerUp={finishDrawing}
          onPointerCancel={stopDrawing}
          onMouseDown={(e) => e.button === 0 && e.stopPropagation()}
          onTouchStart={(e) => e.touches.length === 1 && e.stopPropagation()}
        />
      )}

      {/* Inline Text Quick Editor Overlay */}
      {editingTextId && editingTextPos && (
        <div
          style={{
            position: 'absolute',
            left: `${editingTextPos.x * zoom}px`,
            top: `${editingTextPos.y * zoom}px`,
            width: `${editingTextPos.width * zoom}px`,
            zIndex: 100,
          }}
        >
          <textarea
            autoFocus
            wrap="off"
            className="min-w-[200px] w-max bg-white text-slate-900 border-2 border-purple-600 rounded p-1.5 shadow-xl outline-none resize-none font-sans whitespace-pre overflow-x-auto"
            style={{
              fontSize: `${Math.max(12, editingTextPos.fontSize * zoom)}px`,
              lineHeight: 1.2,
            }}
            value={editingTextPos.text}
            onChange={(e) => {
              const val = e.target.value;
              setEditingTextPos((prev) => (prev ? { ...prev, text: val } : null));
              updateLayer(editingTextId, { text: val });
            }}
            onBlur={() => {
              setEditingTextId(null);
              commitSnapshot();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setEditingTextId(null);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
