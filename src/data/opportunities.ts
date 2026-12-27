import { SITE_LINKS } from './site';

export type OpportunityType =
  | 'all'
  | 'Competition'
  | 'Event'
  | 'Live Project'
  | 'Internship & Freelance'
  | 'Workshop'
  | 'Community Activity';

export type OpportunityStatus = 'all' | 'Ongoing' | 'Enquiry Open' | 'Past Track' | 'Check Official';
export type OpportunityMode = 'all' | 'Online' | 'On-Ground' | 'Hybrid';
export type OpportunityAudience = 'all' | 'Students' | 'Colleges' | 'Professionals' | 'Founders';

export interface Opportunity {
  organization?: string;
  skills?: string;
  deadline?: string;
  image?: string;
  id: string;
  title: string;
  type: Exclude<OpportunityType, 'all'>;
  category: string;
  audience: Exclude<OpportunityAudience, 'all'>[];
  mode: Exclude<OpportunityMode, 'all'>;
  locationLabel: string;
  status: Exclude<OpportunityStatus, 'all'>;
  deadlineLabel: string;
  eligibility: string;
  description: string;
  actionLabel: string;
  actionUrl: string;
  isInternal?: boolean;
}

export const OPPORTUNITY_TYPES: OpportunityType[] = [
  'all',
  'Competition',
  'Event',
  'Live Project',
  'Internship & Freelance',
  'Workshop',
  'Community Activity',
];

/**
 * Strictly verified opportunities, recurring tracks, and official pathways
 * pulled from https://interactup.in/ and https://interactup.in/immersion.html.
 * No fabricated deadlines, prize pools, or fake open cohort dates.
 */
export const OPPORTUNITIES: Opportunity[] = [
  {
    id: 'opp-speaker-booth',
    title: '30-Second Speaker Booth Challenge',
    type: 'Workshop',
    category: 'Communication & Speaking',
    audience: ['Students', 'Professionals', 'Founders'],
    mode: 'Online',
    locationLabel: 'Browser-based · Global',
    status: 'Ongoing',
    deadlineLabel: 'Rolling · No deadline',
    eligibility: 'Open to anyone with a microphone and browser.',
    description:
      'Pick a spontaneous impromptu prompt, speak for 30 seconds, and receive live visual feedback on vocal pacing, filler words, and confidence diagnostics.',
    actionLabel: 'Open Speaker Booth',
    actionUrl: SITE_LINKS.speakerBooth,
  },
  {
    id: 'opp-fluency-batches',
    title: 'Weekly Certified Fluency & Debate Batches',
    type: 'Community Activity',
    category: 'Communication & Speaking',
    audience: ['Students', 'Professionals'],
    mode: 'Online',
    locationLabel: 'Online · Global time zones',
    status: 'Ongoing',
    deadlineLabel: 'Schedule shared in official WhatsApp',
    eligibility: 'Open across Engineering, Medical, Law, Management, Commerce, Arts & Sciences.',
    description:
      'Zero-cost weekly speaking circles covering Turncoat debates, extempore battles, JAM rounds, and structured interpersonal communication drills.',
    actionLabel: 'Join Official WhatsApp',
    actionUrl: SITE_LINKS.whatsappCommunity,
  },
  {
    id: 'opp-international-meets',
    title: 'InteractUp International Monthly Youth Meets',
    type: 'Event',
    category: 'Wellness & Global Exposure',
    audience: ['Students', 'Colleges', 'Professionals'],
    mode: 'Online',
    locationLabel: 'Online · Cross-border delegates',
    status: 'Ongoing',
    deadlineLabel: 'Monthly schedule on official channels',
    eligibility: 'Open to global youth and selected campus chapter delegates.',
    description:
      'Monthly international youth conferences uniting delegates from multiple countries for global dialogue, thematic discussions, and cross-cultural collaboration.',
    actionLabel: 'Check Official Announcements',
    actionUrl: `${SITE_LINKS.officialSite}#announcements`,
  },
  {
    id: 'opp-mystery-audit',
    title: 'Mystery Audit — Live Project Track & Field Lab',
    type: 'Live Project',
    category: 'Live Projects',
    audience: ['Students', 'Colleges'],
    mode: 'On-Ground',
    locationLabel: 'Pan-India (Delhi NCR, Mumbai, Bengaluru, Pune, Kolkata & Tier-2/3)',
    status: 'Past Track',
    deadlineLabel: 'Live cohorts announced directly · Simulator open now',
    eligibility: 'Trained student & campus observers across multidisciplinary streams.',
    description:
      'On-ground customer experience evaluations, branch service-quality checks, and compliance reporting. Preview the workflow interactively inside the Field Lab Mystery Audit simulation.',
    actionLabel: 'Try Simulation in Field Lab',
    actionUrl: '/field-lab',
    isInternal: true,
  },
  {
    id: 'opp-fixed-asset-audit',
    title: 'Fixed Asset Audit — Physical Verification Track',
    type: 'Live Project',
    category: 'Live Projects',
    audience: ['Students', 'Colleges'],
    mode: 'On-Ground',
    locationLabel: 'Pan-India Multi-City',
    status: 'Past Track',
    deadlineLabel: 'Enquire for upcoming corporate assignments',
    eligibility: 'Vetted multidisciplinary student cohorts across partner campuses.',
    description:
      'Structured on-site physical asset verification, barcode/tag checking, and location reconciliation executed for corporate audit engagements.',
    actionLabel: 'Enquire via WhatsApp',
    actionUrl: SITE_LINKS.whatsappDirect,
  },
  {
    id: 'opp-stock-audit',
    title: 'Stock Audit — Retail & Warehouse Inventory Track',
    type: 'Live Project',
    category: 'Live Projects',
    audience: ['Students', 'Colleges'],
    mode: 'On-Ground',
    locationLabel: 'Pan-India Multi-City',
    status: 'Past Track',
    deadlineLabel: 'Enquire for upcoming cycles',
    eligibility: 'Students comfortable with disciplined field count and reconciliation sheets.',
    description:
      'Physical inventory verification across retail stores and warehouses, capturing count accuracy, variance logs, and structured reporting.',
    actionLabel: 'View Track in Field Lab',
    actionUrl: '/field-lab',
    isInternal: true,
  },
  {
    id: 'opp-market-research',
    title: 'Pan-India Market & Youth Research Track',
    type: 'Live Project',
    category: 'Live Projects',
    audience: ['Students', 'Colleges'],
    mode: 'Hybrid',
    locationLabel: '45+ Campus & City Hubs',
    status: 'Enquiry Open',
    deadlineLabel: 'Project-based · Check official updates',
    eligibility: 'Students across branches interested in primary research and youth insights.',
    description:
      'Primary field surveys, retail checks, and youth consumer insight collection across metropolitan and Tier-2/3 Indian markets.',
    actionLabel: 'Explore Live Projects',
    actionUrl: '/companies',
    isInternal: true,
  },
  {
    id: 'opp-campus-competitions',
    title: 'National Competitions & Case Leagues',
    type: 'Competition',
    category: 'Communication & Speaking',
    audience: ['Students', 'Colleges'],
    mode: 'Hybrid',
    locationLabel: 'Online & Partner Campuses',
    status: 'Check Official',
    deadlineLabel: 'Individual competition dates posted on official portal',
    eligibility: 'Students across academic streams; specific rules vary per event.',
    description:
      'Structured speaking battles, case leagues, AdMack campaigns, business pitch arenas, and managed competitions designed for leadership and practical execution.',
    actionLabel: 'View Official Competitions',
    actionUrl: SITE_LINKS.officialSite,
  },
  {
    id: 'opp-university-immersion',
    title: 'University Immersion Programme — New Delhi Edition',
    type: 'Workshop',
    category: 'Career Development',
    audience: ['Colleges', 'Students'],
    mode: 'On-Ground',
    locationLabel: 'New Delhi (2–7 Days, Flexible)',
    status: 'Enquiry Open',
    deadlineLabel: 'Custom institutional cohort dates',
    eligibility: 'University/college cohorts of 20+ students.',
    description:
      'All-inclusive institutional immersion starting from ₹3,000/student/day featuring the Real Delhi Market Challenge, mind games, workshops, 360° behavioral tracking, and city exposure.',
    actionLabel: 'Estimate Cohort Investment',
    actionUrl: '/colleges',
    isInternal: true,
  },
  {
    id: 'opp-internships-freelance',
    title: 'Curated Internships & Freelancing Pathways',
    type: 'Internship & Freelance',
    category: 'Career Development',
    audience: ['Students', 'Professionals'],
    mode: 'Hybrid',
    locationLabel: 'Remote & Multi-City',
    status: 'Check Official',
    deadlineLabel: 'Shared rolling with active members & chapters',
    eligibility: 'Active community members and partner campus chapter students.',
    description:
      'InteractUp shares curated internship openings, freelancing pathways, and campus-aligned project roles directly inside its student and chapter communities.',
    actionLabel: 'Join Official Channel',
    actionUrl: SITE_LINKS.whatsappCommunity,
  },
  {
    id: 'opp-cofounder-matching',
    title: 'Co-Founder Matching & Pitch Deck Submission',
    type: 'Community Activity',
    category: 'Entrepreneurship & Startups',
    audience: ['Founders', 'Students', 'Professionals'],
    mode: 'Online',
    locationLabel: 'Online Portal',
    status: 'Ongoing',
    deadlineLabel: 'Rolling submissions',
    eligibility: 'Builders with a startup idea outline or complementary operating skills.',
    description:
      'Submit your early venture outline and required operational skills to discover complementary peers across engineering, medicine, law, design, and business.',
    actionLabel: 'Open Official Form',
    actionUrl: SITE_LINKS.formMatchOrPitch,
  },
  {
    id: 'opp-mind-nutrients',
    title: 'Mind Nutrients Invite-Only Peer Batches',
    type: 'Workshop',
    category: 'Career Development',
    audience: ['Students', 'Professionals'],
    mode: 'Online',
    locationLabel: 'Online · Small Cohort',
    status: 'Enquiry Open',
    deadlineLabel: 'Invite allocation rolling',
    eligibility: 'Invite-only peer learners interested in valuations, AI workflows, and strategy.',
    description:
      'Deep-dive peer intellectual hub covering hard skills—financial valuation basics, applied AI updates, practical tools, and structured business strategy.',
    actionLabel: 'Apply on Official Site',
    actionUrl: `${SITE_LINKS.officialSite}#nutrients`,
  },
  {
    id: 'opp-connect-circle',
    title: 'Connect Circle Peer Friendship Rooms',
    type: 'Community Activity',
    category: 'Wellness & Global Exposure',
    audience: ['Students', 'Professionals'],
    mode: 'Online',
    locationLabel: 'Online · Pan-India & Global',
    status: 'Ongoing',
    deadlineLabel: 'Rolling weekly circles',
    eligibility: 'Anyone seeking genuine, supportive peer conversations.',
    description:
      'Welcoming peer circles designed to ease isolation, stress, and loneliness through authentic human conversation beyond resumes and rankings.',
    actionLabel: 'Join Connect Circle',
    actionUrl: SITE_LINKS.whatsappCommunity,
  },
];
