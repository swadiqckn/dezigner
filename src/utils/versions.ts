import type { CanvasBackground, CanvasLayer, DesignVersion, LayerLook, ProjectWorkFile, SavedVersion } from '@/types/editor';

/**
 * A design may hold several versions: the same layers in the same places, with
 * another background and other looks. These are the layer fields that belong to
 * a version; every other field is shared by all of them.
 */
const LOOK_KEYS = [
  'colorLinks',
  'adjustments',
  'visible',
  'opacity',
  'blendMode',
  'backdropBlur',
  'fillPatternSrc',
  'fillPatternProcedural',
  'fillPatternScale',
  'fillGradient',
  'fill',
  'stroke',
  'strokeWidth',
  'dash',
  'color',
  'backgroundColor',
  'textColor',
  'wordStyles',
  'shadowColor',
  'shadowBlur',
  'shadowOffsetX',
  'shadowOffsetY',
  'shadowOpacity',
  'src',
  'naturalWidth',
  'naturalHeight',
  'crop',
];

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function lookOf(layer: CanvasLayer): LayerLook {
  const source = layer as unknown as LayerLook;
  const look: LayerLook = {};
  for (const key of LOOK_KEYS) if (source[key] !== undefined) look[key] = source[key];
  return look;
}

const looksOf = (layers: CanvasLayer[]) => Object.fromEntries(layers.map((l) => [l.id, lookOf(l)]));

/** The layers dressed for a version. A layer the version does not know keeps its look. */
export function applyLooks(layers: CanvasLayer[], looks: Record<string, LayerLook>): CanvasLayer[] {
  return layers.map((layer) => {
    const look = looks[layer.id];
    if (!look) return layer;
    const next = { ...layer } as unknown as LayerLook;
    for (const key of LOOK_KEYS) delete next[key];
    return { ...next, ...look } as unknown as CanvasLayer;
  });
}

const newId = () => `version-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const makeVersion = (name: string, layers: CanvasLayer[], background: CanvasBackground): DesignVersion => ({
  id: newId(),
  name,
  background,
  looks: looksOf(layers),
});

/** Stores what is on the canvas in the active version, and gives new layers to the others. */
export function captureVersion(
  versions: DesignVersion[],
  active: number,
  layers: CanvasLayer[],
  background: CanvasBackground
): DesignVersion[] {
  const looks = looksOf(layers);
  return versions.map((v, i) => (i === active ? { ...v, background, looks } : { ...v, looks: { ...looks, ...v.looks } }));
}

// Pictures sit inside the file as long text. One used by several versions is written once.
const IMAGE_REF = '@image:';
const LONG_TEXT = 1000;

function mapStrings(value: unknown, change: (text: string) => string): unknown {
  if (typeof value === 'string') return change(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, change));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, change)]));
  }
  return value;
}

/** The first version becomes the file's own layers and background; the others keep only what differs. */
export function packVersions(
  versions: DesignVersion[],
  layers: CanvasLayer[]
): Pick<ProjectWorkFile, 'layers' | 'background' | 'versions' | 'versionImages'> {
  const [first, ...others] = versions;
  const base = applyLooks(layers, first.looks);
  const baseLooks = looksOf(base);

  const saved: SavedVersion[] = others.map((v) => {
    const looks: Record<string, LayerLook> = {};
    for (const [id, from] of Object.entries(baseLooks)) {
      const to = v.looks[id];
      if (!to) continue;
      const changed: LayerLook = {};
      // null marks a field this version does not have
      for (const key of LOOK_KEYS) if (!same(from[key], to[key])) changed[key] = to[key] ?? null;
      if (Object.keys(changed).length > 0) looks[id] = changed;
    }
    return { name: v.name, ...(same(v.background, first.background) ? {} : { background: v.background }), looks };
  });

  const images: string[] = [];
  const packed = mapStrings(saved, (text) => {
    if (text.length < LONG_TEXT) return text;
    let index = images.indexOf(text);
    if (index < 0) index = images.push(text) - 1;
    return `${IMAGE_REF}${index}`;
  }) as SavedVersion[];

  return {
    layers: base,
    background: first.background,
    versions: [{ name: first.name, looks: {} }, ...packed],
    versionImages: images,
  };
}

/** The versions of a file, or an empty list for a design with a single look. */
export function unpackVersions(file: ProjectWorkFile): DesignVersion[] {
  if (!Array.isArray(file.versions) || file.versions.length < 2) return [];
  const layers = file.layers || [];
  const baseLooks = looksOf(layers);
  const saved = mapStrings(file.versions, (text) =>
    text.startsWith(IMAGE_REF) ? file.versionImages?.[Number(text.slice(IMAGE_REF.length))] ?? '' : text
  ) as SavedVersion[];

  return saved.map((v, i) => {
    const looks: Record<string, LayerLook> = {};
    for (const [id, base] of Object.entries(baseLooks)) {
      const look: LayerLook = { ...base, ...(i > 0 ? v.looks?.[id] : undefined) };
      for (const key of Object.keys(look)) if (look[key] === null) delete look[key];
      looks[id] = look;
    }
    return {
      id: newId(),
      name: v.name || `Version ${i + 1}`,
      background: (i > 0 && v.background) || file.background || { type: 'solid', color: '#FFFFFF' },
      looks,
    };
  });
}
