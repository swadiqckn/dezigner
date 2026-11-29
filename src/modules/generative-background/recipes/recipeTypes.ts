import {
  ColorFillMode,
  CompositionMode,
  EngineId,
  EngineParameterMap,
} from '../types/generator';

export interface DesignRecipe<T extends EngineId = EngineId> {
  id: string;
  name: string;
  engine: T;
  version: number;
  description: string;
  parameters: Partial<EngineParameterMap[T]>;
  paletteId: string;
  palette: string[];
  backgroundColor: string;
  fillMode: ColorFillMode;
  gradientAngle: number;
  compositionMode: CompositionMode;
  seed: number;
}
