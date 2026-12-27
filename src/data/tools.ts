import { SITE_LINKS } from './site';

export interface EcosystemTool {
  id: string;
  name: string;
  category: string;
  description: string;
  availability: 'External Official Tool' | 'Built-in Here' | 'Official Registry';
  ctaLabel: string;
  href: string;
  internal?: boolean;
  note?: string;
}

export const ECOSYSTEM_TOOLS: EcosystemTool[] = [
  {
    id: 'speaker-booth',
    name: '30-Second Speaker Booth',
    category: 'Speaking Practice',
    description:
      'Receive a spontaneous impromptu topic, record 30 seconds directly in your browser, and see vocal waveform, pacing, and filler-word diagnostics.',
    availability: 'External Official Tool',
    ctaLabel: 'Launch Speaker Booth',
    href: SITE_LINKS.speakerBooth,
  },
  {
    id: 'field-lab-mystery',
    name: 'Field Lab: Mystery Audit',
    category: 'Hands-On Simulation',
    description:
      'Interactive 5-stage fictional retail audit simulator covering briefing, spatial observation, checklist scoring, live analysis, and PDF report export.',
    availability: 'Built-in Here',
    ctaLabel: 'Open Field Lab',
    href: '/field-lab',
    internal: true,
  },
  {
    id: 'immersion-estimator',
    name: 'University Immersion Estimator',
    category: 'Institutional Planning',
    description:
      'Calculate starting cohort investment using verified New Delhi immersion pricing (₹3,000/student/day, 20+ cohort size, 2–7 days).',
    availability: 'Built-in Here',
    ctaLabel: 'Open Estimator',
    href: '/colleges#estimator',
    internal: true,
  },
  {
    id: 'find-circle',
    name: 'Find Your Perfect Circle',
    category: 'Community Matching',
    description:
      'Discover peer circles aligned with your communication goals, academic stream, and networking interests inside the main InteractUp platform.',
    availability: 'External Official Tool',
    ctaLabel: 'Open Circle Match',
    href: `${SITE_LINKS.officialSite}#matchmaker`,
  },
  {
    id: 'startup-launchpad',
    name: 'Startup Launchpad',
    category: 'Entrepreneurship',
    description:
      'Access InteractUp’s builder showcase, MVP validation pathways, and early venture resources from Blueprint Syndicate and Start-Up Group.',
    availability: 'External Official Tool',
    ctaLabel: 'Visit Launchpad',
    href: `${SITE_LINKS.officialSite}#startup`,
  },
  {
    id: 'cofounder-matching',
    name: 'Co-Founder Matching',
    category: 'Entrepreneurship',
    description:
      'Submit your startup idea outline and operational skill gaps via InteractUp’s official intake form to connect with complementary peers.',
    availability: 'External Official Tool',
    ctaLabel: 'Submit Match Form',
    href: SITE_LINKS.formMatchOrPitch,
  },
  {
    id: 'mind-nutrients',
    name: 'Mind Nutrients',
    category: 'Hard Skills & Strategy',
    description:
      'Invite-only peer learning hub covering financial valuations, practical AI tools, business strategy, and analytical thinking.',
    availability: 'External Official Tool',
    ctaLabel: 'Explore Mind Nutrients',
    href: `${SITE_LINKS.officialSite}#nutrients`,
  },
  {
    id: 'streak-rewards',
    name: 'Streak Rewards & Arena',
    category: 'Consistency',
    description:
      'Track community speaking streaks, 1v1 challenges, and conquest rankings directly on the official InteractUp Streak Arena.',
    availability: 'External Official Tool',
    ctaLabel: 'Open Streak Arena',
    href: `${SITE_LINKS.officialSite}#streak`,
  },
  {
    id: 'certificate-verification',
    name: 'Certificate Verification',
    category: 'Recruiter & HR Trust',
    description:
      'Verify official InteractUp certificates by unique ID (format e.g. IU-CERT-2026-0001). Live database lookups run exclusively on the official portal.',
    availability: 'Official Registry',
    ctaLabel: 'Verify on Official Site',
    href: `${SITE_LINKS.officialSite}#streak`,
    note: 'Requires official registry access; no mock lookup results are generated here.',
  },
  {
    id: 'linkedin-post-generator',
    name: 'LinkedIn Post Generator',
    category: 'Personal Branding',
    description:
      'Part of InteractUp’s personal branding toolkit helping students articulate projects and speaking growth clearly on LinkedIn.',
    availability: 'External Official Tool',
    ctaLabel: 'Visit Official Platform',
    href: SITE_LINKS.officialSite,
  },
];
