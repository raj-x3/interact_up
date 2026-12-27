export const SITE_LINKS = {
  officialSite: 'https://interactup.in/',
  speakerBooth: 'https://interactup.in/booth',
  immersionPage: 'https://interactup.in/immersion.html',
  whatsappCommunity: 'https://chat.whatsapp.com/HrgxdxPQEn9DAlp4PFH6d0',
  whatsappSecondary: 'https://chat.whatsapp.com/DP8whg5bU2RAB50nalQCEU?mode=ac_t',
  whatsappDirect: 'https://wa.me/918383848516',
  linkedin: 'https://www.linkedin.com/company/interactup/',
  instagram: 'https://www.instagram.com/interactup/',
  email: 'megha@interactup.in',
  formMatchOrPitch: 'https://forms.gle/HYiU5XBBmQqhFTzx6',
  formRegistration: 'https://forms.gle/HPDf9FKAobU9k91t7',
} as const;

export const SITE_IMAGES = {
  heroYouthMomentum: '/src/assets/images/hero_youth_momentum_1798274552457.jpg',
  communityDebateStage: '/src/assets/images/community_debate_stage_1798274555515.jpg',
  fieldLabRetailAudit: '/src/assets/images/field_lab_retail_audit_1798274554931.jpg',
  universityImmersionDelhi: '/src/assets/images/university_immersion_delhi_1798274556132.jpg',
  startupBuildersTable: '/src/assets/images/startup_builders_table_1798274556273.jpg',
  communityCircleGather: '/src/assets/images/community_circle_gather_1798274555688.jpg',
} as const;

export const REPORTED_METRICS = [
  {
    value: '6,000+',
    label: 'Community members reported pan-India and globally',
    note: 'Reported by InteractUp',
  },
  {
    value: '45+',
    label: 'Campus chapters and city reach',
    note: 'Reported by InteractUp',
  },
  {
    value: '13',
    label: 'Specialized ecosystems under one roof',
    note: 'Listed on interactup.in',
  },
  {
    value: '100% Free',
    label: 'Core speaking clubs, debates & peer circles',
    note: 'For students & youth',
  },
] as const;

export const PROGRESS_STAGES = [
  {
    id: 'discover',
    index: '01',
    label: 'Discover',
    headline: 'Find rooms worth walking into.',
    detail:
      'Explore 13 initiatives spanning debates, fluency batches, live field projects, and peer circles across Engineering, Medical, Law, Management, Commerce, Arts & Sciences.',
    href: '/explore',
  },
  {
    id: 'participate',
    index: '02',
    label: 'Participate',
    headline: 'Show up before you feel ready.',
    detail:
      'Join weekly zero-cost speaking rounds, Turncoat debates, extempore sessions, and monthly international youth meets with peers across time zones.',
    href: '/opportunities',
  },
  {
    id: 'practice',
    index: '03',
    label: 'Practice',
    headline: 'Turn stage hesitation into composure.',
    detail:
      'Warm up inside the 30-Second Speaker Booth, receive structured feedback in fluency batches, and sharpen storytelling with the Theatre Group.',
    href: '/students',
  },
  {
    id: 'execute',
    index: '04',
    label: 'Execute',
    headline: 'Work on real briefs outside the syllabus.',
    detail:
      'Step into multi-city Mystery Audits, Fixed Asset & Stock Audits, market research, and campus activation drives—previewed inside our interactive Field Lab.',
    href: '/field-lab',
  },
  {
    id: 'lead',
    index: '05',
    label: 'Lead',
    headline: 'Host chapters, build teams, test ideas.',
    detail:
      'Launch college chapters, learn hard skills in Mind Nutrients, and find complementary co-founders through Blueprint Syndicate and the Start-Up Group.',
    href: '/colleges',
  },
  {
    id: 'showcase',
    index: '06',
    label: 'Showcase',
    headline: 'Document credible progress.',
    detail:
      'Translate live participation into clear CVs, LinkedIn personal branding, verified certificates via the official registry, and portfolio-ready field reports.',
    href: '/community',
  },
] as const;
