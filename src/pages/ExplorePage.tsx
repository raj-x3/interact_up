import { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import {
  INITIATIVE_CATEGORIES,
  INITIATIVES,
  type Initiative,
  type InitiativeCategory,
} from '../data/initiatives';
import { filterInitiatives } from '../utils/logic';

const VALID_CATEGORIES = new Set<string>(INITIATIVE_CATEGORIES.map((c) => c.id));

export function ExplorePage() {
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get('category');
  const [activeCategory, setActiveCategory] = useState<InitiativeCategory>(
    initialCat && VALID_CATEGORIES.has(initialCat) ? (initialCat as InitiativeCategory) : 'all'
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Initiative | null>(null);

  const filtered = useMemo(
    () => filterInitiatives(INITIATIVES, activeCategory, query),
    [activeCategory, query]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    if (selected) {
      document.addEventListener('keydown', onKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [selected]);

  return (
    <div className="bg-[#FAF8F4] min-h-[80vh] py-16 lg:py-24">
      <div className="editorial-container space-y-12">
        {/* Header */}
        <header className="max-w-3xl space-y-4">
          <p className="text-xs font-medium tracking-[0.04em] text-[#5C6677]">
            Explore · All 13 Verified Initiatives
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
            Everything inside the InteractUp ecosystem.
          </h1>
          <p className="text-base text-[#334155] leading-relaxed max-w-2xl">
            Filter verified initiatives spanning communication, career readiness, startup building,
            live field projects, peer networking, wellbeing, and global youth exchange.
          </p>
        </header>

        {/* Controls: Search + Interactive Category Filter Tabs */}
        <div className="space-y-6 pb-8 border-b border-[#E2DDD3]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#5C6677] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="initiative-search" className="sr-only">
                Search initiatives
              </label>
              <input
                id="initiative-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search initiatives, topics, or skills..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
              />
            </div>

            <p className="text-xs text-[#5C6677] tabular-nums">
              Showing {filtered.length} of {INITIATIVES.length} initiatives
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter initiatives by category"
            className="flex flex-wrap gap-2"
          >
            {INITIATIVE_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#F3EFE8] text-[#334155] hover:bg-[#E2DDD3]/70 hover:text-[#0F172A]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Listing Grid */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              No matching initiatives found.
            </h2>
            <p className="text-sm text-[#5C6677]">
              Try clearing your search term or switching back to all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveCategory('all');
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] rounded-sm cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between pb-7 border-b border-[#E2DDD3]"
              >
                <div className="space-y-3">
                  <p className="text-xs text-[#5C6677]">
                    {item.categoryLabel}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {item.kicker}
                  </p>
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                    {item.title}
                  </h2>
                  <p className="text-sm text-[#334155] leading-relaxed">{item.summary}</p>
                </div>

                <div className="pt-6 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                  >
                    View details
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="text-xs text-[#5C6677] truncate">{item.format}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Accessible Detail Dialog */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-[2px] p-4 sm:p-6"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="initiative-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm shadow-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-10 space-y-7"
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E2DDD3]">
              <div className="space-y-2">
                <p className="text-xs text-[#1D4ED8] font-medium">
                  {selected.categoryLabel}
                  <span className="mx-1.5 text-[#5C6677]" aria-hidden="true">·</span>
                  <span className="text-[#5C6677]">{selected.kicker}</span>
                </p>
                <h2
                  id="initiative-dialog-title"
                  className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#0F172A]"
                >
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close initiative details"
                className="w-10 h-10 inline-flex items-center justify-center text-[#334155] hover:bg-[#F3EFE8] rounded-sm cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-base text-[#334155] leading-relaxed">{selected.description}</p>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 py-5 border-y border-[#E2DDD3] text-sm">
              <div>
                <dt className="text-xs text-[#5C6677] mb-1">Target Audience</dt>
                <dd className="text-[#0F172A] font-medium">{selected.audience.join(' · ')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6677] mb-1">Format &amp; Access</dt>
                <dd className="text-[#0F172A] font-medium">
                  {selected.format} · {selected.access}
                </dd>
              </div>
            </dl>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[#0F172A] tracking-[0.02em]">
                Key Benefits
              </h3>
              <ul className="space-y-2.5 text-sm text-[#334155]">
                {selected.benefits.map((b, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs text-[#1D4ED8] mt-0.5 tabular-nums">
                      0{i + 1}
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {selected.internalRoute ? (
                <Link
                  to={selected.internalRoute}
                  onClick={() => setSelected(null)}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
                >
                  {selected.ctaLabel}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              ) : (
                <a
                  href={selected.ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
                >
                  {selected.ctaLabel}
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2.5 text-sm font-medium text-[#5C6677] hover:text-[#0F172A] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
