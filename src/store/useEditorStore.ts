import { create } from 'zustand';
import {
  ColorSet,
  ColorVariable, 
  ImageLayer,
  ImageAdjustments,
  CanvasLayer, 
  CanvasBackground, 
  CanvasDimensions, 
  PosterTemplate, 
  ERPExternalConfig,
  NewLayerInput,
  TextLayer,
  GroupLayer,
  CustomFontItem,
  ProjectWorkFile,
  TemplateLayerVariable,
  DesignComponentFile,
  DesignVersion,
} from '@/types/editor';
import { POSTER_TEMPLATES } from '@/constants/templates';
import { getAlignedPosition, getAlignedPositionInBounds, getOffsetForAnchor, getVisualBounds } from '@/utils/transformUtils';
import { loadGoogleFont } from '@/constants/fonts';
import { rowValue } from '@/utils/csvUtils';
import { applyLooks, captureVersion, makeVersion, packVersions, unpackVersions } from '@/utils/versions';
import { turnHue } from '@/utils/colorUtils';
import { adopt, countColors, recolor, relink } from '@/utils/colorVariables';
import { followColor } from '@/utils/imageAdjust';
import { toPosterRows, tiedLayerValues } from '@/utils/posterRows';

interface HistorySnapshot {
  layers: CanvasLayer[];
  canvas: {
    width: number;
    height: number;
    background: CanvasBackground;
  };
  title: string;
  versions: DesignVersion[];
  activeVersion: number;
  colorVariables: ColorVariable[];
  colorSets: ColorSet[];
}

export type SidebarTab = 
  | 'text' 
  | 'elements' 
  | 'uploads' 
  | 'background' 
  | 'layers' 
  | 'erp';

interface EditorState {
  // Canvas configuration
  title: string;
  width: number;
  height: number;
  background: CanvasBackground;
  presetName: string;

  // Layers & Selection
  layers: CanvasLayer[];
  selectedLayerIds: string[];
  clipboard: CanvasLayer[];

  // Versions: empty while the design has a single look. The active one is
  // edited on the canvas and stored back when leaving it.
  versions: DesignVersion[];
  activeVersion: number;

  // Viewport
  zoom: number;
  pan: { x: number; y: number };

  // Guides & Grid
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: number;
  showRulers: boolean;
  showGuides: boolean;

  // Shape tool: the id of the preset being drawn (see constants/elements), or null
  drawTool: string | null;
  drawColor: string;
  setDrawTool: (id: string | null) => void;
  setDrawColor: (color: string) => void;

  // Active UI tab & modals
  activeTab: SidebarTab;
  isMobileDrawerOpen: boolean;
  isPropertiesDrawerOpen: boolean;
  isExportModalOpen: boolean;
  isPreviewModalOpen: boolean;
  isErpModalOpen: boolean;
  isShortcutsModalOpen: boolean;
  isCreateNewModalOpen: boolean;
  isBulkModalOpen: boolean;
  isGenerativeStudioOpen: boolean;
  activeMobileProperty: string | null;
  isMobileTextTemplatesOpen: boolean;

  // Bulk Preview & Per-Entry Override Cache
  bulkRows: Array<Record<string, string>>;
  /** Shares a cell such as "A, B" out over the layers of its variable. */
  bulkSplitCommas: boolean;
  bulkActiveIndex: number | null;
  bulkBaseLayers: CanvasLayer[] | null;
  bulkOverrides: Record<number, CanvasLayer[]>;

  // ERP integration metadata
  erpMeta?: {
    tenantId?: string;
    tenantName?: string;
    callbackUrl?: string;
    isExternalInjection?: boolean;
  };

  // Undo / Redo
  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];

  // Actions
  setTitle: (title: string) => void;
  setCanvasSize: (width: number, height: number, presetName?: string) => void;
  setCanvasBackground: (bg: CanvasBackground) => void;

  // Colour variables (see utils/colorVariables)
  colorVariables: ColorVariable[];
  colorSets: ColorSet[];
  addColorVariable: (value: string) => void;
  /** Makes variables of the colours used more than once; returns how many. */
  createVariablesFromDesign: () => number;
  updateColorVariable: (id: string, changes: { name?: string; value?: string }, pushToHistory?: boolean) => void;
  removeColorVariable: (id: string) => void;
  saveColorSet: (name: string) => void;
  applyColorSet: (id: string) => void;
  removeColorSet: (id: string) => void;
  /** Turns the hue of every variable by the same number of degrees. */
  turnVariableHues: (degrees: number) => void;
  
  // Layer CRUD
  addLayer: (layer: NewLayerInput) => string;
  updateLayer: (id: string, updates: Partial<CanvasLayer>, pushToHistory?: boolean) => void;
  updateMultipleLayers: (items: { id: string; updates: Partial<CanvasLayer> }[]) => void;
  deleteLayer: (id: string) => void;
  deleteSelectedLayers: () => void;
  duplicateLayer: (id: string) => void;
  duplicateSelected: () => void;
  /** Adds a piece taken from an image layer just above it, with the original's changes, as one undo step. */
  extractFromImage: (sourceId: string, piece: Omit<ImageLayer, 'id'>, changes?: Partial<ImageLayer>) => void;
  toggleLock: (id: string) => void;
  toggleVisibility: (id: string) => void;
  renameLayer: (id: string, name: string) => void;

  // Selection
  setSelectedLayerIds: (ids: string[]) => void;
  toggleSelection: (id: string, multiSelect?: boolean) => void;
  clearSelection: () => void;
  selectAll: () => void;

  // Grouping
  groupSelectedLayers: (name?: string) => string | null;
  ungroupLayer: (groupId: string) => void;
  clipImageToShape: () => void;
  releaseImageClip: (imageId: string) => void;

  // Layer ordering
  reorderLayer: (id: string, action: 'front' | 'back' | 'forward' | 'backward') => void;
  moveLayerToIndex: (id: string, newIndex: number) => void;

  // Versions
  addVersion: () => void;
  selectVersion: (index: number) => void;
  renameVersion: (index: number, name: string) => void;
  moveVersion: (index: number, step: -1 | 1) => void;
  deleteVersion: (index: number) => void;

  // Viewport navigation
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  setPan: (pan: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  resetZoomPan: () => void;
  zoomIn: () => void;
  zoomOut: () => void;

  // Alignment helpers
  alignSelected: (type: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom', alignTo?: 'canvas' | 'selection') => void;
  moveLayersDelta: (ids: string[], dx: number, dy: number, pushToHistory?: boolean) => void;

  // Recent Colors (most recent first)
  recentColors: string[];
  recordRecentColor: (hex: string) => void;

  // Clipboard
  copySelected: () => void;
  paste: () => void;
  pasteStyle: () => void;

  // History
  undo: () => void;
  redo: () => void;
  commitSnapshot: () => void;

  // Templates & External Loaders
  loadTemplate: (template: PosterTemplate) => void;
  loadFromConfig: (config: ERPExternalConfig) => void;
  resetCanvas: () => void;
  createNewProject: (opts: { title: string; width: number; height: number; presetName?: string; background: CanvasBackground }) => void;
  loadWorkFile: (file: ProjectWorkFile) => void;
  getWorkFile: () => ProjectWorkFile;
  exportComponentFile: (layerIds?: string[], componentName?: string) => DesignComponentFile | null;
  importComponentFile: (component: DesignComponentFile) => void;

  // Custom Fonts
  customFonts: CustomFontItem[];
  addCustomFont: (font: CustomFontItem) => void;

  // UI state toggles
  setActiveTab: (tab: SidebarTab) => void;
  setIsMobileDrawerOpen: (open: boolean) => void;
  setIsPropertiesDrawerOpen: (open: boolean) => void;
  setShowGrid: (show: boolean) => void;
  setSnapToGrid: (snap: boolean) => void;
  setShowRulers: (show: boolean) => void;
  setShowGuides: (show: boolean) => void;
  isCanvasLocked: boolean;
  toggleCanvasLock: () => void;
  setIsCanvasLocked: (locked: boolean) => void;
  setIsExportModalOpen: (open: boolean) => void;
  setIsPreviewModalOpen: (open: boolean) => void;
  setIsErpModalOpen: (open: boolean) => void;
  setIsShortcutsModalOpen: (open: boolean) => void;
  setIsCreateNewModalOpen: (open: boolean) => void;
  setIsBulkModalOpen: (open: boolean) => void;
  setIsGenerativeStudioOpen: (open: boolean) => void;
  applyTemplateValues: (values: Record<string, string>) => void;
  getTemplateVariables: () => TemplateLayerVariable[];
  setBulkRows: (rows: Array<Record<string, string>>) => void;
  setBulkSplitCommas: (split: boolean) => void;
  enterBulkPreview: (index?: number) => void;
  exitBulkPreview: () => void;
  goToBulkIndex: (index: number) => void;
  saveBulkOverride: (index?: number) => void;
  clearBulkOverride: (index: number) => void;
  setActiveMobileProperty: (property: string | null) => void;
  setIsMobileTextTemplatesOpen: (open: boolean) => void;
}

const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1350;
const MAX_HISTORY = 35;

/**
 * Deep-clones a layer (and if it is a GroupLayer, recursively clones all child layers
 * with fresh IDs and updated groupId/layerIds/originX/originY so duplicates are 100% independent).
 */
function cloneLayerTree(
  layer: CanvasLayer,
  allLayers: CanvasLayer[],
  offsetX: number,
  offsetY: number,
  suffix: string
): { added: CanvasLayer[]; rootId: string } {
  const makeId = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  if (layer.type === 'group') {
    const grp = layer as GroupLayer;
    const newGroupId = makeId('group');
    const newChildIds: string[] = [];
    const addedChildren: CanvasLayer[] = [];

    (grp.layerIds || []).forEach((cid) => {
      const child = allLayers.find((l) => l.id === cid);
      if (!child) return;
      const { added: childAdded, rootId: clonedChildId } = cloneLayerTree(
        child,
        allLayers,
        offsetX,
        offsetY,
        ''
      );
      const tagged = childAdded.map((item) =>
        item.id === clonedChildId ? { ...item, groupId: newGroupId } : item
      );
      newChildIds.push(clonedChildId);
      addedChildren.push(...tagged);
    });

    const clonedGroup: GroupLayer = {
      ...JSON.parse(JSON.stringify(grp)),
      id: newGroupId,
      name: `${grp.name} ${suffix}`.trim(),
      x: grp.x + offsetX,
      y: grp.y + offsetY,
      originX: grp.originX !== undefined ? grp.originX + offsetX : undefined,
      originY: grp.originY !== undefined ? grp.originY + offsetY : undefined,
      layerIds: newChildIds,
      deletable: true,
    };

    return { added: [...addedChildren, clonedGroup], rootId: newGroupId };
  }

  const newId = makeId('layer');
  const cloned: CanvasLayer = {
    ...JSON.parse(JSON.stringify(layer)),
    id: newId,
    groupId: undefined,
    name: `${layer.name} ${suffix}`.trim(),
    x: layer.x + offsetX,
    y: layer.y + offsetY,
    deletable: true,
  };
  return { added: [cloned], rootId: newId };
}

export const useEditorStore = create<EditorState>((set, get) => {
  const getSnapshot = (): HistorySnapshot => {
    const state = get();
    return {
      layers: JSON.parse(JSON.stringify(state.layers)),
      canvas: {
        width: state.width,
        height: state.height,
        background: JSON.parse(JSON.stringify(state.background)),
      },
      title: state.title,
      versions: state.versions, // never changed in place, so no copy is needed
      colorVariables: state.colorVariables,
      colorSets: state.colorSets,
      activeVersion: state.activeVersion,
    };
  };

  const pushSnapshot = () => {
    const snapshot = getSnapshot();
    set((state) => ({
      undoStack: [...state.undoStack.slice(-MAX_HISTORY), snapshot],
      redoStack: [],
    }));
  };

  const makeId = (kind: string) => `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  /** Runs a change over every coloured thing in the design: all layers, backgrounds and versions. */
  const mapColorTargets = (change: <T extends { colorLinks?: Record<string, string> }>(target: T) => T) =>
    set((state) => ({
      layers: state.layers.map(change),
      background: change(state.background),
      bulkBaseLayers: state.bulkBaseLayers && state.bulkBaseLayers.map(change),
      versions: state.versions.map((v) => ({
        ...v,
        background: change(v.background),
        looks: Object.fromEntries(Object.entries(v.looks).map(([key, look]) => [key, change(look)])),
      })),
    }));

  const changeValue = (id: string, value: string) => {
    const old = get().colorVariables.find((v) => v.id === id)?.value;
    if (!old || old === value) return;
    mapColorTargets((target) => followColor(recolor(target, id, old, value), id, value));
    set((state) => ({ colorVariables: state.colorVariables.map((v) => (v.id === id ? { ...v, value } : v)) }));
  };

  const addVariable = (value: string) => {
    let number = get().colorVariables.length + 1;
    while (get().colorVariables.some((v) => v.name === `Color ${number}`)) number++;
    const variable = { id: makeId('color'), name: `Color ${number}`, value: value.toUpperCase() };
    set((state) => ({ colorVariables: [...state.colorVariables, variable] }));
    mapColorTargets((target) => adopt(target, variable));
  };

  return {
    title: "Untitled Poster",
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    background: { type: 'solid', color: '#FFFFFF' },
    presetName: "Instagram Portrait",

    drawTool: null,
    drawColor: '#39216C',
    setDrawTool: (drawTool) => set({ drawTool }),
    setDrawColor: (drawColor) => set({ drawColor }),

    layers: [],
    selectedLayerIds: [],
    clipboard: [],
    versions: [],
    activeVersion: 0,
    colorVariables: [],
    colorSets: [],

    zoom: 0.5,
    pan: { x: 0, y: 0 },

    showGrid: false,
    snapToGrid: false,
    gridSize: 20,
    showRulers: true,
    showGuides: true,
    isCanvasLocked: true,

    activeTab: 'text',
    isMobileDrawerOpen: false,
    isPropertiesDrawerOpen: false,
    isExportModalOpen: false,
    isPreviewModalOpen: false,
    isErpModalOpen: false,
    isShortcutsModalOpen: false,
    isCreateNewModalOpen: false,
    isBulkModalOpen: false,
    isGenerativeStudioOpen: false,
    activeMobileProperty: null,
    isMobileTextTemplatesOpen: false,
    bulkRows: [],
    bulkSplitCommas: typeof window !== 'undefined' && !!window.localStorage.getItem('dezigner_bulk_split_commas'),
    bulkActiveIndex: null,
    bulkBaseLayers: null,
    bulkOverrides: {},
    customFonts: [],
    recentColors: [],

    erpMeta: undefined,

    undoStack: [],
    redoStack: [],

    setTitle: (title) => set({ title }),

    setCanvasSize: (width, height, presetName = "Custom") => {
      pushSnapshot();
      set({ width, height, presetName });
      get().resetZoomPan();
    },

    setCanvasBackground: (background) => {
      pushSnapshot();
      set((state) => ({ background: relink(background, ['color', 'gradient'], state.colorVariables) }));
    },

    addColorVariable: (value) => {
      pushSnapshot();
      addVariable(value);
    },

    createVariablesFromDesign: () => {
      const { layers, background, colorVariables } = get();
      const taken = new Set(colorVariables.map((v) => v.value.slice(0, 7)));
      const repeated = countColors([...layers, background])
        .filter((c) => c.count > 1 && !taken.has(c.color))
        .slice(0, 8);
      if (repeated.length > 0) pushSnapshot();
      repeated.forEach((c) => addVariable(c.color));
      return repeated.length;
    },

    updateColorVariable: (id, { name, value }, pushToHistory = false) => {
      if (pushToHistory) pushSnapshot();
      if (name !== undefined) {
        set((state) => ({ colorVariables: state.colorVariables.map((v) => (v.id === id ? { ...v, name } : v)) }));
      }
      if (value !== undefined) changeValue(id, value);
    },

    removeColorVariable: (id) => {
      pushSnapshot();
      mapColorTargets((target) => {
        let next = target;
        const { adjustments } = target as { adjustments?: ImageAdjustments };
        // The picture keeps its present look
        if (adjustments?.follow?.id === id) next = { ...next, adjustments: { ...adjustments, follow: undefined } };
        return next.colorLinks
          ? { ...next, colorLinks: Object.fromEntries(Object.entries(next.colorLinks).filter(([, v]) => v !== id)) }
          : next;
      });
      set((state) => ({ colorVariables: state.colorVariables.filter((v) => v.id !== id) }));
    },

    saveColorSet: (name) => {
      pushSnapshot();
      set((state) => ({
        colorSets: [
          ...state.colorSets,
          {
            id: makeId('set'),
            name: name.trim() || `Set ${state.colorSets.length + 1}`,
            values: Object.fromEntries(state.colorVariables.map((v) => [v.id, v.value])),
          },
        ],
      }));
    },

    applyColorSet: (id) => {
      const chosen = get().colorSets.find((s) => s.id === id);
      if (!chosen) return;
      pushSnapshot();
      get().colorVariables.forEach((v) => {
        if (chosen.values[v.id]) changeValue(v.id, chosen.values[v.id]);
      });
    },

    removeColorSet: (id) => {
      pushSnapshot();
      set((state) => ({ colorSets: state.colorSets.filter((s) => s.id !== id) }));
    },

    turnVariableHues: (degrees) => {
      pushSnapshot();
      get().colorVariables.forEach((v) => changeValue(v.id, turnHue(v.value, degrees)));
    },

    addLayer: (newLayerData) => {
      pushSnapshot();
      const id = newLayerData.id || `layer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const layer = {
        ...newLayerData,
        id,
        visible: newLayerData.visible !== false,
        locked: !!newLayerData.locked,
        deletable: newLayerData.deletable !== false,
        editable: newLayerData.editable !== false,
        selectable: newLayerData.selectable !== false,
        opacity: typeof newLayerData.opacity === 'number' ? newLayerData.opacity : 1,
        rotation: newLayerData.rotation || 0,
        anchor: newLayerData.anchor || 'center',
      } as CanvasLayer;

      set((state) => ({
        layers: [...state.layers, layer],
        selectedLayerIds: [id],
      }));
      return id;
    },

    updateLayer: (id, updates, pushToHistory = false) => {
      if (pushToHistory) pushSnapshot();
      set((state) => ({
        layers: state.layers.map((l) =>
          l.id === id ? relink({ ...l, ...updates } as CanvasLayer, Object.keys(updates), state.colorVariables) : l
        ),
      }));
    },

    updateMultipleLayers: (items) => {
      pushSnapshot();
      set((state) => {
        const updateMap = new Map(items.map((i) => [i.id, i.updates]));
        return {
          layers: state.layers.map((l) => {
            const updates = updateMap.get(l.id);
            return updates
              ? relink({ ...l, ...updates } as CanvasLayer, Object.keys(updates), state.colorVariables)
              : l;
          }),
        };
      });
    },

    deleteLayer: (id) => {
      const layer = get().layers.find((l) => l.id === id);
      if (layer && layer.deletable === false) {
        console.warn(`Layer ${id} is marked as non-deletable (ERP protected).`);
        return;
      }
      pushSnapshot();
      set((state) => ({
        layers: state.layers
          .filter((l) => l.id !== id)
          .map((l) =>
            l.type === 'image' && (l as any).clippedToId === id
              ? ({ ...l, clippedToId: undefined } as CanvasLayer)
              : l
          ),
        selectedLayerIds: state.selectedLayerIds.filter((selId) => selId !== id),
      }));
    },

    deleteSelectedLayers: () => {
      const { layers, selectedLayerIds } = get();
      const deletableSelectedIds = selectedLayerIds.filter((id) => {
        const layer = layers.find((l) => l.id === id);
        return layer && layer.deletable !== false;
      });

      if (deletableSelectedIds.length === 0) return;

      pushSnapshot();
      set((state) => ({
        layers: state.layers
          .filter((l) => !deletableSelectedIds.includes(l.id))
          .map((l) =>
            l.type === 'image' && deletableSelectedIds.includes((l as any).clippedToId)
              ? ({ ...l, clippedToId: undefined } as CanvasLayer)
              : l
          ),
        selectedLayerIds: state.selectedLayerIds.filter((id) => !deletableSelectedIds.includes(id)),
      }));
    },

    extractFromImage: (sourceId, piece, changes) => {
      if (!get().layers.some((l) => l.id === sourceId)) return;
      pushSnapshot();
      const id = `layer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const added: ImageLayer = {
        ...piece,
        id,
        visible: true,
        locked: false,
        deletable: true,
        editable: true,
        selectable: true,
      };
      set((state) => ({
        layers: state.layers.flatMap((l) =>
          l.id === sourceId ? [{ ...l, ...changes } as CanvasLayer, added] : [l]
        ),
        selectedLayerIds: [id],
      }));
    },

    duplicateLayer: (id) => {
      const { layers } = get();
      const layer = layers.find((l) => l.id === id);
      if (!layer) return;
      pushSnapshot();

      const { added, rootId } = cloneLayerTree(layer, layers, 30, 30, '(Copy)');
      set((state) => ({
        layers: [...state.layers, ...added],
        selectedLayerIds: [rootId],
      }));
    },

    duplicateSelected: () => {
      const { layers, selectedLayerIds } = get();
      if (selectedLayerIds.length === 0) return;
      pushSnapshot();

      const newSelection: string[] = [];
      const newLayersToAdd: CanvasLayer[] = [];

      selectedLayerIds.forEach((id) => {
        const layer = layers.find((l) => l.id === id);
        if (layer) {
          const { added, rootId } = cloneLayerTree(layer, layers, 30, 30, '(Copy)');
          newLayersToAdd.push(...added);
          newSelection.push(rootId);
        }
      });

      set((state) => ({
        layers: [...state.layers, ...newLayersToAdd],
        selectedLayerIds: newSelection,
      }));
    },

    toggleLock: (id) => {
      set((state) => ({
        layers: state.layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)),
      }));
    },

    toggleVisibility: (id) => {
      set((state) => ({
        layers: state.layers.map((l) => (l.id === id ? { ...l, visible: l.visible === false ? true : false } : l)),
      }));
    },

    renameLayer: (id, name) => {
      set((state) => ({
        layers: state.layers.map((l) => (l.id === id ? { ...l, name } : l)),
      }));
    },

    setSelectedLayerIds: (ids) => {
      set({ 
        selectedLayerIds: ids,
        ...(ids.length > 0 ? { isMobileTextTemplatesOpen: false } : { activeMobileProperty: null })
      });
    },

    toggleSelection: (id, multiSelect = false) => {
      set((state) => {
        if (!multiSelect) {
          return { selectedLayerIds: [id], isMobileTextTemplatesOpen: false };
        }
        if (state.selectedLayerIds.includes(id)) {
          return { selectedLayerIds: state.selectedLayerIds.filter((selId) => selId !== id) };
        }
        return { selectedLayerIds: [...state.selectedLayerIds, id], isMobileTextTemplatesOpen: false };
      });
    },

    clearSelection: () => {
      set({ selectedLayerIds: [], activeMobileProperty: null });
    },

    selectAll: () => {
      set((state) => ({
        selectedLayerIds: state.layers.filter((l) => l.visible !== false && l.selectable !== false).map((l) => l.id),
      }));
    },

    groupSelectedLayers: (name) => {
      const { layers, selectedLayerIds } = get();
      if (selectedLayerIds.length < 2) return null;
      pushSnapshot();
      const selectedLayers = layers.filter((l) => selectedLayerIds.includes(l.id));
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      selectedLayers.forEach((l) => {
        const vb = getVisualBounds(l);
        minX = Math.min(minX, vb.left);
        minY = Math.min(minY, vb.top);
        maxX = Math.max(maxX, vb.right);
        maxY = Math.max(maxY, vb.bottom);
      });
      const groupW = Math.max(20, Math.round(maxX - minX));
      const groupH = Math.max(20, Math.round(maxY - minY));
      const groupId = `group-${Date.now()}`;
      const groupLayer: GroupLayer = {
        id: groupId,
        name: name || `Group ${layers.filter((l) => l.type === 'group').length + 1}`,
        type: 'group',
        anchor: 'center',
        x: Math.round(minX + groupW / 2),
        y: Math.round(minY + groupH / 2),
        originX: Math.round(minX),
        originY: Math.round(minY),
        width: groupW,
        height: groupH,
        scaleX: 1,
        scaleY: 1,
        layerIds: [...selectedLayerIds],
        visible: true,
        locked: false,
        selectable: true,
        deletable: true,
        editable: true,
      };
      const updatedLayers = layers.map((l) =>
        selectedLayerIds.includes(l.id) ? { ...l, groupId } : l
      );
      set({
        layers: [...updatedLayers, groupLayer],
        selectedLayerIds: [groupId],
      });
      return groupId;
    },

    ungroupLayer: (groupId) => {
      const { layers } = get();
      const group = layers.find((l) => l.id === groupId) as GroupLayer | undefined;
      if (!group || group.type !== 'group') return;
      pushSnapshot();
      const childIds = group.layerIds || [];
      const gOff = getOffsetForAnchor(group.anchor, group.width, group.height || group.width);
      const originX = group.originX ?? (group.x - gOff.x);
      const originY = group.originY ?? (group.y - gOff.y);
      const sx = group.scaleX ?? 1;
      const sy = group.scaleY ?? 1;
      const rot = group.rotation || 0;
      const rad = (rot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const updatedLayers = layers
        .filter((l) => l.id !== groupId)
        .map((l) => {
          if (l.groupId !== groupId && !childIds.includes(l.id)) return l;
          // Convert child from group-local coordinates back to world canvas coordinates
          const lx = (l.x - originX) - gOff.x;
          const ly = (l.y - originY) - gOff.y;
          const wx = Math.round(group.x + (lx * sx * cos - ly * sy * sin));
          const wy = Math.round(group.y + (lx * sx * sin + ly * sy * cos));

          const next: any = {
            ...l,
            groupId: undefined,
            x: wx,
            y: wy,
            rotation: Math.round((l.rotation || 0) + rot),
          };
          if (l.type === 'text') {
            const uniform = Math.sqrt(Math.abs(sx * sy));
            next.fontSize = Math.max(1, Math.round(l.fontSize * uniform));
          } else {
            next.width = Math.max(10, Math.round(l.width * sx));
            if (l.height) next.height = Math.max(10, Math.round(l.height * sy));
          }
          return next as CanvasLayer;
        });
      set({
        layers: updatedLayers,
        selectedLayerIds: childIds,
      });
    },

    clipImageToShape: () => {
      const { layers, selectedLayerIds } = get();
      const selected = layers.filter((l) => selectedLayerIds.includes(l.id));
      if (selected.length !== 2) return;

      const imageLayers = selected.filter((l) => l.type === 'image') as any[];
      let imgLayer: any = null;
      let maskLayer: any = null;

      if (imageLayers.length === 2) {
        // Two images selected: bottom image is mask, top image is photo fill
        maskLayer = imageLayers[0];
        imgLayer = imageLayers[1];
      } else if (imageLayers.length === 1) {
        imgLayer = imageLayers[0];
        maskLayer = selected.find((l) =>
          ['rect', 'circle', 'star', 'polygon', 'path', 'text'].includes(l.type)
        ) as any;
      }

      if (!imgLayer || !maskLayer) return;
      pushSnapshot();

      // Keep BOTH layers (non-destructive Photoshop-style clipping mask):
      // Attach clippedToId on imgLayer and ensure imgLayer sits right above maskLayer.
      const updatedImg: CanvasLayer = {
        ...imgLayer,
        clippedToId: maskLayer.id,
        clipShape: undefined,
      } as CanvasLayer;

      const withoutImg = layers.filter((l) => l.id !== imgLayer.id);
      const maskIdx = withoutImg.findIndex((l) => l.id === maskLayer.id);
      const nextLayers = [...withoutImg];
      nextLayers.splice(maskIdx + 1, 0, updatedImg);

      set({
        layers: nextLayers,
        selectedLayerIds: [imgLayer.id],
      });
    },

    releaseImageClip: (imageId) => {
      const { layers } = get();
      const target = layers.find((l) => l.id === imageId && l.type === 'image');
      if (!target) return;
      pushSnapshot();
      set({
        layers: layers.map((l) =>
          l.id === imageId
            ? ({ ...l, clippedToId: undefined, clipShape: undefined } as CanvasLayer)
            : l
        ),
      });
    },

    reorderLayer: (id, action) => {
      pushSnapshot();
      set((state) => {
        const index = state.layers.findIndex((l) => l.id === id);
        if (index === -1) return state;

        const newLayers = [...state.layers];
        const [moved] = newLayers.splice(index, 1);

        switch (action) {
          case 'front':
            newLayers.push(moved);
            break;
          case 'back':
            newLayers.unshift(moved);
            break;
          case 'forward':
            newLayers.splice(Math.min(newLayers.length, index + 1), 0, moved);
            break;
          case 'backward':
            newLayers.splice(Math.max(0, index - 1), 0, moved);
            break;
        }

        return { layers: newLayers };
      });
    },

    moveLayerToIndex: (id, newIndex) => {
      pushSnapshot();
      set((state) => {
        const index = state.layers.findIndex((l) => l.id === id);
        if (index === -1 || newIndex < 0 || newIndex >= state.layers.length) return state;

        const newLayers = [...state.layers];
        const [moved] = newLayers.splice(index, 1);
        newLayers.splice(newIndex, 0, moved);

        return { layers: newLayers };
      });
    },

    setZoom: (zoomOrFn) => {
      set((state) => {
        const nextZoom = typeof zoomOrFn === 'function' ? zoomOrFn(state.zoom) : zoomOrFn;
        return { zoom: Math.min(3, Math.max(0.05, nextZoom)) };
      });
    },

    setPan: (panOrFn) => {
      set((state) => {
        const nextPan = typeof panOrFn === 'function' ? panOrFn(state.pan) : panOrFn;
        return { pan: nextPan };
      });
    },

    resetZoomPan: () => {
      const { width, height } = get();
      let availW = 800;
      let availH = 650;
      if (typeof window !== 'undefined') {
        const isMobile = window.innerWidth < 768;
        availW = isMobile ? window.innerWidth - 24 : Math.max(300, window.innerWidth - 500);
        availH = isMobile ? Math.max(220, window.innerHeight * 0.44) : Math.max(300, window.innerHeight - 150);
      }
      const fitZoom = Math.min(availW / width, availH / height, 0.75);
      set({ zoom: Math.max(0.1, Number(fitZoom.toFixed(2))), pan: { x: 0, y: 0 } });
    },

    zoomIn: () => {
      set((state) => ({ zoom: Math.min(3, Number((state.zoom + 0.01).toFixed(2))) }));
    },

    zoomOut: () => {
      set((state) => ({ zoom: Math.max(0.05, Number((state.zoom - 0.01).toFixed(2))) }));
    },

    recordRecentColor: (hex) => {
      if (!hex || typeof hex !== 'string') return;
      const normalized = hex.trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(normalized)) return;
      set((state) => {
        const filtered = state.recentColors.filter((c) => c.toUpperCase() !== normalized);
        return { recentColors: [normalized, ...filtered].slice(0, 20) };
      });
    },

    moveLayersDelta: (ids, dx, dy, pushToHistory = false) => {
      if (ids.length === 0 || (dx === 0 && dy === 0)) return;
      if (pushToHistory) pushSnapshot();
      set((state) => {
        const expandIds = new Set<string>(ids);
        state.layers.forEach((l) => {
          if (expandIds.has(l.id) && l.type === 'group' && Array.isArray((l as GroupLayer).layerIds)) {
            (l as GroupLayer).layerIds.forEach((cid) => expandIds.add(cid));
          }
        });
        return {
          layers: state.layers.map((l) =>
            expandIds.has(l.id) ? ({ ...l, x: l.x + dx, y: l.y + dy } as CanvasLayer) : l
          ),
        };
      });
    },

    alignSelected: (type, alignTo) => {
      const { layers, selectedLayerIds, width, height } = get();
      if (selectedLayerIds.length === 0) return;
      pushSnapshot();

      const selectedLayers = layers.filter((l) => selectedLayerIds.includes(l.id));
      const mode = alignTo || (selectedLayers.length === 1 ? 'canvas' : 'selection');

      if (mode === 'canvas') {
        // Align relative to canvas respecting anchor point and scale; if a group is aligned, move its children by the same delta
        const updateMap = new Map<string, { x: number; y: number }>();
        selectedLayers.forEach((item) => {
          const { x: newX, y: newY } = getAlignedPosition(item, width, height, type);
          updateMap.set(item.id, { x: newX, y: newY });
        });

        set((state) => ({
          layers: state.layers.map((l) => {
            const up = updateMap.get(l.id);
            return up ? ({ ...l, ...up } as CanvasLayer) : l;
          }),
        }));
      } else {
        // Align relative to visual bounding box of selection (accounting for anchor offsets).
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        selectedLayers.forEach((l) => {
          const vb = getVisualBounds(l);
          minX = Math.min(minX, vb.left);
          maxX = Math.max(maxX, vb.right);
          minY = Math.min(minY, vb.top);
          maxY = Math.max(maxY, vb.bottom);
        });

        const selBounds = { minX, minY, maxX, maxY };
        const updateMap = new Map<string, { x: number; y: number }>();
        selectedLayers.forEach((l) => {
          const { x: nx, y: ny } = getAlignedPositionInBounds(l, selBounds, type);
          updateMap.set(l.id, { x: nx, y: ny });
        });

        set((state) => ({
          layers: state.layers.map((l) => {
            const up = updateMap.get(l.id);
            return up ? ({ ...l, ...up } as CanvasLayer) : l;
          }),
        }));
      }
    },

    copySelected: () => {
      const { layers, selectedLayerIds } = get();
      const selected = layers.filter((l) => selectedLayerIds.includes(l.id));
      if (selected.length === 0) return;
      // Recursively include child layers of any copied groups so paste works for nested groups
      const toCopy = new Map<string, CanvasLayer>();
      const collectWithChildren = (l: CanvasLayer) => {
        if (l.type === 'group' && Array.isArray((l as GroupLayer).layerIds)) {
          (l as GroupLayer).layerIds.forEach((cid) => {
            const child = layers.find((c) => c.id === cid);
            if (child) collectWithChildren(child);
          });
        }
        toCopy.set(l.id, l);
      };
      selected.forEach(collectWithChildren);
      set({ clipboard: JSON.parse(JSON.stringify(Array.from(toCopy.values()))) });
      // Replace any image on the system clipboard, so the next paste gives these layers
      navigator.clipboard?.writeText('Dezigner layers').catch(() => {});
    },

    paste: () => {
      const { clipboard, layers } = get();
      if (clipboard.length === 0) return;
      pushSnapshot();

      // Only paste top-level items from clipboard (group children are cloned by cloneLayerTree)
      const groupedChildIds = new Set<string>();
      clipboard.forEach((item) => {
        if (item.type === 'group' && Array.isArray((item as GroupLayer).layerIds)) {
          (item as GroupLayer).layerIds.forEach((cid) => groupedChildIds.add(cid));
        }
      });

      const pool = [...clipboard, ...layers];
      const newIds: string[] = [];
      const newLayers: CanvasLayer[] = [];

      clipboard.forEach((orig) => {
        if (groupedChildIds.has(orig.id)) return;
        const { added, rootId } = cloneLayerTree(orig, pool, 40, 40, '(Pasted)');
        newLayers.push(...added);
        newIds.push(rootId);
      });

      set((state) => ({
        layers: [...state.layers, ...newLayers],
        selectedLayerIds: newIds,
      }));
    },

    pasteStyle: () => {
      const { clipboard, layers, selectedLayerIds } = get();
      if (clipboard.length === 0 || selectedLayerIds.length === 0) return;
      // Pick the first non-group layer in clipboard (or fallback to clipboard[0])
      const source = clipboard.find((l) => l.type !== 'group') || clipboard[0];
      if (!source) return;
      pushSnapshot();

      const updated = layers.map((target) => {
        if (!selectedLayerIds.includes(target.id) || target.type === 'group') return target;

        const stylePatch: Record<string, any> = {};
        const commonKeys = [
          'opacity',
          'blendMode',
          'shadowColor',
          'shadowBlur',
          'shadowOffsetX',
          'shadowOffsetY',
          'shadowOpacity',
          'stroke',
          'strokeWidth',
          'dash',
          'cornerRadius',
          'cornerRadii',
        ];
        commonKeys.forEach((k) => {
          if ((source as any)[k] !== undefined) {
            stylePatch[k] = (source as any)[k];
          }
        });

        const srcColor =
          source.type === 'text'
            ? (source as TextLayer).color
            : (source as any).fill || (source as any).stroke;

        if (target.type === 'text') {
          if (source.type === 'text') {
            const textKeys = [
              'fontFamily',
              'fontSize',
              'fontWeight',
              'fontStyle',
              'textDecoration',
              'textAlign',
              'letterSpacing',
              'lineHeight',
              'color',
              'backgroundColor',
              'textTransform',
            ];
            textKeys.forEach((k) => {
              if ((source as any)[k] !== undefined) {
                stylePatch[k] = (source as any)[k];
              }
            });
          } else if (srcColor) {
            stylePatch.color = srcColor;
          }
        } else if (target.type === 'icon') {
          if (srcColor) {
            stylePatch.fill = srcColor;
            stylePatch.stroke = srcColor;
          }
        } else if ('fill' in target) {
          if (srcColor) {
            stylePatch.fill = srcColor;
          }
        }

        return { ...target, ...stylePatch } as CanvasLayer;
      });

      set({ layers: updated });
    },

    undo: () => {
      const { undoStack, redoStack } = get();
      if (undoStack.length === 0) return;

      const current = getSnapshot();
      const prev = undoStack[undoStack.length - 1];

      set({
        undoStack: undoStack.slice(0, -1),
        redoStack: [...redoStack, current],
        layers: prev.layers,
        width: prev.canvas.width,
        height: prev.canvas.height,
        background: prev.canvas.background,
        title: prev.title,
        versions: prev.versions,
        colorVariables: prev.colorVariables,
        colorSets: prev.colorSets,
        activeVersion: prev.activeVersion,
        selectedLayerIds: [],
      });
    },

    redo: () => {
      const { undoStack, redoStack } = get();
      if (redoStack.length === 0) return;

      const current = getSnapshot();
      const next = redoStack[redoStack.length - 1];

      set({
        undoStack: [...undoStack, current],
        redoStack: redoStack.slice(0, -1),
        layers: next.layers,
        width: next.canvas.width,
        height: next.canvas.height,
        background: next.canvas.background,
        title: next.title,
        versions: next.versions,
        colorVariables: next.colorVariables,
        colorSets: next.colorSets,
        activeVersion: next.activeVersion,
        selectedLayerIds: [],
      });
    },

    commitSnapshot: () => {
      pushSnapshot();
    },

    loadTemplate: (template) => {
      pushSnapshot();
      set({
        title: template.title,
        width: template.canvas.width,
        height: template.canvas.height,
        background: JSON.parse(JSON.stringify(template.canvas.background)),
        layers: JSON.parse(JSON.stringify(template.layers)),
        versions: [],
        colorVariables: [],
        colorSets: [],
        activeVersion: 0,
        selectedLayerIds: [template.layers[0]?.id || ""],
      });
      get().resetZoomPan();
    },

    loadFromConfig: (config) => {
      pushSnapshot();
      let bg: CanvasBackground = { type: 'solid', color: '#FFFFFF' };
      if (typeof config.canvas?.background === 'string') {
        bg = { type: 'solid', color: config.canvas.background };
      } else if (config.canvas?.background) {
        bg = config.canvas.background;
      }

      set({
        title: config.canvas?.name || config.meta?.tenantName ? `${config.meta?.tenantName} Poster` : "External ERP Design",
        width: config.canvas?.width || 1080,
        height: config.canvas?.height || 1350,
        background: bg,
        layers: JSON.parse(JSON.stringify(config.layers)),
        versions: [],
        colorVariables: [],
        colorSets: [],
        activeVersion: 0,
        selectedLayerIds: config.layers[0]?.id ? [config.layers[0].id] : [],
        erpMeta: {
          tenantId: config.meta?.tenantId,
          tenantName: config.meta?.tenantName,
          callbackUrl: config.meta?.callbackUrl,
          isExternalInjection: true,
        },
      });
      get().resetZoomPan();
    },

    resetCanvas: () => {
      pushSnapshot();
      set({
        title: "Untitled Poster",
        width: DEFAULT_WIDTH,
        height: DEFAULT_HEIGHT,
        background: { type: 'solid', color: '#FFFFFF' },
        layers: [],
        versions: [],
        colorVariables: [],
        colorSets: [],
        activeVersion: 0,
        selectedLayerIds: [],
      });
    },

    createNewProject: ({ title, width, height, presetName = "Custom", background }) => {
      pushSnapshot();
      set({
        title: title.trim() || "Untitled Poster",
        width,
        height,
        presetName,
        background,
        layers: [],
        versions: [],
        colorVariables: [],
        colorSets: [],
        activeVersion: 0,
        selectedLayerIds: [],
        bulkRows: [],
        bulkActiveIndex: null,
        bulkBaseLayers: null,
        bulkOverrides: {},
      });
      get().resetZoomPan();
    },

    addVersion: () => {
      // The rows of a bulk preview are not part of the design
      if (get().bulkActiveIndex !== null) get().exitBulkPreview();
      pushSnapshot();
      const { versions, activeVersion, layers, background } = get();
      const list =
        versions.length > 0
          ? captureVersion(versions, activeVersion, layers, background)
          : [makeVersion('Version 1', layers, background)];
      const at = (versions.length > 0 ? activeVersion : 0) + 1;
      const taken = new Set(list.map((v) => v.name));
      let number = list.length + 1;
      while (taken.has(`Version ${number}`)) number++;
      list.splice(at, 0, makeVersion(`Version ${number}`, layers, background));
      set({ versions: list, activeVersion: at });
    },

    selectVersion: (index) => {
      const { versions, activeVersion, layers, background, bulkBaseLayers, bulkActiveIndex } = get();
      if (index === activeVersion || !versions[index]) return;
      const design = bulkBaseLayers || layers;
      const list = captureVersion(versions, activeVersion, design, background);
      const next = applyLooks(design, list[index].looks);
      set({ versions: list, activeVersion: index, background: list[index].background });
      if (bulkBaseLayers && bulkActiveIndex !== null) {
        set({ bulkBaseLayers: next });
        get().goToBulkIndex(bulkActiveIndex);
      } else {
        set({ layers: next });
      }
    },

    renameVersion: (index, name) => {
      const clean = name.trim();
      const { versions } = get();
      if (!clean || !versions[index] || versions[index].name === clean) return;
      set({ versions: versions.map((v, i) => (i === index ? { ...v, name: clean } : v)) });
    },

    moveVersion: (index, step) => {
      const { versions, activeVersion } = get();
      const to = index + step;
      if (!versions[index] || !versions[to]) return;
      pushSnapshot();
      const list = [...versions];
      [list[index], list[to]] = [list[to], list[index]];
      set({
        versions: list,
        activeVersion: activeVersion === index ? to : activeVersion === to ? index : activeVersion,
      });
    },

    deleteVersion: (index) => {
      if (!get().versions[index]) return;
      if (get().bulkActiveIndex !== null) get().exitBulkPreview();
      pushSnapshot();
      if (index === get().activeVersion) get().selectVersion(index === 0 ? 1 : index - 1);
      const { versions, activeVersion } = get();
      const list = versions.filter((_, i) => i !== index);
      // One look left is a plain design again
      set(
        list.length < 2
          ? { versions: [], activeVersion: 0 }
          : { versions: list, activeVersion: activeVersion > index ? activeVersion - 1 : activeVersion }
      );
    },

    addCustomFont: (font) => {
      set((state) => ({ customFonts: [...state.customFonts, font] }));
    },

    getWorkFile: () => {
      const state = get();
      return {
        version: 1,
        title: state.title,
        width: state.width,
        height: state.height,
        presetName: state.presetName,
        ...JSON.parse(
          JSON.stringify(
            state.versions.length > 1
              ? packVersions(
                  captureVersion(state.versions, state.activeVersion, state.layers, state.background),
                  state.layers
                )
              : { background: state.background, layers: state.layers }
          )
        ),
        customFonts: JSON.parse(JSON.stringify(state.customFonts)),
        ...(state.colorVariables.length > 0 && {
          colorVariables: state.colorVariables,
          colorSets: state.colorSets,
        }),
        savedAt: new Date().toISOString(),
      };
    },

    loadWorkFile: (file) => {
      pushSnapshot();
      // Load Google Fonts used by text layers in the work file
      if (Array.isArray(file.layers)) {
        file.layers.forEach((l) => {
          if (l.type === 'text' && (l as any).fontFamily) {
            loadGoogleFont((l as any).fontFamily);
          }
        });
      }
      if (file.customFonts && typeof document !== 'undefined') {
        file.customFonts.forEach(async (f) => {
          if (f.dataUrl) {
            try {
              const fontFace = new FontFace(f.family, `url(${f.dataUrl})`);
              await fontFace.load();
              document.fonts.add(fontFace);
            } catch (e) {
              console.error('Failed to load font from work file', e);
            }
          }
        });
      }
      set({
        title: file.title || 'Loaded Design',
        width: file.width || DEFAULT_WIDTH,
        height: file.height || DEFAULT_HEIGHT,
        presetName: file.presetName || 'Custom',
        background: file.background || { type: 'solid', color: '#FFFFFF' },
        layers: file.layers || [],
        versions: unpackVersions(file),
        colorVariables: file.colorVariables || [],
        colorSets: file.colorSets || [],
        activeVersion: 0,
        // A preview of the design before this one must not come back
        bulkActiveIndex: null,
        bulkBaseLayers: null,
        customFonts: file.customFonts || [],
        selectedLayerIds: file.layers?.[0]?.id ? [file.layers[0].id] : [],
      });
      get().resetZoomPan();
    },

    exportComponentFile: (layerIds, componentName) => {
      const { layers, selectedLayerIds, customFonts } = get();
      const targetIds = layerIds && layerIds.length > 0 ? layerIds : selectedLayerIds;
      if (targetIds.length === 0) return null;

      // Expand any selected group layers to include their children
      const includedSet = new Set<string>(targetIds);
      layers.forEach((l) => {
        if (includedSet.has(l.id) && l.type === 'group') {
          ((l as GroupLayer).layerIds || []).forEach((cid) => includedSet.add(cid));
        }
      });

      const exportedLayers = JSON.parse(
        JSON.stringify(layers.filter((l) => includedSet.has(l.id)))
      ) as CanvasLayer[];
      if (exportedLayers.length === 0) return null;

      const usedFontFamilies = new Set<string>();
      exportedLayers.forEach((l) => {
        if (l.type === 'text' && (l as any).fontFamily) {
          usedFontFamilies.add((l as any).fontFamily);
        }
      });

      const embeddedFonts = customFonts.filter((cf) => usedFontFamilies.has(cf.family));
      const defaultName =
        componentName ||
        (exportedLayers.length === 1 ? exportedLayers[0].name : `${exportedLayers[0].name}-component`);

      return {
        version: 1,
        type: 'dezigner-component',
        name: defaultName,
        layers: exportedLayers,
        customFonts: JSON.parse(JSON.stringify(embeddedFonts)),
        createdAt: new Date().toISOString(),
      };
    },

    importComponentFile: (component) => {
      if (!component || !Array.isArray(component.layers) || component.layers.length === 0) return;
      pushSnapshot();

      // Load custom fonts if embedded
      if (component.customFonts && typeof document !== 'undefined') {
        component.customFonts.forEach(async (f) => {
          if (f.dataUrl) {
            try {
              const fontFace = new FontFace(f.family, `url(${f.dataUrl})`);
              await fontFace.load();
              document.fonts.add(fontFace);
              get().addCustomFont(f);
            } catch (e) {
              console.error('Failed to load component custom font:', e);
            }
          }
        });
      }

      // Generate fresh unique IDs and remap group references
      const idMap = new Map<string, string>();
      const stamp = Date.now();
      component.layers.forEach((l, idx) => {
        idMap.set(l.id, `comp-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
      });

      const remappedLayers: CanvasLayer[] = component.layers.map((l) => {
        if (l.type === 'text' && (l as any).fontFamily) {
          loadGoogleFont((l as any).fontFamily);
        }
        const clone = JSON.parse(JSON.stringify(l)) as CanvasLayer;
        clone.id = idMap.get(l.id)!;
        if (clone.groupId && idMap.has(clone.groupId)) {
          clone.groupId = idMap.get(clone.groupId);
        } else {
          delete clone.groupId;
        }
        if (clone.type === 'group') {
          (clone as GroupLayer).layerIds = ((clone as GroupLayer).layerIds || []).map(
            (cid) => idMap.get(cid) || cid
          );
        }
        return clone;
      });

      // Select top-level imported items (groups or ungrouped layers)
      const topLevelIds = remappedLayers
        .filter((l) => !l.groupId)
        .map((l) => l.id);

      set((state) => ({
        layers: [...state.layers, ...remappedLayers],
        selectedLayerIds: topLevelIds.length > 0 ? topLevelIds : [remappedLayers[0].id],
      }));
    },

    setActiveTab: (activeTab) => set({ activeTab }),
    setIsMobileDrawerOpen: (isMobileDrawerOpen) => set({ isMobileDrawerOpen }),
    setIsPropertiesDrawerOpen: (isPropertiesDrawerOpen) => set({ isPropertiesDrawerOpen }),
    setShowGrid: (showGrid) => set({ showGrid }),
    setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
    setShowRulers: (showRulers) => set({ showRulers }),
    setShowGuides: (showGuides) => set({ showGuides }),
    toggleCanvasLock: () => set((state) => ({ isCanvasLocked: !state.isCanvasLocked })),
    setIsCanvasLocked: (isCanvasLocked) => set({ isCanvasLocked }),
    setIsExportModalOpen: (isExportModalOpen) => set({ isExportModalOpen }),
    setIsPreviewModalOpen: (isPreviewModalOpen) => set({ isPreviewModalOpen }),
    setIsErpModalOpen: (isErpModalOpen) => set({ isErpModalOpen }),
    setIsShortcutsModalOpen: (isShortcutsModalOpen) => set({ isShortcutsModalOpen }),
    setIsCreateNewModalOpen: (isCreateNewModalOpen) => set({ isCreateNewModalOpen }),
    setIsBulkModalOpen: (isBulkModalOpen) => set({ isBulkModalOpen }),
    setIsGenerativeStudioOpen: (isGenerativeStudioOpen) => set({ isGenerativeStudioOpen }),
    applyTemplateValues: (values) => {
      pushSnapshot();
      set((state) => ({
        layers: state.layers.map((l) => {
          if (!l.isTemplate) return l;
          const key = l.templateId || l.id;
          const val = rowValue(values, key);
          if (val === undefined) return l;
          if (l.type === 'text') {
            return { ...l, text: val };
          } else if (l.type === 'image') {
            return { ...l, src: val };
          } else if (l.type === 'icon') {
            return { ...l, iconName: val, svgString: val.startsWith('M') ? val : (l as any).svgString };
          }
          return l;
        }),
      }));
    },
    getTemplateVariables: () => {
      const { layers } = get();
      // Two layers may show the same column; it is one variable.
      const seen = new Set<string>();
      return layers
        .filter((l) => l.isTemplate && ['text', 'image', 'icon'].includes(l.type))
        .filter((l) => {
          const key = l.templateId || l.id;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .map((l) => ({
          id: l.templateId || l.id,
          type: (l.templateType || l.type) as 'text' | 'image' | 'icon',
          value:
            l.placeholderValue ??
            (l.type === 'text'
              ? (l as any).text
              : l.type === 'image'
              ? (l as any).src
              : (l as any).iconName || ''),
        }));
    },
    setBulkSplitCommas: (split) => {
      set({ bulkSplitCommas: split });
      if (typeof window !== 'undefined') localStorage.setItem('dezigner_bulk_split_commas', split ? '1' : '');
      const { bulkActiveIndex } = get();
      if (bulkActiveIndex !== null) get().goToBulkIndex(bulkActiveIndex);
    },
    setBulkRows: (rows) => {
      const { bulkBaseLayers, layers } = get();
      set({ bulkRows: toPosterRows(rows, bulkBaseLayers || layers) });
    },
    enterBulkPreview: (index = 0) => {
      const { bulkRows, bulkBaseLayers, layers } = get();
      if (bulkRows.length === 0) return;
      const base = bulkBaseLayers || JSON.parse(JSON.stringify(layers));
      if (!bulkBaseLayers) {
        set({ bulkBaseLayers: base });
      }
      get().goToBulkIndex(Math.max(0, Math.min(index, bulkRows.length - 1)));
    },
    exitBulkPreview: () => {
      const { bulkBaseLayers } = get();
      if (bulkBaseLayers) {
        set({
          layers: JSON.parse(JSON.stringify(bulkBaseLayers)),
          bulkActiveIndex: null,
          bulkBaseLayers: null,
          selectedLayerIds: [],
        });
      } else {
        set({ bulkActiveIndex: null });
      }
    },
    goToBulkIndex: (index) => {
      const { bulkRows, bulkBaseLayers, bulkOverrides, layers } = get();
      if (index < 0 || index >= bulkRows.length) return;
      const base = bulkBaseLayers || JSON.parse(JSON.stringify(layers));
      const rowData = bulkRows[index];
      const overrideLayers = bulkOverrides[index];

      let nextLayers: CanvasLayer[];
      if (overrideLayers) {
        nextLayers = JSON.parse(JSON.stringify(overrideLayers));
      } else {
        const tied = tiedLayerValues(rowData, base, get().bulkSplitCommas);
        nextLayers = (JSON.parse(JSON.stringify(base)) as CanvasLayer[]).map((l) => {
          if (!l.isTemplate) return l;
          const key = l.templateId || l.id;
          const val = tied.get(l.id) ?? rowValue(rowData, key);
          if (val === undefined) return l;
          if (l.type === 'text') return { ...l, text: val };
          // a row without a picture keeps the design's placeholder
          if (l.type === 'image') return val ? { ...l, src: val } : l;
          if (l.type === 'icon') {
            return { ...l, iconName: val, svgString: val.startsWith('M') ? val : (l as any).svgString };
          }
          return l;
        });
      }

      set({
        bulkBaseLayers: base,
        bulkActiveIndex: index,
        layers: nextLayers,
        selectedLayerIds: [],
      });
    },
    saveBulkOverride: (index) => {
      const { bulkActiveIndex, layers, bulkOverrides } = get();
      const targetIdx = index ?? bulkActiveIndex;
      if (targetIdx === null || targetIdx === undefined) return;
      const nextOverrides = {
        ...bulkOverrides,
        [targetIdx]: JSON.parse(JSON.stringify(layers)),
      };
      set({ bulkOverrides: nextOverrides });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('dezigner_bulk_overrides_v1', JSON.stringify(nextOverrides));
        } catch {
          // ignore storage quota errors for large base64 overrides
        }
      }
    },
    clearBulkOverride: (index) => {
      const { bulkOverrides, bulkActiveIndex } = get();
      const nextOverrides = { ...bulkOverrides };
      delete nextOverrides[index];
      set({ bulkOverrides: nextOverrides });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('dezigner_bulk_overrides_v1', JSON.stringify(nextOverrides));
        } catch {
          // ignore
        }
      }
      if (bulkActiveIndex === index) {
        get().goToBulkIndex(index);
      }
    },
    setActiveMobileProperty: (activeMobileProperty) => set({ activeMobileProperty }),
    setIsMobileTextTemplatesOpen: (isMobileTextTemplatesOpen) => set({ isMobileTextTemplatesOpen }),
  };
});
