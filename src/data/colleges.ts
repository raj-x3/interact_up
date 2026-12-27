export const IMMERSION_PRICING = {
  ratePerStudentPerDay: 3000,
  minStudents: 20,
  maxStudents: 200,
  defaultStudents: 20,
  durationOptions: [2, 3, 4, 5, 7],
  location: 'New Delhi',
} as const;

export const IMMERSION_INCLUSIONS = [
  'Student accommodation arrangements',
  'Meals throughout the programme',
  'Structured immersion & market challenges',
  'Expert-led workshops & facilitators',
  'Behavioural tracking & InteractUp Credits',
  'Curated mind games & technical sprints',
  'Guided Delhi sightseeing itinerary',
  'On-ground coordination & all materials',
];

export const PEDAGOGICAL_STAGES = [
  {
    step: '01',
    title: 'Applied Simulation',
    detail:
      'Students navigate ambiguous briefs, live markets, and constrained resources under realistic pressure.',
  },
  {
    step: '02',
    title: 'Facilitated Debrief',
    detail:
      'External trainers dissect decision-making, biases, and team dynamics after each competitive round.',
  },
  {
    step: '03',
    title: '360° Observation',
    detail:
      'Continuous tracking of leadership, composure, initiative, and analytical clarity beyond classroom grades.',
  },
  {
    step: '04',
    title: 'Faculty Insights',
    detail:
      'Partner institutions receive a qualitative cohort summary highlighting strengths and practical growth areas.',
  },
];

export const COLLEGE_BENEFITS = [
  {
    index: '01',
    kicker: 'Skill & Leadership',
    title: 'Campus Competitions',
    detail:
      'Structured campus competitions built to cultivate soft skills, leadership, and future-leader readiness for students across every academic discipline.',
  },
  {
    index: '02',
    kicker: 'Campus R&D',
    title: 'Research & Development Integration',
    detail:
      'InteractUp continuously researches new skill workflows; campus management can collaborate in R&D and deploy proven student-support techniques on campus.',
  },
  {
    index: '03',
    kicker: 'Campus Impact',
    title: 'Campus Live Projects',
    detail:
      'Industry live projects brought directly to campus, tailored to institutional requirements for measurable student impact and elevated visibility.',
  },
  {
    index: '04',
    kicker: 'Career Pathways',
    title: 'Campus Internships',
    detail:
      'Curated internship pathways aligned to academic schedules and student specializations across Engineering, Medical, Law, Management, Commerce, and Arts.',
  },
  {
    index: '05',
    kicker: 'Global Delegates',
    title: 'International Delegation Exposure',
    detail:
      'InteractUp International hosts monthly meets with global delegates; selected campus students receive exclusive international delegation opportunities.',
  },
  {
    index: '06',
    kicker: 'Flagship Immersions',
    title: 'Campus Immersion Programs',
    detail:
      'Structured multi-day immersion programs, including the flagship New Delhi Edition, hosted for partner campuses and student delegates.',
  },
  {
    index: '07',
    kicker: 'Disclosed to Partner Colleges',
    title: 'Evolving Chapter Opportunities',
    detail:
      'Additional national initiatives, summits, and collaborations that roll out over time are disclosed directly to official partner colleges.',
  },
];
