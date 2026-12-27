import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { SITE_IMAGES, SITE_LINKS } from '../data/site';
import { ECOSYSTEM_TOOLS } from '../data/tools';

const STUDENT_PILLARS = [
  {
    index: '01',
    title: 'Build confidence & overcome stage fear',
    detail:
      'Start safely with zero pressure inside the 30-Second Speaker Booth, then step into moderated weekly fluency batches designed for beginners.',
    actionLabel: 'Open Speaker Booth',
    href: SITE_LINKS.speakerBooth,
    external: true,
  },
  {
    index: '02',
    title: 'Improve communication & debate craft',
    detail:
      'Rotate through Turncoat debates, extempore battles, JAM rounds, mock presses, and expressive Theatre Group storytelling collectives.',
    actionLabel: 'Explore speaking clubs',
    href: '/explore',
    external: false,
  },
  {
    index: '03',
    title: 'Participate in competitions & live projects',
    detail:
      'Move beyond textbook slides with case leagues, national speaking contests, and pan-India audit and research field tracks.',
    actionLabel: 'Try Field Lab Simulator',
    href: '/field-lab',
    external: false,
  },
  {
    index: '04',
    title: 'Discover career & hard-skill pathways',
    detail:
      'Access CV reviews, LinkedIn personal branding clinics, curated internships, and invite-only Mind Nutrients sessions on valuation and AI tools.',
    actionLabel: 'Browse opportunities',
    href: '/opportunities',
    external: false,
  },
  {
    index: '05',
    title: 'Join warm peer communities',
    detail:
      'Connect across Engineering, Medical, Law, Management, Commerce, Arts & Sciences through Connect Circle and InteractUp International monthly meets.',
    actionLabel: 'Join Official WhatsApp',
    href: SITE_LINKS.whatsappCommunity,
    external: true,
  },
  {
    index: '06',
    title: 'Explore entrepreneurship & builders',
    detail:
      'Sketch business models in Blueprint Syndicate, share venture outlines in the Start-Up Group, and submit requests for Co-Founder Matching.',
    actionLabel: 'Submit Match or Pitch Form',
    href: SITE_LINKS.formMatchOrPitch,
    external: true,
  },
];

export function StudentsPage() {
  return (
    <div className="bg-[#FAF8F4] min-h-[80vh]">
      {/* Hero */}
      <section className="py-16 lg:py-24 hairline-b">
        <div className="editorial-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-medium tracking-[0.04em] text-[#1D4ED8]">
              Pathway · For Students &amp; Young Professionals
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
              You do not have to be great to start.
            </h1>
            <p className="text-base text-[#334155] leading-relaxed max-w-lg">
              Built for students across every academic stream—from first-year undergraduates
              conquering microphone nerves to seniors preparing for interviews, live projects, and
              first ventures. Core speaking clubs and peer circles are 100% free.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <a
                href={SITE_LINKS.whatsappCommunity}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
              >
                Join Official WhatsApp
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm transition-colors"
              >
                Explore Opportunities
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-sm aspect-[4/3]">
              <SafeImage
                src={SITE_IMAGES.communityDebateStage}
                alt="Student speaking confidently during a debate round"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6 Pillars */}
      <section className="py-20 lg:py-24 hairline-b">
        <div className="editorial-container space-y-12">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
              How students grow across InteractUp.
            </h2>
            <p className="text-sm text-[#5C6677]">
              Pick the room that matches where you are right now.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {STUDENT_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="flex flex-col justify-between pb-7 border-b border-[#E2DDD3] space-y-5"
              >
                <div className="space-y-2.5">
                  <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                    {pillar.index}
                  </span>
                  <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#334155] leading-relaxed">{pillar.detail}</p>
                </div>

                {pillar.external ? (
                  <a
                    href={pillar.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                  >
                    {pillar.actionLabel}
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    to={pillar.href}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                  >
                    {pillar.actionLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Complete Tools Directory */}
      <section className="py-20 lg:py-24 bg-[#F3EFE8]">
        <div className="editorial-container space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#5C6677]">Student Toolkit</p>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-[#0F172A]">
              All 10 ecosystem features in one index.
            </h2>
          </div>

          <div className="divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
            {ECOSYSTEM_TOOLS.map((tool) => (
              <div
                key={tool.id}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline"
              >
                <div className="md:col-span-3">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-[#5C6677]">{tool.availability}</p>
                </div>
                <div className="md:col-span-6 text-sm text-[#334155] leading-relaxed">
                  {tool.description}
                  {tool.note && (
                    <span className="block text-xs text-[#5C6677] mt-1">{tool.note}</span>
                  )}
                </div>
                <div className="md:col-span-3 md:text-right">
                  {tool.internal ? (
                    <Link
                      to={tool.href}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                    >
                      {tool.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <a
                      href={tool.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                    >
                      {tool.ctaLabel}
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
