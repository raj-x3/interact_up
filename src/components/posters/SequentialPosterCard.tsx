import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { type SequentialPosterDef } from '../../data/sequentialPosters';
import { PAPER_GRAIN_DATA_URI, POSTER_TORN_MASKS } from './tornPaths';

export interface SequentialPosterCardHandle {
  applyReveal: (revealMix: number, isCompleted: boolean) => void;
  getElement: () => HTMLElement | null;
}

interface SequentialPosterCardProps {
  poster: SequentialPosterDef;
  index: number;
  reducedMotion?: boolean;
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

/**
 * Individual handmade torn-paper poster revealed sequentially by its own
 * original hero Three.js paper airplane unfolding directly onto this slot.
 */
export const SequentialPosterCard = forwardRef<
  SequentialPosterCardHandle,
  SequentialPosterCardProps
>(function SequentialPosterCard({ poster, index, reducedMotion = false }, ref) {
  const rootRef = useRef<HTMLElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const backSheetRef = useRef<HTMLDivElement>(null);
  const topSlabRef = useRef<HTMLDivElement>(null);
  const cutoutRef = useRef<HTMLDivElement>(null);
  const tapeRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  const mask = POSTER_TORN_MASKS[poster.variant];
  const p = poster.palette;
  const isDarkBody = poster.variant === 2;

  useImperativeHandle(ref, () => ({
    getElement: () => rootRef.current,
    applyReveal(rawReveal: number, isCompleted: boolean) {
      const root = rootRef.current;
      if (!root || reducedMotion) return;

      const r = clamp01(rawReveal);
      const base = easeOutCubic(r / 0.55);
      const layers = easeOutCubic((r - 0.14) / 0.52);
      const cutout = easeOutCubic((r - 0.24) / 0.48);
      const copy = easeOutCubic((r - 0.36) / 0.48);

      // Promote settled poster above the shared plane canvases so links are clickable
      // and zero later-arriving plane wings ever obscure finished typography.
      root.style.zIndex = isCompleted || r >= 0.72 ? '32' : '5';

      if (shellRef.current) {
        const op = clamp01((r - 0.04) / 0.38);
        const sc = 0.76 + base * 0.24;
        shellRef.current.style.opacity = op.toFixed(3);
        shellRef.current.style.visibility = op <= 0.01 ? 'hidden' : 'visible';
        shellRef.current.style.transform = `rotate(${poster.tiltDeg}deg) scale(${sc.toFixed(3)})`;
        shellRef.current.style.pointerEvents = op > 0.45 ? 'auto' : 'none';
      }

      if (backSheetRef.current) {
        const dir = index % 2 === 0 ? -1 : 1;
        backSheetRef.current.style.opacity = layers.toFixed(3);
        backSheetRef.current.style.transform = `translate3d(${(dir * 8 + (1 - layers) * dir * 16).toFixed(1)}px, ${(8 + (1 - layers) * 14).toFixed(1)}px, 0) rotate(${(dir * 1.9).toFixed(1)}deg)`;
      }

      if (topSlabRef.current) {
        topSlabRef.current.style.opacity = Math.min(1, layers * 1.2).toFixed(3);
      }

      if (cutoutRef.current) {
        cutoutRef.current.style.opacity = cutout.toFixed(3);
        cutoutRef.current.style.transform = `scaleX(${(0.88 + cutout * 0.12).toFixed(3)})`;
      }

      if (tapeRef.current) {
        tapeRef.current.style.opacity = copy.toFixed(3);
      }

      if (copyRef.current) {
        copyRef.current.style.opacity = copy.toFixed(3);
        copyRef.current.style.transform = `translate3d(0, ${((1 - copy) * 12).toFixed(1)}px, 0)`;
      }
    },
  }));

  return (
    <article
      ref={rootRef}
      data-testid={`seq-poster-${poster.id}`}
      className={`group relative w-full ${poster.offsetYClass} select-none`}
      style={{ zIndex: reducedMotion ? 32 : 5, willChange: 'transform' }}
    >
      <div
        ref={shellRef}
        className="relative w-full h-full drop-shadow-[0_14px_24px_rgba(11,22,44,0.14)] transition-[filter] duration-300 group-hover:drop-shadow-[0_22px_34px_rgba(11,22,44,0.22)]"
        style={{
          opacity: reducedMotion ? 1 : 0,
          visibility: reducedMotion ? 'visible' : 'hidden',
          transform: `rotate(${poster.tiltDeg}deg)`,
          willChange: 'transform, opacity',
        }}
      >
        {/* Offset secondary ripped colored backing paper */}
        <div
          ref={backSheetRef}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0"
          style={{
            backgroundColor: p.secondaryPaper,
            backgroundImage: PAPER_GRAIN_DATA_URI,
            clipPath: mask.secondarySheet,
            opacity: reducedMotion ? 1 : 0,
            transform: `translate3d(${index % 2 === 0 ? -8 : 8}px, 8px, 0) rotate(${index % 2 === 0 ? -1.9 : 1.9}deg)`,
          }}
        />

        {/* Masking tape pinning poster onto exhibition wall */}
        <div
          ref={tapeRef}
          aria-hidden="true"
          className={`pointer-events-none absolute -top-2.5 z-30 w-14 h-4 ${
            index % 2 === 0 ? 'left-8 -rotate-6' : 'right-8 rotate-6'
          }`}
          style={{
            backgroundColor: p.tapeColor,
            clipPath: mask.tapeStrip,
            opacity: reducedMotion ? 1 : 0,
            filter: 'drop-shadow(0 2px 3px rgba(11,22,44,0.14))',
          }}
        />

        {/* Primary cotton-rag ripped paper sheet */}
        <div
          className="relative z-10 w-full h-full min-h-[250px] sm:min-h-[260px] lg:min-h-[238px] px-5 py-4 sm:px-5 sm:py-4 flex flex-col justify-between overflow-hidden transition-transform duration-300 ease-out group-hover:-translate-y-1"
          style={{
            backgroundColor: p.basePaper,
            backgroundImage: PAPER_GRAIN_DATA_URI,
            clipPath: mask.baseSheet,
          }}
        >
          {/* Whisper-subtle center fold crease echoing the unfolded plane spine */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] z-20 opacity-24"
            style={{
              background:
                'linear-gradient(90deg, rgba(11,22,44,0.12) 0%, rgba(255,255,255,0.4) 50%, rgba(11,22,44,0.08) 100%)',
            }}
          />

          {/* Primary content wrapper */}
          <div
            ref={copyRef}
            className="relative z-10 flex flex-col justify-between h-full gap-2"
            style={{ opacity: reducedMotion ? 1 : 0, willChange: 'transform, opacity' }}
          >
            {/* Top colored torn collage zone — encloses header + ripped cutout headline cleanly */}
            <div className="relative -mx-5 -mt-4 px-5 pt-4 pb-5">
              {!isDarkBody && (
                <div
                  ref={topSlabRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0"
                  style={{
                    backgroundColor: p.primaryPaper,
                    backgroundImage: PAPER_GRAIN_DATA_URI,
                    clipPath: mask.primaryCollage,
                    opacity: reducedMotion ? 1 : 0,
                  }}
                />
              )}

              {/* Header row */}
              <div className="relative z-10 flex items-baseline justify-between gap-2 mb-2">
                <span
                  className="font-mono text-[10px] tracking-[0.14em] uppercase font-medium"
                  style={{ color: p.topInk }}
                >
                  {poster.numeral} · {poster.themeLabel}
                </span>
                <span
                  className="font-[family-name:var(--font-serif-editorial)] italic text-[11px] opacity-85 whitespace-nowrap"
                  style={{ color: p.topInk }}
                >
                  Editorial theme
                </span>
              </div>

              {/* Expressive ripped cutout headline */}
              <div className="relative z-10 -mx-1">
                <div
                  ref={cutoutRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundColor: p.cutoutPaper,
                    backgroundImage: PAPER_GRAIN_DATA_URI,
                    clipPath: mask.cutoutBand,
                    opacity: reducedMotion ? 1 : 0,
                    filter: 'drop-shadow(0 5px 8px rgba(11,22,44,0.12))',
                  }}
                />
                <h3 className="relative z-10 px-3.5 py-2 font-display font-bold uppercase text-[#0B162C] text-[clamp(1.15rem,1.6vw,1.45rem)] leading-[0.95] tracking-[-0.03em]">
                  {poster.headline}
                </h3>
              </div>
            </div>

            {/* Small decorative secondary corner rip kept clear of footer text */}
            {!isDarkBody && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-5 -bottom-4 w-20 h-9 z-0 opacity-85"
                style={{
                  backgroundColor: p.secondaryPaper,
                  backgroundImage: PAPER_GRAIN_DATA_URI,
                  clipPath: mask.secondarySheet,
                }}
              />
            )}

            {/* Body copy + topic tags (always clear on cotton-rag base paper) */}
            <div className="relative z-10 space-y-1.5 flex-1 flex flex-col justify-center">
              <p
                className="text-xs leading-snug"
                style={{ color: p.bodyInk }}
              >
                {poster.description}
              </p>

              <p
                className="text-[10px] font-semibold uppercase tracking-[0.06em] leading-snug"
                style={{ color: p.mutedInk }}
              >
                {poster.topics.join(' · ')}
              </p>
            </div>

            {/* Footer: verified programmes + CTA link */}
            <div
              className="relative z-10 pt-2.5 border-t flex items-center justify-between gap-2"
              style={{
                borderColor: isDarkBody
                  ? 'rgba(255,255,255,0.18)'
                  : 'rgba(11,22,44,0.14)',
              }}
            >
              <span
                className="text-[10px] leading-tight truncate px-0.5"
                style={{
                  color: p.mutedInk,
                }}
                title={poster.verifiedProgrammes.join(' · ')}
              >
                {poster.verifiedProgrammes.slice(0, 2).join(' · ')}
              </span>

              <Link
                to={poster.href}
                className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] transition-opacity hover:opacity-85 whitespace-nowrap"
                style={{
                  backgroundColor: p.ctaBg,
                  color: p.ctaInk,
                }}
              >
                <span>Explore</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
});
