/** Point or vector in image pixel space (y grows downward) or in data space. */
export interface Vec2 { x: number; y: number }
/** How auto extraction turns detected lines into parts. */
export type ExtractMode = 'curve' | 'raw' | 'markers';
/** Axis-aligned rectangle in image px. */
export interface Rect { x: number; y: number; width: number; height: number }
/** Part of an auto extraction search area (image px): a rectangle, or a brush stroke `radius` px wide each side. */
export type Region = ({ type: 'rect' } & Rect) | { type: 'brush'; radius: number; points: Vec2[] };

export type AxisScale = 'linear' | 'log';
export interface AxisCalibration { p1: Vec2; v1: number; p2: Vec2; v2: number; scale: AxisScale }
export interface Calibration { x: AxisCalibration; y: AxisCalibration }

/** `hidden`: not drawn, picked or selected (still exported, like a hidden series); absent = shown. */
export interface LinePart { id: string; type: 'line'; ends: [Vec2, Vec2]; n: number; detached: Vec2[] | null; hidden?: boolean }
export interface SplinePart { id: string; type: 'spline'; controls: Vec2[]; n: number; detached: Vec2[] | null; hidden?: boolean }
export interface PointsPart { id: string; type: 'points'; points: Vec2[]; hidden?: boolean }
export type Part = LinePart | SplinePart | PointsPart;

export type EndName = 'start' | 'end';
export type EndRef = [partId: string, end: EndName];
export type JointKind = 'corner' | 'tangent';
export interface Joint { a: EndRef; b: EndRef; kind: JointKind }

export type SortOrder = 'x' | 'path';
export interface Series {
  id: string; name: string; color: string; visible: boolean; locked: boolean;
  order: SortOrder; parts: Part[]; joints: Joint[];
  /** Line colour picked with the eyedropper and its match tolerance (0–100). */
  detect?: SeriesDetect;
}
export interface SeriesDetect {
  color: string;
  tolerance: number;
  /** Auto extraction search area: the union of these regions; absent or empty = the whole image. */
  areas?: Region[];
  /** Auto extraction mode; absent = 'curve'. */
  mode?: ExtractMode;
  /** Points per line in raw mode; absent = DEFAULT_EXTRACT_N. */
  n?: number;
  /** Ids of the parts the last extraction made; the next one replaces them. */
  parts?: string[];
}

export interface ExportSettings { decimal: '.' | ','; digits: number; layout: 'wide' | 'long' }
export interface ProjectImage { name: string; dataUrl: string }
export interface Project {
  image: ProjectImage | null; calibration: Calibration | null; series: Series[]; export: ExportSettings;
}

export type PointRef =
  | { seriesId: string; partId: string; kind: 'end'; index: 0 | 1 }
  | { seriesId: string; partId: string; kind: 'control' | 'point' | 'detached'; index: number };
