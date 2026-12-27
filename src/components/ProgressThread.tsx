import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROGRESS_STAGES } from '../data/site';

gsap.registerPlugin(ScrollTrigger);

export function ProgressThread() {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const path = pathRef.current;
    if (!section || !path) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const length = path.getTotalLength();

    if (prefersReduced) {
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = '0';
      return;
    }

    path.style.strokeDasharray = `${length}`;
    path.style.strokeDashoffset = `${length}`;

    const ctx = gsap.context(() => {
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          end: 'bottom 75%',
          scrub: 0.6,
          onUpdate: (self) => {
            const idx = Math.min(
              PROGRESS_STAGES.length - 1,
              Math.floor(self.progress * PROGRESS_STAGES.length)
            );
            setActiveIndex(idx);
          },
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="progress-thread-heading"
      className="bg-[#FAF8F4] py-24 lg:py-32 hairline-b"
    >
      <div className="editorial-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Sticky editorial intro */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <p className="text-xs font-medium tracking-[0.04em] text-[#5C6677]">
              The Progress Thread
            </p>
            <h2
              id="progress-thread-heading"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.08] tracking-[-0.03em] font-semibold text-[#0F172A]"
            >
              Six stages connecting curiosity to real work.
            </h2>
            <p className="text-base text-[#334155] leading-relaxed max-w-md">
              Instead of scattering students across disconnected clubs, InteractUp links every room
              into one deliberate path—from your first impromptu sentence to leading live projects
              and global dialogue.
            </p>

            {/* Quick jump rail */}
            <div className="pt-4 border-t border-[#E2DDD3] flex flex-wrap gap-x-5 gap-y-2">
              {PROGRESS_STAGES.map((stage, i) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => {
                    setActiveIndex(i);
                    const el = document.getElementById(`thread-stage-${stage.id}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={`text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeIndex === i
                      ? 'text-[#1D4ED8] underline underline-offset-4'
                      : 'text-[#5C6677] hover:text-[#0F172A]'
                  }`}
                >
                  {stage.index}. {stage.label}
                </button>
              ))}
            </div>
          </div>

          {/* Connected SVG continuous thread + stages */}
          <div className="lg:col-span-7 relative">
            {/* Continuous vertical progress SVG thread */}
            <svg
              aria-hidden="true"
              className="hidden sm:block absolute left-5 top-4 bottom-8 w-8 h-[calc(100%-3rem)] pointer-events-none"
              viewBox="0 0 32 760"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M16 0 C 26 95, 6 190, 16 285 C 26 380, 6 475, 16 570 C 26 665, 16 710, 16 760"
                stroke="#E2DDD3"
                strokeWidth="2"
              />
              <path
                ref={pathRef}
                d="M16 0 C 26 95, 6 190, 16 285 C 26 380, 6 475, 16 570 C 26 665, 16 710, 16 760"
                stroke="#1D4ED8"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>

            <ol className="space-y-10 sm:pl-16">
              {PROGRESS_STAGES.map((stage, i) => {
                const isActive = i === activeIndex;
                return (
                  <li
                    key={stage.id}
                    id={`thread-stage-${stage.id}`}
                    className={`relative pb-10 hairline-b last:border-b-0 transition-opacity duration-300 ${
                      isActive ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <span className="font-mono text-xs tabular-nums text-[#1D4ED8]">
                        {stage.index} · {stage.label}
                      </span>
                      <Link
                        to={stage.href}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#334155] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                      >
                        Explore {stage.label}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F172A] mb-2">
                      {stage.headline}
                    </h3>
                    <p className="text-sm sm:text-[0.95rem] text-[#334155] leading-relaxed max-w-xl">
                      {stage.detail}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
