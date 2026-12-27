import { ArrowUpRight } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { SITE_IMAGES, SITE_LINKS } from '../data/site';

const COMMUNITY_MOMENTS = [
  {
    image: SITE_IMAGES.communityDebateStage,
    kicker: 'Public Speaking & Debates',
    title: 'Turncoat rounds, extempore battles & stage expression',
    caption:
      'Weekly fluency batches and moderated debates designed so beginners speak comfortably alongside returning speakers.',
  },
  {
    image: SITE_IMAGES.communityCircleGather,
    kicker: 'Connect Circle',
    title: 'Warm peer rooms built for real friendships',
    caption:
      'Beyond career pressure, Connect Circle gathers diverse students and young professionals to ease loneliness and share honest conversations.',
  },
  {
    image: SITE_IMAGES.universityImmersionDelhi,
    kicker: 'Workshops & Immersions',
    title: 'Multi-day cohorts & live market challenges',
    caption:
      'Hands-on learning sessions blending team strategy, behavioural observation, and cross-campus collaboration.',
  },
  {
    image: SITE_IMAGES.startupBuildersTable,
    kicker: 'Builders & Mind Nutrients',
    title: 'Peer teaching on valuations, AI tools & venture concepts',
    caption:
      'Small high-intent groups inside Blueprint Syndicate and Mind Nutrients collaborating across disciplines.',
  },
];

const OFFICIAL_CHANNELS = [
  {
    title: 'Official WhatsApp Community',
    detail: 'Primary stream for weekly fluency batches, speaking rooms, and peer updates.',
    ctaLabel: 'Join WhatsApp',
    href: SITE_LINKS.whatsappCommunity,
  },
  {
    title: 'InteractUp on LinkedIn',
    detail: 'Announcements, InspireTalk highlights, campus partnerships, and professional updates.',
    ctaLabel: 'Follow LinkedIn',
    href: SITE_LINKS.linkedin,
  },
  {
    title: 'InteractUp on Instagram',
    detail: 'Visual highlights, event reels, global meet updates, and community spotlights.',
    ctaLabel: 'Follow Instagram',
    href: SITE_LINKS.instagram,
  },
  {
    title: 'Official Portal & Announcements',
    detail: 'Event Gallery, Streak Arena, Certificate Verification, and live notices.',
    ctaLabel: 'Open interactup.in',
    href: `${SITE_LINKS.officialSite}#announcements`,
  },
];

export function CommunityPage() {
  return (
    <div className="bg-[#FAF8F4] min-h-[80vh]">
      {/* Editorial Header */}
      <section className="py-16 lg:py-24 hairline-b">
        <div className="editorial-container max-w-4xl space-y-5">
          <p className="text-xs font-medium tracking-[0.04em] text-[#1D4ED8]">
            Community · Culture &amp; Gathering
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.03em] leading-[1.02] text-[#0F172A]">
            A network shaped by honest conversations and shared effort.
          </h1>
          <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-2xl">
            InteractUp connects students across Engineering, Medical, Law, Management, Commerce,
            Arts &amp; Sciences with working professionals, founders, and international youth
            delegates—without membership barriers for core clubs.
          </p>
        </div>
      </section>

      {/* Editorial Photography Grid */}
      <section className="py-20 lg:py-24 hairline-b">
        <div className="editorial-container grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-14">
          {COMMUNITY_MOMENTS.map((moment, idx) => (
            <figure key={moment.title} className="space-y-4">
              <div className="overflow-hidden rounded-sm aspect-[4/3] bg-[#E2DDD3]">
                <SafeImage
                  src={moment.image}
                  alt={moment.title}
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="space-y-1.5">
                <p className="text-xs text-[#5C6677]">
                  Fig. 0{idx + 1} · {moment.kicker}
                </p>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                  {moment.title}
                </h2>
                <p className="text-sm text-[#334155] leading-relaxed max-w-lg">
                  {moment.caption}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Editorial Pull Quote */}
      <section className="py-20 bg-[#F3EFE8] hairline-b">
        <div className="editorial-container max-w-3xl text-center space-y-4">
          <p className="font-display text-2xl sm:text-4xl font-medium tracking-[-0.025em] leading-[1.2] text-[#0F172A]">
            “You don’t have to be great to start, but you have to start to be great.”
          </p>
          <p className="text-xs text-[#5C6677]">Core ethos published on interactup.in</p>
        </div>
      </section>

      {/* Verified Community Channels */}
      <section className="py-20 lg:py-24">
        <div className="editorial-container space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#5C6677]">Official Channels</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]">
              Stay connected with verified announcements.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-[#E2DDD3] pt-8">
            {OFFICIAL_CHANNELS.map((ch) => (
              <a
                key={ch.title}
                href={ch.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between gap-6 pb-6 border-b border-[#E2DDD3] hover:border-[#1D4ED8] transition-colors"
              >
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {ch.title}
                  </h3>
                  <p className="text-sm text-[#334155] leading-relaxed">{ch.detail}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                  {ch.ctaLabel}
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
