import { useEffect, useRef, useState } from 'react';

interface KineticHeadingProps {
  text: string;
  as?: 'h2' | 'h3';
  className?: string;
  /** Optional active flag synced to the paper-plane route arriving at this section */
  triggered?: boolean;
  /** Delay between staggered words in ms */
  staggerMs?: number;
}

/**
 * Editorial kinetic heading using vertical mask reveals while keeping the
 * full semantic string accessible to screen readers via `aria-label` (with
 * split visual spans marked `aria-hidden`). Respects `prefers-reduced-motion`.
 */
export function KineticHeading({
  text,
  as = 'h2',
  className = '',
  triggered,
  staggerMs = 34,
}: KineticHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }
    if (triggered) {
      setRevealed(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [triggered]);

  const words = text.split(' ');
  const Tag = as;

  return (
    <Tag ref={ref} aria-label={text} className={className}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} aria-hidden="true" className="inline-block overflow-hidden align-top">
          <span
            className="inline-block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
            style={{
              transform: revealed ? 'translate3d(0,0,0)' : 'translate3d(0,105%,0)',
              transitionDelay: `${Math.min(idx * staggerMs, 420)}ms`,
            }}
          >
            {word}
            {idx < words.length - 1 ? '\u00A0' : ''}
          </span>
        </span>
      ))}
    </Tag>
  );
}
