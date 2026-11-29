import { create } from 'zustand';
import {
  BeginnerParams,
  ColorConfig,
  CompositionConfig,
  CompositionMode,
  ControlMode,
  EngineId,
  EngineParameterMap,
  GeneratorConfig,
} from '../types/generator';
import { DEFAULT_ENGINE_PARAMETERS, ENGINE_CONTROL_SPECS } from '../types/parameters';
import { getPaletteById, PALETTES } from '../core/color';
import { COMPOSITION_MODES, getDefaultFocalForMode } from '../core/composition';
import { DesignRecipe } from '../recipes/recipeTypes';
import { SeededRandom } from '../core/random';

export interface CreatedBackgroundItem {
  id: string;
  name: string;
  engine: EngineId;
  seed: number;
  dataUrl: string;
  backgroundColor: string;
  createdAt: number;
  configSnapshot?: {
    controlMode: ControlMode;
    beginner: BeginnerParams;
    color: ColorConfig;
    composition: CompositionConfig;
    engineParams: EngineParameterMap[EngineId];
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
  activeRecipeId: string | null;
  variationSeeds: number[];
  useDocumentDimensions: boolean;
  createdBackgrounds: CreatedBackgroundItem[];

  // Actions
  saveCreatedBackground: (item: Omit<CreatedBackgroundItem, 'id' | 'createdAt'>) => CreatedBackgroundItem;
  removeCreatedBackground: (id: string) => void;
  loadCreatedBackgroundForEdit: (item: CreatedBackgroundItem) => void;
  syncDimensions: (width: number, height: number) => void;
  setUseDocumentDimensions: (useDoc: boolean, docWidth: number, docHeight: number) => void;
  setEngine: (engine: EngineId) => void;
  setControlMode: (mode: ControlMode) => void;
  setBeginnerParam: <K extends keyof BeginnerParams>(key: K, value: number) => void;
  setEngineParam: (key: string, value: number | string | boolean) => void;
  setColorConfig: (updates: Partial<ColorConfig>) => void;
  selectPalette: (paletteId: string) => void;
  setCompositionConfig: (updates: Partial<CompositionConfig>) => void;
  setCompositionMode: (mode: CompositionMode) => void;
  setSeed: (seed: number) => void;
  toggleLock: (key: 'colors' | 'composition' | 'background' | 'shapeCount') => void;
  toggleParamLock: (paramKey: string) => void;
  applyRecipe: (recipe: DesignRecipe) => void;
  randomize: () => void;
  regenerateVariations: () => void;
  selectVariationSeed: (seed: number) => void;
}

const DEFAULT_PALETTE = PALETTES[0];

const INITIAL_CONFIG: GeneratorConfig = {
  engine: 'wave',
  seed: 12345,
  width: 1080,
  height: 1350,
  controlMode: 'beginner',
  beginner: {
    style: 20,
    complexity: 45,
    density: 50,
    depth: 65,
    smoothness: 85,
    variation: 35,
  },
  color: {
    paletteId: DEFAULT_PALETTE.id,
    colors: [...DEFAULT_PALETTE.colors],
    backgroundColor: DEFAULT_PALETTE.background,
    fillMode: 'linear-gradient',
    gradientAngle: 135,
    opacity: 0.92,
  },
  composition: {
    mode: 'balanced',
    safeAreaSize: 0.35,
    focalX: 0.5,
    focalY: 0.5,
    visualDensity: 0.85,
    balance: 0.75,
  },
  parameters: JSON.parse(JSON.stringify(DEFAULT_ENGINE_PARAMETERS)),
  locks: {
    colors: false,
    composition: false,
    background: false,
    shapeCount: false,
    lockedKeys: {},
  },
};

function makeVariationSeeds(baseSeed: number): number[] {
  const rng = new SeededRandom(baseSeed + 7919);
  return [
    rng.int(1000, 99999),
    rng.int(1000, 99999),
    rng.int(1000, 99999),
    rng.int(1000, 99999),
  ];
}

export const useGenerativeStore = create<GenerativeStoreState>((set, get) => ({
  ...INITIAL_CONFIG,
  activeRecipeId: 'corporate-flow',
  variationSeeds: makeVariationSeeds(INITIAL_CONFIG.seed),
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
      if (item.configSnapshot) {
        return {
          engine: item.engine,
          seed: item.seed,
          activeRecipeId: null,
          variationSeeds: makeVariationSeeds(item.seed),
          controlMode: item.configSnapshot.controlMode,
          beginner: { ...item.configSnapshot.beginner },
          color: { ...item.configSnapshot.color },
          composition: { ...item.configSnapshot.composition },
          parameters: {
            ...state.parameters,
            [item.engine]: { ...item.configSnapshot.engineParams },
          },
        };
      }
      return {
        engine: item.engine,
        seed: item.seed,
        activeRecipeId: null,
        variationSeeds: makeVariationSeeds(item.seed),
        color: {
          ...state.color,
          backgroundColor: item.backgroundColor,
        },
      };
    }),

  syncDimensions: (width, height) => {
    if (get().useDocumentDimensions) {
      set({ width: Math.max(100, width), height: Math.max(100, height) });
    }
  },

  setUseDocumentDimensions: (useDocumentDimensions, docWidth, docHeight) =>
    set({
      useDocumentDimensions,
      ...(useDocumentDimensions ? { width: docWidth, height: docHeight } : {}),
    }),

  setEngine: (engine) => set({ engine, activeRecipeId: null }),

  setControlMode: (controlMode) => set({ controlMode }),

  setBeginnerParam: (key, value) =>
    set((state) => ({
      activeRecipeId: null,
      beginner: { ...state.beginner, [key]: value },
    })),

  setEngineParam: (key, value) =>
    set((state) => ({
      activeRecipeId: null,
      parameters: {
        ...state.parameters,
        [state.engine]: {
          ...state.parameters[state.engine],
          [key]: value,
        },
      },
    })),

  setColorConfig: (updates) =>
    set((state) => ({
      activeRecipeId: null,
      color: { ...state.color, ...updates },
    })),

  selectPalette: (paletteId) => {
    const pal = getPaletteById(paletteId);
    set((state) => ({
      activeRecipeId: null,
      color: {
        ...state.color,
        paletteId: pal.id,
        colors: [...pal.colors],
        backgroundColor: state.locks.background ? state.color.backgroundColor : pal.background,
      },
    }));
  },

  setCompositionConfig: (updates) =>
    set((state) => ({
      activeRecipeId: null,
      composition: { ...state.composition, ...updates },
    })),

  setCompositionMode: (mode) => {
    const focal = getDefaultFocalForMode(mode);
    set((state) => ({
      activeRecipeId: null,
      composition: {
        ...state.composition,
        mode,
        focalX: focal.focalX,
        focalY: focal.focalY,
      },
    }));
  },

  setSeed: (seed) => {
    const clean = Math.max(1, Math.round(seed) || 1);
    set({ seed: clean, variationSeeds: makeVariationSeeds(clean) });
  },

  toggleLock: (key) =>
    set((state) => ({
      locks: {
        ...state.locks,
        [key]: !state.locks[key],
      },
    })),

  toggleParamLock: (paramKey) =>
    set((state) => ({
      locks: {
        ...state.locks,
        lockedKeys: {
          ...state.locks.lockedKeys,
          [paramKey]: !state.locks.lockedKeys[paramKey],
        },
      },
    })),

  applyRecipe: (recipe) =>
    set((state) => {
      const mergedParams: EngineParameterMap = {
        ...state.parameters,
        [recipe.engine]: {
          ...DEFAULT_ENGINE_PARAMETERS[recipe.engine],
          ...recipe.parameters,
        },
      };
      const focal = getDefaultFocalForMode(recipe.compositionMode);
      return {
        engine: recipe.engine,
        activeRecipeId: recipe.id,
        seed: recipe.seed,
        variationSeeds: makeVariationSeeds(recipe.seed),
        controlMode: 'advanced',
        parameters: mergedParams,
        color: state.locks.colors
          ? state.color
          : {
              ...state.color,
              paletteId: recipe.paletteId,
              colors: [...recipe.palette],
              backgroundColor: state.locks.background
                ? state.color.backgroundColor
                : recipe.backgroundColor,
              fillMode: recipe.fillMode,
              gradientAngle: recipe.gradientAngle,
            },
        composition: state.locks.composition
          ? state.composition
          : {
              ...state.composition,
              mode: recipe.compositionMode,
              focalX: focal.focalX,
              focalY: focal.focalY,
            },
      };
    }),

  randomize: () =>
    set((state) => {
      const nextSeed = Math.floor(1000 + Math.random() * 98000);
      const rng = new SeededRandom(nextSeed);

      // Colors
      let nextColor = state.color;
      if (!state.locks.colors) {
        const pal = rng.pick(PALETTES);
        nextColor = {
          ...state.color,
          paletteId: pal.id,
          colors: [...pal.colors],
          backgroundColor: state.locks.background ? state.color.backgroundColor : pal.background,
          gradientAngle: rng.int(0, 72) * 5,
        };
      }

      // Composition
      let nextComp = state.composition;
      if (!state.locks.composition) {
        const mode = rng.pick(COMPOSITION_MODES).id;
        const focal = getDefaultFocalForMode(mode);
        nextComp = {
          ...state.composition,
          mode,
          focalX: focal.focalX,
          focalY: focal.focalY,
        };
      }

      // Beginner params
      const nextBeginner: BeginnerParams = {
        style: state.locks.lockedKeys['style'] ? state.beginner.style : rng.int(5, 95),
        complexity: state.locks.lockedKeys['complexity'] ? state.beginner.complexity : rng.int(20, 85),
        density: state.locks.shapeCount || state.locks.lockedKeys['density'] ? state.beginner.density : rng.int(25, 85),
        depth: state.locks.lockedKeys['depth'] ? state.beginner.depth : rng.int(35, 90),
        smoothness: state.locks.lockedKeys['smoothness'] ? state.beginner.smoothness : rng.int(30, 95),
        variation: state.locks.lockedKeys['variation'] ? state.beginner.variation : rng.int(10, 90),
      };

      // Advanced params for active engine
      const currentEngineParams = { ...state.parameters[state.engine] } as Record<string, unknown>;
      const specs = ENGINE_CONTROL_SPECS[state.engine];
      const countKeys = new Set(['layerCount', 'shapeCount', 'circleCount', 'blobCount', 'particleCount', 'pointCount']);

      for (const spec of specs) {
        if (state.locks.lockedKeys[spec.key]) continue;
        if (state.locks.shapeCount && countKeys.has(spec.key)) continue;

        if (spec.type === 'range' && spec.min !== undefined && spec.max !== undefined) {
          const step = spec.step || 1;
          const raw = rng.range(spec.min, spec.max);
          const snapped = Math.round(raw / step) * step;
          currentEngineParams[spec.key] = Number(snapped.toFixed(4));
        } else if (spec.type === 'select' && spec.options && spec.options.length > 0) {
          currentEngineParams[spec.key] = rng.pick(spec.options).value;
        } else if (spec.type === 'boolean') {
          currentEngineParams[spec.key] = rng.next() > 0.35;
        }
      }

      return {
        seed: nextSeed,
        activeRecipeId: null,
        variationSeeds: makeVariationSeeds(nextSeed),
        color: nextColor,
        composition: nextComp,
        beginner: nextBeginner,
        parameters: {
          ...state.parameters,
          [state.engine]: currentEngineParams,
        },
      };
    }),

  regenerateVariations: () =>
    set((state) => ({
      variationSeeds: makeVariationSeeds(state.seed + Math.floor(Math.random() * 10000)),
    })),

  selectVariationSeed: (seed) => set({ seed, activeRecipeId: null }),
}));
