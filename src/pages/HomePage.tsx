import { MosaicFinale } from '../components/sections/MosaicFinale';
import { MistTransition } from '../components/atmosphere/VolumetricClouds';
import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PaperPlanesJourney } from '../components/PaperPlanesJourney';
import {
  FlightPathOverlay,
  type FlightPathOverlayHandle,
} from '../components/flight/FlightPathOverlay';
import {
  PrimaryGuidePlane,
  type PrimaryGuidePlaneHandle,
} from '../components/flight/PrimaryGuidePlane';
import { FlightTracker } from '../components/flight/FlightTracker';
import { DestinationArrival } from '../components/flight/DestinationArrival';
import {
  JOURNEY_DESTINATIONS,
  applySubtleDestinationPacing,
  computeFlightState,
  computeRouteMasterProgress,
  type ArrivalBannerState,
} from '../components/flight/journeyMath';
import { AnimatedCounter } from '../components/editorial/AnimatedCounter';
import { FindYourCircleSection } from '../components/circle/FindYourCircleSection';
import {
  ExploreExhibitionSection,
  FieldLabShowcaseSection,
  OpportunityBranchesSection,
  StudentExperienceSection,
} from '../components/sections/JourneySectionsUpper';
import {
  CollegesSection,
  CommunityNetworkSection,
  CompaniesSection,
  FinalDestinationSection,
} from '../components/sections/JourneySectionsLower';
import { REPORTED_METRICS } from '../data/site';

gsap.registerPlugin(ScrollTrigger);

export function HomePage() {
  const routeRootRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<FlightPathOverlayHandle>(null);
  const planeRef = useRef<PrimaryGuidePlaneHandle>(null);

  const [activeSectionId, setActiveSectionId] = useState<string>('hero');
  const [overallProgress, setOverallProgress] = useState<number>(0);
  const [phaseLabel, setPhaseLabel] = useState<string>('TAKEOFF');
  const [arrivalState, setArrivalState] = useState<ArrivalBannerState>('idle');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    const headerOffset = 64;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
    window.scrollTo({ top, behavior: 'smooth' });
  }, []);

  // Unified Master Scroll Controller driving route draw, plane flight physics,
  // airport-inspired arrival announcements, active markers & flight tracker
  useEffect(() => {
    const root = routeRootRef.current;
    if (!root) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let smoothedRouteP = 0;
    let targetRouteP = 0;
    let lastActiveId = 'hero';
    let lastOverallBucket = -1;
    let lastPhase = 'TAKEOFF';
    let lastArrival: ArrivalBannerState = 'idle';

    const updateActiveDestination = () => {
      const midY = window.innerHeight * 0.42;
      let chosen = 'hero';
      for (const dest of JOURNEY_DESTINATIONS) {
        const el = document.getElementById(dest.sectionId);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= midY) {
          chosen = dest.sectionId;
        }
      }
      if (chosen !== lastActiveId) {
        lastActiveId = chosen;
        setActiveSectionId(chosen);
      }

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ov = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const bucket = Math.round(ov * 100);
      if (bucket !== lastOverallBucket) {
        lastOverallBucket = bucket;
        setOverallProgress(ov);
      }
      return ov;
    };

    const computeTargetProgress = () => {
      if (prefersReduced) return 1;
      const bounds = pathRef.current?.getBounds();
      if (!bounds) return 0;
      const focusY = window.scrollY + window.innerHeight * 0.46;
      return computeRouteMasterProgress(focusY, bounds.startDocY, bounds.endDocY);
    };

    const st = ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: () => {
        targetRouteP = computeTargetProgress();
        updateActiveDestination();
      },
      onRefresh: () => {
        pathRef.current?.recalculate();
        targetRouteP = computeTargetProgress();
        updateActiveDestination();
      },
    });

    let lastPacedP = -1;
    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      targetRouteP = computeTargetProgress();
      const ov = updateActiveDestination();

      if (prefersReduced) {
        smoothedRouteP = 1;
      } else if (Math.abs(targetRouteP - smoothedRouteP) < 0.0008) {
        smoothedRouteP = targetRouteP;
      } else {
        smoothedRouteP += (targetRouteP - smoothedRouteP) * Math.min(1, dt * 8.5);
      }

      const pacedP = applySubtleDestinationPacing(smoothedRouteP);
      if (Math.abs(pacedP - lastPacedP) > 0.0004) {
        lastPacedP = pacedP;
        pathRef.current?.setProgress(pacedP);
      }

      // Clean visibility fade entering Section 03 (after Section 02 completes)
      const rootRect = root.getBoundingClientRect();
      const enterMix = Math.max(0, Math.min(1, (window.innerHeight * 0.78 - rootRect.top) / 260));
      const exitMix = Math.max(0, Math.min(1, (rootRect.bottom - 90) / 180));
      const planeVisibleMix = prefersReduced ? 0 : Math.min(enterMix, exitMix);

      if (planeVisibleMix > 0.01) {
        const sample = pathRef.current?.sampleAtProgress(pacedP) ?? null;
        const telemetry = computeFlightState(
          ov,
          pacedP,
          sample?.bankRad ?? 0,
          sample?.nearestNodeDist ?? 1,
          sample?.isApproachingBeforeNode ?? false
        );
        if (telemetry.phaseLabel !== lastPhase) {
          lastPhase = telemetry.phaseLabel;
          setPhaseLabel(telemetry.phaseLabel);
        }
        if (telemetry.arrivalState !== lastArrival) {
          lastArrival = telemetry.arrivalState;
          setArrivalState(telemetry.arrivalState);
        }
        planeRef.current?.update(sample, planeVisibleMix, pacedP, dt, telemetry.pitchBiasRad);
      } else {
        const idleTel = computeFlightState(ov, 0, 0, 1, false);
        if (idleTel.phaseLabel !== lastPhase) {
          lastPhase = idleTel.phaseLabel;
          setPhaseLabel(idleTel.phaseLabel);
        }
        if (idleTel.arrivalState !== lastArrival) {
          lastArrival = idleTel.arrivalState;
          setArrivalState(idleTel.arrivalState);
        }
        planeRef.current?.update(null, 0, pacedP, dt, 0);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onScrollPassive = () => {
      targetRouteP = computeTargetProgress();
      updateActiveDestination();
    };
    window.addEventListener('scroll', onScrollPassive, { passive: true });
    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollPassive);
      st.kill();
    };
  }, []);

  const activeDest =
    JOURNEY_DESTINATIONS.find((d) => d.sectionId === activeSectionId) ?? JOURNEY_DESTINATIONS[0];

  return (
    <div className="relative">
      {/* Interactive Airport-Inspired Flight Tracker & Right-Edge Orientation Rail */}
      <FlightTracker
        activeSectionId={activeSectionId}
        overallProgress={overallProgress}
        phaseLabel={phaseLabel}
        onNavigate={handleNavigateSection}
      />

      {/* Refined Editorial Arrival Wayfinding Banner */}
      <DestinationArrival
        destination={activeDest}
        arrivalState={arrivalState}
        phaseLabel={phaseLabel}
        reducedMotion={reducedMotion}
      />

      {/* Persistent 3D Primary Guide Plane continuing seamlessly across Sections 03 → 11 */}
      <PrimaryGuidePlane ref={planeRef} reducedMotion={reducedMotion} />

      {/* SECTIONS 01 & 02 — Preserved Hero & scroll-driven 5 sequential torn-paper posters */}
      <PaperPlanesJourney />

      {/* Verified Organization Strip — animated one-shot counters */}
      <section aria-label="Organization overview figures" className="bg-[#F3EFE8] hairline-b">
        <div className="editorial-container py-9">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {REPORTED_METRICS.map((item) => (
              <div key={item.value} className="space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#0F172A]">
                  <AnimatedCounter value={item.value} />
                </p>
                <p className="text-sm text-[#334155] leading-snug">{item.label}</p>
                <p className="text-xs text-[#5C6677]">{item.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <MistTransition from="#f3efe8" to="#faf8f4" />

      {/* ================================================================= */}
      {/* SECTIONS 03 → 11 — ONE CONTINUOUS DESIGNER FLIGHT ROUTE           */}
      {/* ================================================================= */}
      <div ref={routeRootRef} className="relative">
        <FlightPathOverlay
          ref={pathRef}
          rootRef={routeRootRef}
          activeSectionId={activeSectionId}
          onNavigateSection={handleNavigateSection}
          reducedMotion={reducedMotion}
        />

        <ExploreExhibitionSection isActive={activeSectionId === 'section-explore'} />
        <OpportunityBranchesSection isActive={activeSectionId === 'section-opportunities'} />
        <FieldLabShowcaseSection isActive={activeSectionId === 'section-field-lab'} />
        <StudentExperienceSection isActive={activeSectionId === 'section-students'} />
        <CollegesSection isActive={activeSectionId === 'section-colleges'} />
        <CompaniesSection isActive={activeSectionId === 'section-companies'} />
        <FindYourCircleSection isActive={activeSectionId === 'section-circle'} />
        <CommunityNetworkSection isActive={activeSectionId === 'section-community'} />
        <FinalDestinationSection isActive={activeSectionId === 'section-finale'} />
      </div>
      <MosaicFinale />
    </div>
  );
}
