import { useEffect } from 'react';

const EASE = 'cubic-bezier(.16,1,.3,1)';
// Uses `translate`, `scale` and `clip-path`, so existing CSS transforms keep working.
const RULES: [string, Keyframe, number][] = [
  ['h1, h2', { clipPath: 'inset(0 0 100% 0)', translate: '0 24px' }, 850],
  ['h3', { opacity: 0, translate: '-14px 0' }, 650],
  ['p', { opacity: 0, translate: '0 12px' }, 600],
  ['img', { clipPath: 'inset(0 100% 0 0)', scale: '1.08' }, 1000],
  ['article', { opacity: 0, translate: '0 32px', scale: '.97' }, 700],
  ['footer li', { opacity: 0, translate: '0 8px' }, 500],
];
const ALL = RULES.map((r) => r[0]).join(',');
// The paper planes, posters, swipe deck and mosaic run their own motion.
const SKIP = '[data-no-motion], [data-testid^="circle-"], .mosaic-grid, [aria-label]:is(h1,h2,h3)';

export function useSiteMotion() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      let order = 0;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        const rule = RULES.find((r) => target.matches(r[0]));
        if (!rule || reduced.matches) continue;
        const to: Keyframe = { opacity: 1, translate: '0 0', scale: '1', clipPath: 'inset(0 0 0 0)' };
        const from = rule[1];
        const end = Object.fromEntries(Object.keys(from).map((k) => [k, to[k]]));
        target.animate([from, end], { duration: rule[2], delay: Math.min(order++, 5) * 70, easing: EASE, fill: 'backwards' });
      }
    });
    const scan = () => {
      document.querySelectorAll(ALL).forEach((el) => {
        if (seen.has(el) || el.closest(SKIP)) return;
        seen.add(el);
        io.observe(el);
      });
    };
    scan();
    // Picks up route changes and filtered cards.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    if (!reduced.matches) {
      document.querySelector('header')?.animate([{ translate: '0 -100%' }, { translate: '0 0' }], { duration: 800, easing: EASE, fill: 'backwards' });
    }
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}
