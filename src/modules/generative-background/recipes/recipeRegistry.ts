import { DesignRecipe } from './recipeTypes';

const r = (
  id: string,
  name: string,
  engine: DesignRecipe['engine'],
  style: string,
  paletteId: string,
  seed: number,
  params?: DesignRecipe['params'],
  compositionMode: DesignRecipe['compositionMode'] = 'top-text'
): DesignRecipe => ({ id, name, engine, style, paletteId, seed, params, compositionMode });

/** Looks modelled on the most common stock vector backgrounds. */
export const DESIGN_RECIPES: DesignRecipe[] = [
  r('corporate-swoosh', 'Corporate Swoosh', 'wave', 'swoosh', 'corporate-blue', 3101, { detail: 55, scale: 45, depth: 50 }),
  r('sunset-papercut', 'Sunset Papercut', 'wave', 'papercut', 'sunset', 4410, { detail: 55, scale: 50, depth: 60 }),
  r('ocean-papercut', 'Ocean Layers', 'wave', 'papercut', 'ocean', 5120, { detail: 70, scale: 40, depth: 70 }, 'balanced'),
  r('silk-ribbon', 'Silk Ribbon', 'wave', 'ribbon', 'midnight', 6031, { detail: 70, scale: 55, depth: 35 }, 'balanced'),
  r('red-frame', 'Red Curved Frame', 'wave', 'frame', 'rose', 7204, { detail: 40, scale: 55, depth: 50 }, 'center-focus'),
  r('retro-flow', 'Retro Flow', 'wave', 'bands', 'retro', 1880, { detail: 45, scale: 60, depth: 70 }, 'balanced'),
  r('mono-lines', 'Monochrome Lines', 'wave', 'lines', 'mono-light', 2290, { detail: 65, scale: 55, depth: 20 }, 'balanced'),
  r('business-diamonds', 'Business Diamonds', 'geometric', 'corporate', 'sky', 9122, { detail: 55, scale: 50, depth: 50 }),
  r('bauhaus-classic', 'Bauhaus Classic', 'geometric', 'bauhaus', 'bauhaus', 1201, { detail: 60, scale: 45, depth: 70 }, 'balanced'),
  r('memphis-party', 'Memphis Party', 'geometric', 'memphis', 'retro', 1350, { detail: 55, scale: 50, depth: 50 }, 'center-focus'),
  r('modern-shapes', 'Modern Shapes', 'geometric', 'shapes', 'neon', 1420, { detail: 80, scale: 40, depth: 50 }, 'balanced'),
  r('blue-chevron', 'Blue Chevron', 'geometric', 'chevron', 'corporate-blue', 1490, { detail: 60, scale: 55, depth: 55 }, 'center-focus'),
  r('fluid-corners', 'Fluid Corners', 'organic', 'blobs', 'mint', 2105, { detail: 50, scale: 55, depth: 40 }),
  r('liquid-marble', 'Liquid Marble', 'organic', 'marble', 'coral-teal', 2230, { detail: 40, scale: 55, depth: 55 }, 'balanced'),
  r('groovy-blue', 'Groovy Swirl', 'organic', 'groovy', 'ocean', 2280, { detail: 50, scale: 50, depth: 55 }, 'balanced'),
  r('topo-map', 'Topographic Map', 'organic', 'topographic', 'earth', 2390, { detail: 55, scale: 45, depth: 25 }, 'balanced'),
  r('leaf-frame', 'Leaf Frame', 'organic', 'botanical', 'mint', 2440, { detail: 50, scale: 55, depth: 50 }, 'center-focus'),
  r('mesh-pastel', 'Pastel Mesh', 'aurora', 'mesh', 'pastel', 3305, { detail: 55, scale: 60, depth: 70, grain: 20 }, 'balanced'),
  r('prism-light', 'Prism Light', 'aurora', 'prism', 'sky', 3350, { detail: 55, scale: 50, depth: 40 }, 'center-focus'),
  r('dreamy', 'Dreamy Pastel', 'aurora', 'dreamy', 'pastel', 3390, { detail: 55, scale: 50, depth: 50 }, 'center-focus'),
  r('northern-lights', 'Northern Lights', 'aurora', 'aurora', 'aurora', 3420, { detail: 55, scale: 55, depth: 70, grain: 15 }, 'balanced'),
  r('fluted-violet', 'Fluted Violet', 'aurora', 'fluted', 'midnight', 3470, { detail: 55, scale: 55, depth: 60, grain: 10 }, 'balanced'),
  r('grainy-orb', 'Grainy Orb', 'aurora', 'glow', 'neon', 3520, { detail: 40, scale: 60, depth: 70, grain: 50 }, 'top-text'),
  r('light-streak', 'Light Streak', 'light', 'streak', 'midnight', 4010, { detail: 40, scale: 45, depth: 50, grain: 6 }, 'top-text'),
  r('golden-silk', 'Golden Silk', 'light', 'silk', 'luxury-gold', 4060, { detail: 45, scale: 55, depth: 60, grain: 4 }, 'balanced'),
  r('glass-orb', 'Glass Orb', 'light', 'orb', 'aurora', 4120, { detail: 50, scale: 55, depth: 60, grain: 8 }, 'top-text'),
  r('retro-sunburst', 'Retro Sunburst', 'radial', 'sunburst', 'sunset', 5030, { detail: 45, scale: 50, depth: 50 }, 'balanced'),
  r('fine-rings', 'Fine Rings', 'radial', 'rings', 'mono-dark', 5090, { detail: 60, scale: 40, depth: 25 }, 'balanced'),
  r('layered-ripple', 'Layered Ripple', 'radial', 'ripple', 'sky', 5140, { detail: 55, scale: 40, depth: 55 }, 'top-text'),
  r('orbits', 'Modern Orbits', 'radial', 'orbits', 'earth', 5180, { detail: 50, scale: 55, depth: 45 }, 'top-text'),
  r('halftone-pop', 'Halftone Pop', 'particle', 'halftone', 'rose', 6020, { detail: 55, scale: 55, depth: 70 }, 'top-text'),
  r('tech-dot-wave', 'Tech Dot Wave', 'particle', 'dot-wave', 'ocean', 6080, { detail: 60, scale: 55, depth: 50 }, 'top-text'),
  r('bokeh-night', 'Bokeh Night', 'particle', 'bokeh', 'neon', 6130, { detail: 50, scale: 50, depth: 60 }, 'balanced'),
  r('yellow-streaks', 'Yellow Streaks', 'particle', 'streaks', 'retro', 6190, { detail: 50, scale: 55, depth: 45 }, 'top-text'),
  r('low-poly-blue', 'Low Poly Blue', 'mesh', 'low-poly', 'sky', 7020, { detail: 55, scale: 45, depth: 55 }, 'balanced'),
  r('plexus-tech', 'Plexus Tech', 'mesh', 'plexus', 'ocean', 7070, { detail: 55, scale: 45, depth: 55 }, 'left-text'),
  r('synth-terrain', 'Synth Terrain', 'mesh', 'terrain', 'neon', 7130, { detail: 55, scale: 55, depth: 50 }, 'top-text'),
  r('hex-lines', 'Nested Hexagons', 'pattern', 'hexagons', 'mono-light', 8010, { detail: 50, scale: 40, depth: 30 }, 'balanced'),
  r('iso-cubes', 'Isometric Cubes', 'pattern', 'cubes', 'mono-light', 8050, { detail: 40, scale: 45, depth: 45 }, 'balanced'),
  r('chevron-lines', 'Chevron Lines', 'pattern', 'chevrons', 'earth', 8090, { detail: 50, scale: 45, depth: 35 }, 'balanced'),
  r('noise-gradient', 'Noise Gradient', 'grunge', 'grain-gradient', 'sunset', 9010, { detail: 50, scale: 55, depth: 60, grain: 60 }, 'balanced'),
  r('kraft-paper', 'Kraft Paper', 'grunge', 'paper', 'earth', 9050, { detail: 50, scale: 50, depth: 50, grain: 8 }, 'balanced'),
  r('distressed', 'Distressed', 'grunge', 'grunge', 'mono-light', 9090, { detail: 50, scale: 50, depth: 55, grain: 12 }, 'balanced'),
];

export function getRecipeById(id: string): DesignRecipe | undefined {
  return DESIGN_RECIPES.find((recipe) => recipe.id === id);
}
