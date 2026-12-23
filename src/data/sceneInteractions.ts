/**
 * Centralized normalized (0..1) interaction coordinates for all five studio illustrations.
 *
 * Every rectangle and anchor point is relative to the actual rendered image box
 * (sized by width / height from src/data/assets.json). For a new drawing, also
 * align the animated ink in SketchMotion and BicycleMotion with the artwork.
 */

export interface NormalizedBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface NormalizedCircle extends NormalizedPoint {
  r: number;
}

export interface SceneGeometry {
  viewWidth: number;
  viewHeight: number;
  viewBox: string;
  aspectRatio: string;
  toSvg: (point: NormalizedPoint) => { x: number; y: number };
  toSvgRadius: (r: number) => number;
}

export const SCENE_INTERACTIONS = {
  'hero-studio': {
    // Non-overlapping hitboxes keep petting the cat and launching the paper airplane independent.
    planeHotspot: { left: 0.118, top: 0.07, width: 0.826, height: 0.55 } satisfies NormalizedBox,
    catHotspot: { left: 0.602, top: 0.636, width: 0.321, height: 0.304 } satisfies NormalizedBox,
    orbitCenter: { x: 0.5, y: 0.5 } satisfies NormalizedPoint,
    orbitFar: { x: 0.907, y: 0.111, r: 0.047 } satisfies NormalizedCircle,
    catRipple: { x: 0.733, y: 0.776, r: 0.096 } satisfies NormalizedCircle,
    planeLaunch: { x: 0.597, y: 0.284 } satisfies NormalizedPoint,
    planeTarget: { x: 0.872, y: 0.133 } satisfies NormalizedPoint,
    sparks: [
      { x: 0.17, y: 0.155 },
      { x: 0.77, y: 0.293 },
      { x: 0.906, y: 0.111 },
    ] satisfies NormalizedPoint[],
    heartsAnchor: { x: 0.735, y: 0.635 } satisfies NormalizedPoint,
    napAnchor: { x: 0.794, y: 0.609 } satisfies NormalizedPoint,
  },
  'work-studio': {
    hotspot: { left: 0.2, top: 0.015, width: 0.535, height: 0.978 } satisfies NormalizedBox,
    stylusTip: { x: 0.474, y: 0.53 } satisfies NormalizedPoint,
    cardTop: { x: 0.7, y: 0.165 } satisfies NormalizedPoint,
    cardRight: { x: 0.783, y: 0.352 } satisfies NormalizedPoint,
  },
  'notes-studio': {
    hotspot: { left: 0.03, top: 0.145, width: 0.925, height: 0.755 } satisfies NormalizedBox,
    notebookOrigin: { x: 0.261, y: 0.803 } satisfies NormalizedPoint,
    sleepCat: { x: 0.422, y: 0.634 } satisfies NormalizedPoint,
  },
  'about-studio': {
    hotspot: { left: 0.145, top: 0.042, width: 0.705, height: 0.938 } satisfies NormalizedBox,
    rearWheel: { x: 0.284, y: 0.811, r: 0.122 } satisfies NormalizedCircle,
    frontWheel: { x: 0.71, y: 0.811, r: 0.122 } satisfies NormalizedCircle,
    cameraLens: { x: 0.34, y: 0.532 } satisfies NormalizedPoint,
    breezeAnchor: { x: 0.253, y: 0.525 } satisfies NormalizedPoint,
    basketBell: { x: 0.632, y: 0.455 } satisfies NormalizedPoint,
  },
  'contact-studio': {
    hotspot: { left: 0.247, top: 0.012, width: 0.5, height: 0.982 } satisfies NormalizedBox,
    envelope: { x: 0.661, y: 0.266 } satisfies NormalizedPoint,
    mugTop: { x: 0.453, y: 0.399 } satisfies NormalizedPoint,
    waveHand: { x: 0.301, y: 0.227 } satisfies NormalizedPoint,
    waveCat: { x: 0.566, y: 0.812 } satisfies NormalizedPoint,
  },
} as const;

export function getSceneGeometry(width: number, height: number): SceneGeometry {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const viewWidth = 1000;
  const viewHeight = Math.round((viewWidth * safeH) / safeW);

  return {
    viewWidth,
    viewHeight,
    viewBox: `0 0 ${viewWidth} ${viewHeight}`,
    aspectRatio: `${safeW} / ${safeH}`,
    toSvg: (point) => ({
      x: Math.round(point.x * viewWidth),
      y: Math.round(point.y * viewHeight),
    }),
    toSvgRadius: (r) => Math.round(r * viewWidth),
  };
}

export function boxToStyle(box: NormalizedBox) {
  return {
    left: `${(box.left * 100).toFixed(2)}%`,
    top: `${(box.top * 100).toFixed(2)}%`,
    width: `${(box.width * 100).toFixed(2)}%`,
    height: `${(box.height * 100).toFixed(2)}%`,
  };
}
