import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PROJECT_TRACKS } from '../data/fieldLab';
import { SITE_IMAGES } from '../data/site';
import { SafeImage } from '../components/SafeImage';
import { EnquiryForm } from '../components/EnquiryForm';

const METHODOLOGY_STEPS = [
  {
    index: '01',
    title: 'Scope & Brief Alignment',
    detail:
      'Define target cities, inspection checklists, research questions, or campus engagement milestones with your operations team.',
  },
  {
    index: '02',
    title: 'Cohort Briefing & Calibration',
    detail:
      'Trained multidisciplinary student observers receive structured protocols and sample scoring rubrics before going on ground.',
  },
  {
    index: '03',
    title: 'Pan-India Field Execution',
    detail:
      'On-ground visits across metropolitan and Tier-2/3 city hubs covering retail outlets, warehouses, offices, or college campuses.',
  },
  {
    index: '04',
    title: 'Verification & Structured Reporting',
    detail:
      'Consolidated checklists, exception logs, qualitative observations, and actionable recommendations delivered in a clear review pack.',
  },
];

export function CompaniesPage() {
  return (
    <div className="bg-[#FAF8F4] min-h-[80vh]">
      {/* Hero */}
      <section className="py-16 lg:py-24 hairline-b">
        <div className="editorial-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-medium tracking-[0.04em] text-[#1D4ED8]">
              Pathway · For Companies &amp; Brands
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
              Structured field execution across Indian cities.
            </h1>
            <p className="text-base text-[#334155] leading-relaxed max-w-lg">
              InteractUp mobilizes vetted multidisciplinary student cohorts for Mystery Audits,
              Fixed Asset Audits, Stock Audits, Market &amp; Youth Research, Campus Activations,
              and custom case competitions.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <a
                href="#corporate-enquiry"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
              >
                Discuss a Project Brief
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <Link
                to="/field-lab"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm transition-colors"
              >
                Preview Field Lab Demo
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-sm aspect-[4/3]">
              <SafeImage
                src={SITE_IMAGES.startupBuildersTable}
                alt="Team reviewing operational checklists and field plans around a studio table"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="py-20 lg:py-24 hairline-b">
        <div className="editorial-container space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium text-[#5C6677]">Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
              Six verified collaboration tracks.
            </h2>
            <p className="text-sm text-[#5C6677]">
              InteractUp does not publish fabricated client logos or unverified ROI metrics here.
              Case examples and engagement scope are shared directly during corporate discussions.
            </p>
          </div>

          <div className="divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
            {PROJECT_TRACKS.map((track, idx) => (
              <div
                key={track.id}
                className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                <div className="lg:col-span-4 space-y-1.5">
                  <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                    {track.title}
                  </h3>
                  <p className="text-xs text-[#5C6677]">{track.scope}</p>
                </div>
                <div className="lg:col-span-5 text-sm text-[#334155] leading-relaxed">
                  {track.summary}
                </div>
                <div className="lg:col-span-3 space-y-1.5 text-xs text-[#334155]">
                  {track.deliverables.map((d) => (
                    <p key={d}>· {d}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Methodology */}
      <section className="py-20 lg:py-24 bg-[#F3EFE8] hairline-b">
        <div className="editorial-container space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#5C6677]">Engagement Process</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
              How a field engagement runs.
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {METHODOLOGY_STEPS.map((s) => (
              <div key={s.index} className="space-y-2.5 pt-5 border-t border-[#0F172A]/20">
                <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">{s.index}</span>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">{s.title}</h3>
                <p className="text-sm text-[#334155] leading-relaxed">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Corporate Enquiry */}
      <section id="corporate-enquiry" className="py-20 lg:py-24 bg-[#FAF8F4]">
        <div className="editorial-container max-w-4xl">
          <EnquiryForm
            idPrefix="corporate-enquiry"
            enquiryType="corporate"
            heading="Start a corporate collaboration enquiry."
            subheading="Share your audit, research, or campus activation brief to connect directly with the InteractUp team."
            orgLabel="Company / Brand Name"
            detailsPlaceholder="Specify cities, track (Mystery Audit, Stock Audit, Research, Campus Activation), and tentative scope..."
          />
        </div>
      </section>
    </div>
  );
}
