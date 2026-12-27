export type SeverityLevel = 'Low' | 'Medium' | 'High';

export type IssueCategory =
  | 'Greeting & Hospitality'
  | 'Service Speed & Process'
  | 'Visual Merchandising'
  | 'Wayfinding & Signage'
  | 'Cleanliness & Safety'
  | 'Billing & Compliance';

export type AuditObservationStatus = 'Compliant' | 'Needs Attention' | 'Critical Issue';

export interface StoreZone {
  id: string;
  code: string;
  name: string;
  xPercent: number;
  yPercent: number;
  category: IssueCategory;
  sceneObservation: string;
  fieldClue: string;
  promptQuestion: string;
  defaultStatus: AuditObservationStatus;
  defaultSeverity: SeverityLevel;
  sampleNote: string;
}

export interface AuditEntry {
  zoneId: string;
  zoneName: string;
  category: IssueCategory;
  status: AuditObservationStatus;
  severity: SeverityLevel;
  notes: string;
  recommendation: string;
  inspected: boolean;
}

export interface ProjectTrack {
  id: string;
  title: string;
  statusLabel: string;
  scope: string;
  simulatorAvailable: boolean;
  summary: string;
  deliverables: string[];
}

export const FIELD_LAB_SIMULATION_NOTICE =
  'Fictional demonstration scenario — created solely for training and portfolio preview. Findings do not represent an actual InteractUp client engagement or real store.';

export const MISSION_BRIEF = {
  code: 'SIM-MA-2026-01',
  title: 'Flagship Store Service & Compliance Walkthrough',
  storeName: 'Kora Coffee & Lifestyle (Fictional Demonstration Store)',
  location: 'Urban High-Street Prototype · Daytime Off-Peak Shift',
  objective:
    'Evaluate end-to-end customer experience as an unannounced visitor: entry impression, wayfinding clarity, staff greeting, display hygiene, pastry freshness labeling, and seating readiness.',
  durationEstimate: '5–8 minutes interactive simulation',
  checkpointsCount: 6,
  rules: [
    'Observe every zone discreetly without altering store operations.',
    'Separate objective observations from personal opinions.',
    'Assign issue category and severity consistently so managers can prioritize fixes.',
    'Write actionable, specific recommendations ready for a store operations review.',
  ],
};

export const STORE_ZONES: StoreZone[] = [
  {
    id: 'entrance',
    code: 'Z-01',
    name: 'Entrance & Welcome Threshold',
    xPercent: 86,
    yPercent: 74,
    category: 'Greeting & Hospitality',
    sceneObservation:
      'Glass door is clean and welcome mat is aligned, though the chalkboard A-frame outside shows smudged handwritten hours with no active promotional price clearly visible.',
    fieldClue:
      'Doorway greeting occurred 18 seconds after entry while staff were resetting the espresso bar. A-frame board text lacks high-contrast legibility.',
    promptQuestion: 'Was the entrance unobstructed, legible, and greeted within 10 seconds?',
    defaultStatus: 'Needs Attention',
    defaultSeverity: 'Low',
    sampleNote:
      'Mat clean and entryway clear; A-frame chalkboard outside is smudged and visitor greeting occurred after 18 seconds.',
  },
  {
    id: 'counter',
    code: 'Z-02',
    name: 'Service Counter & Barista Station',
    xPercent: 66,
    yPercent: 48,
    category: 'Service Speed & Process',
    sceneObservation:
      'Two team members are visible behind the counter wearing matching aprons. Overhead menu board text appears small from the main queue distance, and no allergen notice card is visible at eye level.',
    fieldClue:
      'Staff maintained polite tone and eye contact, yet overhead menu contrast makes reading specialty drink prices difficult from 3 meters back.',
    promptQuestion: 'Are service roles staffed, menus legible from queue distance, and standards visible?',
    defaultStatus: 'Compliant',
    defaultSeverity: 'Low',
    sampleNote:
      'Two uniformed staff actively attentive with polite demeanor; consider slightly larger price labels on the back menu board.',
  },
  {
    id: 'pastry-case',
    code: 'Z-03',
    name: 'Bakery & Display Case',
    xPercent: 48,
    yPercent: 58,
    category: 'Billing & Compliance',
    sceneObservation:
      'Glass pastry display is well stocked with warm lighting, however individual item cards lack visible allergen/veg indicators and timestamped freshness tags.',
    fieldClue:
      'Food-safety & pricing check: croissants and loaves are attractive, but missing vegetarian/allergen symbols force verbal queries during peak hours.',
    promptQuestion: 'Are display items clearly labeled with price, veg/non-veg symbols, and allergens?',
    defaultStatus: 'Critical Issue',
    defaultSeverity: 'High',
    sampleNote:
      'Glass case clean and well-lit, but items lack individual price cards, allergen icons, and visible dietary markers.',
  },
  {
    id: 'merch-shelves',
    code: 'Z-04',
    name: 'Merchandise Shelving Wall',
    xPercent: 34,
    yPercent: 46,
    category: 'Visual Merchandising',
    sceneObservation:
      'Tall oak shelving neatly displays mugs, ceramic bowls, books, and coffee bags. Top shelf holds small inventory boxes mixed alongside retail display items; bottom shelf lacks front-facing price strips.',
    fieldClue:
      'One customer browsed for 40 seconds without finding a visible price tag on lower-shelf coffee pouches.',
    promptQuestion: 'Are shelves tidy, fully faced, and labeled with clear consumer pricing?',
    defaultStatus: 'Needs Attention',
    defaultSeverity: 'Medium',
    sampleNote:
      'Strong aesthetic alignment, but lower coffee bag shelves lack visible MRP tags and require restock facing on one bay.',
  },
  {
    id: 'wayfinding',
    code: 'Z-05',
    name: 'Brick Wall Directional Signage',
    xPercent: 27,
    yPercent: 21,
    category: 'Wayfinding & Signage',
    sceneObservation:
      'Timber directional slats clearly list Coffee Bar, Cafe, Lifestyle, WC, and Books. Arrows point cleanly, though the WC slat lacks an arrow direction indicator.',
    fieldClue:
      'First-time visitors cannot immediately confirm whether the restroom sits down the back hallway or past the glass partition.',
    promptQuestion: 'Does every directional label unambiguously guide a first-time visitor?',
    defaultStatus: 'Needs Attention',
    defaultSeverity: 'Medium',
    sampleNote:
      'Clear contrast on main signage, except the WC slat omits a directional arrow causing brief visitor hesitation.',
  },
  {
    id: 'seating',
    code: 'Z-06',
    name: 'Window Seating & Floor Cleanliness',
    xPercent: 14,
    yPercent: 66,
    category: 'Cleanliness & Safety',
    sceneObservation:
      'Concrete floor is dry with unobstructed walkways. Sunlight illuminates the seating nook nicely; one nearby table leg rests slightly close to the aisle circulation zone during peak traffic.',
    fieldClue:
      'Clean floor finish with zero spill hazards observed; aisle spacing remains comfortable for standard foot traffic.',
    promptQuestion: 'Are seating zones sanitized, dry, well-lit, and unobstructed for accessibility?',
    defaultStatus: 'Compliant',
    defaultSeverity: 'Low',
    sampleNote:
      'Dry floor, clean tables, and natural lighting create a welcoming atmosphere with clear pathway width.',
  },
];

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Greeting & Hospitality',
  'Service Speed & Process',
  'Visual Merchandising',
  'Wayfinding & Signage',
  'Cleanliness & Safety',
  'Billing & Compliance',
];

export const DEFAULT_RECOMMENDATIONS: Record<string, string> = {
  entrance:
    'Refresh the outdoor chalkboard daily before opening using high-contrast chalk markers and reinforce a 10-second greeting standard.',
  counter:
    'Keep two staff assigned to front-of-house during shift peaks and add larger font pricing cards closer to eye level.',
  'pastry-case':
    'Install standardized acrylic tags listing price, veg/non-veg indicator, and major allergen notices (gluten, dairy, nuts) before the next shift.',
  'merch-shelves':
    'Apply clear shelf-edge MRP labels to every lower bay and move backup stock away from customer-facing display shelves.',
  wayfinding:
    'Add a clear directional arrow beside the WC indicator on the wooden slat sign to eliminate hesitation for first-time guests.',
  seating:
    'Maintain the current hourly wipe-down and floor-dryness log; periodically confirm wheelchair clearance along the window aisle.',
};

export const PROJECT_TRACKS: ProjectTrack[] = [
  {
    id: 'mystery-audit',
    title: 'Mystery Audit',
    statusLabel: 'Past Live Project · Interactive Simulation Ready',
    scope: 'Delhi NCR, Mumbai, Bengaluru, Pune, Kolkata & Tier-2/3 hubs',
    simulatorAvailable: true,
    summary:
      'Unannounced customer experience evaluations, branch service-quality checks, and compliance reporting executed by trained student observers.',
    deliverables: [
      'Timestamped zone-by-zone observation logs',
      'Standardized compliance checklist & severity ratings',
      'Executive summary report with prioritized corrective actions',
    ],
  },
  {
    id: 'fixed-asset-audit',
    title: 'Fixed Asset Audit',
    statusLabel: 'Past Live Project · Preview Coming Soon',
    scope: 'Corporate offices, campuses, and multi-site operations',
    simulatorAvailable: false,
    summary:
      'Physical asset verification, tag validation, serial-number capture, and location reconciliation against fixed asset registers.',
    deliverables: [
      'Verified tag-to-register reconciliation sheet',
      'Unlabeled, missing, or damaged asset exception log',
      'Site-level completion sign-off summary',
    ],
  },
  {
    id: 'stock-audit',
    title: 'Stock Audit',
    statusLabel: 'Past Live Project · Preview Coming Soon',
    scope: 'Warehouses, distribution nodes, and retail backrooms',
    simulatorAvailable: false,
    summary:
      'Blind physical inventory counts, batch/expiry checks, and variance reconciliation helping operations teams verify book vs. physical stock.',
    deliverables: [
      'SKU-level count sheets and variance flagging',
      'Damaged or near-expiry batch segregation logs',
      'Closing reconciliation debrief with store lead',
    ],
  },
  {
    id: 'market-research',
    title: 'Pan-India Market & Youth Research',
    statusLabel: 'Pan-India Track · Preview Coming Soon',
    scope: '45+ campus & metropolitan city clusters',
    simulatorAvailable: false,
    summary:
      'Primary field surveys, retail shelf checks, and structured youth consumer interviews across diverse Indian academic and urban segments.',
    deliverables: [
      'Structured field survey datasets',
      'Qualitative consumer insight synthesis',
      'City-by-city comparative trend summary',
    ],
  },
  {
    id: 'campus-activation',
    title: 'Campus Activation & Youth Awareness',
    statusLabel: 'Pan-India Track · Preview Coming Soon',
    scope: '45+ campus chapters nationwide',
    simulatorAvailable: false,
    summary:
      'Coordinated campus outreach, product experience booths, awareness workshops, and student engagement campaigns led by local chapters.',
    deliverables: [
      'On-campus activation execution logs',
      'Participant feedback and reach documentation',
      'Post-event summary and learnings brief',
    ],
  },
  {
    id: 'corporate-collaborations',
    title: 'Corporate Collaborations & Competitions',
    statusLabel: 'Pan-India Track · Custom Enquiries Open',
    scope: 'National online & hybrid cohorts',
    simulatorAvailable: false,
    summary:
      'Custom case leagues, innovation challenges, and managed student competitions connecting organizations with multidisciplinary talent.',
    deliverables: [
      'Competition brief design & moderation',
      'Shortlisting and presentation showcase coordination',
      'Post-competition cohort report',
    ],
  },
];
