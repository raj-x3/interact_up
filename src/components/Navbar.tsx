import { useState, useEffect, useRef, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { RollText } from './RollText';
import { SITE_LINKS } from '../data/site';

const MENU_PRIMARY_LINKS = [
  { to: '/', label: 'Home', meta: 'Every connection takes you somewhere' },
  { to: '/explore', label: 'Explore Initiatives', meta: 'All 13 verified programmes' },
  { to: '/matches', label: 'Matches', meta: 'Match or pass on opportunities' },
  { to: '/opportunities', label: 'Opportunity Explorer', meta: 'Filter & save pathways locally' },
  { to: '/announcements', label: 'Announcements', meta: 'Updates and notices' },
  { to: '/events', label: 'Event Gallery', meta: 'Workshops and meetups' },
  { to: '/speak-booth', label: 'Speak Booth', meta: '30-second speaking practice' },
  { to: '/startup-launch', label: 'Startup Launch', meta: 'Ideas and collaborators' },
  { to: '/mind-nutrients', label: 'Mind Nutrients', meta: 'Peer learning groups' },
  { to: '/immersion', label: 'Immersion', meta: 'Campus programmes' },
  { to: '/impact', label: 'Impact and Brand', meta: 'Partnerships and audits' },
  { to: '/committee', label: 'Core Committee', meta: 'Directory' },
  { to: '/streak-arena', label: 'Streak Arena', meta: 'Leaderboard and blocks' },
  { to: '/member', label: 'Member Portal', meta: 'Committee members' },
  { to: '/account', label: 'Account', meta: 'Log in or register' },
  { to: '/profile', label: 'My Profile', meta: 'Preferences and activity' },
  { to: '/field-lab', label: 'Field Lab', meta: 'Interactive Mystery Audit simulation' },
  { to: '/community', label: 'Community', meta: 'Culture, stories & official channels' },
];

const MENU_PATHWAY_LINKS = [
  { to: '/students', label: 'For Students' },
  { to: '/colleges', label: 'For Colleges & Immersion' },
  { to: '/companies', label: 'For Companies' },
];

export function Navbar() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    // Everything behind the menu is inert, so Tab stays on the toggle and the panel.
    const behind = document.querySelectorAll<HTMLElement>('#main-content, footer, [data-behind-menu]');
    behind.forEach((el) => (el.inert = true));
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      toggleRef.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  return (
    <>
      <header onClick={(e) => { if (!toggleRef.current?.contains(e.target as Node)) setMenuOpen(false); }} className="sticky top-0 z-[60] bg-[#FDFCFA] border-b border-[#0B162C]/8">
        <div className="editorial-container grid grid-cols-2 md:grid-cols-3 items-center h-16">
          {/* Left: Minimal navigation (desktop) */}
          <nav
            aria-label="Primary navigation"
            data-behind-menu
            className="hidden md:flex items-center gap-7"
          >
            <Link
              to="/explore"
              data-active={location.pathname === '/explore'}
              className="nav-underline text-xs font-medium tracking-[0.04em] text-[#334155] hover:text-[#0B162C] transition-colors whitespace-nowrap shrink-0"
            >
              <RollText>Explore</RollText>
            </Link>
            <Link
              to="/opportunities"
              data-active={location.pathname === '/opportunities'}
              className="nav-underline text-xs font-medium tracking-[0.04em] text-[#334155] hover:text-[#0B162C] transition-colors whitespace-nowrap shrink-0"
            >
              <RollText>Opportunities</RollText>
            </Link>
            <Link
              to="/field-lab"
              data-active={location.pathname === '/field-lab'}
              className="nav-underline text-xs font-medium tracking-[0.04em] text-[#334155] hover:text-[#0B162C] transition-colors whitespace-nowrap shrink-0"
            >
              <RollText>Field Lab</RollText>
            </Link>
          </nav>

          {/* Center: Clean InteractUp wordmark */}
          <div data-behind-menu className="md:flex md:justify-center">
            <Link
              to="/"
              className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0B162C] whitespace-nowrap shrink-0"
            >
              InteractUp
            </Link>
          </div>

          {/* Right: Minimal Community link + Elegant 2-line hamburger trigger */}
          <div className="flex items-center justify-end gap-6">
            <Link
              to="/community"
              data-behind-menu
              data-active={location.pathname === '/community'}
              className="hidden md:inline-block nav-underline text-xs font-medium tracking-[0.04em] text-[#334155] hover:text-[#0B162C] transition-colors whitespace-nowrap shrink-0"
            >
              <RollText>Community</RollText>
            </Link>

            <button
              ref={toggleRef}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              className="inline-flex flex-col items-end justify-center gap-[5px] w-10 h-10 -mr-2 cursor-pointer"
            >
              <span className="bar" />
              <span className="bar" />
            </button>
          </div>
        </div>
      </header>

      {/* Elegant editorial full-height menu drawer */}
        <div
          id="site-menu"
          data-open={menuOpen}
          data-no-motion
          inert={!menuOpen}
          className="menu fixed inset-x-0 bottom-0 top-16 z-50 flex justify-end"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            role="dialog"
                        aria-label="Site navigation menu"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FDFCFA] h-full border-l border-[#0B162C]/10 flex flex-col justify-between p-7 sm:p-10 overflow-y-auto shadow-2xl"
          >
            <div className="space-y-10">
              <nav aria-label="Full navigation" className="space-y-1">
                {MENU_PRIMARY_LINKS.map((item, n) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      style={{ '--n': n } as CSSProperties}
                      className="menu-item group py-3 border-b border-[#0B162C]/8"
                    >
                      <span
                        className={`block font-display text-2xl font-medium tracking-[-0.02em] transition-colors ${
                          active ? 'text-[#1D4ED8]' : 'text-[#0B162C] group-hover:text-[#1D4ED8]'
                        }`}
                      >
                        <RollText>{item.label}</RollText>
                      </span>
                      <span className="block text-xs text-[#5C6677] mt-0.5">{item.meta}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="space-y-3 menu-extra">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#5C6677]">Pathways</p>
                <div className="flex flex-col space-y-2.5">
                  {MENU_PATHWAY_LINKS.map((item, n) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      style={{ '--n': n + 18 } as CSSProperties}
                      className={`menu-item text-sm font-medium transition-colors ${
                        location.pathname === item.to
                          ? 'text-[#1D4ED8]'
                          : 'text-[#334155] hover:text-[#0B162C]'
                      }`}
                    >
                      <span className="block"><RollText>{item.label}</RollText></span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="menu-extra pt-8 border-t border-[#0B162C]/10 space-y-4">
              <a
                href={SITE_LINKS.whatsappCommunity}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors"
              >
                <RollText>Join Official WhatsApp</RollText>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <p className="text-xs text-[#5C6677]">
                Official site:{' '}
                <a
                  href={SITE_LINKS.officialSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0B162C] underline underline-offset-4"
                >
                  interactup.in
                </a>
              </p>
            </div>
          </aside>
        </div>
    </>
  );
}
