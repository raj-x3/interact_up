import * as THREE from 'three';

export type PlaneDepthLayer = 'back' | 'front';

export interface PlaneDefinition {
  id: string;
  label: string;
  layer: PlaneDepthLayer;
  scale: number;
  speed: number;
  initialProgress: number;
  tintHex: string;
  innerHex: string;
  accentTrimHex?: string;
  mobileEnabled: boolean;
  /** Control points forming a smooth closed 3D flight loop */
  controlPoints: [number, number, number][];
  bankFactor: number;
}

/**
 * 8 distinct hand-choreographed flight paths spanning background, midground,
 * and foreground depth layers.
 *
 * Notice the convergence corridors around (-1.5..1.5, 0.2..1.6, -1.8..-0.5)
 * where independent journeys sweep close together, trigger delicate connection
 * lines, travel near briefly, and separate back into the broader sky.
 */
export const PLANE_DEFINITIONS: PlaneDefinition[] = [
  // 1. Mid-back soaring across upper-left -> behind headline -> right
  {
    id: 'students',
    label: 'Students',
    layer: 'back',
    scale: 1.02,
    speed: 0.044,
    initialProgress: 0.06,
    tintHex: '#FBF9F5',
    innerHex: '#E5E7EC',
    accentTrimHex: '#1D4ED8',
    mobileEnabled: true,
    bankFactor: 1.15,
    controlPoints: [
      [-9.5, 2.2, -3.6],
      [-4.2, 2.9, -2.0],
      [0.4, 1.4, -1.2],
      [5.4, -0.4, -2.4],
      [10.2, 0.6, -4.4],
      [6.2, 3.8, -5.8],
      [-1.0, 3.5, -5.0],
      [-7.2, 0.2, -4.6],
    ],
  },
  // 2. Background far-left gliding gracefully behind typography
  {
    id: 'creators',
    label: 'Creators',
    layer: 'back',
    scale: 0.72,
    speed: 0.032,
    initialProgress: 0.28,
    tintHex: '#F3F4F6',
    innerHex: '#DCE1E8',
    mobileEnabled: true,
    bankFactor: 0.9,
    controlPoints: [
      [-11.2, -1.6, -7.8],
      [-4.8, 0.2, -6.2],
      [1.8, 2.4, -6.4],
      [8.8, 2.8, -8.2],
      [11.4, -0.6, -9.4],
      [4.2, -2.8, -8.4],
      [-3.6, -2.2, -7.2],
    ],
  },
  // 3. Midground counter-orbit weaving near headline convergence zone
  {
    id: 'colleges',
    label: 'Colleges',
    layer: 'back',
    scale: 0.92,
    speed: 0.039,
    initialProgress: 0.52,
    tintHex: '#FAF8F4',
    innerHex: '#E4E0D8',
    mobileEnabled: true,
    bankFactor: 1.25,
    controlPoints: [
      [10.0, 2.8, -2.8],
      [4.4, 2.0, -1.6],
      [-0.8, 0.9, -1.0],
      [-6.0, -0.8, -2.6],
      [-10.4, -2.0, -4.6],
      [-5.2, 3.6, -5.4],
      [2.4, 4.0, -4.8],
      [8.6, 0.8, -3.6],
    ],
  },
  // 4. Distant slow horizon gliders establishing aerial depth
  {
    id: 'partners',
    label: 'Partners',
    layer: 'back',
    scale: 0.64,
    speed: 0.027,
    initialProgress: 0.72,
    tintHex: '#EFF1F5',
    innerHex: '#D5DCE5',
    mobileEnabled: false,
    bankFactor: 0.85,
    controlPoints: [
      [-10.8, 3.8, -9.2],
      [-2.5, 4.2, -8.0],
      [5.5, 2.2, -8.4],
      [11.2, -1.8, -10.2],
      [3.2, -3.6, -10.8],
      [-5.8, -1.4, -9.8],
    ],
  },
  // 5. Midground low sweeping right-to-left under text
  {
    id: 'communities',
    label: 'Communities',
    layer: 'back',
    scale: 0.86,
    speed: 0.036,
    initialProgress: 0.16,
    tintHex: '#F7F5F0',
    innerHex: '#E2E4E9',
    accentTrimHex: '#C2410C',
    mobileEnabled: true,
    bankFactor: 1.1,
    controlPoints: [
      [10.4, -2.6, -2.6],
      [3.8, -1.6, -1.4],
      [-1.8, -0.2, -1.2],
      [-7.4, 1.4, -2.8],
      [-10.8, 0.2, -5.2],
      [-4.2, -3.6, -5.8],
      [3.4, -3.8, -4.6],
    ],
  },
  // 6. Distant high arc
  {
    id: 'founders',
    label: 'Founders',
    layer: 'back',
    scale: 0.68,
    speed: 0.030,
    initialProgress: 0.88,
    tintHex: '#F4F2ED',
    innerHex: '#DDDFE5',
    mobileEnabled: true,
    bankFactor: 0.95,
    controlPoints: [
      [11.0, 4.4, -7.2],
      [2.6, 2.6, -5.6],
      [-4.2, 0.8, -5.8],
      [-10.6, 2.6, -7.8],
      [-3.4, 5.2, -8.8],
      [5.4, 5.0, -8.2],
    ],
  },
  // 7. FOREGROUND plane crossing lower-left -> outer upper-right edge cleanly
  {
    id: 'opportunities',
    label: 'Opportunities',
    layer: 'front',
    scale: 1.12,
    speed: 0.048,
    initialProgress: 0.10,
    tintHex: '#FCFBF8',
    innerHex: '#E4E7EE',
    accentTrimHex: '#1D4ED8',
    mobileEnabled: true,
    bankFactor: 1.3,
    controlPoints: [
      [-11.0, -2.2, 1.8],
      [-6.8, -2.6, 3.0],
      [-1.6, -3.1, 2.6],
      [5.8, -1.4, 2.0],
      [10.8, 1.8, 1.2],
      [7.6, 3.6, -0.4],
      [-2.2, 3.8, -0.8],
      [-8.8, 1.8, 0.6],
    ],
  },
  // 8. FOREGROUND soaring plane sweeping upper-left / right margin (never blocks CTA)
  {
    id: 'speakers',
    label: 'Speakers',
    layer: 'front',
    scale: 0.96,
    speed: 0.038,
    initialProgress: 0.60,
    tintHex: '#F5F4F1',
    innerHex: '#D9DFE8',
    mobileEnabled: true,
    bankFactor: 1.2,
    controlPoints: [
      [11.2, 3.0, 1.6],
      [6.4, 2.6, 2.9],
      [1.2, 3.4, 2.5],
      [-6.2, 2.8, 2.0],
      [-11.4, 0.2, 0.4],
      [-6.4, -3.6, 0.2],
      [2.8, -3.4, 0.8],
      [9.4, -1.2, 0.6],
    ],
  },
];

export interface FlightCurve {
  def: PlaneDefinition;
  curve: THREE.CatmullRomCurve3;
}

export function buildFlightCurves(isMobile: boolean): FlightCurve[] {
  return PLANE_DEFINITIONS.filter((def) => !isMobile || def.mobileEnabled).map((def) => ({
    def,
    curve: new THREE.CatmullRomCurve3(
      def.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      true,
      'centripetal',
      0.5
    ),
  }));
}

export interface PlanePose {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  bankAngle: number;
}

const _nextTangent = new THREE.Vector3();
const _prevTangent = new THREE.Vector3();
const _cross = new THREE.Vector3();

/**
 * Computes smooth position, forward tangent, and organic turn banking angle
 * at normalized loop progress `t` (wraps seamlessly across 0/1).
 *
 * `scrollConvergence` (0 -> 1) softly guides planes outward/aligned into a
 * cohesive forward formation as the user scrolls into the next section.
 */
export function samplePlanePose(
  flight: FlightCurve,
  t: number,
  elapsed: number,
  scrollConvergence: number,
  outPos: THREE.Vector3,
  outTan: THREE.Vector3
): number {
  const u = ((t % 1) + 1) % 1;
  flight.curve.getPointAt(u, outPos);
  flight.curve.getTangentAt(u, outTan);

  // Subtle organic altitude & lateral drift
  const phase = flight.def.initialProgress * Math.PI * 2;
  outPos.y += Math.sin(elapsed * 0.9 + phase) * 0.14;
  outPos.x += Math.cos(elapsed * 0.55 + phase) * 0.08;

  // Compute curvature for believable aerodynamic roll/bank into turns
  const eps = 0.015;
  flight.curve.getTangentAt((u + eps) % 1, _nextTangent);
  flight.curve.getTangentAt((u - eps + 1) % 1, _prevTangent);
  _cross.crossVectors(_prevTangent, _nextTangent);
  const rawBank = THREE.MathUtils.clamp(
    _cross.y * 8.5 * flight.def.bankFactor,
    -0.58,
    0.58
  );

  // Smoothly converge flight direction and spacing as the user scrolls down
  if (scrollConvergence > 0.001) {
    const targetX = outPos.x * (1 - scrollConvergence * 0.15) + scrollConvergence * 3.0;
    const targetY = outPos.y * (1 - scrollConvergence * 0.35) + scrollConvergence * 0.6;
    const targetZ = outPos.z - scrollConvergence * 2.4;
    outPos.x = THREE.MathUtils.lerp(outPos.x, targetX, scrollConvergence);
    outPos.y = THREE.MathUtils.lerp(outPos.y, targetY, scrollConvergence);
    outPos.z = THREE.MathUtils.lerp(outPos.z, targetZ, scrollConvergence);

    // Align slightly toward shared forward right-ward vector
    outTan.lerp(new THREE.Vector3(0.88, 0.22, -0.42), scrollConvergence * 0.72).normalize();
  }

  return rawBank * (1 - scrollConvergence * 0.6);
}

export interface ConnectionPair {
  a: number;
  b: number;
  strength: number; // 0..1
}

/**
 * Pure proximity detector returning pairs of planes close enough to momentarily
 * form delicate visual connection lines representing human intersection.
 */
export function computePlaneConnections(
  positions: THREE.Vector3[],
  maxDistance: number
): ConnectionPair[] {
  const links: ConnectionPair[] = [];
  const maxDistSq = maxDistance * maxDistance;

  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const distSq = positions[i].distanceToSquared(positions[j]);
      if (distSq < maxDistSq) {
        const dist = Math.sqrt(distSq);
        const strength = Math.max(0, Math.min(1, 1 - dist / maxDistance));
        links.push({ a: i, b: j, strength });
      }
    }
  }

  return links;
}

/**
 * Strict 1:1 sequential assignment from 5 existing hero Three.js airplanes
 * to the 5 individual torn-paper posters in Section 2.
 * Each plane completes its journey & unfolding BEFORE the next plane enters.
 * The remaining 3 airplanes ('partners', 'opportunities', 'speakers') keep
 * flying gently in the hero / ambient sky.
 */
export const SEQUENTIAL_POSTER_PLANES: {
  planeId: string;
  posterId: string;
  label: string;
  arcOffsetX: number;
  arcLiftY: number;
  entryStartX: number;
}[] = [
  { planeId: 'students', posterId: 'voices', label: 'The Voices', arcOffsetX: -1.1, arcLiftY: 0.9, entryStartX: -5.2 },
  { planeId: 'creators', posterId: 'builders', label: 'The Builders', arcOffsetX: 1.0, arcLiftY: 1.1, entryStartX: 0.4 },
  { planeId: 'colleges', posterId: 'explorers', label: 'The Explorers', arcOffsetX: -0.9, arcLiftY: 0.85, entryStartX: 5.0 },
  { planeId: 'communities', posterId: 'connectors', label: 'The Connectors', arcOffsetX: 1.25, arcLiftY: 1.0, entryStartX: -3.2 },
  { planeId: 'founders', posterId: 'changemakers', label: 'The Change-Makers', arcOffsetX: -1.05, arcLiftY: 0.95, entryStartX: 3.6 },
];

/** Seconds allocated for each plane to descend from Section 1, face viewer, unfold, and reveal its poster */
export const PLANE_SEQUENCE_DURATION = 2.6;

/** Total cinematic duration for all 5 sequential arrivals (5 × 2.6s = 13.0s) */
export const TOTAL_SEQUENCE_DURATION =
  SEQUENTIAL_POSTER_PLANES.length * PLANE_SEQUENCE_DURATION;

export interface SequentialPlaneStage {
  /** Whether this plane has started its turn in the sequence yet */
  hasStarted: boolean;
  /** Whether this plane has completely finished transforming into its poster */
  isCompleted: boolean;
  /** Local normalized progress inside this plane's 2.6s turn [0..1] */
  localProgress: number;
  /** 0 -> 1: plane breaks away from above and curves down toward its poster slot */
  travelMix: number;
  /** 0 -> 1: plane slows down and rotates flat to face the viewer */
  faceViewerMix: number;
  /** 0 -> 1: wings hinge open & bifold paper halves expand horizontally & vertically */
  unfoldMix: number;
  /** 0 -> 1: individual torn-paper poster layers emerge directly beneath the sheet */
  posterRevealMix: number;
  /** Opacity of the real 3D plane mesh (solid through descent & unfold, cross-fades cleanly into poster) */
  planeOpacity: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

/**
 * Computes strictly sequential time-based animation values for poster plane `planeIndex` (0..4).
 * Plane `k + 1` stays in flight (`hasStarted: false`) until `elapsedSec >= (k + 1) * PLANE_SEQUENCE_DURATION`.
 */
export function computeSequentialPlaneStage(
  elapsedSec: number,
  planeIndex: number
): SequentialPlaneStage {
  const safeT = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const startSec = planeIndex * PLANE_SEQUENCE_DURATION;
  const endSec = startSec + PLANE_SEQUENCE_DURATION;

  if (safeT <= startSec) {
    return {
      hasStarted: false,
      isCompleted: false,
      localProgress: 0,
      travelMix: 0,
      faceViewerMix: 0,
      unfoldMix: 0,
      posterRevealMix: 0,
      planeOpacity: 1,
    };
  }

  if (safeT >= endSec) {
    return {
      hasStarted: true,
      isCompleted: true,
      localProgress: 1,
      travelMix: 1,
      faceViewerMix: 1,
      unfoldMix: 1,
      posterRevealMix: 1,
      planeOpacity: 0,
    };
  }

  const lp = clamp01((safeT - startSec) / PLANE_SEQUENCE_DURATION);
  const travelMix = easeInOutCubic(lp / 0.42);
  const faceViewerMix = easeOutCubic((lp - 0.28) / 0.24);
  const unfoldMix = easeInOutCubic((lp - 0.46) / 0.30);
  const posterRevealMix = easeInOutCubic((lp - 0.70) / 0.28);

  const handoffFade = clamp01((posterRevealMix - 0.18) / 0.72);
  const planeOpacity = 1 - handoffFade;

  return {
    hasStarted: true,
    isCompleted: false,
    localProgress: lp,
    travelMix,
    faceViewerMix,
    unfoldMix,
    posterRevealMix,
    planeOpacity,
  };
}

/**
 * Pure scroll-scrubbed progress mapper [0..1] for Section 2's sticky desktop runway.
 * Starts descending Plane 1 slightly before Section 2 locks under the header (leadInRatio)
 * so the user immediately sees the first airplane break away as they scroll out of Hero.
 * Reverses smoothly when scrolling back up.
 */
export function computeScrollSequenceProgress(
  sectionTop: number,
  sectionHeight: number,
  viewportHeight: number,
  headerHeight = 64,
  leadInRatio = 0.18
): number {
  const safeVh = Math.max(1, viewportHeight);
  const safeHeight = Math.max(safeVh, sectionHeight);
  const leadInPx = safeVh * Math.max(0, leadInRatio);
  const startTop = headerHeight + leadInPx;
  const endTop = headerHeight + safeVh - safeHeight;
  const span = Math.max(1, startTop - endTop);
  return clamp01((startTop - sectionTop) / span);
}

/**
 * Mobile per-poster scroll progress mapper [0..1] so each poster's plane descends
 * cleanly as the user scrolls that poster into view in normal mobile vertical flow.
 */
export function computeMobilePosterScrollProgress(
  posterCenterY: number,
  viewportHeight: number
): number {
  const safeVh = Math.max(1, viewportHeight);
  const enterY = safeVh * 0.96;
  const settledY = safeVh * 0.48;
  return clamp01((enterY - posterCenterY) / Math.max(1, enterY - settledY));
}
