export type EngineId =
  | 'wave'
  | 'geometric'
  | 'radial'
  | 'organic'
  | 'particle'
  | 'mesh'
  | 'aurora'
  | 'grunge';

export type ControlMode = 'beginner' | 'advanced';

export type CompositionMode =
  | 'balanced'
  | 'left-text'
  | 'right-text'
  | 'top-text'
  | 'bottom-text'
  | 'center-focus'
  | 'diagonal'
  | 'full-coverage'
  | 'minimal';

export type ColorFillMode =
  | 'solid'
  | 'linear-gradient'
  | 'radial-gradient'
  | 'multi-stop';

export interface PaletteDefinition {
  id: string;
  name: string;
  colors: string[];
  background: string;
}

export interface ColorConfig {
  paletteId: string;
  colors: string[];
  backgroundColor: string;
  fillMode: ColorFillMode;
  gradientAngle: number;
  opacity: number;
}

export interface CompositionConfig {
  mode: CompositionMode;
  safeAreaSize: number; // 0 to 0.65
  focalX: number; // 0 to 1
  focalY: number; // 0 to 1
  visualDensity: number; // 0.1 to 1
  balance: number; // 0 to 1
}

export interface BeginnerParams {
  style: number; // 0 to 100
  complexity: number; // 0 to 100
  density: number; // 0 to 100
  depth: number; // 0 to 100
  smoothness: number; // 0 to 100
  variation: number; // 0 to 100
}

export interface WaveParameters {
  waveStyle: 'filled' | 'ribbons' | 'wireframe' | 'glow';
  amplitude: number; // 10 - 280
  frequency: number; // 0.002 - 0.03
  phase: number; // 0 - 6.28
  waveCount: number; // 1 - 5
  layerCount: number; // 2 - 12
  direction: 'horizontal' | 'vertical' | 'diagonal';
  smoothness: number; // 0.1 - 1
  verticalOffset: number; // -0.4 - 0.4
  horizontalOffset: number; // -0.4 - 0.4
  overlapIntensity: number; // 0.1 - 1
}

export type GeometricShapeType =
  | 'mixed'
  | 'circle'
  | 'triangle'
  | 'rectangle'
  | 'square'
  | 'hexagon'
  | 'polygon'
  | 'diamond';

export interface GeometricParameters {
  shapeType: GeometricShapeType;
  shapeCount: number; // 6 - 120
  size: number; // 20 - 260
  rotation: number; // 0 - 360
  spacing: number; // 0.5 - 2.5
  gridDensity: number; // 2 - 12
  randomRotation: number; // 0 - 1
  randomScaling: number; // 0 - 1
  positionVariation: number; // 0 - 1
  transparency: number; // 0.1 - 1
  layoutMode: 'grid' | 'scattered' | 'clustered' | 'bauhaus';
}

export interface RadialParameters {
  circleCount: number; // 3 - 30
  radius: number; // 40 - 600
  centerX: number; // 0 - 1
  centerY: number; // 0 - 1
  strokeWidth: number; // 1 - 24
  rotation: number; // 0 - 360
  radialSpacing: number; // 0.4 - 2.0
  distortion: number; // 0 - 1
  opacity: number; // 0.1 - 1
  radialElementCount: number; // 4 - 48
  styleMode: 'concentric' | 'sunburst' | 'waves' | 'orbit';
}

export interface OrganicParameters {
  blobCount: number; // 2 - 16
  size: number; // 80 - 500
  smoothness: number; // 0.2 - 1
  distortion: number; // 0.05 - 0.9
  complexity: number; // 4 - 16 (control points)
  rotation: number; // 0 - 360
  overlapping: number; // 0 - 1
  colorVariation: number; // 0 - 1
}

export interface ParticleParameters {
  particleCount: number; // 20 - 400
  dotSize: number; // 2 - 40
  density: number; // 0.2 - 1
  distribution: 'halftone' | 'flow' | 'wave' | 'random' | 'radial' | 'polka';
  patternDirection: number; // 0 - 360
  opacity: number; // 0.1 - 1
  sizeVariation: number; // 0 - 1
  fadeIntensity: number; // 0 - 1
  waveInfluence: number; // 0 - 1
}

export interface MeshParameters {
  pointCount: number; // 8 - 80
  connectionDistance: number; // 60 - 450
  lineThickness: number; // 0.5 - 6
  meshComplexity: number; // 0.2 - 1
  nodeSize: number; // 0 - 12
  randomness: number; // 0 - 1
  polygonFill: boolean;
  transparency: number; // 0.1 - 1
}

export interface AuroraParameters {
  styleMode: 'mesh-gradient' | 'aurora-wave' | 'fluted-glass' | 'starry-twilight';
  blobCount: number; // 3 - 10
  blurAmount: number; // 20 - 160
  grainIntensity: number; // 0 - 0.45
  fluteCount: number; // 8 - 48
  starCount: number; // 0 - 150
  angle: number; // 0 - 360
  intensity: number; // 0.3 - 1
}

export interface GrungeParameters {
  styleMode: 'distressed' | 'paper-grain' | 'halftone-grit' | 'scratches';
  noiseScale: number; // 0.005 - 0.08
  octaves: number; // 1 - 6
  contrast: number; // 1 - 5
  scratchCount: number; // 0 - 120
  speckleCount: number; // 20 - 250
  opacity: number; // 0.15 - 1
  invert: boolean;
}

export type AnyEngineParameters =
  | WaveParameters
  | GeometricParameters
  | RadialParameters
  | OrganicParameters
  | ParticleParameters
  | MeshParameters
  | AuroraParameters
  | GrungeParameters;

export interface EngineParameterMap {
  wave: WaveParameters;
  geometric: GeometricParameters;
  radial: RadialParameters;
  organic: OrganicParameters;
  particle: ParticleParameters;
  mesh: MeshParameters;
  aurora: AuroraParameters;
  grunge: GrungeParameters;
}

export interface ParameterLocks {
  colors: boolean;
  composition: boolean;
  background: boolean;
  shapeCount: boolean;
  lockedKeys: Record<string, boolean>;
}

export interface GeneratorConfig {
  engine: EngineId;
  seed: number;
  width: number;
  height: number;
  controlMode: ControlMode;
  beginner: BeginnerParams;
  color: ColorConfig;
  composition: CompositionConfig;
  parameters: EngineParameterMap;
  locks: ParameterLocks;
}

export interface GeneratedSvgResult {
  svg: string;
  width: number;
  height: number;
  engine: EngineId;
  seed: number;
  layerCount: number;
  elementCount: number;
}

export interface ParameterControlSpec {
  key: string;
  label: string;
  type: 'range' | 'select' | 'boolean';
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
}
