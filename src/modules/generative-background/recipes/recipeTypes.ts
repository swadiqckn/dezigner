import { CompositionMode, EngineId, EngineParams } from '../types/generator';

/** A curated look: one style, one palette and tuned sliders. */
export interface DesignRecipe {
  id: string;
  name: string;
  engine: EngineId;
  style: string;
  params?: Partial<Omit<EngineParams, 'style'>>;
  paletteId: string;
  compositionMode: CompositionMode;
  seed: number;
}
