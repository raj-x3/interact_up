import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CheckCircle2, AlertTriangle, ClipboardList, Eye, FileText } from 'lucide-react';
import { SafeImage } from '../SafeImage';
import { INITIATIVES, INITIATIVE_CATEGORIES } from '../../data/initiatives';
import { useOpportunities } from '../../services/opportunities';
import { Poster } from '../opportunities/Poster';
import {
  FIELD_LAB_SIMULATION_NOTICE,
  MISSION_BRIEF,
  PROJECT_TRACKS,
  STORE_ZONES,
} from '../../data/fieldLab';
import { PROGRESS_STAGES, SITE_IMAGES, SITE_LINKS } from '../../data/site';
import { KineticHeading } from '../editorial/KineticHeading';
import { EcosystemBreakdown } from '../editorial/EcosystemBreakdown';

interface SectionProps {
  isActive: boolean;
}

/* ========================================================================= */
/* SECTION 03 — EXPLORE INTERACTUP (Editorial Programme Exhibition)          */
/* ========================================================================= */
export function ExploreExhibitionSection({ isActive }: SectionProps) {
  const [selectedCat, setSelectedCat] = useState<string>('communication');
  const visibleCats = INITIATIVE_CATEGORIES.filter((c) => c.id !== 'all');
  const filtered = INITIATIVES.filter((item) => item.category === selectedCat);

  return (
    <section
      id="section-explore"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#FAF8F4] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Discovery Gate · Gate 02 · Explore InteractUp</span>
            </p>
            <KineticHeading
              text="Thirteen verified rooms built to turn curiosity into practice."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
          </div>
          <div className="lg:col-span-5 lg:text-right space-y-3">
            <p className="text-sm sm:text-[0.95rem] text-[#334155] leading-relaxed lg:ml-auto lg:max-w-sm">
              Select a programme branch below to inspect real InteractUp initiatives spanning
              fluency clubs, debates, live field audits, and founder circles.
            </p>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              Browse all 13 initiatives
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Category Branch Rail (clean hairline underline tabs, zero pill clutter) */}
        <div
          role="tablist"
          aria-label="InteractUp programme categories"
          className="flex flex-wrap gap-x-5 gap-y-2.5 border-b border-[#E2DDD3]"
        >
          {visibleCats.map((cat) => {
            const active = selectedCat === cat.id;
            const count = INITIATIVES.filter((i) => i.category === cat.id).length;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelectedCat(cat.id)}
                className={`pb-3 text-[13px] font-medium transition-colors border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#1D4ED8] text-[#0B162C]'
                    : 'border-transparent text-[#5C6677] hover:text-[#0B162C]'
                }`}
              >
                {cat.label}{' '}
                <span className="font-mono text-[11px] text-[#5C6677] ml-0.5">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Asymmetric editorial listing */}
        <div className="divide-y divide-[#E2DDD3] border-b border-[#E2DDD3]">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 py-7 items-start transition-colors hover:bg-[#F3EFE8]/55 -mx-3 px-3"
            >
              <div className="lg:col-span-4 space-y-1">
                <p className="font-mono text-[11px] tracking-[0.06em] uppercase text-[#5C6677]">
                  0{idx + 1} · {item.kicker}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0B162C]">
                  {item.title}
                </h3>
              </div>
              <div className="lg:col-span-5 space-y-2">
                <p className="text-sm sm:text-[0.95rem] text-[#334155] leading-relaxed">
                  {item.summary}
                </p>
                <p className="text-xs text-[#5C6677]">
                  {item.format} · {item.access}
                </p>
              </div>
              <div className="lg:col-span-3 lg:text-right flex lg:justify-end items-center pt-1">
                {item.internalRoute ? (
                  <Link
                    to={item.internalRoute}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                  >
                    {item.ctaLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <a
                    href={item.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                  >
                    {item.ctaLabel}
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Verified dynamic initiative breakdown bar chart */}
        <EcosystemBreakdown />
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 04 — OPPORTUNITY EXPLORER (Connected Branch Discovery)            */
/* ========================================================================= */
const OPP_BRANCHES = [
  { id: 'Live Project', label: 'Projects' },
  { id: 'Event', label: 'Events' },
  { id: 'Workshop', label: 'Workshops' },
  { id: 'Community Activity', label: 'Community' },
  { id: 'Competition', label: 'Competitions' },
] as const;

export function OpportunityBranchesSection({ isActive }: SectionProps) {
  const [activeType, setActiveType] = useState<string>('all');
  const { items, loading, error } = useOpportunities();
  const displayed =
    activeType === 'all'
      ? items.slice(0, 5)
      : items.filter((o) => o.type === activeType).slice(0, 4);

  if (loading || error || !items.length) return (
    <section id="section-opportunities" className="py-20 text-center">
      <p role="status">{error || (loading ? 'Loading opportunities…' : 'No opportunities are open right now.')}</p>
    </section>
  );

  return (
    <section
      id="section-opportunities"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#F3EFE8] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-4">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Opportunity Concourse · Gate 02B</span>
            </p>
            <KineticHeading
              text="Live tracks, recurring rooms, and honest status labels."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
            <p className="text-sm text-[#334155] leading-relaxed">
              Every status below reflects official interactup.in availability—no invented deadlines
              or placeholder prize pools.
            </p>

            {/* Branch filter list */}
            <div className="pt-2 flex flex-col items-start gap-1.5 border-t border-[#D8D1C4]">
              <button
                type="button"
                onClick={() => setActiveType('all')}
                className={`text-sm font-medium py-1 transition-colors cursor-pointer ${
                  activeType === 'all'
                    ? 'text-[#1D4ED8] underline underline-offset-4'
                    : 'text-[#5C6677] hover:text-[#0B162C]'
                }`}
              >
                All open listings ({items.length})
              </button>
              {OPP_BRANCHES.map((branch) => {
                const count = items.filter((o) => o.type === branch.id).length;
                if (count === 0) return null;
                const active = activeType === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setActiveType(branch.id)}
                    className={`text-sm font-medium py-1 transition-colors cursor-pointer ${
                      active
                        ? 'text-[#1D4ED8] underline underline-offset-4'
                        : 'text-[#5C6677] hover:text-[#0B162C]'
                    }`}
                  >
                    {branch.label}{' '}
                    <span className="font-mono text-xs text-[#5C6677]">({count})</span>
                  </button>
                );
              })}
            </div>

            <Link
              to="/opportunities"
              className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-[#0B162C] hover:text-[#1D4ED8]"
            >
              Open full Opportunity Explorer
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-8 border-t border-[#D8D1C4] divide-y divide-[#D8D1C4]">
            {displayed.map((opp) => (
              <div key={opp.id} className="py-6 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#5C6677]">
                    {opp.type} · {opp.mode}
                  </span>
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.06em] font-medium ${
                      opp.status === 'Ongoing'
                        ? 'text-[#1D4ED8]'
                        : opp.status === 'Enquiry Open'
                        ? 'text-[#C2410C]'
                        : 'text-[#5C6677]'
                    }`}
                  >
                    {opp.status}
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0B162C]">
                  {opp.title}
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed max-w-2xl">
                  {opp.description}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#5C6677]">
                  <span>{opp.deadlineLabel}</span>
                  {opp.isInternal ? (
                    <Link
                      to={opp.actionUrl}
                      className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                    >
                      {opp.actionLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <a
                      href={opp.actionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                    >
                      {opp.actionLabel}
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 05 — FIELD LAB (Deep Ink Contrast Environment + Quick Simulator)  */
/* ========================================================================= */
type PreviewTab = 'mission' | 'observe' | 'checklist' | 'report';

export function FieldLabShowcaseSection({ isActive }: SectionProps) {
  const [tab, setTab] = useState<PreviewTab>('mission');
  const [activeZoneIdx, setActiveZoneIdx] = useState(0);
  const zone = STORE_ZONES[activeZoneIdx];

  return (
    <section
      id="section-field-lab"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#0F172A] text-[#FAF8F4] py-24 lg:py-32"
    >
      <div className="editorial-container relative z-[12] space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-blue-300 flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-blue-400 scale-125' : 'bg-blue-400/50'
                }`}
              />
              <span>Field Operations Terminal · Gate 03 · Field Lab</span>
            </p>
            <KineticHeading
              text="Step from the paper route into real fieldwork."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.05] tracking-[-0.03em] font-semibold text-white"
            />
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              InteractUp student cohorts execute multi-city Mystery Audits, Fixed Asset Audits,
              Stock Audits, and Youth Research. Preview the fictional demonstration walkthrough
              below, then launch the full simulator to export a live PDF audit report.
            </p>

            {/* Quick interactive preview tabs */}
            <div
              role="tablist"
              aria-label="Field Lab preview steps"
              className="flex flex-wrap gap-x-5 gap-y-2 border-b border-white/15 pt-1"
            >
              {(
                [
                  { id: 'mission', label: 'Mission', icon: ClipboardList },
                  { id: 'observe', label: 'Observe', icon: Eye },
                  { id: 'checklist', label: 'Severity', icon: AlertTriangle },
                  { id: 'report', label: 'Report', icon: FileText },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 pb-2.5 text-xs font-medium uppercase tracking-[0.08em] border-b-2 -mb-px transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-400 text-white'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="min-h-[145px] text-sm text-slate-200 leading-relaxed space-y-3">
              {tab === 'mission' && (
                <>
                  <p className="font-mono text-xs text-blue-300">{MISSION_BRIEF.code} · {MISSION_BRIEF.storeName}</p>
                  <p>{MISSION_BRIEF.objective}</p>
                </>
              )}
              {tab === 'observe' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {STORE_ZONES.slice(0, 4).map((z, i) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setActiveZoneIdx(i)}
                        className={`px-2 py-1 font-mono text-[11px] border cursor-pointer transition-colors ${
                          activeZoneIdx === i
                            ? 'border-blue-400 text-white bg-blue-500/20'
                            : 'border-white/15 text-slate-300 hover:border-white/40'
                        }`}
                      >
                        {z.code}
                      </button>
                    ))}
                  </div>
                  <p className="font-medium text-white">{zone.name}</p>
                  <p className="text-slate-300 text-xs sm:text-sm">{zone.sceneObservation}</p>
                </div>
              )}
              {tab === 'checklist' && (
                <ul className="space-y-2 text-xs sm:text-sm">
                  {STORE_ZONES.slice(0, 3).map((z) => (
                    <li key={z.id} className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
                      <span>{z.code} · {z.name}</span>
                      <span
                        className={`font-mono text-[10px] uppercase shrink-0 ${
                          z.defaultSeverity === 'High'
                            ? 'text-orange-300'
                            : z.defaultSeverity === 'Medium'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {z.defaultSeverity}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {tab === 'report' && (
                <div className="space-y-2 text-xs sm:text-sm">
                  <p className="flex items-center gap-2 text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Structured scoring summary &amp; downloadable PDF report</span>
                  </p>
                  <p className="text-slate-300">
                    Complete all 6 store zones inside the interactive simulator to generate a
                    client-ready observation PDF with severity counts and recommendations.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-3">
              <Link
                to="/field-lab"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0B162C] bg-[#FAF8F4] hover:bg-white rounded-sm transition-colors whitespace-nowrap"
              >
                Open Full Field Lab Simulator
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <p className="text-[11px] text-slate-400 leading-relaxed max-w-md">
                {FIELD_LAB_SIMULATION_NOTICE}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="relative overflow-hidden rounded-sm aspect-[16/10] border border-white/10">
              <SafeImage
                src={SITE_IMAGES.fieldLabRetailAudit}
                alt="Interior of a contemporary urban coffee and lifestyle retail store used in the fictional Field Lab Mystery Audit simulation"
                className="w-full h-full object-cover"
              />
              {/* Interactive zone marker pins directly over the demonstration scene */}
              {STORE_ZONES.slice(0, 4).map((z, i) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    setTab('observe');
                    setActiveZoneIdx(i);
                  }}
                  style={{ left: `${z.xPercent}%`, top: `${z.yPercent}%` }}
                  aria-label={`Inspect ${z.name}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 font-mono text-[10px] rounded-sm cursor-pointer transition-all ${
                    activeZoneIdx === i && tab === 'observe'
                      ? 'bg-[#1D4ED8] text-white scale-110 ring-2 ring-white/70'
                      : 'bg-[#0F172A]/85 text-blue-200 border border-white/25 hover:bg-[#1D4ED8]'
                  }`}
                >
                  {z.code}
                </button>
              ))}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-transparent p-5">
                <p className="text-xs text-slate-200">
                  Fictional Demonstration Store · Click zone markers to inspect
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/15 pt-5">
              {PROJECT_TRACKS.slice(0, 4).map((track, idx) => (
                <div key={track.id} className="space-y-1">
                  <p className="font-mono text-[11px] text-slate-400">0{idx + 1}</p>
                  <p className="text-sm font-medium text-white leading-snug">{track.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {track.simulatorAvailable ? 'Interactive demo' : 'Track brief'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 06 — STUDENT EXPERIENCE (Photography + 6 Pillars + 6 Stages)      */
/* ========================================================================= */
const STUDENT_PILLARS = [
  { label: 'Communication', detail: 'Weekly extempore, Turncoat debates, and 30-Second Speaker Booth drills.' },
  { label: 'Confidence', detail: 'Zero-fee supportive stages built for first-time speakers across streams.' },
  { label: 'Projects', detail: 'On-ground Mystery Audits, Stock Audits, and multi-city research sprints.' },
  { label: 'Networking', detail: 'Authentic cross-campus peer circles uniting 6,000+ reported youth members.' },
  { label: 'Career Development', detail: 'Mock interviews, CV clarity, LinkedIn positioning, and Mind Nutrients.' },
  { label: 'Entrepreneurship', detail: 'Co-founder matching and venture validation in Blueprint Syndicate.' },
];

export function StudentExperienceSection({ isActive }: SectionProps) {
  return (
    <section
      id="section-students"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#FAF8F4] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Student Terminal · Gate 04</span>
            </p>
            <KineticHeading
              text="Every room links together so progress never stalls."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
              Students across Engineering, Medical, Law, Management, Commerce, Arts &amp; Sciences
              move freely from their first impromptu sentence to leading live briefs.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-1">
              <Link
                to="/students"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors whitespace-nowrap"
              >
                Enter student pathway
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href={SITE_LINKS.speakerBooth}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
              >
                Try 30-Second Speaker Booth
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
            <div className="overflow-hidden rounded-sm aspect-[4/5]">
              <SafeImage
                src={SITE_IMAGES.communityDebateStage}
                alt="College student delivering a public speaking round in a warm architectural auditorium"
                className="w-full h-full object-cover reveal-image"
              />
            </div>
            <div className="space-y-6 sm:pt-10">
              <div className="overflow-hidden rounded-sm aspect-[4/3]">
                <SafeImage
                  src={SITE_IMAGES.startupBuildersTable}
                  alt="Young team collaborating over project plans and research notes at an oak studio table"
                  className="w-full h-full object-cover reveal-image"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 border-t border-[#E2DDD3] pt-4">
                {STUDENT_PILLARS.map((p, idx) => (
                  <div key={p.label} className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#1D4ED8] shrink-0">0{idx + 1}</span>
                    <div>
                      <p className="text-sm font-semibold text-[#0B162C]">{p.label}</p>
                      <p className="text-xs text-[#5C6677] leading-relaxed">{p.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Preserved 6-stage progression index */}
        <div className="border-t border-[#E2DDD3] pt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {PROGRESS_STAGES.map((stage) => (
            <Link key={stage.id} to={stage.href} className="group space-y-1.5">
              <p className="font-mono text-[11px] text-[#1D4ED8]">{stage.index}</p>
              <p className="font-display text-base font-semibold text-[#0B162C] group-hover:text-[#1D4ED8] transition-colors">
                {stage.label}
              </p>
              <p className="text-xs text-[#5C6677] leading-snug">{stage.headline}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
