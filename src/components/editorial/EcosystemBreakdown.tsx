import { useEffect, useRef, useState } from 'react';
import { INITIATIVES, INITIATIVE_CATEGORIES } from '../../data/initiatives';

/**
 * Editorial horizontal bar visualization of InteractUp's 13 verified initiatives
 * grouped dynamically by official category — zero fabricated figures.
 */
export function EcosystemBreakdown() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  const rows = INITIATIVE_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => ({
    id: cat.id,
    label: cat.label,
    count: INITIATIVES.filter((i) => i.category === cat.id).length,
  }));
  const maxCount = Math.max(...rows.map((r) => r.count), 1);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActive(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="border-t border-[#E2DDD3] pt-7 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#5C6677]">
          Verified Ecosystem Distribution ({INITIATIVES.length} listed initiatives)
        </p>
        <p className="font-mono text-[10px] text-[#5C6677]">Source: interactup.in</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
        {rows.map((row, idx) => {
          const pct = Math.round((row.count / maxCount) * 100);
          return (
            <div key={row.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#0B162C] font-medium truncate">{row.label}</span>
                <span className="font-mono text-[11px] text-[#1D4ED8] tabular-nums shrink-0">
                  {row.count}
                </span>
              </div>
              <div className="h-[3px] w-full bg-[#E2DDD3] overflow-hidden">
                <div
                  className="h-full bg-[#1D4ED8] origin-left transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: active ? `scaleX(${pct / 100})` : 'scaleX(0)',
                    transitionDelay: `${idx * 60}ms`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
