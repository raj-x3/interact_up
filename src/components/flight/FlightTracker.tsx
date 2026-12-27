import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass, X } from 'lucide-react';
import { JOURNEY_DESTINATIONS, getNextDestination } from './journeyMath';

interface FlightTrackerProps {
  activeSectionId: string;
  overallProgress: number;
  phaseLabel: string;
  onNavigate: (sectionId: string) => void;
}

/**
 * Unobtrusive dual-mode airport wayfinding navigation:
 * 1) Slim right-edge orientation rail on `xl` desktops.
 * 2) Expandable interactive `FLIGHT TRACKER` trigger & itinerary drawer at bottom-right
 *    showing current terminal, next destination, progress bar, mini SVG route, and clickable gates.
 */
export function FlightTracker({
  activeSectionId,
  overallProgress,
  phaseLabel,
  onNavigate,
}: FlightTrackerProps) {
  const [open, setOpen] = useState(false);
  const navTimerRef = useRef<number | null>(null);

  const currentDest =
    JOURNEY_DESTINATIONS.find((d) => d.sectionId === activeSectionId) ?? JOURNEY_DESTINATIONS[0];
  const nextDest = getNextDestination(currentDest.sectionId);
  const isDark = Boolean(currentDest.isDark);
  const pct = Math.round(Math.max(0, Math.min(1, overallProgress)) * 100);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleSelect = (sectionId: string, fromDrawer: boolean) => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (fromDrawer) {
      setOpen(false);
      // Wait for drawer unmount commit so Chromium does not cancel smooth scrolling
      navTimerRef.current = window.setTimeout(() => {
        navTimerRef.current = null;
        onNavigate(sectionId);
      }, 32);
    } else {
      onNavigate(sectionId);
    }
  };

  return (
    <>
      {/* 1) Minimal right-edge orientation rail (xl desktops) */}
      <nav
        aria-label="Homepage journey navigation"
        className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-2.5 select-none"
      >
        <div className="relative flex flex-col items-center py-1">
          <div
            aria-hidden="true"
            className={`absolute top-2 bottom-2 w-px transition-colors duration-300 ${
              isDark ? 'bg-white/20' : 'bg-[#0B162C]/15'
            }`}
          />
          <div
            aria-hidden="true"
            className="absolute top-2 w-[1.5px] bg-[#1D4ED8] origin-top transition-transform duration-150"
            style={{
              height: 'calc(100% - 16px)',
              transform: `scaleY(${Math.max(0.02, Math.min(1, overallProgress)).toFixed(3)})`,
            }}
          />

          <div className="relative flex flex-col gap-2.5">
            {JOURNEY_DESTINATIONS.map((dest) => {
              const active = activeSectionId === dest.sectionId;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => handleSelect(dest.sectionId, false)}
                  aria-label={`Scroll to ${dest.index} ${dest.label} (${dest.gate})`}
                  aria-current={active ? 'location' : undefined}
                  className="group relative flex items-center justify-center w-5 h-5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                >
                  <span
                    className={`block rounded-full transition-all duration-200 ${
                      active
                        ? 'w-2.5 h-2.5 bg-[#1D4ED8] ring-4 ring-[#1D4ED8]/20'
                        : isDark
                        ? 'w-1.5 h-1.5 bg-slate-400 group-hover:bg-white'
                        : 'w-1.5 h-1.5 bg-[#0B162C]/35 group-hover:bg-[#1D4ED8]'
                    }`}
                  />
                  <span
                    className={`pointer-events-none absolute right-6 px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] uppercase whitespace-nowrap rounded-sm transition-opacity duration-150 ${
                      active
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                    } ${
                      isDark
                        ? 'bg-[#0F172A]/90 text-blue-200 border border-white/15'
                        : 'bg-[#FAF8F4]/95 text-[#0B162C] border border-[#0B162C]/15'
                    }`}
                  >
                    {dest.gate} · {dest.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* 2) Compact Interactive Flight Tracker Button (Desktop & Mobile) */}
      <div className="fixed right-4 sm:right-6 bottom-4 sm:bottom-6 z-40">
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded="false"
            aria-controls="flight-tracker-drawer"
            data-testid="flight-tracker-toggle"
            className={`group inline-flex items-center gap-2.5 px-3.5 py-2.5 border text-left cursor-pointer transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
              isDark
                ? 'bg-[#0B162C] border-white/25 text-[#FAF8F4] hover:border-blue-400'
                : 'bg-[#FAF8F4] border-[#0B162C]/25 text-[#0B162C] hover:border-[#1D4ED8]'
            }`}
          >
            <Compass
              className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-blue-300' : 'text-[#1D4ED8]'}`}
              aria-hidden="true"
            />
            <span className="flex flex-col leading-none">
              <span className="font-mono text-[9px] tracking-[0.12em] uppercase opacity-75">
                Flight 001 · {pct}%
              </span>
              <span className="font-display text-xs font-semibold tracking-[-0.01em] mt-0.5">
                {currentDest.gate}
              </span>
            </span>
          </button>
        ) : (
          <div
            id="flight-tracker-drawer"
            role="dialog"
            aria-label="Flight 001 Destination Itinerary"
            className={`w-[290px] sm:w-[320px] max-h-[75svh] flex flex-col border shadow-xl overflow-hidden ${
              isDark
                ? 'bg-[#0B162C] border-white/25 text-[#FAF8F4]'
                : 'bg-[#FAF8F4] border-[#0B162C]/25 text-[#0B162C]'
            }`}
          >
            {/* Header */}
            <div
              className={`flex items-start justify-between gap-3 px-4 py-3 border-b ${
                isDark ? 'border-white/15' : 'border-[#E2DDD3]'
              }`}
            >
              <div className="space-y-0.5">
                <p
                  className={`font-mono text-[10px] tracking-[0.14em] uppercase ${
                    isDark ? 'text-blue-300' : 'text-[#1D4ED8]'
                  }`}
                >
                  Flight Tracker · {phaseLabel}
                </p>
                <p className="font-display text-sm font-semibold tracking-[-0.015em]">
                  {currentDest.terminal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close flight tracker"
                className={`p-1 cursor-pointer transition-colors ${
                  isDark ? 'text-slate-300 hover:text-white' : 'text-[#5C6677] hover:text-[#0B162C]'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Miniature SVG flight path summary */}
            <div
              className={`px-4 py-3 border-b space-y-2 ${
                isDark ? 'border-white/10' : 'border-[#E2DDD3]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] opacity-80">
                <span>Progress {pct}%</span>
                <span>{nextDest ? `Next: ${nextDest.gate}` : 'Journey Complete'}</span>
              </div>
              <svg viewBox="0 0 260 28" className="w-full h-7" fill="none" aria-hidden="true">
                <path
                  d="M 8 18 C 58 2, 108 26, 152 12 C 194 0, 224 22, 252 12"
                  stroke={isDark ? 'rgba(148,163,184,0.3)' : 'rgba(11,22,44,0.16)'}
                  strokeWidth="1.5"
                  strokeDasharray="3 4"
                />
                <path
                  d="M 8 18 C 58 2, 108 26, 152 12 C 194 0, 224 22, 252 12"
                  stroke="#1D4ED8"
                  strokeWidth="2"
                  pathLength={100}
                  strokeDasharray={100}
                  strokeDashoffset={Math.max(0, 100 - pct)}
                  strokeLinecap="round"
                />
                <circle
                  cx={8 + (244 * pct) / 100}
                  cy={14 - Math.sin((pct / 100) * Math.PI * 2.4) * 5}
                  r="4"
                  fill="#1D4ED8"
                  stroke={isDark ? '#0B162C' : '#FAF8F4'}
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            {/* Clickable itinerary */}
            <ul className="overflow-y-auto divide-y divide-current/10">
              {JOURNEY_DESTINATIONS.map((dest) => {
                const active = activeSectionId === dest.sectionId;
                return (
                  <li key={dest.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(dest.sectionId, true)}
                      aria-current={active ? 'location' : undefined}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left cursor-pointer transition-colors ${
                        active
                          ? isDark
                            ? 'bg-blue-500/20 text-white'
                            : 'bg-[#1D4ED8]/8 text-[#0B162C]'
                          : isDark
                          ? 'hover:bg-white/5 text-slate-300'
                          : 'hover:bg-[#F3EFE8] text-[#334155]'
                      }`}
                    >
                      <span className="flex flex-col min-w-0">
                        <span className="font-mono text-[10px] tracking-[0.08em] uppercase opacity-75">
                          {dest.gate}
                        </span>
                        <span className="text-xs font-medium truncate">{dest.label}</span>
                      </span>
                      <span className="shrink-0">
                        {active ? (
                          <span className="inline-block w-2 h-2 rounded-full bg-[#1D4ED8]" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 opacity-45" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
