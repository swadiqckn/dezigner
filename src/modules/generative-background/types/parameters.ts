import {
  BeginnerParams,
  EngineId,
  EngineParameterMap,
  ParameterControlSpec,
} from './generator';

export const DEFAULT_ENGINE_PARAMETERS: EngineParameterMap = {
  wave: {
    waveStyle: 'filled',
    amplitude: 110,
    frequency: 0.008,
    phase: 0.5,
    waveCount: 2,
    layerCount: 5,
    direction: 'horizontal',
    smoothness: 0.85,
    verticalOffset: 0,
    horizontalOffset: 0,
    overlapIntensity: 0.65,
  },
  geometric: {
    shapeType: 'mixed',
    shapeCount: 32,
    size: 110,
    rotation: 24,
    spacing: 1.15,
    gridDensity: 6,
    randomRotation: 0.45,
    randomScaling: 0.4,
    positionVariation: 0.35,
    transparency: 0.72,
    layoutMode: 'grid',
  },
  radial: {
    circleCount: 10,
    radius: 420,
    centerX: 0.5,
    centerY: 0.5,
    strokeWidth: 4,
    rotation: 15,
    radialSpacing: 1.0,
    distortion: 0.15,
    opacity: 0.75,
    radialElementCount: 16,
    styleMode: 'concentric',
  },
  organic: {
    blobCount: 6,
    size: 260,
    smoothness: 0.85,
    distortion: 0.38,
    complexity: 8,
    rotation: 20,
    overlapping: 0.6,
    colorVariation: 0.7,
  },
  particle: {
    particleCount: 180,
    dotSize: 12,
    density: 0.75,
    distribution: 'wave',
    patternDirection: 25,
    opacity: 0.8,
    sizeVariation: 0.6,
    fadeIntensity: 0.55,
    waveInfluence: 0.7,
  },
  mesh: {
    pointCount: 34,
    connectionDistance: 240,
    lineThickness: 1.8,
    meshComplexity: 0.75,
    nodeSize: 4,
    randomness: 0.55,
    polygonFill: true,
    transparency: 0.78,
  },
  aurora: {
    styleMode: 'mesh-gradient',
    blobCount: 5,
    blurAmount: 95,
    grainIntensity: 0.12,
    fluteCount: 24,
    starCount: 40,
    angle: 135,
    intensity: 0.85,
  },
  grunge: {
    styleMode: 'distressed',
    noiseScale: 0.025,
    octaves: 4,
    contrast: 2.6,
    scratchCount: 45,
    speckleCount: 120,
    opacity: 0.75,
    invert: false,
  },
};

export const ENGINE_META: Record<
  EngineId,
  { id: EngineId; name: string; shortName: string; description: string }
> = {
  wave: {
    id: 'wave',
    name: 'Abstract Waves',
    shortName: 'Waves',
    description: 'Layered flowing sine & cubic Bézier waves',
  },
  geometric: {
    id: 'geometric',
    name: 'Geometric Grid',
    shortName: 'Geometric',
    description: 'Structured polygons, grids & spatial repetition',
  },
  radial: {
    id: 'radial',
    name: 'Radial & Polar',
    shortName: 'Radial',
    description: 'Concentric rings, sunbursts & orbital geometry',
  },
  organic: {
    id: 'organic',
    name: 'Organic Blobs',
    shortName: 'Organic',
    description: 'Fluid parametric shapes & soft liquid forms',
  },
  particle: {
    id: 'particle',
    name: 'Particle Field',
    shortName: 'Particles',
    description: 'Halftones, dotted waves & probability fields',
  },
  mesh: {
    id: 'mesh',
    name: 'Triangulated Mesh',
    shortName: 'Mesh',
    description: 'Low-poly Delaunay triangulation & node networks',
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora & Gradients',
    shortName: 'Aurora',
    description: 'Smooth mesh gradients, fluted glass & starry twilight',
  },
  grunge: {
    id: 'grunge',
    name: 'Grunge & Texture',
    shortName: 'Grunge',
    description: 'Procedural distressed paper, scratches & halftone grit',
  },
};

export const ENGINE_CONTROL_SPECS: Record<EngineId, ParameterControlSpec[]> = {
  wave: [
    {
      key: 'waveStyle',
      label: 'Wave Style',
      type: 'select',
      options: [
        { value: 'filled', label: 'Layered Waves' },
        { value: 'ribbons', label: 'Silk Ribbons' },
        { value: 'wireframe', label: 'Wireframe Lines' },
        { value: 'glow', label: 'Luminous Light Streaks' },
      ],
    },
    {
      key: 'direction',
      label: 'Wave Direction',
      type: 'select',
      options: [
        { value: 'horizontal', label: 'Horizontal' },
        { value: 'vertical', label: 'Vertical' },
        { value: 'diagonal', label: 'Diagonal' },
      ],
    },
    { key: 'layerCount', label: 'Layer Count', type: 'range', min: 2, max: 12, step: 1 },
    { key: 'amplitude', label: 'Amplitude', type: 'range', min: 10, max: 280, step: 5 },
    { key: 'frequency', label: 'Frequency', type: 'range', min: 0.002, max: 0.025, step: 0.001 },
    { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 6.28, step: 0.1 },
    { key: 'waveCount', label: 'Harmonic Waves', type: 'range', min: 1, max: 5, step: 1 },
    { key: 'smoothness', label: 'Curve Smoothness', type: 'range', min: 0.1, max: 1, step: 0.05 },
    { key: 'overlapIntensity', label: 'Overlap Intensity', type: 'range', min: 0.1, max: 1, step: 0.05 },
    { key: 'verticalOffset', label: 'Vertical Offset', type: 'range', min: -0.4, max: 0.4, step: 0.02 },
    { key: 'horizontalOffset', label: 'Horizontal Offset', type: 'range', min: -0.4, max: 0.4, step: 0.02 },
  ],
  geometric: [
    {
      key: 'shapeType',
      label: 'Shape Type',
      type: 'select',
      options: [
        { value: 'mixed', label: 'Mixed Shapes' },
        { value: 'circle', label: 'Circles' },
        { value: 'triangle', label: 'Triangles' },
        { value: 'square', label: 'Squares' },
        { value: 'rectangle', label: 'Rectangles' },
        { value: 'hexagon', label: 'Hexagons' },
        { value: 'diamond', label: 'Diamonds' },
        { value: 'polygon', label: 'Polygons' },
      ],
    },
    {
      key: 'layoutMode',
      label: 'Layout System',
      type: 'select',
      options: [
        { value: 'grid', label: 'Structured Grid' },
        { value: 'bauhaus', label: 'Bauhaus Tiles' },
        { value: 'scattered', label: 'Scattered' },
        { value: 'clustered', label: 'Clustered' },
      ],
    },
    { key: 'shapeCount', label: 'Shape Count', type: 'range', min: 6, max: 120, step: 2 },
    { key: 'size', label: 'Base Size', type: 'range', min: 20, max: 260, step: 5 },
    { key: 'gridDensity', label: 'Grid Density', type: 'range', min: 2, max: 12, step: 1 },
    { key: 'spacing', label: 'Spacing', type: 'range', min: 0.5, max: 2.5, step: 0.05 },
    { key: 'rotation', label: 'Base Rotation', type: 'range', min: 0, max: 360, step: 5 },
    { key: 'randomRotation', label: 'Random Rotation', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'randomScaling', label: 'Random Scaling', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'positionVariation', label: 'Position Variation', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'transparency', label: 'Transparency', type: 'range', min: 0.1, max: 1, step: 0.05 },
  ],
  radial: [
    {
      key: 'styleMode',
      label: 'Radial Style',
      type: 'select',
      options: [
        { value: 'concentric', label: 'Concentric Circles' },
        { value: 'sunburst', label: 'Sunburst Rays' },
        { value: 'waves', label: 'Radial Waves' },
        { value: 'orbit', label: 'Abstract Orbit' },
      ],
    },
    { key: 'circleCount', label: 'Ring / Layer Count', type: 'range', min: 3, max: 30, step: 1 },
    { key: 'radialElementCount', label: 'Radial Elements', type: 'range', min: 4, max: 48, step: 1 },
    { key: 'radius', label: 'Max Radius', type: 'range', min: 80, max: 800, step: 10 },
    { key: 'centerX', label: 'Centre X', type: 'range', min: 0, max: 1, step: 0.02 },
    { key: 'centerY', label: 'Centre Y', type: 'range', min: 0, max: 1, step: 0.02 },
    { key: 'strokeWidth', label: 'Stroke Width', type: 'range', min: 1, max: 24, step: 0.5 },
    { key: 'radialSpacing', label: 'Radial Spacing', type: 'range', min: 0.4, max: 2, step: 0.05 },
    { key: 'rotation', label: 'Rotation', type: 'range', min: 0, max: 360, step: 5 },
    { key: 'distortion', label: 'Distortion', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'opacity', label: 'Opacity', type: 'range', min: 0.1, max: 1, step: 0.05 },
  ],
  organic: [
    { key: 'blobCount', label: 'Blob Count', type: 'range', min: 2, max: 16, step: 1 },
    { key: 'size', label: 'Blob Size', type: 'range', min: 80, max: 520, step: 10 },
    { key: 'complexity', label: 'Control Points', type: 'range', min: 4, max: 16, step: 1 },
    { key: 'smoothness', label: 'Smoothness', type: 'range', min: 0.2, max: 1, step: 0.05 },
    { key: 'distortion', label: 'Distortion', type: 'range', min: 0.05, max: 0.9, step: 0.05 },
    { key: 'rotation', label: 'Rotation', type: 'range', min: 0, max: 360, step: 5 },
    { key: 'overlapping', label: 'Overlapping', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'colorVariation', label: 'Colour Variation', type: 'range', min: 0, max: 1, step: 0.05 },
  ],
  particle: [
    {
      key: 'distribution',
      label: 'Distribution',
      type: 'select',
      options: [
        { value: 'halftone', label: 'Halftone Grid' },
        { value: 'wave', label: 'Dotted Waves' },
        { value: 'polka', label: 'Polka Dots' },
        { value: 'flow', label: 'Particle Flow' },
        { value: 'radial', label: 'Radial Field' },
        { value: 'random', label: 'Stochastic Scatter' },
      ],
    },
    { key: 'particleCount', label: 'Particle Count', type: 'range', min: 20, max: 400, step: 10 },
    { key: 'dotSize', label: 'Dot Size', type: 'range', min: 2, max: 40, step: 1 },
    { key: 'density', label: 'Density', type: 'range', min: 0.2, max: 1, step: 0.05 },
    { key: 'patternDirection', label: 'Pattern Direction', type: 'range', min: 0, max: 360, step: 5 },
    { key: 'sizeVariation', label: 'Size Variation', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'fadeIntensity', label: 'Fade Intensity', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'waveInfluence', label: 'Wave Influence', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'opacity', label: 'Opacity', type: 'range', min: 0.1, max: 1, step: 0.05 },
  ],
  mesh: [
    { key: 'pointCount', label: 'Point Count', type: 'range', min: 8, max: 80, step: 2 },
    { key: 'connectionDistance', label: 'Connection Distance', type: 'range', min: 60, max: 480, step: 10 },
    { key: 'lineThickness', label: 'Line Thickness', type: 'range', min: 0.5, max: 6, step: 0.25 },
    { key: 'meshComplexity', label: 'Mesh Complexity', type: 'range', min: 0.2, max: 1, step: 0.05 },
    { key: 'nodeSize', label: 'Node Size', type: 'range', min: 0, max: 12, step: 0.5 },
    { key: 'randomness', label: 'Randomness', type: 'range', min: 0, max: 1, step: 0.05 },
    { key: 'polygonFill', label: 'Low-Poly Polygon Fill', type: 'boolean' },
    { key: 'transparency', label: 'Transparency', type: 'range', min: 0.1, max: 1, step: 0.05 },
  ],
  aurora: [
    {
      key: 'styleMode',
      label: 'Gradient Style',
      type: 'select',
      options: [
        { value: 'mesh-gradient', label: 'Mesh Gradient' },
        { value: 'aurora-wave', label: 'Aurora Flow' },
        { value: 'fluted-glass', label: 'Fluted Glass' },
        { value: 'starry-twilight', label: 'Starry Twilight' },
      ],
    },
    { key: 'blobCount', label: 'Colour Orbs', type: 'range', min: 3, max: 10, step: 1 },
    { key: 'blurAmount', label: 'Softness / Blur', type: 'range', min: 20, max: 160, step: 5 },
    { key: 'grainIntensity', label: 'Film Grain', type: 'range', min: 0, max: 0.45, step: 0.02 },
    { key: 'fluteCount', label: 'Flute Rib Count', type: 'range', min: 8, max: 48, step: 2 },
    { key: 'starCount', label: 'Sparkle / Stars', type: 'range', min: 0, max: 150, step: 5 },
    { key: 'angle', label: 'Gradient Angle', type: 'range', min: 0, max: 360, step: 5 },
    { key: 'intensity', label: 'Colour Intensity', type: 'range', min: 0.3, max: 1, step: 0.05 },
  ],
  grunge: [
    {
      key: 'styleMode',
      label: 'Texture Style',
      type: 'select',
      options: [
        { value: 'distressed', label: 'Distressed Grunge' },
        { value: 'paper-grain', label: 'Paper & Film Grain' },
        { value: 'halftone-grit', label: 'Halftone Grit' },
        { value: 'scratches', label: 'Scratches & Splatter' },
      ],
    },
    { key: 'noiseScale', label: 'Grain Scale', type: 'range', min: 0.005, max: 0.08, step: 0.003 },
    { key: 'octaves', label: 'Detail Octaves', type: 'range', min: 1, max: 6, step: 1 },
    { key: 'contrast', label: 'Grit Contrast', type: 'range', min: 1, max: 5, step: 0.2 },
    { key: 'scratchCount', label: 'Scratch Lines', type: 'range', min: 0, max: 120, step: 5 },
    { key: 'speckleCount', label: 'Speckles', type: 'range', min: 20, max: 250, step: 10 },
    { key: 'opacity', label: 'Texture Opacity', type: 'range', min: 0.15, max: 1, step: 0.05 },
    { key: 'invert', label: 'Invert Texture', type: 'boolean' },
  ],
};

/**
 * Maps intuitive Beginner Mode sliders (0..100) to engine-specific mathematical parameters.
 */
export function mapBeginnerToEngineParameters<T extends EngineId>(
  engine: T,
  beginner: BeginnerParams,
  base: EngineParameterMap[T]
): EngineParameterMap[T] {
  const s = beginner.style / 100;
  const c = beginner.complexity / 100;
  const d = beginner.density / 100;
  const depth = beginner.depth / 100;
  const smooth = beginner.smoothness / 100;
  const v = beginner.variation / 100;

  switch (engine) {
    case 'wave': {
      const directions: Array<'horizontal' | 'vertical' | 'diagonal'> = [
        'horizontal',
        'diagonal',
        'vertical',
      ];
      const dirIndex = Math.min(2, Math.floor(s * 2.99));
      return {
        ...base,
        direction: directions[dirIndex],
        layerCount: Math.round(2 + d * 8 + depth * 2),
        amplitude: Math.round(35 + c * 170 + v * 30),
        frequency: Number((0.003 + c * 0.014).toFixed(4)),
        waveCount: Math.round(1 + c * 3),
        smoothness: Number((0.2 + smooth * 0.8).toFixed(2)),
        overlapIntensity: Number((0.2 + depth * 0.75).toFixed(2)),
        phase: Number((v * Math.PI * 2).toFixed(2)),
      } as EngineParameterMap[T];
    }
    case 'geometric': {
      const layoutModes: Array<'grid' | 'scattered' | 'clustered'> = [
        'grid',
        'clustered',
        'scattered',
      ];
      const layoutIndex = Math.min(2, Math.floor(s * 2.99));
      return {
        ...base,
        layoutMode: layoutModes[layoutIndex],
        shapeCount: Math.round(8 + d * 82),
        gridDensity: Math.round(3 + d * 8),
        size: Math.round(45 + (1 - d * 0.4) * 140),
        randomRotation: Number((v * (1 - smooth * 0.5)).toFixed(2)),
        randomScaling: Number((c * 0.7 + v * 0.3).toFixed(2)),
        positionVariation: Number((v * (1 - smooth * 0.4)).toFixed(2)),
        transparency: Number((0.45 + depth * 0.45).toFixed(2)),
      } as EngineParameterMap[T];
    }
    case 'radial': {
      const styleModes: Array<'concentric' | 'sunburst' | 'waves' | 'orbit'> = [
        'concentric',
        'waves',
        'orbit',
        'sunburst',
      ];
      const modeIndex = Math.min(3, Math.floor(s * 3.99));
      return {
        ...base,
        styleMode: styleModes[modeIndex],
        circleCount: Math.round(4 + d * 20),
        radialElementCount: Math.round(6 + c * 34),
        distortion: Number(((1 - smooth) * 0.75 + v * 0.2).toFixed(2)),
        strokeWidth: Number((1.5 + (1 - d * 0.3) * 10).toFixed(1)),
        opacity: Number((0.35 + depth * 0.6).toFixed(2)),
        rotation: Math.round(v * 360),
      } as EngineParameterMap[T];
    }
    case 'organic': {
      return {
        ...base,
        blobCount: Math.round(2 + d * 10),
        size: Math.round(140 + (1 - d * 0.35) * 260),
        complexity: Math.round(5 + c * 9),
        smoothness: Number((0.3 + smooth * 0.7).toFixed(2)),
        distortion: Number((0.08 + (1 - smooth) * 0.5 + c * 0.25).toFixed(2)),
        overlapping: Number((0.2 + depth * 0.75).toFixed(2)),
        rotation: Math.round(v * 360),
        colorVariation: Number((0.3 + s * 0.7).toFixed(2)),
      } as EngineParameterMap[T];
    }
    case 'particle': {
      const dists: Array<'halftone' | 'wave' | 'flow' | 'radial' | 'random'> = [
        'halftone',
        'wave',
        'flow',
        'radial',
        'random',
      ];
      const distIdx = Math.min(4, Math.floor(s * 4.99));
      return {
        ...base,
        distribution: dists[distIdx],
        particleCount: Math.round(40 + d * 300),
        dotSize: Math.round(4 + (1 - d * 0.4) * 22),
        density: Number((0.3 + d * 0.7).toFixed(2)),
        sizeVariation: Number((c * 0.7 + v * 0.3).toFixed(2)),
        waveInfluence: Number((smooth * 0.85).toFixed(2)),
        fadeIntensity: Number((0.2 + depth * 0.7).toFixed(2)),
        patternDirection: Math.round(v * 360),
      } as EngineParameterMap[T];
    }
    case 'mesh': {
      return {
        ...base,
        pointCount: Math.round(12 + d * 54),
        connectionDistance: Math.round(120 + (1 - d * 0.3) * 240),
        meshComplexity: Number((0.25 + c * 0.75).toFixed(2)),
        randomness: Number((0.15 + v * 0.8 * (1 - smooth * 0.35)).toFixed(2)),
        polygonFill: s < 0.65,
        nodeSize: Number((c * 7).toFixed(1)),
        transparency: Number((0.4 + depth * 0.55).toFixed(2)),
      } as EngineParameterMap[T];
    }
    case 'aurora': {
      const styles: Array<'mesh-gradient' | 'aurora-wave' | 'fluted-glass' | 'starry-twilight'> = [
        'mesh-gradient',
        'aurora-wave',
        'fluted-glass',
        'starry-twilight',
      ];
      const idx = Math.min(3, Math.floor(s * 3.99));
      return {
        ...base,
        styleMode: styles[idx],
        blobCount: Math.round(3 + d * 6),
        blurAmount: Math.round(45 + smooth * 105),
        grainIntensity: Number(((1 - smooth) * 0.25 + v * 0.1).toFixed(2)),
        fluteCount: Math.round(12 + d * 30),
        starCount: Math.round(c * 110),
        angle: Math.round(v * 360),
        intensity: Number((0.5 + depth * 0.5).toFixed(2)),
      } as EngineParameterMap[T];
    }
    case 'grunge': {
      const styles: Array<'distressed' | 'paper-grain' | 'halftone-grit' | 'scratches'> = [
        'distressed',
        'paper-grain',
        'halftone-grit',
        'scratches',
      ];
      const idx = Math.min(3, Math.floor(s * 3.99));
      return {
        ...base,
        styleMode: styles[idx],
        noiseScale: Number((0.01 + (1 - smooth) * 0.05).toFixed(3)),
        octaves: Math.round(2 + c * 4),
        contrast: Number((1.5 + depth * 3.2).toFixed(1)),
        scratchCount: Math.round(c * 95),
        speckleCount: Math.round(40 + d * 180),
        opacity: Number((0.35 + depth * 0.6).toFixed(2)),
      } as EngineParameterMap[T];
    }
  }
}
