import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SafeImage } from '../SafeImage';
import { COLLEGE_BENEFITS, IMMERSION_PRICING } from '../../data/colleges';
import { ECOSYSTEM_TOOLS } from '../../data/tools';
import { SITE_IMAGES, SITE_LINKS } from '../../data/site';
import { KineticHeading } from '../editorial/KineticHeading';
import { AnimatedCounter } from '../editorial/AnimatedCounter';

interface SectionProps {
  isActive: boolean;
}

/* ========================================================================= */
/* SECTION 07 — COLLEGES & INSTITUTIONS                                      */
/* ========================================================================= */
export function CollegesSection({ isActive }: SectionProps) {
  return (
    <section
      id="section-colleges"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#F3EFE8] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 overflow-hidden rounded-sm aspect-[4/3]">
            <SafeImage
              src={SITE_IMAGES.universityImmersionDelhi}
              alt="University student cohort collaborating in a New Delhi immersion workshop"
              className="w-full h-full object-cover reveal-image"
            />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Campus Terminal · Gate 05 · Colleges</span>
            </p>
            <KineticHeading
              text="Campus chapters and New Delhi University Immersion."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
              Partner institutions bring national competitions, live student projects, international
              delegations, and multi-day experiential cohorts directly to campus.
            </p>

            <div className="border-t border-b border-[#D8D1C4] py-4 flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <p className="font-display text-2xl font-semibold text-[#0B162C]">
                  <AnimatedCounter
                    value={`₹${IMMERSION_PRICING.ratePerStudentPerDay.toLocaleString('en-IN')}`}
                  />
                </p>
                <p className="text-xs text-[#5C6677]">per student / day starting rate</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#0B162C]">
                  <AnimatedCounter value={`${IMMERSION_PRICING.minStudents}+`} />
                </p>
                <p className="text-xs text-[#5C6677]">minimum cohort size</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#0B162C] tabular-nums">
                  {IMMERSION_PRICING.durationOptions[0]}–{IMMERSION_PRICING.durationOptions[IMMERSION_PRICING.durationOptions.length - 1]} days
                </p>
                <p className="text-xs text-[#5C6677]">{IMMERSION_PRICING.location} edition</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <Link
                to="/colleges#estimator"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors whitespace-nowrap"
              >
                Open Immersion Estimator
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/colleges"
                className="text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 whitespace-nowrap"
              >
                Explore campus chapters
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6 border-t border-[#D8D1C4] pt-8">
          {COLLEGE_BENEFITS.slice(0, 6).map((benefit) => (
            <div key={benefit.index} className="space-y-1.5">
              <p className="font-mono text-[11px] text-[#5C6677]">
                {benefit.index} · {benefit.kicker}
              </p>
              <h3 className="font-display text-lg font-semibold text-[#0B162C]">{benefit.title}</h3>
              <p className="text-sm text-[#334155] leading-relaxed">{benefit.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 08 — COMPANIES & BRANDS                                           */
/* ========================================================================= */
const COMPANY_CAPABILITIES = [
  {
    code: '01',
    title: 'Mystery Audits',
    detail: 'Structured customer-experience, greeting, service-speed, and brand-compliance evaluations executed discreetly across Indian cities.',
  },
  {
    code: '02',
    title: 'Pan-India Market & Youth Research',
    detail: 'Primary field surveys, campus focus groups, and qualitative youth insight reports gathered across multidisciplinary student networks.',
  },
  {
    code: '03',
    title: 'Stock & Fixed Asset Audits',
    detail: 'Coordinated physical verification drives, tagging checks, and discrepancy logging supported by trained student field cohorts.',
  },
  {
    code: '04',
    title: 'Campus Activation & Managed Competitions',
    detail: 'End-to-end campus challenge design, speaker moderation, outreach execution, and youth engagement across partner colleges.',
  },
];

export function CompaniesSection({ isActive }: SectionProps) {
  return (
    <section
      id="section-companies"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#FAF8F4] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Partnership Terminal · Gate 06 · Companies</span>
            </p>
            <KineticHeading
              text="Trained youth execution across cities and campuses."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <Link
              to="/companies"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors whitespace-nowrap"
            >
              Submit partnership enquiry
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 border-t border-[#E2DDD3] pt-8">
          {COMPANY_CAPABILITIES.map((cap) => (
            <div key={cap.code} className="space-y-2 pb-6 border-b border-[#E2DDD3]">
              <p className="font-mono text-xs text-[#C2410C]">{cap.code}</p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0B162C]">
                {cap.title}
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed max-w-lg">{cap.detail}</p>
            </div>
          ))}
        </div>

        <p className="text-xs text-[#5C6677]">
          No unverified client logos or fabricated metrics are displayed. Direct partnership briefs
          are reviewed via InteractUp&apos;s official team at{' '}
          <a href={`mailto:${SITE_LINKS.email}`} className="underline underline-offset-4 hover:text-[#0B162C]">
            {SITE_LINKS.email}
          </a>
          .
        </p>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 09 — COMMUNITY & CONNECTED NETWORK (+ Tools Directory)            */
/* ========================================================================= */
const NETWORK_NODES = [
  { id: 'people', label: 'People', x: 80, y: 120 },
  { id: 'initiatives', label: 'Initiatives', x: 245, y: 55 },
  { id: 'events', label: 'Events', x: 405, y: 118 },
  { id: 'opportunities', label: 'Opportunities', x: 165, y: 215 },
  { id: 'collaborations', label: 'Collaborations', x: 345, y: 212 },
];

export function CommunityNetworkSection({ isActive }: SectionProps) {
  return (
    <section
      id="section-community"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#F1EBE0] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Community Arrivals · Gate 08 · Stories</span>
            </p>
            <KineticHeading
              text="Separate journeys become one connected ecosystem."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0B162C]"
            />
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed max-w-lg">
              Connect Circle discussions, InteractUp International monthly summits, Theatre Group
              storytelling, and InspireTalk conversations turn individual paths into lasting
              collaborations across cities and streams.
            </p>

            {/* Editorial interconnected network graphic */}
            <svg
              viewBox="0 0 490 265"
              className="w-full max-w-md h-auto"
              role="img"
              aria-label="Network connecting People, Initiatives, Events, Opportunities, and Collaborations"
              fill="none"
            >
              <g stroke="rgba(29,78,216,0.32)" strokeWidth="1.25">
                <path d="M80 120 Q 162 60, 245 55" />
                <path d="M245 55 Q 325 65, 405 118" />
                <path d="M80 120 Q 112 182, 165 215" />
                <path d="M165 215 Q 255 245, 345 212" />
                <path d="M405 118 Q 390 175, 345 212" />
                <path d="M245 55 L 165 215" strokeDasharray="3 5" />
                <path d="M245 55 L 345 212" strokeDasharray="3 5" />
                <path d="M80 120 L 405 118" strokeOpacity="0.22" />
              </g>
              {NETWORK_NODES.map((n) => (
                <g key={n.id}>
                  <circle cx={n.x} cy={n.y} r="10" fill="rgba(29,78,216,0.12)" />
                  <circle cx={n.x} cy={n.y} r="4.5" fill={n.id === 'initiatives' ? '#C2410C' : '#1D4ED8'} />
                  <text
                    x={n.x}
                    y={n.y + 24}
                    textAnchor="middle"
                    fill="#0B162C"
                    fontSize="11"
                    fontFamily="DM Sans, sans-serif"
                    fontWeight="600"
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>

            <Link
              to="/community"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0B162C] border border-[#0B162C]/30 hover:bg-[#0B162C] hover:text-white rounded-sm transition-colors whitespace-nowrap"
            >
              Explore Community
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="overflow-hidden rounded-sm aspect-[4/3]">
              <SafeImage
                src={SITE_IMAGES.communityCircleGather}
                alt="Diverse college students laughing and talking in a sunlit campus courtyard circle"
                className="w-full h-full object-cover reveal-image"
              />
            </div>
            <div className="overflow-hidden rounded-sm aspect-[21/9]">
              <SafeImage
                src={SITE_IMAGES.heroYouthMomentum}
                alt="Students connecting across collaborative rooms in warm natural light"
                className="w-full h-full object-cover reveal-image"
              />
            </div>
          </div>
        </div>

        {/* Preserved Integrated Ecosystem Tools index */}
        <div className="border-t border-[#D8D1C4] pt-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#0B162C]">
              Every existing InteractUp utility, clearly organized.
            </h3>
            <span className="text-xs text-[#5C6677]">Built-in demos &amp; official interactup.in tools</span>
          </div>

          <div className="border-t border-[#D8D1C4] divide-y divide-[#D8D1C4]">
            {ECOSYSTEM_TOOLS.slice(0, 7).map((tool) => {
              const row = (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 py-4 items-baseline">
                  <div className="md:col-span-4 font-display text-base font-semibold text-[#0B162C] group-hover:text-[#1D4ED8] transition-colors">
                    {tool.name}
                  </div>
                  <div className="md:col-span-5 text-xs sm:text-sm text-[#334155] leading-relaxed">
                    {tool.description}
                  </div>
                  <div className="md:col-span-3 md:text-right flex md:justify-end items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <span>{tool.ctaLabel}</span>
                    {tool.internal ? (
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </div>
                </div>
              );
              return tool.internal ? (
                <Link key={tool.id} to={tool.href} className="group block hover:bg-[#FAF8F4]/60 -mx-3 px-3 transition-colors">
                  {row}
                </Link>
              ) : (
                <a
                  key={tool.id}
                  href={tool.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block hover:bg-[#FAF8F4]/60 -mx-3 px-3 transition-colors"
                >
                  {row}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* SECTION 10 — FINAL DESTINATION & GENTLE LANDING STAGE                     */
/* ========================================================================= */
export function FinalDestinationSection({ isActive }: SectionProps) {
  return (
    <section
      id="section-finale"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#0B162C] text-[#FAF8F4] py-28 lg:py-36 overflow-hidden"
    >
      <div className="editorial-container relative z-[12] text-center flex flex-col items-center justify-center gap-7">
        <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-blue-300/90">
          Final Destination · Arrival Complete · Flight 001
        </p>
        <p className="font-[family-name:var(--font-serif-editorial)] italic text-lg sm:text-xl text-blue-200/90">
          One plane. Many destinations. One connected community.
        </p>
        <KineticHeading
          text="Your next journey starts here."
          triggered={isActive}
          className="font-display font-bold uppercase text-white text-[clamp(2.2rem,6vw,5.1rem)] leading-[0.95] tracking-[-0.04em] max-w-[14ch]"
        />
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
          Walk into your first free speaking room, test ideas on real briefs, launch a chapter on
          campus, or partner with InteractUp cohorts across cities.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#0B162C] bg-[#FAF8F4] hover:bg-white rounded-sm transition-colors whitespace-nowrap"
          >
            Explore InteractUp
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/community"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-white border border-white/30 hover:border-white rounded-sm transition-colors whitespace-nowrap"
          >
            Join the Community
          </Link>
        </div>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="mt-8 font-mono text-[11px] tracking-[0.12em] uppercase text-slate-400 hover:text-blue-300 transition-colors cursor-pointer"
        >
          ↑ Back to the sky
        </button>
      </div>
    </section>
  );
}
