/**
 * Deterministic SVG polygon clip-path & torn-edge generators so every poster
 * layer displays unique, organic ripped-paper silhouettes with zero symmetry,
 * zero rounded-card clichés, and lightweight GPU compositing.
 */

function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface TornEdgeOptions {
  /** Which edges receive organic deckle/ripped irregularity */
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
  /** Peak tear depth in percentage units (e.g. 2.2 => up to 2.2%) */
  amplitude?: number;
  /** Number of irregular segments along each torn side */
  segments?: number;
}

/**
 * Generates a valid CSS `polygon(...)` string tracing an irregular hand-torn
 * paper perimeter in percentage coordinates.
 */
export function generateTornEdgePath(
  seed: number,
  options: TornEdgeOptions = {}
): string {
  const {
    top = true,
    right = true,
    bottom = true,
    left = true,
    amplitude = 2.0,
    segments = 13,
  } = options;
  const rand = createRng(seed);
  const pts: string[] = [];

  const jitter = (edge: boolean, base: number, inwardDir: number) => {
    if (!edge) return base;
    const wave = rand() * rand() * amplitude * 1.15 + (rand() - 0.35) * amplitude * 0.55;
    const v = base + inwardDir * Math.max(0, wave);
    return Math.max(0, Math.min(100, Number(v.toFixed(2))));
  };

  // Top edge: left -> right
  for (let i = 0; i <= segments; i++) {
    const x = Number(((i / segments) * 100).toFixed(2));
    const y = jitter(top, 0, 1);
    pts.push(`${x}% ${y}%`);
  }

  // Right edge: top -> bottom
  for (let i = 1; i <= segments; i++) {
    const y = Number(((i / segments) * 100).toFixed(2));
    const x = jitter(right, 100, -1);
    pts.push(`${x}% ${y}%`);
  }

  // Bottom edge: right -> left
  for (let i = 1; i <= segments; i++) {
    const x = Number((((segments - i) / segments) * 100).toFixed(2));
    const y = jitter(bottom, 100, -1);
    pts.push(`${x}% ${y}%`);
  }

  // Left edge: bottom -> top
  for (let i = 1; i < segments; i++) {
    const y = Number((((segments - i) / segments) * 100).toFixed(2));
    const x = jitter(left, 0, 1);
    pts.push(`${x}% ${y}%`);
  }

  return `polygon(${pts.join(', ')})`;
}

/**
 * Distinct layered collage clip-paths for each of the 5 posters.
 * Precomputed deterministically so renders stay pure and flicker-free.
 */
export const POSTER_TORN_MASKS = [
  {
    baseSheet: generateTornEdgePath(101, { amplitude: 1.5, segments: 14 }),
    primaryCollage: generateTornEdgePath(109, {
      top: true,
      right: true,
      bottom: true,
      left: true,
      amplitude: 3.1,
      segments: 14,
    }),
    secondarySheet: generateTornEdgePath(117, { amplitude: 2.6, segments: 12 }),
    // Irregular horizontal white ripped cutout exposing the bold headline on Poster 01
    cutoutBand:
      'polygon(0% 8%, 7% 2%, 16% 11%, 27% 3%, 39% 9%, 52% 1%, 63% 7%, 75% 2%, 86% 10%, 95% 3%, 100% 9%, 98% 88%, 91% 96%, 81% 87%, 70% 95%, 58% 89%, 46% 97%, 35% 88%, 23% 94%, 11% 86%, 2% 93%, 0% 84%)',
    tapeStrip: generateTornEdgePath(131, { amplitude: 4.5, segments: 9 }),
  },
  {
    baseSheet: generateTornEdgePath(203, { amplitude: 1.6, segments: 13 }),
    primaryCollage: generateTornEdgePath(211, {
      top: true,
      right: false,
      bottom: true,
      left: true,
      amplitude: 3.4,
      segments: 13,
    }),
    secondarySheet: generateTornEdgePath(229, { amplitude: 2.9, segments: 12 }),
    // Diagonal torn collage window
    cutoutBand:
      'polygon(1% 4%, 14% 0%, 29% 6%, 43% 1%, 59% 7%, 74% 0%, 88% 5%, 99% 2%, 97% 92%, 84% 98%, 72% 90%, 56% 97%, 41% 89%, 26% 96%, 12% 90%, 2% 95%)',
    tapeStrip: generateTornEdgePath(241, { amplitude: 5.0, segments: 8 }),
  },
  {
    baseSheet: generateTornEdgePath(307, { amplitude: 1.5, segments: 15 }),
    primaryCollage: generateTornEdgePath(313, {
      top: true,
      right: true,
      bottom: true,
      left: true,
      amplitude: 2.8,
      segments: 15,
    }),
    secondarySheet: generateTornEdgePath(331, { amplitude: 3.2, segments: 11 }),
    // Bold yellow ripped band tearing across deep navy paper
    cutoutBand:
      'polygon(0% 11%, 9% 4%, 21% 12%, 34% 2%, 47% 9%, 61% 3%, 72% 10%, 84% 1%, 94% 8%, 100% 3%, 100% 89%, 92% 95%, 79% 86%, 67% 96%, 53% 88%, 40% 97%, 28% 89%, 15% 95%, 4% 87%, 0% 93%)',
    tapeStrip: generateTornEdgePath(347, { amplitude: 4.8, segments: 9 }),
  },
  {
    baseSheet: generateTornEdgePath(401, { amplitude: 1.7, segments: 13 }),
    primaryCollage: generateTornEdgePath(419, {
      top: true,
      right: true,
      bottom: true,
      left: true,
      amplitude: 3.5,
      segments: 13,
    }),
    secondarySheet: generateTornEdgePath(433, { amplitude: 2.7, segments: 12 }),
    cutoutBand:
      'polygon(2% 6%, 15% 1%, 28% 9%, 42% 2%, 55% 8%, 69% 0%, 82% 7%, 96% 2%, 100% 12%, 98% 90%, 88% 97%, 75% 88%, 62% 95%, 48% 89%, 34% 98%, 20% 89%, 8% 94%, 0% 86%)',
    tapeStrip: generateTornEdgePath(443, { amplitude: 4.4, segments: 8 }),
  },
  {
    baseSheet: generateTornEdgePath(503, { amplitude: 1.6, segments: 14 }),
    primaryCollage: generateTornEdgePath(509, {
      top: true,
      right: true,
      bottom: true,
      left: true,
      amplitude: 3.0,
      segments: 14,
    }),
    secondarySheet: generateTornEdgePath(521, { amplitude: 2.8, segments: 13 }),
    cutoutBand:
      'polygon(0% 5%, 12% 10%, 25% 2%, 38% 8%, 51% 1%, 64% 9%, 78% 2%, 91% 8%, 100% 3%, 99% 93%, 86% 87%, 73% 96%, 59% 89%, 45% 97%, 31% 88%, 18% 95%, 6% 88%, 0% 94%)',
    tapeStrip: generateTornEdgePath(541, { amplitude: 4.6, segments: 9 }),
  },
] as const;

/**
 * Ultra-lightweight inline SVG cotton-rag grain pattern (cached as data URI).
 * Gives every colored poster paper sheet genuine matte screen-printed warmth.
 */
export const PAPER_GRAIN_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.065'/%3E%3C/svg%3E\")";
