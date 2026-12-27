import { SITE_LINKS } from './site';

export type InitiativeCategory =
  | 'all'
  | 'communication'
  | 'career'
  | 'entrepreneurship'
  | 'live-projects'
  | 'networking'
  | 'wellness-global';

export interface Initiative {
  id: string;
  title: string;
  kicker: string;
  category: Exclude<InitiativeCategory, 'all'>;
  categoryLabel: string;
  summary: string;
  description: string;
  audience: string[];
  benefits: string[];
  format: string;
  access: string;
  ctaLabel: string;
  ctaUrl: string;
  internalRoute?: string;
}

export const INITIATIVE_CATEGORIES: { id: InitiativeCategory; label: string }[] = [
  { id: 'all', label: 'All Initiatives' },
  { id: 'communication', label: 'Communication & Speaking' },
  { id: 'career', label: 'Career Development' },
  { id: 'entrepreneurship', label: 'Entrepreneurship & Startups' },
  { id: 'live-projects', label: 'Live Projects' },
  { id: 'networking', label: 'Networking & Community' },
  { id: 'wellness-global', label: 'Wellness & Global Exposure' },
];

export const INITIATIVES: Initiative[] = [
  {
    id: 'core-student-community',
    title: 'Core Student Community',
    kicker: 'Mock Interviews & Contests',
    category: 'communication',
    categoryLabel: 'Communication & Speaking',
    summary:
      'Mock interviews, national speaking competitions, and peer learning across every academic stream to build real-world confidence.',
    description:
      'The foundational hub of InteractUp brings together students from Engineering, Medical, Law, Management, Commerce, Arts & Sciences. Members practice structured speaking, prepare for interviews alongside peers, and compete in open speaking contests without membership fees.',
    audience: ['Students', 'First-time speakers', 'All academic streams'],
    benefits: [
      'Weekly mock interview rounds and structured peer critiques',
      'Access to national speaking competitions and case contests',
      'Cross-disciplinary exposure outside a single campus silo',
    ],
    format: 'Online & Campus Chapters',
    access: '100% Free to join',
    ctaLabel: 'Join Official WhatsApp',
    ctaUrl: SITE_LINKS.whatsappCommunity,
  },
  {
    id: 'fluency-weekend-sessions',
    title: 'Fluency & Weekend Sessions',
    kicker: 'Soft & Interpersonal Skills',
    category: 'communication',
    categoryLabel: 'Communication & Speaking',
    summary:
      'Weekly certified fluency batches, impromptu debates, Turncoat rounds, and interpersonal skill circles designed to overcome stage fear.',
    description:
      'Structured weekend speaking environments give beginners and returning members a low-stakes stage to speak spontaneously. Formats rotate through extempore battles, Turncoat debates, JAM sessions, and conversational confidence drills.',
    audience: ['Students', 'Young professionals', 'Beginners'],
    benefits: [
      'Zero-cost weekly fluency batches hosted regularly',
      'Progressive exposure from 30-second prompts to formal debates',
      'Supportive moderation focused on clarity over perfection',
    ],
    format: 'Live Online Sessions',
    access: '100% Free',
    ctaLabel: 'Open 30-Second Speaker Booth',
    ctaUrl: SITE_LINKS.speakerBooth,
  },
  {
    id: 'inspiretalk-leadership',
    title: 'InspireTalk (Leadership)',
    kicker: 'Leaders & Founders',
    category: 'communication',
    categoryLabel: 'Communication & Speaking',
    summary:
      'Exclusive speaker sessions where industry leaders, VPs, and founders share candid execution playbooks and career lessons.',
    description:
      'InspireTalk curates candid conversations with practitioners who share how decisions actually get made inside organizations, product teams, and early ventures—moving past generic motivational speeches into practical Q&A.',
    audience: ['Students', 'Working professionals', 'Aspiring leaders'],
    benefits: [
      'Direct Q&A with founders, VPs, and domain leaders',
      'Unfiltered career transition stories and execution lessons',
      'Opportunities to practice moderation and interviewing live',
    ],
    format: 'Live Interactive Talks',
    access: 'Community announcements via official channels',
    ctaLabel: 'Follow on LinkedIn',
    ctaUrl: SITE_LINKS.linkedin,
  },
  {
    id: 'theatre-group',
    title: 'Theatre Group',
    kicker: 'Stage Acting & Expression',
    category: 'communication',
    categoryLabel: 'Communication & Speaking',
    summary:
      'Expressive stage acting, storytelling, and scriptwriting collectives that build vocal projection and natural stage presence.',
    description:
      'Public speaking goes beyond words. The Theatre Group trains body language, pacing, emotional range, and narrative structure through improv exercises, collaborative scriptwriting, and expressive stage showcases.',
    audience: ['Students', 'Storytellers', 'Performers'],
    benefits: [
      'Vocal projection, breath control, and stage presence practice',
      'Collaborative scriptwriting and live dramatic reading',
      'Creative community for expressive communication beyond debates',
    ],
    format: 'Online & Local Circles',
    access: 'Open to InteractUp members',
    ctaLabel: 'Join Community Group',
    ctaUrl: SITE_LINKS.whatsappSecondary,
  },
  {
    id: 'mind-nutrients',
    title: 'Mind Nutrients',
    kicker: 'Valuations, AI & Strategy',
    category: 'career',
    categoryLabel: 'Career Development',
    summary:
      'Invite-only peer sessions teaching hard skills including financial valuations, latest AI updates, AI tools, and practical business strategy.',
    description:
      'Created as an intellectual peer hub, Mind Nutrients convenes focused cohorts where members teach and break down applied hard skills—from financial modeling and valuation frameworks to modern AI workflows and strategic analysis.',
    audience: ['High-intent learners', 'Students', 'Working professionals'],
    benefits: [
      'Focused peer-led deep dives into financial valuation and strategy',
      'Curated briefings on latest AI tools and applied workflows',
      'Small-cohort accountability built for substantive discussions',
    ],
    format: 'Invite-Only Peer Cohorts',
    access: 'Application / Invite allocation on official site',
    ctaLabel: 'Explore on InteractUp',
    ctaUrl: `${SITE_LINKS.officialSite}#nutrients`,
  },
  {
    id: 'linkedin-personal-branding',
    title: 'LinkedIn Personal Branding',
    kicker: 'Profile & Audience Growth',
    category: 'career',
    categoryLabel: 'Career Development',
    summary:
      'Structured profile optimization, organic LinkedIn reach growth, CV reviews, and collaborative professional visibility.',
    description:
      'Helps students and professionals turn their projects, speaking milestones, and insights into clear public credibility. Includes CV review clinics, writing structure frameworks, and supportive peer feedback on professional positioning.',
    audience: ['Job seekers', 'Students', 'Early-career professionals'],
    benefits: [
      'Actionable CV and LinkedIn profile positioning feedback',
      'Guidance on writing clear, non-generic reflections on real work',
      'Collaborative professional visibility across industry circles',
    ],
    format: 'Peer Clinics & Guides',
    access: 'Included in InteractUp ecosystem',
    ctaLabel: 'Connect on LinkedIn',
    ctaUrl: SITE_LINKS.linkedin,
  },
  {
    id: 'blueprint-syndicate',
    title: 'Blueprint Syndicate',
    kicker: 'Build & Test New Ideas',
    category: 'entrepreneurship',
    categoryLabel: 'Entrepreneurship & Startups',
    summary:
      'Collaborative innovation syndicate where builders design business models, prototype concepts, and test new ideas live.',
    description:
      'A hands-on testing ground for early-stage thinkers who want to move past pitch-deck slides. Members examine customer problems, sketch lean business models, run quick MVP validations, and receive candid peer critique.',
    audience: ['Student builders', 'Aspiring founders', 'Problem solvers'],
    benefits: [
      'Rapid business model critique and hypothesis testing',
      'Safe weekend showcases to validate early mockups and outlines',
      'Cross-functional collaboration across tech, design, and business',
    ],
    format: 'Builder Sprints & Showcases',
    access: 'Apply via official pitch & match form',
    ctaLabel: 'Submit Concept Outline',
    ctaUrl: SITE_LINKS.formMatchOrPitch,
  },
  {
    id: 'start-up-group',
    title: 'Start-Up Group',
    kicker: 'Funding Expos & Summits',
    category: 'entrepreneurship',
    categoryLabel: 'Entrepreneurship & Startups',
    summary:
      'Founder ecosystem connecting early-stage startups with funding expos, venture capital pathways, pitch arenas, and business exposure.',
    description:
      'Supports early builders with ecosystem access, pitch arenas, co-founder matching pathways, and candid peer review. Founders share operational needs to discover complementary teammates across engineering, law, design, medicine, and business.',
    audience: ['Early-stage founders', 'Co-founders', 'Startup operators'],
    benefits: [
      'Pathways to pitch arenas, startup summits, and funding expos',
      'Co-Founder Matching submission portal for complementary skills',
      'Practical peer accountability among young builders',
    ],
    format: 'Online Portal & Live Pitch Arenas',
    access: 'Open application via official form',
    ctaLabel: 'Open Co-Founder / Pitch Form',
    ctaUrl: SITE_LINKS.formMatchOrPitch,
  },
  {
    id: 'live-projects',
    title: 'Live Projects',
    kicker: 'Audits, Research & Corporate',
    category: 'live-projects',
    categoryLabel: 'Live Projects',
    summary:
      'Multi-city industry assignments including stock audits, mystery & fixed asset audits, market research, and direct corporate collaborations.',
    description:
      'Bridging academic theory with on-ground corporate execution, trained student cohorts across cities carry out structured field work: Mystery Audits, Fixed Asset Audits, Stock Audits, Pan-India Market & Youth Research, and Campus Activation drives.',
    audience: ['Students', 'Campus cohorts', 'Corporate partners'],
    benefits: [
      'Structured real-world execution experience across Indian cities',
      'Clear checklists, field observation discipline, and reporting rigor',
      'Interactive Mystery Audit simulation available in Field Lab',
    ],
    format: 'On-Ground Pan-India & Hybrid',
    access: 'Enquire or test inside Field Lab',
    ctaLabel: 'Try Field Lab Simulator',
    ctaUrl: '/field-lab',
    internalRoute: '/field-lab',
  },
  {
    id: 'interactup-professionals',
    title: 'InteractUp Professionals',
    kicker: 'Networking & Career Moves',
    category: 'networking',
    categoryLabel: 'Networking & Community',
    summary:
      'Cross-industry networking meetups where working professionals and leaders share job opportunities, referrals, transitions, and insights.',
    description:
      'Extends the ecosystem beyond college years with domain-specific circles spanning Engineering, Medical, Law, Management, Finance & Tech, plus a Saving & Investment Community and online/offline professional meetups.',
    audience: ['Working professionals', 'Graduates', 'Domain specialists'],
    benefits: [
      'Domain-specific peer circles across major industries',
      'Peer-shared opportunities, referrals, and career transition insights',
      'Online & offline meetups plus Saving & Investment discussions',
    ],
    format: 'Online & Offline Meetups',
    access: 'Join via official WhatsApp & LinkedIn',
    ctaLabel: 'Join Community',
    ctaUrl: SITE_LINKS.whatsappCommunity,
  },
  {
    id: 'interactup-social',
    title: 'InteractUp Social',
    kicker: 'Schools & Community Care',
    category: 'networking',
    categoryLabel: 'Networking & Community',
    summary:
      'Grassroots social welfare drives across schools and local communities delivering education support and civic impact.',
    description:
      'Mobilizes student chapters and local volunteers for hands-on civic initiatives—bringing learning resources, mentorship conversations, and community care directly to schools and neighborhoods.',
    audience: ['Students', 'Campus chapters', 'Volunteers'],
    benefits: [
      'Direct grassroots volunteering with visible local purpose',
      'Opportunity to coordinate school outreach and education drives',
      'Teamwork across campus volunteers and community leads',
    ],
    format: 'On-Ground Community Drives',
    access: 'Coordinated via official announcements',
    ctaLabel: 'Contact Community Team',
    ctaUrl: SITE_LINKS.whatsappDirect,
  },
  {
    id: 'connect-circle',
    title: 'Connect Circle',
    kicker: 'Friendships & Wellbeing',
    category: 'wellness-global',
    categoryLabel: 'Wellness & Global Exposure',
    summary:
      'Warm, supportive peer circles where strangers become real friends—helping members beat stress, isolation, and loneliness.',
    description:
      'Not every conversation has to be a pitch or a resume line. Connect Circle exists for authentic human warmth, offering welcoming small-group rooms where students and young adults build genuine friendships and recharge.',
    audience: ['Students', 'Remote learners', 'Young professionals'],
    benefits: [
      'Low-pressure, warm conversations designed for real connection',
      'Supportive environment addressing academic and career isolation',
      'Safe space to meet thoughtful peers from other cities and streams',
    ],
    format: 'Small-Group Peer Circles',
    access: '100% Free to participate',
    ctaLabel: 'Join Official Circle',
    ctaUrl: SITE_LINKS.whatsappCommunity,
  },
  {
    id: 'interactup-international',
    title: 'InteractUp International',
    kicker: 'Global Delegates & Summits',
    category: 'wellness-global',
    categoryLabel: 'Wellness & Global Exposure',
    summary:
      'Monthly international youth conferences uniting delegates across countries for global dialogue, summits, and cross-border exchanges.',
    description:
      'Connects Indian student chapters and independent members with global peers through monthly online international meets, cross-border dialogue formats, and structured youth summit pathways.',
    audience: ['Global youth', 'Campus delegates', 'Cross-cultural learners'],
    benefits: [
      'Monthly online international youth conferences and dialogue rounds',
      'Cross-cultural communication practice across time zones',
      'Selected delegation pathways for partner college chapters',
    ],
    format: 'Online Global Meets & Summits',
    access: 'Open global participation via official channels',
    ctaLabel: 'Follow Global Updates',
    ctaUrl: SITE_LINKS.instagram,
  },
];
