import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  ROUTE_DESTINATIONS,
  buildCatmullRomSvgPath,
  computeCurvatureBank,
  interpolateDepthAtProgress,
  type Waypoint2D,
} from './journeyMath';

export interface PathSample {
  /** Exact viewport-relative X & Y (px) along the rendered SVG path */
  screenX: number;
  screenY: number;
  /** Normalized screen-space forward tangent */
  tx: number;
  ty: number;
  /** Signed wing bank angle (radians) from local path curvature */
  bankRad: number;
  /** Interpolated perspective depth Z */
  depthZ: number;
  /** True when the path lies inside a dark navy band (#0F172A / #0B162C) */
  onDarkBand: boolean;
  /** Currently reached destination index [0..N] or -1 before Section 03 */
  activeDestIdx: number;
  /** Normalized route distance to nearest destination node */
  nearestNodeDist: number;
  /** True when the plane is ahead of (approaching) its nearest destination node */
  isApproachingBeforeNode: boolean;
}

export interface FlightPathOverlayHandle {
  recalculate: () => void;
  getBounds: () => { startDocY: number; endDocY: number };
  setProgress: (progress01: number) => void;
  sampleAtProgress: (progress01: number) => PathSample | null;
}

interface MeasuredNode {
  id: string;
  sectionId: string;
  index: string;
  label: string;
  gate: string;
  x: number;
  y: number;
  length: number;
  progress: number;
  depthZ: number;
  isDark: boolean;
}

interface BranchPath {
  id: string;
  d: string;
  endX: number;
  endY: number;
  label: string;
  triggerProgress: number;
  isDark: boolean;
}

interface FlightPathOverlayProps {
  rootRef: React.RefObject<HTMLElement | null>;
  activeSectionId: string;
  onNavigateSection: (sectionId: string) => void;
  reducedMotion?: boolean;
}

/**
 * Live-measured, designer-composed continuous SVG flight path spanning
 * Sections 03 through 10. Derives every node directly from actual rendered
 * DOM coordinates so the curve weaves gracefully around real content and
 * recalculates cleanly across resizes, fonts, and image loads.
 */
export const FlightPathOverlay = forwardRef<FlightPathOverlayHandle, FlightPathOverlayProps>(
  function FlightPathOverlay(
    { rootRef, activeSectionId, onNavigateSection, reducedMotion = false },
    ref
  ) {
    const svgRef = useRef<SVGSVGElement>(null);
    const drawnPathRef = useRef<SVGPathElement>(null);
    const drawnDotsRef = useRef<SVGPathElement>(null);
    const totalLengthRef = useRef(0);
    const boundsRef = useRef({ startDocY: 0, endDocY: 1 });
    const nodesRef = useRef<MeasuredNode[]>([]);
    const branchRefs = useRef<(SVGPathElement | null)[]>([]);
    const lastProgressRef = useRef(0);

    const [layout, setLayout] = useState<{
      width: number;
      height: number;
      mainPath: string;
      nodes: MeasuredNode[];
      branches: BranchPath[];
      landingPoint: Waypoint2D | null;
    }>({
      width: 1440,
      height: 4000,
      mainPath: '',
      nodes: [],
      branches: [],
      landingPoint: null,
    });

    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
    const [reachedCount, setReachedCount] = useState(0);

    const measureAndBuild = useCallback(() => {
      const root = rootRef.current;
      if (!root) return;

      const rootRect = root.getBoundingClientRect();
      const width = Math.max(320, Math.round(rootRect.width));
      const height = Math.max(400, Math.round(root.scrollHeight));
      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1024;

      // Helper converting section-relative offsets into SVG root coordinates
      const waypoints: Waypoint2D[] = [];
      const rawNodeMeta: {
        id: string;
        sectionId: string;
        index: string;
        label: string;
        gate: string;
        x: number;
        y: number;
        depthZ: number;
        isDark: boolean;
      }[] = [];

      const safeMargin = isMobile ? 22 : isTablet ? 36 : 48;
      const clampX = (x: number) => Math.max(safeMargin, Math.min(width - safeMargin, x));

      ROUTE_DESTINATIONS.forEach((dest, idx) => {
        const el = document.getElementById(dest.sectionId);
        if (!el) return;
        const r = el.getBoundingClientRect();
        const top = r.top - rootRect.top;
        const h = r.height;

        // Custom per-section art direction in real editorial margins (NOT overlapping copy/photos!)
        const xDesk =
          dest.id === 'explore'
            ? width * 0.955
            : dest.id === 'opportunities'
            ? width * 0.055
            : dest.id === 'field-lab'
            ? width * 0.415
            : dest.id === 'students'
            ? width * 0.935
            : dest.id === 'colleges'
            ? width * 0.06
            : dest.id === 'companies'
            ? width * 0.935
            : dest.id === 'circle'
            ? width * 0.075
            : dest.id === 'community'
            ? width * 0.92
            : width * 0.50;

        // Mobile gently glides along outer margins so text remains completely uncluttered
        const xMob = idx % 2 === 0 ? width - 20 : 20;
        const targetX = clampX(
          isMobile ? (dest.id === 'finale' ? width * 0.5 : xMob) : isTablet ? xDesk * 0.95 + width * 0.025 : xDesk
        );

        // Entry waypoint swooping smoothly above Section 03 right-side copy into the open margin
        if (idx === 0) {
          waypoints.push({ x: clampX(isMobile ? width * 0.72 : width * 0.54), y: Math.max(12, top + 16) });
          if (!isMobile) {
            waypoints.push({ x: clampX(width * 0.84), y: top + 52 });
          }
        }

        // Section focal node
        const nodeY =
          dest.id === 'finale'
            ? top + Math.min(h * 0.44, 240)
            : dest.id === 'explore'
            ? top + Math.min(h * 0.34, 232)
            : dest.id === 'field-lab'
            ? top + Math.min(h * 0.28, 220)
            : top + Math.min(h * 0.34, 250);

        waypoints.push({ x: targetX, y: nodeY });
        rawNodeMeta.push({
          id: dest.id,
          sectionId: dest.sectionId,
          index: dest.index,
          label: dest.label,
          gate: dest.gate,
          x: targetX,
          y: nodeY,
          depthZ: dest.depthZ,
          isDark: Boolean(dest.isDark),
        });

        // Graceful secondary transition waypoint inside taller sections (desktop/tablet)
        if (!isMobile && dest.id !== 'finale') {
          if (dest.id === 'explore') {
            waypoints.push({ x: clampX(width * 0.52), y: top + h * 0.86 });
          } else if (dest.id === 'opportunities') {
            waypoints.push({ x: clampX(width * 0.28), y: top + h * 0.84 });
          } else if (dest.id === 'field-lab') {
            // Sweeping arc along the outer right margin so the store visual & pins stay clear
            waypoints.push({ x: clampX(width * 0.94), y: top + h * 0.58 });
            waypoints.push({ x: clampX(width * 0.72), y: top + h * 0.93 });
          } else if (dest.id === 'students') {
            waypoints.push({ x: clampX(width * 0.50), y: top + h * 0.92 });
          } else if (dest.id === 'colleges') {
            waypoints.push({ x: clampX(width * 0.46), y: top + h * 0.86 });
          } else if (dest.id === 'companies') {
            waypoints.push({ x: clampX(width * 0.52), y: top + h * 0.88 });
          } else if (dest.id === 'circle') {
            // Sweeping curve inviting the visitor into the Find Your Circle swipe lounge
            waypoints.push({ x: clampX(width * 0.34), y: top + h * 0.91 });
          } else if (dest.id === 'community') {
            waypoints.push({ x: clampX(width * 0.62), y: top + h * 0.90 });
          }
        }
      });

      if (waypoints.length < 2) return;

      const mainPath = buildCatmullRomSvgPath(waypoints, 0.46);
      const lastPt = waypoints[waypoints.length - 1];

      // Build delicate graphic branch lines stemming off real section nodes (desktop/tablet)
      const branches: BranchPath[] = [];
      if (!isMobile) {
        const exploreNode = rawNodeMeta.find((n) => n.id === 'explore');
        if (exploreNode) {
          branches.push({
            id: 'br-explore-1',
            d: `M ${exploreNode.x.toFixed(1)} ${exploreNode.y.toFixed(1)} C ${(exploreNode.x - 105).toFixed(1)} ${(exploreNode.y + 18).toFixed(1)}, ${(exploreNode.x - 165).toFixed(1)} ${(exploreNode.y + 70).toFixed(1)}, ${(exploreNode.x - 210).toFixed(1)} ${(exploreNode.y + 92).toFixed(1)}`,
            endX: exploreNode.x - 210,
            endY: exploreNode.y + 92,
            label: '13 Initiatives',
            triggerProgress: 0.08,
            isDark: false,
          });
        }
        const oppNode = rawNodeMeta.find((n) => n.id === 'opportunities');
        if (oppNode) {
          branches.push({
            id: 'br-opp-1',
            d: `M ${oppNode.x.toFixed(1)} ${oppNode.y.toFixed(1)} C ${(oppNode.x + 110).toFixed(1)} ${(oppNode.y + 10).toFixed(1)}, ${(oppNode.x + 170).toFixed(1)} ${(oppNode.y + 58).toFixed(1)}, ${(oppNode.x + 220).toFixed(1)} ${(oppNode.y + 68).toFixed(1)}`,
            endX: oppNode.x + 220,
            endY: oppNode.y + 68,
            label: '5 Tracks',
            triggerProgress: 0.22,
            isDark: false,
          });
        }
        const colNode = rawNodeMeta.find((n) => n.id === 'colleges');
        if (colNode) {
          branches.push({
            id: 'br-col-1',
            d: `M ${colNode.x.toFixed(1)} ${colNode.y.toFixed(1)} C ${(colNode.x + 90).toFixed(1)} ${(colNode.y + 30).toFixed(1)}, ${(colNode.x + 155).toFixed(1)} ${(colNode.y + 82).toFixed(1)}, ${(colNode.x + 195).toFixed(1)} ${(colNode.y + 88).toFixed(1)}`,
            endX: colNode.x + 195,
            endY: colNode.y + 88,
            label: 'Immersion',
            triggerProgress: 0.62,
            isDark: false,
          });
        }
        const compNode = rawNodeMeta.find((n) => n.id === 'companies');
        if (compNode) {
          branches.push({
            id: 'br-comp-1',
            d: `M ${compNode.x.toFixed(1)} ${compNode.y.toFixed(1)} C ${(compNode.x - 95).toFixed(1)} ${(compNode.y + 16).toFixed(1)}, ${(compNode.x - 160).toFixed(1)} ${(compNode.y + 64).toFixed(1)}, ${(compNode.x - 205).toFixed(1)} ${(compNode.y + 72).toFixed(1)}`,
            endX: compNode.x - 205,
            endY: compNode.y + 72,
            label: 'Audits & Research',
            triggerProgress: 0.74,
            isDark: false,
          });
        }
      }

      // Compute exact document-Y bounds for master progress mapping
      const startDocY = rootRect.top + window.scrollY;
      const finaleEl = document.getElementById('section-finale');
      const endDocY = finaleEl
        ? finaleEl.getBoundingClientRect().top + window.scrollY + finaleEl.offsetHeight * 0.45
        : rootRect.bottom + window.scrollY - 220;
      boundsRef.current = { startDocY, endDocY };

      setLayout({
        width,
        height,
        mainPath,
        nodes: rawNodeMeta.map((n, i) => ({
          ...n,
          length: 0,
          progress: rawNodeMeta.length > 1 ? i / (rawNodeMeta.length - 1) : 0,
        })),
        branches,
        landingPoint: lastPt,
      });
    }, [rootRef]);

    // After SVG path string commits to DOM, measure exact arc lengths per node
    useEffect(() => {
      const pathEl = drawnPathRef.current;
      const dotsEl = drawnDotsRef.current;
      if (!pathEl || !layout.mainPath) return;

      const total = pathEl.getTotalLength();
      totalLengthRef.current = total;

      // Approximate nearest arc-length for each destination node (monotonic binary/coarse scan)
      const measured: MeasuredNode[] = [];
      let searchFrom = 0;
      const step = Math.max(8, total / 420);

      for (const n of layout.nodes) {
        let bestLen = searchFrom;
        let bestDist = Infinity;
        for (let l = searchFrom; l <= total; l += step) {
          const pt = pathEl.getPointAtLength(l);
          const d = Math.hypot(pt.x - n.x, pt.y - n.y);
          if (d < bestDist) {
            bestDist = d;
            bestLen = l;
          }
          // Stop searching once curve moves well past target Y
          if (pt.y > n.y + 180) break;
        }
        searchFrom = bestLen;
        measured.push({
          ...n,
          length: bestLen,
          progress: total > 0 ? bestLen / total : 0,
        });
      }
      nodesRef.current = measured;

      if (reducedMotion) {
        pathEl.style.strokeDasharray = `${total}`;
        pathEl.style.strokeDashoffset = '0';
        if (dotsEl) {
          dotsEl.style.strokeDasharray = '2 11';
          dotsEl.style.opacity = '0.45';
        }
      } else {
        pathEl.style.strokeDasharray = `${total}`;
        pathEl.style.strokeDashoffset = `${total * (1 - lastProgressRef.current)}`;
      }

      branchRefs.current.forEach((bEl) => {
        if (!bEl) return;
        const bl = bEl.getTotalLength();
        bEl.style.strokeDasharray = `${bl}`;
        bEl.style.strokeDashoffset = reducedMotion ? '0' : `${bl}`;
      });
    }, [layout, reducedMotion]);

    // Observe resize, font loading, and dynamic content height changes
    useEffect(() => {
      measureAndBuild();
      const root = rootRef.current;
      let timer = 0;
      const debounced = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(measureAndBuild, 120);
      };

      window.addEventListener('resize', debounced);
      window.addEventListener('orientationchange', debounced);
      window.addEventListener('load', debounced);
      document.fonts?.ready.then(debounced);

      const ro = typeof ResizeObserver !== 'undefined' && root ? new ResizeObserver(debounced) : null;
      if (ro && root) ro.observe(root);

      return () => {
        window.clearTimeout(timer);
        window.removeEventListener('resize', debounced);
        window.removeEventListener('orientationchange', debounced);
        window.removeEventListener('load', debounced);
        ro?.disconnect();
      };
    }, [measureAndBuild, rootRef]);

    useImperativeHandle(ref, () => ({
      recalculate: measureAndBuild,
      getBounds: () => boundsRef.current,
      setProgress(rawP: number) {
        const p = Math.max(0, Math.min(1, Number.isFinite(rawP) ? rawP : 0));
        lastProgressRef.current = p;

        const pathEl = drawnPathRef.current;
        const total = totalLengthRef.current;
        if (pathEl && total > 0 && !reducedMotion) {
          pathEl.style.strokeDashoffset = `${(total * (1 - p)).toFixed(1)}`;
        }

        // Reveal branch curves progressively as plane passes their node
        layout.branches.forEach((b, idx) => {
          const bEl = branchRefs.current[idx];
          if (!bEl || reducedMotion) return;
          const bl = bEl.getTotalLength();
          const bt = Math.max(0, Math.min(1, (p - b.triggerProgress) / 0.08));
          bEl.style.strokeDashoffset = `${(bl * (1 - bt)).toFixed(1)}`;
        });

        let count = 0;
        for (const n of nodesRef.current) {
          if (p >= n.progress - 0.025) count++;
        }
        setReachedCount((prev) => (prev === count ? prev : count));
      },
      sampleAtProgress(rawP: number): PathSample | null {
        const pathEl = drawnPathRef.current;
        const svgEl = svgRef.current;
        const total = totalLengthRef.current;
        if (!pathEl || !svgEl || total <= 1) return null;

        const p = Math.max(0, Math.min(1, Number.isFinite(rawP) ? rawP : 0));
        const len = p * total;
        const eps = Math.min(26, Math.max(6, total * 0.004));

        const pt = pathEl.getPointAtLength(len);
        const ptPrev = pathEl.getPointAtLength(Math.max(0, len - eps));
        const ptNext = pathEl.getPointAtLength(Math.min(total, len + eps));
        const ptPrev2 = pathEl.getPointAtLength(Math.max(0, len - eps * 2.2));
        const ptNext2 = pathEl.getPointAtLength(Math.min(total, len + eps * 2.2));

        const svgRect = svgEl.getBoundingClientRect();
        // Relative to the fixed plane canvas (which starts at top: 64px)
        const screenX = svgRect.left + pt.x;
        const screenY = svgRect.top + pt.y - 64;

        const dx = ptNext.x - ptPrev.x;
        const dy = ptNext.y - ptPrev.y;
        const tLen = Math.hypot(dx, dy) || 1;
        const tx = dx / tLen;
        const ty = dy / tLen;

        const bankRad = computeCurvatureBank(
          ptPrev.x - ptPrev2.x,
          ptPrev.y - ptPrev2.y,
          ptNext2.x - ptNext.x,
          ptNext2.y - ptNext.y,
          0.56
        );

        const nodes = nodesRef.current;
        const depthZ = interpolateDepthAtProgress(
          p,
          nodes.map((n) => ({ progress: n.progress, depthZ: n.depthZ }))
        );

        let activeDestIdx = -1;
        let onDarkBand = false;
        let nearestNodeDist = 1;
        let isApproachingBeforeNode = false;
        for (let i = 0; i < nodes.length; i++) {
          if (p >= nodes[i].progress - 0.04) activeDestIdx = i;
          const dist = Math.abs(p - nodes[i].progress);
          if (dist < nearestNodeDist) {
            nearestNodeDist = dist;
            isApproachingBeforeNode = p < nodes[i].progress;
          }
          if (nodes[i].isDark) {
            const el = document.getElementById(nodes[i].sectionId);
            if (el) {
              const r = el.getBoundingClientRect();
              const absY = svgRect.top + pt.y;
              if (absY >= r.top && absY <= r.bottom) onDarkBand = true;
            }
          }
        }

        return {
          screenX,
          screenY,
          tx,
          ty,
          bankRad,
          depthZ,
          onDarkBand,
          activeDestIdx,
          nearestNodeDist,
          isApproachingBeforeNode,
        };
      },
    }));

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
      >
        <svg
          ref={svgRef}
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          fill="none"
          className="block w-full h-full"
        >
          {/* Faint architectural ghost route visible ahead of the airplane */}
          {layout.mainPath && (
            <path
              d={layout.mainPath}
              stroke="rgba(59, 130, 246, 0.22)"
              strokeWidth="1.25"
              strokeDasharray="4 9"
              strokeLinecap="round"
            />
          )}

          {/* Progressive cobalt-blue drawn master path */}
          {layout.mainPath && (
            <path
              ref={drawnPathRef}
              d={layout.mainPath}
              stroke="#2563EB"
              strokeWidth="2"
              strokeOpacity="0.74"
              strokeLinecap="round"
            />
          )}

          {/* Subtle dotted overlay texture giving hand-drawn editorial character */}
          {layout.mainPath && (
            <path
              ref={drawnDotsRef}
              d={layout.mainPath}
              stroke="rgba(194, 65, 12, 0.25)"
              strokeWidth="1.1"
              strokeDasharray="1 18"
              strokeLinecap="round"
              opacity={reducedMotion ? '0.45' : '0.28'}
            />
          )}

          {/* Designer branch sub-paths emerging at key section hubs */}
          {layout.branches.map((branch, idx) => (
            <g key={branch.id}>
              <path
                d={branch.d}
                stroke="rgba(29, 78, 216, 0.12)"
                strokeWidth="1"
                strokeDasharray="3 6"
              />
              <path
                ref={(el) => {
                  branchRefs.current[idx] = el;
                }}
                d={branch.d}
                stroke="rgba(29, 78, 216, 0.42)"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <circle
                cx={branch.endX}
                cy={branch.endY}
                r="3"
                fill="#FAF8F4"
                stroke="rgba(29, 78, 216, 0.55)"
                strokeWidth="1.25"
              />
              <text
                x={branch.endX > layout.width * 0.5 ? branch.endX - 10 : branch.endX + 10}
                y={branch.endY + 3.5}
                textAnchor={branch.endX > layout.width * 0.5 ? 'end' : 'start'}
                fill="#5C6677"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="0.06em"
              >
                {branch.label.toUpperCase()}
              </text>
            </g>
          ))}

          {/* Landing pad concentric rings inside Section 10 */}
          {layout.landingPoint && (
            <g opacity="0.55">
              <circle
                cx={layout.landingPoint.x}
                cy={layout.landingPoint.y}
                r="26"
                stroke="rgba(96, 165, 250, 0.35)"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
              <circle
                cx={layout.landingPoint.x}
                cy={layout.landingPoint.y}
                r="11"
                stroke="rgba(96, 165, 250, 0.5)"
                strokeWidth="1.25"
              />
            </g>
          )}
        </svg>

        {/* Interactive accessible HTML destination nodes layered cleanly over SVG */}
        {layout.nodes.map((node, i) => {
          const isReached = reducedMotion || i < reachedCount;
          const isActive = activeSectionId === node.sectionId;
          const isHovered = hoveredNodeId === node.id;
          const showLabelLeft = node.x > layout.width * 0.65;

          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onNavigateSection(node.sectionId)}
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
              onFocus={() => setHoveredNodeId(node.id)}
              onBlur={() => setHoveredNodeId(null)}
              aria-label={`Jump to ${node.index} ${node.label}`}
              style={{
                left: `${node.x}px`,
                top: `${node.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-auto hidden md:flex items-center justify-center absolute w-7 h-7 rounded-full cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-3.5 h-3.5 bg-[#1D4ED8] ring-4 ring-[#1D4ED8]/25'
                    : isReached
                    ? 'w-2.5 h-2.5 bg-[#1D4ED8] ring-2 ring-[#FAF8F4]'
                    : node.isDark
                    ? 'w-2 h-2 bg-slate-500 ring-2 ring-[#0F172A]'
                    : 'w-2 h-2 bg-[#FAF8F4] border border-[#1D4ED8]/60'
                }`}
              />
              {isHovered && (
                <span
                  className={`absolute whitespace-nowrap font-mono text-[10px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-sm transition-opacity duration-200 ${
                    showLabelLeft ? 'right-8' : 'left-8'
                  } ${
                    node.isDark
                      ? 'bg-[#0F172A]/95 text-blue-200 border border-white/15'
                      : 'bg-[#FAF8F4]/95 text-[#0B162C] border border-[#0B162C]/15'
                  }`}
                >
                  {node.gate} · {node.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }
);
