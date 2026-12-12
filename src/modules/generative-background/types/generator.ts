export type EngineId =
  | 'wave'
  | 'geometric'
  | 'radial'
  | 'organic'
  | 'particle'
  | 'mesh'
  | 'aurora'
  | 'grunge'
  | 'pattern'
  | 'light';

/** Where the poster's text goes. The generator keeps that area calm. */
export type CompositionMode =
  | 'balanced'
  | 'top-text'
  | 'bottom-text'
  | 'left-text'
  | 'right-text'
  | 'center-focus';

export interface PaletteDefinition {
  id: string;
  name: string;
  background: string;
  /** Five colours forming a tonal ramp. */
  colors: string[];
}

export interface ColorConfig {
  paletteId: string;
  colors: string[];
  backgroundColor: string;
}

export interface CompositionConfig {
  mode: CompositionMode;
  /** Share of the canvas kept calm for text, 0.2 to 0.6. */
  safeAreaSize: number;
}

/** Every engine is driven by one style choice and four 0-100 sliders. */
export interface EngineParams {
  style: string;
  detail: number;
  scale: number;
  depth: number;
  grain: number;
}

export type SliderKey = 'detail' | 'scale' | 'depth' | 'grain';

export type EngineParameterMap = Record<EngineId, EngineParams>;

/** What Randomize keeps. */
export interface ParameterLocks {
  colors: boolean;
  style: boolean;
}

export interface GeneratorConfig {
  engine: EngineId;
  seed: number;
  width: number;
  height: number;
  color: ColorConfig;
  composition: CompositionConfig;
  parameters: EngineParameterMap;
}

export interface GeneratedSvgResult {
  svg: string;
  width: number;
  height: number;
  engine: EngineId;
  seed: number;
  layerCount: number;
  elementCount: number;
  /** The background colour actually painted (glow styles may deepen it). */
  background: string;
}
