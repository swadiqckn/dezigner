import { GeneratedSvgResult, GeneratorConfig } from '../types/generator';
import { mapBeginnerToEngineParameters } from '../types/parameters';
import { generateWaveSvg } from './waveEngine';
import { generateGeometricSvg } from './geometricEngine';
import { generateRadialSvg } from './radialEngine';
import { generateOrganicSvg } from './organicEngine';
import { generateParticleSvg } from './particleEngine';
import { generateMeshSvg } from './meshEngine';
import { generateAuroraSvg } from './auroraEngine';
import { generateGrungeSvg } from './grungeEngine';

export function generateBackgroundSvg(config: GeneratorConfig): GeneratedSvgResult {
  const { width, height, engine, seed, controlMode, beginner, color, composition } = config;

  const activeParams =
    controlMode === 'beginner'
      ? mapBeginnerToEngineParameters(engine, beginner, config.parameters[engine])
      : config.parameters[engine];

  switch (engine) {
    case 'wave':
      return generateWaveSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['wave'],
        color,
        composition,
        seed
      );
    case 'geometric':
      return generateGeometricSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['geometric'],
        color,
        composition,
        seed
      );
    case 'radial':
      return generateRadialSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['radial'],
        color,
        composition,
        seed
      );
    case 'organic':
      return generateOrganicSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['organic'],
        color,
        composition,
        seed
      );
    case 'particle':
      return generateParticleSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['particle'],
        color,
        composition,
        seed
      );
    case 'mesh':
      return generateMeshSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['mesh'],
        color,
        composition,
        seed
      );
    case 'aurora':
      return generateAuroraSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['aurora'],
        color,
        composition,
        seed
      );
    case 'grunge':
      return generateGrungeSvg(
        width,
        height,
        activeParams as GeneratorConfig['parameters']['grunge'],
        color,
        composition,
        seed
      );
  }
}
