import { create } from 'zustand';
import {
  ColorConfig,
  CompositionConfig,
  CompositionMode,
  EngineId,
  EngineParams,
  GeneratorConfig,
  ParameterLocks,
  SliderKey,
} from '../types/generator';
import { defaultParamsFor, makeDefaultParameters, sanitizeParams } from '../types/parameters';
import { getPaletteById, PALETTES } from '../core/color';
import { sanitizeComposition } from '../core/composition';
import { DesignRecipe } from '../recipes/recipeTypes';
import { SeededRandom } from '../core/random';
import { ENGINES, getStyle } from '../engines';

export interface CreatedBackgroundItem {
  id: string;
  name: string;
  engine: EngineId;
  seed: number;
  dataUrl: string;
  backgroundColor: string;
  createdAt: number;
  configSnapshot?: {
    color: ColorConfig;
    composition: CompositionConfig;
    engineParams: EngineParams;
  };
}

const STORAGE_KEY = 'dezigner-created-backgrounds';

function loadSavedBackgrounds(): CreatedBackgroundItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedBackgrounds(items: CreatedBackgroundItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}

export interface GenerativeStoreState extends GeneratorConfig {
  locks: ParameterLocks;
  activeRecipeId: string | null;
  variationSeeds: number[];
  useDocumentDimensions: boolean;
  createdBackgrounds: CreatedBackgroundItem[];

  saveCreatedBackground: (item: Omit<CreatedBackgroundItem, 'id' | 'createdAt'>) => CreatedBackgroundItem;
  removeCreatedBackground: (id: string) => void;
  loadCreatedBackgroundForEdit: (item: CreatedBackgroundItem) => void;
  syncDimensions: (width: number, height: number) => void;
  setUseDocumentDimensions: (useDoc: boolean, docWidth: number, docHeight: number) => void;
  setEngine: (engine: EngineId) => void;
  setStyle: (styleId: string) => void;
  setParam: (key: SliderKey, value: number) => void;
  setColorConfig: (updates: Partial<ColorConfig>) => void;
  selectPalette: (paletteId: string) => void;
  setCompositionMode: (mode: CompositionMode) => void;
  setSafeArea: (size: number) => void;
  setSeed: (seed: number) => void;
  toggleLock: (key: keyof ParameterLocks) => void;
  applyRecipe: (recipe: DesignRecipe) => void;
  randomize: () => void;
  regenerateVariations: () => void;
  selectVariationSeed: (seed: number) => void;
}

const DEFAULT_PALETTE = PALETTES[0];

function makeVariationSeeds(baseSeed: number): number[] {
  const rng = new SeededRandom(baseSeed + 7919);
  return [rng.int(1000, 99999), rng.int(1000, 99999), rng.int(1000, 99999), rng.int(1000, 99999)];
}

function paletteColor(paletteId: string): ColorConfig {
  const pal = getPaletteById(paletteId);
  return { paletteId: pal.id, colors: [...pal.colors], backgroundColor: pal.background };
}

export const useGenerativeStore = create<GenerativeStoreState>((set, get) => ({
  engine: 'wave',
  seed: 3101,
  width: 1080,
  height: 1350,
  color: paletteColor(DEFAULT_PALETTE.id),
  composition: { mode: 'top-text', safeAreaSize: 0.4 },
  parameters: { ...makeDefaultParameters(), wave: { ...defaultParamsFor('wave', 'swoosh'), detail: 55, scale: 45 } },
  locks: { colors: false, style: false },
  activeRecipeId: 'corporate-swoosh',
  variationSeeds: makeVariationSeeds(3101),
  useDocumentDimensions: true,
  createdBackgrounds: loadSavedBackgrounds(),

  saveCreatedBackground: (item) => {
    const entry: CreatedBackgroundItem = {
      ...item,
      id: `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    const existing = get().createdBackgrounds.filter((b) => b.dataUrl !== item.dataUrl);
    const next = [entry, ...existing].slice(0, 12);
    persistSavedBackgrounds(next);
    set({ createdBackgrounds: next });
    return entry;
  },

  removeCreatedBackground: (id) => {
    const next = get().createdBackgrounds.filter((b) => b.id !== id);
    persistSavedBackgrounds(next);
    set({ createdBackgrounds: next });
  },

  loadCreatedBackgroundForEdit: (item) =>
    set((state) => {
      const engine: EngineId = ENGINES[item.engine] ? item.engine : 'wave';
      const snap = item.configSnapshot;
      // Backgrounds saved by the older studio have no usable snapshot: keep engine and seed only.
      const hasParams = Boolean(snap?.engineParams && typeof snap.engineParams.style === 'string');
      return {
        engine,
        seed: item.seed,
        activeRecipeId: null,
        variationSeeds: makeVariationSeeds(item.seed),
        color: snap?.color?.colors?.length ? { ...snap.color } : { ...state.color, backgroundColor: item.backgroundColor },
        composition: snap?.composition ? sanitizeComposition(snap.composition) : state.composition,
        parameters: hasParams
          ? { ...state.parameters, [engine]: sanitizeParams(engine, snap!.engineParams) }
          : state.parameters,
      };
    }),

  syncDimensions: (width, height) => {
    if (get().useDocumentDimensions) set({ width: Math.max(100, width), height: Math.max(100, height) });
  },

  setUseDocumentDimensions: (useDocumentDimensions, docWidth, docHeight) =>
    set({ useDocumentDimensions, ...(useDocumentDimensions ? { width: docWidth, height: docHeight } : {}) }),

  setEngine: (engine) => set({ engine, activeRecipeId: null }),

  setStyle: (styleId) =>
    set((state) => {
      const style = getStyle(state.engine, styleId);
      return {
        activeRecipeId: null,
        parameters: {
          ...state.parameters,
          [state.engine]: { ...state.parameters[state.engine], style: style.id, grain: style.grain ?? 0 },
        },
      };
    }),

  setParam: (key, value) =>
    set((state) => ({
      activeRecipeId: null,
      parameters: {
        ...state.parameters,
        [state.engine]: { ...state.parameters[state.engine], [key]: Math.max(0, Math.min(100, value)) },
      },
    })),

  setColorConfig: (updates) => set((state) => ({ activeRecipeId: null, color: { ...state.color, ...updates } })),

  selectPalette: (paletteId) => set({ activeRecipeId: null, color: paletteColor(paletteId) }),

  setCompositionMode: (mode) => set((state) => ({ composition: { ...state.composition, mode } })),

  setSafeArea: (size) => set((state) => ({ composition: { ...state.composition, safeAreaSize: Math.max(0.2, Math.min(0.6, size)) } })),

  setSeed: (seed) => {
    const clean = Math.max(1, Math.round(seed) || 1);
    set({ seed: clean, variationSeeds: makeVariationSeeds(clean) });
  },

  toggleLock: (key) => set((state) => ({ locks: { ...state.locks, [key]: !state.locks[key] } })),

  applyRecipe: (recipe) =>
    set((state) => {
      const engine = ENGINES[recipe.engine] ? recipe.engine : 'wave';
      const style = getStyle(engine, recipe.style);
      return {
        engine,
        activeRecipeId: recipe.id,
        seed: recipe.seed,
        variationSeeds: makeVariationSeeds(recipe.seed),
        parameters: {
          ...state.parameters,
          [engine]: sanitizeParams(engine, { ...defaultParamsFor(engine, style.id), ...recipe.params, style: style.id }),
        },
        color: state.locks.colors ? state.color : paletteColor(recipe.paletteId),
        composition: { ...state.composition, mode: recipe.compositionMode },
      };
    }),

  randomize: () =>
    set((state) => {
      const nextSeed = Math.floor(1000 + Math.random() * 98000);
      const rng = new SeededRandom(nextSeed);
      const current = state.parameters[state.engine];
      const styles = ENGINES[state.engine].styles;
      const style = state.locks.style ? getStyle(state.engine, current.style) : rng.pick(styles);
      const params: EngineParams = {
        style: style.id,
        detail: rng.int(30, 75),
        scale: rng.int(30, 75),
        depth: rng.int(35, 80),
        grain: style.grain ?? 0,
      };
      return {
        seed: nextSeed,
        activeRecipeId: null,
        variationSeeds: makeVariationSeeds(nextSeed),
        color: state.locks.colors ? state.color : paletteColor(rng.pick(PALETTES).id),
        parameters: { ...state.parameters, [state.engine]: params },
      };
    }),

  regenerateVariations: () =>
    set((state) => ({ variationSeeds: makeVariationSeeds(state.seed + Math.floor(Math.random() * 10000)) })),

  selectVariationSeed: (seed) => set({ seed, activeRecipeId: null }),
}));

/** The current generator config, for rendering. */
export function selectGeneratorConfig(state: GenerativeStoreState): GeneratorConfig {
  return {
    engine: state.engine,
    seed: state.seed,
    width: state.width,
    height: state.height,
    color: state.color,
    composition: state.composition,
    parameters: state.parameters,
  };
}
