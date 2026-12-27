import { JOURNEY_DESTINATIONS } from './journeyMath';

interface JourneyProgressRailProps {
  activeSectionId: string;
  overallProgress: number;
  onNavigate: (sectionId: string) => void;
}

/**
 * Minimal right-edge orientation rail echoing the cobalt-blue flight route.
 * Clickable & keyboard-accessible; stays hidden on narrow phones to keep reading clean.
 */
export function JourneyProgressRail({
  activeSectionId,
  overallProgress,
  onNavigate,
}: JourneyProgressRailProps) {
  const isDark = activeSectionId === 'section-field-lab' || activeSectionId === 'section-finale';

  return (
    <nav
      aria-label="Homepage journey navigation"
      className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-2.5 select-none"
    >
      <div className="relative flex flex-col items-center py-1">
        {/* Background vertical hairline */}
        <div
          aria-hidden="true"
          className={`absolute top-2 bottom-2 w-px transition-colors duration-300 ${
            isDark ? 'bg-white/20' : 'bg-[#0B162C]/15'
          }`}
        />
        {/* Active cobalt progress fill */}
        <div
          aria-hidden="true"
          className="absolute top-2 w-[1.5px] bg-[#1D4ED8] origin-top transition-transform duration-150"
          style={{
            height: 'calc(100% - 16px)',
            transform: `scaleY(${Math.max(0.02, Math.min(1, overallProgress)).toFixed(3)})`,
          }}
        />

        <div className="relative flex flex-col gap-3">
          {JOURNEY_DESTINATIONS.map((dest) => {
            const active = activeSectionId === dest.sectionId;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => onNavigate(dest.sectionId)}
                aria-label={`Scroll to ${dest.index} ${dest.label}`}
                aria-current={active ? 'location' : undefined}
                className="group relative flex items-center justify-center w-5 h-5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
              >
                <span
                  className={`block rounded-full transition-all duration-250 ${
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
                  {dest.index} · {dest.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
