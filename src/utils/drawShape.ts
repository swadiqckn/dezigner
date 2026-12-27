import type { ShapePreset } from '@/constants/elements';
import type { CanvasLayer } from '@/types/editor';

interface Point {
  x: number;
  y: number;
}

/** Circles, stars and regular polygons are always drawn as wide as they are high. */
const isRound = (p: ShapePreset) =>
  p.type === 'circle' ||
  p.type === 'star' ||
  (p.type === 'polygon' && !['arrow', 'heart', 'cross'].includes(p.shapeVariant || ''));

/** The shape a tool draws for a drag. `even` keeps it square, or a line at a multiple of 45 degrees. */
export function shapeFromDrag(preset: ShapePreset, color: string, from: Point, to: Point, even: boolean): Partial<CanvasLayer> {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const outlined = preset.fill === 'transparent';
  const look = {
    type: preset.type,
    name: preset.name,
    fill: outlined ? 'transparent' : color,
    stroke: preset.stroke ? color : undefined,
    strokeWidth: preset.strokeWidth,
    sides: preset.sides,
    shapeVariant: preset.shapeVariant,
    numPoints: preset.numPoints,
  };

  if (preset.type === 'line') {
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (even) angle = Math.round(angle / 45) * 45;
    return {
      ...look,
      x: Math.round(from.x),
      y: Math.round(from.y),
      width: Math.max(1, Math.round(Math.hypot(dx, dy))),
      height: 1,
      rotation: Math.round(angle),
    } as Partial<CanvasLayer>;
  }

  let width = Math.max(1, Math.round(Math.abs(dx)));
  let height = Math.max(1, Math.round(Math.abs(dy)));
  if (even || isRound(preset)) width = height = Math.max(width, height);
  const left = Math.round(dx < 0 ? from.x - width : from.x);
  const top = Math.round(dy < 0 ? from.y - height : from.y);
  const half = Math.min(width, height) / 2;
  // A rectangle is placed by its centre, every other shape by its top left corner
  const centred = preset.type === 'rect';
  return {
    ...look,
    cornerRadius: preset.pill ? half : preset.cornerRadius && Math.min(preset.cornerRadius, half),
    x: centred ? left + width / 2 : left,
    y: centred ? top + height / 2 : top,
    width,
    height,
  } as Partial<CanvasLayer>;
}

/** What a click without a drag gives: the shape at its usual size, around the point. */
export function shapeAtPoint(preset: ShapePreset, color: string, at: Point): Partial<CanvasLayer> {
  const w = preset.width / 2;
  const h = preset.type === 'line' ? 0 : preset.height / 2;
  return shapeFromDrag(preset, color, { x: at.x - w, y: at.y - h }, { x: at.x + w, y: at.y + h }, false);
}
