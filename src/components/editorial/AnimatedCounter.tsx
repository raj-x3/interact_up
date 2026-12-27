import { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  /** Verified numeric or formatted display string (e.g. "6,000+", "45+", "13", "100% Free") */
  value: string;
  className?: string;
  durationMs?: number;
}

/**
 * Counts up smoothly ONCE on first meaningful viewport entry and lands on the
 * exact verified value string. Non-numeric or reduced-motion cases display
 * immediately with zero flicker.
 */
export function AnimatedCounter({ value, className = '', durationMs = 1100 }: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);
  const startedRef = useRef(false);

  useEffect(() => {
    const match = value.match(/^([^\d]*)([\d,]+)(.*)$/);
    if (!match || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }

    const prefix = match[1];
    const numStr = match[2];
    const suffix = match[3];
    const target = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(target) || target <= 0) {
      setDisplay(value);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const runAnimation = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      const startVal = target >= 1000 ? Math.floor(target * 0.6) : 0;
      const startMs = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startMs) / durationMs);
        // Refined cubic-out curve
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(startVal + (target - startVal) * eased);
        const formatted = numStr.includes(',')
          ? current.toLocaleString('en-IN')
          : String(current);
        setDisplay(`${prefix}${t >= 1 ? numStr : formatted}${suffix}`);
        if (t < 1) {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          runAnimation();
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display}
    </span>
  );
}
