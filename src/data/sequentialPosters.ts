export interface SequentialPosterDef {
  id: string;
  numeral: string;
  themeLabel: string;
  headline: string;
  description: string;
  topics: string[];
  verifiedProgrammes: string[];
  ctaLabel: string;
  href: string;
  palette: {
    basePaper: string;
    primaryPaper: string;
    secondaryPaper: string;
    cutoutPaper: string;
    topInk: string;
    bodyInk: string;
    mutedInk: string;
    ctaBg: string;
    ctaInk: string;
    tapeColor: string;
  };
  tiltDeg: number;
  offsetYClass: string;
  tornSeed: number;
  variant: 0 | 1 | 2 | 3 | 4;
}

/**
 * Five individual torn-paper posters forming an asymmetrical editorial collage
 * inside Section 2 as the 5 original hero paper planes descend one by one.
 * Note: Creative theme titles ("The Voices", "The Builders", etc.) are editorial
 * visual groupings — not official InteractUp department names.
 */
export const SEQUENTIAL_POSTER_DEFS: SequentialPosterDef[] = [
  {
    id: 'voices',
    numeral: '01',
    themeLabel: 'The Voices',
    headline: 'FIND YOUR VOICE.',
    description:
      'Speak, express, debate and build the confidence to make your ideas heard.',
    topics: ['Public speaking', 'Debates', 'Communication', 'Speaker Booth'],
    verifiedProgrammes: ['Core Student Community', 'Fluency Sessions', 'Theatre Group'],
    ctaLabel: 'Explore speaking rooms',
    href: '/explore?category=communication',
    palette: {
      basePaper: '#FDFCFA',
      primaryPaper: '#1D4ED8', // cobalt blue
      secondaryPaper: '#0B162C', // navy
      cutoutPaper: '#FDFCFA',
      topInk: '#FFFFFF',
      bodyInk: '#0B162C',
      mutedInk: '#475569',
      ctaBg: '#0B162C',
      ctaInk: '#FFFFFF',
      tapeColor: 'rgba(235, 229, 217, 0.92)',
    },
    tiltDeg: -1.5,
    offsetYClass: 'lg:-translate-y-1',
    tornSeed: 101,
    variant: 0,
  },
  {
    id: 'builders',
    numeral: '02',
    themeLabel: 'The Builders',
    headline: 'MAKE IDEAS REAL.',
    description:
      'Explore entrepreneurship, collaborate with ambitious peers and turn ideas into action.',
    topics: ['Startup initiatives', 'Co-founder matching', 'Innovation'],
    verifiedProgrammes: ['Blueprint Syndicate', 'Start-Up Group', 'Co-Founder Matching'],
    ctaLabel: 'Explore startup track',
    href: '/explore?category=entrepreneurship',
    palette: {
      basePaper: '#F4EDE0', // cream
      primaryPaper: '#D9531E', // orange
      secondaryPaper: '#F2C94C', // yellow
      cutoutPaper: '#FDFCFA',
      topInk: '#FFFFFF',
      bodyInk: '#0B162C',
      mutedInk: '#4B463F',
      ctaBg: '#0B162C',
      ctaInk: '#FFFFFF',
      tapeColor: 'rgba(244, 237, 224, 0.92)',
    },
    tiltDeg: 1.7,
    offsetYClass: 'lg:translate-y-3',
    tornSeed: 203,
    variant: 1,
  },
  {
    id: 'explorers',
    numeral: '03',
    themeLabel: 'The Explorers',
    headline: 'GO BEYOND THE CLASSROOM.',
    description:
      'Experience practical projects, industry exposure and hands-on field research.',
    topics: ['Live projects', 'Market research', 'Mystery audits', 'Career prep'],
    verifiedProgrammes: ['Live Projects', 'Field Lab: Mystery Audit', 'Mind Nutrients'],
    ctaLabel: 'Open Field Lab',
    href: '/field-lab',
    palette: {
      basePaper: '#0B162C', // navy
      primaryPaper: '#0B162C',
      secondaryPaper: '#F2C94C', // yellow
      cutoutPaper: '#F2C94C',
      topInk: '#F2C94C',
      bodyInk: '#F4EDE0',
      mutedInk: '#CBD5E1',
      ctaBg: '#F2C94C',
      ctaInk: '#0B162C',
      tapeColor: 'rgba(217, 83, 30, 0.85)',
    },
    tiltDeg: -1.1,
    offsetYClass: 'lg:-translate-y-2',
    tornSeed: 307,
    variant: 2,
  },
  {
    id: 'connectors',
    numeral: '04',
    themeLabel: 'The Connectors',
    headline: 'BETTER TOGETHER.',
    description:
      'Discover people, college chapters, events and meaningful cross-campus collaborations.',
    topics: ['College chapters', 'Networking', 'Events', 'Partnerships'],
    verifiedProgrammes: [
      'InteractUp Professionals',
      'University Immersion',
      'InteractUp International',
    ],
    ctaLabel: 'Discover community',
    href: '/community',
    palette: {
      basePaper: '#FDFCFA', // white
      primaryPaper: '#D9531E', // orange
      secondaryPaper: '#1D4ED8', // cobalt blue
      cutoutPaper: '#FDFCFA',
      topInk: '#FFFFFF',
      bodyInk: '#0B162C',
      mutedInk: '#475569',
      ctaBg: '#0B162C',
      ctaInk: '#FFFFFF',
      tapeColor: 'rgba(29, 78, 216, 0.78)',
    },
    tiltDeg: 1.4,
    offsetYClass: 'lg:translate-y-1',
    tornSeed: 401,
    variant: 3,
  },
  {
    id: 'changemakers',
    numeral: '05',
    themeLabel: 'The Change-Makers',
    headline: 'MAKE AN IMPACT.',
    description:
      'Develop leadership, champion wellness and contribute to meaningful youth initiatives.',
    topics: ['Leadership', 'Wellness', 'Social impact', 'Collaboration'],
    verifiedProgrammes: [
      'InteractUp Social',
      'Connect Circle',
      'InspireTalk (Leadership)',
    ],
    ctaLabel: 'Explore social & wellness',
    href: '/explore?category=wellness-global',
    palette: {
      basePaper: '#F4EDE0', // cream
      primaryPaper: '#1D4ED8', // cobalt blue
      secondaryPaper: '#F2C94C', // yellow
      cutoutPaper: '#FDFCFA',
      topInk: '#FFFFFF',
      bodyInk: '#0B162C',
      mutedInk: '#404854',
      ctaBg: '#0B162C',
      ctaInk: '#FFFFFF',
      tapeColor: 'rgba(235, 229, 217, 0.92)',
    },
    tiltDeg: -1.3,
    offsetYClass: 'lg:-translate-y-1.5',
    tornSeed: 503,
    variant: 4,
  },
];
