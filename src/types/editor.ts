export type LayerType = 
  | 'text' 
  | 'image' 
  | 'rect' 
  | 'circle' 
  | 'line' 
  | 'star' 
  | 'polygon' 
  | 'icon' 
  | 'path'
  | 'badge'
  | 'group';

export type AnchorPoint = 
  | 'top-left' 
  | 'top-center' 
  | 'top-right' 
  | 'middle-left' 
  | 'center' 
  | 'middle-right' 
  | 'bottom-left' 
  | 'bottom-center' 
  | 'bottom-right';

export interface BaseLayer {
  id: string;
  name: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height?: number;
  rotation?: number; // degrees
  scaleX?: number;
  scaleY?: number;
  anchor?: AnchorPoint;
  groupId?: string; // If grouped inside a parent group
  opacity?: number; // 0 to 1
  blendMode?: GlobalCompositeOperation;
  backdropBlur?: number; // Frosted-glass background blur in px (0 to 40)
  colorLinks?: ColorLinks;
  fillPatternSrc?: string; // Optional SVG/image data URL used as pattern fill for shapes, paths, icons, and text
  fillPatternProcedural?: boolean; // When true, tiles seamlessly ('repeat') with fillPatternScale
  fillPatternScale?: number; // Scale multiplier for procedural/tiled textures (default 1)
  fillGradient?: {
    type: 'linear' | 'radial';
    angle: number;
    stops: Array<{ offset: number; color: string }>;
  };
  visible?: boolean;
  locked?: boolean; // UX restriction: cannot drag or resize
  deletable?: boolean; // Cannot delete if false (ERP protection)
  editable?: boolean; // Cannot edit text/properties if false
  selectable?: boolean; // Cannot be selected if false
  zIndex?: number;
  // Template variable metadata for bulk generation & recurring usage
  isTemplate?: boolean;
  templateId?: string;
  templateType?: 'text' | 'image' | 'icon';
  placeholderValue?: string;
}

export interface TemplateLayerVariable {
  id: string;
  type: 'text' | 'image' | 'icon';
  value: string;
}

export interface TextWordStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline' | 'line-through';
  color?: string;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight?: 'normal' | 'bold' | '300' | '400' | '500' | '600' | '700' | '800' | '900' | string;
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline' | 'line-through';
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  letterSpacing?: number;
  lineHeight?: number;
  color: string; // text fill
  backgroundColor?: string;
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowOpacity?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize' | 'camelcase';
  autoWidth?: boolean; // if true, text stays on single line until manual newline
  wordStyles?: Record<number, TextWordStyle>; // per-word styling keyed by non-whitespace word index
}

/** Non-destructive picture corrections; a missing value means "unchanged". */
export interface ImageAdjustments {
  hue?: number; // -180 to 180 degrees
  saturation?: number; // -100 to 100
  lightness?: number; // -100 to 100
  contrast?: number; // -100 to 100
  black?: number; // levels: input darkest, 0 to 254
  white?: number; // levels: input lightest, 1 to 255
  gamma?: number; // levels: midtones, 1 is unchanged
  /** Hue, saturation and lightness come from a colour variable: `base` (the picture's main colour) is turned into it. */
  follow?: { id: string; base: string };
  /** Pixels of these colours ("#RRGGBB"), and ones near them, are made see-through. */
  removeColors?: string[];
  removeRange?: number; // 0 (only that colour) to 100 (all its shades)
}

export interface ImageLayer extends BaseLayer {
  adjustments?: ImageAdjustments;
  type: 'image';
  src: string;
  naturalWidth?: number;
  naturalHeight?: number;
  fit?: 'cover' | 'contain' | 'fill';
  cornerRadius?: number;
  cornerRadii?: [number, number, number, number]; // [tl, tr, br, bl]
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowOpacity?: number;
  isExternal?: boolean;
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  clippedToId?: string; // Live non-destructive clipping mask layer ID (Photoshop-style)
  clipShape?: {
    type: 'rect' | 'circle' | 'star' | 'polygon' | 'path' | 'text' | 'image';
    cornerRadius?: number;
    numPoints?: number;
    sides?: number;
    shapeVariant?: string;
    data?: string;
    viewBox?: [number, number, number, number];
    // Text mask fields
    text?: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    fontStyle?: string;
    textAlign?: 'left' | 'center' | 'right';
    letterSpacing?: number;
    lineHeight?: number;
    // Image mask field
    maskSrc?: string;
  };
}

export interface ShapeLayer extends BaseLayer {
  type: 'rect' | 'circle' | 'line' | 'star' | 'polygon' | 'badge';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number; // for rect
  cornerRadii?: [number, number, number, number]; // [tl, tr, br, bl]
  dash?: number[]; // dashed lines/borders
  points?: number[]; // for line / polygon
  sides?: number; // for regular polygon (3 = triangle, 5 = pentagon, 6 = hexagon, etc.)
  shapeVariant?: string; // 'triangle' | 'pentagon' | 'hexagon' | 'octagon' | 'diamond' | 'arrow' | 'heart' | 'cross' | 'pill'
  numPoints?: number; // for star
  innerRadius?: number; // for star
  outerRadius?: number; // for star
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowOpacity?: number;
  badgeStyle?: 'ribbon' | 'circle-star' | 'tag' | 'pill' | 'banner';
}

export interface IconLayer extends BaseLayer {
  type: 'icon';
  iconName: string; // FontAwesome icon name (e.g. "fa-solid fa-phone", "fa-brands fa-instagram", "phone") or legacy Lucide name
  svgString?: string; // optional legacy fallback
  fill?: string;
  stroke: string;
  strokeWidth?: number;
}

export interface PathLayer extends BaseLayer {
  type: 'path';
  data: string; // SVG path `d` string
  viewBox?: [number, number, number, number]; // [minX, minY, width, height], defaults to [0, 0, 100, 100]
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowOpacity?: number;
}

export interface BadgeLayer extends BaseLayer {
  type: 'badge';
  badgeStyle: 'ribbon' | 'circle-star' | 'tag' | 'pill' | 'banner';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  text?: string;
  textColor?: string;
  fontSize?: number;
}

export interface GroupLayer extends BaseLayer {
  type: 'group';
  layerIds: string[]; // IDs of member layers in the group
  originX?: number; // world X of group's top-left at creation (children render at child.x - originX)
  originY?: number; // world Y of group's top-left at creation (children render at child.y - originY)
}

export type CanvasLayer = TextLayer | ImageLayer | ShapeLayer | IconLayer | PathLayer | BadgeLayer | GroupLayer;

export type NewLayerInput = (
  | Omit<TextLayer, 'id'>
  | Omit<ImageLayer, 'id'>
  | Omit<ShapeLayer, 'id'>
  | Omit<IconLayer, 'id'>
  | Omit<PathLayer, 'id'>
  | Omit<BadgeLayer, 'id'>
  | Omit<GroupLayer, 'id'>
) & { id?: string; height?: number };

export interface CustomFontItem {
  name: string;
  family: string;
  dataUrl?: string;
  format?: string;
}

/** The layer fields that belong to a version: its values and styles. */
export type LayerLook = Record<string, unknown>;

/** One version of a design; which layers there are and where they sit is shared by all. */
export interface DesignVersion {
  id: string;
  name: string;
  background: CanvasBackground;
  looks: Record<string, LayerLook>;
}

/** A version in a file: only what differs from the file's own layers and background. */
export interface SavedVersion {
  name: string;
  background?: CanvasBackground;
  looks: Record<string, LayerLook>;
}

export interface ProjectWorkFile {
  version: number;
  title: string;
  width: number;
  height: number;
  presetName: string;
  background: CanvasBackground;
  layers: CanvasLayer[];
  customFonts?: CustomFontItem[];
  /** Present when the design has two or more versions; the first is the design itself. */
  versions?: SavedVersion[];
  /** Pictures used by the versions, referred to as "@image:<index>". */
  versionImages?: string[];
  colorVariables?: ColorVariable[];
  colorSets?: ColorSet[];
  savedAt: string;
}

export interface DesignComponentFile {
  version: number;
  type: 'dezigner-component';
  name: string;
  layers: CanvasLayer[];
  customFonts?: CustomFontItem[];
  createdAt: string;
}

export interface CanvasDimensions {
  width: number;
  height: number;
  name: string;
  category: 'instagram' | 'print' | 'social' | 'custom';
  description?: string;
}

/** Where a layer or background follows colour variables: field path -> variable id. */
export type ColorLinks = Record<string, string>;

/** A named colour, used in many places and changed in one. */
export interface ColorVariable {
  id: string;
  name: string;
  value: string;
}

/** Saved values for the variables, kept in the design: variable id -> colour. */
export interface ColorSet {
  id: string;
  name: string;
  values: Record<string, string>;
}

export interface CanvasBackground {
  colorLinks?: ColorLinks;
  type: 'solid' | 'gradient' | 'image';
  color: string;
  gradient?: {
    type: 'linear' | 'radial';
    angle: number;
    stops: Array<{ offset: number; color: string }>;
  };
  imageSrc?: string;
  svgMarkup?: string;
}

export interface PosterTemplate {
  id: string;
  title: string;
  category: 
    | 'Educational Events'
    | 'Arts Festivals'
    | 'Sports Events'
    | 'Competitions'
    | 'Islamic Events'
    | 'Announcements'
    | 'Birthday Posters'
    | 'Social Media'
    | 'Certificates';
  thumbnail?: string;
  canvas: {
    width: number;
    height: number;
    background: CanvasBackground;
  };
  layers: CanvasLayer[];
}

export interface ERPExternalConfig {
  version?: number;
  canvas?: {
    width?: number;
    height?: number;
    background?: string | CanvasBackground;
    name?: string;
  };
  layers: Array<Partial<CanvasLayer> & { id: string; type: LayerType }>;
  meta?: {
    tenantId?: string;
    tenantName?: string;
    callbackUrl?: string;
    readOnlyTenantLayers?: boolean;
    hideExportOptions?: boolean;
    exportFormat?: 'png' | 'jpg' | 'pdf';
  };
}

export interface GuideLine {
  orientation: 'vertical' | 'horizontal';
  position: number;
}
