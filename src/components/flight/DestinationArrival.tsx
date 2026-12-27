import { useEffect, useRef, useState } from 'react';
import { Check, Navigation } from 'lucide-react';
import type { ArrivalBannerState, JourneyDestination } from './journeyMath';

interface DestinationArrivalProps {
  destination: JourneyDestination | null;
  arrivalState: ArrivalBannerState;
  phaseLabel: string;
  reducedMotion?: boolean;
}

/**
 * Restrained editorial airport wayfinding banner appearing briefly near the
 * bottom-left edge as the paper plane approaches and reaches a destination.
 * Never blocks reading or acts as a modal; gracefully folds away after settling.
 */
export function DestinationArrival({
  destination,
  arrivalState,
  phaseLabel,
  reducedMotion = false,
}: DestinationArrivalProps) {
  const [visible, setVisible] = useState(false);
  const [stamped, setStamped] = useState(false);
  const lastShownKeyRef = useRef<string>('');
  const fadeTimerRef = useRef<number>(0);

  useEffect(() => {
    window.clearTimeout(fadeTimerRef.current);

    if (!destination || destination.id === 'hero' || arrivalState === 'idle') {
      fadeTimerRef.current = window.setTimeout(() => setVisible(false), 1200);
      return;
    }

    const key = `${destination.id}:${arrivalState}`;
    if (key === lastShownKeyRef.current) return;
    lastShownKeyRef.current = key;

    setVisible(true);
    setStamped(arrivalState === 'reached');

    // Auto-fold away quietly once reader settles into the destination
    fadeTimerRef.current = window.setTimeout(
      () => setVisible(false),
      arrivalState === 'reached' ? 3200 : 2800
    );

    return () => window.clearTimeout(fadeTimerRef.current);
  }, [destination, arrivalState]);

  if (!destination || destination.id === 'hero') return null;

  const isDark = Boolean(destination.isDark);
  const isReached = stamped || arrivalState === 'reached';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="destination-arrival-banner"
      data-state={isReached ? 'reached' : arrivalState}
      className={`pointer-events-none fixed left-4 sm:left-6 bottom-20 sm:bottom-6 z-30 max-w-[calc(100vw-2rem)] sm:max-w-[300px] transition-all ${
        reducedMotion ? 'duration-150' : 'duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
      } ${
        visible
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <div
        className={`relative overflow-hidden border px-4 py-3 shadow-sm ${
          isDark
            ? 'bg-[#0B162C] border-white/20 text-[#FAF8F4]'
            : 'bg-[#FAF8F4] border-[#0B162C]/20 text-[#0B162C]'
        }`}
      >
        {/* Top thin cobalt progress line that draws in on arrival */}
        <span
          aria-hidden="true"
          className={`absolute top-0 left-0 h-[2px] bg-[#1D4ED8] transition-all duration-700 ${
            visible ? 'w-full' : 'w-0'
          }`}
        />

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p
              className={`font-mono text-[10px] tracking-[0.14em] uppercase flex items-center gap-1.5 ${
                isDark ? 'text-blue-300' : 'text-[#1D4ED8]'
              }`}
            >
              {isReached ? (
                <>
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Destination Reached</span>
                </>
              ) : (
                <>
                  <Navigation className="w-2.5 h-2.5 shrink-0 rotate-45" aria-hidden="true" />
                  <span>Now Approaching · {phaseLabel}</span>
                </>
              )}
            </p>
            <p className="font-display text-sm sm:text-[15px] font-semibold leading-tight tracking-[-0.015em] truncate">
              {destination.terminal}
            </p>
            <p
              className={`font-mono text-[10px] tracking-[0.08em] uppercase ${
                isDark ? 'text-slate-400' : 'text-[#5C6677]'
              }`}
            >
              {destination.gate}
              {isReached ? ' · InteractUp Journey' : ''}
            </p>
          </div>

          {/* Subtle arrival stamp ring */}
          <div
            aria-hidden="true"
            className={`shrink-0 mt-0.5 w-7 h-7 rounded-full border flex items-center justify-center font-mono text-[9px] font-semibold transition-transform duration-500 ${
              isReached
                ? isDark
                  ? 'border-blue-400/70 text-blue-300 scale-100'
                  : 'border-[#1D4ED8]/70 text-[#1D4ED8] scale-100'
                : isDark
                ? 'border-white/20 text-slate-400 scale-90'
                : 'border-[#0B162C]/20 text-[#5C6677] scale-90'
            }`}
          >
            {destination.index}
          </div>
        </div>
      </div>
    </div>
  );
}
