/**
 * Pure geometry, spline path generation, curvature physics, airport wayfinding
 * destination metadata, and flight-state classification for InteractUp.
 * Tested directly with `node:test` — zero DOM or side-effect dependencies.
 */

export interface Waypoint2D {
  x: number;
  y: number;
}

export type FlightPhase =
  | 'takeoff'
  | 'cruise'
  | 'bank'
  | 'approach'
  | 'arrival'
  | 'departure'
  | 'complete';

export type ArrivalBannerState = 'idle' | 'approaching' | 'reached';

export interface JourneyDestination {
  id: string;
  sectionId: string;
  index: string;
  label: string;
  shortLabel: string;
  /** Airport-inspired editorial wayfinding metadata (visual navigation labels only) */
  terminal: string;
  gate: string;
  flightCode: string;
  choreography: string;
  /** Target horizontal fraction [0..1] of viewport width for desktop path design */
  xFrac: number;
  /** Subtle depth Z offset (positive = closer to camera, negative = recessed behind media) */
  depthZ: number;
  /** Whether the plane slows gently to emphasize arrival at this destination */
  hasHold: boolean;
  /** Optional dark background section for visual tuning */
  isDark?: boolean;
}

/**
 * The complete ordered destination sequence for InteractUp — Flight 001.
 * Sections 01 & 02 are handled by `PaperPlanesJourney` (Hero + 5 sequential posters);
 * Sections 03–11 are woven together by the continuous master flight route & primary guide plane.
 */
export const JOURNEY_DESTINATIONS: JourneyDestination[] = [
  {
    id: 'hero',
    sectionId: 'hero',
    index: '01',
    label: 'Takeoff',
    shortLabel: 'Takeoff',
    terminal: 'DEPARTURE TERMINAL',
    gate: 'FLIGHT 001',
    flightCode: 'IU-001',
    choreography: 'takeoff-climb',
    xFrac: 0.5,
    depthZ: 0.2,
    hasHold: false,
  },
  {
    id: 'posters',
    sectionId: 'community-posters',
    index: '02',
    label: 'Community Posters',
    shortLabel: 'Posters',
    terminal: 'COMMUNITY TERMINAL',
    gate: 'GATE 01',
    flightCode: 'IU-001',
    choreography: 'sequential-unfold',
    xFrac: 0.5,
    depthZ: 0.1,
    hasHold: true,
  },
  {
    id: 'explore',
    sectionId: 'section-explore',
    index: '03',
    label: 'Programme Discovery',
    shortLabel: 'Discovery',
    terminal: 'DISCOVERY GATE',
    gate: 'GATE 02',
    flightCode: 'IU-001',
    choreography: 'wide-exhibition-sweep',
    xFrac: 0.955,
    depthZ: 0.35,
    hasHold: true,
  },
  {
    id: 'opportunities',
    sectionId: 'section-opportunities',
    index: '04',
    label: 'Opportunities',
    shortLabel: 'Opps',
    terminal: 'OPPORTUNITY CONCOURSE',
    gate: 'GATE 02B',
    flightCode: 'IU-001',
    choreography: 'branch-weave',
    xFrac: 0.055,
    depthZ: 0.05,
    hasHold: true,
  },
  {
    id: 'field-lab',
    sectionId: 'section-field-lab',
    index: '05',
    label: 'Field Lab',
    shortLabel: 'Field Lab',
    terminal: 'FIELD OPERATIONS TERMINAL',
    gate: 'GATE 03',
    flightCode: 'IU-001',
    choreography: 'circular-approach',
    xFrac: 0.415,
    depthZ: 0.55,
    hasHold: true,
    isDark: true,
  },
  {
    id: 'students',
    sectionId: 'section-students',
    index: '06',
    label: 'Student Experiences',
    shortLabel: 'Students',
    terminal: 'STUDENT TERMINAL',
    gate: 'GATE 04',
    flightCode: 'IU-001',
    choreography: 'gallery-glide',
    xFrac: 0.935,
    depthZ: -0.22,
    hasHold: false,
  },
  {
    id: 'colleges',
    sectionId: 'section-colleges',
    index: '07',
    label: 'Colleges & Immersion',
    shortLabel: 'Colleges',
    terminal: 'CAMPUS TERMINAL',
    gate: 'GATE 05',
    flightCode: 'IU-001',
    choreography: 'broad-campus-arc',
    xFrac: 0.06,
    depthZ: 0.28,
    hasHold: true,
  },
  {
    id: 'companies',
    sectionId: 'section-companies',
    index: '08',
    label: 'Companies & Brands',
    shortLabel: 'Companies',
    terminal: 'PARTNERSHIP TERMINAL',
    gate: 'GATE 06',
    flightCode: 'IU-001',
    choreography: 'branch-services',
    xFrac: 0.935,
    depthZ: 0.2,
    hasHold: false,
  },
  {
    id: 'circle',
    sectionId: 'section-circle',
    index: '09',
    label: 'Find Your Circle',
    shortLabel: 'Circle',
    terminal: 'DISCOVERY LOUNGE',
    gate: 'GATE 07',
    flightCode: 'IU-001',
    choreography: 'lounge-orbit',
    xFrac: 0.075,
    depthZ: 0.42,
    hasHold: true,
  },
  {
    id: 'community',
    sectionId: 'section-community',
    index: '10',
    label: 'Community Stories',
    shortLabel: 'Community',
    terminal: 'COMMUNITY ARRIVALS',
    gate: 'GATE 08',
    flightCode: 'IU-001',
    choreography: 'network-connect',
    xFrac: 0.92,
    depthZ: 0.35,
    hasHold: true,
  },
  {
    id: 'finale',
    sectionId: 'section-finale',
    index: '11',
    label: 'Final Destination',
    shortLabel: 'Arrival',
    terminal: 'FINAL DESTINATION',
    gate: 'ARRIVAL COMPLETE',
    flightCode: 'IU-001',
    choreography: 'final-descent-landing',
    xFrac: 0.5,
    depthZ: 0.65,
    hasHold: true,
    isDark: true,
  },
];

/** Subset of destinations covered by the continuous post-poster master SVG path */
export const ROUTE_DESTINATIONS = JOURNEY_DESTINATIONS.slice(2);

/** Returns the next destination following `sectionId`, or null when at final destination */
export function getNextDestination(sectionId: string): JourneyDestination | null {
  const idx = JOURNEY_DESTINATIONS.findIndex((d) => d.sectionId === sectionId);
  if (idx < 0 || idx >= JOURNEY_DESTINATIONS.length - 1) return null;
  return JOURNEY_DESTINATIONS[idx + 1];
}

export interface FlightTelemetry {
  phase: FlightPhase;
  phaseLabel: string;
  arrivalState: ArrivalBannerState;
  pitchBiasRad: number;
  trailOpacity: number;
}

/**
 * Classifies current flight behavior from master route progress, turn bank angle,
 * and distance to the nearest destination waypoint so physics & wayfinding stay synchronized.
 */
export function computeFlightState(
  overallProgress01: number,
  routeProgress01: number,
  bankRad: number,
  nearestNodeDist: number,
  isApproachingBeforeNode: boolean
): FlightTelemetry {
  const ov = Math.max(0, Math.min(1, Number.isFinite(overallProgress01) ? overallProgress01 : 0));
  const rp = Math.max(0, Math.min(1, Number.isFinite(routeProgress01) ? routeProgress01 : 0));

  if (ov < 0.05 || rp <= 0.001) {
    return {
      phase: 'takeoff',
      phaseLabel: 'TAKEOFF',
      arrivalState: 'idle',
      pitchBiasRad: 0.14,
      trailOpacity: 0.28,
    };
  }
  if (rp >= 0.96 || ov >= 0.97) {
    return {
      phase: 'complete',
      phaseLabel: 'ARRIVED',
      arrivalState: 'reached',
      pitchBiasRad: -0.04,
      trailOpacity: 0.06,
    };
  }
  if (nearestNodeDist <= 0.032) {
    return {
      phase: 'arrival',
      phaseLabel: 'ARRIVAL',
      arrivalState: 'reached',
      pitchBiasRad: -0.02,
      trailOpacity: 0.14,
    };
  }
  if (nearestNodeDist <= 0.075 && isApproachingBeforeNode) {
    return {
      phase: 'approach',
      phaseLabel: 'APPROACH',
      arrivalState: 'approaching',
      pitchBiasRad: -0.05,
      trailOpacity: 0.22,
    };
  }
  if (nearestNodeDist <= 0.068 && !isApproachingBeforeNode) {
    return {
      phase: 'departure',
      phaseLabel: 'DEPARTURE',
      arrivalState: 'idle',
      pitchBiasRad: 0.09,
      trailOpacity: 0.34,
    };
  }
  if (Math.abs(bankRad) >= 0.24) {
    return {
      phase: 'bank',
      phaseLabel: 'BANKING TURN',
      arrivalState: 'idle',
      pitchBiasRad: 0.02,
      trailOpacity: 0.36,
    };
  }
  return {
    phase: 'cruise',
    phaseLabel: 'CRUISING',
    arrivalState: 'idle',
    pitchBiasRad: 0.01,
    trailOpacity: 0.22,
  };
}

/**
 * Generates a smooth, C1-continuous SVG cubic Bézier path string (`M ... C ...`)
 * from an ordered list of designer-placed waypoints using Catmull-Rom to Bézier conversion.
 * Avoids sharp joins, loops, and repetitive sine-wave patterns.
 */
export function buildCatmullRomSvgPath(points: Waypoint2D[], tension = 0.42): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }
  if (points.length === 2) {
    const [a, b] = points;
    const midY = (a.y + b.y) * 0.5;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${a.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }

  const fmt = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '0.0');
  const d: string[] = [`M ${fmt(points[0].x)} ${fmt(points[0].y)}`];
  const s = tension / 3;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * s;
    const cp1y = p1.y + (p2.y - p0.y) * s;
    const cp2x = p2.x - (p3.x - p1.x) * s;
    const cp2y = p2.y - (p3.y - p1.y) * s;

    d.push(
      `C ${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(p2.x)} ${fmt(p2.y)}`
    );
  }

  return d.join(' ');
}

/**
 * Exact sub-pixel projection from viewport-relative screen coordinates `(px)`
 * into Three.js perspective camera world coordinates at plane depth `depthZ`.
 */
export function projectScreenToWorld(
  screenX: number,
  screenY: number,
  viewportW: number,
  viewportH: number,
  cameraZ: number,
  depthZ: number,
  fovDeg = 42
): { x: number; y: number; z: number } {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const ndcX = (screenX / safeW) * 2 - 1;
  const ndcY = -(screenY / safeH) * 2 + 1;
  const dist = Math.max(1, cameraZ - depthZ);
  const vHeight = 2 * Math.tan((fovDeg * 0.5 * Math.PI) / 180) * dist;
  const vWidth = vHeight * (safeW / safeH);

  return {
    x: ndcX * (vWidth * 0.5),
    y: ndcY * (vHeight * 0.5),
    z: depthZ,
  };
}

/**
 * Computes realistic signed wing banking angle (radians) from two consecutive
 * normalized screen-space forward tangents along the flight curve.
 */
export function computeCurvatureBank(
  txPrev: number,
  tyPrev: number,
  txNext: number,
  tyNext: number,
  maxBankRad = 0.62
): number {
  const l1 = Math.hypot(txPrev, tyPrev) || 1;
  const l2 = Math.hypot(txNext, tyNext) || 1;
  const ax = txPrev / l1;
  const ay = tyPrev / l1;
  const bx = txNext / l2;
  const by = tyNext / l2;
  const cross = ax * by - ay * bx;
  const clamped = Math.max(-1, Math.min(1, cross * 6.5));
  return clamped * maxBankRad;
}

/**
 * Converts vertical scroll position to bounded master progress [0..1]
 * spanning from the top of Section 03 to the resting landing spot inside Section 11.
 */
export function computeRouteMasterProgress(
  viewportFocusY: number,
  routeStartDocY: number,
  routeEndDocY: number
): number {
  const span = Math.max(1, routeEndDocY - routeStartDocY);
  const raw = (viewportFocusY - routeStartDocY) / span;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (raw >= 1) return 1;
  return raw;
}

/**
 * Soft hold-easing warp around destination markers so the plane gently
 * slows as it approaches major stops while gliding briskly between others.
 */
export function applySubtleDestinationPacing(progress01: number): number {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress01) ? progress01 : 0));
  if (p > 0.88) {
    const t = (p - 0.88) / 0.12;
    const eased = 1 - Math.pow(1 - t, 2.2);
    return 0.88 + eased * 0.12;
  }
  return p;
}

/**
 * Clamps and smoothly interpolates plane depthZ from an array of normalized node stops.
 */
export function interpolateDepthAtProgress(
  progress01: number,
  nodeDepths: { progress: number; depthZ: number }[]
): number {
  if (nodeDepths.length === 0) return 0;
  if (progress01 <= nodeDepths[0].progress) return nodeDepths[0].depthZ;
  const last = nodeDepths[nodeDepths.length - 1];
  if (progress01 >= last.progress) return last.depthZ;

  for (let i = 0; i < nodeDepths.length - 1; i++) {
    const a = nodeDepths[i];
    const b = nodeDepths[i + 1];
    if (progress01 >= a.progress && progress01 <= b.progress) {
      const t = (progress01 - a.progress) / Math.max(0.0001, b.progress - a.progress);
      const s = t * t * (3 - 2 * t);
      return a.depthZ + (b.depthZ - a.depthZ) * s;
    }
  }
  return 0;
}
