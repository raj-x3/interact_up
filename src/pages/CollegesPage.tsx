import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import {
  COLLEGE_BENEFITS,
  IMMERSION_INCLUSIONS,
  IMMERSION_PRICING,
  PEDAGOGICAL_STAGES,
} from '../data/colleges';
import { SITE_IMAGES, SITE_LINKS } from '../data/site';
import { SafeImage } from '../components/SafeImage';
import { EnquiryForm } from '../components/EnquiryForm';
import { calculateImmersionEstimate, formatINR } from '../utils/logic';

export function CollegesPage() {
  const [benefitIdx, setBenefitIdx] = useState(0);
  const [cohortSize, setCohortSize] = useState<number>(IMMERSION_PRICING.defaultStudents);
  const [durationDays, setDurationDays] = useState<number>(2);

  const estimate = useMemo(
    () => calculateImmersionEstimate(cohortSize, durationDays),
    [cohortSize, durationDays]
  );

  const activeBenefit = COLLEGE_BENEFITS[benefitIdx];

  return (
    <div className="bg-[#FAF8F4] min-h-[80vh]">
      {/* Hero */}
      <section className="py-16 lg:py-24 hairline-b">
        <div className="editorial-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-medium tracking-[0.04em] text-[#1D4ED8]">
              Pathway · For Colleges &amp; Universities
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
              Where academic theory meets real-world execution.
            </h1>
            <p className="text-base text-[#334155] leading-relaxed max-w-lg">
              Launch an official InteractUp College Chapter or partner for customizable multi-day
              University Immersion programmes in New Delhi—combining live market challenges,
              workshops, and structured behavioural observation.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <a
                href="#estimator"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
              >
                Estimate Cohort Investment
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href={SITE_LINKS.immersionPage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm transition-colors"
              >
                Official Immersion Page
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-sm aspect-[4/3]">
              <SafeImage
                src={SITE_IMAGES.universityImmersionDelhi}
                alt="University student cohort collaborating in a modern New Delhi seminar room"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Official Verified Summary Bar */}
      <section className="bg-[#F3EFE8] hairline-b py-8">
        <div className="editorial-container grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#5C6677]">Immersion Duration</p>
            <p className="font-display text-xl font-semibold text-[#0F172A] mt-0.5">
              2–7 Days (Flexible)
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C6677]">Minimum Cohort</p>
            <p className="font-display text-xl font-semibold text-[#0F172A] mt-0.5 tabular-nums">
              20+ Students
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C6677]">Flagship Location</p>
            <p className="font-display text-xl font-semibold text-[#0F172A] mt-0.5">
              New Delhi
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C6677]">Verified Starting Rate</p>
            <p className="font-display text-xl font-semibold text-[#1D4ED8] mt-0.5 tabular-nums">
              ₹3,000 / student / day
            </p>
          </div>
        </div>
      </section>

      {/* 7 Official College Chapter Benefits Carousel */}
      <section className="py-20 lg:py-24 hairline-b">
        <div className="editorial-container space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-medium text-[#5C6677]">Official College Chapters</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
                Seven partner chapter benefits.
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                aria-label="Previous chapter benefit"
                onClick={() =>
                  setBenefitIdx((prev) => (prev - 1 + COLLEGE_BENEFITS.length) % COLLEGE_BENEFITS.length)
                }
                className="w-10 h-10 inline-flex items-center justify-center border border-[#E2DDD3] hover:border-[#0F172A] rounded-sm cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs text-[#5C6677] tabular-nums w-10 text-center">
                {benefitIdx + 1} / {COLLEGE_BENEFITS.length}
              </span>
              <button
                type="button"
                aria-label="Next chapter benefit"
                onClick={() => setBenefitIdx((prev) => (prev + 1) % COLLEGE_BENEFITS.length)}
                className="w-10 h-10 inline-flex items-center justify-center border border-[#E2DDD3] hover:border-[#0F172A] rounded-sm cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 bg-[#F3EFE8] border border-[#E2DDD3] rounded-sm p-8 sm:p-10 space-y-4">
              <p className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                {activeBenefit.index} · {activeBenefit.kicker}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                {activeBenefit.title}
              </h3>
              <p className="text-base text-[#334155] leading-relaxed">{activeBenefit.detail}</p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COLLEGE_BENEFITS.map((b, i) => (
                <button
                  key={b.index}
                  type="button"
                  onClick={() => setBenefitIdx(i)}
                  className={`text-left px-4 py-3.5 rounded-sm border transition-colors cursor-pointer ${
                    i === benefitIdx
                      ? 'bg-white border-[#1D4ED8] text-[#0F172A]'
                      : 'bg-transparent border-[#E2DDD3] text-[#5C6677] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="font-mono text-xs text-[#1D4ED8] mr-2 tabular-nums">
                    {b.index}
                  </span>
                  <span className="text-sm font-medium">{b.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pedagogical Architecture */}
      <section className="py-20 lg:py-24 bg-[#0F172A] text-[#FAF8F4]">
        <div className="editorial-container space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium text-blue-300">
              Pedagogical Architecture · New Delhi Immersion
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-white">
              Designed for Deans, IQAC &amp; Placement Cells.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-white/15 pt-10">
            {PEDAGOGICAL_STAGES.map((stage) => (
              <div key={stage.step} className="space-y-3">
                <span className="font-mono text-xs text-blue-300 tabular-nums">{stage.step}</span>
                <h3 className="font-display text-xl font-semibold text-white">{stage.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{stage.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE UNIVERSITY IMMERSION COHORT ESTIMATOR */}
      <section id="estimator" className="py-20 lg:py-28 hairline-b bg-[#F3EFE8]">
        <div className="editorial-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6 space-y-8">
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#1D4ED8]">
                  Cohort Budget Estimator
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
                  Estimate your starting immersion investment.
                </h2>
                <p className="text-sm text-[#334155] leading-relaxed">
                  Calculated directly from InteractUp’s published starting rate of ₹3,000 per
                  student per day (minimum 20 students, extendable 2–7 days). Final institutional
                  quotes adjust for accommodation tier, custom workshops, and extended NCR visits.
                </p>
              </div>

              <div className="space-y-6 bg-white border border-[#E2DDD3] rounded-sm p-6 sm:p-8">
                <div className="space-y-3">
                  <div className="flex justify-between items-baseline">
                    <label
                      htmlFor="cohort-size-slider"
                      className="text-sm font-medium text-[#0F172A]"
                    >
                      Cohort Size
                    </label>
                    <span className="font-mono text-base font-semibold text-[#1D4ED8] tabular-nums">
                      {estimate.cohortSize} students
                    </span>
                  </div>
                  <input
                    id="cohort-size-slider"
                    type="range"
                    min={IMMERSION_PRICING.minStudents}
                    max={IMMERSION_PRICING.maxStudents}
                    step={5}
                    value={cohortSize}
                    onChange={(e) => setCohortSize(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8] cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-[#5C6677] tabular-nums">
                    <span>20 min</span>
                    <span>100</span>
                    <span>200 max</span>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-[#E2DDD3]">
                  <p className="text-sm font-medium text-[#0F172A]">
                    Immersion Duration (Extendable)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {IMMERSION_PRICING.durationOptions.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDurationDays(days)}
                        className={`px-4 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer tabular-nums ${
                          durationDays === days
                            ? 'bg-[#0F172A] text-white'
                            : 'bg-[#F3EFE8] text-[#334155] hover:bg-[#E2DDD3]'
                        }`}
                      >
                        {days} Days
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#E2DDD3]">
                  <div>
                    <p className="text-xs text-[#5C6677]">Starting rate per student</p>
                    <p
                      data-testid="estimator-per-student"
                      className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] tabular-nums mt-1"
                    >
                      {formatINR(estimate.perStudent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5C6677]">Estimated cohort total (starting)</p>
                    <p
                      data-testid="estimator-total"
                      className="font-display text-2xl sm:text-3xl font-semibold text-[#1D4ED8] tabular-nums mt-1"
                    >
                      {formatINR(estimate.totalCohort)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                All-Inclusive Programme Coverage
              </h3>
              <ul className="divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
                {IMMERSION_INCLUSIONS.map((inc) => (
                  <li key={inc} className="py-3.5 flex items-center gap-3 text-sm text-[#334155]">
                    <Check className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#5C6677] leading-relaxed">
                Source pricing verified from interactup.in/immersion.html (₹3,000/student/day
                starting rate). Travel to/from New Delhi and custom upgrades are confirmed during
                proposal tailoring.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Enquiry Form */}
      <section className="py-20 lg:py-24 bg-[#FAF8F4]">
        <div className="editorial-container max-w-4xl">
          <EnquiryForm
            idPrefix="college-enquiry"
            enquiryType="college"
            heading="Request a college chapter or immersion proposal."
            subheading="Share your cohort estimate and objectives to prepare a tailored brief for InteractUp’s institutional team."
            orgLabel="University / College Name"
            detailsPlaceholder="Tell us about your department, preferred month, or whether you want to start a campus chapter..."
            prefillCohortNote={`Estimated ${estimate.cohortSize} students × ${estimate.durationDays} days (starting ${formatINR(estimate.totalCohort)} at ₹3,000/student/day)`}
          />
        </div>
      </section>
    </div>
  );
}
