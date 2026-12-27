import { Poster } from '../components/opportunities/Poster';
import { useExtraFilters } from '../components/opportunities/useExtraFilters';
import { useOpportunities } from '../services/opportunities';
import { useUserData } from '../services/userData';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, Search } from 'lucide-react';
import {
  OPPORTUNITY_TYPES,
  type OpportunityAudience,
  type OpportunityMode,
  type OpportunityStatus,
  type OpportunityType,
} from '../data/opportunities';
import { filterOpportunities } from '../utils/logic';

export function OpportunitiesPage() {
  const [data, update] = useUserData();
  const { items, loading, error } = useOpportunities();
  const extra = useExtraFilters(items, data.profile);
  const savedIds = data.saved;
  const [viewMode, setViewMode] = useState<'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<OpportunityType>('all');
  const [audienceFilter, setAudienceFilter] = useState<OpportunityAudience>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<OpportunityMode>('all');
  const [statusFilter, setStatusFilter] = useState<OpportunityStatus>('all');

  useEffect(() => {
  }, []);

  const categories = useMemo(
    () => ['all', ...Array.from(new Set(items.map((o) => o.category)))],
    [items]
  );

  const filtered = useMemo(
    () =>
      filterOpportunities(extra.list, {
        type: typeFilter,
        audience: audienceFilter,
        category: categoryFilter,
        mode: modeFilter,
        status: statusFilter,
        query,
        savedOnly: viewMode === 'saved',
        savedIds,
      }),
    [extra.list, typeFilter, audienceFilter, categoryFilter, modeFilter, statusFilter, query, viewMode, savedIds]
  );

  const handleToggleSave = (id: string) => {
    update({ type: 'save', id, on: !savedIds.includes(id) });
  };

  const resetAllFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setAudienceFilter('all');
    setCategoryFilter('all');
    setModeFilter('all');
    setStatusFilter('all');
  };

  if (loading || error) return <p role="status" className="p-10 text-center">{error || 'Loading opportunities…'}</p>;

  return (
    <div className="bg-[#FAF8F4] min-h-[80vh] py-16 lg:py-24">
      <div className="editorial-container space-y-10">
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-medium tracking-[0.04em] text-[#5C6677]">
              Opportunity Explorer
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
              Verified programmes, tracks &amp; ways in.
            </h1>
            <p className="text-base text-[#334155] leading-relaxed">
              Every listing links to an official InteractUp destination or live built-in tool. No
              fabricated deadlines or fake open cohorts. Bookmark items locally to build your own
              shortlist.
            </p>
          </div>

          {/* All vs Saved view switch */}
          <div
            role="tablist"
            aria-label="Opportunity list view"
            className="inline-flex items-center p-1 bg-[#F3EFE8] rounded-sm shrink-0 self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'all'}
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'all' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#5C6677] hover:text-[#0F172A]'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'saved'}
              onClick={() => setViewMode('saved')}
              className={`px-4 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                viewMode === 'saved' ? 'bg-white text-[#1D4ED8] shadow-sm' : 'text-[#5C6677] hover:text-[#0F172A]'
              }`}
            >
              Saved ({savedIds.length})
            </button>
          </div>
        </header>

        {/* Multi-filter bar */}
        <section
          aria-label="Filter opportunities"
          className="bg-[#F3EFE8] border border-[#E2DDD3] rounded-sm p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 relative">
              <Search
                className="w-4 h-4 text-[#5C6677] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="opp-search" className="sr-only">
                Search opportunities
              </label>
              <input
                id="opp-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by keyword, city, or skill..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="opp-audience" className="sr-only">
                Target audience
              </label>
              <select
                id="opp-audience"
                value={audienceFilter}
                onChange={(e) => setAudienceFilter(e.target.value as OpportunityAudience)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
              >
                <option value="all">All Audiences</option>
                <option value="Students">Students</option>
                <option value="Colleges">Colleges</option>
                <option value="Professionals">Professionals</option>
                <option value="Founders">Founders</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="opp-category" className="sr-only">
                Category
              </label>
              <select
                id="opp-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="opp-mode" className="sr-only">
                Location or online availability
              </label>
              <select
                id="opp-mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as OpportunityMode)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
              >
                <option value="all">Any Format</option>
                <option value="Online">Online</option>
                <option value="On-Ground">On-Ground</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="opp-status" className="sr-only">
                Status
              </label>
              <select
                id="opp-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as OpportunityStatus)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
              >
                <option value="all">All Statuses</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Enquiry Open">Enquiry Open</option>
                <option value="Past Track">Past Track</option>
                <option value="Check Official">Check Official</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2DDD3]">
            <div className="flex flex-wrap gap-2">
              {OPPORTUNITY_TYPES.map((t) => {
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-[#334155] border border-[#E2DDD3] hover:border-[#0F172A]/40'
                    }`}
                  >
                    {t === 'all' ? 'All Types' : t}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-medium text-[#5C6677] hover:text-[#0F172A] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Reset filters
            </button>
          </div>
        </section>

        {/* Results Count */}
          {extra.ui}
        <p className="text-xs text-[#5C6677] tabular-nums">
          {viewMode === 'saved'
            ? `${filtered.length} saved opportunity item(s) `
            : `Showing ${filtered.length} of ${items.length} open entries`}
        </p>

        {/* List */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center bg-[#F3EFE8]/50 border border-[#E2DDD3] rounded-sm space-y-4 px-6">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {viewMode === 'saved' && savedIds.length === 0
                ? 'No saved opportunities yet.'
                : 'No opportunities match these filters.'}
            </h2>
            <p className="text-sm text-[#5C6677] max-w-md mx-auto">
              {viewMode === 'saved' && savedIds.length === 0
                ? 'Click Save on any listing in the explorer to keep a personal shortlist saved in your browser.'
                : 'Adjust or reset your filters to view other verified InteractUp pathways.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setViewMode('all');
                resetAllFilters();
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
            >
              Browse all opportunities
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
            {filtered.map((opp) => {
              const isSaved = savedIds.includes(opp.id);
              return (
                <article
                  key={opp.id}
                  className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                >
                  <div className="lg:col-span-12 max-w-xl"><Poster o={opp} /></div>
                  <div className="lg:col-span-8 space-y-3">
                    <p className="text-xs text-[#5C6677]">
                      <span className="font-medium text-[#1D4ED8]">{opp.status}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{opp.type}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{opp.mode}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{opp.category}</span>
                    </p>
                    <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                      <Link to={`/opportunities/${opp.id}`}>{opp.title}</Link>
                    </h2>
                    <p className="text-sm text-[#334155] leading-relaxed max-w-2xl">
                      {opp.description}
                    </p>
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
                      <div>
                        <dt className="text-[#5C6677]">Location</dt>
                        <dd className="text-[#0F172A] font-medium mt-0.5">{opp.locationLabel}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C6677]">Timeline / Deadline</dt>
                        <dd className="text-[#0F172A] font-medium mt-0.5">{opp.deadlineLabel}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C6677]">Eligibility</dt>
                        <dd className="text-[#0F172A] font-medium mt-0.5">{opp.eligibility}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="lg:col-span-4 flex flex-wrap lg:flex-col lg:items-end gap-3 pt-1">
                    {opp.isInternal ? (
                      <Link
                        to={opp.actionUrl}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors whitespace-nowrap"
                      >
                        {opp.actionLabel}
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    ) : (
                      <a
                        href={opp.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors whitespace-nowrap"
                      >
                        {opp.actionLabel}
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )}

                    {opp.status !== 'Past Track' && (() => {
                      const decision = data.history.find((h) => h.id === opp.id)?.decision;
                      return (
                        <button type="button" disabled={!!decision} onClick={() => update({ type: 'decide', id: opp.id, decision: 'match' })}
                          aria-label={`${decision === 'match' ? 'Matched' : decision ? 'Passed' : 'Match'}: ${opp.title}`}
                          className="px-4 py-2 text-xs font-semibold rounded-sm border border-[#0F172A] cursor-pointer disabled:opacity-50">
                          {decision === 'match' ? 'Matched' : decision ? 'Passed' : 'Match'}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => handleToggleSave(opp.id)}
                      aria-pressed={isSaved}
                      aria-label={
                        isSaved
                          ? `Remove ${opp.title} from saved opportunities`
                          : `Save ${opp.title}`
                      }
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                        isSaved
                          ? 'bg-[#EFF4FF] border-[#1D4ED8]/40 text-[#1D4ED8]'
                          : 'bg-white border-[#E2DDD3] text-[#334155] hover:border-[#0F172A]/40'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
