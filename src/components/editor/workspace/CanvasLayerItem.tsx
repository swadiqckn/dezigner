'use client';

import React, { useEffect, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as LucideIcons from 'lucide-react';
import { 
  Text as KonvaText, 
  Image as KonvaImage, 
  Rect as KonvaRect, 
  Circle as KonvaCircle, 
  Line as KonvaLine, 
  Star as KonvaStar, 
  RegularPolygon as KonvaRegularPolygon,
  Group as KonvaGroup,
  Path as KonvaPath,
  Shape as KonvaShape
} from 'react-konva';
import Konva from 'konva';
import { CanvasLayer, TextLayer, ImageLayer, ShapeLayer, IconLayer, PathLayer, BadgeLayer, GroupLayer } from '@/types/editor';
import { getOffsetForAnchor, getLayerDimensions } from '@/utils/transformUtils';
import { adjustImage } from '@/utils/imageAdjust';
import { loadGoogleFont } from '@/constants/fonts';
import { resolveFontAwesomeIcon, fontAwesomeIconToSvgMarkup } from '@/utils/fontAwesomeIcons';

interface CanvasLayerItemProps {
  layer: CanvasLayer;
  isSelected: boolean;
  isGroupedChild?: boolean;
  allLayers?: CanvasLayer[];
  childLayers?: CanvasLayer[];
  selectedLayerIds?: string[];
  onChildSelect?: (childId: string, e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onChildChange?: (childId: string, updates: Partial<CanvasLayer>) => void;
  onSelect: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onChange: (updates: Partial<CanvasLayer>) => void;
  onDragMove?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDoubleClick?: () => void;
}

function usePatternImage(src?: string): HTMLImageElement | null {
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    let cancelled = false;
    const image = new window.Image();
    image.crossOrigin = 'Anonymous';
    image.onload = () => {
      if (!cancelled) setImg(image);
    };
    image.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return img;
}

const seamlessTileCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getSeamlessTileCanvas(img: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
  if (typeof document === 'undefined') return img;
  const cached = seamlessTileCache.get(img);
  if (cached) return cached;

  const maxQuad = 512;
  const ratio = Math.min(1, maxQuad / Math.max(img.naturalWidth, img.naturalHeight));
  const qw = Math.max(1, Math.round(img.naturalWidth * ratio));
  const qh = Math.max(1, Math.round(img.naturalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = qw * 2;
  canvas.height = qh * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;

  // Top-left (normal)
  ctx.drawImage(img, 0, 0, qw, qh);

  // Top-right (horizontally mirrored)
  ctx.save();
  ctx.translate(qw * 2, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0, qw, qh);
  ctx.restore();

  // Bottom-left (vertically mirrored)
  ctx.save();
  ctx.translate(0, qh * 2);
  ctx.scale(1, -1);
  ctx.drawImage(img, 0, 0, qw, qh);
  ctx.restore();

  // Bottom-right (both axes mirrored)
  ctx.save();
  ctx.translate(qw * 2, qh * 2);
  ctx.scale(-1, -1);
  ctx.drawImage(img, 0, 0, qw, qh);
  ctx.restore();

  seamlessTileCache.set(img, canvas);
  return canvas;
}

function RenderBackdropBlur({
  kind,
  x,
  y,
  width,
  height,
  offsetX = 0,
  offsetY = 0,
  scaleX = 1,
  scaleY = 1,
  rotation = 0,
  cornerRadius = 0,
  blur = 0,
}: {
  kind: 'rect' | 'circle';
  x: number;
  y: number;
  width: number;
  height: number;
  offsetX?: number;
  offsetY?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  cornerRadius?: number | number[];
  blur: number;
}) {
  if (blur <= 0) return null;

  return (
    <KonvaShape
      listening={false}
      x={x}
      y={y}
      width={width}
      height={height}
      offsetX={offsetX}
      offsetY={offsetY}
      scaleX={scaleX}
      scaleY={scaleY}
      rotation={rotation}
      sceneFunc={(ctx, shape) => {
        const layerCanvas = shape.getLayer()?.getCanvas()?._canvas as HTMLCanvasElement | undefined;
        if (!layerCanvas || !layerCanvas.width || !layerCanvas.height) return;

        const rect = shape.getClientRect({ skipShadow: true, skipStroke: true });
        const pixelRatio = shape.getLayer()?.getCanvas()?.getPixelRatio?.() || 1;
        const pad = Math.ceil(blur * 2 * pixelRatio);

        const sx = Math.max(0, Math.floor(rect.x * pixelRatio) - pad);
        const sy = Math.max(0, Math.floor(rect.y * pixelRatio) - pad);
        const sw = Math.min(layerCanvas.width - sx, Math.ceil(rect.width * pixelRatio) + pad * 2);
        const sh = Math.min(layerCanvas.height - sy, Math.ceil(rect.height * pixelRatio) + pad * 2);
        if (sw <= 0 || sh <= 0) return;

        const scratch = document.createElement('canvas');
        scratch.width = sw;
        scratch.height = sh;
        const sctx = scratch.getContext('2d');
        if (!sctx) return;
        sctx.drawImage(layerCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

        const nativeCtx = (ctx as unknown as { _context: CanvasRenderingContext2D })._context || ctx;
        nativeCtx.save();
        nativeCtx.beginPath();
        if (kind === 'circle') {
          const r = Math.min(width, height) / 2;
          nativeCtx.arc(0, 0, r, 0, Math.PI * 2);
        } else {
          const r = Array.isArray(cornerRadius) ? cornerRadius[0] || 0 : cornerRadius || 0;
          const clampedR = Math.min(r, width / 2, height / 2);
          if (typeof nativeCtx.roundRect === 'function') {
            nativeCtx.roundRect(0, 0, width, height, clampedR);
          } else {
            nativeCtx.rect(0, 0, width, height);
          }
        }
        nativeCtx.clip();

        nativeCtx.setTransform(1, 0, 0, 1, 0, 0);
        nativeCtx.filter = `blur(${blur * pixelRatio}px)`;
        nativeCtx.drawImage(scratch, sx, sy);
        nativeCtx.restore();
      }}
    />
  );
}

function getFillPatternProps(
  patternImg: HTMLImageElement | null,
  boxW: number,
  boxH: number,
  centered = false,
  offsetX = 0,
  offsetY = 0,
  procedural = false,
  patternScale = 1
) {
  if (!patternImg || !patternImg.naturalWidth || !patternImg.naturalHeight) {
    return {};
  }
  const safeW = Math.max(1, boxW);
  const safeH = Math.max(1, boxH);

  if (procedural) {
    const scale = Math.max(0.05, patternScale || 1);
    const seamlessImg = getSeamlessTileCanvas(patternImg);
    const quadW = seamlessImg instanceof HTMLCanvasElement ? seamlessImg.width / 2 : patternImg.naturalWidth;
    const effectiveScale = scale * (patternImg.naturalWidth / Math.max(1, quadW));
    return {
      fillPriority: 'pattern' as const,
      fillPatternImage: seamlessImg as unknown as HTMLImageElement,
      fillPatternRepeat: 'repeat' as const,
      fillPatternScaleX: effectiveScale,
      fillPatternScaleY: effectiveScale,
      fillPatternX: centered ? -safeW / 2 + offsetX : offsetX,
      fillPatternY: centered ? -safeH / 2 + offsetY : offsetY,
    };
  }

  const scale = Math.max(
    safeW / patternImg.naturalWidth,
    safeH / patternImg.naturalHeight
  );
  const drawW = patternImg.naturalWidth * scale;
  const drawH = patternImg.naturalHeight * scale;
  const x = centered ? -drawW / 2 : (safeW - drawW) / 2;
  const y = centered ? -drawH / 2 : (safeH - drawH) / 2;

  return {
    fillPriority: 'pattern' as const,
    fillPatternImage: patternImg,
    fillPatternRepeat: 'no-repeat' as const,
    fillPatternScaleX: scale,
    fillPatternScaleY: scale,
    fillPatternX: x + offsetX,
    fillPatternY: y + offsetY,
  };
}

function getFillGradientProps(
  gradient: CanvasLayer['fillGradient'],
  boxW: number,
  boxH: number,
  centered = false
) {
  if (!gradient || !gradient.stops || gradient.stops.length < 2) return {};
  const w = Math.max(1, boxW);
  const h = Math.max(1, boxH);
  const cx = centered ? 0 : w / 2;
  const cy = centered ? 0 : h / 2;

  const stops: Array<number | string> = [];
  gradient.stops.forEach((s) => {
    stops.push(Math.max(0, Math.min(1, s.offset)), s.color);
  });

  if (gradient.type === 'radial') {
    const r = Math.max(w, h) / 2;
    return {
      fillPriority: 'radial-gradient' as const,
      fillRadialGradientStartPoint: { x: cx, y: cy },
      fillRadialGradientEndPoint: { x: cx, y: cy },
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: r,
      fillRadialGradientColorStops: stops,
    };
  }

  const rad = ((gradient.angle ?? 135) * Math.PI) / 180;
  const dx = Math.cos(rad) * (w / 2);
  const dy = Math.sin(rad) * (h / 2);

  return {
    fillPriority: 'linear-gradient' as const,
    fillLinearGradientStartPoint: { x: cx - dx, y: cy - dy },
    fillLinearGradientEndPoint: { x: cx + dx, y: cy + dy },
    fillLinearGradientColorStops: stops,
  };
}

export const CanvasLayerItem = React.forwardRef<Konva.Node, CanvasLayerItemProps>(
  ({
    layer,
    isSelected,
    isGroupedChild,
    allLayers,
    childLayers,
    selectedLayerIds,
    onChildSelect,
    onChildChange,
    onSelect,
    onChange,
    onDragMove,
    onDragEnd,
    onDoubleClick,
  }, ref) => {
    const patternImg = usePatternImage(layer.fillPatternSrc);

    // If hidden, do not render
    if (layer.visible === false) return null;

    const isDraggable = !layer.locked && (!isGroupedChild || isSelected);
    const itemHeight = layer.height || ((layer as any).fontSize ? (layer as any).fontSize * 1.2 : 50);
    const offset = getOffsetForAnchor(layer.anchor, layer.width, itemHeight);

    // Handle Transform End
    const handleTransformEnd = (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();

      // --- GROUP (Smart Object style): preserve scaleX/scaleY on KonvaGroup so all children scale proportionally ---
      if (layer.type === 'group') {
        onChange({
          x: Math.round(node.x()),
          y: Math.round(node.y()),
          rotation: Math.round(node.rotation()),
          scaleX: Number(scaleX.toFixed(4)),
          scaleY: Number(scaleY.toFixed(4)),
        });
        return;
      }

      // Reset Konva node scale to 1 — bake it into store values below
      node.scaleX(1);
      node.scaleY(1);

      // --- TEXT: bake scale into fontSize (and per-word fontSizes) ---
      if (layer.type === 'text') {
        const textLayer = layer as TextLayer;
        // Use geometric mean of scaleX/scaleY for a single uniform font size.
        const uniformScale = Math.sqrt(Math.abs(scaleX * scaleY));
        const newFontSize = Math.max(1, Math.round(textLayer.fontSize * uniformScale));

        const textUpdates: Partial<TextLayer> = {
          x: Math.round(node.x()),
          y: Math.round(node.y()),
          rotation: Math.round(node.rotation()),
          fontSize: newFontSize,
          scaleX: 1,
          scaleY: 1,
        };

        // Scale per-word font sizes proportionally
        if (textLayer.wordStyles && Object.keys(textLayer.wordStyles).length > 0) {
          const scaledWordStyles: typeof textLayer.wordStyles = {};
          for (const [idx, ws] of Object.entries(textLayer.wordStyles)) {
            scaledWordStyles[Number(idx)] = {
              ...ws,
              ...(ws.fontSize !== undefined
                ? { fontSize: Math.max(1, Math.round(ws.fontSize * uniformScale)) }
                : {}),
            };
          }
          textUpdates.wordStyles = scaledWordStyles;
        }

        // For fixed-width (wrapped) text, also scale the container width
        if (textLayer.autoWidth === false) {
          textUpdates.width = Math.max(20, Math.round(node.width() * scaleX));
        }

        onChange(textUpdates as Partial<CanvasLayer>);
        return;
      }

      // --- NON-TEXT: bake scale into width/height ---
      const newW = Math.max(10, Math.round(node.width() * scaleX));
      const newH = Math.max(10, Math.round(node.height() * scaleY));

      // Circle, Star, and RegularPolygon position Konva's (x, y) at their center, while store (x, y) is top-left
      const isCenterShape =
        layer.type === 'circle' ||
        layer.type === 'star' ||
        (layer.type === 'polygon' &&
          !['arrow', 'heart', 'cross'].includes((layer as ShapeLayer).shapeVariant || ''));

      const centerOffset = isCenterShape ? Math.min(newW, newH) / 2 : 0;

      const updates: Partial<CanvasLayer> = {
        x: Math.round(node.x() - centerOffset),
        y: Math.round(node.y() - centerOffset),
        rotation: Math.round(node.rotation()),
        width: newW,
        height: newH,
        scaleX: 1,
        scaleY: 1,
      };

      onChange(updates);
    };

    // Handle Drag End
    const handleDragEndInternal = (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      const isCenterShape =
        layer.type === 'circle' ||
        layer.type === 'star' ||
        (layer.type === 'polygon' &&
          !['arrow', 'heart', 'cross'].includes((layer as ShapeLayer).shapeVariant || ''));
      const centerOffset = isCenterShape
        ? Math.min(layer.width, layer.height || layer.width) / 2
        : 0;

      onChange({
        x: Math.round(node.x() - centerOffset),
        y: Math.round(node.y() - centerOffset),
      });
      if (onDragEnd) onDragEnd(e);
    };

    switch (layer.type) {
      case 'text':
        return (
          <RenderTextLayer
            ref={ref as React.Ref<Konva.Text>}
            layer={layer as TextLayer}
            isDraggable={isDraggable}
            onSelect={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
            onDblClick={onDoubleClick}
          />
        );

      case 'image':
        return (
          <RenderImageLayer
            ref={ref as React.Ref<Konva.Image>}
            layer={layer as ImageLayer}
            allLayers={allLayers}
            isDraggable={isDraggable}
            onSelect={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
        );

      case 'rect':
        return (
          <>
            {(layer.backdropBlur || 0) > 0 && (
              <RenderBackdropBlur
                kind="rect"
                x={layer.x}
                y={layer.y}
                width={layer.width}
                height={layer.height || layer.width}
                offsetX={offset.x}
                offsetY={offset.y}
                scaleX={layer.scaleX ?? 1}
                scaleY={layer.scaleY ?? 1}
                rotation={layer.rotation || 0}
                cornerRadius={(layer as ShapeLayer).cornerRadii || (layer as ShapeLayer).cornerRadius || 0}
                blur={layer.backdropBlur || 0}
              />
            )}
            <KonvaRect
            ref={ref as React.Ref<Konva.Rect>}
            id={layer.id}
            name={layer.id}
            x={layer.x}
            y={layer.y}
            width={layer.width}
            height={layer.height}
            offsetX={offset.x}
            offsetY={offset.y}
            scaleX={layer.scaleX ?? 1}
            scaleY={layer.scaleY ?? 1}
            fill={(layer as ShapeLayer).fill}
            {...getFillGradientProps(layer.fillGradient, layer.width, layer.height || layer.width)}
            {...getFillPatternProps(patternImg, layer.width, layer.height || layer.width, false, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
            stroke={(layer as ShapeLayer).stroke}
            strokeWidth={((layer as ShapeLayer).strokeWidth || 0) * ((layer as ShapeLayer).fill !== 'transparent' ? 2 : 1)}
            fillAfterStrokeEnabled={(layer as ShapeLayer).fill !== 'transparent'}
            cornerRadius={(layer as ShapeLayer).cornerRadii || (layer as ShapeLayer).cornerRadius || 0}
            dash={(layer as ShapeLayer).dash}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            shadowColor={(layer as ShapeLayer).shadowColor}
            shadowBlur={(layer as ShapeLayer).shadowBlur}
            shadowOffset={{
              x: (layer as ShapeLayer).shadowOffsetX || 0,
              y: (layer as ShapeLayer).shadowOffsetY || 0,
            }}
            shadowOpacity={(layer as ShapeLayer).shadowOpacity}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
          </>
        );

      case 'circle': {
        const radius = Math.min(layer.width, layer.height || layer.width) / 2;
        return (
          <>
            {(layer.backdropBlur || 0) > 0 && (
              <RenderBackdropBlur
                kind="circle"
                x={layer.x + radius}
                y={layer.y + radius}
                width={radius * 2}
                height={radius * 2}
                rotation={layer.rotation || 0}
                blur={layer.backdropBlur || 0}
              />
            )}
            <KonvaCircle
            ref={ref as React.Ref<Konva.Circle>}
            id={layer.id}
            name={layer.id}
            x={layer.x + radius}
            y={layer.y + radius}
            radius={radius}
            fill={(layer as ShapeLayer).fill}
            {...getFillGradientProps(layer.fillGradient, radius * 2, radius * 2, true)}
            {...getFillPatternProps(patternImg, radius * 2, radius * 2, true, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
            stroke={(layer as ShapeLayer).stroke}
            strokeWidth={((layer as ShapeLayer).strokeWidth || 0) * ((layer as ShapeLayer).fill !== 'transparent' ? 2 : 1)}
            fillAfterStrokeEnabled={(layer as ShapeLayer).fill !== 'transparent'}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            shadowColor={(layer as ShapeLayer).shadowColor}
            shadowBlur={(layer as ShapeLayer).shadowBlur}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
          </>
        );
      }

      case 'star': {
        const shape = layer as ShapeLayer;
        const outerRad = Math.min(layer.width, layer.height || layer.width) / 2;
        const innerRad = shape.innerRadius || outerRad * 0.45;
        return (
          <KonvaStar
            ref={ref as React.Ref<Konva.Star>}
            id={layer.id}
            name={layer.id}
            x={layer.x + outerRad}
            y={layer.y + outerRad}
            numPoints={shape.numPoints || 5}
            innerRadius={innerRad}
            outerRadius={outerRad}
            fill={shape.fill}
            {...getFillGradientProps(layer.fillGradient, outerRad * 2, outerRad * 2, true)}
            {...getFillPatternProps(patternImg, outerRad * 2, outerRad * 2, true, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
            stroke={shape.stroke}
            strokeWidth={(shape.strokeWidth || 0) * (shape.fill !== 'transparent' ? 2 : 1)}
            fillAfterStrokeEnabled={shape.fill !== 'transparent'}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
        );
      }

      case 'polygon': {
        const shape = layer as ShapeLayer;
        const variant = shape.shapeVariant;
        if (variant === 'arrow' || variant === 'heart' || variant === 'cross') {
          const pathMap: Record<string, string> = {
            arrow: 'M 0 35 L 60 35 L 60 15 L 100 50 L 60 85 L 60 65 L 0 65 Z',
            heart: 'M 50 90 C 20 70 0 50 0 28 C 0 12 13 0 28 0 C 38 0 46 6 50 14 C 54 6 62 0 72 0 C 87 0 100 12 100 28 C 100 50 80 70 50 90 Z',
            cross: 'M 35 0 L 65 0 L 65 35 L 100 35 L 100 65 L 65 65 L 65 100 L 35 100 L 35 65 L 0 65 L 0 35 L 35 35 Z',
          };
          const h = layer.height || layer.width;
          return (
            <KonvaPath
              ref={ref as React.Ref<Konva.Path>}
              id={layer.id}
              name={layer.id}
              x={layer.x}
              y={layer.y}
              data={pathMap[variant]}
              scaleX={(layer.width / 100) * (layer.scaleX ?? 1)}
              scaleY={(h / 100) * (layer.scaleY ?? 1)}
              fill={shape.fill}
              {...getFillGradientProps(layer.fillGradient, 100, 100)}
              {...getFillPatternProps(patternImg, 100, 100, false, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
              stroke={shape.stroke}
              strokeWidth={(shape.strokeWidth || 0) * (shape.fill !== 'transparent' ? 2 : 1)}
              fillAfterStrokeEnabled={shape.fill !== 'transparent'}
              rotation={layer.rotation || 0}
              opacity={layer.opacity ?? 1}
              globalCompositeOperation={layer.blendMode || 'source-over'}
              draggable={isDraggable}
              onClick={onSelect}
              onTap={onSelect}
              onTransformEnd={handleTransformEnd}
              onDragMove={onDragMove}
              onDragEnd={handleDragEndInternal}
            />
          );
        }

        const radius = Math.min(layer.width, layer.height || layer.width) / 2;
        return (
          <KonvaRegularPolygon
            ref={ref as React.Ref<Konva.RegularPolygon>}
            id={layer.id}
            name={layer.id}
            x={layer.x + radius}
            y={layer.y + radius}
            sides={shape.sides || 3}
            radius={radius}
            fill={shape.fill}
            {...getFillGradientProps(layer.fillGradient, radius * 2, radius * 2, true)}
            {...getFillPatternProps(patternImg, radius * 2, radius * 2, true, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
            stroke={shape.stroke}
            strokeWidth={(shape.strokeWidth || 0) * (shape.fill !== 'transparent' ? 2 : 1)}
            fillAfterStrokeEnabled={shape.fill !== 'transparent'}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            shadowColor={shape.shadowColor}
            shadowBlur={shape.shadowBlur}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
        );
      }

      case 'line': {
        const shape = layer as ShapeLayer;
        return (
          <KonvaLine
            ref={ref as React.Ref<Konva.Line>}
            id={layer.id}
            name={layer.id}
            x={layer.x}
            y={layer.y}
            points={shape.points || [0, 0, layer.width, layer.height || 4]}
            stroke={shape.stroke || shape.fill || '#333333'}
            strokeWidth={shape.strokeWidth || 4}
            dash={shape.dash}
            lineCap="round"
            lineJoin="round"
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
        );
      }

      case 'icon': {
        return (
          <RenderIconLayer
            ref={ref as React.Ref<Konva.Image>}
            layer={layer as IconLayer}
            isDraggable={isDraggable}
            onSelect={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          />
        );
      }

      case 'path': {
        const p = layer as PathLayer;
        const vb = p.viewBox || [0, 0, 100, 100];
        const vbMinX = vb[0] ?? 0;
        const vbMinY = vb[1] ?? 0;
        const vbW = Math.max(1, vb[2] ?? 100);
        const vbH = Math.max(1, vb[3] ?? 100);
        const targetH = layer.height || layer.width;
        const scaleXFactor = layer.width / vbW;
        const scaleYFactor = targetH / vbH;

        return (
          <KonvaGroup
            ref={ref as React.Ref<Konva.Group>}
            id={layer.id}
            name={layer.id}
            x={layer.x}
            y={layer.y}
            width={layer.width}
            height={targetH}
            offsetX={offset.x}
            offsetY={offset.y}
            scaleX={layer.scaleX ?? 1}
            scaleY={layer.scaleY ?? 1}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          >
            <KonvaPath
              x={-vbMinX * scaleXFactor}
              y={-vbMinY * scaleYFactor}
              data={p.data}
              scaleX={scaleXFactor}
              scaleY={scaleYFactor}
              fill={p.fill}
              {...getFillGradientProps(layer.fillGradient, vbW, vbH)}
              {...getFillPatternProps(patternImg, vbW, vbH, false, vbMinX, vbMinY, layer.fillPatternProcedural, layer.fillPatternScale)}
              stroke={p.stroke}
              strokeWidth={(p.strokeWidth || 0) * (p.fill !== 'transparent' ? 2 : 1)}
              fillAfterStrokeEnabled={p.fill !== 'transparent'}
              dash={p.dash}
              shadowColor={p.shadowColor}
              shadowBlur={p.shadowBlur}
              shadowOffset={{
                x: p.shadowOffsetX || 0,
                y: p.shadowOffsetY || 0,
              }}
              shadowOpacity={p.shadowOpacity}
            />
          </KonvaGroup>
        );
      }

      case 'badge': {
        const badge = layer as BadgeLayer;
        return (
          <KonvaGroup
            ref={ref as React.Ref<Konva.Group>}
            id={layer.id}
            name={layer.id}
            x={layer.x}
            y={layer.y}
            width={layer.width}
            height={layer.height}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          >
            <KonvaRect
              width={layer.width}
              height={layer.height}
              fill={badge.fill}
              {...getFillGradientProps(layer.fillGradient, layer.width, layer.height || 50)}
              {...getFillPatternProps(patternImg, layer.width, layer.height || 50, false, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
              stroke={badge.stroke}
              strokeWidth={badge.strokeWidth || 0}
              cornerRadius={16}
            />
            {badge.text && (
              <KonvaText
                text={badge.text}
                width={layer.width}
                height={layer.height}
                align="center"
                verticalAlign="middle"
                fontSize={badge.fontSize || 18}
                fontFamily="'Inter', sans-serif"
                fontStyle="bold"
                fill={badge.textColor || '#FFFFFF'}
              />
            )}
          </KonvaGroup>
        );
      }

      case 'group': {
        const grp = layer as GroupLayer;
        const originX = grp.originX ?? (layer.x - offset.x);
        const originY = grp.originY ?? (layer.y - offset.y);
        return (
          <KonvaGroup
            ref={ref as React.Ref<Konva.Group>}
            id={layer.id}
            name={layer.id}
            x={layer.x}
            y={layer.y}
            width={layer.width}
            height={layer.height}
            offsetX={offset.x}
            offsetY={offset.y}
            scaleX={layer.scaleX ?? 1}
            scaleY={layer.scaleY ?? 1}
            rotation={layer.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={handleTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={handleDragEndInternal}
          >
            {/* Transparent hit area for dragging anywhere inside group */}
            <KonvaRect
              width={layer.width}
              height={layer.height || 50}
              fill="transparent"
              stroke={isSelected ? '#A855F7' : undefined}
              strokeWidth={isSelected ? 1 : 0}
              dash={isSelected ? [5, 5] : undefined}
            />
            {(
              childLayers ||
              (allLayers || []).filter((c) => (grp.layerIds || []).includes(c.id))
            ).map((child) => {
              const childSelected = selectedLayerIds?.includes(child.id) ?? false;
              const localChild: CanvasLayer = {
                ...child,
                x: child.x - originX,
                y: child.y - originY,
              };
              return (
                <CanvasLayerItem
                  key={child.id}
                  layer={localChild}
                  isSelected={childSelected}
                  isGroupedChild={true}
                  allLayers={allLayers}
                  selectedLayerIds={selectedLayerIds}
                  onChildSelect={onChildSelect}
                  onChildChange={onChildChange}
                  onSelect={(e) => {
                    e.cancelBubble = true;
                    if (childSelected && onChildSelect) {
                      onChildSelect(child.id, e);
                    } else {
                      onSelect(e);
                    }
                  }}
                  onChange={(updates) => {
                    if (!onChildChange) return;
                    const mappedUpdates = { ...updates };
                    if (mappedUpdates.x !== undefined) mappedUpdates.x = mappedUpdates.x + originX;
                    if (mappedUpdates.y !== undefined) mappedUpdates.y = mappedUpdates.y + originY;
                    onChildChange(child.id, mappedUpdates);
                  }}
                />
              );
            })}
          </KonvaGroup>
        );
      }

      default:
        return null;
    }
  }
);

CanvasLayerItem.displayName = 'CanvasLayerItem';

// Subcomponent: Text Layer with Google Fonts & Typography
const RenderTextLayer = React.forwardRef<
  Konva.Text,
  {
    layer: TextLayer;
    isDraggable: boolean;
    onSelect: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
    onDragMove?: (e: Konva.KonvaEventObject<DragEvent>) => void;
    onDragEnd?: (e: Konva.KonvaEventObject<DragEvent>) => void;
    onDblClick?: () => void;
  }
>(({ layer, isDraggable, onSelect, onTransformEnd, onDragMove, onDragEnd, onDblClick }, ref) => {
  const [fontTick, setFontTick] = useState(0);
  const localNodeRef = useRef<Konva.Node | null>(null);
  const patternImg = usePatternImage(layer.fillPatternSrc);

  const assignNodeRef = (node: Konva.Node | null) => {
    localNodeRef.current = node;
    if (typeof ref === 'function') {
      ref(node as Konva.Text);
    } else if (ref && typeof ref === 'object') {
      (ref as React.MutableRefObject<Konva.Node | null>).current = node;
    }
  };

  // Re-measure Konva.Text & force Transformer to update its bounding box
  const syncTextBoundsAndTransformer = () => {
    const node = localNodeRef.current;
    if (!node) return;
    if (typeof (node as any)._setTextData === 'function') {
      (node as any)._setTextData();
    }
    const konvaLayer = node.getLayer();
    if (konvaLayer) {
      konvaLayer.find('Transformer').forEach((tr) => {
        const transformer = tr as Konva.Transformer;
        if (transformer.nodes().includes(node)) {
          transformer.forceUpdate();
        }
      });
      konvaLayer.batchDraw();
    }
  };

  // Ensure Google Font is loaded and re-measure/redraw once font faces finish loading
  useEffect(() => {
    let cancelled = false;
    const handleFontsReady = () => {
      if (!cancelled) {
        setFontTick((t) => t + 1);
        requestAnimationFrame(() => {
          if (!cancelled) syncTextBoundsAndTransformer();
        });
      }
    };

    if (layer.fontFamily) {
      loadGoogleFont(layer.fontFamily).then(handleFontsReady);
    }
    if (typeof document === 'undefined' || !('fonts' in document)) return;

    document.fonts.ready.then(handleFontsReady);
    document.fonts.addEventListener?.('loadingdone', handleFontsReady);
    return () => {
      cancelled = true;
      document.fonts.removeEventListener?.('loadingdone', handleFontsReady);
    };
  }, [layer.fontFamily, layer.text, layer.fontSize]);

  // Keep Konva.Text & Transformer bounds synced whenever text/font properties change
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      syncTextBoundsAndTransformer();
    });
    return () => cancelAnimationFrame(raf);
  }, [
    fontTick,
    layer.text,
    layer.fontFamily,
    layer.fontSize,
    layer.fontWeight,
    layer.fontStyle,
    layer.letterSpacing,
    layer.lineHeight,
    layer.autoWidth,
    layer.width,
    layer.wordStyles,
  ]);

  let fontStyleString = 'normal';
  if (layer.fontWeight && layer.fontStyle === 'italic') {
    fontStyleString = `${layer.fontWeight} italic`;
  } else if (layer.fontWeight) {
    fontStyleString = `${layer.fontWeight}`;
  } else if (layer.fontStyle) {
    fontStyleString = layer.fontStyle;
  }

  const { width: textWidth, height: textHeight } = getLayerDimensions(layer);
  const offset = getOffsetForAnchor(layer.anchor, textWidth, textHeight);

  // Check if any per-word styles are active
  const hasWordStyles = Boolean(layer.wordStyles && Object.keys(layer.wordStyles).length > 0);

  if (hasWordStyles) {
    // Render multi-styled words inside a KonvaGroup
    const lines = (layer.text || '').split('\n');
    const lineHeightPx = layer.fontSize * (layer.lineHeight || 1.2);
    const letterSpacing = layer.letterSpacing || 0;
    const measureCtx =
      typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

    let globalWordIndex = 0;
    const renderedWords: Array<{
      key: string;
      text: string;
      x: number;
      y: number;
      fontFamily: string;
      fontSize: number;
      fontStyle: string;
      textDecoration: string;
      fill: string;
    }> = [];

    lines.forEach((lineStr, lineIdx) => {
      const tokens = lineStr.split(/(\s+)/).filter((t) => t.length > 0);
      const lineItems: Array<{
        wordIdx: number | null;
        token: string;
        width: number;
        fontFamily: string;
        fontSize: number;
        fontStyle: string;
        textDecoration: string;
        fill: string;
      }> = [];

      let totalLineW = 0;
      tokens.forEach((token) => {
        const isSpace = /^\s+$/.test(token);
        const wIdx = isSpace ? null : globalWordIndex++;
        const ws = wIdx !== null ? layer.wordStyles?.[wIdx] : undefined;

        const wFamily = ws?.fontFamily || layer.fontFamily;
        const wSize = ws?.fontSize || layer.fontSize;
        const wWeight = ws?.fontWeight || layer.fontWeight || 'normal';
        const wItalic = ws?.fontStyle || layer.fontStyle || 'normal';
        const wFontStyle = wItalic === 'italic' ? `${wWeight} italic` : `${wWeight}`;
        const wDecor = ws?.textDecoration || layer.textDecoration || 'none';
        const wColor = ws?.color || layer.color;

        let measuredW = token.length * wSize * 0.55;
        if (measureCtx) {
          measureCtx.font = `${wItalic === 'italic' ? 'italic ' : ''}${wWeight} ${wSize}px '${wFamily}', sans-serif`;
          measuredW = measureCtx.measureText(token).width + Math.max(0, token.length - 1) * letterSpacing;
        }

        lineItems.push({
          wordIdx: wIdx,
          token,
          width: measuredW,
          fontFamily: wFamily,
          fontSize: wSize,
          fontStyle: wFontStyle,
          textDecoration: wDecor,
          fill: wColor,
        });
        totalLineW += measuredW;
      });

      let startX = 0;
      if (layer.textAlign === 'center') {
        startX = Math.max(0, (textWidth - totalLineW) / 2);
      } else if (layer.textAlign === 'right') {
        startX = Math.max(0, textWidth - totalLineW);
      }

      let curX = startX;
      lineItems.forEach((item, tIdx) => {
        if (item.wordIdx !== null) {
          renderedWords.push({
            key: `${lineIdx}-${tIdx}-${item.wordIdx}`,
            text: item.token,
            x: curX,
            y: lineIdx * lineHeightPx,
            fontFamily: item.fontFamily,
            fontSize: item.fontSize,
            fontStyle: item.fontStyle,
            textDecoration: item.textDecoration,
            fill: item.fill,
          });
        }
        curX += item.width;
      });
    });

    return (
      <KonvaGroup
        ref={assignNodeRef}
        id={layer.id}
        name={layer.id}
        x={layer.x}
        y={layer.y}
        width={textWidth}
        height={textHeight}
        offsetX={offset.x}
        offsetY={offset.y}
        scaleX={layer.scaleX ?? 1}
        scaleY={layer.scaleY ?? 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        draggable={isDraggable}
        onClick={onSelect}
        onTap={onSelect}
        onDblClick={onDblClick}
        onTransformEnd={onTransformEnd}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      >
        {renderedWords.map((w) => (
          <KonvaText
            key={w.key}
            text={w.text}
            x={w.x}
            y={w.y}
            fontSize={w.fontSize}
            fontFamily={w.fontFamily}
            fontStyle={w.fontStyle}
            textDecoration={w.textDecoration}
            letterSpacing={letterSpacing}
            fill={w.fill}
            {...getFillGradientProps(layer.fillGradient, textWidth, textHeight)}
            {...getFillPatternProps(patternImg, textWidth, textHeight, false, -w.x, -w.y, layer.fillPatternProcedural, layer.fillPatternScale)}
            stroke={layer.stroke}
            strokeWidth={(layer.strokeWidth || 0) * 2}
            fillAfterStrokeEnabled={true}
            shadowColor={layer.shadowColor}
            shadowBlur={layer.shadowBlur}
            shadowOffset={{
              x: layer.shadowOffsetX || 0,
              y: layer.shadowOffsetY || 0,
            }}
            shadowOpacity={layer.shadowOpacity}
          />
        ))}
      </KonvaGroup>
    );
  }

  return (
    <KonvaText
      ref={assignNodeRef}
      id={layer.id}
      name={layer.id}
      text={layer.text}
      x={layer.x}
      y={layer.y}
      width={layer.autoWidth === false ? layer.width : undefined}
      offsetX={offset.x}
      offsetY={offset.y}
      scaleX={layer.scaleX ?? 1}
      scaleY={layer.scaleY ?? 1}
      fontSize={layer.fontSize}
      fontFamily={layer.fontFamily}
      fontStyle={fontStyleString}
      textDecoration={layer.textDecoration || 'none'}
      align={layer.textAlign || 'left'}
      letterSpacing={layer.letterSpacing || 0}
      lineHeight={layer.lineHeight || 1.2}
      fill={layer.color}
      {...getFillGradientProps(layer.fillGradient, layer.width || 300, layer.height || layer.fontSize * 1.3)}
      {...getFillPatternProps(patternImg, layer.width || 300, layer.height || layer.fontSize * 1.3, false, 0, 0, layer.fillPatternProcedural, layer.fillPatternScale)}
      stroke={layer.stroke}
      strokeWidth={(layer.strokeWidth || 0) * 2}
      fillAfterStrokeEnabled={true}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      globalCompositeOperation={layer.blendMode || 'source-over'}
      shadowColor={layer.shadowColor}
      shadowBlur={layer.shadowBlur}
      shadowOffset={{
        x: layer.shadowOffsetX || 0,
        y: layer.shadowOffsetY || 0,
      }}
      shadowOpacity={layer.shadowOpacity}
      wrap={layer.autoWidth === false ? "word" : "none"}
      draggable={isDraggable}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onDblClick}
      onTransformEnd={onTransformEnd}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
    />
  );
});
RenderTextLayer.displayName = 'RenderTextLayer';

// Subcomponent: Image Layer with async load and crop/fit
const RenderImageLayer = React.forwardRef<
  Konva.Image,
  {
    layer: ImageLayer;
    allLayers?: CanvasLayer[];
    isDraggable: boolean;
    onSelect: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
    onDragMove?: (e: Konva.KonvaEventObject<DragEvent>) => void;
    onDragEnd?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  }
>(({ layer, allLayers, isDraggable, onSelect, onTransformEnd, onDragMove, onDragEnd }, ref) => {
  const [rawImage, setImageObj] = useState<HTMLImageElement | null>(null);
  // What is drawn: the loaded picture with the layer's adjustments applied.
  const adjustmentsKey = JSON.stringify(layer.adjustments ?? null);
  const imageObj = React.useMemo(
    () => rawImage && adjustImage(rawImage, JSON.parse(adjustmentsKey) ?? undefined),
    [rawImage, adjustmentsKey]
  );
  const [maskImageObj, setMaskImageObj] = useState<HTMLImageElement | null>(null);
  const [maskedCanvas, setMaskedCanvas] = useState<HTMLCanvasElement | null>(null);

  const liveMask = layer.clippedToId
    ? allLayers?.find((l) => l.id === layer.clippedToId)
    : undefined;

  const liveMaskSrc =
    liveMask?.type === 'image'
      ? (liveMask as ImageLayer).src
      : layer.clipShape?.type === 'image'
      ? layer.clipShape.maskSrc
      : undefined;

  useEffect(() => {
    const maskSrc = liveMaskSrc;
    if (!maskSrc) {
      setMaskImageObj(null);
      return;
    }
    let cancelled = false;
    const isExternalUrl = /^https?:\/\//i.test(maskSrc);
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      if (!cancelled) setMaskImageObj(img);
    };
    img.onerror = () => {
      if (isExternalUrl && !cancelled) {
        const proxied = new window.Image();
        proxied.crossOrigin = 'Anonymous';
        proxied.onload = () => {
          if (!cancelled) setMaskImageObj(proxied);
        };
        proxied.src = `/api/image-proxy?url=${encodeURIComponent(maskSrc)}`;
      }
    };
    img.src = maskSrc;
    return () => {
      cancelled = true;
    };
  }, [liveMaskSrc]);

  useEffect(() => {
    if (!layer.src) return;
    let cancelled = false;
    const isExternalUrl = /^https?:\/\//i.test(layer.src);

    const img = new window.Image();
    img.crossOrigin = 'Anonymous';

    img.onload = () => {
      if (!cancelled) setImageObj(img);
    };

    img.onerror = () => {
      // If direct CORS load fails on an external URL, fall back to our image-proxy
      if (isExternalUrl && !cancelled) {
        const proxied = new window.Image();
        proxied.crossOrigin = 'Anonymous';
        proxied.onload = () => {
          if (!cancelled) setImageObj(proxied);
        };
        proxied.src = `/api/image-proxy?url=${encodeURIComponent(layer.src)}`;
      }
    };

    img.src = layer.src;
    return () => {
      cancelled = true;
    };
  }, [layer.src]);

  const imgOffset = getOffsetForAnchor(layer.anchor, layer.width, layer.height || 100);

  // Compute automatic object-fit: cover crop when dimensions differ from original image ratio
  let computedCrop = layer.crop;
  if (!computedCrop && imageObj && imageObj.naturalWidth > 0 && imageObj.naturalHeight > 0 && layer.fit !== 'fill') {
    const boxW = layer.width || imageObj.naturalWidth;
    const boxH = layer.height || imageObj.naturalHeight;
    const imgW = imageObj.naturalWidth;
    const imgH = imageObj.naturalHeight;
    const boxRatio = boxW / boxH;
    const imgRatio = imgW / imgH;

    if (Math.abs(imgRatio - boxRatio) > 0.01) {
      if (imgRatio > boxRatio) {
        const cropW = imgH * boxRatio;
        computedCrop = {
          x: (imgW - cropW) / 2,
          y: 0,
          width: cropW,
          height: imgH,
        };
      } else {
        const cropH = imgW / boxRatio;
        computedCrop = {
          x: 0,
          y: (imgH - cropH) / 2,
          width: imgW,
          height: cropH,
        };
      }
    }
  }

  const clip = layer.clipShape;
  const w = layer.width || 100;
  const h = layer.height || 100;

  // Resolve live mask geometry when clippedToId is active (Photoshop-style)
  const maskW = liveMask ? Math.max(1, (liveMask.width || 100) * (liveMask.scaleX ?? 1)) : w;
  const maskH = liveMask
    ? Math.max(
        1,
        (liveMask.height || (liveMask.type === 'text' ? (liveMask as TextLayer).fontSize * 1.3 : 100)) *
          (liveMask.scaleY ?? 1)
      )
    : h;
  const maskOff = liveMask
    ? getOffsetForAnchor(liveMask.anchor, liveMask.width || 100, liveMask.height || (liveMask.type === 'text' ? (liveMask as TextLayer).fontSize * 1.3 : 100))
    : { x: 0, y: 0 };
  const maskLeft = liveMask ? liveMask.x - maskOff.x * (liveMask.scaleX ?? 1) : layer.x - imgOffset.x;
  const maskTop = liveMask ? liveMask.y - maskOff.y * (liveMask.scaleY ?? 1) : layer.y - imgOffset.y;

  const isCompositeMask =
    (liveMask &&
      (liveMask.type === 'text' ||
        liveMask.type === 'image' ||
        liveMask.type === 'path' ||
        (liveMask.type === 'polygon' && Boolean((liveMask as ShapeLayer).shapeVariant)))) ||
    (!liveMask &&
      clip &&
      (clip.type === 'text' ||
        clip.type === 'image' ||
        clip.type === 'path' ||
        (clip.type === 'polygon' && Boolean(clip.shapeVariant))));

  useEffect(() => {
    if (!isCompositeMask || !imageObj) {
      setMaskedCanvas(null);
      return;
    }
    const maskKind = liveMask ? liveMask.type : clip?.type;
    if (maskKind === 'image' && !maskImageObj) {
      setMaskedCanvas(null);
      return;
    }

    const txtSource = liveMask?.type === 'text' ? (liveMask as TextLayer) : null;
    const fFamily = txtSource ? txtSource.fontFamily : clip?.fontFamily || 'Inter, sans-serif';
    if (maskKind === 'text' && fFamily) {
      loadGoogleFont(fFamily);
    }

    const targetW = liveMask ? maskW : w;
    const targetH = liveMask ? maskH : h;
    const scaleFactor = Math.min(2, Math.max(1, 1200 / Math.max(targetW, targetH, 1)));
    const cw = Math.max(1, Math.round(targetW * scaleFactor));
    const ch = Math.max(1, Math.round(targetH * scaleFactor));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(scaleFactor, scaleFactor);

    if (maskKind === 'text') {
      const fSize = (txtSource ? txtSource.fontSize : clip?.fontSize || 48) * (liveMask?.scaleY ?? 1);
      const fWeight = txtSource ? txtSource.fontWeight || '700' : clip?.fontWeight || '700';
      const fStyle = txtSource ? txtSource.fontStyle || 'normal' : clip?.fontStyle || 'normal';
      const lHeight = txtSource ? txtSource.lineHeight || 1.15 : clip?.lineHeight || 1.15;
      const rawAlign = txtSource ? txtSource.textAlign || 'center' : clip?.textAlign || 'center';
      const align: CanvasTextAlign = rawAlign === 'justify' ? 'left' : rawAlign;
      const textStr = txtSource ? txtSource.text || 'TEXT' : clip?.text || 'TEXT';

      ctx.font = `${fStyle} ${fWeight} ${fSize}px ${fFamily}`;
      ctx.fillStyle = '#000000';
      ctx.textBaseline = 'top';
      ctx.textAlign = align;

      const rawLines = textStr.split('\n');
      const lines: string[] = [];
      for (const rawLine of rawLines) {
        const words = rawLine.split(/\s+/);
        let current = '';
        for (const word of words) {
          const test = current ? `${current} ${word}` : word;
          if (ctx.measureText(test).width > targetW && current) {
            lines.push(current);
            current = word;
          } else {
            current = test;
          }
        }
        lines.push(current);
      }

      const drawX = align === 'center' ? targetW / 2 : align === 'right' ? targetW : 0;
      const lineH = fSize * lHeight;
      lines.forEach((lineText, idx) => {
        ctx.fillText(lineText, drawX, idx * lineH);
      });
    } else if (maskKind === 'image' && maskImageObj) {
      ctx.drawImage(maskImageObj, 0, 0, targetW, targetH);
    } else if (maskKind === 'path' || maskKind === 'polygon') {
      const pathMap: Record<string, string> = {
        arrow: 'M 0 35 L 60 35 L 60 15 L 100 50 L 60 85 L 60 65 L 0 65 Z',
        heart: 'M 50 90 C 20 70 0 50 0 28 C 0 12 13 0 28 0 C 38 0 46 6 50 14 C 54 6 62 0 72 0 C 87 0 100 12 100 28 C 100 50 80 70 50 90 Z',
        cross: 'M 35 0 L 65 0 L 65 35 L 100 35 L 100 65 L 65 65 L 65 100 L 35 100 L 35 65 L 0 65 L 0 35 L 35 35 Z',
      };
      const pSource = liveMask as PathLayer | undefined;
      const sSource = liveMask as ShapeLayer | undefined;
      const variant = sSource ? sSource.shapeVariant : clip?.shapeVariant;
      const d = (pSource?.data ?? clip?.data) || (variant ? pathMap[variant] : '');
      const vb = (pSource?.viewBox ?? clip?.viewBox) || [0, 0, 100, 100];
      if (d && typeof Path2D !== 'undefined') {
        ctx.save();
        ctx.scale(targetW / Math.max(1, vb[2] || 100), targetH / Math.max(1, vb[3] || 100));
        ctx.translate(-(vb[0] || 0), -(vb[1] || 0));
        ctx.fillStyle = '#000000';
        ctx.fill(new Path2D(d));
        ctx.restore();
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, targetW, targetH);
      }
    }

    ctx.globalCompositeOperation = 'source-in';

    if (liveMask) {
      const imgLeft = layer.x - imgOffset.x * (layer.scaleX ?? 1);
      const imgTop = layer.y - imgOffset.y * (layer.scaleY ?? 1);
      const relX = imgLeft - maskLeft;
      const relY = imgTop - maskTop;
      const drawW = w * (layer.scaleX ?? 1);
      const drawH = h * (layer.scaleY ?? 1);
      ctx.save();
      ctx.translate(relX + drawW / 2, relY + drawH / 2);
      ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
      ctx.translate(-drawW / 2, -drawH / 2);
      if (computedCrop) {
        ctx.drawImage(
          imageObj,
          computedCrop.x,
          computedCrop.y,
          computedCrop.width,
          computedCrop.height,
          0,
          0,
          drawW,
          drawH
        );
      } else {
        ctx.drawImage(imageObj, 0, 0, drawW, drawH);
      }
      ctx.restore();
    } else if (computedCrop) {
      ctx.drawImage(
        imageObj,
        computedCrop.x,
        computedCrop.y,
        computedCrop.width,
        computedCrop.height,
        0,
        0,
        targetW,
        targetH
      );
    } else {
      ctx.drawImage(imageObj, 0, 0, targetW, targetH);
    }
    ctx.restore();
    setMaskedCanvas(canvas);
  }, [
    isCompositeMask,
    liveMask,
    clip,
    imageObj,
    maskImageObj,
    w,
    h,
    maskW,
    maskH,
    maskLeft,
    maskTop,
    layer.x,
    layer.y,
    layer.scaleX,
    layer.scaleY,
    layer.rotation,
    imgOffset.x,
    imgOffset.y,
    computedCrop?.x,
    computedCrop?.y,
    computedCrop?.width,
    computedCrop?.height,
  ]);

  if (isCompositeMask) {
    if (liveMask) {
      return (
        <>
          <KonvaImage
            listening={false}
            image={(maskedCanvas || undefined) as HTMLImageElement | undefined}
            x={maskLeft}
            y={maskTop}
            width={maskW}
            height={maskH}
            rotation={liveMask.rotation || 0}
            opacity={layer.opacity ?? 1}
            globalCompositeOperation={layer.blendMode || 'source-over'}
          />
          <KonvaImage
            ref={ref}
            id={layer.id}
            name={layer.id}
            image={imageObj || undefined}
            x={layer.x}
            y={layer.y}
            width={w}
            height={h}
            offsetX={imgOffset.x}
            offsetY={imgOffset.y}
            scaleX={layer.scaleX ?? 1}
            scaleY={layer.scaleY ?? 1}
            rotation={layer.rotation || 0}
            opacity={0.001}
            draggable={isDraggable}
            onClick={onSelect}
            onTap={onSelect}
            onTransformEnd={onTransformEnd}
            onDragMove={onDragMove}
            onDragEnd={onDragEnd}
          />
        </>
      );
    }

    return (
      <KonvaImage
        ref={ref}
        id={layer.id}
        name={layer.id}
        image={(maskedCanvas || imageObj || undefined) as HTMLImageElement | undefined}
        x={layer.x}
        y={layer.y}
        width={w}
        height={h}
        offsetX={imgOffset.x}
        offsetY={imgOffset.y}
        scaleX={layer.scaleX ?? 1}
        scaleY={layer.scaleY ?? 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        draggable={isDraggable}
        onClick={onSelect}
        onTap={onSelect}
        onTransformEnd={onTransformEnd}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      />
    );
  }

  // Live vector clipping mask (rect, circle, star, polygon)
  if (liveMask) {
    const mShape = liveMask as ShapeLayer;
    const liveClipFunc = (ctx: CanvasRenderingContext2D) => {
      const nativeCtx = (ctx as unknown as { _context?: CanvasRenderingContext2D })._context || ctx;
      nativeCtx.translate(maskLeft + maskW / 2, maskTop + maskH / 2);
      nativeCtx.rotate(((liveMask.rotation || 0) * Math.PI) / 180);
      nativeCtx.translate(-maskW / 2, -maskH / 2);
      nativeCtx.beginPath();

      if (liveMask.type === 'circle') {
        nativeCtx.ellipse(maskW / 2, maskH / 2, maskW / 2, maskH / 2, 0, 0, Math.PI * 2);
      } else if (liveMask.type === 'star') {
        const pts = mShape.numPoints || 5;
        const outerR = Math.min(maskW, maskH) / 2;
        const innerR = outerR * 0.45;
        for (let i = 0; i < pts * 2; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const ang = (i * Math.PI) / pts - Math.PI / 2;
          const px = maskW / 2 + Math.cos(ang) * r;
          const py = maskH / 2 + Math.sin(ang) * r;
          if (i === 0) nativeCtx.moveTo(px, py);
          else nativeCtx.lineTo(px, py);
        }
        nativeCtx.closePath();
      } else if (liveMask.type === 'polygon') {
        const sides = mShape.sides || 3;
        const r = Math.min(maskW, maskH) / 2;
        for (let i = 0; i < sides; i++) {
          const ang = (i * Math.PI * 2) / sides - Math.PI / 2;
          const px = maskW / 2 + Math.cos(ang) * r;
          const py = maskH / 2 + Math.sin(ang) * r;
          if (i === 0) nativeCtx.moveTo(px, py);
          else nativeCtx.lineTo(px, py);
        }
        nativeCtx.closePath();
      } else {
        const r = Math.min(mShape.cornerRadius || 0, maskW / 2, maskH / 2);
        if (typeof nativeCtx.roundRect === 'function') {
          nativeCtx.roundRect(0, 0, maskW, maskH, r);
        } else {
          nativeCtx.rect(0, 0, maskW, maskH);
        }
      }
      nativeCtx.clip();
      // Reset transform so child KonvaImage draws in stage coordinates
      nativeCtx.translate(maskW / 2, maskH / 2);
      nativeCtx.rotate((-(liveMask.rotation || 0) * Math.PI) / 180);
      nativeCtx.translate(-(maskLeft + maskW / 2), -(maskTop + maskH / 2));
    };

    return (
      <KonvaGroup x={0} y={0} clipFunc={liveClipFunc as any}>
        <KonvaImage
          ref={ref}
          id={layer.id}
          name={layer.id}
          image={imageObj || undefined}
          x={layer.x}
          y={layer.y}
          width={w}
          height={h}
          offsetX={imgOffset.x}
          offsetY={imgOffset.y}
          scaleX={layer.scaleX ?? 1}
          scaleY={layer.scaleY ?? 1}
          rotation={layer.rotation || 0}
          opacity={layer.opacity ?? 1}
          globalCompositeOperation={layer.blendMode || 'source-over'}
          crop={computedCrop}
          draggable={isDraggable}
          onClick={onSelect}
          onTap={onSelect}
          onTransformEnd={onTransformEnd}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
        />
      </KonvaGroup>
    );
  }

  if (clip) {
    const clipFunc = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      if (clip.type === 'circle') {
        ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else if (clip.type === 'star') {
        const pts = clip.numPoints || 5;
        const outerR = Math.min(w, h) / 2;
        const innerR = outerR * 0.45;
        const cx = w / 2;
        const cy = h / 2;
        for (let i = 0; i < pts * 2; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const ang = (i * Math.PI) / pts - Math.PI / 2;
          const px = cx + r * Math.cos(ang);
          const py = cy + r * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (clip.type === 'polygon' && !['arrow', 'heart', 'cross'].includes(clip.shapeVariant || '')) {
        const sides = clip.sides || 3;
        const rx = w / 2;
        const ry = h / 2;
        for (let i = 0; i < sides; i++) {
          const ang = (i * 2 * Math.PI) / sides - Math.PI / 2;
          const px = rx + rx * Math.cos(ang);
          const py = ry + ry * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (clip.type === 'path' || (clip.type === 'polygon' && clip.shapeVariant)) {
        const pathMap: Record<string, string> = {
          arrow: 'M 0 35 L 60 35 L 60 15 L 100 50 L 60 85 L 60 65 L 0 65 Z',
          heart: 'M 50 90 C 20 70 0 50 0 28 C 0 12 13 0 28 0 C 38 0 46 6 50 14 C 54 6 62 0 72 0 C 87 0 100 12 100 28 C 100 50 80 70 50 90 Z',
          cross: 'M 35 0 L 65 0 L 65 35 L 100 35 L 100 65 L 65 65 L 65 100 L 35 100 L 35 65 L 0 65 L 0 35 L 35 35 Z',
        };
        const d = clip.data || (clip.shapeVariant ? pathMap[clip.shapeVariant] : '');
        const vb = clip.viewBox || [0, 0, 100, 100];
        if (d && typeof Path2D !== 'undefined') {
          ctx.save();
          ctx.scale(w / Math.max(1, vb[2] || 100), h / Math.max(1, vb[3] || 100));
          ctx.translate(-(vb[0] || 0), -(vb[1] || 0));
          const p2d = new Path2D(d);
          ctx.clip(p2d);
          ctx.restore();
          return;
        }
        ctx.rect(0, 0, w, h);
      } else {
        const r = Math.min(clip.cornerRadius || 0, w / 2, h / 2);
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(0, 0, w, h, r);
        } else {
          ctx.rect(0, 0, w, h);
        }
      }
      ctx.clip();
    };

    return (
      <KonvaGroup
        ref={ref as unknown as React.Ref<Konva.Group>}
        id={layer.id}
        name={layer.id}
        x={layer.x}
        y={layer.y}
        width={w}
        height={h}
        offsetX={imgOffset.x}
        offsetY={imgOffset.y}
        scaleX={layer.scaleX ?? 1}
        scaleY={layer.scaleY ?? 1}
        rotation={layer.rotation || 0}
        opacity={layer.opacity ?? 1}
        globalCompositeOperation={layer.blendMode || 'source-over'}
        clipFunc={clipFunc as any}
        draggable={isDraggable}
        onClick={onSelect}
        onTap={onSelect}
        onTransformEnd={onTransformEnd}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      >
        <KonvaImage
          x={0}
          y={0}
          image={imageObj || undefined}
          width={w}
          height={h}
          crop={computedCrop}
        />
      </KonvaGroup>
    );
  }

  return (
    <KonvaImage
      ref={ref}
      id={layer.id}
      name={layer.id}
      image={imageObj || undefined}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      offsetX={imgOffset.x}
      offsetY={imgOffset.y}
      scaleX={layer.scaleX ?? 1}
      scaleY={layer.scaleY ?? 1}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      globalCompositeOperation={layer.blendMode || 'source-over'}
      cornerRadius={layer.cornerRadii || layer.cornerRadius || 0}
      stroke={layer.stroke}
      strokeWidth={layer.strokeWidth || 0}
      shadowEnabled={Boolean(layer.shadowColor && layer.shadowColor !== 'transparent')}
      shadowForStrokeEnabled={false}
      shadowColor={layer.shadowColor === 'transparent' ? undefined : layer.shadowColor}
      shadowBlur={layer.shadowBlur ?? 12}
      shadowOffset={{
        x: layer.shadowOffsetX ?? 4,
        y: layer.shadowOffsetY ?? 6,
      }}
      shadowOpacity={layer.shadowOpacity ?? 0.5}
      crop={computedCrop}
      draggable={isDraggable}
      onClick={onSelect}
      onTap={onSelect}
      onTransformEnd={onTransformEnd}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
    />
  );
});
RenderImageLayer.displayName = 'RenderImageLayer';

// Subcomponent: Vector Icon Layer rendering exact Lucide SVG
const RenderIconLayer = React.forwardRef<
  Konva.Image,
  {
    layer: IconLayer;
    isDraggable: boolean;
    onSelect: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
    onDragMove?: (e: Konva.KonvaEventObject<DragEvent>) => void;
    onDragEnd?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  }
>(({ layer, isDraggable, onSelect, onTransformEnd, onDragMove, onDragEnd }, ref) => {
  const [svgImg, setSvgImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const strokeColor = layer.stroke && layer.stroke !== 'transparent' ? layer.stroke : '#39216C';
    const faDef = resolveFontAwesomeIcon(layer.iconName);

    let markup = '';
    if (faDef) {
      const faFill =
        layer.fill && layer.fill !== 'transparent' && layer.fill !== 'none'
          ? layer.fill
          : strokeColor;
      markup = fontAwesomeIconToSvgMarkup(faDef, faFill);
    } else if (layer.svgString && !layer.iconName) {
      const fillColor = layer.fill && layer.fill !== 'transparent' ? layer.fill : 'none';
      const strokeW = layer.strokeWidth ?? 2;
      markup = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round"><path d="${layer.svgString}"/></svg>`;
    } else {
      const IconComp = (LucideIcons as any)[layer.iconName] || LucideIcons.Star;
      const fillColor = layer.fill && layer.fill !== 'transparent' ? layer.fill : 'none';
      const strokeW = layer.strokeWidth ?? 2;
      const raw = renderToStaticMarkup(
        <IconComp
          width={256}
          height={256}
          color={strokeColor}
          strokeWidth={strokeW}
          fill={fillColor}
        />
      );
      markup = raw.includes('xmlns=')
        ? raw
        : raw.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    if (layer.fillPatternSrc && markup.includes('<svg')) {
      const patternDef = `<defs><pattern id="icon-bg-pattern" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="${layer.fillPatternSrc}" width="1" height="1" preserveAspectRatio="xMidYMid slice" /></pattern></defs>`;
      markup = markup.replace(/(<svg[^>]*>)/i, `$1${patternDef}`);
      markup = markup.replace(/fill="(?!none")[^"]*"/gi, 'fill="url(#icon-bg-pattern)"');
      if (!/fill="url\(#icon-bg-pattern\)"/.test(markup)) {
        markup = markup.replace(/<path /gi, '<path fill="url(#icon-bg-pattern)" ');
      }
    }

    const img = new window.Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    img.onload = () => setSvgImg(img);
  }, [layer.iconName, layer.svgString, layer.stroke, layer.strokeWidth, layer.fill, layer.fillPatternSrc]);

  const iconOffset = getOffsetForAnchor(layer.anchor, layer.width, layer.height || layer.width);

  return (
    <KonvaImage
      ref={ref}
      id={layer.id}
      name={layer.id}
      image={svgImg || undefined}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height || layer.width}
      offsetX={iconOffset.x}
      offsetY={iconOffset.y}
      scaleX={layer.scaleX ?? 1}
      scaleY={layer.scaleY ?? 1}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      globalCompositeOperation={layer.blendMode || 'source-over'}
      draggable={isDraggable}
      onClick={onSelect}
      onTap={onSelect}
      onTransformEnd={onTransformEnd}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
    />
  );
});
RenderIconLayer.displayName = 'RenderIconLayer';
