import { EngineId, EngineParams, GeneratedSvgResult, GeneratorConfig } from '../types/generator';
import { EngineDef, makeTone, StyleCtx, StyleDef } from '../core/style';
import { SeededRandom } from '../core/random';
import { darken, isDark, luminance, rampFromBackground } from '../core/color';
import { anchorFrames, anchorReach, buildVeil, fieldWeight, sanitizeComposition } from '../core/composition';
import { assembleSvgDocument } from '../core/svgRenderer';
import { clamp } from '../core/math';
import { WAVE_ENGINE } from './waveEngine';
import { GEOMETRIC_ENGINE } from './geometricEngine';
import { RADIAL_ENGINE } from './radialEngine';
import { ORGANIC_ENGINE } from './organicEngine';
import { PARTICLE_ENGINE } from './particleEngine';
import { MESH_ENGINE } from './meshEngine';
import { AURORA_ENGINE } from './auroraEngine';
import { GRUNGE_ENGINE } from './grungeEngine';
import { PATTERN_ENGINE } from './patternEngine';
import { LIGHT_ENGINE } from './lightEngine';

export const ENGINES: Record<EngineId, EngineDef> = {
  wave: WAVE_ENGINE,
  geometric: GEOMETRIC_ENGINE,
  radial: RADIAL_ENGINE,
  organic: ORGANIC_ENGINE,
  particle: PARTICLE_ENGINE,
  mesh: MESH_ENGINE,
  aurora: AURORA_ENGINE,
  grunge: GRUNGE_ENGINE,
  pattern: PATTERN_ENGINE,
  light: LIGHT_ENGINE,
};

export const ENGINE_ORDER: EngineId[] = ['wave', 'geometric', 'organic', 'aurora', 'light', 'radial', 'particle', 'mesh', 'pattern', 'grunge'];

export function getStyle(engine: EngineId, styleId: string): StyleDef {
  const def = ENGINES[engine] || ENGINES.wave;
  return def.styles.find((s) => s.id === styleId) || def.styles[0];
}

export function generateBackgroundSvg(config: GeneratorConfig): GeneratedSvgResult {
  const engine: EngineId = ENGINES[config.engine] ? config.engine : 'wave';
  const params: EngineParams = config.parameters[engine];
  const style = getStyle(engine, params?.style);
  const composition = sanitizeComposition(config.composition);
  const width = Math.max(100, Math.round(config.width));
  const height = Math.max(100, Math.round(config.height));
  const seed = Math.max(1, Math.round(config.seed) || 1);

  const colors = config.color.colors.length ? config.color.colors : ['#3B82F6'];
  let bg = config.color.backgroundColor;
  if (style.darkBackdrop && !isDark(bg)) {
    const deepest = [...colors].sort((a, b) => luminance(a) - luminance(b))[0];
    bg = darken(deepest, 0.82);
  }
  const ramp = rampFromBackground(colors, bg);
  const dark = isDark(bg);
  const norm = (v: number | undefined, fallback: number) => clamp((Number.isFinite(v) ? Number(v) : fallback) / 100, 0, 1);

  const baseCtx = {
    seed,
    detail: norm(params?.detail, 50),
    scale: norm(params?.scale, 50),
    depth: norm(params?.depth, 50),
    bg,
    dark,
    ramp,
    colors,
    tone: makeTone(ramp),
    mode: composition.mode,
  };

  const defs: string[] = [];
  const layers: string[] = [];
  let count = 0;

  if (style.kind === 'anchored') {
    const frames = anchorFrames(width, height, composition.mode);
    const reach = anchorReach(composition);
    frames.forEach((frame, i) => {
      const ctx: StyleCtx = {
        ...baseCtx,
        w: frame.vw,
        h: frame.vh,
        u: Math.min(frame.vw, frame.vh) / 1000,
        rng: new SeededRandom(seed + i * 7717),
        id: `s${seed}-${i}`,
        reach,
        weight: () => 1,
      };
      const out = style.render(ctx);
      defs.push(...out.defs);
      layers.push(frame.transform ? `<g transform="${frame.transform}">${out.body}</g>` : `<g>${out.body}</g>`);
      count += out.count;
    });
  } else {
    const ctx: StyleCtx = {
      ...baseCtx,
      w: width,
      h: height,
      u: Math.min(width, height) / 1000,
      rng: new SeededRandom(seed),
      id: `s${seed}`,
      reach: 1,
      weight: (nx, ny) => fieldWeight(nx, ny, composition),
    };
    const out = style.render(ctx);
    defs.push(...out.defs);
    layers.push(`<g>${out.body}</g>`);
    count += out.count;
    if (style.veil !== false) {
      const veil = buildVeil(`veil-${seed}`, width, height, bg, composition);
      defs.push(...veil.defs);
      if (veil.body) layers.push(veil.body);
    }
  }

  return assembleSvgDocument({
    width,
    height,
    engine,
    seed,
    background: bg,
    defs,
    layers,
    grain: norm(params?.grain, 0),
    dark,
    elementCount: count,
  });
}
