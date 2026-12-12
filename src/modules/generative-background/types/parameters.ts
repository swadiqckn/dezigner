import { EngineId, EngineParameterMap, EngineParams, SliderKey } from './generator';
import { ENGINES, ENGINE_ORDER, getStyle } from '../engines';

export function defaultParamsFor(engine: EngineId, styleId?: string): EngineParams {
  const style = getStyle(engine, styleId || ENGINES[engine].styles[0].id);
  return { style: style.id, detail: 50, scale: 50, depth: 55, grain: style.grain ?? 0 };
}

export function makeDefaultParameters(): EngineParameterMap {
  const map = {} as EngineParameterMap;
  for (const id of ENGINE_ORDER) map[id] = defaultParamsFor(id);
  return map;
}

/** Repairs parameters saved by older versions or edited by hand. */
export function sanitizeParams(engine: EngineId, raw: Partial<EngineParams> | undefined): EngineParams {
  const base = defaultParamsFor(engine, raw?.style);
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : d);
  return {
    style: base.style,
    detail: num(raw?.detail, base.detail),
    scale: num(raw?.scale, base.scale),
    depth: num(raw?.depth, base.depth),
    grain: num(raw?.grain, base.grain),
  };
}

export const SLIDER_KEYS: SliderKey[] = ['detail', 'scale', 'depth', 'grain'];
