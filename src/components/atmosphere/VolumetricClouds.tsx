import { useEffect, useRef, useState } from 'react';
import './clouds.css';

export const VOLUMETRIC_CLOUD_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261115_005635_6590354a-216c-40a2-9f84-93abe97dc7b1.png&w=2400&q=85';

type Variant = 'hero' | 'archive' | 'subtle';

interface VolumetricCloudsProps {
  variant?: Variant;
  parallax?: boolean;
  className?: string;
}

/**
 * Multi-layer volumetric cloud atmosphere using screen-blended painterly cloud plates.
 * - Pauses CSS animations automatically when offscreen via IntersectionObserver.
 * - Applies lightweight rAF-throttled parallax only when enabled and motion is allowed.
 */
export function VolumetricClouds({ variant = 'hero', parallax = true, className = '' }: VolumetricCloudsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const l1Ref = useRef<HTMLDivElement>(null);
  const l2Ref = useRef<HTMLDivElement>(null);
  const l3Ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!parallax || !inView) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const offset = Math.max(-1, Math.min(1, -rect.top / Math.max(1, window.innerHeight)));
      if (l1Ref.current) l1Ref.current.style.translate = `0 ${(offset * 18).toFixed(1)}px`;
      if (l2Ref.current) l2Ref.current.style.translate = `0 ${(offset * 34).toFixed(1)}px`;
      if (l3Ref.current) l3Ref.current.style.translate = `0 ${(offset * -28).toFixed(1)}px`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [parallax, inView]);

  const bg = { backgroundImage: `url("${VOLUMETRIC_CLOUD_URL}")` };

  return (
    <div
      ref={rootRef}
      data-active={inView}
      aria-hidden="true"
      className={`iu-clouds iu-clouds--${variant} ${className}`}
    >
      <div className="iu-cloud-sunlight" />
      <div ref={l1Ref} className="iu-cloud-layer iu-cloud-l1" style={bg} />
      <div ref={l2Ref} className="iu-cloud-layer iu-cloud-l2" style={bg} />
      <div ref={l3Ref} className="iu-cloud-layer iu-cloud-l3" style={bg} />
      <div className="iu-cloud-mist" />
    </div>
  );
}

/** Soft atmospheric transition band connecting major editorial sections. */
export function MistTransition({ from = '#f3efe8', to = '#faf8f4' }: { from?: string; to?: string }) {
  return (
    <div className="iu-mist-band" aria-hidden="true" style={{ background: `linear-gradient(to bottom, ${from}, ${to})` }}>
      <div className="iu-mist-band__glow" />
    </div>
  );
}
